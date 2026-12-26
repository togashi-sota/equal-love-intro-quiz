// YouTube の機能の同意の画面を短くした v468 のテスト（2026-12-27 v468 c15・本人の追加の依頼【2】）。
// 確かめること：
//   ・画面の文：本人の表示のイメージ（題名・本文・［今は使わない］［同意して開く］）と、規約のために足した1文
//     （［同意して開く］＝ YouTube 利用規約とプライバシーポリシーに同意する。開発者ポリシー III.A.1・III.A.2）
//   ・短さ：画面の字の数の上限・説明の箇条書きが無い・「YouTube API」「IP アドレス」などの仕組みの言葉を出さない
//   ・2つのリンク（YouTube 利用規約・このアプリのプライバシーポリシー）と並び（何に同意するかの1文はボタンのすぐ上）
//   ・同意の印の値は agreed-v1 のまま（版を上げない＝同意済みの人には出さない）・前の版の印の人には一言・取り消すとまた出る
//   ・画面から外した説明が privacy.html にある（YouTube API サービス・IP アドレス・端末から API を呼ばない・アカウントを使わない・
//     Google プライバシーポリシーへのリンク・YouTube 利用規約へのリンク・新しい題名）・最終更新日が2か所で同じ
//   ・入口（図鑑・出演図鑑・案内・お知らせ・設定）は、どれも同じ同意の画面（ensureYoutubeConsent）を通る（ソースの確かめ）
// 画面は、読み込みの起きない別の document（createHTMLDocument）の中だけで作る。端末の本物の同意の印には触れない（偽の storage）。
import { assertEqual } from "./test-utils.js";
import {
  YOUTUBE_CONSENT_KEY,
  YOUTUBE_CONSENT_VALUE,
  YOUTUBE_CONSENT_VERSION,
  youtubeConsentStatus,
  revokeYoutubeConsent,
  resetYoutubeConsentMemoryForTest,
} from "../js/youtubeConsentState.js";
import * as consentSheet from "../js/youtubeConsent.js";

function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return { getItem: (key) => (map.has(key) ? map.get(key) : null), setItem: (key, value) => map.set(key, String(value)), removeItem: (key) => map.delete(key), map };
}

// 画像を読み込まない document
function quietDocument() {
  return document.implementation.createHTMLDocument("c15");
}

async function fetchText(path) {
  const response = await fetch(path, { cache: "no-store" });
  return { ok: response.ok, text: await response.text() };
}

const T = consentSheet.YOUTUBE_CONSENT_TEXTS;
const overlayIn = (doc) => doc.getElementById(consentSheet.YOUTUBE_CONSENT_OVERLAY_ID);

