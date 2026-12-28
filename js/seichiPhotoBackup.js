// 聖地巡礼モードの「巡礼アルバムのバックアップ・復元」を担当するファイル（2026-12-03新設・第2段階）。
// 使うときだけ読み込む（js/seichiPhotoEntry.js の import()）。アプリのバックアップ（Firebase）とは混ぜない・どこへも送らない。
//
// ファイルの形（ふつうの JSON。1つのファイル）：
//   {"format":"equal-love-seichi-backup","version":1,"exportedAt":"…","records":{ 行きたい・訪問の記録・ルート },"photoCount":N,"photos":[
//   {"photoId":…,"spotId":…,"visitId":…,"date":…,"memo":…,"createdAt":…,"width":…,"height":…,"type":"image/jpeg","data":"（JPEG を base64 にした文字）"},
//   …（1枚ずつ1行）
//   ]}
// 全体として正しい JSON だが、写真を1枚ずつ1行に置いている。読むときは少しずつ（1行ずつ）読み、
// 写真の文字を一度に全部メモリーに持たない（iPhone で大きなファイルを開いてもアプリが落ちにくいように）。
// 1行ずつ読めない形（ほかの道具で整形した など）のときだけ、全体を JSON として読む（大きすぎるときは読まない）。
//
// 復元は「足すだけ」：訪問の記録は store.mergeFrom（同じ visitId は今の端末の方を残す）、写真は同じ photoId があれば足さない。
// 途中で失敗しても、今ある記録・写真は消さない（書き換えない）。
//
// 【2026-12-05 v438 自分だけの記録】先頭に "personal"（写真だけの記録・自分だけの聖地。js/seichiPersonalStore.js の形）を足し、
//   写真の行に memoryId・dateFrom（自分だけの記録の写真だけ）を足した。項目を足しただけなので version は 1 のまま：
//   ・古い版のアプリ（v437）でも、このファイルの公開の聖地の記録と写真は今までどおり戻せる（personal は読まずに飛ばす。
//     spotId の無い写真は「形が正しくない写真」として数えて足さない）
//   ・この版で、古いファイル（personal が無い）も今までどおり読める
import { sanitizeSeichiState } from "./seichiStore.js";
import { sanitizePhotoMeta } from "./seichiPhotoStore.js";
import { sanitizePersonalState } from "./seichiPersonalStore.js";
import { sanitizeCandidate, CANDIDATES_MAX } from "./seichiCandidate.js";
import { plannerRunForBackup, sanitizePlannerRun, restorePlannerRunFromBackup } from "./seichiPlannerRun.js";

// 【v471 resume】巡礼中の進み具合（巡礼プランナーのどこまで行ったか。js/seichiPlannerRun.js）もバックアップに入れる。
//   先頭（header）に "plannerRun" を足すだけなので version は 1 のまま：
//   ・古い版のアプリ（v470 まで）はこの項目を読まない（今までどおり、記録・ルート・写真を戻せる。checkHeader は version だけを見る）
//   ・古いファイル（plannerRun が無い）も今までどおり読める（進み具合は戻さないだけ）
//   ・入るのは プランの id・場所の id・行った／飛ばした・始めた時刻・予定の長さ だけ（緯度経度・現在地・自宅・移動の履歴は入れない）
//   ・戻すときは足すだけ：この端末に進み具合があれば今の方を残す。そのプランがこの端末に無ければ戻さない

// 【v452 backup】「新しい聖地の候補」（自分で作った候補。js/seichiCandidate.js・この端末の localStorage）もバックアップに入れる。
//   前はどのバックアップにも入らず、機種変更で消えた。先頭（header）に "candidates" を足すだけなので version は 1 のまま：
//   古い版のアプリはこの項目を読まない（今までどおり戻せる）。古いファイル（candidates が無い）も今までどおり読める。
//   戻すときは足すだけ（同じ候補 id はこの端末の方を残す。全部で 100件まで）。
function cleanCandidates(value) {
  return (Array.isArray(value) ? value : []).map(sanitizeCandidate).filter(Boolean).slice(0, CANDIDATES_MAX);
}

