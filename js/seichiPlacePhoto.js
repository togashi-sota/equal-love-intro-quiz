// 聖地の「場所そのものの写真」を出す部品（2026-12-04 v437 新設。約束は C:\EqualLove-ai-lab\v437\CONTRACTS.md の B）。
//
// 【絵の出し方の優先】（カード・地図のプレビュー・場所の詳細で同じ）
//   ① この場所の写真（js/data/seichiSpotPhotos.js。自由なライセンスの写真。詳細で出典を出す）
//   ② 関係する公式の動画のサムネイル（条件つき：作品を選んでいるときは、その作品の動画だけ。
//      選んだ作品が SNS の投稿などで動画が無いときは、別の動画のサムネイルを出さない＝その作品の画像のように見せない）。
//      「この場所が写っている写真ではありません」と分かるように（カードは「動画」の札、詳細は説明の文）
//   ③ 写真なしの印（場所の種類の小さな印＋「写真なし」。js/seichiArt.js の noPhotoElement。【v473 planner】前は種類の色の絵だった）
// 場所の写真・動画のサムネイル・SNS の投稿の出典は、別々の役割として扱う（混ぜない）。
//
// 【守ること】
// ・画像は遅延読み込み（loading="lazy"）。画面を開いただけで全部の場所（約260か所）の画像を一度に読まない。
// ・読み込めないとき（電波が無い・ファイルが無い）は「写真を読み込めません」の印にする（v475b。前は「写真を読めません」）（壊れた画像の印・ほかの画像を出さない）。
// ・Service Worker の事前キャッシュには入れない（sw.js の APP_SHELL_FILES に assets/seichi-photos/ を入れない）。
// ・データの文字（作者など）は textContent で入れる（innerHTML にデータを入れない）。
import { SEICHI_SPOT_PHOTOS } from "./data/seichiSpotPhotos.js";
import { noPhotoElement } from "./seichiArt.js";
import { photoEraBadge } from "./seichiEvidenceView.js";

export const SPOT_PHOTO_SUBJECTS = ["exterior", "interior", "landmark", "station", "area"];
export const SPOT_PHOTO_VERIFIERS = ["researcher", "verifier"];
// CC0 ／ Public domain ／ CC BY x.x ／ CC BY-SA x.x（約束 B のとおり。ほかのライセンス〈NC・ND など〉は出さない）
// （国別の版「CC BY-SA 2.1 jp」なども CC BY-SA x.x として受け付ける）
const LICENSE_PATTERN = /^(CC0( 1\.0)?|Public domain|CC BY(-SA)? [1-4]\.\d( [a-z]{2})?)$/;
const FILE_PATTERN = /^assets\/seichi-photos\/[a-z0-9][a-z0-9-]*\.(webp|jpe?g|png)$/;

const SUBJECT_LABELS = { exterior: "外観", interior: "中の様子", landmark: "目印", station: "最寄りの駅", area: "あたりの様子" };

