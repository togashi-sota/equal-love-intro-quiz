// 【2026-12-05 v438 新設】試験版（js/previewBuild.js の印があるとき）だけ読み込む、画面の札と説明。
// main.js が起動のときに initPreviewBuildUi(PREVIEW_BUILD) を呼ぶ。本番では印が無い（null）ので何もしない（tests/previewBuild.test.js で確かめている）。
//
// 出すもの（どれも、押す・読むの邪魔をしない大きさ）
//   ・画面の一番上の細い帯（しま模様。指は通す）と、右上の小さな「試験版」の札 … どの画面でも試験版と分かる
//   ・ホームの上の説明のカード … 本番と別の保存場所であること・使えない機能
//   ・Firebase が要る画面（オンライン対戦・フレンド・ランキング・バックアップの管理）と、データ管理の
//     「機種変更・データ引き継ぎ」「データを復旧する」の中の説明 … 押しても進まないのは正常、と分かるように
// 画面の文字・ボタンの動きは変えない（説明を足すだけ）。

export const PREVIEW_UNAVAILABLE_SCREEN_IDS = Object.freeze([
  "online-battle-entry-screen",
  "online-battle-create-screen",
  "online-battle-join-screen",
  "online-battle-lobby-screen",
  "fan-profiles-screen",
  "time-attack-leaderboard-screen",
  "admin-backup-screen",
]);

// データ管理の中の、Firebase が要る折りたたみ
export const PREVIEW_UNAVAILABLE_SECTION_IDS = Object.freeze(["device-transfer-section", "data-recovery-section"]);

export const PREVIEW_UNAVAILABLE_TEXT =
  "この試験版では使えません。本番の Firebase につながないため、オンライン対戦・フレンド・ランキング・クラウドのバックアップ・機種変更の引き継ぎは動きません（押しても進まないのは正常です）。";

const STYLE_ID = "preview-build-style";
const HOME_CARD_ID = "preview-build-home-card";
const BADGE_ID = "preview-build-badge";
const STRIPE_ID = "preview-build-stripe";
const NOTICE_CLASS = "preview-build-notice";
const PREVIEW_THEME_COLOR = "#7d6cf2";

const PREVIEW_STYLE = `
#${STRIPE_ID} {
  position: fixed; top: 0; left: 0; right: 0; height: 5px; z-index: 2147483000; pointer-events: none;
  background: repeating-linear-gradient(135deg, #7d6cf2 0 10px, #ffd93d 10px 20px);
}
#${BADGE_ID} {
  position: fixed; top: calc(env(safe-area-inset-top, 0px) + 6px); right: calc(env(safe-area-inset-right, 0px) + 6px);
  z-index: 2147483000; pointer-events: none; padding: 2px 8px; border-radius: 999px;
  background: rgba(125, 108, 242, 0.88); color: #fff; font-size: 11px; font-weight: 700; line-height: 1.6; letter-spacing: 0.04em;
}
#${HOME_CARD_ID}, .${NOTICE_CLASS} {
  margin: 10px 0; padding: 10px 12px; border-radius: 14px; border: 2px dashed #7d6cf2;
  background: #f3f0ff; color: #3b2f7a; font-size: 13px; line-height: 1.6; overflow-wrap: anywhere;
}
#${HOME_CARD_ID} b { display: block; font-size: 14px; margin-bottom: 2px; }
#${HOME_CARD_ID} p { margin: 4px 0 0; }
#${HOME_CARD_ID} small { display: block; margin-top: 4px; color: #6a5fb0; font-size: 11px; }
`;

