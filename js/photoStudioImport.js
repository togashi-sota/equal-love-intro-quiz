// 推しフォトスタジオの「そのまま保存・まとめて追加」（2026-12-04 v437 新設）。使うときだけ読み込む。
// ・写真・動画を選ぶだけで、加工しないでアルバムに保存する（タイトル・公演名・タグなどは全部任意。全部空でも保存できる）
// ・まとめて追加：1枚ずつ順に処理する（同時に全部を読み込まない＝メモリーを使いすぎない）。進み具合を知らせる。
//   1枚が失敗しても、ほかは保存を続ける（失敗した写真と理由を最後に知らせる）
// ・撮影日：JPEG の撮影日時（EXIF）が読めれば入れる。読めなくても保存は止めない。写真ごとに読む（全部に同じ日を入れない）
// ・写真は撮影データ（位置情報など）を消して縮めたもの（js/seichiPhotoImage.js の processPhotoFile）を保存する。元の写真は変えない
// ・すでにアルバムに「そのまま」保存してある同じ写真（中身のハッシュが同じ）は、もう一度は足さない
import { processPhotoFile, photoErrorText } from "./seichiPhotoImage.js";
import { hashBlob, studioStoreErrorText, cleanTags } from "./photoStudioStore.js";
import { readPhotoTakenDate } from "./photoExif.js";

export const IMPORT_MAX_FILES = 60;
// 【v438 I-22】1件にかける時間の上限。これを過ぎたら、その1件は「時間がかかりすぎた」として次へ進む（「n件目を保存しています…」のまま止まらない）
export const IMPORT_FILE_TIMEOUT_MS = 90000;
const VIDEO_NAME = /\.(mp4|m4v|mov|webm|3gp|3g2|qt)$/i;

export function isVideoFile(file) {
  const type = String(file?.type || "").toLowerCase();
  return type.startsWith("video/") || (!type && VIDEO_NAME.test(String(file?.name || "")));
}

// fields：まとめて入れる情報（任意）：{ albumId, eventName, tags, favorite, title, memo, placeName, date }
// options：onProgress({ done, total, saved, failed, skipped, name })・shouldStop()（途中でやめる）。テスト用：processPhoto・readDate・hash・saveVideo
export async function importFilesToAlbum(files, store, fields = {}, options = {}) {
  const list = [...files].slice(0, IMPORT_MAX_FILES);
  const processPhoto = options.processPhoto ?? processPhotoFile;
  const readDate = options.readDate ?? readPhotoTakenDate;
  const hash = options.hash ?? hashBlob;
  const timeoutMs = options.fileTimeoutMs ?? IMPORT_FILE_TIMEOUT_MS;
  // unavailable：この画面では写真を入れられない（プライベートブラウズなど）と分かって止めた
  const result = { total: list.length, saved: [], failed: [], skipped: [], over: Math.max(0, files.length - list.length), stopped: false, unavailable: false };
  const base = {
    albumId: fields.albumId || "other",
    eventName: fields.eventName ?? "",
    title: fields.title ?? "",
    memo: fields.memo ?? "",
    placeName: fields.placeName ?? "",
    tags: cleanTags(fields.tags),
    favorite: fields.favorite === true,
  };
  // 【v438】「すでにそのまま保存してある写真」の一覧は最初に1回だけ作る（1枚ごとに全作品を読まない）
  const plainPhotoIds = await plainPhotoIdsOf(store);
  // 1件分の処理（保存できた → "saved"、すでにある → "skipped"）
  const importOne = async (file, index, name) => {
    if (isVideoFile(file)) {
      const saveVideo = options.saveVideo ?? saveVideoAsIs;
      const work = await saveVideo(file, store, base);
      if (!(await isStored(store, work.workId))) throw Object.assign(new Error("verify"), { name: "PhotoStudioStoreError", code: "verify" });
      result.saved.push(work.workId);
      return;
    }
    // 撮影日は元のファイルから（撮影データを消す前に）読む。読めなければ空
    const [taken, contentHash] = await Promise.all([readDate(file).catch(() => null), hash(file).catch(() => "")]);
    if (contentHash && (await alreadySavedAsIs(store, contentHash, plainPhotoIds))) {
      result.skipped.push({ index, name, reason: "すでにアルバムにあります" });
      return;
    }
    const images = await processPhoto(file);
    const { work } = await store.addPlainPhoto(
      { ...base, date: fields.date || taken?.date || "", takenAt: taken?.takenAt ?? "" },
      { ...images, hash: contentHash || undefined, source: "device" },
    );
    // 【v438】読み直して確かめてから「保存した」に数える（確かめられなければ失敗として知らせ、もう一度試せる）
    if (!(await isStored(store, work.workId))) throw Object.assign(new Error("verify"), { name: "PhotoStudioStoreError", code: "verify" });
    work.photoIds?.forEach((id) => plainPhotoIds.add(id));
    result.saved.push(work.workId);
  };
  for (let index = 0; index < list.length; index += 1) {
    if (options.shouldStop?.()) {
      result.stopped = true;
      break;
    }
    const file = list[index];
    const name = String(file?.name || `${index + 1}枚目`);
    options.onProgress?.({ done: index, total: list.length, saved: result.saved.length, failed: result.failed.length, skipped: result.skipped.length, name });
    let timer = null;
    try {
      // 【v438 I-22】時間切れでも次へ進む（読み込みが返ってこない写真があっても、最後の結果まで必ず進む）
      await Promise.race([
        importOne(file, index, name),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(Object.assign(new Error("timeout"), { code: "timeout" })), timeoutMs);
        }),
      ]);
    } catch (error) {
      result.failed.push({ index, name, reason: failureText(error), file });
      // 容量が足りないときは、続けても入らないので止める（保存できた分は残る）
      if (error?.code === "quota") {
        result.stopped = true;
        break;
      }
      // 【v438 I-22】この画面では写真を入れられない（プライベートブラウズなど）：残りも同じなので止める（何件も同じ失敗を並べない）
      if (error?.code === "unavailable") {
        result.unavailable = true;
        break;
      }
    } finally {
      clearTimeout(timer);
    }
  }
  options.onProgress?.({ done: result.stopped || result.unavailable ? result.saved.length + result.failed.length + result.skipped.length : list.length, total: list.length, saved: result.saved.length, failed: result.failed.length, skipped: result.skipped.length, name: "" });
  return result;
}

