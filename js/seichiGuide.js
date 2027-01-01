// 聖地巡礼モードの「使い方」（図解のガイド）を担当するファイル（2026-12-03 UX v2 新設）。
//
// 【なぜ必要か】本人の実機の感想：「開いたらちょっと使いづらい。使い方みたいなのでポンと図が出てわかるようにしてほしい」
// 「自分の写真とかもどうやって保存するのか、どういう機能があるのか、自分で探さないといけない」。
// そこで、初めてモードを開いたときに4つの図（①探す ②♡で行きたい場所に ③同じ場所で写真 ④思い出を残す）を出す。
// ・スキップ・戻る・次へ・はじめる。一度見たら毎回は出さない（端末に覚える：js/seichiModel.js の SEICHI_GUIDE_SEEN_KEY）
// ・モードの上の［使い方］からいつでも出せる
// ・図はオリジナルの SVG（決まった絵。データは入れない）。写真・公式の画像は使わない
// ・アプリの共通のモーダル（.modal-overlay）の形にする：端末の「戻る」で閉じる（js/appHistory.js が閉じるボタン〈id が -close で終わる〉を押す）・
//   浮く［戻る］を出さない（js/floatingBack.js）
import { readSeichiGuideSeen, markSeichiGuideSeen, youtubeThumbnailUrl, osmTilesAround } from "./seichiModel.js";
import { OSM_TILE_URL } from "./seichiMap.js";
import { canLoadYoutubeMedia } from "./youtubeConsentState.js";
import { RELATED_VIDEO_BADGE } from "./seichiArt.js";

// ---- 【第4段階】本物の画像の図（持ち主の希望「イラストじゃなくて本物の写真に」） ----
// 使うのは、アプリで今も使っているものだけ：公式 YouTube の MV のサムネイル（データの url から・img.youtube.com・referrer を送らない）と、
// OpenStreetMap の地図の画像（tile.openstreetmap.org・その手順を開いたときに数枚だけ・出典を必ず出す）。
// どちらもアプリ・Service Worker に保存しない（sw.js で素通し）。施設の写真など、権利の確かめられない画像は使わない。
// 1枚でも読めない（電波が無いなど）ときは、その図をまるごと今のイラストに戻す。
// 見本（どの MV・どの場所か）は js/seichiModel.js の pickGuideSample（1か所にまとめてある）。
const OSM_COPYRIGHT_URL = "https://www.openstreetmap.org/copyright";
// 画像の URL を作る関数（テストでは、外へ出ない画像に差し替える：options.thumbUrl・options.tileUrl）
// 【v467 pp14】MV のサムネイルは YouTube への通信なので、YouTube の機能に同意したあとだけ（同意の前は null → その図はイラスト）
const defaultUrls = {
  thumb: (videoId) => (canLoadYoutubeMedia() ? youtubeThumbnailUrl(videoId) : null),
  tile: (tile) => OSM_TILE_URL.replace("{z}", tile.z).replace("{x}", tile.x).replace("{y}", tile.y),
};
let urls = defaultUrls;

function realImage(src, className, { noReferrer = false } = {}) {
  const img = document.createElement("img");
  img.className = className;
  img.alt = "";
  img.decoding = "async";
  if (noReferrer) img.referrerPolicy = "no-referrer";
  if (src) img.src = src;
  else img.dataset.noSource = "true"; // 読み込まない画像（同意の前の YouTube の画像）。下でイラストに戻す
  return img;
}

function guideThumb(sample, label, extraClass = "") {
  const box = document.createElement("span");
  box.className = `seichi-guide-real-thumb ${extraClass}`.trim();
  box.append(realImage(urls.thumb(sample.videoId), "seichi-guide-real-img", { noReferrer: true }));
  const mark = document.createElement("span");
  mark.className = "seichi-guide-real-mark";
  mark.textContent = label;
  box.append(mark);
  return box;
}