export const BACKUP_FORMAT = "equal-love-seichi-backup";
export const BACKUP_VERSION = 1;
export const BACKUP_MAX_PHOTO_BYTES = 20 * 1024 * 1024; // 1枚の写真の上限（base64 を戻した大きさ）
export const BACKUP_MAX_WHOLE_JSON_BYTES = 80 * 1024 * 1024; // 1行ずつ読めないファイルを丸ごと読む上限
const READ_CHUNK_BYTES = 4 * 1024 * 1024;
// 1行の長さの上限（文字数）。写真1枚の行（上限 20MB の base64 ≒ 27M 文字）より少し長く。改行の無い大きなファイルで止まるため
const MAX_LINE_CHARS = 32 * 1024 * 1024;
class LineTooLongError extends Error {}
const BASE64_PATTERN = /^[A-Za-z0-9+/]*={0,2}$/;

export class SeichiBackupError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "SeichiBackupError";
    this.code = code; // not-backup ／ version ／ broken ／ too-large
  }
}

export function backupErrorText(error) {
  const code = error?.code;
  if (code === "version") return "このバックアップは、新しい版のアプリで作られたため読めません。アプリを新しくしてから、もう一度お試しください。今の記録は変わっていません。";
  if (code === "too-large") return "このファイルは大きすぎるため、読み込めませんでした。今の記録は変わっていません。";
  if (code === "not-backup") return "このファイルは、聖地巡礼のバックアップではありません。今の記録は変わっていません。";
  return "このファイルは壊れているため、読み込めませんでした。今の記録は変わっていません。";
}

// ファイルの名前（日付だけ。名前・場所は入れない）
export function backupFileName(now = new Date()) {
  const japan = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return `equal-love-seichi-backup-${japan.toISOString().slice(0, 10).replace(/-/g, "")}.json`;
}

// Blob → base64（"data:…;base64," の後ろだけ）
export function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function photoLine(meta, base64) {
  return JSON.stringify({
    photoId: meta.photoId,
    spotId: meta.spotId,
    // 【v438】自分だけの記録の写真だけ（古い形の写真の行は今までと同じ）
    ...(meta.memoryId ? { memoryId: meta.memoryId, dateFrom: meta.dateFrom } : {}),
    visitId: meta.visitId,
    date: meta.date,
    memo: meta.memo,
    createdAt: meta.createdAt,
    width: meta.width,
    height: meta.height,
    type: "image/jpeg",
    data: base64,
  });
}

// バックアップのファイル（Blob）を作る。records：store.snapshot()、photos：写真の記録（blob 付き）の配列。
// 【v438】personal：自分だけの記録（js/seichiPersonalStore.js の snapshot()）。省略したら入れない（古い呼び方と同じファイル）
// 写真の文字は1枚ずつ作り、すぐ Blob にまとめる（全部の写真の文字を同時にメモリーに持たない）。onProgress(済んだ枚数, 全部)
export async function buildBackupBlob({ records, photos = [], personal = null, candidates = [], plannerRun = null, now = new Date(), onProgress = () => {} }) {
  const cleanRecords = sanitizeSeichiState(records);
  // 【v471 resume】進み具合は、そのプランがバックアップの記録の中にあるときだけ入れる（戻す先の無い進み具合を入れない）
  const cleanRun = plannerRunForBackup(plannerRun);
  const runOfSavedRoute = cleanRun && cleanRecords.routes.some((route) => route.routeId === cleanRun.routeId) ? cleanRun : null;
  const cleanPersonal = personal ? sanitizePersonalState(personal) : null;
  const cleanCandidateList = cleanCandidates(candidates);
  const header = JSON.stringify({
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    note: "＝LOVE 聖地巡礼モードのバックアップ（この端末の記録と写真）。写真・メモ・訪問日が入っています。ほかの人に送らないでください。",
    records: cleanRecords,
    ...(cleanPersonal ? { personal: cleanPersonal } : {}),
    ...(cleanCandidateList.length > 0 ? { candidates: cleanCandidateList } : {}),
    ...(runOfSavedRoute ? { plannerRun: runOfSavedRoute } : {}),
    photoCount: photos.length,
  });
  // 先頭は header の最後の } の前に "photos":[ を続ける
  let blob = new Blob([`${header.slice(0, -1)},"photos":[\n`], { type: "application/json" });
  let written = 0;
  for (const photo of photos) {
    const meta = sanitizePhotoMeta(photo);
    if (!meta || !(photo.blob instanceof Blob)) continue;
    const base64 = await blobToBase64(photo.blob);
    blob = new Blob([blob, `${written > 0 ? ",\n" : ""}${photoLine(meta, base64)}`], { type: "application/json" });
    written += 1;
    onProgress(written, photos.length);
  }
  blob = new Blob([blob, "\n]}\n"], { type: "application/json" });
  return { blob, photoCount: written, records: cleanRecords, personal: cleanPersonal, candidates: cleanCandidateList, plannerRun: runOfSavedRoute };
}

