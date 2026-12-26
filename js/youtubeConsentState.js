// YouTube の機能の同意の「状態」だけを持つ小さな部品（2026-12-26 v466 pp13・本人の依頼【4】）。
//
// 【なぜ分けたか】v465 では、同意の画面（js/youtubeConsent.js）を2つの図鑑の入口だけが押したときに読んでいた。
//   v466 では、YouTube API サービスから取った情報（動画の題・公開日・本数・再生回数）を出すほかの所
//   （ホームの札・メンバーのページ・全体検索・質問AI・聖地の新しい MV・アプリのお知らせ）も、同意の前は出さない。
//   そのため、起動のときに「同意しているか」だけを確かめる必要がある。画面の部品（DOM・文・リンク）は大きいので起動では読まず、
//   ここには端末の印を読む・書く・知らせるだけを置く（DOM には触れない。Safari の古い版で読めない新しい書き方も使わない）。
// 【保存】localStorage の equalLoveIntroQuiz.youtubeConsent に "agreed-v1" だけ（v465 と同じ。日時・ID は入れない）。
//   端末の中だけ：Firebase・作者へ送らない。クラウドのバックアップの対象（js/backupSync.js の許可リスト）にも入らない。
//   v466 で同意の範囲を「2つの図鑑」から「YouTube から取った情報を出す所」に広げたが、同意してもらう相手（YouTube 利用規約と
//   このアプリのプライバシーポリシー）は同じなので、版（-v1）は上げない（同意済みの人に聞き直さない）。
// 【知らせ】同意したら onYoutubeConsentGranted の受け手を呼ぶ（main.js が、そこで出演図鑑のデータを読み始める）。

// 【v467 pp14・本人の依頼 2026-12-27【4】】
//   - 取り消し：revokeYoutubeConsent（設定の［同意を取り消す］）。印を消し、onYoutubeConsentRevoked の受け手に知らせる
//     （受け手が、読み込み済みの YouTube のデータを捨て、画面から YouTube の画像・動画を外す。js/youtubeConsentRevoke.js）。
//   - 版：印は "agreed-v<版>"。YOUTUBE_CONSENT_VERSION を上げると、前の版の印は「同意の無い扱い」になり、次に使うときに聞き直す
//     （youtubeConsentStatus が "outdated" を返し、同意の画面が「大事な所が変わった」ことを一言添える）。今は版 1 のまま（聞き直さない）。
//   - requestYoutubeConsent：同意の画面（js/youtubeConsent.js）を import() で開く。2つの図鑑の入口以外
//     （楽曲一覧・アプリのお知らせ・設定 など）の「YouTube の機能を使う」から呼ぶ。
// 【YouTube への通信の決まり（v467）】同意の前は、YouTube の画像（i.ytimg.com・img.youtube.com）も読み込まない。
//   動画 ID が自分たちで登録したもの（songs.js の youtubeUrl・js/data/officialVideos.js・聖地の台帳）で、YouTube API のデータでなくても、
//   その ID から画像を読むのは YouTube への通信なので、同意のあと（canLoadYoutubeMedia）だけにする。
//   ［YouTube で開く］などのリンクを押して YouTube を開くのは、利用者が自分で選んだ移動なので、同意の前でもそのまま使える。

export const YOUTUBE_CONSENT_KEY = "equalLoveIntroQuiz.youtubeConsent";
// 同意の版。プライバシーポリシーの YouTube の所を大きく変えて、同意し直してもらうときだけ上げる（上げるとすべての人に聞き直す）
export const YOUTUBE_CONSENT_VERSION = 1;
export const YOUTUBE_CONSENT_VALUE = `agreed-v${YOUTUBE_CONSENT_VERSION}`;
const CONSENT_VALUE_PATTERN = /^agreed-v(\d+)$/;

// このページを開いている間の同意（保存できない端末でも、続けて聞き直さない）
let agreedInMemory = false;
const grantedListeners = new Set();
const revokedListeners = new Set();

function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null; // 保存を使えない設定のブラウザ（読むだけで例外になることがある）
  }
}