// 本物の地図（OpenStreetMap のタイル。点を真ん中に）＋ピン＋出典
function guideMap(sample, { zoom = 14, width = 240, height = 110 } = {}) {
  const box = document.createElement("span");
  box.className = "seichi-guide-osm";
  box.style.aspectRatio = `${width} / ${height}`;
  osmTilesAround(sample.lat, sample.lng, zoom, width, height).forEach((tile) => {
    // OpenStreetMap のタイルは、利用の決まりにそって referrer を送る（Leaflet の地図と同じ）
    const img = realImage(urls.tile(tile), "seichi-guide-osm-tile");
    img.style.left = `${(tile.left / width) * 100}%`;
    img.style.top = `${(tile.top / height) * 100}%`;
    img.style.width = `${(256 / width) * 100}%`;
    img.style.height = `${(256 / height) * 100}%`;
    box.append(img);
  });
  const pin = document.createElement("span");
  pin.className = "seichi-guide-osm-pin";
  pin.innerHTML = '<svg viewBox="0 0 24 30" aria-hidden="true"><path d="M12 29s-10-9.2-10-17a10 10 0 0 1 20 0c0 7.8-10 17-10 17Z" fill="#ff4f96" stroke="#fff" stroke-width="2"/><circle cx="12" cy="12" r="3.6" fill="#fff"/></svg>';
  const credit = document.createElement("a");
  credit.className = "seichi-guide-osm-credit";
  credit.href = OSM_COPYRIGHT_URL;
  credit.target = "_blank";
  credit.rel = "noopener noreferrer";
  credit.textContent = "© OpenStreetMap contributors";
  box.append(pin, credit);
  return box;
}

function miniCard(sample, timeText) {
  const card = document.createElement("span");
  card.className = "seichi-guide-mini-card";
  // 【v474 seichi 本人の依頼 §6】一覧のカードと同じ「関連動画」の札（写真の無い場所で、関係する公式の動画のサムネイルを出すときの言葉）
  const thumb = guideThumb(sample, RELATED_VIDEO_BADGE);
  const text = document.createElement("span");
  text.className = "seichi-guide-mini-text";
  const name = document.createElement("b");
  name.textContent = sample.spotName;
  const place = document.createElement("small");
  place.textContent = sample.place;
  const time = document.createElement("small");
  time.className = "seichi-guide-mini-time";
  time.textContent = timeText;
  text.append(name, place, time);
  card.append(thumb, text);
  return card;
}

function caption(text) {
  const element = document.createElement("span");
  element.className = "seichi-guide-cap";
  element.textContent = text;
  return element;
}

// 実際の画面の部品の見た目（♡ 行きたい・✓ 行った など）
function fakeButton(text, className = "") {
  const element = document.createElement("span");
  element.className = `seichi-guide-fake-button ${className}`.trim();
  element.textContent = text;
  return element;
}

