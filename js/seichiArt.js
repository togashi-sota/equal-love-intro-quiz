// 聖地巡礼モードの「絵」を担当するファイル（2026-12-03 UX v2 新設）。
//
// 【なぜこのファイルがあるか】
// 本人の実機の感想：「ピンが立つのはいいけど、文字だけだとしょぼい・分かりづらい」。
// そこで、一覧のカード・地図のプレビュー・詳細のいちばん上に「絵」を出す：
//   1. その場所が出てくる公式の YouTube 動画があれば、その動画の公式のサムネイル（img.youtube.com を表示するときに参照するだけ。
//      アプリには保存しない・Service Worker でも保存しない。js/youtubeThumbnail.js と同じ方針）。
//      サムネイルに「この場所が写っている」とは限らないので、カードでは「動画」の札、詳細では「この場所が出てくる動画」と注意を添える（呼び出し側）。
//   2. 動画が無い場所・サムネイルが読めないとき（電波が無いなど）は、場所の種類（ライブ会場・観光地・カフェ…）ごとのオリジナルの絵
//      （SVG の線画＋淡いグラデーション）。本物の写真と間違えないよう、記号のような絵にする。種類ごとに色を変えて見分けやすくする。
// X などの SNS の画像は使わない（埋め込み〈widgets.js〉は第三者への通信・追跡があるため使わない。画像の保存・収録もしない）。
//
// 絵の SVG は決まった文字（データを入れない）なので、innerHTML で入れてよい。データの文字（名前など）はここでは扱わない。
import { youtubeThumbnailUrl } from "./seichiModel.js";
import { canLoadYoutubeMedia } from "./youtubeConsentState.js";

