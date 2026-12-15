// 推しフォトスタジオの「そのまま保存・まとめて追加」（2026-12-04 v437 新設 → 2026-12-06 v440 で大量の追加に対応）。使うときだけ読み込む。
// ・写真・動画を選ぶだけで、加工しないでアルバムに保存する（タイトル・公演名・タグなどは全部任意。全部空でも保存できる）
// ・まとめて追加：1枚ずつ順に処理する（同時に全部を読み込まない＝メモリーを使いすぎない）。進み具合を知らせる。
//   1枚が失敗しても、ほかは保存を続ける（失敗した写真と理由を最後に知らせる）
// ・撮影日：JPEG の撮影日時（EXIF）が読めれば入れる。読めなくても保存は止めない。写真ごとに読む（全部に同じ日を入れない）
//   【v451 photo】動画も、入れ物（MP4・MOV）の作った時刻が読めれば撮影日時に入れる（js/photoExif.js readVideoTakenDate）。読めなければ空
// ・写真は撮影データ（位置情報など）を消して縮めたもの（js/seichiPhotoImage.js の processPhotoFile）を保存する。元の写真は変えない
// ・すでにアルバムに「そのまま」保存してある同じ写真（中身のハッシュが同じ）は、もう一度は足さない
// 【v440】
// ・選んだファイルは「場所の目印」（File）だけで、中身は1件ずつ読む。IMPORT_CHUNK 件ごとに一息つく（画面の更新・メモリーの片づけ）。進み具合は1件ごとに記録。
//   次の1件の「ハッシュ・撮影日」だけを先に読んでおく（写真の描き直しは1件ずつのまま＝同時に大きな画像を2枚持たない）
// ・同じ動画も二重に足さない（大きさ＋先頭と最後の 1MB のハッシュ＝videoFingerprint。動画を丸ごと読まない）
// ・大きすぎる・空きが足りなそうな動画は、その1本だけを飛ばして続ける（本当に容量が足りなくなったときだけ止める）
// ・途中でアプリが閉じられたとき：保存できた分は1件ずつ書き終わっているので残る。何件目まで進んだかを覚えておき、次に開いたときに知らせる
//   （同じ写真をもう一度選ぶと、まだ入っていない分だけ入る＝重複しない）
// ・保存の画質：ふつう（長い辺 2048px）／画質優先（4096px）／容量節約（1440px）。毎回は選ばせない（［くわしく］で変えたときだけ覚える）
import { processPhotoFile, photoErrorText } from "./seichiPhotoImage.js";
import { hashBlob, studioStoreErrorText, cleanTags, PHOTO_QUALITY_IDS, contentHashOfBlob, videoContentHash } from "./photoStudioStore.js";
import { readPhotoTakenDate, readVideoTakenDate } from "./photoExif.js";

// 【v440】一度に選べる数。Edge・WebKit（Windows 版）で 30・60・100・150・200枚を測って決めた（C:\EqualLove-ai-lab\v440\album\NOTES.md）。
// 1件ずつ処理するのでメモリーは枚数で増えない。iPhone では写真を選んだあと、写真アプリ側の変換（HEIC → JPEG）にも時間がかかる
export const IMPORT_MAX_FILES = 200;
export const IMPORT_CHUNK = 10;
// 【v443 photo-tech】次の写真の描き直しを重ねて始めるのは、今の写真・次の写真がどちらもこの大きさ以下のときだけ
// （iPhone の 1,200万画素の JPEG はたいてい 2〜6MB。これより大きい写真は1枚ずつ＝読み込んだ大きな画像を同時に2枚持たない）
export const PREFETCH_MAX_BYTES = 8 * 1024 * 1024;
// 【v438 I-22】1件にかける時間の上限。これを過ぎたら、その1件は「時間がかかりすぎた」として次へ進む（「n件目を保存しています…」のまま止まらない）
export const IMPORT_FILE_TIMEOUT_MS = 90000;
export const IMPORT_SESSION_KEY = "equalLovePhotoStudio.importSession.v1";
export const IMPORT_QUALITY_KEY = "equalLovePhotoStudio.importQuality.v1";
// 一覧の縮小画像（3列の正方形でも、iPhone の画面でぼやけない大きさ）
export const IMPORT_THUMB_EDGE = 480;
// 画質（長い辺・JPEG の品質）。estimate：保存後の1枚のおおよその大きさ（4032×3024 の写真で測った値。空きの見積もりに使う）
// 【v441】どの画質でも JPEG に描き直して保存する（撮影データを消すため）。元の写真と完全に同じ品質になるとは限らない（画面にもそう書く：QUALITY_NOTE）
export const QUALITY_NOTE = "どの画質でも、このアプリは写真を JPEG に描き直して保存します（位置情報などを消すため）。そのため、元の写真と完全に同じ品質で保存されるとは限りません（「画質優先」でも、色や細かさが少し変わることがあります）。元の写真は、スマホの写真アプリにそのまま残ります。";
export const PHOTO_QUALITY = Object.freeze({
  normal: { id: "normal", label: "ふつう（おすすめ）", maxEdge: 2048, quality: 0.88, estimate: 0.75 * 1048576, note: "長い辺 2048px（スマホの画面で見るのに十分）" },
  high: { id: "high", label: "画質優先", maxEdge: 4096, quality: 0.92, estimate: 5 * 1048576, note: "長い辺 4096px まで（拡大しても細かく見える・容量はふつうの5〜7倍）" },
  saver: { id: "saver", label: "容量節約", maxEdge: 1440, quality: 0.85, estimate: 0.3 * 1048576, note: "長い辺 1440px（容量はふつうの約3分の1）" },
});
const VIDEO_NAME = /\.(mp4|m4v|mov|webm|3gp|3g2|qt)$/i;