function formatServedAt(servedAt) {
  const date = new Date(servedAt);
  if (!servedAt || Number.isNaN(date.getTime())) return "";
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getMonth() + 1}/${date.getDate()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

// ホームの説明のカードの中身（テストから文言を確かめられるように、組み立てだけを分ける）
export function buildPreviewHomeCardLines(previewBuild) {
  const title = `試験版（${previewBuild.label}）`;
  const details = [previewBuild.version, previewBuild.commit, formatServedAt(previewBuild.servedAt)].filter(Boolean).join("・");
  return {
    title,
    storage: "本番のアプリとは別の保存場所で動いています。ここで遊んだ記録・写真・取り込んだ音源は本番のアプリに入らず、本番のデータも変わりません。",
    unavailable: "オンライン対戦・フレンド・ランキング・クラウドのバックアップ・機種変更の引き継ぎは、この試験版では使えません（本番の Firebase につながないため）。",
    details: details ? `配信：${details}` : "",
  };
}

function createNotice(doc) {
  const notice = doc.createElement("p");
  notice.className = NOTICE_CLASS;
  notice.setAttribute("role", "note");
  notice.textContent = PREVIEW_UNAVAILABLE_TEXT;
  return notice;
}

// 画面の見出し（.list-header）のすぐ下に置く。見出しが無ければ一番上。
function insertNoticeIntoScreen(doc, screen) {
  if (!screen || screen.querySelector(`:scope > .${NOTICE_CLASS}`)) return false;
  const header = screen.querySelector(":scope > .list-header");
  const notice = createNotice(doc);
  if (header) header.after(notice);
  else screen.prepend(notice);
  return true;
}

// 折りたたみ（details）の見出し（summary）のすぐ下に置く。
function insertNoticeIntoSection(doc, section) {
  if (!section || section.querySelector(`:scope > .${NOTICE_CLASS}`)) return false;
  const summary = section.querySelector(":scope > summary");
  const notice = createNotice(doc);
  if (summary) summary.after(notice);
  else section.prepend(notice);
  return true;
}

function insertHomeCard(doc, previewBuild) {
  const home = doc.getElementById("start-screen");
  if (!home || doc.getElementById(HOME_CARD_ID)) return false;
  const lines = buildPreviewHomeCardLines(previewBuild);
  const card = doc.createElement("div");
  card.id = HOME_CARD_ID;
  card.setAttribute("role", "note");
  const title = doc.createElement("b");
  title.textContent = lines.title;
  const storage = doc.createElement("p");
  storage.textContent = lines.storage;
  const unavailable = doc.createElement("p");
  unavailable.textContent = lines.unavailable;
  card.append(title, storage, unavailable);
  if (lines.details) {
    const details = doc.createElement("small");
    details.textContent = lines.details;
    card.append(details);
  }
  // プレイヤーの帯（.home-topbar）のすぐ下。無ければホームの一番上
  const topbar = home.querySelector(":scope > .home-topbar");
  if (topbar) topbar.after(card);
  else home.prepend(card);
  return true;
}

// 試験版の札と説明を出す。2回呼んでも重ねて出さない。印が無ければ何もしない。
export function initPreviewBuildUi(previewBuild, doc = document) {
  if (!previewBuild || !doc?.documentElement) return { applied: false, notices: 0 };
  doc.documentElement.dataset.previewBuild = "on";
  if (!doc.title.startsWith("［試験版］")) doc.title = `［試験版］${doc.title}`;
  doc.querySelector('meta[name="theme-color"]')?.setAttribute("content", PREVIEW_THEME_COLOR);

  if (!doc.getElementById(STYLE_ID)) {
    const style = doc.createElement("style");
    style.id = STYLE_ID;
    style.textContent = PREVIEW_STYLE;
    doc.head.append(style);
  }
  if (!doc.getElementById(STRIPE_ID)) {
    const stripe = doc.createElement("div");
    stripe.id = STRIPE_ID;
    stripe.setAttribute("aria-hidden", "true");
    doc.body.append(stripe);
  }
  if (!doc.getElementById(BADGE_ID)) {
    const badge = doc.createElement("div");
    badge.id = BADGE_ID;
    badge.textContent = "試験版";
    doc.body.append(badge);
  }
  insertHomeCard(doc, previewBuild);
  let notices = 0;
  PREVIEW_UNAVAILABLE_SCREEN_IDS.forEach((id) => {
    if (insertNoticeIntoScreen(doc, doc.getElementById(id))) notices += 1;
  });
  PREVIEW_UNAVAILABLE_SECTION_IDS.forEach((id) => {
    if (insertNoticeIntoSection(doc, doc.getElementById(id))) notices += 1;
  });
  return { applied: true, notices };
}
