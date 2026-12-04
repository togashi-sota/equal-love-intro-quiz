// 写真のファイルから「撮影した日時」だけを読むファイル（2026-12-04 v437 新設）。
// ・読むのは JPEG の EXIF の DateTimeOriginal（撮影日時）→ 無ければ CreateDate → 無ければ DateTime だけ
// ・位置情報（GPS）は読まない（GPS の区切り〈0x8825〉には入らない）・保存しない・書き出さない
// ・読むのはファイルの先頭の 256KB だけ（大きな写真でもメモリーを使わない）
// ・読めない（HEIC・PNG・壊れている・日時が無い・おかしな日時）ときは null（保存は止めない）
// 撮影データを消した写真（js/seichiPhotoImage.js の processPhotoFile）を作る「前」の、元のファイルに使う。
const HEAD_BYTES = 256 * 1024;
const TAG_EXIF_IFD = 0x8769;
const TAG_DATE_TIME = 0x0132;
const TAG_DATE_ORIGINAL = 0x9003;
const TAG_DATE_DIGITIZED = 0x9004;

// "2026:12:04 18:30:05" → { date: "2026-12-04", takenAt: "2026-12-04T18:30" }。おかしな値は null
export function parseExifDateTime(text) {
  const match = /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2})/.exec(String(text ?? "").trim());
  if (!match) return null;
  const [, y, m, d, hh, mm] = match;
  const year = Number(y);
  const month = Number(m);
  const day = Number(d);
  if (year < 1990 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31 || Number(hh) > 23 || Number(mm) > 59) return null;
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCMonth() !== month - 1) return null; // 2月30日など
  return { date: `${y}-${m}-${d}`, takenAt: `${y}-${m}-${d}T${hh}:${mm}` };
}

// bytes（Uint8Array：JPEG の先頭）から撮影日時を読む
export function readExifDateFromBytes(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 12 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) return null;
    const marker = bytes[offset + 1];
    if (marker === 0xda || marker === 0xd9) return null; // 画像の中身に入った：EXIF は無い
    const length = (bytes[offset + 2] << 8) | bytes[offset + 3];
    if (length < 2) return null;
    if (marker === 0xe1 && offset + 10 <= bytes.length && String.fromCharCode(...bytes.subarray(offset + 4, offset + 8)) === "Exif" && bytes[offset + 8] === 0 && bytes[offset + 9] === 0) {
      return readTiffDate(bytes, offset + 10, Math.min(bytes.length, offset + 2 + length));
    }
    offset += 2 + length;
  }
  return null;
}

function readTiffDate(bytes, start, end) {
  if (start + 8 > end) return null;
  const little = bytes[start] === 0x49 && bytes[start + 1] === 0x49; // "II"
  const big = bytes[start] === 0x4d && bytes[start + 1] === 0x4d; // "MM"
  if (!little && !big) return null;
  const u16 = (at) => (at + 2 > end ? -1 : little ? bytes[at] | (bytes[at + 1] << 8) : (bytes[at] << 8) | bytes[at + 1]);
  const u32 = (at) => (at + 4 > end ? -1 : little ? (bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16) | (bytes[at + 3] << 24)) >>> 0 : ((bytes[at] << 24) | (bytes[at + 1] << 16) | (bytes[at + 2] << 8) | bytes[at + 3]) >>> 0);
  // 1つの区切り（IFD）の中から、欲しい番号の項目だけを読む（ほかの項目の中身は読まない）
  const readIfd = (ifdOffset, wanted) => {
    const found = {};
    const at = start + ifdOffset;
    const count = u16(at);
    if (count < 0 || count > 500) return found;
    for (let i = 0; i < count; i += 1) {
      const entry = at + 2 + i * 12;
      const tag = u16(entry);
      if (!wanted.includes(tag)) continue;
      const type = u16(entry + 2);
      const n = u32(entry + 4);
      if (tag === TAG_EXIF_IFD) {
        found[tag] = u32(entry + 8);
      } else if (type === 2 && n >= 19 && n <= 64) {
        const valueAt = start + u32(entry + 8);
        if (valueAt + 19 <= end) found[tag] = String.fromCharCode(...bytes.subarray(valueAt, valueAt + 19));
      }
    }
    return found;
  };
  const ifd0 = readIfd(u32(start + 4), [TAG_EXIF_IFD, TAG_DATE_TIME]);
  let original = null;
  if (Number.isFinite(ifd0[TAG_EXIF_IFD]) && ifd0[TAG_EXIF_IFD] > 0) {
    const exif = readIfd(ifd0[TAG_EXIF_IFD], [TAG_DATE_ORIGINAL, TAG_DATE_DIGITIZED]);
    original = parseExifDateTime(exif[TAG_DATE_ORIGINAL]) ?? parseExifDateTime(exif[TAG_DATE_DIGITIZED]);
  }
  return original ?? parseExifDateTime(ifd0[TAG_DATE_TIME]);
}

// ファイル（端末で選んだ写真）から撮影日時を読む。戻り値：{ date, takenAt } ／ null
export async function readPhotoTakenDate(file) {
  try {
    if (!file || typeof file.slice !== "function") return null;
    const type = String(file.type || "").toLowerCase();
    if (type && type !== "image/jpeg" && type !== "image/jpg" && type !== "image/pjpeg") return null;
    const head = new Uint8Array(await file.slice(0, HEAD_BYTES).arrayBuffer());
    return readExifDateFromBytes(head);
  } catch {
    return null;
  }
}
