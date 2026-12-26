// YouTube の機能を初めて使う前の同意（2026-12-25 v465 pp12・本人の依頼【3】）。
//
// 【なぜ要るか】YouTube API サービスの開発者ポリシー III.A.2：
//   「Each API Client must require users to agree to a privacy policy before users can access the API Client's features and functionality.」
//   （YouTube の機能を使う前に、プライバシーポリシーへの同意を求める）。今までの「使うことで同意したものとみなす」の一文は
//   III.A.1（YouTube 利用規約）の書き方で、プライバシーポリシーへの同意を「使う前に」求めてはいなかった。
// 【範囲とタイミング（本人の依頼：アプリ全体の前の強制的な同意の画面は作らない・操作を増やさない）】
//   - 聞くのは、YouTube API サービスを使う2つの画面「MV・公式動画図鑑」「YouTube 出演図鑑」を開くときだけ。
//     ホーム・イントロクイズ・ほかの画面では聞かない（起動でも聞かない。ホームの［スタート］の位置は変わらない）。
//   - 【v466 pp13】同意の前は、YouTube API サービスから取った情報（動画の題・公開日・本数・再生回数）を、ほかの画面にも出さない
//     （ホームの札・メンバーのページ・全体検索・質問AI・聖地の新しい MV・アプリのお知らせ。どこも聞く画面は出さず、出さないだけ）。
//     同意したら、それらの所にも出る（js/youtubeConsentState.js が main.js に知らせ、出演図鑑のデータを読み始める）。
//   - 同じ端末では1回だけ（2つの画面で共通。同意したら次からは何も出さずにすぐ開く）。
//   - 同意の前は、YouTube から何も読み込まない（この画面は画像・動画を持たない。図鑑の画面は同意のあとで開く）。
//   - ［今は使わない］・［×］・Esc・外側を押す：何も記録せず、元の画面のまま（ほかの機能はそのまま使える）。
// 【保存】localStorage の equalLoveIntroQuiz.youtubeConsent に "agreed-v1" だけ（日時・ID は入れない）。
//   端末の中だけ：Firebase・作者へ送らない。クラウドのバックアップの対象（js/backupSync.js の許可リスト）にも入らない。
//   ページの中身を大きく変えて同意を取り直すときは、YOUTUBE_CONSENT_VALUE の版（-v1）を上げる（古い印は同意の無い扱いになる）。
//   保存できない端末（保存の空きが無い・プライベートブラウズなど）でも、このページを開いている間は聞き直さない（メモリーに持つ）。
// 【読み込み】起動では読まない。入口（js/officialVideosEntry.js の openOfficialVideos・js/main.js の openYoutubeAppearances）が
//   押されたときに import() で読む。画面の形は共通のモーダル（.modal-overlay・.modal-card・先頭の［×］。背景の固定は js/scrollLock.js）。
// 【見た目】css/style.css の「YouTube の機能の同意」の段（.youtube-consent-*）。
// 【v468 c15】本人の依頼で、画面の文を大きく短くした（題名・本文・2つのリンク・何に同意するかの1文・小さな注記・2つのボタン）。
//   仕組みの説明は privacy.html にまとめてある。同意の印・版・入口・取り消しは変えていない。

import { buildPrivacyPolicyLink, PRIVACY_POLICY_YOUTUBE_URL, PRIVACY_POLICY_LINK_TEXT } from "./privacyPolicyLink.js";
// 【v466 pp13】同意の印（読む・書く・知らせる）は、起動でも読める小さな部品 js/youtubeConsentState.js に移した。
//   ここからも同じ名前で書き出す（今までの呼び出し・テストはそのまま使える）
import {
  YOUTUBE_CONSENT_KEY,
  YOUTUBE_CONSENT_VALUE,
  hasYoutubeConsent,
  saveYoutubeConsent,
  revokeYoutubeConsent,
  youtubeConsentStatus,
  resetYoutubeConsentMemoryForTest,
} from "./youtubeConsentState.js";

export { YOUTUBE_CONSENT_KEY, YOUTUBE_CONSENT_VALUE, hasYoutubeConsent, saveYoutubeConsent, revokeYoutubeConsent, youtubeConsentStatus };
// III.A.1 の YouTube 利用規約（同意の画面と privacy.html）・III.A.2.c の Google プライバシーポリシー（privacy.html の「1.」にある。
// 【v468 c15】同意の画面からは外したが、privacy.html と同じ URL であることをテストで確かめるため書き出しは残す）
export const YOUTUBE_TERMS_URL = "https://www.youtube.com/t/terms";
export const GOOGLE_PRIVACY_URL = "https://www.google.com/policies/privacy";
export const YOUTUBE_CONSENT_OVERLAY_ID = "youtube-consent-overlay";

