// 【v475 sync】クラウドのバックアップを「古い端末の中身で自動で上書きしない」ための部品（2027-01-02 新設・試作）。
//
// 【なぜ要るか】js/backupSync.js の自動同期は「端末が常に正本・端末→クラウドの一方向」で、payload を丸ごと置き換える。
//   そのため、持ち主の端末そのものが古い中身に戻ったとき（端末全体を古いバックアップから戻した等）、次の起動で
//   クラウドの新しい称号・履歴が古い中身で消えていた（v474 sync 係の場面6。v472 より前からの仕組み）。
// 【決まり（本人の依頼 v475 §1：案B1＋B2）】
//   B1：クラウドが「この端末が最後に書いたもの」でなければ、自動では上書きしない（止めて本人に選んでもらう）。
//       新旧は端末の時計では決めない。書くたびに payload の中へ「書いた印」（syncMeta）を入れ、端末も同じ印を覚える。
//       ・writeId … 書くたびに作る乱数（時計を使わない）。クラウドの印と端末が覚えている印が同じなら「自分が最後に書いた」
//       ・gen … クラウドの版番号（読んだクラウドの gen ＋1 で書く。画面に「第○版」と出すためだけ。判定には使わない）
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
// このファイルは Firebase・DOM に触れない。localStorage は引数で差し替えられる（tests/syncV475.test.js から直接確かめる）。

import { planBackupMerge, classifyBackupKey, CATEGORY_LABELS, HOLD_LOGICAL_KEY, HISTORY_LIMITS, historyEntryKey } from "./identityDataComparison.js";

export const SYNC_META_FIELD = "syncMeta";
export const SYNC_MARK_STORAGE_KEY = "equalLoveIntroQuiz.backupSyncMark.v1";
const DEVICE_MARK_STORAGE_KEY = "equalLoveIntroQuiz.backupDeviceMark.v1";
const OWN_WRITE_IDS_MAX = 8; // 自分が書いた印を何個まで覚えるか（同じ端末の別のタブ・返事が届かなかった書き込みの分）
const LEGACY_PREFIX = "legacy:";

// 取得日として信頼する最も古い日（このアプリの称号の仕組みが入る前の日付は、時計のずれとみなす）
export const TITLE_DATE_FLOOR_ISO = "2026-08-01T00:00:00.000Z";
// 未来の日付として扱う境目（サーバーの今の時刻より、これ以上先の日付は信頼しない）
export const TITLE_DATE_FUTURE_TOLERANCE_MS = 10 * 60 * 1000;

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
//   形：{ [backupId]: { own: [writeId…（新しい順）], pending: [writeId…], gen: 数, ack: 印 | null } }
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
  return {
    own: ids(mark?.own).slice(0, OWN_WRITE_IDS_MAX),
    pending: ids(mark?.pending).slice(0, OWN_WRITE_IDS_MAX),
    gen: Number.isFinite(mark?.gen) ? mark.gen : 0,
    ack: typeof mark?.ack === "string" ? mark.ack : null,
  };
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