export function isVideoFile(file) {
  const type = String(file?.type || "").toLowerCase();
  return type.startsWith("video/") || (!type && VIDEO_NAME.test(String(file?.name || "")));
}

function storage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadImportQuality(store = storage()) {
  try {
    const value = store?.getItem(IMPORT_QUALITY_KEY);
    return PHOTO_QUALITY_IDS.includes(value) ? value : "normal";
  } catch {
    return "normal";
  }
}
export function saveImportQuality(value, store = storage()) {
  try {
    if (value === "normal") store?.removeItem(IMPORT_QUALITY_KEY);
    else if (PHOTO_QUALITY_IDS.includes(value)) store?.setItem(IMPORT_QUALITY_KEY, value);
  } catch {
    // 覚えられなくても保存はできる
  }
}

// ---- 途中で閉じられたときの記録（件数だけ。写真・ファイル名は入れない） ----
function writeSession(value, store = storage()) {
  try {
    if (value) store?.setItem(IMPORT_SESSION_KEY, JSON.stringify(value));
    else store?.removeItem(IMPORT_SESSION_KEY);
  } catch {
    // 覚えられなくても保存は続ける
  }
}
// 終わらなかった前回のまとめて追加（無ければ null）。7日より古いものは見せない
export function readUnfinishedImport(store = storage(), now = Date.now()) {
  try {
    const raw = JSON.parse(store?.getItem(IMPORT_SESSION_KEY) ?? "null");
    if (!raw || !Number.isFinite(raw.total) || !Number.isFinite(raw.done) || now - (raw.startedAt || 0) > 7 * 86400000) return null;
    return { total: raw.total, done: raw.done, saved: raw.saved || 0, startedAt: raw.startedAt, ...(Number.isFinite(raw.updatedAt) ? { updatedAt: raw.updatedAt } : {}) };
  } catch {
    return null;
  }
}
export function clearUnfinishedImport(store = storage()) {
  writeSession(null, store);
}

// 【v452 photo2】途中で閉じたときの「保存した数」を、保存先（IndexedDB）の作品で確かめ直す。
// 前：記録（localStorage）は「保存 → 読み直して確かめる → 記録を書く」の順で、その間に閉じられると、
//   保存は終わっているのに記録は1件少ないままだった（v451 photo：WebKit で「19件を保存」・実際は 20件）。
// 確かめ方：今回のまとめて追加が始まった時刻より後に作られた「そのまま保存」の作品（写真・動画）を数える。
//   記録より少なく言うことはない（記録は保存を確かめてから書くので、記録の数は必ず保存されている）。
//   多いときだけ保存先の数にする（最後に書いた記録から10分より後に作られた作品は、別の操作なので数えない）。
// 戻り値：readUnfinishedImport と同じ形（done も同じだけ進める）か null。保存先が読めなければ記録のまま
export const UNFINISHED_LATE_SAVE_MS = 10 * 60 * 1000;
export async function readUnfinishedImportChecked(studioStore, { store = storage(), now = Date.now() } = {}) {
  const info = readUnfinishedImport(store, now);
  if (!info) return null;
  try {
    const works = (await studioStore?.listWorks?.()) ?? null;
    if (!Array.isArray(works)) return info;
    const until = (info.updatedAt || info.startedAt || 0) + UNFINISHED_LATE_SAVE_MS;
    const found = works.filter((work) => work?.plain === true && !work.virtual && work.createdAt >= info.startedAt && work.createdAt <= until).length;
    const saved = Math.min(info.total, Math.max(info.saved, found));
    return { ...info, saved, done: Math.min(info.total, info.done + (saved - info.saved)), checked: true };
  } catch {
    return info;
  }
}

