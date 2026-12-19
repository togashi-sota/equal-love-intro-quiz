// 推しフォトスタジオの「保存」を担当するファイル（2026-12-03新設）。開いたときだけ読み込む。
//
// 保存先：この端末の IndexedDB（データベースの名前 equalLovePhotoStudio）。Firebase・外部のサーバーには送らない。
// 聖地巡礼の写真（equalLoveSeichiPhotos）とは別のデータベース。聖地巡礼の写真は読むだけで、書き換えない。
//
// 分けて持つもの：
//   photos … 写真そのもの（編集に使う、長い辺 2048px までに縮めた JPEG と一覧用の小さな JPEG。撮影データなし）。
//            同じ写真は二重に保存しない（元のファイルの中身のハッシュ〈SHA-256〉で見分ける）
//   works  … 作品（フレームの設定・使う写真の id・できあがりの縮小画像・タイトル・イベント名・日付・メモ・お気に入り・アルバム）
//   albums … 利用者が作ったアルバム（初めからある5つ〈ライブ・イベント・グッズ・聖地巡礼・その他〉は、ここに無くても出す）
//   【第2段階・版2】videos … 利用者が［アルバムに保存］を押した動画そのもの（変換・圧縮しない）。stories … 推し活ストーリー（作品の並び）
// 【v440】1つの作品を複数のアルバムに入れる：作品の albumId（主なアルバム。古い版のアプリもこれを読む）＋ alsoAlbumIds（ほかに入れたアルバム）。
//   写真・動画・作品は複製しない（作品の記録に「ほかのどのアルバムにも入っているか」を書くだけ）。データベースの版は上げない（古い記録は alsoAlbumIds が無い＝空として読む）。
//   古い版のアプリで作品を直すと alsoAlbumIds は消えるが、主なアルバム・写真・動画は残る（データは消えない）。
// 元の写真（端末の写真アプリ）は変えない・消さない。作品を消したとき、どの作品にも使われなくなった写真だけを消す。
// 容量が足りないとき：書き込みは1つのまとまり（トランザクション）なので途中までは残らない。今あるものは消さない。
// navigator.storage.persist() は呼ばない（聖地巡礼の写真と同じ扱い）。
import { sanitizeFrameSettings } from "./photoFrameModel.js";
import { probeBlobStorage, isStorageUnavailable, STORAGE_UNAVAILABLE_TEXT, isQuotaExceededError } from "./storageProbe.js";
import { lateNightDateFor, isLateNightMoved } from "./photoMemories.js";

export const STUDIO_DB_NAME = "equalLovePhotoStudio";
export const STUDIO_DB_VERSION = 2;
export const STUDIO_STORES = ["photos", "works", "albums", "videos", "stories"];
export const STORY_TITLE_MAX = 40;
export const STORY_ITEMS_MAX = 60;
export const WORK_TITLE_MAX = 40;
export const WORK_EVENT_MAX = 60;
export const WORK_MEMO_MAX = 400;
export const ALBUM_NAME_MAX = 20;
export const WORKS_MAX = 3000;
// 【v437】そのまま保存・まとめて追加・振り返りのための情報（どれも任意。古い作品には無い＝空として読む）
export const WORK_PLACE_MAX = 60;
export const WORK_TAG_MAX = 20;
export const WORK_TAGS_MAX = 10;
const TAKEN_PATTERN = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/;
// 【v440】1つの作品が入れるアルバムの数（主なアルバムのほかに）
export const WORK_ALSO_ALBUMS_MAX = 20;

export const DEFAULT_ALBUMS = Object.freeze([
  { albumId: "live", name: "ライブ" },
  { albumId: "event", name: "イベント" },
  { albumId: "goods", name: "グッズ" },
  { albumId: "seichi", name: "聖地巡礼" },
  { albumId: "other", name: "その他" },
]);

const ID_PATTERN = /^[a-z0-9-]{2,64}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export class PhotoStudioStoreError extends Error {
  constructor(code, message) {
    super(message || code);
    this.name = "PhotoStudioStoreError";
    this.code = code;
  }
}

export function studioStoreErrorText(error) {
  const code = error?.code ?? "";
  if (code === "quota") return "端末の空き容量が足りないため、保存できませんでした。今までの作品はそのまま残っています。いらない作品を消すか、バックアップを書き出してから試してください。";
  if (code === "full") return `作品が多すぎるため保存できませんでした（${WORKS_MAX}件まで）。`;
  if (code === "not-found") return "この作品は見つかりませんでした（ほかの画面で消した可能性があります）。";
  // 【v438 I-22】環境のために写真を入れられない（プライベートブラウズなど）。何度押しても同じなので、スマホへの保存へ案内する
  if (code === "unavailable") return `${STORAGE_UNAVAILABLE_TEXT}作っていた作品は消えていません。［スマホに保存］なら、写真アプリやファイルに残せます。`;
  if (code === "built-in") return "初めからあるアルバムは消せません（名前は変えられます）。";
  // 【v438】書いたあとに読み直して確かめられなかった（作っていた作品は画面にそのまま残っている）
  if (code === "verify") return "保存できたかを確かめられませんでした。作っていた作品はそのまま残っています。もう一度［アルバムに保存］を押してください。";
  return "保存できませんでした。もう一度試してください。";
}

export function isQuotaError(error) {
  // 【v451 photo】見分け方は storageProbe.js の1か所にまとめた（中身は前と同じ）
  return isQuotaExceededError(error);
}

export function makeStudioId(prefix, now = Date.now(), random = Math.random) {
  return `${prefix}-${now.toString(36)}-${Math.floor(random() * 36 ** 6).toString(36).padStart(6, "0")}`;
}

function cleanText(value, max) {
  return typeof value === "string" ? value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim().slice(0, max) : "";
}

// 撮影日（YYYY-MM-DD か YYYY-MM-DDTHH:MM）。月・日・時刻がおかしいものは空にする
function validTakenAt(value) {
  if (typeof value !== "string" || !TAKEN_PATTERN.test(value)) return "";
  const [y, m, d] = value.slice(0, 10).split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return "";
  if (value.length > 10 && (Number(value.slice(11, 13)) > 23 || Number(value.slice(14, 16)) > 59)) return "";
  return value;
}

