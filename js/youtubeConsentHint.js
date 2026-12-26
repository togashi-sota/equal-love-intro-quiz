// 「YouTube の機能を使う」の小さな案内（2026-12-27 v467 pp14・本人の依頼【4】「同意を求める入口以外から来ても、分かりやすく同意の画面へ」）。
//
// 【何をするか】同意の前に YouTube の画像・情報を出さない所（楽曲一覧の MV の画像・アプリのお知らせの新しい MV など）に、
//   1行の説明と［YouTube の機能を使う］ボタンを出す。押すと同意の画面（js/youtubeConsent.js）が開き、同意したらその場で
//   onAgreed を呼ぶ（呼び出し側が描き直す）。断ったら何も記録せず、案内はそのまま残る。
// 【押す回数】案内の［YouTube の機能を使う］→ 同意の画面の［同意して開く］の2回だけ（図鑑の入口と同じ回数）。
//   画面ごとに1つだけ出す（画像1枚ずつには出さない）。同意したら案内は消える。
// 【軽さ】起動で読む画面（楽曲一覧）からも使うので、DOM を少し作るだけにする。同意の画面の部品は押したときに読む。

import { hasYoutubeConsent, requestYoutubeConsent } from "./youtubeConsentState.js";

export const YOUTUBE_CONSENT_HINT_CLASS = "yt-consent-hint";
export const YOUTUBE_CONSENT_HINT_BUTTON_LABEL = "YouTube の機能を使う";

// 案内の要素を作る。同意済みなら null（呼び出し側は何も足さない）。
// options：text（説明の1行）・onAgreed（同意したら呼ぶ）・doc・hasConsent／request（テストで差し替え）・className（画面ごとの見た目）
export function buildYoutubeConsentHint({
  text,
  onAgreed = null,
  doc = globalThis.document,
  hasConsent = () => hasYoutubeConsent(),
  request = (options) => requestYoutubeConsent(options),
  className = "",
} = {}) {
  if (!doc || hasConsent()) return null;
  const box = doc.createElement("p");
  box.className = `${YOUTUBE_CONSENT_HINT_CLASS} ${className}`.trim();
  const message = doc.createElement("span");
  message.className = "yt-consent-hint-text";
  message.textContent = text;
  const button = doc.createElement("button");
  button.type = "button";
  button.className = "secondary-button yt-consent-hint-button";
  button.textContent = YOUTUBE_CONSENT_HINT_BUTTON_LABEL;
  button.addEventListener("click", async () => {
    button.disabled = true; // 2回押しても画面は1つ（同意の画面の側でも1つにする）
    let agreed = false;
    try {
      agreed = await request({ doc });
    } finally {
      button.disabled = false;
    }
    if (!agreed) return;
    box.remove();
    onAgreed?.();
  });
  box.append(message, button);
  return box;
}