// ---- 線画のアイコン（24×24。線の色は currentColor） ----
const ICON_PATHS = {
  pin: '<path d="M12 21s-6.5-6-6.5-11.2a6.5 6.5 0 0 1 13 0C18.5 15 12 21 12 21Z"/><circle cx="12" cy="9.8" r="2.4"/>',
  stage: '<path d="M3 20h18M5.5 20v-3.5h13V20"/><path d="M6 3.5 9.5 13M18 3.5 14.5 13" stroke-dasharray="1.6 2"/><circle cx="12" cy="9" r="2.2"/><path d="M12 11.2v5.3"/>',
  play: '<rect x="3" y="5" width="18" height="14" rx="3.2"/><path d="M10 9.2v5.6l4.8-2.8Z" fill="currentColor"/>',
  mountain: '<path d="M2.5 19.5 9 9l3.3 5.2L15 10.5l6.5 9Z"/><circle cx="17.2" cy="5.8" r="2"/>',
  building: '<path d="M5 20.5V6.5L12 3l7 3.5v14M3 20.5h18"/><path d="M9 9.5h1.5M13.5 9.5H15M9 13h1.5M13.5 13H15M10.5 20.5V17h3v3.5"/>',
  shop: '<path d="M4 9.5 5.5 4h13L20 9.5Z"/><path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0M5.5 12v8.5h13V12M10 20.5V16h4v4.5"/>',
  food: '<path d="M7 3v7.5M5 3v4.5a2 2 0 0 0 4 0V3M7 10.5V21M16.5 21V3c-2 1.5-3 4-3 7v3h3"/>',
  tent: '<path d="M3 20 12 5l9 15Z"/><path d="M12 5v15M9.2 20 12 15l2.8 5M12 5V2.5l2.5 1-2.5 1"/>',
  bag: '<path d="M5 8h14l-1 12.5H6Z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/><path d="M12 17.6s-2.6-1.6-2.6-3.3a1.3 1.3 0 0 1 2.6-.5 1.3 1.3 0 0 1 2.6.5c0 1.7-2.6 3.3-2.6 3.3Z" fill="currentColor" stroke="none"/>',
  onsen: '<path d="M4 15.5c0 3 3.6 5 8 5s8-2 8-5Z"/><path d="M8 12.3c-1.1-1.4 1.1-2.6 0-4.1M12 12.3c-1.1-1.4 1.1-2.6 0-4.1M16 12.3c-1.1-1.4 1.1-2.6 0-4.1"/>',
  cafe: '<path d="M4.5 10h12v4.5a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5Z"/><path d="M16.5 11.5h1.6a2.3 2.3 0 0 1 0 4.6h-1.9M8.5 3.5c-.9 1.2.9 2.1 0 3.4M12.5 3.5c-.9 1.2.9 2.1 0 3.4"/>',
  tv: '<rect x="3" y="6.5" width="18" height="13" rx="2"/><path d="M8 2.8l4 3.7 4-3.7"/>',
  radio: '<rect x="3" y="8" width="18" height="12" rx="2.5"/><path d="M6 8 16.5 3.5"/><circle cx="15.5" cy="14" r="3"/><path d="M6.5 12.2h4M6.5 15.8h4"/>',
  chat: '<path d="M4.5 6.5A2.5 2.5 0 0 1 7 4h10a2.5 2.5 0 0 1 2.5 2.5v7A2.5 2.5 0 0 1 17 16h-6l-4.5 3.5V16H7a2.5 2.5 0 0 1-2.5-2.5Z"/>',
  book: '<path d="M5 4.5h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3ZM5 17.5a3 3 0 0 1 3-3h11M9 8.5h6"/>',
  megaphone: '<path d="M3.5 10v4H7l8 5V5L7 10ZM18.5 9a4.2 4.2 0 0 1 0 6M7 14l1.4 5.5h2.6l-1-5"/>',
  sparkle: '<path d="M11 3.5l1.8 5.2L18 10.5l-5.2 1.8L11 17.5l-1.8-5.2L4 10.5l5.2-1.8ZM18.5 15v5M16 17.5h5"/>',
  frame: '<rect x="4" y="4" width="16" height="16" rx="1.5"/><path d="m6.5 17 4-5 3 3.5 2-2.5 2 4"/>',
  clapper: '<path d="M3.5 9.5h17v10h-17Z"/><path d="m3.5 9.5 1-4.5 15.5 3.5M8 5.6l2 3.9M13 6.7l2 3.1"/>',
  camera: '<path d="M4 8.5h3l1.5-2.5h7L17 8.5h3a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13.6" r="3.6"/>',
  // ここから下は操作のアイコン（ボタン・タイル用）
  heart: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 7.5 2.4C19.5 15.4 12 20 12 20Z"/>',
  heartFill: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 7.5 2.4C19.5 15.4 12 20 12 20Z" fill="currentColor"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m7.8 12.3 2.9 2.9 5.6-6"/>',
  route: '<path d="M12 2.8 21.2 12 12 21.2 2.8 12Z"/><path d="M9 15v-2.6a1.6 1.6 0 0 1 1.6-1.6H15M13 8.8l2 2-2 2"/>',
  share: '<path d="M12 3.5v11M8 7.5l4-4 4 4M5.5 11v8.5h13V11"/>',
  map: '<path d="M3.5 6.5 9 4l6 2.5L20.5 4v13.5L15 20l-6-2.5L3.5 20Z"/><path d="M9 4v13.5M15 6.5V20"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  people: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.6"/><path d="M16.2 14.1A5 5 0 0 1 21.5 19"/>',
  film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 8.5h4M3 12h4M3 15.5h4M17 8.5h4M17 12h4M17 15.5h4"/>',
  journal: '<path d="M12 6.5c-2-1.6-5-2-8-1.5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6-.1-8 1.5ZM12 6.5v13"/>',
  photo: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="m3.5 16 5-5 4 4 2.5-2.5 5.5 5"/><circle cx="15.5" cy="9.5" r="1.6"/>',
  shield: '<path d="M12 3l7.5 3v5.5c0 4.5-3.2 8.2-7.5 9.5-4.3-1.3-7.5-5-7.5-9.5V6ZM8.7 12l2.4 2.4 4.2-4.6"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.4M12 17v.1"/>',
  locate: '<circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/>',
  list: '<path d="M8.5 6.5h12M8.5 12h12M8.5 17.5h12"/><circle cx="4.5" cy="6.5" r="1.1" fill="currentColor"/><circle cx="4.5" cy="12" r="1.1" fill="currentColor"/><circle cx="4.5" cy="17.5" r="1.1" fill="currentColor"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  back: '<path d="M15 5 8 12l7 7"/>',
  compare: '<rect x="3" y="5" width="11" height="14" rx="1.5"/><rect x="10" y="5" width="11" height="14" rx="1.5" stroke-dasharray="2.4 2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  // 【v438】自分だけの聖地を登録（ピン＋）
  pinPlus: '<path d="M11 20.5s-6-5.6-6-10.4a6 6 0 0 1 11.6-2.2"/><circle cx="11" cy="10" r="2.2"/><path d="M18 13v7M14.5 16.5h7"/>',
  flag: '<path d="M5 21V4M5 4.5h11l-2.2 3.5L16 11.5H5"/>',
};

