// 【v475 sync】クラウドのバックアップを「古い端末の中身で自動で上書きしない」ための部品（2027-01-02 新設・試作）。
//
// 【なぜ要るか】js/backupSync.js の自動同期は「端末が常に正本・端末→クラウドの一方向」で、payload を丸ごと置き換える。
//   そのため、持ち主の端末そのものが古い中身に戻ったとき（端末全体を古いバックアップから戻した等）、次の起動で
//   クラウドの新しい称号・履歴が古い中身で消えていた（v474 sync 係の場面6。v472 より前からの仕組み）。
// 【決まり（本人の依頼 v475 §1：案B1＋B2）】
//   B1：クラウドが「この端末が最後に書いたもの」でなければ、自動では上書きしない（止めて本人に選んでもらう）。
//       新旧は端末の時計では決めない。書くたびに payload の中へ「書いた印」（syncMeta）を入れ、端末も同じ印を覚える。
//       ・writeId … 書くたびに作る乱数（時計を使わない）。クラウドの印と端末が覚えている印が同じなら「自分が最後に書いた」
//       ・gen … クラウドの版番号（読んだクラウドの gen ＋1 で書く。判定には使わない。【v475b】画面には出さない）
//       ・at … serverTimestamp（サーバーの時刻。表示の参考だけ）
//       ・古い版のアプリ（v474 まで）は payload を丸ごと置き換えるので、書くと syncMeta が消える。その場合の印は
//         「legacy:」＋クラウドの updatedAt（サーバーの時刻。端末の時計ではない）として扱う。
//   B2：称号だけは、クラウドにあって端末に無いものを端末へ足す（和集合）。同じ称号の取得日が違えば、
//       「信頼できる取得日」のうち早い方。称号を消すことは無い。ほかのキーは自動で混ぜない（止めて本人が選ぶ）。
//
// syncMeta を payload の中に入れる理由：v2.2 の Rules は backups/{id} の直下に知らない項目を置くと拒否する（$other: false）が、
//   payload の中は形を決めていない（".validate": "newData.exists()" だけ）。そのため Rules を変えずに置ける。
//   syncMeta は文字列ではなくオブジェクトなので、復元（writeRestoredEntries・prepareRestoreEntries。v474 も同じ）は
//   「文字列でない値は飛ばす」決まりで端末へ書かない（古い版のアプリがこのバックアップを戻しても、余計なキーは増えない）。
//
// 【v475b（2027-01-02）で足したこと】
//   ・同時書き込み：書く直前に syncMeta だけを「比べて交換」で予約する（state: "writing"）。予約が通った端末だけが payload を書く
//     （reserveCloudWrite は js/backupSync.js。ここは予約の値・判定の純粋な部品）
//   ・取得日：未来の日付を「今」に丸めない（js/titleDateTrust.js）
//   ・「記録を確認して合わせる」の中身（planHeldMerge）：バックアップの方で消した記録を戻さない。上書きの前の控え（planOverwriteHold）。
//     画面に並べる数（buildHeldComparison）・画面の文（describeHeldBackup）
// このファイルは Firebase・DOM に触れない。localStorage は引数で差し替えられる（tests/syncV475.test.js・tests/syncV475b.test.js から直接確かめる）。

import { planBackupMerge, classifyBackupKey, CATEGORY_LABELS, HOLD_LOGICAL_KEY, HISTORY_LIMITS, historyEntryKey } from "./identityDataComparison.js";
import { isTrustedTitleDate, chooseTitleDate, TITLE_DATE_FLOOR_ISO, TITLE_DATE_FUTURE_TOLERANCE_MS } from "./titleDateTrust.js";
import { planTransferMerge, summarizeEntries } from "./transferMerge.js";

// 【v475b】取得日の決まりは js/titleDateTrust.js に移した（引き継ぎの統合 js/identityDataComparison.js と同じ決まりを使うため）。
// 前からの名前で読めるよう、ここからも出す。
export { isTrustedTitleDate, chooseTitleDate, TITLE_DATE_FLOOR_ISO, TITLE_DATE_FUTURE_TOLERANCE_MS };

export const SYNC_META_FIELD = "syncMeta";
export const SYNC_MARK_STORAGE_KEY = "equalLoveIntroQuiz.backupSyncMark.v1";
const DEVICE_MARK_STORAGE_KEY = "equalLoveIntroQuiz.backupDeviceMark.v1";
const OWN_WRITE_IDS_MAX = 8; // 自分が書いた印を何個まで覚えるか（同じ端末の別のタブ・返事が届かなかった書き込みの分）
const LEGACY_PREFIX = "legacy:";

// 【v475b・同時書き込み】書く直前に置く「書いている途中」の印が、まだ有効とみなす長さ（サーバーの時刻で）。
//   これより古い「書いている途中」は、書いた端末が途中で閉じたとみなし、ふつうの「知らない書き込み」として扱う
export const RESERVATION_TTL_MS = 60 * 1000;
export const RESERVATION_STATE = "writing";

