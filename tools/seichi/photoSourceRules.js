// 聖地の場所の写真：元のページの点検の「判定の決まり」（開発者向け・2026-12-06 v438 第4回の検証で新設）。
// アプリの画面からは使わない。点検の実行は tools/seichi/check-photo-sources.mjs（こちらは外に出ない部品だけ）。
// このファイルはネットワークにもファイルにも触らない（ブラウザのテスト tests/seichiPhotoSources.test.js からも読める）。
//
// 【基準の記録】1枚ずつ、次のように分ける（人が見て判断する。データは書き換えない）
//   要対応（errors）：ファイルが Commons に無い（削除・名前の変更）／削除依頼・即時削除・著作権侵害の疑い・許可なし・出典なし・ライセンスなし の印
//                     （カテゴリ・テンプレート）／ライセンスがアプリで使える種類（CC0・Public domain・CC BY・CC BY-SA）でなくなった／ファイルの情報が取れない
//   確かめる（warnings）：ライセンスの名前・URL がデータと違う／作者の表示がデータの author を含まない／前回より後にファイルが上書きされた（sha1 の違い）／
//                     ファイルの名前が変わった（転送）／パノラマの自由が無い国の印（NoFoP-…）・肖像権（Personality rights）・同意（Consent）の印／利用の制限の表示
//   前回の記録（tools/seichi/photo-sources-baseline.json）と同じライセンス・作者の表示は、人が一度確かめたずれとして warnings に出さない
// 外から取った文字は「データ」としてだけ扱う（文字の比較だけ。コードとして実行しない・HTML として描かない）。

// アプリで使ってよいライセンス（js/seichiPlacePhoto.js の LICENSE_PATTERN と同じ考え方）
export const ALLOWED_LICENSE = /^(CC0( 1\.0)?|Public domain|CC BY(-SA)? [1-4]\.\d( [a-z]{2})?)$/i;
// 要対応の印（カテゴリ名の一部）。大文字小文字は区別しない
export const ERROR_CATEGORY_WORDS = [
  "deletion requests", "candidates for speedy deletion", "copyright violations", "possible copyright violations",
  "media without a license", "media missing permission", "media without a source", "unknown as of",
  "files with no machine-readable license", "deletion request", "other speedy deletions", "duplicate",
];
// 要対応の印（テンプレート名。完全一致・大文字小文字は区別しない）
export const ERROR_TEMPLATES = [
  "delete", "speedydelete", "speedy delete", "copyvio", "no license", "no permission since", "no source since", "nsd", "npd", "nld",
  "dw no source since", "deletion request", "duplicate", "db",
];
// 確かめる印（テンプレート名の頭）
export const WARN_TEMPLATE_PREFIXES = ["nofop", "personality rights", "consent"];

export const stripTags = (html) => String(html ?? "").replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/\s+/g, " ").trim();
export const normalizeUrl = (url) => String(url ?? "").trim().replace(/^http:/, "https:").replace(/\/(deed\.[a-z-]+|legalcode(\.[a-z-]+)?)$/i, "").replace(/\/+$/, "").toLowerCase();
export const normalizeLicense = (name) => String(name ?? "").trim().replace(/^Public Domain$/i, "Public domain").replace(/^CC0 1\.0$/i, "CC0");