// SVG のアイコン（飾り：aria-hidden）。name が無ければ pin
// 【v445 ui】同じアイコンの SVG は1回だけ文字から作り、あとは写し（cloneNode）を使う（一覧を作り直すたびに何百回も HTML を読み直していた）
const ICON_SVG_CACHE = new Map();
export function iconSvg(name, className = "seichi-icon") {
  const key = ICON_PATHS[name] ? name : "pin";
  const span = document.createElement("span");
  span.className = `${className} ${className}--${key}`;
  span.setAttribute("aria-hidden", "true");
  let svg = ICON_SVG_CACHE.get(key);
  if (!svg) {
    const holder = document.createElement("span");
    holder.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" focusable="false">${ICON_PATHS[key]}</svg>`;
    svg = holder.firstChild;
    ICON_SVG_CACHE.set(key, svg);
  }
  span.append(svg.cloneNode(true));
  return span;
}

// ---- 場所の種類・登場の種類ごとの絵（色＝tone・アイコン） ----
// 色は css/seichi.css の .seichi-art--{tone}（アプリのピンク・白・淡い紫に合う、見分けやすい淡い色）
export const SEICHI_CATEGORY_ART = {
  "live-venue": { tone: "live", icon: "stage" },
  "mv-location": { tone: "mv", icon: "play" },
  "youtube-location": { tone: "mv", icon: "play" },
  "shooting-location": { tone: "mv", icon: "camera" },
  "photobook-location": { tone: "mv", icon: "camera" },
  "tv-location": { tone: "media", icon: "tv" },
  "sns-place": { tone: "sns", icon: "chat" },
  sightseeing: { tone: "sight", icon: "mountain" },
  facility: { tone: "facility", icon: "building" },
  shop: { tone: "shop", icon: "shop" },
  restaurant: { tone: "food", icon: "food" },
  "event-venue": { tone: "event", icon: "tent" },
  "collab-shop": { tone: "collab", icon: "bag" },
  exhibition: { tone: "collab", icon: "frame" },
  onsen: { tone: "onsen", icon: "onsen" },
  cafe: { tone: "cafe", icon: "cafe" },
  other: { tone: "other", icon: "pin" },
};

export const SEICHI_KIND_ART = {
  mv: { tone: "mv", icon: "play" },
  youtube: { tone: "mv", icon: "play" },
  live: { tone: "live", icon: "stage" },
  event: { tone: "event", icon: "tent" },
  tv: { tone: "media", icon: "tv" },
  radio: { tone: "media", icon: "radio" },
  drama: { tone: "media", icon: "clapper" },
  sns: { tone: "sns", icon: "chat" },
  magazine: { tone: "other", icon: "book" },
  collab: { tone: "collab", icon: "sparkle" },
  ad: { tone: "event", icon: "megaphone" },
  exhibition: { tone: "collab", icon: "frame" },
  // 【v441 seichi-sns】データに足した登場の種類（写真集・CD の特典映像）の絵。今ある線画を使う（絵の見直しは画面の担当）
  photobook: { tone: "mv", icon: "camera" },
  "bonus-video": { tone: "media", icon: "film" },
};

export function artOfCategory(category) {
  return SEICHI_CATEGORY_ART[category] ?? SEICHI_CATEGORY_ART.other;
}