// ---------------------------------------------------------------------------
// 乱数の印
// ---------------------------------------------------------------------------
export function generateWriteId() {
  const bytes = new Uint8Array(12);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

// この端末（インストール）を表す印。個人の情報は入らない乱数。画面には出さない（「別の端末が書いた」の見分けの参考だけ）
export function getDeviceMark(storage = globalThis.localStorage) {
  try {
    const existing = storage.getItem(DEVICE_MARK_STORAGE_KEY);
    if (typeof existing === "string" && /^[0-9a-f]{24}$/.test(existing)) return existing;
    const created = generateWriteId();
    storage.setItem(DEVICE_MARK_STORAGE_KEY, created);
    return created;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// 端末が覚える「自分が最後に書いた印」（backupId ごと）
//   形：{ [backupId]: { own: [writeId…（新しい順）], pending: [writeId…], gen: 数, ack: 印 | null, synced?: 目印 } }
//   synced（v475b）… 最後に書けた中身の目印（buildSyncedSnapshot。プレイ履歴の種類ごとの一番新しい時刻・プレイリストと問題セットの id）。
//     「合わせる」で、バックアップの方で消した記録を勝手に戻さないために使う（planHeldMerge）。中身そのものは覚えない
//   own … 書けたと確かめた印。pending … 送ったが返事を待っている印（届いたか分からない）。
//   ack … 本人が「このクラウドの記録で進める」と選んだ（または復元した）ときのクラウドの印。
//   バックアップの対象のキーではない（クラウドへは送らない）。端末全体が古い中身に戻ると、この印も古く戻る＝それで気づける。
// ---------------------------------------------------------------------------
function readAllMarks(storage) {
  try {
    const value = JSON.parse(storage.getItem(SYNC_MARK_STORAGE_KEY) ?? "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

function writeAllMarks(storage, marks) {
  try {
    storage.setItem(SYNC_MARK_STORAGE_KEY, JSON.stringify(marks));
    return true;
  } catch {
    return false; // 覚えられなくても同期は止めない（次は「初めて」として扱う＝今までどおりの動き）
  }
}

function cleanMark(mark) {
  const ids = (list) => (Array.isArray(list) ? list.filter((id) => typeof id === "string" && id.length > 0) : []);
  const clean = {
    own: ids(mark?.own).slice(0, OWN_WRITE_IDS_MAX),
    pending: ids(mark?.pending).slice(0, OWN_WRITE_IDS_MAX),
    gen: Number.isFinite(mark?.gen) ? mark.gen : 0,
    ack: typeof mark?.ack === "string" ? mark.ack : null,
  };
  const synced = cleanSyncedSnapshot(mark?.synced);
  if (synced) clean.synced = synced;
  return clean;
}

export function readSyncMark(backupId, storage = globalThis.localStorage) {
  if (!backupId) return null;
  const marks = readAllMarks(storage);
  return marks[backupId] ? cleanMark(marks[backupId]) : null;
}

function updateMark(backupId, storage, change) {
  if (!backupId) return false;
  const marks = readAllMarks(storage);
  marks[backupId] = cleanMark(change(cleanMark(marks[backupId])));
  return writeAllMarks(storage, marks);
}

// 送る直前：返事を待つ印として控える（返事が来ないまま閉じても「自分が書いたかもしれない印」として残す）
export function addPendingWriteId(backupId, writeId, storage = globalThis.localStorage) {
  return updateMark(backupId, storage, (m) => ({ ...m, pending: [writeId, ...m.pending.filter((id) => id !== writeId)] }));
}

// 書けた：自分の印にする。snapshot（v475b・任意）＝書けた中身の目印（buildSyncedSnapshot）。渡さなければ前の目印のまま
export function commitWriteId(backupId, writeId, gen, storage = globalThis.localStorage, snapshot = undefined) {
  return updateMark(backupId, storage, (m) => ({
    own: [writeId, ...m.own.filter((id) => id !== writeId)],
    pending: m.pending.filter((id) => id !== writeId),
    gen: Number.isFinite(gen) ? gen : m.gen,
    ack: null,
    ...(snapshot ? { synced: snapshot } : m.synced ? { synced: m.synced } : {}),
  }));
}

// 断られた（Rules で拒否＝書かれていない）：控えから消す
export function removePendingWriteId(backupId, writeId, storage = globalThis.localStorage) {
  return updateMark(backupId, storage, (m) => ({ ...m, pending: m.pending.filter((id) => id !== writeId) }));
}

// 本人が選んだ（統合した・この端末の記録で進めると決めた）とき、または復元したとき：今のクラウドの印を「分かっている」にする
export function acknowledgeCloudToken(backupId, token, storage = globalThis.localStorage) {
  return updateMark(backupId, storage, (m) => ({ ...m, ack: typeof token === "string" ? token : null }));
}

// ---------------------------------------------------------------------------
// クラウドの印と判定
// ---------------------------------------------------------------------------
export function readCloudMeta(rawMeta) {
  if (!rawMeta || typeof rawMeta !== "object" || Array.isArray(rawMeta)) return null;
  if (typeof rawMeta.writeId !== "string" || !rawMeta.writeId) return null;
  return {
    writeId: rawMeta.writeId,
    gen: Number.isFinite(rawMeta.gen) && rawMeta.gen >= 0 ? Math.floor(rawMeta.gen) : 0,
    device: typeof rawMeta.device === "string" ? rawMeta.device : null,
    at: Number.isFinite(rawMeta.at) ? rawMeta.at : null,
    // 【v475b】"writing" … 書く直前の予約（reserve）だけを置いた状態。payload の中身はまだ前の書き込みのまま
    state: rawMeta.state === RESERVATION_STATE ? RESERVATION_STATE : null,
  };
}

// 【v475b・同時書き込み】クラウドの印が「別の端末が今まさに書いている途中」か（純粋関数）。
//   nowMs：サーバーの今の時刻（分からなければ端末の時計）。at が無い予約は、途中かどうか分からないので「途中」とみなす（書かずに待つ）
export function isFreshReservation(cloudMeta, nowMs) {
  if (!cloudMeta || cloudMeta.state !== RESERVATION_STATE) return false;
  if (!Number.isFinite(cloudMeta.at)) return true;
  const now = Number.isFinite(nowMs) ? nowMs : Date.now();
  return now - cloudMeta.at < RESERVATION_TTL_MS;
}

// 【v475b・同時書き込み】書く直前に、syncMeta だけを「比べて交換」（runTransaction）で置く予約の値。
//   この予約が通った端末だけが、そのあと payload 全体を書く。予約と同じ writeId・gen で本番の印（state なし）を書く
export function buildReservationMeta({ cloudGen = 0, writeId, device = null, serverTimestampValue }) {
  const meta = { gen: cloudGen + 1, writeId, state: RESERVATION_STATE };
  if (device) meta.device = device;
  if (serverTimestampValue !== undefined) meta.at = serverTimestampValue;
  return meta;
}

// 予約の交換をしてよいか（runTransaction の中で呼ぶ純粋関数）。
//   current：クラウドの今の syncMeta／expectedWriteId：書く前に確かめたときの writeId（印が無かったときは null）
//   戻り値 true … 確かめたときから誰も書いていない（交換してよい）
export function canReserveOver(current, expectedWriteId) {
  const currentWriteId = current && typeof current === "object" && typeof current.writeId === "string" && current.writeId ? current.writeId : null;
  return currentWriteId === (expectedWriteId ?? null);
}

// クラウドの今の記録を表す印：新しい版が書いたなら writeId、古い版が書いた（syncMeta が無い）なら legacy:updatedAt
export function cloudTokenOf(cloudMeta, cloudUpdatedAt) {
  if (cloudMeta?.writeId) return cloudMeta.writeId;
  return Number.isFinite(cloudUpdatedAt) ? `${LEGACY_PREFIX}${cloudUpdatedAt}` : `${LEGACY_PREFIX}unknown`;
}

// 書く前の判定（純粋関数）。
//   cloudMeta：readCloudMeta(payload.syncMeta)（無ければ null）／cloudUpdatedAt：クラウドの updatedAt（サーバーの時刻）
//   mark：readSyncMark（この端末が覚えている印。無ければ null＝この版で一度も書いていない）
// 戻り値 decision：
//   "same"          … クラウドはこの端末が最後に書いたもの（または本人が選んだもの）→ 今までどおり書いてよい
//   "first"         … この端末はまだこの版で書いたことがなく、クラウドも古い版が書いたもの → 今までどおり書く（移行の1回目）
//   "legacy-writer" … この端末はこの版で書いたことがあるが、そのあと古い版のアプリが書いた（同じ持ち主＝同じ端末の古い版しかありえない）
//                      → 称号・履歴・自己ベストでクラウドにだけあるものが無ければ書く。あれば止める（呼ぶ側で findCloudOnlyRecords）
//   "cloud-newer"   … クラウドは、この端末が知らない新しい版の書き込み → 止める（本人に選んでもらう）
export function decideCloudFreshness({ cloudMeta = null, cloudUpdatedAt = null, mark = null } = {}) {
  const token = cloudTokenOf(cloudMeta, cloudUpdatedAt);
  const cloudGen = cloudMeta?.gen ?? 0;
  const known = mark ? new Set([...mark.own, ...mark.pending, ...(mark.ack ? [mark.ack] : [])]) : new Set();
  if (known.has(token)) return { decision: "same", token, cloudGen };
  const hasOwnHistory = Boolean(mark && (mark.own.length > 0 || mark.pending.length > 0 || mark.ack));
  if (!cloudMeta) return { decision: hasOwnHistory ? "legacy-writer" : "first", token, cloudGen };
  return { decision: "cloud-newer", token, cloudGen };
}

// 書く印（payload.syncMeta）。at は serverTimestamp()（呼ぶ側から渡す）
export function buildSyncMeta({ cloudGen = 0, writeId, device = null, serverTimestampValue, appVersion = null }) {
  const meta = { gen: cloudGen + 1, writeId };
  if (device) meta.device = device;
  if (serverTimestampValue !== undefined) meta.at = serverTimestampValue;
  if (appVersion) meta.app = appVersion;
  return meta;
}

// ---------------------------------------------------------------------------
// B2：称号だけの統合（信頼できる取得日のうち早い方）
// ---------------------------------------------------------------------------
// 「信頼できる取得日」と、2つの日から選ぶ決まり（isTrustedTitleDate・chooseTitleDate）は js/titleDateTrust.js。

function parseAchievements(raw) {
  if (typeof raw !== "string") return { ok: false };
  try {
    const value = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) return { ok: false };
    const ids = Array.isArray(value.unlockedAchievementIds) ? value.unlockedAchievementIds.filter((id) => typeof id === "string") : [];
    const at = value.unlockedAtById && typeof value.unlockedAtById === "object" && !Array.isArray(value.unlockedAtById) ? value.unlockedAtById : {};
    return { ok: true, value, ids, at };
  } catch {
    return { ok: false };
  }
}

// 端末の称号（deviceRaw）とクラウドの称号（cloudRaw）を合わせる（純粋関数）。
// 戻り値：{ raw（保存する文字列。変わらなければ deviceRaw そのもの）, changed, addedFromCloud: [id], datesChanged: [{ id, from, to }] }
//   ・端末の並び順・ほかの項目（schemaVersion など）は端末の値を残す。クラウドにだけある称号は後ろに足す
//   ・クラウドの値が読めない → 端末の値のまま／端末の値が読めない → 触らない（壊れた値を上書きしない＝端末の値のまま）
//   ・端末に称号のキーが無い（初めて）→ クラウドの値（読めるときだけ）
export function mergeTitlesTrusted(deviceRaw, cloudRaw, options = {}) {
  const unchanged = { raw: deviceRaw, changed: false, addedFromCloud: [], datesChanged: [] };
  const cloud = parseAchievements(cloudRaw);
  if (!cloud.ok) return unchanged;
  if (deviceRaw === undefined || deviceRaw === null) {
    return { raw: cloudRaw, changed: cloud.ids.length > 0, addedFromCloud: cloud.ids.slice(), datesChanged: [] };
  }
  const device = parseAchievements(deviceRaw);
  if (!device.ok) return unchanged;

  const addedFromCloud = cloud.ids.filter((id) => !device.ids.includes(id));
  const mergedAt = { ...device.at };
  const datesChanged = [];
  let datesFilled = 0;
  [...device.ids, ...addedFromCloud].forEach((id) => {
    const deviceIso = typeof device.at[id] === "string" ? device.at[id] : null;
    const cloudIso = typeof cloud.at[id] === "string" ? cloud.at[id] : null;
    if (!cloudIso) return; // クラウドに日付が無い：端末の値のまま
    // 【v475b】v475 の試作は、端末に無い称号のクラウドの日付が未来なら「今」に丸めていた。根拠の無い日付を本当の取得日として
    // 保存しないため、やめた。信頼できる日が無いときは、元の値をそのまま残す（端末に無い称号なら、クラウドの元の日付のまま。
    // 画面は、先の日付を日付として出さず「取得済み」と出す）。あとで信頼できる日が片方に入れば、そちらが選ばれる（chooseTitleDate）
    const chosen = chooseTitleDate(deviceIso, cloudIso, options);
    if (chosen && chosen !== deviceIso) {
      mergedAt[id] = chosen;
      if (deviceIso) datesChanged.push({ id, from: deviceIso, to: chosen });
      else if (device.ids.includes(id)) datesFilled += 1; // 端末の称号に日付が無かった（古い形・取得日不明）所へ、バックアップの日を入れた
    }
  });
  if (addedFromCloud.length === 0 && datesChanged.length === 0 && datesFilled === 0) return unchanged;
  const merged = { ...device.value, unlockedAchievementIds: [...device.ids, ...addedFromCloud], unlockedAtById: mergedAt };
  return { raw: JSON.stringify(merged), changed: true, addedFromCloud, datesChanged };
}

// ---------------------------------------------------------------------------
// 止めるかどうか・本人に見せる違い
// ---------------------------------------------------------------------------
function onlyStringEntries(entries) {
  const out = {};
  Object.entries(entries ?? {}).forEach(([key, value]) => {
    if (typeof value === "string") out[key] = value;
  });
  return out;
}

// クラウドにだけある履歴の件数（純粋関数）。端末の履歴が保存できる件数（HISTORY_LIMITS）に達しているときは、
// 端末で一番古い記録より前のもの（端末が件数の上限で自然に捨てた古い記録）は数えない（止める理由にしない）。
export function countCloudOnlyHistory(key, cloudRaw, deviceRaw) {
  const entriesOf = (raw) => {
    try {
      const value = JSON.parse(raw);
      return Array.isArray(value?.entries) ? value.entries : [];
    } catch {
      return [];
    }
  };
  const cloudEntries = typeof cloudRaw === "string" ? entriesOf(cloudRaw) : [];
  const deviceEntries = typeof deviceRaw === "string" ? entriesOf(deviceRaw) : [];
  const deviceKeys = new Set(deviceEntries.map(historyEntryKey));
  const limit = HISTORY_LIMITS[key] ?? 100;
  const deviceFull = deviceEntries.length >= limit;
  const oldestDevice = deviceEntries.reduce((min, e) => Math.min(min, Number(e?.playedAt) || Infinity), Infinity);
  return cloudEntries.filter((e) => !deviceKeys.has(historyEntryKey(e)) && (!deviceFull || (Number(e?.playedAt) || 0) > oldestDevice)).length;
}

// クラウドにあって、この端末で上書きすると失われるもの（純粋関数。論理キー＝ドット区切りの形で渡す）。
// 戻り値：{ titles, history, bests, otherLabels: [分類の名前], otherKeys: [キー], differs（値が違うキーがあるか） }
//   titles・history … クラウドにだけある称号・履歴の件数（js/identityDataComparison.js の planBackupMerge で数える。同じ決まり）
//   bests … クラウドの方が良い自己ベスト・ランキング候補があるキーの数
//   otherLabels … 値が違うそのほかの分類（お気に入り・推し・設定・苦手曲の集計など）。自動では混ぜないので、本人に見せる
export function findCloudOnlyRecords(cloudEntries, deviceEntries) {
  const cloud = onlyStringEntries(cloudEntries);
  const device = onlyStringEntries(deviceEntries);
  const plan = planBackupMerge(cloud, device);
  let titles = 0;
  let history = 0;
  let bests = 0;
  const otherLabels = new Set();
  const otherKeys = [];
  plan.keys.forEach((row) => {
    if (row.category === "achievements") titles += row.onlyPrevious;
    else if (row.category === "history") history += countCloudOnlyHistory(row.key, cloud[row.key], device[row.key]);
    else if (row.category.startsWith("best-") || row.category === "ranking-candidates") {
      if (row.willChange) bests += 1;
    }
  });
  Object.keys({ ...cloud, ...device }).forEach((key) => {
    if (cloud[key] === device[key]) return;
    const category = classifyBackupKey(key);
    if (category === "achievements" || category === "history" || category === "hold" || category.startsWith("best-") || category === "ranking-candidates") return;
    if (key === HOLD_LOGICAL_KEY) return;
    if (cloud[key] === undefined) return; // 端末にだけある：上書きしても失われない
    otherKeys.push(key);
    otherLabels.add(CATEGORY_LABELS[category] ?? "そのほか");
  });
  const differs = Object.keys({ ...cloud, ...device }).some((key) => cloud[key] !== device[key]);
  return { titles, history, bests, otherLabels: [...otherLabels], otherKeys, differs };
}

// 止めるか（純粋関数）。decision と findCloudOnlyRecords の結果から決める。
//   cloud-newer … クラウドにだけあるものが1つでもあれば止める（称号は B2 で先に端末へ足すので、称号だけなら止めない）
//   legacy-writer・first … 称号以外で、履歴・自己ベストがクラウドにだけあるときだけ止める。
//     クラウドを書いたのは同じ持ち主＝ふつうはこの端末の古い版なので、ふつうはクラウドにだけある履歴は無い。
//     あれば「この端末の中身が古く戻った」しるし（この版へ上がる前に端末が古いバックアップから戻った場合も、ここで気づける）。
//     お気に入り・設定などの違いだけでは止めない（この端末で変えた値の方が新しいのがふつうのため、誤って止めない）。
export function shouldHoldWrite(decision, cloudOnly) {
  if (decision === "cloud-newer") return cloudOnly.history > 0 || cloudOnly.bests > 0 || cloudOnly.otherKeys.length > 0;
  if (decision === "legacy-writer" || decision === "first") return cloudOnly.history > 0 || cloudOnly.bests > 0;
  return false;
}

// ---------------------------------------------------------------------------
// 【v475b】最後に書けた中身の目印（「合わせる」で、バックアップの方で消した記録を戻さないため）
// ---------------------------------------------------------------------------
// 消した記録には、お気に入り（favoriteSongsLog）のほかは「消した」という記録が無い（［履歴をすべて削除］・プレイリストや
// 問題セットの削除）。そこで、この端末が最後にバックアップへ書けた中身の目印を端末だけに覚える：
//   h … プレイ履歴の種類ごとの「書いた中で一番新しい playedAt」（この端末の時計。同じ端末の記録どうしで比べる）
//   c … プレイリスト・問題セットの id（書いたときにあったもの）
// 「合わせる」で、この端末にだけある記録が
//   ・目印より前からあった（＝最後に書いたときバックアップにも入っていた）→ バックアップの方で消したとみなし、戻さない（控えに残す）
//   ・目印より後にできた → この端末で新しくできた記録なので残す
// 目印が無い（この版でまだ書いていない）ときは、今までの引き継ぎと同じく両方を残す（消したかどうか分からないため。画面で伝える）。
const SNAPSHOT_CREATION_KEYS = ["playlists", "customQuizPresets"];
const SNAPSHOT_IDS_MAX = 500;

function historyEntriesOf(raw) {
  if (typeof raw !== "string") return null;
  try {
    const value = JSON.parse(raw);
    return Array.isArray(value?.entries) ? value.entries : null;
  } catch {
    return null;
  }
}

function creationListOf(raw) {
  if (typeof raw !== "string") return null;
  try {
    const value = JSON.parse(raw);
    return Array.isArray(value) ? value : Array.isArray(value?.presets) ? value.presets : null;
  } catch {
    return null;
  }
}
const creationIdOf = (x) => (x && typeof x === "object" ? x.id ?? x.playlistId ?? null : null);

export function buildSyncedSnapshot(entries) {
  const e = onlyStringEntries(entries);
  const h = {};
  Object.keys(HISTORY_LIMITS).forEach((key) => {
    const list = historyEntriesOf(e[key]);
    if (list) h[key] = list.reduce((max, x) => Math.max(max, Number(x?.playedAt) || 0), 0);
  });
  const c = {};
  SNAPSHOT_CREATION_KEYS.forEach((key) => {
    const list = creationListOf(e[key]);
    if (list) c[key] = list.map(creationIdOf).filter((id) => typeof id === "string" && id).slice(0, SNAPSHOT_IDS_MAX);
  });
  return { h, c };
}

function cleanSyncedSnapshot(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const h = {};
  Object.entries(raw.h && typeof raw.h === "object" ? raw.h : {}).forEach(([key, value]) => {
    if (Object.prototype.hasOwnProperty.call(HISTORY_LIMITS, key) && Number.isFinite(value)) h[key] = value;
  });
  const c = {};
  Object.entries(raw.c && typeof raw.c === "object" ? raw.c : {}).forEach(([key, value]) => {
    if (SNAPSHOT_CREATION_KEYS.includes(key) && Array.isArray(value)) c[key] = value.filter((id) => typeof id === "string").slice(0, SNAPSHOT_IDS_MAX);
  });
  return { h, c };
}

// ---------------------------------------------------------------------------
// 【v475b】止めたときの「記録を確認して合わせる」の中身（純粋関数）
// ---------------------------------------------------------------------------
// 土台は引き継ぎの統合（js/transferMerge.js の planTransferMerge。device＝この端末、incoming＝バックアップ）。そのうえで：
//   ・称号 … B2 と同じ決まり（mergeTitlesTrusted：端末の値を土台に、バックアップにだけある称号を足す。取得日は信頼できる早い方）
//   ・プレイ履歴・プレイリスト・問題セット … この端末にだけあるもののうち、目印（synced）より前からあったものは
//     「バックアップの方で消した」とみなして戻さない。戻さなかったものは控え（保留の控え）に残す（大きすぎるときは数だけ伝える）
// 戻り値：{ entries（論理キー→書く値）, achievementsFinal: true, report: { ...planTransferMerge の report, fromCloud, keptDeletedInBackup, unknownBase } }
//   fromCloud … バックアップから足すもの（称号・履歴の件数など）
//   keptDeletedInBackup … 戻さなかったもの [{ key, label, count, held }]（held：控えに残せたか）
//   unknownBase … 目印が無く「消したかどうか」を判断できなかった（両方を残した）種類の名前
const HOLD_SIZE_LIMIT = 300000; // 控えに残す値の大きさの上限（文字数。端末の保存の空きを圧迫しないため）
const HELD_MERGE_LABELS = { playHistory: "プレイ履歴", unifiedPlayHistory: "プレイ履歴", timeAttackHistory: "プレイ履歴（タイムアタック）", playlists: "プレイリスト", customQuizPresets: "オリジナル問題" };

export function planHeldMerge(deviceEntries, cloudEntries, { synced = null, now = Date.now(), compareLyricsQuizResults = null, serverNowMs = null } = {}) {
  const device = onlyStringEntries(deviceEntries);
  const cloud = onlyStringEntries(cloudEntries);
  const base = planTransferMerge(device, cloud, { now, compareLyricsQuizResults });
  const entries = { ...base.entries };
  const snapshot = cleanSyncedSnapshot(synced);
  const keptDeletedInBackup = [];
  const unknownBase = new Set();
  const holdItems = [];

  // 称号（B2 と同じ。端末の並び・端末の取得日を土台に、バックアップにだけある称号を足す）
  const titles = mergeTitlesTrusted(device.achievements, cloud.achievements, { serverNowMs });
  if (typeof titles.raw === "string") entries.achievements = titles.raw;

  // プレイ履歴
  Object.keys(HISTORY_LIMITS).forEach((key) => {
    const deviceList = historyEntriesOf(device[key]);
    const cloudList = historyEntriesOf(cloud[key]);
    if (!deviceList || !cloudList) return; // 片方にしか無い・読めない：土台のまま（片方の値がそのまま残る）
    const cloudKeys = new Set(cloudList.map(historyEntryKey));
    const deviceOnly = deviceList.filter((e) => !cloudKeys.has(historyEntryKey(e)));
    if (deviceOnly.length === 0) return;
    if (!snapshot) {
      unknownBase.add(HELD_MERGE_LABELS[key]);
      return;
    }
    const mark = snapshot.h[key];
    if (!Number.isFinite(mark)) return; // 最後に書いたときこの種類の履歴は無かった＝全部この端末で新しくできた
    const deletedKeys = new Set(deviceOnly.filter((e) => (Number(e?.playedAt) || 0) <= mark).map(historyEntryKey));
    if (deletedKeys.size === 0) return;
    const mergedRaw = entries[key];
    const merged = historyEntriesOf(mergedRaw) ?? [];
    let value;
    try {
      value = JSON.parse(mergedRaw);
    } catch {
      return;
    }
    const nextRaw = JSON.stringify({ ...value, entries: merged.filter((e) => !deletedKeys.has(historyEntryKey(e))) });
    entries[key] = nextRaw;
    const held = mergedRaw.length <= HOLD_SIZE_LIMIT;
    if (held) holdItems.push({ key, category: "history", label: HELD_MERGE_LABELS[key], reason: "removed-in-backup", previous: mergedRaw, current: nextRaw });
    keptDeletedInBackup.push({ key, label: HELD_MERGE_LABELS[key], count: deletedKeys.size, held });
  });

  // プレイリスト・問題セット
  SNAPSHOT_CREATION_KEYS.forEach((key) => {
    const deviceList = creationListOf(device[key]);
    const cloudList = creationListOf(cloud[key]);
    if (!deviceList || !cloudList) return;
    const cloudIds = new Set(cloudList.map(creationIdOf).filter(Boolean));
    const deviceOnlyIds = deviceList.map(creationIdOf).filter((id) => id && !cloudIds.has(id));
    if (deviceOnlyIds.length === 0) return;
    if (!snapshot) {
      unknownBase.add(HELD_MERGE_LABELS[key]);
      return;
    }
    const syncedIds = new Set(snapshot.c[key] ?? []);
    const deleted = new Set(deviceOnlyIds.filter((id) => syncedIds.has(id)));
    if (deleted.size === 0) return;
    const mergedRaw = entries[key];
    let value;
    try {
      value = JSON.parse(mergedRaw);
    } catch {
      return;
    }
    const keep = (list) => list.filter((x) => !deleted.has(creationIdOf(x)));
    const nextRaw = JSON.stringify(Array.isArray(value) ? keep(value) : { ...value, presets: keep(Array.isArray(value?.presets) ? value.presets : []) });
    entries[key] = nextRaw;
    const held = mergedRaw.length <= HOLD_SIZE_LIMIT;
    if (held) holdItems.push({ key, category: "creations", label: HELD_MERGE_LABELS[key], reason: "removed-in-backup", previous: mergedRaw, current: nextRaw });
    keptDeletedInBackup.push({ key, label: HELD_MERGE_LABELS[key], count: deleted.size, held });
  });

  // 控え：引き継ぎの控え（kind "transfer-merge"）に足す。データ管理の「保留の控え」から見て、入れ替えて戻せる（js/transferHoldViewer.js）
  if (holdItems.length) {
    let holdValue = null;
    try {
      holdValue = JSON.parse(entries[HOLD_LOGICAL_KEY] ?? "null");
    } catch {
      holdValue = null;
    }
    const holds = Array.isArray(holdValue?.holds) ? holdValue.holds.slice() : [];
    const index = base.hold ? holds.findIndex((h) => h?.id === base.hold.id) : -1;
    if (index >= 0) holds[index] = { ...holds[index], items: [...(holds[index].items ?? []), ...holdItems] };
    else holds.push({ id: `transfer.${now}`, savedAt: now, kind: "transfer-merge", label: "バックアップと合わせたときにこの端末にあった値", items: holdItems, overwritten: [], confirmedAt: null });
    entries[HOLD_LOGICAL_KEY] = JSON.stringify({ ...(holdValue && typeof holdValue === "object" ? holdValue : { schemaVersion: 1 }), holds });
  }

  const before = summarizeEntries(device);
  const after = summarizeEntries(entries);
  const fromCloud = {
    titles: titles.addedFromCloud.length,
    history: Math.max(0, countAll(cloud, device)),
  };
  return {
    entries,
    achievementsFinal: true,
    report: { ...base.report, fromCloud, keptDeletedInBackup, unknownBase: [...unknownBase], before, after },
  };
}

// バックアップにだけあるプレイ履歴の件数（3種類の合計。同じ記録は1件）
function countAll(cloud, device) {
  return Object.keys(HISTORY_LIMITS).reduce((sum, key) => {
    const cloudList = historyEntriesOf(cloud[key]) ?? [];
    const deviceKeys = new Set((historyEntriesOf(device[key]) ?? []).map(historyEntryKey));
    return sum + cloudList.filter((e) => !deviceKeys.has(historyEntryKey(e))).length;
  }, 0);
}

// ---------------------------------------------------------------------------
// 【v475b】上書きの前に控えに残すもの（純粋関数）
// ---------------------------------------------------------------------------
// ［この端末の記録で上書きする］で、バックアップにだけある値が消える項目のうち、小さいもの（自己ベスト・一瞬チャレンジのクリア・
// お気に入り・設定など）を控えに残す（データ管理の「保留の控え」から入れ替えて戻せる）。プレイ履歴は大きくなるので残さない（数だけ伝える）。
// 戻り値：{ holdRaw（保存する identityMergeHold の文字列。残すものが無ければ null）, keptKeys: [キー] }
export function planOverwriteHold(deviceEntries, cloudEntries, { now = Date.now() } = {}) {
  const device = onlyStringEntries(deviceEntries);
  const cloud = onlyStringEntries(cloudEntries);
  const items = [];
  Object.keys(cloud).forEach((key) => {
    const category = classifyBackupKey(key);
    if (category === "achievements" || category === "history" || category === "hold" || key === HOLD_LOGICAL_KEY) return;
    if (cloud[key] === device[key]) return;
    if (cloud[key].length > HOLD_SIZE_LIMIT) return;
    // 自己ベスト：バックアップの方が良い記録のときだけ（この端末の方が良ければ、上書きで失われない）
    if (category.startsWith("best-") || category === "ranking-candidates") {
      const plan = planBackupMerge({ [key]: cloud[key] }, device[key] === undefined ? {} : { [key]: device[key] });
      if (!plan.keys[0]?.willChange) return;
    }
    // この端末に値が無い項目は、今の控えの画面（入れ替え）では戻せない形になるので控えに入れない
    //（上書きの説明の「消える記録」には、findCloudOnlyRecords の数として出る）
    if (typeof device[key] !== "string") return;
    items.push({ key, category, label: CATEGORY_LABELS[category] ?? "そのほか", reason: "overwritten-backup", previous: cloud[key], current: device[key] });
  });
  const swappable = items;
  if (swappable.length === 0) return { holdRaw: null, keptKeys: [] };
  let holdValue = null;
  try {
    holdValue = JSON.parse(device[HOLD_LOGICAL_KEY] ?? "null");
  } catch {
    holdValue = null;
  }
  const holds = Array.isArray(holdValue?.holds) ? holdValue.holds.slice() : [];
  holds.push({ id: `transfer.${now}`, savedAt: now, kind: "transfer-merge", label: "この端末の記録で上書きしたときのバックアップの値", items: swappable, overwritten: [], confirmedAt: null });
  return { holdRaw: JSON.stringify({ ...(holdValue && typeof holdValue === "object" ? holdValue : { schemaVersion: 1 }), holds }), keptKeys: swappable.map((item) => item.key) };
}

// ---------------------------------------------------------------------------
// 【v475b】画面に並べて比べる数（純粋関数。取得できた数だけ。推測の数は入れない）
// ---------------------------------------------------------------------------
// 戻り値：{ rows: [{ label, device, cloud }]（どちらかが数えられたものだけ）, cloudSavedAt, deviceSavedAt }
//   device・cloud は文字列（「12個」など）。その側に値が無い・読めないときは「なし」、数えられないときは null（行に「—」と出す）
export function buildHeldComparison(deviceEntries, cloudEntries, { cloudSavedAt = null, deviceSavedAt = null } = {}) {
  const d = summarizeEntries(onlyStringEntries(deviceEntries));
  const c = summarizeEntries(onlyStringEntries(cloudEntries));
  const rows = [];
  const add = (label, dv, cv, unit) => {
    if (!dv && !cv) return;
    rows.push({ label, device: dv ? `${dv}${unit}` : "なし", cloud: cv ? `${cv}${unit}` : "なし" });
  };
  add("称号", d.achievements, c.achievements, "個");
  add("プレイ履歴", d.history, c.history, "件");
  add("自己ベスト", d.bests, c.bests, "区分");
  add("お気に入り曲", d.favorites, c.favorites, "曲");
  add("プレイリスト", d.playlists, c.playlists, "件");
  add("オリジナル問題", d.presets, c.presets, "件");
  add("一瞬チャレンジのクリア", d.clears, c.clears, "件");
  return { rows, cloudSavedAt: Number.isFinite(cloudSavedAt) ? cloudSavedAt : null, deviceSavedAt: Number.isFinite(deviceSavedAt) ? deviceSavedAt : null };
}

// 本人に見せる文（純粋関数。iPhone SE の幅でも読めるよう、1行を短く。開発者の言葉〈版・印・ID〉は出さない）。
//   held：{ cloudAt（サーバーの時刻・ミリ秒。無ければ null）, cloudOnly（findCloudOnlyRecords）, titlesAdded（B2 で端末へ足した称号の数）,
//           comparison（buildHeldComparison）, mergePreview（planHeldMerge の report の要約）, overwriteKeptKeys（上書きで控えに残せる項目の数） }
export function describeHeldBackup({ cloudAt = null, cloudOnly = null, titlesAdded = 0, comparison = null, mergePreview = null, overwriteHeldCount = 0 } = {}, { formatTime = defaultFormatTime } = {}) {
  const counts = cloudOnly ?? { history: 0, bests: 0, otherLabels: [] };
  const lostLines = [];
  if (counts.history > 0) lostLines.push(`プレイ履歴 ${counts.history}件`);
  if (counts.bests > 0) lostLines.push(`自己ベスト ${counts.bests}区分（バックアップの方が良い記録）`);
  (counts.otherLabels ?? []).forEach((label) => lostLines.push(label));
  const when = Number.isFinite(cloudAt) ? `（${formatTime(cloudAt)}に保存）` : "";

  // 合わせるときの説明（実際の処理と同じ言葉で）
  const mergeNotes = ["称号・プレイ履歴・自己ベスト（良い方）・一瞬チャレンジのクリアは、両方の分を残します。"];
  if (mergePreview?.fromCloudHistory > 0) mergeNotes.push(`バックアップからプレイ履歴 ${mergePreview.fromCloudHistory}件を足します。`);
  mergeNotes.push("推しメン・苦手曲の集計など1つしか持てない値はバックアップの方にし、この端末の値は「保留の控え」に残します。");
  if (mergePreview?.deletedInBackup > 0) mergeNotes.push(`バックアップの方で消した記録（${mergePreview.deletedInBackup}件）は戻しません。`);
  if (mergePreview?.unknownBase?.length) mergeNotes.push(`${mergePreview.unknownBase.join("・")}は、消したものか分からないため両方を残します。`);

  const overwriteNotes = lostLines.length ? [`バックアップにだけある ${lostLines.join("・")} は消えます。`] : ["この端末の記録で保存します。"];
  overwriteNotes.push("称号は消えません。");
  if (overwriteHeldCount > 0) overwriteNotes.push(`自己ベスト・設定など${overwriteHeldCount}種類は、上書きの前に「保留の控え」に残します。`);
  if (counts.history > 0) overwriteNotes.push("プレイ履歴は控えに残せません。");

  return {
    title: "バックアップの方が新しいかもしれません",
    lead: `クラウドのバックアップ${when}に、この端末に無い記録があります。自動の保存を止めています（どちらも消していません）。`,
    comparison: comparison && comparison.rows?.length ? comparison : null,
    comparisonTimes: comparison
      ? [
          ...(Number.isFinite(comparison.deviceSavedAt) ? [`この端末が最後にバックアップ：${formatTime(comparison.deviceSavedAt)}`] : []),
          ...(Number.isFinite(comparison.cloudSavedAt) ? [`バックアップが最後に保存された：${formatTime(comparison.cloudSavedAt)}`] : []),
        ]
      : [],
    cloudOnlyLines: lostLines,
    titlesNote: titlesAdded > 0 ? `称号 ${titlesAdded}個は、バックアップからこの端末へ足しました（称号は消えません）。` : "称号は、どれを選んでも消えません。",
    choices: [
      { id: "merge", label: "記録を確認して合わせる（おすすめ）", note: mergeNotes.join("") },
      { id: "keep-device", label: "この端末の記録で上書きする", note: overwriteNotes.join(""), confirmLabel: "もう一度押すと上書きします" },
      { id: "later", label: "あとで決める", note: "何も書きません。決めるまで、自動の保存は止まったままです。" },
    ],
  };
}

function defaultFormatTime(ms) {
  const d = new Date(ms);
  return `${d.getMonth() + 1}月${d.getDate()}日 ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
}