// ---- 読む ----

// 写真の行を確かめる（data は base64 のまま。足すときに Blob に戻す）
function parsePhotoItem(item) {
  const meta = sanitizePhotoMeta(item);
  if (!meta || typeof item.data !== "string" || item.data.length === 0 || item.data.length % 4 !== 0 || !BASE64_PATTERN.test(item.data)) return null;
  if ((item.data.length / 4) * 3 > BACKUP_MAX_PHOTO_BYTES) return null;
  return { meta, data: item.data };
}

function checkHeader(header) {
  if (!header || typeof header !== "object" || header.format !== BACKUP_FORMAT) throw new SeichiBackupError("not-backup", "形が違う");
  if (!Number.isInteger(header.version) || header.version > BACKUP_VERSION) throw new SeichiBackupError("version", "新しい版");
}

// ファイルを少しずつ読み、1行ずつ渡す（UTF-8 の文字の途中で切れても TextDecoder の stream でつなぐ）
// 【2026-12-03】推しフォトスタジオのバックアップ（js/photoStudioBackup.js）でも使う（読み方は同じ。聖地巡礼のファイルの形は変えていない）
export async function forEachLine(file, onLine, chunkBytes = READ_CHUNK_BYTES) {
  const decoder = new TextDecoder("utf-8");
  let rest = "";
  for (let start = 0; start < file.size; start += chunkBytes) {
    const buffer = await file.slice(start, Math.min(file.size, start + chunkBytes)).arrayBuffer();
    rest += decoder.decode(buffer, { stream: start + chunkBytes < file.size });
    if (rest.length > MAX_LINE_CHARS && rest.indexOf("\n") < 0) throw new LineTooLongError("1行が長すぎる");
    let newline = rest.indexOf("\n");
    while (newline >= 0) {
      const line = rest.slice(0, newline);
      rest = rest.slice(newline + 1);
      if ((await onLine(line)) === false) return;
      newline = rest.indexOf("\n");
    }
  }
  rest += decoder.decode();
  if (rest.length > 0) await onLine(rest);
}

// 1行ずつの形で読む。onPhoto(写真) を1枚ずつ呼ぶ（null を返すと読むのをやめる）。戻り値：{ header, records, photoCount, invalidPhotos }
// 1行ずつの形でなければ null（呼ぶ側が丸ごと読む）
async function readLineFormat(file, onPhoto, chunkBytes) {
  let header = null;
  let records = null;
  let personal = null;
  let state = "header"; // header → photos → end
  let photoCount = 0;
  let invalidPhotos = 0;
  let lineFormat = true; // 先頭の行が「1行ずつの形」か（違えば、丸ごと読む方へ）
  let stopped = false; // 呼ぶ側が止めた（容量が足りない など）
  try {
    await forEachLine(
      file,
      async (rawLine) => {
        const line = rawLine.trim();
        if (state === "header") {
          if (!line.endsWith('"photos":[')) {
            lineFormat = false;
            return false;
          }
          try {
            header = JSON.parse(`${line.slice(0, -'"photos":['.length).replace(/,$/, "")}}`);
          } catch {
            lineFormat = false;
            return false;
          }
          checkHeader(header);
          records = sanitizeSeichiState(header.records);
          personal = sanitizePersonalState(header.personal ?? null);
          state = "photos";
          return true;
        }
        if (state === "photos") {
          if (line === "") return true;
          if (line === "]}") {
            state = "end";
            return true;
          }
          let item;
          try {
            item = JSON.parse(line.replace(/,$/, ""));
          } catch {
            // 先頭は正しいのに写真の行が読めない：途中で切れた・壊れたファイル
            throw new SeichiBackupError("broken", "写真の行が読めない");
          }
          const photo = parsePhotoItem(item);
          if (!photo) {
            invalidPhotos += 1;
            return true;
          }
          photoCount += 1;
          if ((await onPhoto(photo)) === null) {
            stopped = true;
            return false;
          }
          return true;
        }
        // 終わりの "]}" の後ろは空の行だけ
        if (line !== "") throw new SeichiBackupError("broken", "終わりの後ろに文字がある");
        return true;
      },
      chunkBytes,
    );
  } catch (error) {
    // 改行の無い大きなファイル：先頭（header）を読んでいる途中なら、1行ずつの形ではない（丸ごと読む方へ）
    if (error instanceof LineTooLongError) {
      if (state === "header") return null;
      throw new SeichiBackupError("too-large", "1行が長すぎる");
    }
    throw error;
  }
  if (!lineFormat || state === "header") return null;
  if (!stopped && state !== "end") throw new SeichiBackupError("broken", "途中で終わっている");
  return { header, records, personal, photoCount, invalidPhotos };
}

