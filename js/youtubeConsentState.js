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

export const YOUTUBE_CONSENT_KEY = "equalLoveIntroQuiz.youtubeConsent";
export const YOUTUBE_CONSENT_VALUE = "agreed-v1";

// このページを開いている間の同意（保存できない端末でも、続けて聞き直さない）
let agreedInMemory = false;
const grantedListeners = new Set();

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
  if (!wasAgreed) {
    grantedListeners.forEach((listener) => {
      try {
        listener();
      } catch (error) {
        console.error(error);
      }
    });
  }
  return stored;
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