// タグ：「#」を外し、空・同じものを除いて10個まで（1つ20文字まで）。文字列（空白・読点区切り）でも配列でも受け取る
export function cleanTags(value) {
  const list = Array.isArray(value) ? value : typeof value === "string" ? value.split(/[\s　,、，#＃]+/) : [];
  return [...new Set(list.map((tag) => cleanText(String(tag ?? "").replace(/^[#＃]+/, ""), WORK_TAG_MAX)).filter(Boolean))].slice(0, WORK_TAGS_MAX);
}

const isBlob = (value) => typeof Blob === "function" && value instanceof Blob;
const isTime = (value) => Number.isFinite(value) && value > 0;
const toSize = (value) => (Number.isFinite(value) && value > 0 ? Math.round(value) : 0);

// ---- 中身のハッシュ（同じ写真を二重に保存しないため） ----
export async function hashBlob(blob) {
  const buffer = await blob.arrayBuffer();
  try {
    if (globalThis.crypto?.subtle?.digest) {
      const digest = await crypto.subtle.digest("SHA-256", buffer);
      return `s-${[...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("")}`;
    }
  } catch {
    // 安全な接続でないなど：下の簡単なハッシュ
  }
  const bytes = new Uint8Array(buffer);
  let a = 0x811c9dc5;
  let b = 0x01000193;
  for (let i = 0; i < bytes.length; i += 1) {
    a = Math.imul(a ^ bytes[i], 0x01000193) >>> 0;
    b = Math.imul(b ^ bytes[bytes.length - 1 - i], 0x85ebca6b) >>> 0;
  }
  return `f-${bytes.length.toString(36)}-${a.toString(16)}-${b.toString(16)}`;
}

// ---- 【v452 backup】動画など大きなファイルの「中身全体」のハッシュ（同じ動画かを確かめるため） ----
// SHA-256 は一度に全部をメモリーへ読まないと計算できない（大きな動画では iPhone が落ちることがある）。
// そこで 8MB ずつの SHA-256 を順に並べ、最後に「大きさ＋並べたもの」をもう一度 SHA-256 にする（分割ハッシュ）。
// 中身が1バイトでも違えば別の値になる。ファイル名・長さ・容量では決めない。
// SHA-256 が使えない環境（安全な接続でない など）では ""（＝比べない＝今までどおり別のものとして扱う。消すより安全）。
export const CONTENT_HASH_CHUNK_BYTES = 8 * 1024 * 1024;
export const CONTENT_HASH_PATTERN = /^c-[0-9a-f]{64}$/;
export async function contentHashOfBlob(blob, { chunkBytes = CONTENT_HASH_CHUNK_BYTES } = {}) {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle?.digest || !isBlob(blob)) return "";
  try {
    const size = blob.size;
    const count = Math.max(1, Math.ceil(size / chunkBytes));
    const joined = new Uint8Array(8 + count * 32);
    new DataView(joined.buffer).setFloat64(0, size);
    for (let index = 0; index < count; index += 1) {
      const part = await blob.slice(index * chunkBytes, Math.min(size, (index + 1) * chunkBytes)).arrayBuffer();
      joined.set(new Uint8Array(await subtle.digest("SHA-256", part)), 8 + index * 32);
    }
    const digest = await subtle.digest("SHA-256", joined);
    return `c-${[...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("")}`;
  } catch {
    return "";
  }
}

// 保存してある動画の中身のハッシュ（記録に contentHash があればそれ、無ければ読んで計算する。記録は書き換えない）
export async function videoContentHash(video) {
  if (typeof video?.contentHash === "string" && CONTENT_HASH_PATTERN.test(video.contentHash)) return video.contentHash;
  return contentHashOfBlob(video?.blob);
}

// ---- 作品・写真の形を確かめる（ファイルから読んだもの・古い版のものも、この形にそろえる） ----
export function sanitizeWorkMeta(raw) {
  if (!raw || typeof raw !== "object" || !ID_PATTERN.test(raw.workId ?? "")) return null;
  const photoIds = Array.isArray(raw.photoIds) ? raw.photoIds.filter((id) => typeof id === "string" && ID_PATTERN.test(id)).slice(0, 4) : [];
  // 【v437】plain：写真をそのまま保存した作品（フレームなし）。古い版のアプリでは「フレーム（シンプル）」として読まれる（消えない）
  const kind = ["collage", "video", "plain"].includes(raw.kind) ? raw.kind : "frame";
  const videoId = typeof raw.videoId === "string" && ID_PATTERN.test(raw.videoId) ? raw.videoId : "";
  // 写真の作品は写真が1枚以上（コラージュは2枚以上）。動画の作品は動画の id が要る
  if (kind === "video" ? !videoId : photoIds.length < (kind === "collage" ? 2 : 1)) return null;
  const settings = sanitizeFrameSettings(raw.settings);
  if (kind === "collage" && raw.settings?.collage) settings.collage = sanitizeFrameSettings({ ...raw.settings, collage: { ...raw.settings.collage, count: photoIds.length } }).collage;
  if (kind !== "collage") settings.collage = null;
  return {
    workId: raw.workId,
    kind,
    photoIds: kind === "video" ? [] : photoIds,
    videoId: kind === "video" ? videoId : "",
    duration: kind === "video" && Number.isFinite(raw.duration) && raw.duration > 0 ? Math.round(raw.duration * 10) / 10 : 0,
    settings,
    title: cleanText(raw.title, WORK_TITLE_MAX),
    eventName: cleanText(raw.eventName, WORK_EVENT_MAX),
    date: typeof raw.date === "string" && DATE_PATTERN.test(raw.date) ? raw.date : "",
    memo: cleanText(raw.memo, WORK_MEMO_MAX),
    favorite: raw.favorite === true,
    albumId: typeof raw.albumId === "string" && ID_PATTERN.test(raw.albumId) ? raw.albumId : "other",
    // 【v440】ほかに入れたアルバム（主なアルバムと同じものは除く）
    alsoAlbumIds: cleanAlsoAlbums(raw.alsoAlbumIds, typeof raw.albumId === "string" && ID_PATTERN.test(raw.albumId) ? raw.albumId : "other"),
    seichiSpotId: typeof raw.seichiSpotId === "string" && /^[a-z0-9-]{1,80}$/.test(raw.seichiSpotId) ? raw.seichiSpotId : "",
    // 【v437】場所の名前（会場・聖地）・公演の id・タグ・メンバー・撮影日（端末の写真の情報から。保存日 createdAt とは別）
    placeName: cleanText(raw.placeName, WORK_PLACE_MAX),
    liveId: typeof raw.liveId === "string" && /^[a-z0-9-]{1,80}$/.test(raw.liveId) ? raw.liveId : "",
    tags: cleanTags(raw.tags),
    memberIds: Array.isArray(raw.memberIds) ? [...new Set(raw.memberIds.filter((id) => typeof id === "string" && /^[a-z0-9-]{1,40}$/.test(id)))].slice(0, 16) : [],
    takenAt: validTakenAt(raw.takenAt),
    plain: kind === "plain" || (kind === "video" && raw.plain === true),
    createdAt: isTime(raw.createdAt) ? raw.createdAt : 1,
    updatedAt: isTime(raw.updatedAt) ? raw.updatedAt : isTime(raw.createdAt) ? raw.createdAt : 1,
    thumbWidth: toSize(raw.thumbWidth),
    thumbHeight: toSize(raw.thumbHeight),
    // 【v455 merge4】題・メモなどの控え（バックアップで置き換える前の文・入れなかった別の端末の文）。あるときだけ持つ
    ...textHoldField(raw.textHold),
    // 【v457 merge7】項目ごとの直した時刻。あるときだけ持つ（古い版の記録・新しく作った作品には無い＝前と同じ形）
    ...fieldAtField(raw.fieldAt),
  };
}

// 【v455 merge4】作品の文の控え。2台で同じ作品の題・メモを別々に直したとき、どちらの文も消さないために、作品の記録の中に3つまで残す。
//   形：[{ title, memo, eventName, placeName, updatedAt（その文を書いた時刻）, heldAt（控えにした時刻）, reason }]
//   reason："replaced"（バックアップのあとで直した文に置き換えた、この端末の前の文）／"other"（この端末の方が新しいので入れなかったバックアップの文）
//   古い版のアプリは知らない項目として読まない（作品の情報を保存し直すと、古い版では控えが消えるだけ。題などは消えない）
export const WORK_TEXT_FIELDS = Object.freeze(["title", "eventName", "placeName", "memo"]);
export const WORK_TEXT_HOLD_MAX = 3;
// 今より1日より先の時刻は、時計が進みすぎた端末の値として信じない（favoriteSongsLog・感想と同じ考え）
export const RESTORE_FUTURE_TOLERANCE_MS = 24 * 60 * 60 * 1000;
const TEXT_LIMITS = { title: WORK_TITLE_MAX, eventName: WORK_EVENT_MAX, placeName: WORK_PLACE_MAX, memo: WORK_MEMO_MAX };

// 【v457 merge7】項目ごとの直した時刻（fieldAt）。
//   困っていたこと：2台で同じ作品の別の項目を直す（A で題、B で日付）と、作品全体の updatedAt だけで新しい方を選んでいたので、
//     B の端末で A のバックアップを戻すと A の題は入らず（A の方が古い）、A の端末で B を戻すと A の題が B の古い題に戻った（控えには残る）。
//     戻す順番で結果が変わり、B の端末では A の題が控えにも残らずに消えていた。
//   どうしたか：作品の情報を直すたびに、変わった項目のまとまりだけ時刻を残す（fieldAt：{ まとまり: 時刻 }）。
//     戻すときは、まとまりごとに「あとで直した方」を選ぶ。どちらの端末で、どの順番で戻しても同じ結果になる。
//   まとまり：題／公演（公演名と公演の id は組）／場所／日付／メモ／お気に入り／聖地／アルバム（主なアルバムと、ほかに入れたアルバム）／タグ／メンバー
//   時刻の無いまとまり（古い版で作った・直した記録）は、作品全体の updatedAt を使う（前と同じ決まり）。
//   アルバム・タグ・メンバーは、あとで直した側の方を選んだうえで、今までどおり足し合わせる（消さない）。
//   古い版のアプリは fieldAt を読まない（その版で作品を直すと fieldAt は消え、前と同じ「作品全体の時刻」の比べ方に戻るだけ）。
export const WORK_FIELD_GROUPS = Object.freeze({
  title: ["title"],
  event: ["eventName", "liveId"],
  place: ["placeName"],
  date: ["date"],
  memo: ["memo"],
  favorite: ["favorite"],
  seichi: ["seichiSpotId"],
  album: ["albumId", "alsoAlbumIds"],
  tags: ["tags"],
  members: ["memberIds"],
});
const FIELD_GROUP_NAMES = Object.keys(WORK_FIELD_GROUPS);

function cleanFieldAt(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const out = {};
  for (const group of FIELD_GROUP_NAMES) if (isTime(value[group])) out[group] = value[group];
  return Object.keys(out).length ? out : null;
}
function fieldAtField(value) {
  const clean = cleanFieldAt(value);
  return clean ? { fieldAt: clean } : {};
}
const groupValue = (work, group) => JSON.stringify(WORK_FIELD_GROUPS[group].map((field) => (field === "favorite" ? work?.favorite === true : work?.[field] ?? (field === "alsoAlbumIds" || field === "tags" || field === "memberIds" ? [] : ""))));
// そのまとまりを最後に直した時刻（記録が無ければ作品全体の updatedAt）
export function workFieldTime(work, group) {
  const at = work?.fieldAt?.[group];
  return isTime(at) ? at : Number(work?.updatedAt) || 0;
}
// 作品を直したとき（before → after）、変わったまとまりの時刻を time にする（純粋な関数）。直す前に fieldAt が無ければ、
// まだ直していないまとまりは「直す前の updatedAt」で始める（どのまとまりも、その時刻より前に直したことしか分からないため）
export function stampWorkFieldTimes(before, after, time) {
  const changed = FIELD_GROUP_NAMES.filter((group) => groupValue(before, group) !== groupValue(after, group));
  if (changed.length === 0) return after;
  const start = cleanFieldAt(before?.fieldAt) ?? {};
  const fieldAt = Object.fromEntries(FIELD_GROUP_NAMES.map((group) => [group, isTime(start[group]) ? start[group] : Number(before?.updatedAt) || time]));
  changed.forEach((group) => {
    fieldAt[group] = time;
  });
  return { ...after, fieldAt };
}

function cleanTextHold(value) {
  return (Array.isArray(value) ? value : [])
    .filter((item) => item && typeof item === "object")
    .map((item) => ({
      ...Object.fromEntries(WORK_TEXT_FIELDS.map((field) => [field, cleanText(item[field], TEXT_LIMITS[field])])),
      updatedAt: isTime(item.updatedAt) ? item.updatedAt : 0,
      heldAt: isTime(item.heldAt) ? item.heldAt : 0,
      reason: item.reason === "replaced" ? "replaced" : "other",
    }))
    .filter((item) => WORK_TEXT_FIELDS.some((field) => item[field]))
    .slice(0, WORK_TEXT_HOLD_MAX);
}
function textHoldField(value) {
  const hold = cleanTextHold(value);
  return hold.length ? { textHold: hold } : {};
}
const textsOf = (work) => Object.fromEntries(WORK_TEXT_FIELDS.map((field) => [field, work?.[field] ?? ""]));
const sameTexts = (a, b) => WORK_TEXT_FIELDS.every((field) => (a?.[field] ?? "") === (b?.[field] ?? ""));

// 控えに1つ足す（同じ文の組は重ねない・今の文と同じ組は控えにしない・新しい方から3つ）
function pushTextHold(hold, entry, currentTexts) {
  if (sameTexts(entry, currentTexts) || WORK_TEXT_FIELDS.every((field) => !entry[field])) return cleanTextHold(hold);
  const rest = cleanTextHold(hold).filter((item) => !sameTexts(item, entry));
  return cleanTextHold([entry, ...rest].sort((a, b) => (b.heldAt ?? 0) - (a.heldAt ?? 0)));
}

// 【v455 merge4】入れなかったバックアップの文を控えにする（純粋な関数）。newerRestoredWorkChanges が null のときに使う。
//   控えにするのは「どちらが新しいか決められない」ときだけ：同じ時刻なのに文が違う・バックアップの時刻が今より1日より先（時計のずれ）。
//   バックアップの方がはっきり古いとき（古いバックアップを後から戻した）は、その文は前の版の文なので控えにしない（控えを古い文で埋めない）。
//   文が同じ・もう控えにあるなら null。戻り値：新しい textHold
export function heldTextsFromBackup(current, incoming, now = Date.now()) {
  if (!current || !incoming || current.workId !== incoming.workId) return null;
  const limit = now + RESTORE_FUTURE_TOLERANCE_MS;
  // 【v457 merge7】文のまとまり（題・公演・場所・メモ）ごとに見る。文が違うまとまりのうち1つでも「決められない」なら控えにする。
  //   決められない：同じ時刻・相手の時刻が今より1日より先・【v455 レビュー R-3】この端末の時刻が今より1日より先
  //   （前は、この端末の時刻が先だと、別の端末であとで直した文が控えにも入らずに捨てられた）。
  //   fieldAt が無い記録では、どのまとまりの時刻も作品全体の updatedAt なので、前と同じ判定になる
  const undecided = ["title", "event", "place", "memo"].some((group) => {
    if (groupValue(current, group) === groupValue(incoming, group)) return false;
    const incAt = workFieldTime(incoming, group);
    const curAt = workFieldTime(current, group);
    return incAt === curAt || incAt > limit || curAt > limit;
  });
  if (!undecided) return null;
  if (sameTexts(current, incoming) || cleanTextHold(current.textHold).some((item) => sameTexts(item, incoming))) return null;
  const next = pushTextHold(current.textHold, { ...textsOf(incoming), updatedAt: Number(incoming.updatedAt) || 0, heldAt: now, reason: "other" }, textsOf(current));
  return JSON.stringify(next) === JSON.stringify(cleanTextHold(current.textHold)) ? null : next;
}

// 【v440】ほかに入れたアルバムの一覧をそろえる（形の正しい id だけ・重ねない・主なアルバムは除く）
function cleanAlsoAlbums(value, primary) {
  return Array.isArray(value) ? [...new Set(value.filter((id) => typeof id === "string" && ID_PATTERN.test(id) && id !== primary))].slice(0, WORK_ALSO_ALBUMS_MAX) : [];
}

// 【v453 backup2・④】同じ作品（同じ workId）がこの端末にあり、バックアップの方が「あとで直した」作品のとき、
// 新しい方の情報に合わせる変更を作る（純粋な関数。書き込まない）。
// 困っていたこと：古いバックアップ → 新しいバックアップの順に戻すと、作品が「もうある」ので飛ばし、
//   新しい方で直したタイトル・お気に入りなどが入らなかった（v452 bstress C4）。
// 決まり：
//   ・比べるのは作品の updatedAt（その作品を最後に直した時刻）だけ。バックアップの方が新しいときだけ変える。
//     この端末であとから直した作品・同じ時刻の作品は変えない（新しいデータを古いバックアップで上書きしない＝今までどおり）。
//   ・新しい方に合わせる：タイトル・公演名と公演の id（組で）・場所・日付（自分で入れた日）・メモ・お気に入り・聖地・主なアルバム。
//   ・足し合わせる（消さない）：ほかに入れたアルバム・タグ・メンバー。この端末で入れたアルバムの関連付けは残す。
//   ・変えない：撮影日時（takenAt。写真・動画から読んだ元の値）・写真・動画・フレームの設定・縮小画像・作った日時。
// current・incoming は sanitizeWorkMeta を通した形。戻り値：変える項目（updatedAt を含む）か、変えるものが無ければ null
// 【v455 merge4】・今より1日より先の時刻のバックアップ（時計が進みすぎた端末で作ったもの）は「新しい」と見ない（前は、その作品はずっと
//     バックアップの文に戻り続けた）。・この端末の題・メモなどを置き換えるときは、前の文を控え（textHold）に残す
// 【v457 merge7】まとまりごとに比べる（WORK_FIELD_GROUPS）。どちらにも fieldAt が無いときは、どのまとまりも作品全体の updatedAt で比べる＝前と同じ結果。
//   この端末の時刻が今より1日より先のまとまりは「決められない」として変えない（控えは heldTextsFromBackup）。
export function newerRestoredWorkChanges(current, incoming, { now = Date.now() } = {}) {
  if (!current || !incoming || current.workId !== incoming.workId) return null;
  const limit = now + RESTORE_FUTURE_TOLERANCE_MS;
  // バックアップの方があとで直した（しかも、どちらの時刻も当てになる）まとまり
  const newer = new Set(
    FIELD_GROUP_NAMES.filter((group) => {
      const incAt = workFieldTime(incoming, group);
      const curAt = workFieldTime(current, group);
      return incAt > curAt && incAt <= limit && curAt <= limit && groupValue(current, group) !== groupValue(incoming, group);
    }),
  );
  if (newer.size === 0) return null;
  const changes = {};
  const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  const simple = { title: "title", place: "placeName", date: "date", memo: "memo", seichi: "seichiSpotId" };
  for (const [group, field] of Object.entries(simple)) if (newer.has(group) && !same(current[field] ?? "", incoming[field] ?? "")) changes[field] = incoming[field] ?? "";
  if (newer.has("event") && (!same(current.eventName ?? "", incoming.eventName) || !same(current.liveId ?? "", incoming.liveId))) Object.assign(changes, { eventName: incoming.eventName, liveId: incoming.liveId });
  if (newer.has("favorite") && (current.favorite === true) !== (incoming.favorite === true)) changes.favorite = incoming.favorite === true;
  if (newer.has("album")) {
    const primary = incoming.albumId || current.albumId || "other";
    const before = [current.albumId, ...(current.alsoAlbumIds ?? [])];
    const also = cleanAlsoAlbums([...before, ...(incoming.alsoAlbumIds ?? [])].filter((id) => id !== "other"), primary);
    if (primary !== current.albumId) changes.albumId = primary;
    if (!same(also, current.alsoAlbumIds ?? [])) changes.alsoAlbumIds = also;
  }
  if (newer.has("tags")) {
    const tags = cleanTags([...(current.tags ?? []), ...(incoming.tags ?? [])]);
    if (!same(tags, current.tags ?? [])) changes.tags = tags;
  }
  if (newer.has("members")) {
    const memberIds = [...new Set([...(current.memberIds ?? []), ...(incoming.memberIds ?? [])])].slice(0, 16);
    if (!same(memberIds, current.memberIds ?? [])) changes.memberIds = memberIds;
  }
  if (Object.keys(changes).length === 0) return null;
  // 【v455 merge4】文が変わるなら、この端末の前の文を控えに残す（消える方向の変化は控えを残す）
  if (!sameTexts({ ...textsOf(current), ...changes }, current)) {
    const hold = pushTextHold(current.textHold, { ...textsOf(current), updatedAt: Number(current.updatedAt) || 0, heldAt: now, reason: "replaced" }, textsOf({ ...current, ...changes }));
    if (hold.length) changes.textHold = hold;
  }
  // 【v457 merge7】項目ごとの時刻：どちらかが持っていれば、選んだまとまりはバックアップの時刻にする（同じバックアップをもう一度戻しても、もう変えない）
  if (current.fieldAt || incoming.fieldAt) {
    changes.fieldAt = Object.fromEntries(FIELD_GROUP_NAMES.map((group) => [group, newer.has(group) ? workFieldTime(incoming, group) : workFieldTime(current, group)]));
  }
  // 並び（updatedAt）：新しい方の時刻（1日より先の時刻は使わない）。前は常にバックアップの時刻だった（バックアップの方が新しいときだけ来たので同じ値）
  const incomingAt = Number(incoming.updatedAt) || 0;
  changes.updatedAt = Math.max(Number(current.updatedAt) || 0, incomingAt <= limit ? incomingAt : 0);
  return changes;
}

// 【v453 backup2・④】アルバムの名前：バックアップの方があとで直した名前なら { name, nameUpdatedAt }、そうでなければ null（純粋な関数）
// 【v455 merge4】今より1日より先の時刻は信じない（時計が進みすぎた端末の名前が、ずっと勝たないように）
export function albumRenameFromBackup(existing, incoming, { now = Date.now() } = {}) {
  const name = cleanText(incoming?.name, ALBUM_NAME_MAX);
  const at = Number(incoming?.nameUpdatedAt);
  if (!existing || !name || !Number.isFinite(at) || at <= 0) return null;
  if (at > now + RESTORE_FUTURE_TOLERANCE_MS) return null;
  if (!(at > (Number(existing.nameUpdatedAt) || 0)) || name === existing.name) return null;
  return { name, nameUpdatedAt: at };
}

// 【v455 merge4】バックアップの名前に変えるとき、この端末の前の名前を previousNames（新しい方から3つ）に残す（純粋な関数。古い版のアプリは読まない項目）
export const ALBUM_PREVIOUS_NAMES_MAX = 3;
export function albumPreviousNames(existing, nextName, now = Date.now()) {
  const before = cleanText(existing?.name, ALBUM_NAME_MAX);
  const kept = (Array.isArray(existing?.previousNames) ? existing.previousNames : []).filter((item) => item && typeof item.name === "string" && item.name && item.name !== before && item.name !== nextName);
  return (before && before !== nextName ? [{ name: before, nameUpdatedAt: Number(existing.nameUpdatedAt) || 0, heldAt: now }, ...kept] : kept).slice(0, ALBUM_PREVIOUS_NAMES_MAX);
}

// 【v457 merge7】名前を変えなかったが「どちらが新しいか決められない」バックアップの名前を、前の名前の控え（previousNames）に残す（純粋な関数）。
//   決められない：同じ時刻なのに名前が違う・どちらかの時刻が今より1日より先（時計のずれ）。はっきり古い名前は残さない（控えを古い名前で埋めない）。
//   戻り値：新しい previousNames（変えないときは null）
export function albumHeldNameFromBackup(existing, incoming, { now = Date.now() } = {}) {
  const name = cleanText(incoming?.name, ALBUM_NAME_MAX);
  const at = Number(incoming?.nameUpdatedAt);
  const curAt = Number(existing?.nameUpdatedAt) || 0;
  if (!existing || !name || name === existing.name || !Number.isFinite(at) || at <= 0) return null;
  const limit = now + RESTORE_FUTURE_TOLERANCE_MS;
  if (!(at === curAt || at > limit || curAt > limit)) return null;
  const kept = Array.isArray(existing.previousNames) ? existing.previousNames : [];
  if (kept.some((item) => item?.name === name)) return null;
  return [{ name, nameUpdatedAt: at, heldAt: now }, ...kept.filter((item) => item && typeof item.name === "string" && item.name)].slice(0, ALBUM_PREVIOUS_NAMES_MAX);
}

// 名前を直した時刻を、戻したアルバムにも残す（次に別のバックアップを戻すとき比べられるように）
function renameStamp(album) {
  const at = Number(album?.nameUpdatedAt);
  return Number.isFinite(at) && at > 0 ? { nameUpdatedAt: at } : {};
}

// 【v440】この作品がそのアルバムに入っているか（主なアルバム・ほかに入れたアルバムのどちらでも）
export function workInAlbum(work, albumId) {
  return Boolean(work) && (work.albumId === albumId || (Array.isArray(work.alsoAlbumIds) && work.alsoAlbumIds.includes(albumId)));
}

// 【v441 fix-photo V-03】一覧・件数で見せるときの「入っているか」。「その他」は「どのアルバムにも分けていない写真・動画」だけ
// （保存した写真は初め「その他」に入る。自分で作ったアルバムなどに入れたら、「その他」の数からは外す。データは変えない）。
// ほかのアルバムは workInAlbum と同じ
export function workInAlbumView(work, albumId) {
  if (albumId !== "other") return workInAlbum(work, albumId);
  if (!work) return false;
  const ids = [work.albumId || "other", ...(Array.isArray(work.alsoAlbumIds) ? work.alsoAlbumIds : [])];
  return ids.includes("other") && ids.every((id) => id === "other");
}

// 【v440】作品のアルバムの入れ方を変える（複製しない）。戻り値：{ albumId, alsoAlbumIds }
//   add：このアルバムにも入れる／remove：このアルバムから外す（主なアルバムから外したら、ほかのアルバムの1つ目、無ければ「その他」）／
//   move：{ from, to }（from から外して to に入れる。from が無ければ主なアルバムを to にする）
export function changeWorkAlbums(work, { add = null, remove = null, move = null } = {}) {
  let primary = work.albumId || "other";
  let also = [...(work.alsoAlbumIds ?? [])];
  const put = (id) => {
    if (id && id !== primary && !also.includes(id)) also.push(id);
  };
  const take = (id) => {
    if (!id) return;
    also = also.filter((item) => item !== id);
    if (primary === id) primary = also.shift() ?? "other";
  };
  if (add) put(add);
  if (remove) take(remove);
  if (move?.to) {
    const inFrom = move.from && (primary === move.from || also.includes(move.from));
    if (inFrom && move.from !== move.to) {
      if (primary === move.from) primary = move.to;
      else also = also.map((id) => (id === move.from ? move.to : id));
    } else if (!move.from) {
      primary = move.to;
    } else put(move.to);
  }
  return { albumId: primary, alsoAlbumIds: cleanAlsoAlbums(also, primary) };
}

export function sanitizePhotoRecordMeta(raw) {
  if (!raw || typeof raw !== "object" || !ID_PATTERN.test(raw.photoId ?? "") || typeof raw.hash !== "string" || !/^[a-z]-[0-9a-z-]{4,80}$/.test(raw.hash)) return null;
  return {
    photoId: raw.photoId,
    hash: raw.hash,
    width: toSize(raw.width),
    height: toSize(raw.height),
    thumbWidth: toSize(raw.thumbWidth),
    thumbHeight: toSize(raw.thumbHeight),
    size: toSize(raw.size),
    source: raw.source === "seichi" ? "seichi" : "device",
    createdAt: isTime(raw.createdAt) ? raw.createdAt : 1,
    type: "image/jpeg",
    // 【v440】元の写真の大きさ（縮めて保存したかを画面で知らせる。古い記録には無い＝0）・保存の画質（normal ／ high ／ saver）
    originalWidth: toSize(raw.originalWidth),
    originalHeight: toSize(raw.originalHeight),
    quality: PHOTO_QUALITY_IDS.includes(raw.quality) ? raw.quality : "",
  };
}

// 【v440】保存の画質（毎回は選ばせない。まとめて追加の［くわしく］で変えたときだけ覚える）
export const PHOTO_QUALITY_IDS = Object.freeze(["normal", "high", "saver"]);

// ---- 保存先（メモリー ／ IndexedDB）。同じ形：get・getAll・getByIndex・write（まとめて書く・消す） ----

// failWrites：テスト用。次の書き込みを「容量不足」で失敗させる回数
export function createMemoryStudioBackend() {
  const stores = Object.fromEntries(STUDIO_STORES.map((name) => [name, new Map()]));
  const keyOf = { photos: "photoId", works: "workId", albums: "albumId", videos: "videoId", stories: "storyId" };
  return {
    persistent: false,
    failWrites: 0,
    async get(store, key) {
      return stores[store].get(key) ?? null;
    },
    async getAll(store) {
      return [...stores[store].values()];
    },
    async getByIndex(store, index, value) {
      return [...stores[store].values()].filter((record) => record[index] === value);
    },
    async count(store) {
      return stores[store].size;
    },
    // 【v457 photo7】キーの大きい（＝新しく追加した）方から limit 件と、全部の数（IndexedDB の保存先と同じ形）
    async getNewest(store, limit, minTotal = 0) {
      const keys = [...stores[store].keys()].sort();
      if (keys.length < minTotal) return { total: keys.length, records: null };
      return { total: keys.length, records: keys.slice(Math.max(0, keys.length - limit)).map((key) => stores[store].get(key)) };
    },
    // ops：[{ store, put: record } ／ { store, delete: key }]。全部か、何もしないか
    async write(ops) {
      if (this.failWrites > 0) {
        this.failWrites -= 1;
        const error = new Error("quota");
        error.name = "QuotaExceededError";
        throw error;
      }
      ops.forEach((op) => {
        if (op.put) stores[op.store].set(op.put[keyOf[op.store]], op.put);
        else stores[op.store].delete(op.delete);
      });
    },
  };
}

function requestToPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function openIndexedDbStudioBackend({ indexedDB = globalThis.indexedDB, dbName = STUDIO_DB_NAME } = {}) {
  if (!indexedDB || typeof indexedDB.open !== "function") return null;
  let db;
  try {
    db = await new Promise((resolve, reject) => {
      const request = indexedDB.open(dbName, STUDIO_DB_VERSION);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains("photos")) database.createObjectStore("photos", { keyPath: "photoId" }).createIndex("hash", "hash", { unique: false });
        if (!database.objectStoreNames.contains("works")) database.createObjectStore("works", { keyPath: "workId" });
        if (!database.objectStoreNames.contains("albums")) database.createObjectStore("albums", { keyPath: "albumId" });
        // 版2（第2段階）：動画・推し活ストーリー
        if (!database.objectStoreNames.contains("videos")) database.createObjectStore("videos", { keyPath: "videoId" });
        if (!database.objectStoreNames.contains("stories")) database.createObjectStore("stories", { keyPath: "storyId" });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error("blocked"));
    });
  } catch {
    return null;
  }
  db.onversionchange = () => db.close();
  const read = (store, work) =>
    new Promise((resolve, reject) => {
      try {
        const transaction = db.transaction(store, "readonly");
        Promise.resolve(work(transaction.objectStore(store))).then(resolve, reject);
      } catch (error) {
        reject(error);
      }
    });
  return {
    persistent: true,
    dbName,
    get: (store, key) => read(store, async (objectStore) => (await requestToPromise(objectStore.get(key))) ?? null),
    getAll: (store) => read(store, (objectStore) => requestToPromise(objectStore.getAll())),
    getByIndex: (store, index, value) => read(store, (objectStore) => requestToPromise(objectStore.index(index).getAll(IDBKeyRange.only(value)))),
    // 【v438】数だけ（全部を読まない。作品が多いと1件の保存が遅くなっていた）
    count: (store) => read(store, (objectStore) => requestToPromise(objectStore.count())),
    // 【v457 photo7】キーの大きい方から limit 件だけ（全部の値は読まない）と、全部の数。全部が minTotal 件より少なければ値は読まない（records は null）。
    // キーだけの一覧（getAllKeys）は値を読まないので、作品 10,000件の WebKit でも 20〜180ms（全部読むと 40〜60秒）。
    // 2つ目の要求は1つ目の onsuccess の中で出す（Promise の後だと、古い Safari ではトランザクションが閉じていることがある）
    getNewest: (store, limit, minTotal = 0) =>
      read(
        store,
        (objectStore) =>
          new Promise((resolve, reject) => {
            const keysRequest = objectStore.getAllKeys();
            keysRequest.onerror = () => reject(keysRequest.error);
            keysRequest.onsuccess = () => {
              const keys = keysRequest.result;
              if (keys.length === 0 || keys.length < minTotal) return resolve({ total: keys.length, records: keys.length === 0 ? [] : null });
              const from = keys[Math.max(0, keys.length - limit)];
              const valuesRequest = objectStore.getAll(IDBKeyRange.lowerBound(from));
              valuesRequest.onerror = () => reject(valuesRequest.error);
              valuesRequest.onsuccess = () => resolve({ total: keys.length, records: valuesRequest.result });
            };
          }),
      ),
    write: (ops) =>
      new Promise((resolve, reject) => {
        let transaction;
        try {
          transaction = db.transaction([...new Set(ops.map((op) => op.store))], "readwrite");
          ops.forEach((op) => {
            const objectStore = transaction.objectStore(op.store);
            if (op.put) objectStore.put(op.put);
            else objectStore.delete(op.delete);
          });
        } catch (error) {
          try {
            transaction?.abort();
          } catch {
            // すでに終わっている
          }
          reject(error);
          return;
        }
        transaction.oncomplete = () => resolve();
        transaction.onabort = () => reject(transaction.error ?? new Error("abort"));
        // 【v451 photo】1件の書き込みの失敗（容量不足など）は、その要求の error に入る（この時点の transaction.error はまだ空のことがある）。
        // 前は transaction.error だけを見ていたため、要求の容量不足が「ふつうの失敗」になり、まとめて追加が止まらずに次の1件へ進むことがあった
        transaction.onerror = (event) => reject(event?.target?.error ?? transaction.error ?? new Error("error"));
      }),
    close: () => db.close(),
  };
}

// 【v455 photo4】書いた印（localStorage）。この端末のほかの画面（タブ）が写真を書いたことを知るため。中身は時刻と乱数だけ
export const STUDIO_WRITE_STAMP_KEY = "equalLovePhotoStudio.writeStamp.v1";

// 【v458 photo8】この端末で消した作品の id と消した時刻（localStorage）。形：{ [workId]: 消した時刻 }。
// 使い道は1つだけ：古いバックアップ（ZIP）を戻す前の確認で「この端末で削除したものも含まれます：M件」と数えること。
// 消した写真が古いバックアップから戻る決まりは変えない（間違えて消したものを取り戻せるように）。戻す前に分かるようにするだけ。
// ・新しく足した記録（前の版は読まない・書かない）。作品・写真の保存先（IndexedDB）の形は変えない。
// ・この版より前に消したものは記録が無いので数えられない（技術の限界。確認では「追加される N件」の方に入る）。
// ・新しいものから DELETED_WORKS_MAX 件まで（それより古い記録は捨てる。localStorage を使いすぎないように）。
export const DELETED_WORKS_KEY = "equalLovePhotoStudio.deletedWorks.v1";
export const DELETED_WORKS_MAX = 5000;
export function readDeletedWorks(storage = globalThis.localStorage) {
  try {
    const raw = JSON.parse(storage?.getItem(DELETED_WORKS_KEY) ?? "null");
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return new Map();
    return new Map(Object.entries(raw).filter(([workId, time]) => ID_PATTERN.test(workId) && Number.isFinite(time)));
  } catch {
    return new Map();
  }
}
function writeDeletedWorks(map, storage) {
  try {
    const kept = [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, DELETED_WORKS_MAX);
    if (kept.length === 0) storage?.removeItem(DELETED_WORKS_KEY);
    else storage?.setItem(DELETED_WORKS_KEY, JSON.stringify(Object.fromEntries(kept)));
  } catch {
    // 覚えられなくても、消す・戻すことはできる（確認の「削除したもの」の数が分からないだけ）
  }
}
// 消した作品を覚える／戻した作品を忘れる（storage が無ければ何もしない）
function noteDeletedWorks(workIds, time, storage) {
  if (!storage || workIds.length === 0) return;
  const map = readDeletedWorks(storage);
  workIds.forEach((workId) => map.set(workId, time));
  writeDeletedWorks(map, storage);
}
function forgetDeletedWorks(workIds, storage) {
  if (!storage || workIds.length === 0) return;
  const map = readDeletedWorks(storage);
  if (!workIds.some((workId) => map.has(workId))) return;
  workIds.forEach((workId) => map.delete(workId));
  writeDeletedWorks(map, storage);
}

// ---- 保存の決まり ----
// probeStorage：書き込みに失敗したときに「この環境では写真を入れられないか」を調べる（js/storageProbe.js）。
// 端末に残る保存先（IndexedDB）のときだけ調べる。テストでは差し替えられる
// deletedStorage：【v458 photo8】消した作品の記録（DELETED_WORKS_KEY）を書く場所。端末に残る保存先のときだけ（テスト用のメモリーの保存先では書かない）
export function createPhotoStudioStore(backend, { now = () => Date.now(), random = Math.random, probeStorage = backend?.persistent ? () => probeBlobStorage() : null, stampStorage = globalThis.localStorage, deletedStorage = backend?.persistent ? globalThis.localStorage : null } = {}) {
  // ---- 【v455 photo4】一覧の控え（アプリを開いている間だけ・メモリーの中だけ） ----
  // 測った結果（C:\EqualLove-ai-lab\v455\photo4\NOTES.md）：作品・写真の一覧を全部読む処理（getAll）は、WebKit では件数が多いと急に重くなる
  // （作品 10,000件で数十秒）。前は、フォトスタジオのホーム → アルバム → ［戻る］→ 追加・削除・バックアップのたびに毎回全部を読んでいた。
  // 1回読んだ一覧を覚えておき、次からはそれを使う。次のときは必ず読み直す：
  //   ・このアプリが何かを書いたとき（書く前と後に捨てる。失敗しても捨てる）
  //   ・この端末のほかの画面（タブ）が書いたとき（書いた印＝localStorage の STUDIO_WRITE_STAMP_KEY が変わる）
  //   ・読んでいる途中に書いたとき（その結果は覚えない）
  // 覚えるのは本物の IndexedDB の保存先だけ（テスト用のメモリーの保存先は今までどおり）。localStorage が使えない環境では覚えない。
  // 返すのは写し（配列も作品も新しく作る。呼んだ側が書き換えても控えは変わらない）。写真・動画の中身（Blob）は参照のまま（中身は読まない）。
  // ※v441 で「アプリを開き直したとき」の速さのために控えを試して外した（開き直しはメモリーが空なので効かない）。今回は「開いている間の2回目から」が目的。
  const listCache = new Map(); // 保存先の名前 → { stamp, seq, list }
  let writeSeq = 0;
  const cacheEnabled = Boolean(backend?.persistent && typeof backend.dbName === "string");
  const readStamp = () => {
    try {
      return stampStorage?.getItem?.(STUDIO_WRITE_STAMP_KEY) ?? "";
    } catch {
      return null; // 読めない＝覚えない
    }
  };
  const markWritten = () => {
    writeSeq += 1;
    listCache.clear();
    try {
      stampStorage?.setItem?.(STUDIO_WRITE_STAMP_KEY, `${Date.now()}-${Math.floor(random() * 1e9)}`);
    } catch {
      // 印を書けなくても、この画面の控えは捨ててある
    }
  };
  const readAllRaw = async (name) => {
    if (!cacheEnabled || !stampStorage) return backend.getAll(name);
    const stamp = readStamp();
    if (stamp === null) return backend.getAll(name);
    const hit = listCache.get(name);
    if (hit && hit.stamp === stamp && hit.seq === writeSeq) return hit.pending ?? hit.list;
    // 同じ一覧を同時に何か所からか読むとき（ホームを開いた直後など）は、1回の読み込みを分け合う
    const seq = writeSeq;
    const pending = backend.getAll(name);
    listCache.set(name, { stamp, seq, pending });
    try {
      const list = await pending;
      const still = listCache.get(name);
      if (still?.pending === pending) {
        if (seq === writeSeq && readStamp() === stamp) listCache.set(name, { stamp, seq, list });
        else listCache.delete(name);
      }
      return list;
    } catch (error) {
      if (listCache.get(name)?.pending === pending) listCache.delete(name);
      throw error;
    }
  };
  // 写しを返す（配列も1件ずつの記録も新しくする）
  const readAll = async (name) => (await readAllRaw(name)).map((record) => ({ ...record }));

  // 自分が書いた分（ops）を、書く前の控えに当てる。書く前の控えが最新だったときだけ（途中でほかの書き込み・ほかのタブの書き込みが無いこと）。
  // 当てられないときは控えを捨てたまま（次に読むときに全部を読み直す＝今までどおり）。
  // 測った結果：作品 10,000件（WebKit）で、追加・削除・題の直しのたびに一覧の読み直し（約21秒）が起きていた
  const KEY_OF = { photos: "photoId", works: "workId", albums: "albumId", videos: "videoId", stories: "storyId" };
  const applyOwnWrite = (before, ops) => {
    const stamp = readStamp();
    if (stamp === null) return;
    for (const [name, entry] of before) {
      const key = KEY_OF[name];
      if (!key || !Array.isArray(entry.list)) continue;
      const touched = ops.filter((op) => op.store === name);
      let list = entry.list;
      if (touched.length > 0) {
        const byKey = new Map(list.map((record) => [record[key], record]));
        touched.forEach((op) => {
          if (op.put) byKey.set(op.put[key], op.put);
          else byKey.delete(op.delete);
        });
        list = [...byKey.values()];
      }
      listCache.set(name, { stamp, seq: writeSeq, list });
    }
  };
  const write = async (ops) => {
    const seqBefore = writeSeq;
    const stampBefore = cacheEnabled ? readStamp() : null;
    const before = new Map([...listCache].filter(([, entry]) => Array.isArray(entry.list) && entry.seq === seqBefore && entry.stamp === stampBefore));
    try {
      writeSeq += 1;
      listCache.clear();
      await backend.write(ops);
    } catch (error) {
      markWritten();
      if (isQuotaError(error)) throw new PhotoStudioStoreError("quota", "容量が足りない");
      // 【v438 I-22】たまたまの失敗か、環境のために入らないのか（プライベートブラウズなど）を分ける
      const probe = probeStorage ? await probeStorage().catch(() => "unknown") : "unknown";
      if (isStorageUnavailable(probe)) throw new PhotoStudioStoreError("unavailable", `この環境では保存できない（${probe}）`);
      throw new PhotoStudioStoreError("write", String(error?.message ?? error));
    }
    const clean = writeSeq === seqBefore + 1 && stampBefore !== null && readStamp() === stampBefore;
    markWritten();
    if (clean && before.size > 0) applyOwnWrite(before, ops);
  };

  // 写真の記録を作る（まだ書かない）。同じハッシュの写真があれば、それを使う
  async function preparePhoto(images) {
    if (!isBlob(images?.blob) || !isBlob(images?.thumb) || images.blob.size === 0) throw new PhotoStudioStoreError("invalid", "写真の形が正しくない");
    const hash = images.hash || (await hashBlob(images.blob));
    const same = (await backend.getByIndex("photos", "hash", hash))[0];
    if (same) return { record: same, isNew: false };
    const record = {
      photoId: makeStudioId("ph", now(), random),
      hash,
      blob: images.blob,
      thumb: images.thumb,
      width: toSize(images.width),
      height: toSize(images.height),
      thumbWidth: toSize(images.thumbWidth),
      thumbHeight: toSize(images.thumbHeight),
      size: images.blob.size,
      source: images.source === "seichi" ? "seichi" : "device",
      createdAt: now(),
      type: "image/jpeg",
      originalWidth: toSize(images.originalWidth),
      originalHeight: toSize(images.originalHeight),
      quality: PHOTO_QUALITY_IDS.includes(images.quality) ? images.quality : "",
    };
    return { record, isNew: true };
  }

  function buildWork(base, fields, time) {
    const meta = sanitizeWorkMeta({ ...base, ...fields, updatedAt: time });
    if (!meta) throw new PhotoStudioStoreError("invalid", "作品の形が正しくない");
    // 【v457 merge7】前からある作品を直したときは、変わった項目のまとまりの時刻を残す（新しく作った作品には付けない＝前と同じ形）
    return isTime(base?.updatedAt) ? stampWorkFieldTimes(base, meta, time) : meta;
  }

  // 【v452 backup・bstress ①】同じ id のストーリーがあるとき、バックアップの並びのうち、この端末にある作品でまだ並びに無いものを足す（今の並びは消さない）。
  // 分割したバックアップ（または前の版で1つ目のファイルだけ戻した端末）で、並びが最初のファイルの分だけになっていたのを直す。
  // 今の並びがバックアップの並びの「一部をその順のまま」なら（＝このバックアップから戻した途中）、バックアップの順に並べ直す。
  // そうでなければ（この端末で並べ替えた・ほかの作品を足した）、今の並びの後ろに足すだけ。戻り値："exists"（足すものなし）／ "extended"
  async function mergeStoryItems(existing, story, existingWorkIds) {
    const current = Array.isArray(existing.items) ? existing.items : [];
    const backupItems = (Array.isArray(story.items) ? story.items : []).filter((item) => item && ID_PATTERN.test(item.workId ?? ""));
    const have = new Set(current.map((item) => item.workId));
    const adding = backupItems.filter((item) => existingWorkIds.has(item.workId) && !have.has(item.workId));
    if (adding.length === 0) return "exists";
    const order = backupItems.map((item) => item.workId);
    let cursor = -1;
    const isSubsequence = current.every((item) => {
      const at = order.indexOf(item.workId, cursor + 1);
      if (at < 0) return false;
      cursor = at;
      return true;
    });
    const byId = new Map(current.map((item) => [item.workId, item]));
    const items = isSubsequence
      ? backupItems.filter((item) => byId.has(item.workId) || adding.includes(item)).map((item) => byId.get(item.workId) ?? item)
      : [...current, ...adding];
    const clean = items.slice(0, STORY_ITEMS_MAX).map((item) => ({ workId: item.workId, seconds: Math.min(10, Math.max(2, Math.round(Number(item.seconds) || 4))) }));
    if (clean.length === current.length) return "exists";
    await write([{ store: "stories", put: { ...existing, items: clean } }]);
    return "extended";
  }

  // 作品の数（数える機能が無い保存先では全部を読んで数える）
  const countWorks = async () => (typeof backend.count === "function" ? backend.count("works") : (await readAllRaw("works")).length);

  const store = {
    persistent: Boolean(backend.persistent),

    async getPhoto(photoId) {
      return backend.get("photos", photoId);
    },
    async listPhotos() {
      return readAll("photos");
    },
    async findPhotoByHash(hash) {
      return (await backend.getByIndex("photos", "hash", hash))[0] ?? null;
    },
    async getWork(workId) {
      return backend.get("works", workId);
    },
    // 【v458 photo8】この端末で消した作品の id（戻す前の確認で数えるため）。記録が無い・書かない保存先では空
    deletedWorkIds() {
      return new Set(deletedStorage ? readDeletedWorks(deletedStorage).keys() : []);
    },
    // 【v457 photo7】最初の表示用：新しく追加した作品だけ（最大 limit 件・新しい順）と、全部の数。全部の一覧（listWorks）の代わりではない。
    // 作品の id は「w-追加した時刻（36進）-乱数」なので、キーの大きい方が新しく追加した作品（バックアップから戻した作品は元の id のまま＝元の時刻の位置）。
    // 次のときは null（呼んだ側は listWorks だけを使う＝今までどおり）：
    //   ・全部が limit 件以下か minTotal 件より少ない（全部読んでも速い。2回描かない）
    //   ・全部の一覧の控えがもう新しい（listWorks がすぐ返る）
    //   ・保存先に getNewest が無い
    async listRecentWorks(limit, { minTotal = 0 } = {}) {
      if (typeof backend.getNewest !== "function" || !(limit > 0)) return null;
      const stamp = cacheEnabled && stampStorage ? readStamp() : null;
      const hit = listCache.get("works");
      if (stamp !== null && hit && Array.isArray(hit.list) && hit.stamp === stamp && hit.seq === writeSeq) return null;
      const { total, records } = await backend.getNewest("works", limit, minTotal);
      if (!Array.isArray(records) || total <= limit || total < minTotal) return null;
      const works = records.map((record) => ({ ...record })).sort((a, b) => b.updatedAt - a.updatedAt || (a.workId < b.workId ? 1 : -1));
      return { works, total };
    },
    // 新しい順
    async listWorks() {
      const works = await readAll("works");
      return works.sort((a, b) => b.updatedAt - a.updatedAt || (a.workId < b.workId ? 1 : -1));
    },

    // 新しい作品を保存する。photos：[{ blob, thumb, width, height, thumbWidth, thumbHeight, hash?, source? }]（使う順）。
    // render：{ thumb（できあがりの縮小画像 Blob）, thumbWidth, thumbHeight }。戻り値：{ work, reusedPhotos（同じ写真を使い回した数） }
    async addWork(fields, photos, render) {
      if ((await countWorks()) >= WORKS_MAX) throw new PhotoStudioStoreError("full", "多すぎる");
      if (!isBlob(render?.thumb)) throw new PhotoStudioStoreError("invalid", "縮小画像が無い");
      const prepared = [];
      for (const images of photos) prepared.push(await preparePhoto(images));
      const time = now();
      const work = buildWork(
        { workId: makeStudioId("w", time, random), createdAt: time, photoIds: prepared.map((item) => item.record.photoId), thumbWidth: render.thumbWidth, thumbHeight: render.thumbHeight },
        fields,
        time,
      );
      const ops = prepared.filter((item) => item.isNew).map((item) => ({ store: "photos", put: item.record }));
      ops.push({ store: "works", put: { ...work, thumb: render.thumb } });
      await write(ops);
      return { work: { ...work, thumb: render.thumb }, reusedPhotos: prepared.filter((item) => !item.isNew).length };
    },

    // 作品の情報（タイトル・メモ・お気に入り・アルバム）や、フレームの設定を変える。写真そのものは変えない
    async updateWork(workId, fields = {}, render = null) {
      const current = await backend.get("works", workId);
      if (!current) throw new PhotoStudioStoreError("not-found", "見つからない");
      const allowed = {};
      ["title", "eventName", "date", "memo", "favorite", "albumId", "alsoAlbumIds", "settings", "seichiSpotId", "placeName", "liveId", "tags", "memberIds", "takenAt"].forEach((key) => {
        if (key in fields) allowed[key] = fields[key];
      });
      const time = Math.max(now(), (current.updatedAt ?? 0) + 1);
      const meta = buildWork(current, { ...allowed, thumbWidth: render?.thumbWidth ?? current.thumbWidth, thumbHeight: render?.thumbHeight ?? current.thumbHeight }, time);
      const record = { ...meta, thumb: isBlob(render?.thumb) ? render.thumb : current.thumb };
      await write([{ store: "works", put: record }]);
      return record;
    },

    // 【v437】選んだ作品をまとめて変える（アルバムへ移す・お気に入り・公演名・タグを足す）。1つのまとまりで書く（途中まで変わらない）。
    // fields：{ albumId?, favorite?, eventName?, addTags?, liveId?, placeName?, addMemberIds?,
    //          【v440】addAlbum?（このアルバムにも入れる）, removeAlbum?（このアルバムから外す）, moveAlbum?: { from, to },
    //          【v446 photo2】clearLive?: true, clearPlace?（公演を外す・変える） }。戻り値：変えた数
    async updateWorks(workIds, fields = {}) {
      const time = now();
      const ops = [];
      for (const workId of new Set(workIds)) {
        const current = await backend.get("works", workId);
        if (!current) continue;
        const next = {};
        // 【v446 photo2】clearLive：公演名・公演の id を空にする（公演を外す・別の公演に変える）。clearPlace と同じ場所の名前なら、それも空に
        //   （公演を付けたときに入れた会場の名前だけを消す。自分で入れた別の場所の名前は残す）。このあとの eventName などが入っていれば、それが入る
        if (fields.clearLive === true) {
          next.eventName = "";
          next.liveId = "";
          if (typeof fields.clearPlace === "string" && fields.clearPlace.trim() && (current.placeName || "").trim() === fields.clearPlace.trim()) next.placeName = "";
        }
        // 【v448 photo4】深夜（0時〜5時前）の写真を前の日の公演に付けた：「自分で入れた日」に前の日を入れる（撮影日時 takenAt は変えない）。
        // 自分で日を入れてある写真・深夜でない写真・前の日でない日には入れない（lateNightDateFor）。
        // restoreLateNight（公演を外す）：そうして入れた日だけを撮影日の日に戻す（取り込んだときと同じ値）
        if (fields.restoreLateNight === true && isLateNightMoved(current)) next.date = String(current.takenAt).slice(0, 10);
        if (typeof fields.lateNightDate === "string") {
          const day = lateNightDateFor(current, fields.lateNightDate);
          if (day) next.date = day;
        }
        if (typeof fields.albumId === "string" && ID_PATTERN.test(fields.albumId)) next.albumId = fields.albumId;
        if (typeof fields.favorite === "boolean") next.favorite = fields.favorite;
        if (typeof fields.eventName === "string" && fields.eventName.trim()) next.eventName = fields.eventName;
        if (fields.addTags) next.tags = cleanTags([...(current.tags ?? []), ...cleanTags(fields.addTags)]);
        if (typeof fields.liveId === "string" && fields.liveId) next.liveId = fields.liveId;
        if (typeof fields.placeName === "string" && fields.placeName.trim()) next.placeName = fields.placeName;
        if (Array.isArray(fields.addMemberIds)) next.memberIds = [...new Set([...(current.memberIds ?? []), ...fields.addMemberIds])];
        if (next.albumId) next.alsoAlbumIds = (current.alsoAlbumIds ?? []).filter((id) => id !== next.albumId);
        const valid = (id) => typeof id === "string" && ID_PATTERN.test(id);
        if (valid(fields.addAlbum) || valid(fields.removeAlbum) || valid(fields.moveAlbum?.to)) {
          Object.assign(next, changeWorkAlbums(current, { add: valid(fields.addAlbum) ? fields.addAlbum : null, remove: valid(fields.removeAlbum) ? fields.removeAlbum : null, move: valid(fields.moveAlbum?.to) ? { from: valid(fields.moveAlbum.from) ? fields.moveAlbum.from : null, to: fields.moveAlbum.to } : null }));
        }
        const meta = buildWork(current, next, Math.max(time, (current.updatedAt ?? 0) + 1));
        ops.push({ store: "works", put: { ...meta, thumb: current.thumb } });
      }
      if (ops.length > 0) await write(ops);
      return ops.length;
    },

    // 【v437】選んだ作品をまとめて消す（1つのまとまり）。どの作品にも使われなくなった写真・動画も消す。ストーリーからも外す
    async removeWorks(workIds) {
      const ids = new Set(workIds);
      const all = await readAllRaw("works");
      const removing = all.filter((work) => ids.has(work.workId));
      if (removing.length === 0) return { removed: 0, photosRemoved: 0 };
      const others = all.filter((work) => !ids.has(work.workId));
      const stillUsed = new Set(others.flatMap((work) => work.photoIds ?? []));
      const orphanPhotos = [...new Set(removing.flatMap((work) => work.photoIds ?? []))].filter((id) => !stillUsed.has(id));
      const orphanVideos = [...new Set(removing.map((work) => work.videoId).filter(Boolean))].filter((videoId) => !others.some((work) => work.videoId === videoId));
      const ops = [...removing.map((work) => ({ store: "works", delete: work.workId })), ...orphanPhotos.map((id) => ({ store: "photos", delete: id })), ...orphanVideos.map((id) => ({ store: "videos", delete: id }))];
      const stories = await backend.getAll("stories");
      stories.filter((story) => story.items?.some((item) => ids.has(item.workId))).forEach((story) => ops.push({ store: "stories", put: { ...story, items: story.items.filter((item) => !ids.has(item.workId)) } }));
      await write(ops);
      noteDeletedWorks(removing.map((work) => work.workId), now(), deletedStorage); // 【v458 photo8】
      return { removed: removing.length, photosRemoved: orphanPhotos.length };
    },

    // 【v437】写真を「そのまま」保存する（フレームなし。まとめて追加でも1枚ずつ呼ぶ）。images：processPhotoFile の結果＋hash。
    // 一覧の縮小画像は写真の縮小（images.thumb）をそのまま使う
    async addPlainPhoto(fields, images) {
      if (!isBlob(images?.thumb)) throw new PhotoStudioStoreError("invalid", "縮小画像が無い");
      return store.addWork({ ...fields, kind: "plain" }, [images], { thumb: images.thumb, thumbWidth: images.thumbWidth, thumbHeight: images.thumbHeight });
    },

    // 作品を消す。どの作品にも使われなくなった写真・動画も消す（ほかの作品が使っている写真は残す）。ストーリーからも外す
    async removeWork(workId) {
      const current = await backend.get("works", workId);
      if (!current) return { removed: false, photosRemoved: 0 };
      const others = (await readAllRaw("works")).filter((work) => work.workId !== workId);
      const stillUsed = new Set(others.flatMap((work) => work.photoIds ?? []));
      const orphan = (current.photoIds ?? []).filter((id) => !stillUsed.has(id));
      const ops = [{ store: "works", delete: workId }, ...orphan.map((id) => ({ store: "photos", delete: id }))];
      if (current.videoId && !others.some((work) => work.videoId === current.videoId)) ops.push({ store: "videos", delete: current.videoId });
      const stories = await backend.getAll("stories");
      stories.filter((story) => story.items?.some((item) => item.workId === workId)).forEach((story) => ops.push({ store: "stories", put: { ...story, items: story.items.filter((item) => item.workId !== workId) } }));
      await write(ops);
      noteDeletedWorks([workId], now(), deletedStorage); // 【v458 photo8】
      return { removed: true, photosRemoved: orphan.length };
    },

    // ---- 動画（第2段階）。保存は利用者が［アルバムに保存］を押したときだけ。動画は変換・圧縮しない ----
    // video：{ blob, type, width, height, duration }。poster：動画の1コマ（作品の写真の代わりに見本に使う JPEG）
    async addVideoWork(fields, video, render) {
      if ((await countWorks()) >= WORKS_MAX) throw new PhotoStudioStoreError("full", "多すぎる");
      if (!isBlob(video?.blob) || video.blob.size === 0 || !isBlob(render?.thumb)) throw new PhotoStudioStoreError("invalid", "動画の形が正しくない");
      const time = now();
      const videoRecord = {
        videoId: makeStudioId("v", time, random),
        blob: video.blob,
        type: String(video.blob.type || video.type || "video/mp4").slice(0, 60),
        size: video.blob.size,
        width: toSize(video.width),
        height: toSize(video.height),
        duration: Number.isFinite(video.duration) ? video.duration : 0,
        poster: isBlob(video.poster) ? video.poster : null,
        createdAt: time,
        // 【v440】同じ動画を二重に足さないための目印（大きさ＋先頭と最後の中身のハッシュ。js/photoStudioImport.js の videoFingerprint）
        fingerprint: typeof video.fingerprint === "string" ? video.fingerprint.slice(0, 120) : "",
      };
      const work = buildWork({ workId: makeStudioId("w", time, random), createdAt: time, kind: "video", videoId: videoRecord.videoId, duration: videoRecord.duration, thumbWidth: render.thumbWidth, thumbHeight: render.thumbHeight }, { ...fields, kind: "video" }, time);
      await write([{ store: "videos", put: videoRecord }, { store: "works", put: { ...work, thumb: render.thumb } }]);
      return { work: { ...work, thumb: render.thumb }, video: videoRecord };
    },
    async getVideo(videoId) {
      return backend.get("videos", videoId);
    },
    async listVideos() {
      return readAll("videos");
    },
    // 【v440】同じ目印の動画（まとめて追加で二重に足さない）。目印の無い古い動画とは比べない
    async findVideoByFingerprint(fingerprint) {
      if (!fingerprint) return null;
      const found = (await readAllRaw("videos")).find((video) => video.fingerprint === fingerprint);
      return found ? { ...found } : null;
    },

    // ---- 推し活ストーリー（作品の並び。作品そのものは複製しない） ----
    async listStories() {
      const stories = await backend.getAll("stories");
      return stories.sort((a, b) => b.updatedAt - a.updatedAt);
    },
    async getStory(storyId) {
      return backend.get("stories", storyId);
    },
    async saveStory(fields) {
      const time = now();
      const current = fields.storyId ? await backend.get("stories", fields.storyId) : null;
      const items = (Array.isArray(fields.items) ? fields.items : [])
        .filter((item) => item && ID_PATTERN.test(item.workId ?? ""))
        .slice(0, STORY_ITEMS_MAX)
        .map((item) => ({ workId: item.workId, seconds: Math.min(10, Math.max(2, Math.round(Number(item.seconds) || 4))) }));
      const story = {
        storyId: current?.storyId ?? makeStudioId("st", time, random),
        title: cleanText(fields.title, STORY_TITLE_MAX) || "推し活ストーリー",
        date: typeof fields.date === "string" && DATE_PATTERN.test(fields.date) ? fields.date : "",
        items,
        createdAt: current?.createdAt ?? time,
        updatedAt: Math.max(time, (current?.updatedAt ?? 0) + 1),
      };
      await write([{ store: "stories", put: story }]);
      return story;
    },
    async removeStory(storyId) {
      await write([{ store: "stories", delete: storyId }]);
    },

    // ---- 復元（第2段階）：足すだけ。同じ写真（ハッシュ）・同じ作品（id）は足さない。今あるものは消さない・上書きしない ----
    // 戻り値：{ photoId（この端末での id）, added }
    async restorePhoto(meta, blob, thumb) {
      const clean = sanitizePhotoRecordMeta(meta);
      if (!clean || !isBlob(blob) || blob.size === 0) throw new PhotoStudioStoreError("invalid", "写真の形が正しくない");
      const same = (await backend.getByIndex("photos", "hash", clean.hash))[0];
      if (same) return { photoId: same.photoId, added: false };
      const taken = await backend.get("photos", clean.photoId);
      const photoId = taken ? makeStudioId("ph", now(), random) : clean.photoId;
      await write([{ store: "photos", put: { ...clean, photoId, blob, thumb: isBlob(thumb) ? thumb : blob, size: blob.size } }]);
      return { photoId, added: true };
    },
    // photoIdMap：バックアップの中の写真の id → この端末の id
    // 【v438】動画の作品も戻せる（動画が先に戻っているときだけ。動画の入っていない v1 の .json では今までどおり戻さない）
    async restoreWork(meta, thumb, photoIdMap = new Map()) {
      const clean = sanitizeWorkMeta({ ...meta, photoIds: (meta?.photoIds ?? []).map((id) => photoIdMap.get(id) ?? "") });
      if (!clean || !isBlob(thumb)) return "skipped";
      if (await backend.get("works", clean.workId)) return "exists";
      if (clean.kind === "video" && !(await backend.get("videos", clean.videoId))) return "skipped";
      for (const photoId of clean.photoIds) if (!(await backend.get("photos", photoId))) return "skipped";
      await write([{ store: "works", put: { ...clean, thumb } }]);
      forgetDeletedWorks([clean.workId], deletedStorage); // 【v458 photo8】戻ったので「消したもの」から外す
      return "added";
    },
    // 【v438】動画を戻す（足すだけ。同じ id の動画があれば足さない）。戻り値："added" ／ "exists" ／ "skipped"
    // 【v452 backup】contentHash：この端末で中身から計算したハッシュ（バックアップの中に書かれた値は信じない＝渡さない）。
    //   次に同じ動画を戻すとき、読み直さずに比べられる。古い版のアプリは知らない項目として読まない
    async restoreVideo(meta, blob, poster = null, { contentHash = "" } = {}) {
      if (!meta || !ID_PATTERN.test(meta.videoId ?? "") || !isBlob(blob) || blob.size === 0) return "skipped";
      if (await backend.get("videos", meta.videoId)) return "exists";
      await write([
        {
          store: "videos",
          put: {
            videoId: meta.videoId,
            blob,
            // 【v452 backup】video/… の形だけ（ファイルの中の書き換えで、別の種類〈text/html など〉として開かれないように）
            type: /^video\/[a-z0-9.+-]{1,40}$/.test(String(meta.type || blob.type || "").toLowerCase()) ? String(meta.type || blob.type).toLowerCase() : "video/mp4",
            size: blob.size,
            width: toSize(meta.width),
            height: toSize(meta.height),
            duration: Number.isFinite(meta.duration) ? meta.duration : 0,
            poster: isBlob(poster) ? poster : null,
            createdAt: isTime(meta.createdAt) ? meta.createdAt : now(),
            fingerprint: typeof meta.fingerprint === "string" ? meta.fingerprint.slice(0, 120) : "",
            ...(CONTENT_HASH_PATTERN.test(contentHash) ? { contentHash } : {}),
          },
        },
      ]);
      return "added";
    },
    // 【v452 backup】復元で「同じ写真・同じ動画をそのまま入れた作品」がこの端末に前からあったとき、作品を2つに増やさず、
    // バックアップの作品の印を今の作品に「足す」（今の値は変えない）：
    //   ・アルバム：バックアップで入っていたアルバムを「ほかに入れたアルバム」に足す（写真・動画は複製しない）
    //   ・お気に入り：バックアップでお気に入りなら付ける（外さない）
    //   ・タグ・メンバー：足す（今のものは残す）
    //   ・公演（liveId と公演名）・日付（date と撮影日時）：今の作品にどちらも無いときだけ組で入れる（食い違う組み合わせを作らない）
    //   ・タイトル・メモ・場所・聖地：今の作品で空のときだけ入れる
    // 並び（updatedAt）は変えない。戻り値："merged"（足した）／ "same"（足すものが無い）／ "skipped"（作品が無い・形が違う）
    async mergeRestoredWorkLinks(workId, incomingMeta) {
      const current = await backend.get("works", workId);
      const incoming = sanitizeWorkMeta(incomingMeta);
      if (!current || !incoming) return "skipped";
      // 足した項目だけを書く（今の作品のほかの項目は、整え直さずにそのまま残す。並び〈updatedAt〉も変えない）
      const changes = {};
      const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
      const has = new Set([current.albumId, ...(current.alsoAlbumIds ?? [])]);
      // 【R1 S-1】"other"（その他）は、アルバムの無い作品に入る初めの値なので「入っていたアルバム」として足さない
      const addAlbums = [incoming.albumId, ...incoming.alsoAlbumIds].filter((id) => id !== "other" && !has.has(id));
      if (addAlbums.length > 0) {
        const also = cleanAlsoAlbums([...(current.alsoAlbumIds ?? []), ...addAlbums], current.albumId);
        if (!same(also, current.alsoAlbumIds ?? [])) changes.alsoAlbumIds = also;
      }
      if (incoming.favorite && current.favorite !== true) changes.favorite = true;
      const tags = cleanTags([...(current.tags ?? []), ...incoming.tags]);
      if (!same(tags, current.tags ?? [])) changes.tags = tags;
      const memberIds = [...new Set([...(current.memberIds ?? []), ...incoming.memberIds])].slice(0, 16);
      if (!same(memberIds, current.memberIds ?? [])) changes.memberIds = memberIds;
      if (!current.liveId && !current.eventName && (incoming.liveId || incoming.eventName)) Object.assign(changes, { liveId: incoming.liveId, eventName: incoming.eventName });
      if (!current.date && !current.takenAt && (incoming.date || incoming.takenAt)) Object.assign(changes, { date: incoming.date, takenAt: incoming.takenAt });
      for (const field of ["title", "memo", "placeName", "seichiSpotId"]) if (!current[field] && incoming[field]) changes[field] = incoming[field];
      if (Object.keys(changes).length === 0) return "same";
      // 【R1 S-2】足した項目だけ（updatedAt は今の値のまま）
      await write([{ store: "works", put: { ...current, ...changes } }]);
      return "merged";
    },
    // 【v453 backup2・④】同じ作品がこの端末にあり、バックアップの方があとで直した作品なら、新しい方の情報に合わせる
    //   （newerRestoredWorkChanges の決まり。写真・動画・撮影日時・フレームは変えない）。戻り値："updated" ／ "same"（変えるもの無し・この端末の方が新しい）／ "skipped"
    async applyNewerRestoredWork(meta, photoIdMap = new Map()) {
      const incoming = sanitizeWorkMeta({ ...meta, photoIds: (meta?.photoIds ?? []).map((id) => photoIdMap.get(id) ?? id) });
      if (!incoming) return "skipped";
      const current = await backend.get("works", incoming.workId);
      if (!current) return "skipped";
      const changes = newerRestoredWorkChanges(current, incoming, { now: now() });
      if (!changes) {
        // 【v455 merge4】入れなかったバックアップの文（この端末の方が新しい・時刻が当てにならない）は、控えに残す。並び（updatedAt）は変えない
        const held = heldTextsFromBackup(current, incoming, now());
        if (!held) return "same";
        await write([{ store: "works", put: { ...current, textHold: held } }]);
        return "held";
      }
      await write([{ store: "works", put: { ...current, ...changes } }]);
      return "updated";
    },
    async restoreAlbum(album) {
      if (!album || !ID_PATTERN.test(album.albumId ?? "")) return "skipped";
      // 【v442】表紙（coverWorkId）も戻す。この端末のアルバムに表紙がまだ無いときだけ（決めた表紙を上書きしない）
      const cover = typeof album.coverWorkId === "string" && /^[a-z0-9:-]{2,90}$/.test(album.coverWorkId) ? { coverWorkId: album.coverWorkId } : {};
      const existing = await backend.get("albums", album.albumId);
      if (existing) {
        // 【v453 backup2・④】名前を直した時刻（nameUpdatedAt）がバックアップの方が新しければ、新しい名前にする（この端末であとから直した名前は変えない）。
        //   時刻の無い古いバックアップでは変えない（今までどおり）
        const renamed = albumRenameFromBackup(existing, album, { now: now() });
        // 【v455 merge4】名前を変えるときは、前の名前を控え（previousNames）に残す
        // 【v457 merge7】名前を変えないが決められないとき（時計のずれ・同じ時刻）は、バックアップの名前を控えに残す
        const previous = renamed ? albumPreviousNames(existing, renamed.name, now()) : albumHeldNameFromBackup(existing, album, { now: now() }) ?? [];
        if (renamed || previous.length || (cover.coverWorkId && !existing.coverWorkId)) await write([{ store: "albums", put: { ...existing, ...(cover.coverWorkId && !existing.coverWorkId ? cover : {}), ...(renamed ?? {}), ...(previous.length ? { previousNames: previous } : {}) } }]);
        return renamed ? "renamed" : "exists";
      }
      // 【v440】初めからあるアルバムの名前・並び：この端末でまだ変えていないときだけ戻す（この端末で変えた名前を上書きしない）
      if (DEFAULT_ALBUMS.some((item) => item.albumId === album.albumId)) {
        const builtInName = cleanText(album.name, ALBUM_NAME_MAX);
        if (!builtInName) return "skipped";
        await write([{ store: "albums", put: { albumId: album.albumId, name: builtInName, ...(Number.isFinite(album.order) ? { order: album.order } : {}), ...cover, ...renameStamp(album) } }]);
        return "added";
      }
      const name = cleanText(album.name, ALBUM_NAME_MAX);
      if (!name) return "skipped";
      await write([{ store: "albums", put: { albumId: album.albumId, name, order: Number.isFinite(Number(album.order)) && album.order !== null && album.order !== "" ? Number(album.order) : now(), createdAt: Number(album.createdAt) || now(), ...cover, ...renameStamp(album) } }]);
      return "added";
    },
    async restoreStory(story, existingWorkIds) {
      if (!story || !ID_PATTERN.test(story.storyId ?? "")) return "skipped";
      const existing = await backend.get("stories", story.storyId);
      if (existing) return mergeStoryItems(existing, story, existingWorkIds);
      const items = (Array.isArray(story.items) ? story.items : []).filter((item) => existingWorkIds.has(item?.workId)).slice(0, STORY_ITEMS_MAX);
      if (items.length === 0) return "skipped";
      const time = now();
      await write([{ store: "stories", put: { storyId: story.storyId, title: cleanText(story.title, STORY_TITLE_MAX) || "推し活ストーリー", date: DATE_PATTERN.test(story.date ?? "") ? story.date : "", items, createdAt: Number(story.createdAt) || time, updatedAt: Number(story.updatedAt) || time } }]);
      return "added";
    },

    // ---- アルバム ----
    async listAlbums() {
      const stored = await backend.getAll("albums");
      const byId = new Map(stored.map((album) => [album.albumId, album]));
      const defaults = DEFAULT_ALBUMS.map((album, index) => ({ ...album, order: index, ...(byId.get(album.albumId) ?? {}), builtIn: true })).filter((album) => !album.hidden);
      const custom = stored.filter((album) => !DEFAULT_ALBUMS.some((item) => item.albumId === album.albumId) && !album.hidden).map((album) => ({ ...album, builtIn: false }));
      // 【v440】並べ替えた順（order）。並べ替えていなければ、今までどおり初めからある5つ → 作った順
      return [...defaults, ...custom].map((album, index) => ({ album, index })).sort((a, b) => (Number(a.album.order) || 0) - (Number(b.album.order) || 0) || a.index - b.index).map((item) => item.album);
    },
    // 【v440】アルバムの並びを変える（ids の順）。初めからあるアルバムも並べ替えられる（名前は今のまま）
    async reorderAlbums(ids) {
      const current = await store.listAlbums();
      const byId = new Map(current.map((album) => [album.albumId, album]));
      const ordered = [...new Set(ids)].filter((id) => byId.has(id));
      current.forEach((album) => {
        if (!ordered.includes(album.albumId)) ordered.push(album.albumId);
      });
      await write(
        ordered.map((id, index) => {
          const { builtIn, ...album } = byId.get(id);
          return { store: "albums", put: { ...album, order: index } };
        }),
      );
      return ordered;
    },
    async addAlbum(name) {
      const clean = cleanText(name, ALBUM_NAME_MAX);
      if (!clean) throw new PhotoStudioStoreError("invalid", "名前が空");
      // 【v440】同じ名前のアルバムがあれば、それを使う（ライブ履歴から何度開いても、同じ公演のアルバムが増えない）
      const same = (await store.listAlbums()).find((album) => album.name === clean);
      if (same) return same;
      const album = { albumId: makeStudioId("a", now(), random), name: clean, order: now(), createdAt: now() };
      await write([{ store: "albums", put: album }]);
      return album;
    },
    // アルバムを消す（自分で作ったアルバムだけ）。中の作品は「その他」へ移す（作品は消さない）。戻り値：移した作品の数
    async deleteAlbum(albumId) {
      if (DEFAULT_ALBUMS.some((album) => album.albumId === albumId)) throw new PhotoStudioStoreError("built-in", "初めからあるアルバム");
      // 【v440】ほかのアルバムにも入っている作品は、そのアルバムに残す（主なアルバムだったときは、ほかのアルバムの1つ目へ）。どこにも無ければ「その他」へ
      const works = (await readAllRaw("works")).filter((work) => workInAlbum(work, albumId));
      const time = now();
      await write([{ store: "albums", delete: albumId }, ...works.map((work) => {
        const at = Math.max(time, work.updatedAt + 1);
        // 【v457 merge7】アルバムのまとまりの時刻も残す（古いバックアップを戻しても、消したアルバムへの入れ方が戻らないように）
        return { store: "works", put: stampWorkFieldTimes(work, { ...work, ...changeWorkAlbums(work, { remove: albumId }), updatedAt: at }, at) };
      })]);
      // 戻り値：「その他」へ移した数（ほかのどのアルバムにも入っていなかった作品）
      return works.filter((work) => [work.albumId, ...(work.alsoAlbumIds ?? [])].every((id) => id === albumId)).length;
    },
    async countWorksInAlbum(albumId) {
      return (await readAllRaw("works")).filter((work) => workInAlbum(work, albumId)).length;
    },
    // 【v440】保存している量（中身は読まない。Blob の大きさを足すだけ）。戻り値：{ photos, videos, works, photoBytes, videoBytes, thumbBytes }
    async usageSummary() {
      const [photos, videos, works] = await Promise.all([readAllRaw("photos"), readAllRaw("videos"), readAllRaw("works")]);
      const size = (blob) => (isBlob(blob) ? blob.size : 0);
      return {
        photos: works.filter((work) => work.kind !== "video").length,
        videos: works.filter((work) => work.kind === "video").length,
        works: works.length,
        photoBytes: photos.reduce((sum, photo) => sum + size(photo.blob) + size(photo.thumb), 0),
        videoBytes: videos.reduce((sum, video) => sum + size(video.blob) + size(video.poster), 0),
        thumbBytes: works.reduce((sum, work) => sum + size(work.thumb), 0),
      };
    },
    // 【v441】アルバムの表紙（作品の id を覚えるだけ。写真は写さない）。古い版のアプリはこの項目を読まない（表紙が新しい写真に戻るだけ）
    async setAlbumCover(albumId, workId) {
      if (typeof workId !== "string" || !/^[a-z0-9:-]{2,90}$/.test(workId)) throw new PhotoStudioStoreError("invalid", "作品の id が正しくない");
      const current = (await backend.get("albums", albumId)) ?? DEFAULT_ALBUMS.find((album) => album.albumId === albumId);
      if (!current) throw new PhotoStudioStoreError("not-found", "見つからない");
      await write([{ store: "albums", put: { ...current, albumId, coverWorkId: workId } }]);
    },
    async renameAlbum(albumId, name) {
      const clean = cleanText(name, ALBUM_NAME_MAX);
      if (!clean) throw new PhotoStudioStoreError("invalid", "名前が空");
      const current = (await backend.get("albums", albumId)) ?? DEFAULT_ALBUMS.find((album) => album.albumId === albumId);
      if (!current) throw new PhotoStudioStoreError("not-found", "見つからない");
      // 【v453 backup2・④】名前を直した時刻（バックアップを戻すとき、どちらの名前が新しいかを比べる。古い版のアプリは読まない項目）
      await write([{ store: "albums", put: { ...current, albumId, name: clean, nameUpdatedAt: now() } }]);
    },
  };
  return store;
}

let sharedStorePromise = null;
// アプリの中で1つだけ使う保存先。IndexedDB が使えなければ、アプリを開いている間だけ覚える（persistent: false）
export function getSharedPhotoStudioStore() {
  if (!sharedStorePromise) {
    sharedStorePromise = openIndexedDbStudioBackend()
      .then((backend) => createPhotoStudioStore(backend ?? createMemoryStudioBackend()))
      .catch(() => createPhotoStudioStore(createMemoryStudioBackend()));
  }
  return sharedStorePromise;
}