// 丸ごと JSON として読む（1行ずつの形でないファイル）
async function readWholeJson(file, onPhoto) {
  if (file.size > BACKUP_MAX_WHOLE_JSON_BYTES) throw new SeichiBackupError("too-large", "大きすぎる");
  let data;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new SeichiBackupError("not-backup", "JSON ではない");
  }
  checkHeader(data);
  const records = sanitizeSeichiState(data.records);
  const personal = sanitizePersonalState(data.personal ?? null);
  let photoCount = 0;
  let invalidPhotos = 0;
  for (const item of Array.isArray(data.photos) ? data.photos : []) {
    const photo = parsePhotoItem(item);
    if (!photo) {
      invalidPhotos += 1;
      continue;
    }
    photoCount += 1;
    if ((await onPhoto(photo)) === null) break;
  }
  return { header: data, records, personal, photoCount, invalidPhotos };
}

// バックアップのファイルを読む。onPhoto({ meta, data }) を写真ごとに呼ぶ（null を返すと止める）。
// 戻り値：{ exportedAt, records, personal（【v438】無いファイルは空）, photoCount, invalidPhotos }。壊れていれば SeichiBackupError
export async function readBackupFile(file, { onPhoto = () => true, chunkBytes = READ_CHUNK_BYTES } = {}) {
  if (!file || typeof file.size !== "number" || file.size === 0) throw new SeichiBackupError("not-backup", "空");
  let result;
  try {
    result = await readLineFormat(file, onPhoto, chunkBytes);
    if (!result) result = await readWholeJson(file, onPhoto);
  } catch (error) {
    if (error instanceof SeichiBackupError) throw error;
    throw new SeichiBackupError("broken", String(error?.message ?? error));
  }
  return { exportedAt: typeof result.header?.exportedAt === "string" ? result.header.exportedAt : null, records: result.records, personal: result.personal ?? sanitizePersonalState(null), candidates: cleanCandidates(result.header?.candidates), plannerRun: sanitizePlannerRun(result.header?.plannerRun ?? null), photoCount: result.photoCount, invalidPhotos: result.invalidPhotos };
}

// 復元の前の確認：ファイルの中身と、この端末の記録・写真との重なりを数える（まだ何も書かない）
export async function previewBackupFile(file, { seichiStore, personalStore = null, existingPhotoIds = new Set(), existingCandidateIds = new Set(), chunkBytes } = {}) {
  let duplicatePhotos = 0;
  const spotIds = new Set();
  const read = await readBackupFile(file, {
    chunkBytes,
    onPhoto: (photo) => {
      if (existingPhotoIds.has(photo.meta.photoId)) duplicatePhotos += 1;
      spotIds.add(photo.meta.spotId);
      return true;
    },
  });
  const current = seichiStore?.snapshot?.() ?? { visits: [], routes: [], wish: {} };
  const currentVisitIds = new Set(current.visits.map((visit) => visit.visitId));
  const currentRouteIds = new Set(current.routes.map((route) => route.routeId));
  const currentMemoryIds = new Set((personalStore?.snapshot?.().memories ?? []).map((memory) => memory.memoryId));
  return {
    exportedAt: read.exportedAt,
    visits: read.records.visits.length,
    duplicateVisits: read.records.visits.filter((visit) => currentVisitIds.has(visit.visitId)).length,
    wish: Object.keys(read.records.wish).length,
    routes: read.records.routes.length,
    duplicateRoutes: read.records.routes.filter((route) => currentRouteIds.has(route.routeId)).length,
    // 【v438】自分だけの記録（写真だけの記録・自分だけの聖地）
    memories: read.personal.memories.length,
    duplicateMemories: read.personal.memories.filter((memory) => currentMemoryIds.has(memory.memoryId)).length,
    // 【v452 backup】新しい聖地の候補（この端末に同じ候補 id があれば足さない）
    candidates: read.candidates.length,
    duplicateCandidates: read.candidates.filter((candidate) => existingCandidateIds.has(candidate.candidateId)).length,
    // 【v471 resume】巡礼中の進み具合（あれば true。数は出さない＝1つだけ）
    plannerRun: Boolean(read.plannerRun),
    photos: read.photoCount,
    duplicatePhotos,
    invalidPhotos: read.invalidPhotos,
    photoSpotIds: [...spotIds],
  };
}