export async function runYoutubeConsentV468Tests() {
  console.log("--- YouTube の機能の同意（v468 c15：短い同意の画面） ---");
  consentSheet.resetYoutubeConsentForTest();

  // ---- 1. 文（本人の表示のイメージ＋規約のための1文） ----
  assertEqual(
    [T.title, T.lead, T.decline, T.agree],
    ["YouTubeの公式動画を楽しむ", "この機能ではYouTubeのサービスを利用します。利用規約とプライバシーポリシーをご確認ください。", "今は使わない", "同意して開く"],
    "v468 同意の画面：題名・本文・ボタンの名前は本人の表示のイメージのまま"
  );
  assertEqual(
    [T.ask, T.titleParts.join("") === T.title, T.termsLink, T.policyLink],
    ["［同意して開く］を押すと、YouTube 利用規約とプライバシーポリシーに同意したことになります。", true, "YouTube 利用規約", "このアプリのプライバシーポリシー"],
    "v468 同意の画面：［同意して開く］の意味の1文（III.A.1・III.A.2）・題名の折り方・リンクの字"
  );
  assertEqual([T.note.includes("ほかの機能はそのまま使えます"), T.note.includes("［設定・データ管理］からいつでも取り消せます"), "points" in T, "googleLink" in T], [true, true, false, false], "v468 同意の画面：小さな注記（同意しなくても使える・取り消せる）。説明の箇条書きと Google のリンクの文は無い");

  // ---- 2. 組み立て（短さ・リンク・並び） ----
  {
    const doc = quietDocument();
    const storage = fakeStorage();
    const pending = consentSheet.ensureYoutubeConsent({ doc, storage });
    const overlay = overlayIn(doc);
    const card = overlay.querySelector(".modal-card");
    const text = card.textContent.replace(/\s+/g, "");
    assertEqual([...card.children].map((child) => child.className.split(" ").find((name) => name.startsWith("youtube-consent-") || name === "modal-close-button")), ["modal-close-button", "youtube-consent-title", "youtube-consent-lead", "youtube-consent-links", "youtube-consent-note", "youtube-consent-actions"], "v468 同意の画面：並び（［×］→ 題名 → 本文 → リンク → 注記 → ボタンの段）");
    const actionsBox = card.querySelector(".youtube-consent-actions");
    assertEqual([...actionsBox.children].map((child) => child.className.split(" ").find((name) => name.startsWith("youtube-consent-"))), ["youtube-consent-ask", "youtube-consent-decline", "youtube-consent-agree"], "v468 同意の画面：何に同意するかの1文はボタンの段（下に貼りつく所）の頭（横向きでも［同意して開く］と一緒に見える）");
    // v467 の画面は 452 字（空白を除く・［×］を含む。2026-12-27 に v467 の文から数えた）。短くした画面は、その半分（226 字）以下にする（v468 は 202 字）
    assertEqual(text.length <= 226, true, `v468 同意の画面：字の数は v467（452 字）の半分以下（今 ${text.length} 字）`);
    assertEqual(["YouTube API", "YouTubeAPI", "IP アドレス", "IPアドレス", "API は呼ばず", "アカウント"].filter((word) => card.textContent.includes(word)), [], "v468 同意の画面：仕組みの言葉（YouTube API・IP アドレス・アカウント）は出さない");
    assertEqual([card.querySelectorAll("ul.youtube-consent-points, img, iframe, video").length, card.querySelectorAll("li").length], [0, 2], "v468 同意の画面：箇条書きの説明・画像・動画は無い（li はリンクの2つだけ）");
    const links = [...card.querySelectorAll("a")].map((link) => [link.textContent, link.getAttribute("href"), link.getAttribute("target")]);
    assertEqual(links, [["YouTube 利用規約", "https://www.youtube.com/t/terms", "_blank"], ["このアプリのプライバシーポリシー", "privacy.html#youtube", null]], "v468 同意の画面：リンクは YouTube 利用規約（新しいタブ）とこのアプリのプライバシーポリシー（同じタブ）の2つ");
    assertEqual([card.getAttribute("aria-describedby"), card.querySelector(".youtube-consent-ask")?.id], [`${consentSheet.YOUTUBE_CONSENT_OVERLAY_ID}-lead ${consentSheet.YOUTUBE_CONSENT_OVERLAY_ID}-ask`, `${consentSheet.YOUTUBE_CONSENT_OVERLAY_ID}-ask`], "v468 同意の画面：読み上げでは本文と「何に同意するか」を読む");
    assertEqual([...card.querySelectorAll("[data-youtube-consent]")].map((button) => button.textContent), ["今は使わない", "同意して開く"], "v468 同意の画面：ボタンの並び（今は使わない → 同意して開く）");
    card.querySelector('[data-youtube-consent="agree"]').click();
    assertEqual([await pending, storage.map.get(YOUTUBE_CONSENT_KEY), storage.map.size, overlayIn(doc)], [true, "agreed-v1", 1, null], "v468 同意：［同意して開く］で印 agreed-v1 だけを記録して閉じる");
    consentSheet.resetYoutubeConsentForTest();
  }

  // ---- 3. 版・同意済み・前の版・取り消し ----
  {
    assertEqual([YOUTUBE_CONSENT_VERSION, YOUTUBE_CONSENT_VALUE], [1, "agreed-v1"], "v468 同意の版：1 のまま（同意の相手が変わらないので聞き直さない）");
    const agreedDoc = quietDocument();
    const agreedStorage = fakeStorage({ [YOUTUBE_CONSENT_KEY]: "agreed-v1" });
    const already = await consentSheet.ensureYoutubeConsent({ doc: agreedDoc, storage: agreedStorage });
    assertEqual([already, overlayIn(agreedDoc)], [true, null], "v468 同意済み（agreed-v1）の人：短い画面も出さずにすぐ開く");

    const oldDoc = quietDocument();
    const oldStorage = fakeStorage({ [YOUTUBE_CONSENT_KEY]: "agreed-v0" });
    const oldPending = consentSheet.ensureYoutubeConsent({ doc: oldDoc, storage: oldStorage });
    const outdatedLine = oldDoc.querySelector(".youtube-consent-lead .youtube-consent-outdated")?.textContent ?? null;
    oldDoc.querySelector('[data-youtube-consent="decline"]').click();
    assertEqual([outdatedLine, await oldPending, oldStorage.map.get(YOUTUBE_CONSENT_KEY)], [T.outdated, false, "agreed-v0"], "v468 前の版の印：短い画面でも本文の頭に「変わったので、もう一度」の一言・断っても印は変えない");
    consentSheet.resetYoutubeConsentForTest();

    // 取り消し → 状態は none → 次に使うときに短い画面がまた出る → もう一度同意できる
    const storage = fakeStorage({ [YOUTUBE_CONSENT_KEY]: "agreed-v1" });
    revokeYoutubeConsent(storage);
    const doc = quietDocument();
    const status = youtubeConsentStatus(storage);
    const pending = consentSheet.ensureYoutubeConsent({ doc, storage });
    const shown = Boolean(overlayIn(doc)?.querySelector(".youtube-consent-ask"));
    const outdatedAfterRevoke = doc.querySelector(".youtube-consent-outdated");
    doc.querySelector('[data-youtube-consent="agree"]').click();
    assertEqual([status, shown, outdatedAfterRevoke, await pending, storage.map.get(YOUTUBE_CONSENT_KEY)], ["none", true, null, true, "agreed-v1"], "v468 取り消し：取り消すと短い画面がまた出る（前の版の一言は出さない）・もう一度同意できる");
    revokeYoutubeConsent(storage);
    resetYoutubeConsentMemoryForTest();
    consentSheet.resetYoutubeConsentForTest();
  }

  // ---- 4. 押せる大きさ（本物の document で並べて測る。画像は無いので通信は起きない） ----
  {
    const storage = fakeStorage();
    const pending = consentSheet.ensureYoutubeConsent({ storage });
    const card = overlayIn(document).querySelector(".modal-card");
    const small = [...card.querySelectorAll("a, button")].map((element) => [element.textContent, element.offsetHeight]).filter(([, height]) => height < 44);
    const linksStyle = getComputedStyle(card.querySelector(".youtube-consent-links"));
    const actionsStyle = getComputedStyle(card.querySelector(".youtube-consent-actions"));
    const askBox = card.querySelector(".youtube-consent-ask").getBoundingClientRect();
    const agreeBox = card.querySelector('[data-youtube-consent="agree"]').getBoundingClientRect();
    assertEqual([small, linksStyle.display, linksStyle.flexWrap], [[], "flex", "wrap"], "v468 同意の画面：リンク・ボタン・［×］は 44px 以上・2つのリンクは横に並べて折り返す");
    assertEqual([actionsStyle.position, actionsStyle.flexWrap, askBox.bottom <= agreeBox.top + 1], ["sticky", "wrap", true], "v468 同意の画面：ボタンの段は下に貼りつき、何に同意するかの1文はボタンの上の行");
    card.querySelector(".modal-close-button").click();
    assertEqual([await pending, storage.map.size], [false, 0], "v468 同意の画面：［×］は何も記録しない");
    consentSheet.resetYoutubeConsentForTest();
  }
}

