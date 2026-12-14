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

// ---- 【v451 photo】動画（MP4・MOV）の撮影日時 ----
// 動画の入れ物（ISO BMFF）の moov → mvhd の「作った時刻」（1904年1月1日からの秒・UTC）を読む。
// ・中身は丸ごと読まない：箱の頭（16バイト）を順にたどり、moov の先頭（最大 64KB）だけを読む（10分の動画でも数回の小さな読み込み）
// ・この端末の時間帯の日付・時刻にする（iPhone・多くの Android は UTC で書く）
// ・0（書いていない）・2000年より前・今より2日以上先は「分からない」（null）。読めない・壊れている・MP4 でないときも null（保存は止めない）
// ・編集・書き出しをした動画では「書き出した時刻」になることがある（写真の EXIF と同じ限界。NOTES に記録）
const MP4_EPOCH_OFFSET_SECONDS = 2082844800; // 1904-01-01 から 1970-01-01 までの秒
const MOOV_HEAD_BYTES = 64 * 1024;
const MAX_TOP_BOXES = 64;

async function readBytes(file, start, end) {
  return new Uint8Array(await file.slice(start, end).arrayBuffer());
}

// 箱の頭を読む：{ size（全体の大きさ。0 は最後まで）, type, header（頭の長さ） }。読めなければ null
function boxHeader(bytes, at = 0) {
  if (at + 8 > bytes.length) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset + at);
  let size = view.getUint32(0);
  const type = String.fromCharCode(bytes[at + 4], bytes[at + 5], bytes[at + 6], bytes[at + 7]);
  let header = 8;
  if (size === 1) {
    if (at + 16 > bytes.length) return null;
    size = view.getUint32(8) * 2 ** 32 + view.getUint32(12);
    header = 16;
  }
  if (size !== 0 && size < header) return null;
  return { size, type, header };
}

// mvhd の箱（中身の先頭から）→ UTC のミリ秒。書いていない（0）ときは null
export function mvhdCreationTime(bytes, at = 0) {
  if (at + 20 > bytes.length) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset + at);
  const version = bytes[at];
  const seconds = version === 1 ? (at + 12 > bytes.length ? 0 : view.getUint32(4) * 2 ** 32 + view.getUint32(8)) : view.getUint32(4);
  if (!seconds) return null;
  return (seconds - MP4_EPOCH_OFFSET_SECONDS) * 1000;
}

// UTC のミリ秒 → { date, takenAt }（この端末の時間帯）。おかしな時刻は null
export function localTakenFromTime(time, now = Date.now()) {
  if (!Number.isFinite(time) || time < Date.UTC(2000, 0, 1) || time > now + 2 * 86400000) return null;
  const d = new Date(time);
  const pad = (n) => String(n).padStart(2, "0");
  const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  return { date, takenAt: `${date}T${pad(d.getHours())}:${pad(d.getMinutes())}` };
}

// 【v451 photo・レビュー#3】作った時刻が、読み込んでいる今から10分以内（と、それより先）の動画は「撮影日が分からない」にする。
// iPhone の写真ピッカーは動画を渡すときに変換して作り直すことがあり、そのときの時刻（＝追加した時刻）が入っている可能性がある。
// 本人の原則「追加した日を撮影日と決めつけない」を優先する（撮ってすぐ入れた動画も日付なしになるが、それでよい）
export const VIDEO_RECENT_UNKNOWN_MS = 10 * 60 * 1000;
export function isRecentVideoTime(time, now = Date.now()) {
  return Number.isFinite(time) && time > now - VIDEO_RECENT_UNKNOWN_MS;
}

// 動画のファイルから撮影日時を読む。戻り値：{ date, takenAt } ／ null
export async function readVideoTakenDate(file, { now = Date.now() } = {}) {
  try {
    if (!file || typeof file.slice !== "function") return null;
    const total = Number(file.size) || 0;
    let offset = 0;
    for (let count = 0; count < MAX_TOP_BOXES && offset + 8 <= total; count += 1) {
      const head = boxHeader(await readBytes(file, offset, Math.min(total, offset + 16)));
      if (!head) return null;
      const size = head.size === 0 ? total - offset : head.size;
      if (head.type === "moov") {
        const moov = await readBytes(file, offset + head.header, Math.min(total, offset + size, offset + head.header + MOOV_HEAD_BYTES));
        // moov の中の箱をたどって mvhd を探す（ふつうは最初の箱）
        for (let at = 0; at + 8 <= moov.length; ) {
          const child = boxHeader(moov, at);
          if (!child || child.size === 0) return null;
          if (child.type === "mvhd") {
            const time = mvhdCreationTime(moov, at + child.header);
            return isRecentVideoTime(time, now) ? null : localTakenFromTime(time, now);
          }
          at += child.size;
        }
        return null;
      }
      offset += size;
    }
    return null;
  } catch {
    return null;
  }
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