export function artOfKind(kind) {
  return SEICHI_KIND_ART[kind] ?? { tone: "other", icon: "pin" };
}

// 絵（グラデーションの地＋白い線画）。size：card ／ hero ／ mini
export function artElement({ tone, icon }, size = "card") {
  const box = document.createElement("span");
  box.className = `seichi-art seichi-art--${tone} seichi-art--${size}`;
  box.setAttribute("aria-hidden", "true");
  box.append(iconSvg(icon, "seichi-art-icon"));
  return box;
}

export function categoryArt(category, size = "card") {
  return artElement(artOfCategory(category), size);
}

// 【v473 planner 本人の依頼 §7】写真の無い聖地の「写真なし」の印（一覧のカード・地図のプレビュー・プランナーの小さな絵）。
//   本人の依頼：「写真がない聖地は、写真がないことを分かりやすく示し、無関係な画像を代わりに載せない」。
//   前は種類の絵（色のグラデーション＋線画）だけで、写真の代わりの画像にも見えた（地図のプレビューは大きな色の絵）。
//   淡い地に小さな種類の印＋「写真なし」の文字にする（v442 の詳細の「写真はまだありません」の帯と同じ考え。種類の印は場所の種類の目印で、写真の代わりではない）。
//   reason：none（写真が登録されていない）／unavailable（写真はあるが読み込めない＝電波が無いなど）
// 【v474 seichi 本人の依頼 §6】video-unavailable：写真は無く、関連動画のサムネイルを出そうとしたが読み込めない（電波が無い・動画が非公開になったなど）。
//   「写真なし」（写真が登録されていない）と「写真を読み込めません」（写真はあるが読めない。v475a までは「写真を読めません」）のどちらとも違うので、別の文字にする（点線の枠は読めないときの共通の印）
// 【v475 seichi 本人の依頼 §3】関連動画の画像が読めないとき：v474 の「画像を読めません」は言い方が不自然なので「画像を読み込めません」。
//   SE のカード（幅 88px）では1行に入らないので、句の切れ目（「画像を／読み込めません」）で2行にする（字の途中で折り返さない）。
//   ほかの候補（「画像を読み込めませんでした」「画像を表示できません」など）と測った表は C:\EqualLove-ai-lab\v475\seichi\NOTES.md
//   配列は句（この単位で折り返す）。文字だけを比べると「画像を読み込めません」
// 【v475b seichi 本人の依頼 §5】写真が読めないときも「写真を読めません」→「写真を読み込めません」に揃える（アプリの中の言い方の決まり）。
//   ・小さな印（一覧のカード・地図のプレビュー・プランナーの小さな絵）：「○○を読み込めません」（句の切れ目で折り返す）
//   ・文（詳細の帯・案内）：「○○を読み込めませんでした」
//   ・写真が登録されていないときは「写真なし」「写真はまだありません」のまま（読み込みの失敗と分ける）
//   句の中の配列は、さらに細かい切れ目（プランナーの 52px の四角のように1句が1行に入らないときだけ、ここで折り返す。
//   「読み込めま／せん」のような字の途中の折り返しを避ける）。測った数字は C:\EqualLove-ai-lab\v475b\seichi\NOTES.md
const NO_PHOTO_LABELS = { none: "写真なし", unavailable: ["写真を", ["読み込め", "ません"]], "video-unavailable": ["画像を", ["読み込め", "ません"]] };
const NO_PHOTO_VISUALS = { none: "no-photo", unavailable: "photo-unavailable", "video-unavailable": "video-unavailable" };
export function noPhotoElement({ tone, icon }, size = "card", { reason = "none" } = {}) {
  const box = artElement({ tone, icon }, size);
  box.classList.add("is-nophoto");
  box.dataset.visual = NO_PHOTO_VISUALS[reason] ?? NO_PHOTO_VISUALS.none;
  const label = document.createElement("span");
  label.className = "seichi-nophoto-label";
  const words = NO_PHOTO_LABELS[reason] ?? NO_PHOTO_LABELS.none;
  if (Array.isArray(words)) {
    label.classList.add("is-phrases");
    words.forEach((word) => {
      const phrase = document.createElement("span");
      phrase.className = "seichi-nophoto-phrase";
      if (Array.isArray(word)) {
        // 句の中の細かい切れ目（入りきらないときだけ使う）
        word.forEach((part) => {
          const piece = document.createElement("span");
          piece.className = "seichi-nophoto-piece";
          piece.textContent = part;
          phrase.append(piece);
        });
      } else phrase.textContent = word;
      label.append(phrase);
    });
  } else label.textContent = words;
  box.append(label);
  return box;
}