// ---- 追加する前の見積もり（空き容量） ----
// 戻り値：{ photos, videos, bytes（保存後のおおよその大きさ）, free（空きの目安。分からなければ null）, verdict: "ok" ／ "tight"（足りなそう）／ "unknown" }
export async function estimateImport(files, { quality = "normal", nav = globalThis.navigator } = {}) {
  const list = [...files];
  const videos = list.filter(isVideoFile);
  const photos = list.length - videos.length;
  const preset = PHOTO_QUALITY[quality] ?? PHOTO_QUALITY.normal;
  // 写真：元のファイルより大きくはしない（小さい写真はそのままの大きさの目安）
  const photoBytes = list.filter((file) => !isVideoFile(file)).reduce((sum, file) => sum + Math.min(Number(file.size) || 0, preset.estimate) + 40 * 1024, 0);
  const videoBytes = videos.reduce((sum, file) => sum + (Number(file.size) || 0) + 60 * 1024, 0);
  const bytes = photoBytes + videoBytes;
  let free = null;
  try {
    const estimate = await nav?.storage?.estimate?.();
    if (estimate && Number.isFinite(estimate.quota) && Number.isFinite(estimate.usage)) free = Math.max(0, estimate.quota - estimate.usage);
  } catch {
    free = null;
  }
  // 残しておきたい空き（ほかのデータ・アプリのため）：50MB
  const verdict = free === null ? "unknown" : bytes + 50 * 1048576 > free ? "tight" : "ok";
  return { photos, videos: videos.length, bytes, free, verdict };
}

// ---- 動画の目印（同じ動画を二重に足さない。丸ごとは読まない） ----
export async function videoFingerprint(file, { hash = hashBlob } = {}) {
  const size = Number(file?.size) || 0;
  if (size === 0 || typeof file.slice !== "function") return "";
  const part = 1024 * 1024;
  const head = await hash(file.slice(0, Math.min(part, size)));
  const tail = size > part ? await hash(file.slice(Math.max(part, size - part), size)) : "";
  return `v-${size.toString(36)}-${String(head).slice(2, 26)}-${String(tail).slice(2, 26)}`;
}