// すでに同意しているか（今の版の印があるか）。storage：テストでは偽物
export function hasYoutubeConsent(storage = defaultStorage()) {
  if (agreedInMemory) return true;
  try {
    return storage?.getItem(YOUTUBE_CONSENT_KEY) === YOUTUBE_CONSENT_VALUE;
  } catch {
    return false;
  }
}

// YouTube の画像・動画を読み込んでよいか（＝今の版の同意がある）。画像を作る所は、これを見てから URL を入れる
export function canLoadYoutubeMedia(storage = defaultStorage()) {
  return hasYoutubeConsent(storage);
}

// 同意の状態："agreed"（今の版）／"outdated"（前の版の印だけある＝聞き直す）／"none"（印が無い・読めない）
export function youtubeConsentStatus(storage = defaultStorage()) {
  if (hasYoutubeConsent(storage)) return "agreed";
  let value = null;
  try {
    value = storage?.getItem(YOUTUBE_CONSENT_KEY) ?? null;
  } catch {
    value = null;
  }
  const match = CONSENT_VALUE_PATTERN.exec(String(value ?? ""));
  return match && Number(match[1]) < YOUTUBE_CONSENT_VERSION ? "outdated" : "none";
}

function notify(listeners) {
  listeners.forEach((listener) => {
    try {
      listener();
    } catch (error) {
      console.error(error);
    }
  });
}

// 同意を記録する。端末に書けたら true（書けなくても、このページを開いている間は同意した扱い）。
// 初めて同意したときだけ、受け手に知らせる（受け手の失敗は、同意の記録に影響させない）
export function saveYoutubeConsent(storage = defaultStorage()) {
  const wasAgreed = hasYoutubeConsent(storage);
  agreedInMemory = true;
  let stored = false;
  try {
    storage?.setItem(YOUTUBE_CONSENT_KEY, YOUTUBE_CONSENT_VALUE);
    stored = storage?.getItem(YOUTUBE_CONSENT_KEY) === YOUTUBE_CONSENT_VALUE;
  } catch {
    stored = false;
  }
  if (!wasAgreed) notify(grantedListeners);
  return stored;
}

// 同意を取り消す（設定から）。端末の印とメモリーの同意を消し、同意していたときだけ受け手に知らせる。
// 戻り値：端末の印が消えたら true（保存を使えない端末では、メモリーの同意だけ消える）
export function revokeYoutubeConsent(storage = defaultStorage()) {
  const wasAgreed = hasYoutubeConsent(storage);
  agreedInMemory = false;
  let removed = false;
  try {
    storage?.removeItem(YOUTUBE_CONSENT_KEY);
    removed = storage ? storage.getItem(YOUTUBE_CONSENT_KEY) === null : false;
  } catch {
    removed = false;
  }
  if (wasAgreed) notify(revokedListeners);
  return removed;
}

// 同意を取り消したときに呼ぶ関数を登録する。戻り値：登録を外す関数
export function onYoutubeConsentRevoked(listener) {
  revokedListeners.add(listener);
  return () => revokedListeners.delete(listener);
}

// 同意の画面を開く（同意済みなら何も出さずに true）。画面の部品は押したときに読む（起動を重くしない）。
// options は js/youtubeConsent.js の ensureYoutubeConsent と同じ（playClickSound・playBackSound など）
export function requestYoutubeConsent(options = {}) {
  if (hasYoutubeConsent(options.storage ?? defaultStorage())) return Promise.resolve(true);
  return import("./youtubeConsent.js")
    .then((consent) => consent.ensureYoutubeConsent(options))
    .catch((error) => {
      console.error(error); // 部品が読めない（オフラインで箱にも無い など）：同意したことにはしない
      return false;
    });
}

// 同意したときに呼ぶ関数を登録する。戻り値：登録を外す関数
export function onYoutubeConsentGranted(listener) {
  grantedListeners.add(listener);
  return () => grantedListeners.delete(listener);
}

// テスト用：メモリーの同意を初めに戻す（端末の記録と、登録した受け手には触れない）
export function resetYoutubeConsentMemoryForTest() {
  agreedInMemory = false;
}
