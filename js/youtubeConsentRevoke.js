// 設定の「YouTube の機能の同意」（2026-12-27 v467 pp14・本人の依頼【4】「設定から同意を取り消せるか」）。
//
// 【何をするか】設定・データ管理の行［YouTube の機能の同意］を押すと、小さなシートで今の状態を見せる。
//   - 同意しているとき：［同意を取り消す］。押すと、その場で次のことをする（開き直さなくてよい）。
//     1. 端末の同意の印を消す（js/youtubeConsentState.js の revokeYoutubeConsent。受け手に知らせる）
//     2. 読み込んだ YouTube API のデータ（出演図鑑・再生回数）をメモリーから捨てる → ホームの札・検索・質問AI・メンバーのページ・
//        聖地の新しい MV・お知らせの MV の項目が出なくなる（どれも同意の前と同じ形）
//     3. 端末の控えを消す：Service Worker の箱 equal-love-youtube-data（出演図鑑の data/youtube-appearances.json の写し）。
//        再生回数はもともと端末に保存しない（no-store・箱に入れない）。サムネイルも保存しない（Service Worker は素通し）
//     4. 画面に出ている YouTube の画像（i.ytimg.com・img.youtube.com）と埋め込みプレーヤー（youtube-nocookie.com）を外す。
//        MV・公式動画図鑑の画面は捨てる（次に開くときに同意を聞いてから作り直す）
//   - 同意していないとき：［同意の画面を開く］（2つの図鑑の入口と同じ同意の画面）。
// 【消さないもの】ゲームの記録・お気に入り・聖地の記録など、YouTube と関係ない端末の記録には触れない。
//   ブラウザの HTTP キャッシュは、ページの JS からは消せない（技術的にできない）。YouTube のデータは no-store で読むので、
//   そもそも入れていない（js/officialVideos.js・js/youtubeAppearanceData.js）。サムネイルの画像はブラウザがふつうに持つことがある
//   （YouTube の画像の決まりで扱われる）→ 取り消しのあとに［読み込み直す］を出す（質問AI のすでに出した答えの文なども消える）。
// 【読み込み】起動では読まない。設定の行を押したときに import() で読む。

import { hasYoutubeConsent, revokeYoutubeConsent, requestYoutubeConsent } from "./youtubeConsentState.js";
import { clearYoutubeAppearanceData } from "./youtubeAppearanceData.js";

export const YOUTUBE_CONSENT_SETTINGS_ID = "youtube-consent-settings";
// Service Worker の箱（sw.js の YOUTUBE_DATA_CACHE_NAME と同じ名前）
export const YOUTUBE_DATA_CACHE_NAMES = Object.freeze(["equal-love-youtube-data"]);
const YOUTUBE_MEDIA_SRC = /^https:\/\/([a-z0-9-]+\.)*(ytimg\.com|img\.youtube\.com|youtube-nocookie\.com|youtube\.com\/embed)\b/i;

export const YOUTUBE_CONSENT_SETTINGS_TEXTS = Object.freeze({
  title: "YouTube の機能の同意",
  // 題名の折り返しの位置（狭い画面で「YouTube／の機能の同意」と折れないように。同意の画面と同じ作り）
  titleParts: Object.freeze(["YouTube の機能の", "同意"]),
  agreed: "この端末では、YouTube の機能に同意しています。",
  none: "この端末では、YouTube の機能に同意していません。ゲームなど、ほかの機能はそのまま使えます。",
  revokeLead: "取り消すと、MV・公式動画図鑑と YouTube 出演図鑑は、次に開くときにもう一度同意を聞きます。再生回数・出演動画などの YouTube の情報と、MV の画像は、同意するまで出しません。ゲームの記録・お気に入りなどは消えません。",
  revoke: "同意を取り消す",
  open: "同意の画面を開く",
  close: "閉じる",
  revoked: "取り消しました。YouTube から取った情報を、この端末のメモリーと控えから消しました。",
  reloadLead: "すでに表示した答えの文なども消すには、アプリを読み込み直してください。",
  reload: "読み込み直す",
  notStored: "（この端末には同意を保存できませんでした。このページを開いている間だけ取り消した扱いです）",
});

// 画面に出ている YouTube の画像・埋め込みを外す。戻り値：外した数
export function purgeYoutubeMediaFromDocument(doc = globalThis.document) {
  if (!doc) return 0;
  let removed = 0;
  doc.querySelectorAll("img, iframe").forEach((node) => {
    const src = String(node.getAttribute("src") ?? "");
    if (!YOUTUBE_MEDIA_SRC.test(src)) return;
    // 楽曲一覧・＝LOVEについての MV の画像は、リンクの箱ごと外す（すぐ下に［MVを見る］がある）
    const thumbLink = node.closest?.(".track-mv-thumb");
    if (thumbLink) thumbLink.remove();
    else {
      node.removeAttribute("src"); // 読み込みの途中なら止める
      node.remove();
    }
    removed += 1;
  });
  // MV・公式動画図鑑の画面（再生回数の文を含む）は捨てる。次に開くときに同意を聞いてから作り直す（js/officialVideosScreen.js）
  doc.querySelectorAll(".ovd-overlay").forEach((overlay) => overlay.remove());
  return removed;
}

// 端末の Service Worker の箱から YouTube のデータの控えを消す。戻り値：消した箱の数
export async function deleteYoutubeDataCaches(cachesApi = globalThis.caches) {
  if (!cachesApi?.delete) return 0;
  let deleted = 0;
  for (const name of YOUTUBE_DATA_CACHE_NAMES) {
    try {
      if (await cachesApi.delete(name)) deleted += 1;
    } catch {
      // 使えない端末（プライベートブラウズなど）：消すものも無い
    }
  }
  return deleted;
}