// fields：まとめて入れる情報（任意）：{ albumId, eventName, liveId, tags, favorite, title, memo, placeName, date, seichiSpotId, memberIds }
// options：onProgress({ done, total, saved, failed, skipped, name, phase })・shouldStop()（途中でやめる）・quality（"normal" ／ "high" ／ "saver"）。
//          テスト用：processPhoto・readDate・readVideoDate・hash・saveVideo・fingerprint・storage・yieldEvery
export async function importFilesToAlbum(files, store, fields = {}, options = {}) {
  const list = [...files].slice(0, IMPORT_MAX_FILES);
  const processPhoto = options.processPhoto ?? processPhotoFile;
  const readDate = options.readDate ?? readPhotoTakenDate;
  const readVideoDate = options.readVideoDate ?? readVideoTakenDate;
  const hash = options.hash ?? hashBlob;
  const fingerprint = options.fingerprint ?? ((file) => videoFingerprint(file));
  const timeoutMs = options.fileTimeoutMs ?? IMPORT_FILE_TIMEOUT_MS;
  const preset = PHOTO_QUALITY[options.quality] ?? PHOTO_QUALITY.normal;
  const yieldEvery = options.yieldEvery ?? IMPORT_CHUNK;
  const sessionStore = options.storage === undefined ? storage() : options.storage;
  // unavailable：この画面では写真を入れられない（プライベートブラウズなど）と分かって止めた
  // 【v440 uxfix R-03】notTried：止めた（容量不足・途中で止める）ために、まだ試していないファイル。overFiles：一度に選べる数を超えた分
  const result = { total: list.length, saved: [], failed: [], skipped: [], over: Math.max(0, files.length - list.length), overFiles: [...files].slice(IMPORT_MAX_FILES), notTried: [], stopped: false, unavailable: false, quotaStopped: false };
  const keepRest = (from) => {
    result.notTried = list.slice(from).map((file, offset) => ({ index: from + offset, name: String(file?.name || `${from + offset + 1}件目`), file }));
  };
  const base = {
    albumId: fields.albumId || "other",
    eventName: fields.eventName ?? "",
    title: fields.title ?? "",
    memo: fields.memo ?? "",
    placeName: fields.placeName ?? "",
    tags: cleanTags(fields.tags),
    favorite: fields.favorite === true,
    ...(fields.liveId ? { liveId: fields.liveId } : {}),
    ...(fields.seichiSpotId ? { seichiSpotId: fields.seichiSpotId } : {}),
    ...(Array.isArray(fields.memberIds) && fields.memberIds.length ? { memberIds: fields.memberIds } : {}),
    ...(Array.isArray(fields.alsoAlbumIds) && fields.alsoAlbumIds.length ? { alsoAlbumIds: fields.alsoAlbumIds } : {}),
    // 【v447 photo3】撮影日が分からない写真・動画に使う日（公演のページから入れたとき＝その公演の日）。撮影日があればそちら。作品には date として入る
    ...(/^\d{4}-\d{2}-\d{2}$/.test(fields.fallbackDate ?? "") ? { fallbackDate: fields.fallbackDate } : {}),
  };
  // 【v438】「すでにそのまま保存してある写真」の一覧は最初に1回だけ作る（1枚ごとに全作品を読まない）
  const plainPhotoIds = await plainPhotoIdsOf(store);
  // 【v441】動画の目印の一覧も最初に1回だけ作る（動画を1本入れるたびに、保存してある動画を全部読まない。動画が多いほど遅くなっていた）
  const videoMarks = list.some((file) => isVideoFile(file)) ? await videoMarksOf(store) : null;
  const startedAt = Date.now();
  const remember = (done) => writeSession({ startedAt, updatedAt: Date.now(), total: list.length, done, saved: result.saved.length }, sessionStore);
  // 【v452 photo2】保存を確かめたら、その場で「保存した数」を記録する（前：ループの最後で書いていたため、間で閉じると1件少なかった）。
  // 時間切れで「できなかった」にした1件が、あとから保存を終えたときは、できなかった一覧から外して「保存した」に数える
  // （前：保存されているのに「保存できませんでした」と出て、［もう一度］で「すでにある」になった）
  const timedOut = new Set();
  const lateJobs = [];
  const markSaved = (index, workId) => {
    result.saved.push(workId);
    if (timedOut.has(index)) {
      const at = result.failed.findIndex((item) => item.index === index && item.code === "timeout");
      if (at >= 0) result.failed.splice(at, 1);
    }
    if (!finished) remember(Math.max(index + 1, lastDone)); // 終わったあと（時間切れの1件があとから保存を終えた）には記録を作り直さない
  };
  let lastDone = 0;
  let finished = false;
  remember(0);
  // 【v440】写真の「ハッシュ・撮影日」を先に読んでおく（次の1件の分だけ。描き直しとは重ねるが、大きな画像は持たない）
  const prefetch = new Map();
  const readMeta = (index) => {
    const file = list[index];
    if (!file || isVideoFile(file)) return null;
    if (!prefetch.has(index)) prefetch.set(index, Promise.all([readDate(file).catch(() => null), hash(file).catch(() => "")]));
    return prefetch.get(index);
  };
  // 【v443 photo-tech】次の1枚の「描き直し」も先に始めておく（2枚を重ねて処理する）。
  // 測った結果（C:\EqualLove-ai-lab\v443\photo-tech\NOTES.md）：時間のほとんどは写真の読み込み（デコード）と JPEG にする所で、
  // どちらもブラウザの別の糸（スレッド）で動くため、2枚を重ねると待ち時間が重なって速くなる。保存（IndexedDB）は今までどおり1件ずつ・順番どおり。
  // 重ねるのは：ふつう・容量節約の画質（長い辺 2048px まで）で、今の写真と次の写真がどちらも PREFETCH_MAX_BYTES 以下のときだけ
  //   （大きな画像を同時に何枚も持たない＝iPhone のメモリーの上限を考えて、多くても2枚）。
  // 同じ写真（ハッシュが同じ）と分かっているものは描き直さない。先に描き直した結果は「使い回すだけ」で、重複の確かめ・保存の確かめは今までどおり。
  // 重ねた描き直しが読み込み・描き直しの失敗になったときは、1枚だけでもう一度試し、その後は重ねない（メモリー不足のような失敗に備える）。
  let overlap = options.overlap !== false && preset.maxEdge <= 2048;
  const processed = new Map();
  const smallEnough = (file) => Number(file?.size) > 0 && Number(file.size) <= PREFETCH_MAX_BYTES;
  const startProcess = (index) => {
    const file = list[index];
    if (!overlap || !file || isVideoFile(file) || processed.has(index) || !smallEnough(file)) return;
    const meta = readMeta(index);
    if (!meta) return;
    const job = meta.then(async ([, contentHash]) => {
      if (contentHash && (thisRun.has(`p:${contentHash}`) || (await alreadySavedAsIs(store, contentHash, plainPhotoIds).catch(() => false)))) return null;
      return processPhoto(file, { maxEdge: preset.maxEdge, quality: preset.quality, thumbEdge: IMPORT_THUMB_EDGE });
    });
    job.catch(() => {}); // 使うときに改めて受け取る（ここでは「処理されなかった失敗」にしない）
    processed.set(index, job);
  };
  const processFor = async (file, index) => {
    const job = processed.get(index);
    processed.delete(index);
    const fresh = () => processPhoto(file, { maxEdge: preset.maxEdge, quality: preset.quality, thumbEdge: IMPORT_THUMB_EDGE });
    if (!job) return fresh();
    try {
      return (await job) ?? (await fresh());
    } catch (error) {
      if (!["decode", "encode"].includes(error?.code)) throw error;
      // 1枚だけでもう一度。今度は入った＝重ねたための失敗（メモリー不足など）だった → この後は1枚ずつ。
      // もう一度でもだめ＝写真そのものが読めない（壊れたファイルなど）→ 今までどおり「できなかった」に数える
      const images = await fresh();
      overlap = false;
      return images;
    }
  };
  // 【v441 fix-photo V-09】今回選んだ中で、先に保存した写真・動画の目印（同じものを一緒に選んだのか、前から入っていたのかを分けて言う）
  const thisRun = new Map(); // 【v452 backup】目印 → 今回先に保存したファイル（中身を確かめるため）
  const skipSame = (index, name) => result.skipped.push({ index, name, reason: "選んだ中に同じ写真・動画があります（1つだけ保存しました）", same: true });
  // 1件分の処理（保存できた → "saved"、すでにある → "skipped"）
  const importOne = async (file, index, name) => {
    if (isVideoFile(file)) {
      const mark = await fingerprint(file).catch(() => "");
      // 【v452 backup】目印（大きさ＋先頭と最後の 1MB）が同じでも、中身全体のハッシュが違えば別の動画として保存する（目印だけでは決めない）
      if (mark && (await anySameVideo(file, thisRun.get(`v:${mark}`)))) {
        skipSame(index, name);
        return;
      }
      const savedSame = mark ? (videoMarks ? videoMarks.get(mark) : await store.findVideoByFingerprint?.(mark)) : null;
      if (savedSame && (await anySameVideo(file, await savedVideosOf(store, savedSame, mark)))) {
        result.skipped.push({ index, name, reason: "すでにアルバムにあります" });
        return;
      }
      const saveVideo = options.saveVideo ?? saveVideoAsIs;
      // 【v451 photo】動画の撮影日時（入れ物の作った時刻）。読めなければ空（保存した日を撮影日にはしない）。日の決め方は写真と同じ順
      const taken = await readVideoDate(file).catch(() => null);
      const work = await saveVideo(file, store, { ...base, date: fields.date || taken?.date || base.fallbackDate || "", takenAt: taken?.takenAt ?? "" }, { fingerprint: mark });
      if (!(await isStored(store, work.workId))) throw Object.assign(new Error("verify"), { name: "PhotoStudioStoreError", code: "verify" });
      if (mark) {
        // 同じ目印で中身の違う動画もあるので、目印ごとに並べて持つ
        // 【R1 S-3】目印だけの一覧（値が true）のときは、前からある動画の記録を先に入れてから足す（前からの動画が比べる相手から抜けないように）
        if (videoMarks) {
          const known = videoMarks.get(mark);
          const list = known === true ? (await savedVideosOf(store, true, mark)).filter((item) => item?.blob) : Array.isArray(known) ? known : [];
          videoMarks.set(mark, [...list, { blob: file }]);
        }
        thisRun.set(`v:${mark}`, [...(thisRun.get(`v:${mark}`) ?? []), { blob: file }]);
      }
      markSaved(index, work.workId);
      return;
    }
    // 撮影日は元のファイルから（撮影データを消す前に）読む。読めなければ空
    const [taken, contentHash] = await readMeta(index);
    prefetch.delete(index);
    readMeta(index + 1); // 次の1件のハッシュ・撮影日を、この写真を描き直している間に読む
    if (contentHash && thisRun.has(`p:${contentHash}`)) {
      skipSame(index, name);
      return;
    }
    if (contentHash && (await alreadySavedAsIs(store, contentHash, plainPhotoIds))) {
      result.skipped.push({ index, name, reason: "すでにアルバムにあります" });
      return;
    }
    // 【v443 photo-tech】この写真と次の写真を重ねて描き直す（今と次がどちらも小さいときだけ。上の startProcess）
    if (smallEnough(file)) startProcess(index + 1);
    const images = await processFor(file, index);
    const { work } = await store.addPlainPhoto(
      { ...base, date: fields.date || taken?.date || base.fallbackDate || "", takenAt: taken?.takenAt ?? "" },
      { ...images, hash: contentHash || undefined, source: fields.source === "seichi" ? "seichi" : "device", quality: preset.id },
    );
    // 【v438】読み直して確かめてから「保存した」に数える（確かめられなければ失敗として知らせ、もう一度試せる）
    if (!(await isStored(store, work.workId))) throw Object.assign(new Error("verify"), { name: "PhotoStudioStoreError", code: "verify" });
    work.photoIds?.forEach((id) => plainPhotoIds.add(id));
    if (contentHash) thisRun.set(`p:${contentHash}`, true);
    markSaved(index, work.workId);
  };
  for (let index = 0; index < list.length; index += 1) {
    if (options.shouldStop?.()) {
      result.stopped = true;
      keepRest(index);
      break;
    }
    const file = list[index];
    const name = String(file?.name || `${index + 1}件目`);
    options.onProgress?.({ done: index, total: list.length, saved: result.saved.length, failed: result.failed.length, skipped: result.skipped.length, name, phase: isVideoFile(file) ? "video" : "photo" });
    let timer = null;
    const job = importOne(file, index, name);
    try {
      // 【v438 I-22】時間切れでも次へ進む（読み込みが返ってこない写真があっても、最後の結果まで必ず進む）
      await Promise.race([
        job,
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(Object.assign(new Error("timeout"), { code: "timeout" })), timeoutMs);
        }),
      ]);
    } catch (error) {
      if (error?.code === "timeout") {
        timedOut.add(index);
        lateJobs.push(job.catch(() => {}));
      }
      result.failed.push({ index, name, reason: failureText(error), file, code: error?.code ?? "" });
      // 容量が足りないときは、続けても入らないので止める（保存できた分は残る）
      if (error?.code === "quota") {
        result.stopped = true;
        result.quotaStopped = true;
        keepRest(index + 1);
        break;
      }
      // 【v452 photo2】作品の数の上限（WORKS_MAX）に達した：残りも同じ失敗になるので止める（前：残りの全部で同じ失敗を重ねた）
      if (error?.code === "full") {
        result.stopped = true;
        result.fullStopped = true;
        keepRest(index + 1);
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
    // 【v440】1件ごとに何件目まで進んだかを記録する（小さな文字だけ。途中で閉じられても、保存できた数が分かる）。
    // IMPORT_CHUNK 件ごとに一息つく（画面の更新・メモリーの片づけ）
    lastDone = index + 1;
    remember(lastDone);
    if ((index + 1) % yieldEvery === 0) await new Promise((resolve) => setTimeout(resolve, 0));
  }
  // 【v452 photo2】時間切れにした1件が、まだ後ろで保存を続けていれば少しだけ待つ（終われば「保存した」に数え直す）
  if (lateJobs.length > 0) await Promise.race([Promise.all(lateJobs), new Promise((resolve) => setTimeout(resolve, options.lateWaitMs ?? 1500))]);
  prefetch.clear();
  processed.clear();
  // 最後まで進んだ（途中でやめた・止まったときも、ここまで来たら）→ 途中の記録は消す
  finished = true;
  writeSession(null, sessionStore);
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

// 【v441】保存してある動画の目印（中身は読まない。目印の無い古い動画は入れない＝今までどおり比べない）。読めなければ null（1本ずつ調べる）
// 【v452 backup】目印 → 保存してある動画（中身を確かめるため。Blob は読むまでメモリーに載らない）。目印だけの一覧なら目印 → true
async function videoMarksOf(store) {
  try {
    if (typeof store.listVideoFingerprints === "function") return new Map((await store.listVideoFingerprints()).map((mark) => [mark, true]));
    if (typeof store.listVideos !== "function") return null;
    const marks = new Map();
    for (const video of await store.listVideos()) if (video.fingerprint) marks.set(video.fingerprint, [...(marks.get(video.fingerprint) ?? []), video]);
    return marks;
  } catch {
    return null;
  }
}

// 【v452 backup】目印が同じ、保存してある動画の記録の並び（目印だけの一覧・1件だけ返る形のときは、そろえる）
async function savedVideosOf(store, found, mark) {
  if (Array.isArray(found)) return found;
  if (found && typeof found === "object") return [found];
  const record = await Promise.resolve(store.findVideoByFingerprint?.(mark)).catch(() => null);
  return record ? [record] : [{ blob: null }];
}

// 【v452 backup】中身全体が同じ動画が並びの中にあるか（分割 SHA-256）。
// ハッシュを計算できない環境・比べる相手が読めないときは、今までどおり目印で同じとみなす（足しすぎより、前と同じ動きを選ぶ）
async function anySameVideo(file, saved) {
  if (!Array.isArray(saved) || saved.length === 0) return false;
  const mine = await contentHashOfBlob(file);
  for (const item of saved) {
    if (!item?.blob || !mine) return true;
    const theirs = await videoContentHash(item);
    if (!theirs || theirs === mine) return true;
  }
  return false;
}

async function alreadySavedAsIs(store, contentHash, plainPhotoIds) {
  const photo = await store.findPhotoByHash?.(contentHash);
  return Boolean(photo && plainPhotoIds.has(photo.photoId));
}

function failureText(error) {
  if (error?.code === "timeout") return "時間がかかりすぎたため、この1件は飛ばしました（もう一度で入ることがあります）";
  if (error?.code === "video-too-large") return "動画が大きすぎるため、アルバムには入れませんでした（500MB まで。元の動画は写真アプリに残っています）";
  if (error?.code === "video-tight") return "端末の空きが足りなそうなので、この動画は入れませんでした（ほかの写真・動画は続けて保存しました）";
  if (error?.name === "PhotoStudioStoreError") return studioStoreErrorText(error);
  if (error?.name === "StudioVideoError") return "この端末では開けない動画です";
  return photoErrorText(error);
}

// 動画をそのまま保存する（変換しない）。1コマ目を一覧の縮小画像にする。大きすぎる・空きが足りなそうなときは、その1本だけ保存しない
export async function saveVideoAsIs(file, store, base, { fingerprint = "" } = {}) {
  const video = await import("./photoStudioVideo.js");
  const estimate = await video.estimateVideoSave(file.size);
  if (estimate.verdict === "too-large") throw Object.assign(new Error("video too large"), { name: "PhotoStudioStoreError", code: "video-too-large" });
  if (estimate.verdict === "tight") throw Object.assign(new Error("video tight"), { name: "PhotoStudioStoreError", code: "video-tight" });
  const loaded = await video.loadVideoBlob(file);
  try {
    const poster = (await video.capturePoster(loaded.video)) ?? video.placeholderPoster(loaded.width, loaded.height);
    const thumb = await posterThumb(poster.source, loaded.width, loaded.height);
    const { work } = await store.addVideoWork(
      // 【v451 photo】date・takenAt は importFilesToAlbum が入れる（撮影日時 → 公演の日 → 空）。前の形（date が無い base）では公演の日
      { ...base, kind: "video", plain: true, date: typeof base.date === "string" ? base.date : base.fallbackDate || "", duration: loaded.duration },
      { blob: file, type: file.type, width: loaded.width, height: loaded.height, duration: loaded.duration, poster: poster.blob ?? null, fingerprint },
      thumb,
    );
    poster.release?.();
    return work;
  } finally {
    loaded.release();
  }
}

async function posterThumb(source, width, height) {
  const scale = Math.min(1, IMPORT_THUMB_EDGE / Math.max(width, height));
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

// 【v440 uxfix R-03】［残りをもう一度］で選び直すファイル：保存できなかった分（もう一度でも同じ失敗になる動画は除く）＋まだ試していない分＋一度に選べる数を超えた分。
// 【v451 photo】このブラウザで読めない HEIC も除く（もう一度でも同じ失敗。前は［保存できなかった 1件をもう一度］が出て、押しても同じ失敗だった）
// 保存できた分・すでにある分は入れない（入れても重複はしないが、時間がかかる）。元の順番のまま
export function importRetryFiles(result) {
  const failed = (result.failed ?? []).filter((item) => !/^(video-too-large|unsupported|heic)$/.test(item.code ?? "")).map((item) => ({ index: item.index, file: item.file }));
  const untried = (result.notTried ?? []).map((item) => ({ index: item.index, file: item.file }));
  return [...failed, ...untried]
    .sort((a, b) => a.index - b.index)
    .map((item) => item.file)
    .filter(Boolean)
    .concat(result.overFiles ?? []);
}

// 結果の文（画面に出す）
export function importResultText(result) {
  // 【v438】実際に保存できた数だけを言う（0件のときに「保存しました」と言わない）
  const stoppedEarly = (result.notTried?.length ?? 0) > 0;
  const parts = [result.saved.length > 0 ? `${stoppedEarly ? `${result.total}件のうち ` : ""}${result.saved.length}件を思い出アルバムに保存しました（このアプリの中）` : "保存できた写真・動画はありません"];
  // 【v441 fix-photo V-09】「選んだ中に同じもの」と「前からアルバムにある」を分けて言う（前：空のアルバムでも「40件はすでにアルバムにある」と出た）
  const same = result.skipped.filter((item) => item.same).length;
  const before = result.skipped.length - same;
  if (same > 0) parts.push(`選んだ中に同じ写真・動画が ${same}件あったので、1つずつだけ保存しました`);
  if (before > 0) parts.push(`${before}件はすでにアルバムにあるので足していません`);
  if (result.failed.length > 0) parts.push(`${result.failed.length}件は保存できませんでした`);
  // 【v440 uxfix R-03】止めたときは、まだ試していない数も言う（選んだ数のうち何件が入っていないか分かるように）
  if ((result.notTried?.length ?? 0) > 0) parts.push(`${result.notTried.length}件はまだ試していません`);
  if (result.over > 0) parts.push(`一度に選べるのは ${IMPORT_MAX_FILES}件までです（残りの ${result.over}件はもう一度選んでください。同じ写真を選んでも二重には入りません）`);
  if (result.quotaStopped) parts.push("端末の空きが足りなくなったので止めました（保存できた分は残っています）");
  else if (result.fullStopped) parts.push("アルバムに入れられる数の上限に達したので止めました（保存できた分は残っています。いらない写真を消すと、残りを追加できます）");
  else if (result.stopped) parts.push("途中で止めました（保存できた分は残っています）");
  // 【v438 I-22】この画面では保存できない：理由と、写真は元の場所に残っていることを言う（「もう一度」を勧めない）
  if (result.unavailable) {
    const rest = result.total - result.saved.length - result.skipped.length;
    return `${result.saved.length > 0 ? `${result.saved.length}件を思い出アルバムに保存しました（このアプリの中）。` : ""}この画面（プライベートブラウズなど）では、アプリの中に写真を保存できません（${rest}件は保存していません）。選んだ写真は、スマホの写真アプリにそのまま残っています。プライベートブラウズではない画面やホーム画面のアプリで開くと、保存できることがあります。`;
  }
  return `${parts.join("。")}。`;
}

export function formatBytes(bytes) {
  const mb = (Number(bytes) || 0) / 1048576;
  if (mb >= 1024) return `${Math.round((mb / 1024) * 10) / 10}GB`;
  if (mb >= 10) return `${Math.round(mb)}MB`;
  if (mb >= 0.1) return `${Math.round(mb * 10) / 10}MB`;
  return `${Math.max(1, Math.round((Number(bytes) || 0) / 1024))}KB`;
}