// 復元する（足すだけ）。seichiStore：js/seichiStore.js の記録、photoStore：js/seichiPhotoStore.js、
// makeImages(blob)：写真を描き直して保存用・一覧用を作る（js/seichiPhotoImage.js の processPhotoFile）。
// 【v438】personalStore（js/seichiPersonalStore.js）を渡すと、自分だけの記録も足す（上書きしない）。戻り値の personal：{ added, skipped, saved }
// 戻り値：{ records: { added, skipped, saved }, personal, photos: { added, skipped, failed, stopped（容量など）}, error }
// 【v452 backup】candidateStore：{ load(), save(list) }（js/seichiCandidate.js の loadCandidates・saveCandidates）。渡すと候補も足す。戻り値の candidates：{ added, skipped, saved }
// 【v471 resume】plannerRunStorage：進み具合を置く localStorage（渡すと進み具合も戻す。ルートを戻したあとに確かめる）。戻り値の plannerRun：{ restored, skipped }
export async function restoreBackupFile(file, { seichiStore, personalStore = null, candidateStore = null, plannerRunStorage = null, photoStore, makeImages, chunkBytes, onProgress = () => {} }) {
  const photos = { added: 0, skipped: 0, failed: 0, stopped: null };
  let records = null;
  // 1. 先に全部を読んで形を確かめる（壊れたファイルなら、何も書かない）
  const preview = await readBackupFile(file, { chunkBytes, onPhoto: () => true });
  // 2. 訪問の記録・行きたい・ルート（上書きしない）
  records = seichiStore.mergeFrom(preview.records);
  // 【v438】自分だけの記録（写真より先に。写真がつながる先の記録を先に作る）
  const personal = personalStore ? personalStore.mergeFrom(preview.personal) : { added: 0, skipped: 0, saved: true };
  const candidates = candidateStore ? mergeCandidates(preview.candidates, candidateStore) : { added: 0, skipped: 0, saved: true };
  const plannerRun = plannerRunStorage ? restorePlannerRunFromBackup(preview.plannerRun, { storage: plannerRunStorage, getRoute: (routeId) => seichiStore.getRoute?.(routeId) ?? null }) : { restored: false, skipped: "none" };
  // 3. 写真を1枚ずつ
  let done = 0;
  await readBackupFile(file, {
    chunkBytes,
    onPhoto: async ({ meta, data }) => {
      done += 1;
      onProgress(done, preview.photoCount);
      try {
        const existing = await photoStore.get(meta.photoId);
        if (existing) {
          photos.skipped += 1;
          return true;
        }
        const images = await makeImages(base64ToJpegBlob(data));
        const result = await photoStore.addRestored(meta, images);
        if (result === "added") photos.added += 1;
        else photos.skipped += 1;
        return true;
      } catch (error) {
        if (error?.code === "quota" || error?.code === "limit") {
          photos.stopped = error.code;
          return null; // 容量が足りない：ここで止める（足した分は残る・今ある写真は消えない）
        }
        photos.failed += 1; // その1枚だけ飛ばす（読めない画像など）
        return true;
      }
    },
  });
  return { records, personal, candidates, plannerRun, photos, invalidPhotos: preview.invalidPhotos };
}

// 【v452 backup】候補を足す（この端末にある候補はそのまま・同じ id は足さない・100件まで）。保存できなければ今の候補のまま
export function mergeCandidates(incoming, candidateStore) {
  const current = candidateStore.load();
  const ids = new Set(current.map((candidate) => candidate.candidateId));
  const adding = [];
  let skipped = 0;
  for (const candidate of cleanCandidates(incoming)) {
    if (ids.has(candidate.candidateId) || current.length + adding.length >= CANDIDATES_MAX) {
      skipped += 1;
      continue;
    }
    ids.add(candidate.candidateId);
    adding.push(candidate);
  }
  if (adding.length === 0) return { added: 0, skipped, saved: true };
  const saved = candidateStore.save([...current, ...adding]) !== false;
  return { added: saved ? adding.length : 0, skipped, saved };
}

function base64ToJpegBlob(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: "image/jpeg" });
}