export async function runYoutubeConsentV468PageTests() {
  console.log("--- YouTube の機能の同意（v468 c15：ページと入口） ---");
  // ---- 5. 画面から外した説明は privacy.html にある ----
  const page = await fetchText("privacy.html");
  const doc = new DOMParser().parseFromString(page.text, "text/html");
  const youtubeText = (doc.getElementById("youtube")?.textContent ?? "").replace(/\s+/g, " ");
  assertEqual(
    ["YouTube API サービス", "IP アドレス", "皆さんの端末から YouTube API を呼ぶことはありません", "YouTube のアカウントは使いません", "「YouTubeの公式動画を楽しむ」という短い確認", "1回だけ", "ほかの機能は、そのまま使えます", "同意の取り消し"].filter((word) => !youtubeText.includes(word)),
    [],
    "v468 ページ：同意の画面から外した説明（API・IP アドレス・端末から API を呼ばない・アカウント・1回だけ）と新しい題名が「1. YouTube」にある"
  );
  assertEqual(
    [doc.querySelector('#youtube a[href="https://www.google.com/policies/privacy"]') !== null, doc.querySelector('#youtube a[href="https://www.youtube.com/t/terms"]') !== null, consentSheet.GOOGLE_PRIVACY_URL, consentSheet.YOUTUBE_TERMS_URL],
    [true, true, "https://www.google.com/policies/privacy", "https://www.youtube.com/t/terms"],
    "v468 ページ：Google プライバシーポリシー（III.A.2.c）と YouTube 利用規約へのリンクがある（同意の画面と同じ URL）"
  );
  assertEqual(youtubeText.includes("「YouTube の機能を使う前に」"), false, "v468 ページ：前の題名は残していない");
  const dates = [...doc.querySelectorAll(".pp-updated")].map((node) => node.textContent.trim());
  assertEqual([dates.length, new Set(dates).size, dates[0]], [2, 1, "最終更新日：2026年12月27日"], "v468 ページ：最終更新日は2か所で同じ（2026年12月27日）");

  // ---- 6. 入口：どれも同じ同意の画面を通る ----
  const [entry, main, state, hint, updates, revoke] = await Promise.all(
    ["js/officialVideosEntry.js", "js/main.js", "js/youtubeConsentState.js", "js/youtubeConsentHint.js", "js/appUpdatesPanel.js", "js/youtubeConsentRevoke.js"].map((path) => fetchText(path).then((result) => result.text))
  );
  assertEqual(
    [
      /consent\.ensureYoutubeConsent\(/.test(entry), // MV・公式動画図鑑（MV ギャラリー・今日のMV・再生記念・質問AI のボタンもここを通る）
      /consent\.ensureYoutubeConsent\(/.test(main), // YouTube 出演図鑑
      /import\("\.\/youtubeConsent\.js"\)[\s\S]{0,80}ensureYoutubeConsent\(/.test(state), // requestYoutubeConsent → 同じ画面
      /requestYoutubeConsent\(/.test(hint), // 楽曲一覧の案内
      /requestYoutubeConsent\(/.test(updates), // アプリのお知らせ
      /requestYoutubeConsent\)/.test(revoke), // 設定の［同意の画面を開く］
    ],
    [true, true, true, true, true, true],
    "v468 入口：図鑑・出演図鑑・楽曲一覧の案内・お知らせ・設定は、どれも同じ短い同意の画面を開く"
  );
}