function realVisual(stepId, sample) {
  const box = document.createElement("div");
  box.className = `seichi-guide-real seichi-guide-real--${stepId}`;
  if (stepId === "search") {
    // 【v438 UX 直し I-05】本文（［近くの聖地を探す］で近い順に）と同じ流れ：近くの聖地 → 場所を選ぶ ＋ ほかの探し方。
    // 前は「MV を選ぶ → 撮影地を選ぶ → 地図を見る」で本文と合わなかった。地図の画像は2枚目（行く）だけにして、1枚目は軽く
    const row = document.createElement("div");
    row.className = "seichi-guide-real-row";
    const first = document.createElement("span");
    first.className = "seichi-guide-real-cell";
    const near = fakeButton("◎ 近くの聖地を探す", "is-near");
    first.append(near, caption("今いる所から近い順"));
    const arrow = document.createElement("span");
    arrow.className = "seichi-guide-arrow";
    arrow.textContent = "→";
    const second = document.createElement("span");
    second.className = "seichi-guide-real-cell seichi-guide-real-cell--wide";
    second.append(miniCard(sample, `MV ${sample.timeLabel} 付近`), caption("場所を選ぶ"));
    row.append(first, arrow, second);
    const others = document.createElement("div");
    others.className = "seichi-guide-fake-actions";
    others.append(fakeButton("MV・作品"), fakeButton("メンバー"), fakeButton("地域"), fakeButton("名前で検索"));
    box.append(row, others, caption("ほかの探し方"));
  } else if (stepId === "go") {
    box.append(guideMap(sample, { zoom: 13, height: 110 }));
    const actions = document.createElement("div");
    actions.className = "seichi-guide-fake-actions";
    actions.append(fakeButton("♡ 行きたい", "is-wish"), fakeButton("行き方"), fakeButton("✓ 行った", "is-visited"));
    box.append(actions);
  } else if (stepId === "recreate") {
    const row = document.createElement("div");
    row.className = "seichi-guide-real-row";
    const ref = document.createElement("span");
    ref.className = "seichi-guide-real-cell";
    ref.append(guideThumb(sample, sample.timeLabel), caption("参考の場面"));
    const arrow = document.createElement("span");
    arrow.className = "seichi-guide-arrow";
    arrow.textContent = "→";
    const camera = document.createElement("span");
    camera.className = "seichi-guide-real-cell";
    const frame = document.createElement("span");
    frame.className = "seichi-guide-camera-frame";
    frame.append(realImage(urls.thumb(sample.videoId), "seichi-guide-real-img seichi-guide-ghost", { noReferrer: true }));
    const grid = document.createElement("span");
    grid.className = "seichi-guide-camera-grid";
    frame.append(grid, fakeButton("撮る", "is-shoot"));
    camera.append(frame, caption("重ねて撮る"));
    row.append(ref, arrow, camera);
    box.append(row);
  } else {
    const done = document.createElement("div");
    done.className = "seichi-guide-fake-done";
    done.append(guideThumb(sample, "動画", "is-small"));
    const text = document.createElement("span");
    text.textContent = "✓ アルバムに保存しました";
    done.append(text);
    const stats = document.createElement("div");
    stats.className = "seichi-guide-fake-stats";
    [["♡", "2", "行きたい"], ["✓", "1", "行った"], ["写真", "3", "アルバム"]].forEach(([icon, count, label]) => {
      const stat = document.createElement("span");
      stat.className = "seichi-guide-fake-stat";
      stat.innerHTML = "<i></i><b></b><small></small>";
      stat.querySelector("i").textContent = icon;
      stat.querySelector("b").textContent = count;
      stat.querySelector("small").textContent = label;
      stats.append(stat);
    });
    box.append(done, stats, caption("マイ巡礼：アルバム・バックアップ"));
  }
  return box;
}