// 書けた：自分の印にする
export function commitWriteId(backupId, writeId, gen, storage = globalThis.localStorage) {
  return updateMark(backupId, storage, (m) => ({
    own: [writeId, ...m.own.filter((id) => id !== writeId)],
    pending: m.pending.filter((id) => id !== writeId),
    gen: Number.isFinite(gen) ? gen : m.gen,
    ack: null,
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
  };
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
// 「信頼できる取得日」：
//   ・日付として読める ISO 文字列
//   ・TITLE_DATE_FLOOR_ISO（2026-08-01）より前ではない（称号の仕組みより前の日付は、時計が大きく遅れていた記録とみなす）
//   ・サーバーの今の時刻（serverNowMs）＋10分より後ではない（時計が進んでいた端末の、未来の日付は信頼しない）
//   serverNowMs が分からないとき（サーバーの時刻との差を読めなかった）は、未来の判定に端末の時計を使う（isServerTime: false）。
export function isTrustedTitleDate(iso, { serverNowMs = null } = {}) {
  if (typeof iso !== "string") return false;
  const time = Date.parse(iso);
  if (!Number.isFinite(time)) return false;
  if (time < Date.parse(TITLE_DATE_FLOOR_ISO)) return false;
  const now = Number.isFinite(serverNowMs) ? serverNowMs : Date.now();
  return time <= now + TITLE_DATE_FUTURE_TOLERANCE_MS;
}

// 同じ称号の2つの取得日から、残す日を選ぶ（純粋関数）。
//   両方信頼できる → 早い方／片方だけ → 信頼できる方／どちらも信頼できない → 端末の今の値のまま（変えない。端末に無ければクラウドの値）
//   （mergeTitlesTrusted では、端末に無い称号のクラウドの日付が未来なら、さらに「今」に丸める）
export function chooseTitleDate(deviceIso, cloudIso, options = {}) {
  const deviceOk = isTrustedTitleDate(deviceIso, options);
  const cloudOk = isTrustedTitleDate(cloudIso, options);
  if (deviceOk && cloudOk) return Date.parse(cloudIso) < Date.parse(deviceIso) ? cloudIso : deviceIso;
  if (deviceOk) return deviceIso;
  if (cloudOk) return cloudIso;
  return typeof deviceIso === "string" ? deviceIso : typeof cloudIso === "string" ? cloudIso : null;
}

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
  [...device.ids, ...addedFromCloud].forEach((id) => {
    const deviceIso = typeof device.at[id] === "string" ? device.at[id] : null;
    const cloudIso = typeof cloud.at[id] === "string" ? cloud.at[id] : null;
    if (!cloudIso) return; // クラウドに日付が無い：端末の値のまま
    let chosen = chooseTitleDate(deviceIso, cloudIso, options);
    // 端末に無い称号で、クラウドの日付が未来（時計が進んでいた端末の記録）：称号は足し、取得日は「今」（サーバーの時刻）に丸める。
    // 未来の日付のまま残すと、あとで正しい時計で取り直しても「最初の1回の取得日」が未来のまま固まるため（エミュレーター S7 で見つけた）
    if (!deviceIso && chosen === cloudIso && !isTrustedTitleDate(cloudIso, options) && Date.parse(cloudIso) > Date.parse(TITLE_DATE_FLOOR_ISO)) {
      chosen = new Date(Number.isFinite(options.serverNowMs) ? options.serverNowMs : Date.now()).toISOString();
    }
    if (chosen && chosen !== deviceIso) {
      mergedAt[id] = chosen;
      if (deviceIso) datesChanged.push({ id, from: deviceIso, to: chosen });
    }
  });
  if (addedFromCloud.length === 0 && datesChanged.length === 0) return unchanged;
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

// 本人に見せる文（純粋関数。iPhone SE の幅でも読めるよう、1行を短く）。
//   held：{ cloudGen, cloudAt（サーバーの時刻・ミリ秒。無ければ null）, cloudOnly（findCloudOnlyRecords）, titlesAdded（B2 で端末へ足した称号の数） }
export function describeHeldBackup({ cloudGen = 0, cloudAt = null, cloudOnly = null, titlesAdded = 0 } = {}, { formatTime = defaultFormatTime } = {}) {
  const lines = [];
  const counts = cloudOnly ?? { history: 0, bests: 0, otherLabels: [] };
  if (counts.history > 0) lines.push(`プレイ履歴 ${counts.history}件`);
  if (counts.bests > 0) lines.push(`自己ベスト ${counts.bests}種類`);
  (counts.otherLabels ?? []).forEach((label) => lines.push(label));
  const when = Number.isFinite(cloudAt) ? `（${formatTime(cloudAt)}に保存${cloudGen > 0 ? `・第${cloudGen}版` : ""}）` : cloudGen > 0 ? `（第${cloudGen}版）` : "";
  return {
    title: "バックアップの方が新しいかもしれません",
    lead: `クラウドのバックアップ${when}に、この端末に無い記録があります。自動の上書きを止めています。`,
    cloudOnlyLines: lines,
    titlesNote: titlesAdded > 0 ? `称号 ${titlesAdded}個は、バックアップからこの端末へ足しました（称号は消えません）。` : "称号は、どちらを選んでも消えません。",
    choices: [
      { id: "merge", label: "バックアップと合わせる（おすすめ）", note: "両方の記録を残します。食い違う設定はバックアップの方にし、この端末の値は控えに残します。" },
      { id: "keep-device", label: "この端末の記録で上書きする", note: "バックアップにだけある上の記録は消えます（称号は残ります）。" },
      { id: "later", label: "あとで決める", note: "決めるまで、自動のバックアップは止まったままです。" },
    ],
  };
}

function defaultFormatTime(ms) {
  const d = new Date(ms);
  return `${d.getMonth() + 1}月${d.getDate()}日 ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
}