// 画面の文（テストも同じものを見る）。
// 【v468 c15・本人の依頼 2026-12-27 追加【2】】「長い説明は要らない。できるだけ自然に開けるように」→ 大きく短くした。
//   本人の表示のイメージ（題名・本文・2つのボタン）をそのまま使い、規約のために次の2つだけを足した：
//   - ask：［同意して開く］が「YouTube 利用規約とこのアプリのプライバシーポリシーに同意する」意味だと分かる1文
//     （開発者ポリシー III.A.1「YouTube 利用規約へのリンクと、使うと同意したことになる旨」・III.A.2「機能を使う前にプライバシーポリシーへの同意」）
//   - note：同意しなくてもほかの機能は使えること・設定から取り消せること（本人の依頼の「・」の2つ。小さな字で1行）
//   「YouTube API サービス」「IP アドレス」「端末から API は呼ばない」などの仕組みの説明は、privacy.html の「1. YouTube API サービスの利用」に
//   まとまっているので、この画面からは外した（III.A.2.b「YouTube API サービスを使うこと」はポリシーの中で知らせる）。
//   Google プライバシーポリシーへのリンク（III.A.2.c）も privacy.html の同じ所にあるので、この画面のリンクは2つにした。
//   同意の相手（YouTube 利用規約とこのアプリのプライバシーポリシー）は変わらないので、同意の版（YOUTUBE_CONSENT_VERSION）は上げない。
export const YOUTUBE_CONSENT_TEXTS = Object.freeze({
  title: "YouTubeの公式動画を楽しむ",
  // 題名の折り返しの位置（「YouTubeの公式動画を／楽しむ」）。つなげると title と同じ文
  titleParts: Object.freeze(["YouTubeの公式動画を", "楽しむ"]),
  lead: "この機能ではYouTubeのサービスを利用します。利用規約とプライバシーポリシーをご確認ください。",
  ask: "［同意して開く］を押すと、YouTube 利用規約とプライバシーポリシーに同意したことになります。",
  note: "同意しなくても、ほかの機能はそのまま使えます。同意は［設定・データ管理］からいつでも取り消せます。",
  // 【v467 pp14】前の版の同意の印だけがある人（プライバシーポリシーの YouTube の所を大きく変えて、版を上げたとき）に添える一言
  outdated: "プライバシーポリシーの YouTube の所が変わったため、もう一度確かめてください。",
  agree: "同意して開く",
  decline: "今は使わない",
  close: "閉じる（今は使わない）",
  termsLink: "YouTube 利用規約",
  // 「このアプリの」を付けて、Google のプライバシーポリシーと区別する（ほかの入口のリンクと同じ字）
  policyLink: PRIVACY_POLICY_LINK_TEXT,
});

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

// 2つの入口がほぼ同時に押されても、画面は1つだけ（同じ答えを返す）
let pendingAnswer = null;

function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null; // 保存を使えない設定のブラウザ（読むだけで例外になることがある）
  }
}

// テスト用：メモリーの同意と、開いている画面を初めに戻す（端末の記録には触れない）
export function resetYoutubeConsentForTest() {
  resetYoutubeConsentMemoryForTest();
  pendingAnswer = null;
  globalThis.document?.getElementById(YOUTUBE_CONSENT_OVERLAY_ID)?.remove();
}