// Commons の File: の名前を sourceTitle（無ければ sourceUrl）から取り出す。Commons の写真でなければ null
export function commonsTitleOf(photo) {
  if (!/^https:\/\/commons\.wikimedia\.org\/wiki\//.test(String(photo?.sourceUrl ?? ""))) return null;
  if (typeof photo.sourceTitle === "string" && photo.sourceTitle.startsWith("File:")) return photo.sourceTitle;
  const match = /^https:\/\/commons\.wikimedia\.org\/wiki\/(File:.+)$/.exec(String(photo.sourceUrl));
  return match ? decodeURIComponent(match[1]).replace(/_/g, " ") : null;
}

// 前回の記録のキー
export const baselineKey = (photo, title) => `${photo.spotId}|${title}`;

// Commons の1ページ（{ title, missing, categories[], templates[], imageinfo }）を判定する。base は前回の記録（無ければ null）
export function judgeCommonsPage(photo, page, renamedTo = null, base = null) {
  const errors = [];
  const warnings = [];
  if (renamedTo) warnings.push(`ファイルの名前が変わった（転送）：${renamedTo}`);
  if (!page || page.missing) {
    errors.push("ファイルが Commons に無い（削除・名前の変更）");
    return { errors, warnings, now: null };
  }
  const categories = page.categories ?? [];
  const templates = page.templates ?? [];
  categories.forEach((name) => {
    const lower = String(name).toLowerCase();
    if (ERROR_CATEGORY_WORDS.some((word) => lower.includes(word))) errors.push(`問題の印のカテゴリ：${name}`);
  });
  const tplLower = templates.map((t) => String(t).toLowerCase());
  for (const name of ERROR_TEMPLATES) if (tplLower.includes(name)) errors.push(`問題の印のテンプレート：Template:${name}`);
  tplLower.forEach((lower, index) => {
    if (WARN_TEMPLATE_PREFIXES.some((prefix) => lower.startsWith(prefix))) warnings.push(`注意の印のテンプレート：Template:${templates[index]}`);
  });
  if (!page.imageinfo) {
    errors.push("ファイルの情報（imageinfo）が取れない");
    return { errors, warnings, now: null };
  }
  const meta = page.imageinfo.extmetadata ?? {};
  const license = normalizeLicense(stripTags(meta.LicenseShortName?.value));
  const licenseUrl = stripTags(meta.LicenseUrl?.value);
  const artist = stripTags(meta.Artist?.value).slice(0, 200);
  const restrictions = stripTags(meta.Restrictions?.value);
  if (!license) warnings.push("ライセンスの短い名前が取れない（ページを人が確かめる）");
  else if (!ALLOWED_LICENSE.test(license) && !/^Public domain/i.test(license)) errors.push(`ライセンスがアプリで使える種類ではない：${license}`);
  const reviewedLicense = Boolean(base) && base.license === license;
  const reviewedArtist = Boolean(base) && base.artist === artist;
  if (!reviewedLicense && license && normalizeLicense(photo.license).toLowerCase() !== license.toLowerCase()) warnings.push(`ライセンスの名前がデータと違う：Commons「${license}」／データ「${photo.license}」`);
  if (!reviewedLicense && photo.licenseUrl && licenseUrl && normalizeUrl(photo.licenseUrl) !== normalizeUrl(licenseUrl)) warnings.push(`ライセンスの URL がデータと違う：${licenseUrl}`);
  if (!reviewedArtist && photo.author && artist && !artist.toLowerCase().includes(String(photo.author).toLowerCase().replace(/ at japanese wikipedia$/i, ""))) warnings.push(`作者の表示がデータの author を含まない：Commons「${artist.slice(0, 120)}」`);
  if (restrictions) warnings.push(`利用の制限の表示：${restrictions.slice(0, 120)}`);
  const now = { sha1: page.imageinfo.sha1, timestamp: page.imageinfo.timestamp, license, licenseUrl, artist };
  if (base) {
    if (base.sha1 && base.sha1 !== now.sha1) warnings.push(`ファイルが上書きされた（前回 ${base.timestamp} → 今 ${now.timestamp}）。写真の中身・切り抜きを見直す`);
    if (base.license && base.license !== now.license) warnings.push(`ライセンスの表示が前回から変わった：${base.license} → ${now.license}`);
    if (base.artist && base.artist !== now.artist) warnings.push("作者の表示が前回から変わった");
  }
  return { errors, warnings, now };
}

// Commons 以外の元のページ（もしあれば）：HTTP の状態と、ページの文字の中にデータのライセンスの URL が今もあるか（文字として探すだけ）
export function judgeOtherPage(photo, status, bodyText) {
  const errors = [];
  const warnings = [];
  if (status === 404 || status === 410) errors.push(`元のページが無い（HTTP ${status}）`);
  else if (!(status >= 200 && status < 300)) warnings.push(`元のページの HTTP ${status}`);
  else {
    const text = String(bodyText ?? "").toLowerCase().replace(/http:\/\//g, "https://");
    const want = normalizeUrl(photo.licenseUrl);
    if (want && !text.includes(want.replace(/^https:\/\//, ""))) warnings.push("元のページにデータのライセンスの URL が見つからない（ライセンスが変わった可能性。人が確かめる）");
  }
  return { errors, warnings, now: null };
}

// 結果の一覧から、要対応・確かめる・問題なしの数
export function summarizeResults(results) {
  const error = results.filter((r) => r.errors.length > 0).length;
  const warning = results.filter((r) => r.errors.length === 0 && r.warnings.length > 0).length;
  return { photos: results.length, error, warning, ok: results.length - error - warning };
}