// 取り消しと後片付けをまとめて行う。deps はテストで差し替える
export async function revokeYoutubeConsentAndClean({
  doc = globalThis.document,
  cachesApi = globalThis.caches,
  storage,
  loadOfficialVideos = () => import("./officialVideos.js"),
} = {}) {
  const stored = revokeYoutubeConsent(storage);
  clearYoutubeAppearanceData();
  try {
    (await loadOfficialVideos())?.resetOfficialVideoStats?.();
  } catch {
    // 図鑑の部品が読めない（オフラインで箱にも無い）：まだ一度も読んでいないので、捨てるものも無い
  }
  const removedMedia = purgeYoutubeMediaFromDocument(doc);
  const deletedCaches = await deleteYoutubeDataCaches(cachesApi);
  return { stored, removedMedia, deletedCaches };
}

function el(doc, tag, className, text) {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// 設定のシートを開く。onChange()：同意の状態が変わったら呼ぶ（設定の行の説明を書き直す）。reload：テストで差し替える
export function openYoutubeConsentSettings({ doc = globalThis.document, onChange = null, reload = () => globalThis.location?.reload(), ...deps } = {}) {
  if (!doc?.body) return null;
  doc.getElementById(YOUTUBE_CONSENT_SETTINGS_ID)?.remove();
  const previousFocus = doc.activeElement;
  const overlay = el(doc, "div", "modal-overlay youtube-consent-overlay youtube-consent-settings");
  overlay.id = YOUTUBE_CONSENT_SETTINGS_ID;
  const card = el(doc, "div", "modal-card youtube-consent-card");
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-modal", "true");
  card.setAttribute("aria-labelledby", `${YOUTUBE_CONSENT_SETTINGS_ID}-title`);
  const closeButton = el(doc, "button", "modal-close-button", "×");
  closeButton.type = "button";
  closeButton.setAttribute("aria-label", YOUTUBE_CONSENT_SETTINGS_TEXTS.close);
  const title = el(doc, "h2", "youtube-consent-title");
  title.id = `${YOUTUBE_CONSENT_SETTINGS_ID}-title`;
  YOUTUBE_CONSENT_SETTINGS_TEXTS.titleParts.forEach((part, index) => {
    if (index > 0) title.append(doc.createElement("wbr"));
    title.append(el(doc, "span", "youtube-consent-title-part", part));
  });
  const body = el(doc, "div", "youtube-consent-settings-body");
  body.setAttribute("aria-live", "polite");
  card.append(closeButton, title, body);
  overlay.append(card);

  let onKeydown = null;
  const close = () => {
    doc.removeEventListener("keydown", onKeydown);
    overlay.remove();
    if (previousFocus?.isConnected) previousFocus.focus?.({ preventScroll: true });
  };
  onKeydown = (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
    }
  };
  closeButton.addEventListener("click", close);
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) close();
  });

  const button = (label, className, onClick) => {
    const node = el(doc, "button", className, label);
    node.type = "button";
    node.addEventListener("click", onClick);
    return node;
  };
  const actions = (...buttons) => {
    const row = el(doc, "div", "button-row youtube-consent-actions");
    row.append(...buttons);
    return row;
  };

  const draw = (result = null) => {
    body.replaceChildren();
    if (result) {
      body.append(el(doc, "p", "youtube-consent-lead", YOUTUBE_CONSENT_SETTINGS_TEXTS.revoked));
      if (!result.stored) body.append(el(doc, "p", "youtube-consent-note", YOUTUBE_CONSENT_SETTINGS_TEXTS.notStored));
      body.append(el(doc, "p", "youtube-consent-note", YOUTUBE_CONSENT_SETTINGS_TEXTS.reloadLead));
      body.append(actions(button(YOUTUBE_CONSENT_SETTINGS_TEXTS.close, "secondary-button", close), button(YOUTUBE_CONSENT_SETTINGS_TEXTS.reload, "primary-button youtube-consent-reload", () => reload())));
      return;
    }
    if (hasYoutubeConsent(deps.storage)) {
      body.append(el(doc, "p", "youtube-consent-lead", YOUTUBE_CONSENT_SETTINGS_TEXTS.agreed), el(doc, "p", "youtube-consent-note", YOUTUBE_CONSENT_SETTINGS_TEXTS.revokeLead));
      const revoke = button(YOUTUBE_CONSENT_SETTINGS_TEXTS.revoke, "primary-button youtube-consent-revoke", async () => {
        revoke.disabled = true;
        const outcome = await revokeYoutubeConsentAndClean({ doc, ...deps });
        onChange?.();
        draw(outcome);
      });
      revoke.dataset.youtubeConsent = "revoke";
      body.append(actions(button(YOUTUBE_CONSENT_SETTINGS_TEXTS.close, "secondary-button", close), revoke));
    } else {
      body.append(el(doc, "p", "youtube-consent-lead", YOUTUBE_CONSENT_SETTINGS_TEXTS.none));
      const open = button(YOUTUBE_CONSENT_SETTINGS_TEXTS.open, "primary-button youtube-consent-open", async () => {
        close(); // 同意の画面と重ねない
        const agreed = await (deps.request ?? requestYoutubeConsent)({ doc, storage: deps.storage });
        if (agreed) onChange?.();
      });
      open.dataset.youtubeConsent = "open";
      body.append(actions(button(YOUTUBE_CONSENT_SETTINGS_TEXTS.close, "secondary-button", close), open));
    }
  };
  draw();
  doc.addEventListener("keydown", onKeydown);
  doc.body.append(overlay);
  closeButton.focus({ preventScroll: true });
  return overlay;
}
