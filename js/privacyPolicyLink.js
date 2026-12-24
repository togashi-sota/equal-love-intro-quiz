// このアプリのプライバシーポリシー（privacy.html）への入口を作る小さな部品（2026-12-24 v463 pp11・本人の依頼【1】）。
//
// 【なぜ1か所にまとめるか】YouTube の2つの画面（MV・公式動画図鑑・YouTube 出演図鑑）から同じページへつなぐため。
//   ページの場所と文言をここだけで決め、テスト（tests/privacyPolicyV463.test.js）もここを読む。
// 【開き方】privacy.html はアプリの JS・Firebase・外部の部品を読まない、独立した静的なページ。
//   guide-data-pack.html と同じく同じタブで開き、ページの［アプリに戻る］でアプリへ戻る。
//   ホーム画面に追加したアプリ（iPhone）ではブラウザの戻るボタンが無いため、ページの側に戻る道を必ず置いている。
// 【読み込み】DOM を作るだけ。保存・通信はしない。

export const PRIVACY_POLICY_URL = "privacy.html";
// YouTube の画面からは、YouTube の段落（privacy.html の id="youtube"）を開く
export const PRIVACY_POLICY_YOUTUBE_URL = `${PRIVACY_POLICY_URL}#youtube`;
export const PRIVACY_POLICY_LINK_TEXT = "このアプリのプライバシーポリシー";

// <a> を1つ作る。className：画面ごとの見た目、href：開く場所（YouTube の画面は #youtube）
export function buildPrivacyPolicyLink({ className = null, href = PRIVACY_POLICY_URL, text = PRIVACY_POLICY_LINK_TEXT, doc = globalThis.document } = {}) {
  const link = doc.createElement("a");
  if (className) link.className = className;
  link.href = href;
  link.textContent = text;
  link.dataset.privacyPolicyLink = "true";
  return link;
}