// 図（240×140）。色はアプリのピンク・白・淡い紫に合わせる
const STEP_ART = {
  search: `
    <rect x="4" y="8" width="232" height="124" rx="16" fill="#f4efff"/>
    <rect x="12" y="22" width="62" height="64" rx="10" fill="#fff" stroke="#e3d4f7" stroke-width="2"/>
    <circle cx="43" cy="43" r="13" fill="#d6336c"/>
    <circle cx="43" cy="43" r="7" stroke="#fff" stroke-width="2.2" fill="none"/><circle cx="43" cy="43" r="2.4" fill="#fff"/>
    <rect x="18" y="64" width="40" height="6" rx="3" fill="#4a2e42" opacity=".7"/>
    <rect x="18" y="74" width="28" height="5" rx="2.5" fill="#d9c3d0"/>
    <path d="M78 54h10M84 49l5 5-5 5" stroke="#ff4f96" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <rect x="92" y="22" width="62" height="64" rx="10" fill="#fff" stroke="#e3d4f7" stroke-width="2"/>
    <path d="M104 46s-6-5.5-6-10a6 6 0 0 1 12 0c0 4.5-6 10-6 10Z" fill="#ff4f96"/><circle cx="104" cy="36" r="2.2" fill="#fff"/>
    <rect x="114" y="32" width="34" height="6" rx="3" fill="#4a2e42" opacity=".7"/>
    <path d="M104 72s-6-5.5-6-10a6 6 0 0 1 12 0c0 4.5-6 10-6 10Z" fill="#b48cff"/><circle cx="104" cy="62" r="2.2" fill="#fff"/>
    <rect x="114" y="58" width="30" height="6" rx="3" fill="#d9c3d0"/>
    <path d="M158 54h10M164 49l5 5-5 5" stroke="#ff4f96" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <rect x="172" y="22" width="60" height="64" rx="10" fill="#e8f6ef" stroke="#bfe6d4" stroke-width="2"/>
    <path d="M172 70c20-6 30 6 60-6" stroke="#fff" stroke-width="5" fill="none"/>
    <path d="M196 22c4 22-6 40 4 64" stroke="#fff" stroke-width="4" fill="none"/>
    <path d="M214 58s-8-7-8-13a8 8 0 0 1 16 0c0 6-8 13-8 13Z" fill="#ff4f96"/><circle cx="214" cy="45" r="3" fill="#fff"/>
    <text x="43" y="106" text-anchor="middle" font-size="11" font-weight="800" fill="#6a2f86">近くの聖地</text>
    <text x="123" y="106" text-anchor="middle" font-size="11" font-weight="800" fill="#6a2f86">場所を選ぶ</text>
    <text x="202" y="106" text-anchor="middle" font-size="11" font-weight="800" fill="#6a2f86">地図でも</text>
    <rect x="40" y="114" width="160" height="12" rx="6" fill="#fff"/>
    <circle cx="50" cy="120" r="3.5" stroke="#ff4f96" stroke-width="1.6" fill="none"/><path d="m52.5 122.5 2.5 2.5" stroke="#ff4f96" stroke-width="1.6" stroke-linecap="round"/>
    <rect x="60" y="117" width="96" height="5" rx="2.5" fill="#ead9e4"/>`,
  wish: `
    <rect x="8" y="8" width="224" height="124" rx="16" fill="#fff4f8"/>
    <rect x="20" y="28" width="150" height="84" rx="14" fill="#fff" stroke="#f2c6d9" stroke-width="2"/>
    <rect x="30" y="38" width="52" height="40" rx="9" fill="#b48cff"/>
    <path d="M44 64h24M47 64v-6h18v6" stroke="#fff" stroke-width="2.4" stroke-linecap="round" fill="none"/>
    <rect x="90" y="42" width="66" height="8" rx="4" fill="#4a2e42" opacity=".75"/>
    <rect x="90" y="56" width="48" height="6" rx="3" fill="#d9c3d0"/>
    <rect x="30" y="88" width="80" height="6" rx="3" fill="#d9c3d0"/>
    <circle cx="150" cy="92" r="17" fill="#ff4f96"/>
    <path d="M150 101s-8-5-8-10.5a4.3 4.3 0 0 1 8-2.4 4.3 4.3 0 0 1 8 2.4c0 5.5-8 10.5-8 10.5Z" fill="#fff"/>
    <circle cx="150" cy="92" r="24" stroke="#ff4f96" stroke-width="2" fill="none" opacity=".35"/>
    <path d="M176 70h40" stroke="#f2c6d9" stroke-width="2" stroke-dasharray="3 4"/>
    <rect x="186" y="32" width="38" height="76" rx="9" fill="#fff" stroke="#f2c6d9" stroke-width="2"/>
    <path d="M205 50s-5-3.2-5-6.8a2.8 2.8 0 0 1 5-1.6 2.8 2.8 0 0 1 5 1.6c0 3.6-5 6.8-5 6.8Z" fill="#ff4f96"/>
    <rect x="193" y="60" width="24" height="6" rx="3" fill="#ffd1e3"/><rect x="193" y="72" width="24" height="6" rx="3" fill="#ffd1e3"/><rect x="193" y="84" width="24" height="6" rx="3" fill="#ffd1e3"/>`,
  photo: `
    <rect x="8" y="8" width="224" height="124" rx="16" fill="#eefaf6"/>
    <rect x="22" y="26" width="84" height="64" rx="8" fill="#fff" stroke="#b9e6d6" stroke-width="2"/>
    <path d="M28 82 50 52l12 16 8-10 30 24Z" fill="#8fd9bf"/><circle cx="88" cy="40" r="6" fill="#ffd97a"/>
    <text x="64" y="108" text-anchor="middle" font-size="11" font-weight="700" fill="#2b8a6e">参考の写真</text>
    <path d="M114 58h12M122 52l6 6-6 6" stroke="#2b8a6e" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <rect x="136" y="16" width="62" height="104" rx="12" fill="#4a2e42"/>
    <rect x="141" y="26" width="52" height="80" rx="5" fill="#fff"/>
    <path d="M144 98 162 70l10 14 7-9 13 23Z" fill="#8fd9bf" opacity=".9"/>
    <path d="M144 96 161 68l10 14 7-9 14 23" stroke="#ff4f96" stroke-width="1.6" stroke-dasharray="3 3" fill="none"/>
    <circle cx="167" cy="113" r="4" fill="#fff"/>
    <rect x="200" y="40" width="26" height="22" rx="5" fill="#ff4f96"/><circle cx="213" cy="51" r="5.5" stroke="#fff" stroke-width="2" fill="none"/>`,
  memory: `
    <rect x="8" y="8" width="224" height="124" rx="16" fill="#f5f1ff"/>
    <rect x="22" y="22" width="120" height="96" rx="12" fill="#fff" stroke="#ddd2f5" stroke-width="2"/>
    <rect x="32" y="32" width="30" height="30" rx="6" fill="#ffc2da"/><rect x="67" y="32" width="30" height="30" rx="6" fill="#b48cff" opacity=".7"/><rect x="102" y="32" width="30" height="30" rx="6" fill="#8fd9bf"/>
    <rect x="32" y="68" width="30" height="30" rx="6" fill="#ffd97a"/><rect x="67" y="68" width="30" height="30" rx="6" fill="#9be3f0"/><rect x="102" y="68" width="30" height="30" rx="6" fill="#ffb37a" opacity=".8"/>
    <rect x="32" y="104" width="60" height="6" rx="3" fill="#ddd2f5"/>
    <rect x="156" y="30" width="62" height="58" rx="10" fill="#fff" stroke="#ddd2f5" stroke-width="2"/>
    <rect x="156" y="30" width="62" height="16" rx="8" fill="#7c5cff"/>
    <text x="187" y="74" text-anchor="middle" font-size="20" font-weight="800" fill="#4a2e42">12</text>
    <circle cx="208" cy="96" r="16" fill="#2b8a3e"/><path d="m200 96 5.5 5.5L217 90" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
};

// 【第3段階】①探す → ②行く → ③再現する → ④保存する の流れ。1枚目で「どこに何があるか」も分かるように（where）。
// go：その手順の実際の画面へ（閉じてから行く。action は onFinish に渡す）
export const SEICHI_GUIDE_STEPS = [
  {
    id: "search",
    art: "search",
    title: "① 探す → ② 行く → ③ 再現する → ④ 保存する",
    text: "まずは探そう：［近くの聖地を探す］で、今いる所から近い順に。MV・作品・メンバー・地域・場所の名前からも探せます。",
    where: [
      ["♡ 行きたい・✓ 行った（GPS でも記録）", "場所のページのボタン"],
      ["この場面を再現する", "場所のページ・［動画の場面を再現する］"],
      ["アルバム・バックアップ", "［マイ巡礼］のタブ"],
    ],
    go: { action: "near", label: "近くの聖地を探す" },
  },
  {
    id: "go",
    art: "wish",
    title: "② 行く",
    text: "気になる場所は［♡ 行きたい］。［行き方］で Google マップへ。着いたら［✓ 行った］（GPS で確かめて記録もできます）。",
    go: { action: "map", label: "地図を開く" },
  },
  {
    id: "recreate",
    art: "photo",
    title: "③ 再現する",
    text: "［この場面を再現する］：公式の動画で場面を見てスクリーンショット → 参考の場面を半透明で重ねたカメラで、同じ構図に。",
    go: { action: "scenes", label: "場面を再現するを開く" },
  },
  {
    id: "save",
    art: "memory",
    title: "④ 保存する",
    text: "撮った写真は［アルバムに保存］（この端末の中だけ）。並べた画面はスクリーンショットで。機種変更の前は［マイ巡礼］の［バックアップ］。",
    go: { action: "my", label: "マイ巡礼を開く" },
  },
];

let openState = null;

export function isSeichiGuideOpen() {
  return Boolean(openState);
}

// 初めてなら出す（見たことがあれば何もしない）。戻り値：出したか
export function maybeShowSeichiGuide(options) {
  if (readSeichiGuideSeen(options.storage)) return false;
  showSeichiGuide(options);
  return true;
}

// options：{ storage, onFinish(action)：閉じたあと（action は "start"〈はじめる〉／ "skip" ／ "close" ／ "my" ／ "map" ／ "scenes"）, playClickSound, startStep,
//   sample：本物の画像の見本（js/seichiModel.js の pickGuideSample。無ければイラスト）, realImages：false で本物の画像を使わない（テスト） }
export function showSeichiGuide(options = {}) {
  closeSeichiGuide("replace");
  urls = { thumb: options.thumbUrl ?? defaultUrls.thumb, tile: options.tileUrl ?? defaultUrls.tile };
  const previousFocus = document.activeElement;
  const overlay = document.createElement("div");
  overlay.className = "modal-overlay seichi-guide-overlay";
  overlay.id = "seichi-guide";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-labelledby", "seichi-guide-title");

  const card = document.createElement("div");
  card.className = "modal-card seichi-guide-card";
  overlay.append(card);
  document.body.append(overlay);

  openState = { overlay, step: Math.min(Math.max(options.startStep ?? 0, 0), SEICHI_GUIDE_STEPS.length - 1), options, previousFocus };

  overlay.addEventListener("click", (event) => {
    // 外側（暗い所）を押したら閉じる（見たことにする）
    if (event.target === overlay) closeSeichiGuide("close");
  });
  overlay.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      closeSeichiGuide("close");
    } else if (event.key === "ArrowRight") goStep(1);
    else if (event.key === "ArrowLeft") goStep(-1);
  });
  renderStep();
  return overlay;
}

function goStep(delta) {
  if (!openState) return;
  const next = openState.step + delta;
  if (next < 0 || next >= SEICHI_GUIDE_STEPS.length) return;
  openState.options.playClickSound?.();
  openState.step = next;
  renderStep();
}

function button(text, className, onClick, id = null) {
  const element = document.createElement("button");
  element.type = "button";
  element.className = className;
  element.textContent = text;
  if (id) element.id = id;
  element.addEventListener("click", onClick);
  return element;
}

function renderStep() {
  if (!openState) return;
  const { overlay, step } = openState;
  const card = overlay.querySelector(".seichi-guide-card");
  const data = SEICHI_GUIDE_STEPS[step];
  const last = step === SEICHI_GUIDE_STEPS.length - 1;
  card.replaceChildren();

  // 右上の閉じる（端末の「戻る」もこれを押したことになる）
  const close = button("", "seichi-guide-close modal-close-button", () => closeSeichiGuide("close"), "seichi-guide-close");
  close.setAttribute("aria-label", "使い方を閉じる");
  close.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';

  const head = document.createElement("p");
  head.className = "seichi-guide-eyebrow";
  head.textContent = `使い方　${step + 1} / ${SEICHI_GUIDE_STEPS.length}`;

  const art = document.createElement("div");
  art.className = "seichi-guide-art";
  art.setAttribute("aria-hidden", "true");
  const illustration = () => `<svg viewBox="0 0 240 140" focusable="false">${STEP_ART[data.art ?? data.id]}</svg>`;
  const sample = openState.options.sample;
  if (sample && openState.options.realImages !== false) {
    // 本物の画像（MV のサムネイル・OpenStreetMap）。1枚でも読めなければ、今のイラストに戻す（壊れた画像の印を出さない）
    const visual = realVisual(data.id, sample);
    if (visual.querySelector('img[data-no-source="true"]')) {
      // 【v467 pp14】同意の前で MV の画像を読めない図は、まるごとイラスト（地図だけの図は本物のまま）
      art.innerHTML = illustration();
      art.dataset.realImages = "noconsent";
    } else {
      art.classList.add("is-real");
      art.dataset.realImages = "true";
      let fellBack = false;
      visual.querySelectorAll("img").forEach((img) =>
        img.addEventListener("error", () => {
          if (fellBack || !art.isConnected) return;
          fellBack = true;
          art.classList.remove("is-real");
          art.dataset.realImages = "fallback";
          art.innerHTML = illustration();
        }),
      );
      art.append(visual);
    }
  } else {
    art.innerHTML = illustration();
  }

  const title = document.createElement("h3");
  title.className = "seichi-guide-title";
  title.id = "seichi-guide-title";
  // 【v449 polish】「① 探す → ② 行く → ③ 再現する → ④ 保存する」が SE（320px）で「③ 再／現する」と言葉の途中で折れていた。
  // 矢印の前後だけで折れるように、1つずつを折れないかたまりにする（textContent は前と同じ）
  data.title.split(" → ").forEach((part, index) => {
    if (index > 0) title.append(" → ");
    const chunk = document.createElement("span");
    chunk.className = "seichi-guide-title-part";
    chunk.textContent = part;
    title.append(chunk);
  });
  const text = document.createElement("p");
  text.className = "seichi-guide-text";
  text.textContent = data.text;

  const dots = document.createElement("div");
  dots.className = "seichi-guide-dots";
  dots.setAttribute("aria-hidden", "true");
  SEICHI_GUIDE_STEPS.forEach((_, index) => {
    const dot = document.createElement("i");
    if (index === step) dot.className = "is-current";
    dots.append(dot);
  });

  const actions = document.createElement("div");
  actions.className = "seichi-guide-actions";
  if (step === 0) actions.append(button("スキップ", "seichi-button seichi-button--ghost", () => closeSeichiGuide("skip"), "seichi-guide-skip"));
  else actions.append(button("戻る", "seichi-button seichi-button--ghost", () => goStep(-1), "seichi-guide-prev"));
  if (last) actions.append(button("はじめる", "seichi-button", () => closeSeichiGuide("start"), "seichi-guide-start"));
  else actions.append(button("次へ", "seichi-button", () => goStep(1), "seichi-guide-next"));

  // 1枚目：どこに何があるか（GPS で行った記録・行きたい・アルバム・バックアップ）
  const where = data.where
    ? (() => {
        const list = document.createElement("ul");
        list.className = "seichi-guide-where";
        list.id = "seichi-guide-where";
        data.where.forEach(([what, place]) => {
          const item = document.createElement("li");
          const name = document.createElement("b");
          name.textContent = what;
          item.append(name, document.createTextNode(` → ${place}`));
          list.append(item);
        });
        return list;
      })()
    : null;
  // その手順の実際の画面へ
  const go = data.go ? button(`${data.go.label} ›`, "seichi-text-button seichi-guide-go", () => closeSeichiGuide(data.go.action), "seichi-guide-go") : null;
  card.append(close, head, art, title, text);
  if (where) card.append(where);
  card.append(dots, actions);
  if (go) card.append(go);
  if (last) {
    const extra = button("マイ巡礼を見る", "seichi-text-button seichi-guide-extra", () => closeSeichiGuide("my"), "seichi-guide-my");
    extra.hidden = data.go?.action === "my"; // 上の［マイ巡礼を開く］と同じなので出さない（テスト・前の作りのために残す）
    card.append(extra);
  }
  // 見出しへフォーカス（読み上げで、何の図かから読める。ボタンに枠が出て目立ちすぎないように）
  title.tabIndex = -1;
  title.focus({ preventScroll: true });
}

// 閉じる。action：start ／ skip ／ close ／ my ／ map ／ scenes ／ replace（作り直すとき。記録しない）
export function closeSeichiGuide(action = "close") {
  if (!openState) return;
  const { overlay, options, previousFocus } = openState;
  openState = null;
  overlay.remove();
  if (action === "replace") return;
  markSeichiGuideSeen(options.storage);
  if (!["start", "my", "map", "scenes"].includes(action) && previousFocus?.focus) previousFocus.focus({ preventScroll: true });
  options.onFinish?.(action);
}