// 作品が本当に入ったか（store.getWork が無い古い形の保存先では確かめない）
async function isStored(store, workId) {
  if (typeof store.getWork !== "function") return true;
  try {
    return Boolean(await store.getWork(workId));
  } catch {
    return false;
  }
}

async function plainPhotoIdsOf(store) {
  try {
    return new Set((await store.listWorks()).filter((work) => work.kind === "plain").flatMap((work) => work.photoIds ?? []));
  } catch {
    return new Set();
  }
}

async function alreadySavedAsIs(store, contentHash, plainPhotoIds) {
  const photo = await store.findPhotoByHash?.(contentHash);
  return Boolean(photo && plainPhotoIds.has(photo.photoId));
}

function failureText(error) {
  if (error?.code === "timeout") return "時間がかかりすぎたため、この1件は飛ばしました（もう一度で入ることがあります）";
  if (error?.name === "PhotoStudioStoreError") return studioStoreErrorText(error);
  if (error?.name === "StudioVideoError") return "この端末では開けない動画です";
  return photoErrorText(error);
}

// 動画をそのまま保存する（変換しない）。1コマ目を一覧の縮小画像にする。大きすぎる・空きが足りなそうなときは保存しない
export async function saveVideoAsIs(file, store, base) {
  const video = await import("./photoStudioVideo.js");
  const estimate = await video.estimateVideoSave(file.size);
  if (estimate.verdict === "too-large" || estimate.verdict === "tight") throw Object.assign(new Error("video too large"), { name: "PhotoStudioStoreError", code: "quota" });
  const loaded = await video.loadVideoBlob(file);
  try {
    const poster = (await video.capturePoster(loaded.video)) ?? video.placeholderPoster(loaded.width, loaded.height);
    const thumb = await posterThumb(poster.source, loaded.width, loaded.height);
    const { work } = await store.addVideoWork(
      { ...base, kind: "video", plain: true, date: "", duration: loaded.duration },
      { blob: file, type: file.type, width: loaded.width, height: loaded.height, duration: loaded.duration, poster: poster.blob ?? null },
      thumb,
    );
    poster.release?.();
    return work;
  } finally {
    loaded.release();
  }
}

async function posterThumb(source, width, height) {
  const scale = Math.min(1, 480 / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  canvas.getContext("2d").drawImage(source, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
  const result = { thumb: blob, thumbWidth: canvas.width, thumbHeight: canvas.height };
  canvas.width = 0;
  canvas.height = 0;
  return result;
}

// 結果の文（画面に出す）
export function importResultText(result) {
  // 【v438】実際に保存できた数だけを言う（0件のときに「保存しました」と言わない）
  const parts = [result.saved.length > 0 ? `${result.saved.length}件を思い出アルバムに保存しました（このアプリの中）` : "保存できた写真・動画はありません"];
  if (result.skipped.length > 0) parts.push(`${result.skipped.length}件はすでにアルバムにあるので足していません`);
  if (result.failed.length > 0) parts.push(`${result.failed.length}件は保存できませんでした`);
  if (result.over > 0) parts.push(`一度に選べるのは ${IMPORT_MAX_FILES}件までです（残りの ${result.over}件はもう一度選んでください）`);
  if (result.stopped) parts.push("途中で止めました（保存できた分は残っています）");
  // 【v438 I-22】この画面では保存できない：理由と、写真は元の場所に残っていることを言う（「もう一度」を勧めない）
  if (result.unavailable) {
    const rest = result.total - result.saved.length - result.skipped.length;
    return `${result.saved.length > 0 ? `${result.saved.length}件を思い出アルバムに保存しました（このアプリの中）。` : ""}この画面（プライベートブラウズなど）では、アプリの中に写真を保存できません（${rest}件は保存していません）。選んだ写真は、スマホの写真アプリにそのまま残っています。プライベートブラウズではない画面やホーム画面のアプリで開くと、保存できることがあります。`;
  }
  return `${parts.join("。")}。`;
}