// 【v474 seichi 本人の依頼 §6】聖地（場所）の絵として、写真の代わりに関係する公式の動画（MV・公式動画）のサムネイルを出すときの札。
//   一覧のカード・地図のプレビュー・詳細のいちばん上・使い方の見本で同じ言葉にする（施設の写真と誤解させないため。写真は「写真」の札）。
//   作品・MV 図鑑・場面の一覧の絵（作品そのものの絵）は今までどおり「動画」「MV」「YouTube」の札
export const RELATED_VIDEO_BADGE = "関連動画";
export const RELATED_VIDEO_TITLE = "関連動画：この場所が出てくる公式の動画のサムネイルです（この場所の写真ではありません）";

// ---- YouTube のサムネイル（読めないときは fallback の絵に差し替える） ----
// videoId：データの url から取り出した ID（js/seichiModel.js の youtubeVideoIdOf）。fallback：{ tone, icon }。
// badge：小さな札の文字（カードは「動画」、詳細は「YouTube」）。
// 画像は表示するときに img.youtube.com を読むだけ（referrer を送らない・遅延読み込み）。アプリ・Service Worker には保存しない
// 【v467 pp14】YouTube の機能に同意する前は、YouTube の画像を読まずに種類の絵にする（動画 ID は台帳に自分たちで登録したものだが、
//   画像を読むのは YouTube への通信のため）。canLoadMedia：テストで差し替える
// 【v473 planner】fallbackElement：読めないとき・同意の前に出す要素を作る関数（聖地のカードでは「写真なし」の印。省略は今までの種類の絵）
// 【v474 seichi】fallbackElement(reason) の reason：no-media（YouTube に同意する前などで、画像を読みに行かない）／error（読みに行ったが読めなかった）。
//   同意の前は「写真なし」、読めなかったときは「画像を読み込めません」（v475。v474 は「画像を読めません」）と分けられるように渡す（前の形の、引数を見ない関数もそのまま使える）
export function videoThumbElement(videoId, { fallback, size = "card", badge = "動画", onFallback = null, canLoadMedia = canLoadYoutubeMedia, fallbackElement = null } = {}) {
  const makeFallback = (reason) => (typeof fallbackElement === "function" ? fallbackElement(reason) : artElement(fallback ?? { tone: "mv", icon: "play" }, size));
  // 大きく出す所（詳細・作品のいちばん上）は大きめの画像（hqdefault）。一覧の小さな絵は mqdefault
  const url = canLoadMedia() ? youtubeThumbnailUrl(videoId, size === "hero" ? "hq" : "mq") : null;
  if (!url) return makeFallback("no-media");
  const box = document.createElement("span");
  box.className = `seichi-thumb seichi-thumb--${size}`;
  const img = document.createElement("img");
  img.alt = "";
  img.loading = "lazy";
  img.decoding = "async";
  img.referrerPolicy = "no-referrer";
  img.width = size === "hero" ? 480 : 320;
  img.height = size === "hero" ? 270 : 180;
  img.addEventListener("error", () => {
    // 電波が無い・動画が非公開になったなど：種類の絵に差し替える（壊れた画像の印を出さない）
    box.replaceWith(makeFallback("error"));
    onFallback?.();
  });
  img.src = url;
  box.append(img);
  if (badge) {
    const mark = document.createElement("span");
    mark.className = "seichi-thumb-badge";
    mark.append(iconSvg("play", "seichi-thumb-badge-icon"), document.createTextNode(badge));
    box.append(mark);
  }
  return box;
}