function el(doc, tag, className, text) {
  const element = doc.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

// 外のページ（規約）は新しいタブで開く（アプリの画面を残す）
function externalLink(doc, href, text) {
  const link = el(doc, "a", "youtube-consent-link", text);
  link.href = href;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  return link;
}

// 同意の画面を作る（DOM だけ。保存はしない）。answer(true|false) を1回だけ呼ぶ
function buildConsentSheet(doc, answer, { outdated = false } = {}) {
  const overlay = el(doc, "div", "modal-overlay youtube-consent-overlay");
  overlay.id = YOUTUBE_CONSENT_OVERLAY_ID;
  const card = el(doc, "div", "modal-card youtube-consent-card");
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-modal", "true");
  card.setAttribute("aria-labelledby", `${YOUTUBE_CONSENT_OVERLAY_ID}-title`);
  // 読み上げでは、前置きと「何に同意するか」の文を続けて読む
  card.setAttribute("aria-describedby", `${YOUTUBE_CONSENT_OVERLAY_ID}-lead ${YOUTUBE_CONSENT_OVERLAY_ID}-ask`);

  const closeButton = el(doc, "button", "modal-close-button", "×");
  closeButton.type = "button";
  closeButton.setAttribute("aria-label", YOUTUBE_CONSENT_TEXTS.close);
  closeButton.addEventListener("click", () => answer(false));

  // 題名は「YouTubeの公式動画を／楽しむ」で折る（狭い画面で字の途中で折れないように。<wbr> は字を足さない）
  const title = el(doc, "h2", "youtube-consent-title");
  title.id = `${YOUTUBE_CONSENT_OVERLAY_ID}-title`;
  YOUTUBE_CONSENT_TEXTS.titleParts.forEach((part, index) => {
    if (index > 0) title.append(doc.createElement("wbr"));
    title.append(el(doc, "span", "youtube-consent-title-part", part));
  });
  const lead = el(doc, "p", "youtube-consent-lead", YOUTUBE_CONSENT_TEXTS.lead);
  lead.id = `${YOUTUBE_CONSENT_OVERLAY_ID}-lead`;
  if (outdated) lead.prepend(el(doc, "strong", "youtube-consent-outdated", YOUTUBE_CONSENT_TEXTS.outdated), doc.createElement("br"));

  // 読むための2つのリンク（横に並べ、狭い画面では折り返す）。YouTube 利用規約は新しいタブ、
  // このアプリのページは同じタブ（ほかの入口と同じ。ページの［← アプリに戻る］で戻る）
  const links = el(doc, "ul", "youtube-consent-links");
  const policyLink = buildPrivacyPolicyLink({ className: "youtube-consent-link", href: PRIVACY_POLICY_YOUTUBE_URL, text: YOUTUBE_CONSENT_TEXTS.policyLink, doc });
  [externalLink(doc, YOUTUBE_TERMS_URL, YOUTUBE_CONSENT_TEXTS.termsLink), policyLink].forEach((link) => {
    const item = el(doc, "li");
    item.append(link);
    links.append(item);
  });

  // 何に同意するかの1文（ボタンの段の頭に入れる。下の actions.append）
  const ask = el(doc, "p", "youtube-consent-ask", YOUTUBE_CONSENT_TEXTS.ask);
  ask.id = `${YOUTUBE_CONSENT_OVERLAY_ID}-ask`;
  const note = el(doc, "p", "youtube-consent-note", YOUTUBE_CONSENT_TEXTS.note);
  const actions = el(doc, "div", "button-row youtube-consent-actions");
  const declineButton = el(doc, "button", "secondary-button youtube-consent-decline", YOUTUBE_CONSENT_TEXTS.decline);
  declineButton.type = "button";
  declineButton.dataset.youtubeConsent = "decline";
  declineButton.addEventListener("click", () => answer(false));
  const agreeButton = el(doc, "button", "primary-button youtube-consent-agree", YOUTUBE_CONSENT_TEXTS.agree);
  agreeButton.type = "button";
  agreeButton.dataset.youtubeConsent = "agree";
  agreeButton.addEventListener("click", () => answer(true));
  // 【v468 c15】何に同意するかの1文は、ボタンの段（カードの下に貼りつく所）の頭に入れる。
  //   横向き（高さ 393px）など説明が1画面に入らないときも、［同意して開く］と同じ所に必ず見える（III.A.1・III.A.2：押す前に分かる）
  actions.append(ask, declineButton, agreeButton);

  // 先頭は［×］（共通の形：右上に見える）、そのすぐ後が題名。本文 → リンク → 小さな注記 → ボタンの段（何に同意するかの1文＋2つのボタン）。
  // 【v468 c15】短くしたので SE（320px）でも1画面に収まる。ボタンの段はカードの下に貼りつけたまま（css/style.css）
  card.append(closeButton, title, lead, links, note, actions);
  overlay.append(card);
  // 外側（暗い所）を押したら「今は使わない」（ほかのモーダルと同じ。同意したことにはしない）
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) answer(false);
  });
  return { overlay, card, closeButton };
}

// 同意を確かめる。同意済みなら何も出さずに true。まだなら画面を出して、［同意して開く］で true・それ以外で false。
// options：doc（テストでは別の document）・storage・playClickSound（同意したとき）・playBackSound（やめたとき）
export function ensureYoutubeConsent({ doc = globalThis.document, storage = defaultStorage(), playClickSound = null, playBackSound = null } = {}) {
  if (hasYoutubeConsent(storage)) return Promise.resolve(true);
  if (pendingAnswer) return pendingAnswer;
  if (!doc?.body) return Promise.resolve(false); // 画面が無い所（node）では、同意したことにしない

  pendingAnswer = new Promise((resolve) => {
    const previousFocus = doc.activeElement;
    let settled = false;
    let onKeydown = null;
    const answer = (agreed) => {
      if (settled) return;
      settled = true;
      doc.removeEventListener("keydown", onKeydown);
      overlay.remove();
      if (agreed) {
        saveYoutubeConsent(storage);
        playClickSound?.();
      } else {
        playBackSound?.();
        // やめたときは、押したボタンへフォーカスを戻す（同意したときは、開く画面がフォーカスを決める）
        if (previousFocus?.isConnected) previousFocus.focus?.({ preventScroll: true });
      }
      resolve(agreed);
    };
    const { overlay, card, closeButton } = buildConsentSheet(doc, answer, { outdated: youtubeConsentStatus(storage) === "outdated" });
    // Esc は「今は使わない」。Tab は画面の中で回す（後ろの画面へ移らない）
    onKeydown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        answer(false);
        return;
      }
      if (event.key !== "Tab") return;
      const items = [...card.querySelectorAll(FOCUSABLE)];
      const first = items[0];
      const last = items[items.length - 1];
      const active = doc.activeElement;
      if (event.shiftKey && (active === first || !card.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !card.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };
    doc.addEventListener("keydown", onKeydown);
    doc.body.append(overlay);
    // 初めは［×］に置く（Enter で同意してしまわないように。ほかのシートと同じ）
    closeButton.focus({ preventScroll: true });
  }).finally(() => {
    pendingAnswer = null;
  });
  return pendingAnswer;
}