// 【2026-12-07 v441】写真の出典のサイト（sourceSite。省略は Commons＝今までの形）。
//   flickr：Flickr の自由なライセンス（CC0・PDM・CC BY・CC BY-SA）の写真。Flickr のライセンスは後から変えられるので、
//   ライセンスを確かめた日（licenseCheckedOn）を必ず書く（v438 の点検の道具 tools/seichi/check-photo-sources.mjs が Commons 以外も見る）
export const SPOT_PHOTO_SOURCE_SITES = ["commons", "flickr"];
const SOURCE_SITE_LABELS = { commons: "Wikimedia Commons", flickr: "Flickr" };
const SOURCE_URL_PATTERNS = { commons: /^https:\/\/commons\.wikimedia\.org\/wiki\//, flickr: /^https:\/\/www\.flickr\.com\/photos\/[^/\s]+\/\d+\/?$/ };
function sourceSiteOf(photo) {
  return photo?.sourceSite ?? "commons";
}

// 【2026-12-07 v441】写真に写っている範囲（coverage。省略は "spot"＝その場所そのもの＝今までの形）。
//   building：お店・ステージ・広場が入っている施設（建物・商業施設・駅ビルなど）の全体の写真。その場所そのものではない。
//   カードの札は「施設の外観」「施設の中」「施設の写真」、詳細では「＝LOVE の場面・イベントがあった所そのものではありません」と分かるようにする
export const SPOT_PHOTO_COVERAGES = ["spot", "building"];
const BUILDING_BADGES = { exterior: "施設の外観", interior: "施設の中" };
const BUILDING_NOTE = "イベント・お店があった場所そのものではなく、その場所がある施設の写真です（＝LOVE の場面の写真ではありません）。";
export function spotPhotoCoverageBadge(photo) {
  if (photo?.coverage !== "building") return "";
  return BUILDING_BADGES[photo.subject] ?? "施設の写真";
}

// 【2026-12-05 v437・本人の追加（CONTRACTS B2）】＝LOVE がいた場所（MV の場面・公演）に近い写真の印（sceneMatch。省略可）
//   same-viewpoint：場面とほぼ同じ所・同じ向き／same-spot：場面・公演の場所そのもの／same-facility-part：施設の中の、その場面があった部分
export const SCENE_MATCH_LEVELS = ["same-viewpoint", "same-spot", "same-facility-part"];
const SCENE_MATCH_BADGES = { "same-viewpoint": "場面の場所の写真", "same-spot": "場面の場所の写真", "same-facility-part": "場面の近くの写真" };
const SCENE_MATCH_NOTES = {
  "same-viewpoint": "＝LOVE の場面とほぼ同じ所から撮られた写真です（同じ時に撮った写真ではありません）。",
  "same-spot": "＝LOVE の場面・公演があった場所の写真です（同じ時に撮った写真ではありません）。",
  "same-facility-part": "＝LOVE の場面・公演があった所の近くの写真です（同じ時に撮った写真ではありません）。",
};

function isText(value, max = 300) {
  return typeof value === "string" && value.trim().length > 0 && value.length <= max;
}

// 1件を確かめる。問題があれば理由の文字の一覧（無ければ空）
export function spotPhotoProblems(photo) {
  const problems = [];
  if (!photo || typeof photo !== "object") return ["形がオブジェクトではない"];
  if (!isText(photo.spotId, 120)) problems.push("spotId が無い");
  if (!FILE_PATTERN.test(String(photo.file ?? ""))) problems.push("file は assets/seichi-photos/〜.webp などの相対パスだけ");
  if (!Number.isInteger(photo.width) || !Number.isInteger(photo.height) || photo.width <= 0 || photo.height <= 0 || photo.width > 4000 || photo.height > 4000) problems.push("width・height は正の整数");
  if (!isText(photo.alt, 80)) problems.push("alt（何が写っているか）が無い・長すぎる");
  if (!isText(photo.author, 200)) problems.push("author（作者）が無い");
  if (!LICENSE_PATTERN.test(String(photo.license ?? ""))) problems.push("license は CC0 / Public domain / CC BY x.x / CC BY-SA x.x");
  const needsLicenseUrl = /^CC /.test(String(photo.license ?? "")) || /^CC0/.test(String(photo.license ?? ""));
  if (needsLicenseUrl && !/^https:\/\/creativecommons\.org\//.test(String(photo.licenseUrl ?? ""))) problems.push("licenseUrl は https://creativecommons.org/〜");
  if (!isText(photo.sourceTitle, 300)) problems.push("sourceTitle が無い");
  const site = sourceSiteOf(photo);
  if (!SPOT_PHOTO_SOURCE_SITES.includes(site)) problems.push("sourceSite は commons か flickr");
  else if (!SOURCE_URL_PATTERNS[site].test(String(photo.sourceUrl ?? ""))) problems.push(site === "commons" ? "sourceUrl は https://commons.wikimedia.org/wiki/〜" : "sourceUrl は https://www.flickr.com/photos/〜/番号/");
  if (site === "flickr" && !/^\d{4}-\d{2}-\d{2}$/.test(String(photo.licenseCheckedOn ?? ""))) problems.push("Flickr の写真は licenseCheckedOn（ライセンスを確かめた日）が要る");
  if (photo.coverage !== undefined && !SPOT_PHOTO_COVERAGES.includes(photo.coverage)) problems.push("coverage は spot か building");
  if (photo.coverage === "building" && photo.sceneMatch) problems.push("施設全体の写真（coverage building）に sceneMatch は付けない");
  if (typeof photo.changes !== "string") problems.push("changes（改変した内容）が無い");
  if (!SPOT_PHOTO_SUBJECTS.includes(photo.subject)) problems.push("subject が決まった値ではない");
  if (!SPOT_PHOTO_VERIFIERS.includes(photo.verifiedBy)) problems.push("verifiedBy が決まった値ではない");
  if (photo.sceneMatch !== undefined && photo.sceneMatch !== null) {
    const match = photo.sceneMatch;
    if (typeof match !== "object" || !isText(match.appearanceId, 160)) problems.push("sceneMatch.appearanceId が無い");
    else if (!SCENE_MATCH_LEVELS.includes(match.level)) problems.push("sceneMatch.level が決まった値ではない");
    else if (match.note !== undefined && typeof match.note !== "string") problems.push("sceneMatch.note は文字");
  }
  return problems;
}

// ＝LOVE がいた場所に近い写真の札（無ければ空）
export function spotPhotoSceneBadge(photo) {
  return SCENE_MATCH_BADGES[photo?.sceneMatch?.level] ?? "";
}

// 形に合う写真だけを、場所ごとに1枚（最初の1枚）にまとめる。knownSpotIds を渡すと、知らない場所の写真も外す
// 【v438 CONTRACTS E4】era（then＝当時の姿・now＝今の姿）のある写真は、1か所に2枚まで：最初に出すのは ＝LOVE の場面に近い方（ふつうは then。
// now だけが sceneMatch を持つときは now）。もう1枚は altBySpot（詳細の［当時の姿］［今の姿］で切り替える）。
// era の無い写真（今までの形）は今までどおり1枚。era のある写真があれば、そちらを使う。then・now 以外の era は「時期の区別なし」として扱う
export function normalizeSpotPhotos(list, { knownSpotIds = null } = {}) {
  const bySpot = new Map();
  const altBySpot = new Map();
  const groups = new Map();
  const rejected = [];
  (Array.isArray(list) ? list : []).forEach((photo, index) => {
    const problems = spotPhotoProblems(photo);
    if (knownSpotIds && photo?.spotId && !knownSpotIds.has(photo.spotId)) problems.push("知らない spotId");
    if (problems.length > 0) {
      rejected.push({ index, spotId: photo?.spotId ?? null, problems });
      return;
    }
    const group = groups.get(photo.spotId) ?? {};
    const slot = photo.era === "then" || photo.era === "now" ? photo.era : "plain";
    if (!group[slot]) group[slot] = Object.freeze({ ...photo });
    groups.set(photo.spotId, group);
  });
  groups.forEach((group, spotId) => {
    if (group.then || group.now) {
      const nowFirst = group.now && group.then && group.now.sceneMatch && !group.then.sceneMatch;
      const primary = nowFirst ? group.now : group.then ?? group.now;
      const alt = primary === group.then ? group.now : group.then;
      bySpot.set(spotId, primary);
      if (alt) altBySpot.set(spotId, alt);
    } else bySpot.set(spotId, group.plain);
  });
  return { bySpot, altBySpot, rejected };
}

let normalized = normalizeSpotPhotos(SEICHI_SPOT_PHOTOS);
let photoMap = normalized.bySpot;

// 【v438 E4】同じ場所のもう1枚（当時の姿／今の姿）。無ければ null
export function spotPhotoAltOf(spotId) {
  return normalized.altBySpot.get(spotId) ?? null;
}

// その場所の写真（無ければ null）
export function spotPhotoOf(spotId) {
  return photoMap.get(spotId) ?? null;
}

export function spotPhotoCount() {
  return photoMap.size;
}

// テスト用：仮のデータに差し替える（null で本物のデータに戻す）
export function setSpotPhotosForTest(list) {
  normalized = normalizeSpotPhotos(list ?? SEICHI_SPOT_PHOTOS);
  photoMap = normalized.bySpot;
}

// 【v437】今とは様子の違う時期の写真（閉館前・建て替え前など。調査担当が alt に書いている）は、札で分かるようにする
const PERIOD_PATTERN = /(閉館前|閉店前|建て替え前|解体前|改装前|移転前|開業前)/;
export function spotPhotoPeriodNote(photo) {
  const match = PERIOD_PATTERN.exec(String(photo?.alt ?? ""));
  return match ? `${match[1]}の写真` : "";
}

// 出典の短い文（カードの title・地図のプレビューの1行）
export function spotPhotoCreditText(photo) {
  return `写真：${photo.author}（${photo.license}）／${SOURCE_SITE_LABELS[sourceSiteOf(photo)] ?? "Wikimedia Commons"}`;
}

// 場所の写真の要素。size：card ／ preview ／ hero。読み込めないときは「写真を読み込めません」の印（fallback の種類の印つき）に差し替える
// 【v473 planner】前は種類の絵（色の絵）に差し替えていた＝写真の代わりの画像に見えた。写真が読めないことが分かる印にした
//   （詳細のいちばん上は、呼ぶ側が onFallback で v442 の帯の形「写真を読み込めませんでした」に差し替える）
// badgeText：札の文字（【v437 海外】島・都市・国までしか分からない場所は「島の写真」など。撮影の場面の写真と誤解されないように）
export function spotPhotoElement(photo, { size = "card", fallback = { tone: "other", icon: "pin" }, onFallback = null, alt = null, badgeText = null } = {}) {
  const box = document.createElement("span");
  box.className = `seichi-spot-photo seichi-spot-photo--${size}`;
  box.dataset.visual = "spot-photo";
  box.title = spotPhotoCreditText(photo);
  const img = document.createElement("img");
  // カードの写真は、すぐ横に場所の名前があるので alt を空に（読み上げで名前を2回読まない）。大きく出す所は何が写っているか
  img.alt = alt ?? (size === "card" ? "" : photo.alt);
  img.loading = "lazy";
  img.decoding = "async";
  img.width = photo.width;
  img.height = photo.height;
  img.addEventListener("error", () => {
    box.replaceWith(noPhotoElement(fallback, size === "preview" ? "card" : size, { reason: "unavailable" }));
    onFallback?.();
  });
  img.src = photo.file;
  box.append(img);
  const mark = document.createElement("span");
  // 【v438 E4】写真の時期（「2018年ごろの写真」「今の姿」）がいちばん先
  const era = photoEraBadge(photo);
  const period = era || spotPhotoPeriodNote(photo);
  // 札の優先：時期（当時・今）＞今と時期が違う（閉館前など）＞広い範囲（島・地域そのもの）＞＝LOVE がいた場所に近い＞ふつうの「写真」
  const scene = !period && !badgeText ? spotPhotoSceneBadge(photo) : "";
  // 【v441】施設全体の写真（coverage building）は「施設の外観」など（場面の写真・その場所そのものの写真と誤解されないように）
  const building = !period && !badgeText && !scene ? spotPhotoCoverageBadge(photo) : "";
  mark.className = `seichi-spot-photo-badge${period ? " is-period" : ""}${era === "今の姿" ? " is-now" : ""}${badgeText && !period ? " is-wide" : ""}${scene ? " is-scene" : ""}`;
  const label = period || badgeText || scene || building || "写真";
  // 【v440】小さな写真で札が2行になるときは「2017年ごろ／の写真」の所で折る（<wbr>。文字は変えない。CSS は word-break: keep-all）
  const cut = label.length > 3 && label.endsWith("の写真") ? label.length - 3 : -1;
  if (cut > 0) mark.append(label.slice(0, cut), document.createElement("wbr"), label.slice(cut));
  else mark.textContent = label;
  if (photo.era) box.dataset.era = photo.era;
  if (badgeText) box.dataset.wide = "true";
  if (scene) box.dataset.scene = photo.sceneMatch.level;
  if (building) box.dataset.coverage = "building";
  box.append(mark);
  return box;
}

function link(url, text) {
  const a = document.createElement("a");
  a.className = "seichi-ext-link";
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  a.textContent = text;
  const mark = document.createElement("span");
  mark.className = "seichi-ext-mark";
  mark.setAttribute("aria-hidden", "true");
  mark.textContent = "↗";
  a.append(mark);
  return a;
}

// 詳細の出典（作者・ライセンス・元のページ・改変）。CC BY・BY-SA の表示に必要なものを全部出す
export function spotPhotoCreditElement(photo, { id = null } = {}) {
  const p = document.createElement("p");
  p.className = "seichi-spot-photo-credit";
  if (id) p.id = id;
  const parts = [];
  parts.push(document.createTextNode(`${SUBJECT_LABELS[photo.subject] ?? "写真"}の写真（${photo.alt}）。写真：${photo.author}／`));
  parts.push(photo.licenseUrl ? link(photo.licenseUrl, photo.license) : document.createTextNode(photo.license));
  parts.push(document.createTextNode("／"));
  parts.push(link(photo.sourceUrl, `元のページ（${SOURCE_SITE_LABELS[sourceSiteOf(photo)] ?? "Wikimedia Commons"}）`));
  parts.push(document.createTextNode(`／改変：${photo.changes.trim() || "なし"}`));
  const sceneNote = SCENE_MATCH_NOTES[photo.sceneMatch?.level];
  if (sceneNote) parts.push(document.createTextNode(` ${sceneNote}`));
  else if (photo.coverage === "building") parts.push(document.createTextNode(` ${BUILDING_NOTE}`));
  if (sourceSiteOf(photo) === "flickr" && photo.licenseCheckedOn) parts.push(document.createTextNode(`（ライセンスは ${photo.licenseCheckedOn} に確認）`));
  p.append(...parts);
  return p;
}
