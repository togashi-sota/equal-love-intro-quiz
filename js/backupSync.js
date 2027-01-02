// プレイヤーデータの自動クラウドバックアップ・復旧を担当するファイル（2026-08-29新設）。
//
// 【背景】称号・プレイ履歴・自己ベスト等の「その人が積み上げてきた記録」は、すべて
// この端末のlocalStorageだけに保存されている（js/achievementProgress.js・js/history.js等）。
// 本人がブラウザのサイトデータを誤って削除する・機種変更する・PWAを入れ直す等の操作を
// すると、これらは復元不可能なまま完全に失われる。この問題に対応するため、
// 「失うと困るプレイヤー固有データ」だけを、本人が何も操作しなくてもFirebaseへ
// 自動的にバックアップし、万が一データが消えても本人（または管理者経由で）復元できる
// 仕組みを用意する。
//
// 【対象外にしたもの】音源・歌詞・コール・コールガイド（IndexedDB）は対象外。
// これらは「データパックを再インポートすれば直る」性質のもので、著作権保護の観点からも
// クラウドへ複製すべきではない（本人指示）。サウンド設定・端末固有のUIフラグ等、
// 「プレイヤー個人の記録」ではなく「この端末の使い勝手の設定」に近いものも対象外。
//
// 【設計の核心：backupIdとFirebase匿名UIDを分離する】js/firebaseClient.jsの匿名認証UIDは、
// サイトデータを削除すると失われ、次回は全くの別人として新しいUIDが発行される
// （匿名認証には「ログインし直す」手段が無いため）。そのため、UIDそのものを
// バックアップの恒久的な鍵にはできない。代わりに、プレイヤーごとに端末側で
// crypto.randomUUID()により発行する永続的な「backupId」
// （js/playerProfile.jsのgetOrCreateBackupId()参照）を、Firebase側の
// backups/{backupId}というパスの鍵として使う。backups/{backupId}の中のcurrentUidフィールドは
// 「今このbackupIdへ書き込んでよい、正式な持ち主のUID」を表し、普段は本人の現在のUIDと
// 一致している。サイトデータの消失等でUIDが変わってしまった場合は、管理者が
// 「復旧依頼」を確認したうえでcurrentUidを新しいUIDへ書き換えることで、
// 同じbackupId（＝同じプレイヤーの記録）を新しい端末へ引き継がせる
// （詳しい権限の設計はfirebase/database.rules.jsonのbackups・recoveryRequests参照）。
//
// 【安全設計：ローカルが常に正本】このファイルの通常の同期は、常にローカル→クラウドの
// 一方向だけを行う。クラウド側のデータでローカルを上書きするのは、本人が明示的に
// 「データを復旧する」を選び、管理者が復旧依頼を承認した場合だけ（restoreFromBackup()）。
// これにより、「新しい同期方式を入れた瞬間に既存ユーザーのデータが初期化された」
// という事故が構造的に起こらない（本人指示：既存ユーザーを絶対に壊さない）。
//
// 【自動同期のタイミング】称号取得・クイズ完了・自己ベスト更新・お気に入り変更・
// プロフィール変更等、プレイヤーデータが変化した直後に、呼び出し側（各データ層の
// 保存関数）からscheduleBackupSync()を呼んでもらう想定。数秒のデバウンスで
// 短時間に連続する変化を1回の書き込みにまとめ、Firebaseへの無駄な書き込みを避ける。
// 通信に失敗しても例外は投げず、ローカルの保存自体には一切影響しない
// （js/publicProfileSync.jsと同じ「失敗してもプレイ自体をブロックしない」方針）。

import {
  getActivePlayer,
  getPlayerKeyPrefix,
  getOrCreateBackupId,
  getBackupId,
  applyRestoredPlayerInfo,
  getOrCreateOwnerSecret,
  rotateOwnerSecret,
  getLastKnownUid,
  setLastKnownUid,
  setPendingUidMerge,
  getPendingOwnerSecrets,
  addPendingOwnerSecret,
  removePendingOwnerSecret,
  isOwnerSecretInVault,
  setOwnerSecretInVault,
  commitOwnerSecret,
} from "./playerProfile.js";
import { CALENDAR_FAVORITES_KEY, mergeCalendarFavoriteTexts, notifyCalendarFavoritesChanged } from "./calendarFavorites.js";
import { withStorageWarningsSuppressed } from "./storageSafety.js";
// 【v453 backup2】称号を戻すときの足し合わせ（Firebase・DOM・localStorage を読まない純粋な部品）
import { mergeRestoredAchievementsText } from "./identityDataComparison.js";
// 【2026-12-16 v453 transfer】引き継ぎ・復旧で「この端末の記録」と「引き継ぐデータ」を統合する純粋関数（DOM・Firebase に触れない）
import { planTransferMerge, summarizeEntries, hasMeaningfulLocalData, TRANSFER_MODE_MERGE, TRANSFER_MODE_REPLACE } from "./transferMerge.js";
import {
  generateOwnerSecret,
  detectUidChange,
  isValidOwnerSecret,
  planVaultOwnershipAttempts,
  buildVaultTransferClaimWrites,
} from "./backupOwnership.js";
// 【2026-12-14 v449 friends】どちらも Firebase を読み込まない純粋な部品（この順の静的 import でも、Firebase は今までどおり動的 import のまま）
import { resolveWithin } from "./asyncTimeout.js";
import { isBrowserOffline, OFFLINE_ACTION_NOTICE, NETWORK_LOAD_DEADLINE_MS } from "./networkLoadState.js";
// 【v475 sync B1・B2】クラウドが「この端末が最後に書いたもの」かを確かめる部品（Firebase・DOM に触れない）
import {
  SYNC_META_FIELD,
  generateWriteId,
  getDeviceMark,
  readSyncMark,
  addPendingWriteId,
  commitWriteId,
  removePendingWriteId,
  acknowledgeCloudToken,
  readCloudMeta,
  cloudTokenOf,
  decideCloudFreshness,
  buildSyncMeta,
  mergeTitlesTrusted,
  findCloudOnlyRecords,
  shouldHoldWrite,
  // 【v475b】同時書き込み（比べて交換の予約）・合わせる処理・比べる数
  isFreshReservation,
  buildReservationMeta,
  canReserveOver,
  buildSyncedSnapshot,
  planHeldMerge,
  planOverwriteHold,
  buildHeldComparison,
  RESERVATION_TTL_MS,
} from "./backupSyncGuard.js";

const SCHEMA_VERSION = 1;
const LOCAL_STORAGE_PREFIX = "equalLoveIntroQuiz.";
const DEBOUNCE_MS = 4000; // 短時間の連続更新をまとめる待ち時間

// 「機種変更・データ引き継ぎ」コード（2026-08-29新設）に使う文字集合。
// 数字の0/1と紛らわしいO/I/L等を除いたCrockford Base32相当（32種類）を使うことで、
// 256を32で割り切れる（256 % 32 === 0）ため、crypto.getRandomValues()の1バイトを
// そのまま「32種類のどれか」に変換しても偏りが出ない。
const TRANSFER_SECRET_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const TRANSFER_SECRET_LENGTH = 20; // 32^20 通り（約100ビット相当）で、当てずっぽうは事実上不可能
const TRANSFER_CODE_VALID_MS = 24 * 60 * 60 * 1000; // 有効期限24時間（本人指示）

// バックアップ対象にする、localStorageキーの「論理名」（"equalLoveIntroQuiz."と
// プレイヤー接頭辞を除いた部分）のパターン一覧。exactは完全一致、prefixは前方一致
// （出題数・カテゴリ・ルール等の組み合わせでキー名が動的に変わるもの用）。
// ここに無いキー（音源・歌詞・コール・サウンド設定・端末固有のUIフラグ等）は対象外。
// 【一覧の出典】docs/data-backup-investigation-2026-08-29.mdのローカル保存データ調査結果。
const BACKUP_KEY_EXACT_NAMES = [
  "achievements", // 称号の取得状況・取得日（js/achievementProgress.js）
  "playHistory", // 通常イントロクイズの履歴（js/history.js）
  "unifiedPlayHistory", // その他モードの統一履歴（js/playHistory.js）
  "timeAttackHistory", // タイムアタック履歴（js/timeAttackHistory.js）
  "weakSongStats", // 苦手曲判定用データ（イントロ専用、js/weakSongStats.js。2026-08-30改訂：シャッフル分をshuffleWeakSongStatsへ分離）
  "shuffleWeakSongStats", // 苦手曲判定用データ（シャッフル〈ランダム再生〉専用、js/shuffleWeakSongStats.js。2026-08-30新設）
  "outroWeakSongStats", // 苦手曲判定用データ（アウトロ専用、js/outroWeakSongStats.js。2026-08-30新設）
  "lyricsQuizWeakSongStats", // 苦手曲判定用データ（歌詞クイズ専用、js/lyricsQuizWeakSongStats.js）
  "instantChallengeWeakSongStats", // 苦手曲判定用データ（一瞬チャレンジ専用、js/instantChallengeWeakSongStats.js。2026-08-30追加）
  "instantChallengeClears", // 一瞬チャレンジのクリア済み条件（js/instantChallengeClearStore.js。2026-08-30追加）
  "rankingCandidateBest", // ランキング参加条件を満たした自己ベスト（js/rankingCandidateStore.js）
  "oshiMembers", // 推しメン・最推し（js/oshiMembers.js）
  "favoriteSongs", // お気に入り曲（js/favoriteSongs.js）
  "favoriteSongsLog", // 【v455 merge4】お気に入りを足した・外した時刻（js/favoriteSongsLog.js。統合で外した曲を戻さないため。古い版のアプリは読まない）
  "playlists", // 自作プレイリスト（js/playlists.js）
  "pickedSongs", // 【2026-11-01 r8-music2・本人の決定】「曲を選んで再生」で選んだ曲（js/songPickSelection.js。お気に入り・プレイリストと同じ扱い）
  "publicProfile.enabled", // 「みんなのプロフィール」公開設定（js/publicProfilePayloads.js）
  "customQuizPresets", // オリジナル問題作成モードのプリセット（js/customQuizPresets.js、2026-08-29よりプレイヤー単位）
  "titles.equalLoveKaiden", // 旧バージョンの称号進捗（js/achievementProgress.jsが読み取り専用で保持）
  "identityMergeHold", // 【2026-10-28追加】「以前のあなた／現在のあなた」の整理で保留した値・以前の値の控え（js/identityMergeRunner.js。本人が確認するまで消さない）
];
const BACKUP_KEY_PREFIXES = [
  "highScore.", // 通常イントロクイズのハイスコア（js/highscore.js）
  "normalQuizTimeBest.", // 通常イントロクイズの合計思考タイム自己ベスト（js/normalQuizTimeScore.js）
  "outroQuizTimeBest.", // アウトロクイズ（通常導線）の合計思考タイム自己ベスト（js/outroQuizTimeScore.js。2026-08-30新設）
  "timeAttackBest.", // タイムアタック自己ベスト（js/timeAttackScore.js）
  "timeAttackBestReach.", // LOVE連チャンの最高到達記録（js/timeAttackScore.js）
  "randomPlaybackBest.", // ランダム再生クイズ自己ベスト（js/randomPlaybackScore.js）
  "randomPlaybackBestReach.", // ランダム再生版LOVE連チャンの最高到達記録（js/randomPlaybackScore.js）
  "lyricsQuizBest.", // 歌詞クイズ自己ベスト（js/lyricsQuizScore.js）
  "titles.perfect.", // 旧バージョンの称号進捗（js/achievementProgress.jsが読み取り専用で保持）
];

// 【2026-12-08 v444 data-safety】端末に1つだけのデータ（プレイヤーごとに分けていないキー）で、バックアップ・引き継ぎに入れるもの。
// 論理名 → 端末のキー。集めるときは今のプレイヤーが誰でも端末のキーから読み、戻すときは端末のキーへ「足し合わせる」（上書きしない）。
// ・calendarFavorites.v1：＝LOVEカレンダーの「気になる予定」（☆。js/calendarFavorites.js）
// 古い版のアプリがこのバックアップを戻したとき：知らないキーとして「今のプレイヤーの接頭辞＋calendarFavorites.v1」に書く。
//   いつものプレイヤー（接頭辞なし）なら☆のキーそのもの（同じ形 v1 なので読める。足し合わせではなく置き換え）、
//   ほかのプレイヤーなら使われないキーが1つ増えるだけ（どちらも壊れない）。
export const BACKUP_DEVICE_KEYS = Object.freeze({
  "calendarFavorites.v1": CALENDAR_FAVORITES_KEY,
});
const DEVICE_KEY_MERGERS = Object.freeze({
  "calendarFavorites.v1": (current, incoming) => mergeCalendarFavoriteTexts(current, incoming).text,
});

export function isBackupWorthyLogicalKey(logicalKey) {
  if (BACKUP_KEY_EXACT_NAMES.includes(logicalKey)) return true;
  return BACKUP_KEY_PREFIXES.some((prefix) => logicalKey.startsWith(prefix));
}

// 【重要】Firebase Realtime Databaseのキー名には "." "#" "$" "/" "[" "]" を使えない
// （使うとFirebase SDKがエラーを投げる）。一方、このアプリのlocalStorageキー名の多くは
// "highScore.5.all"のようにドットを区切りとして使っているため、そのままではFirebaseへ
// 保存できない。Firebaseとやり取りする直前・直後（performSync()・restoreFromBackup()）
// だけで、ドットを"~"（Firebaseのキーとして使用可能な文字）へ一時的に変換する。
// ローカル側（collectLocalBackupEntries()・buildBackupPayload()・テスト）は、
// 今までどおり本来のキー名（ドット区切り）のまま扱えるようにするため、
// この変換はFirebase入出力の境界だけに閉じ込めている。
function encodeKeyForFirebase(logicalKey) {
  return logicalKey.replace(/\./g, "~");
}
function decodeKeyFromFirebase(firebaseKey) {
  return firebaseKey.replace(/~/g, ".");
}

// 現在アクティブなプレイヤーの接頭辞配下にある、バックアップ対象のlocalStorageキーだけを
// { 論理キー名: 生の文字列値 } の形で集める。中身はJSON.parseし直さず、保存されている
// 文字列のまま持ち回る（各モジュールの内部形式を二重に理解する必要をなくし、
// 将来どこかのモジュールが保存形式を変えても、このファイルを直す必要が無いようにするため）。
export function collectLocalBackupEntries() {
  const prefix = getPlayerKeyPrefix();
  const fullPrefix = `${LOCAL_STORAGE_PREFIX}${prefix}`;
  const entries = {};

  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (!key || !key.startsWith(fullPrefix)) continue;

    const logicalKey = key.slice(fullPrefix.length);
    // プレイヤー接頭辞が空文字列（デフォルトプレイヤー）の場合、"player.xxx."で始まる
    // 「他のプレイヤー専用のキー」まで拾ってしまわないようにする。
    if (prefix === "" && logicalKey.startsWith("player.")) continue;
    if (!isBackupWorthyLogicalKey(logicalKey)) continue;

    const value = localStorage.getItem(key);
    if (value !== null) entries[logicalKey] = value;
  }

  // 【v444】端末に1つだけのデータ（☆など）。中身が空（☆が0件）なら入れない（前と同じ中身＝余計な書き込みを増やさない）
  for (const [logicalKey, storageKey] of Object.entries(BACKUP_DEVICE_KEYS)) {
    const value = localStorage.getItem(storageKey);
    if (value !== null && !isEmptyDeviceValue(logicalKey, value)) entries[logicalKey] = value;
    else delete entries[logicalKey];
  }

  return entries;
}

function isEmptyDeviceValue(logicalKey, value) {
  if (logicalKey !== "calendarFavorites.v1") return false;
  try {
    const parsed = JSON.parse(value);
    return !Array.isArray(parsed?.items) || parsed.items.length === 0;
  } catch {
    return true; // 壊れた中身は送らない（端末の値は消さない）
  }
}

// 現在のローカルデータから、Firebaseへ送るバックアップの中身（payload）を組み立てる。
// DOM・Firebaseには一切触れない（テストしやすくするための純粋寄りの関数）。
export function buildBackupPayload() {
  const player = getActivePlayer();
  const entries = collectLocalBackupEntries();

  let achievementCount = 0;
  try {
    const parsed = JSON.parse(entries.achievements ?? "{}");
    achievementCount = Array.isArray(parsed.unlockedAchievementIds) ? parsed.unlockedAchievementIds.length : 0;
  } catch {
    achievementCount = 0;
  }

  let oshiMemberId = null;
  try {
    const parsed = JSON.parse(entries.oshiMembers ?? "{}");
    oshiMemberId = typeof parsed.mostOshiMemberId === "string" ? parsed.mostOshiMemberId : null;
  } catch {
    oshiMemberId = null;
  }

  return {
    schemaVersion: SCHEMA_VERSION,
    displayName: player.playerName || null,
    oshiMemberId,
    achievementCount,
    entries,
  };
}

// entriesの内容だけを比較するための、順序に依存しない軽量な指紋文字列を作る
// （前回と全く同じ内容ならFirebaseへ書き込まない、という重複排除に使う。
// js/publicProfileSync.jsのlastSyncedPayloadJsonと同じ考え方）。
function fingerprintPayload(payload) {
  const sortedEntries = Object.keys(payload.entries)
    .sort()
    .map((key) => `${key}=${payload.entries[key]}`)
    .join("\n");
  return `${payload.displayName}|${payload.oshiMemberId}|${sortedEntries}`;
}

let lastSyncedFingerprint = null;
let debounceTimer = null;
let pendingResyncNeeded = false;

// 実際にFirebaseへ書き込む（内部専用）。認証待ち・通信失敗はすべてここで吸収し、
// 呼び出し側を絶対にブロックしない。失敗時はpendingResyncNeededを立てて、
// 次回のscheduleBackupSync()呼び出しで再試行されるようにする。
// 【2026-09-15追加：Firebase Rules 未公開時のための互換フォールバック】
// ownerSecret・previousUids（js/backupOwnership.js参照）は、firebase/database.rules.json の
// 対応ルールが本番へ公開されて初めて受け付けられる。万一「コードは新しいがRulesは古い」状態で
// 動いた場合、新しいフィールドを含む書き込みは PERMISSION_DENIED になるため、
// その場合は従来どおりのフィールドだけで書き直す（バックアップ自体は止めない）。
// 一度検知したら、このセッション中は最初から従来形式で書く（無駄な失敗を繰り返さない）。
let legacyRulesDetected = false;
// 【2026-10-29追加】ownerSecret の新しい置き場所（backupSecrets）を受け付ける Rules（v2.1）が公開されているか。
// 新しい置き場所への書き込みが全部拒否され、従来の書き込みが通った＝まだ公開されていない、と判断し、
// このセッション中は新しい置き場所を試さない（無駄な失敗を繰り返さない）。次の起動でもう一度試す。
let vaultRulesUnavailable = false;
// 【2026-10-31追加】この起動でクラウドの previousUids を読み直したか（読み取りは起動ごとに1回まで）
let cloudPreviousUidsRecheckedThisSession = false;

// 新しい置き場所への書き込み計画を、通るまで順に試す（js/backupOwnership.js の planVaultOwnershipAttempts）。
// 作り直す秘密は、書く前に「確定を見届けていない秘密」として端末に控え、拒否されたら控えから消す
// （拒否＝書かれていない。通信エラーのときは書かれたか分からないので控えを残し、次回の証明の候補にする）。
async function tryVaultOwnershipAttempts(playerId, vaultAttempts, { database, ref, update }) {
  for (const attempt of vaultAttempts) {
    const isNewSecret = attempt.newOwnerSecret !== getOrCreateOwnerSecret(playerId, generateOwnerSecret);
    if (isNewSecret) addPendingOwnerSecret(playerId, attempt.newOwnerSecret);
    try {
      await update(ref(database), attempt.writes);
      commitOwnerSecret(playerId, attempt.newOwnerSecret, { inVault: true });
      return attempt;
    } catch (error) {
      if (isNewSecret && isPermissionDenied(error)) removePendingOwnerSecret(playerId, attempt.newOwnerSecret);
      if (!isPermissionDenied(error)) throw error;
    }
  }
  return null;
}

function isPermissionDenied(error) {
  const code = error?.code ?? "";
  const message = error?.message ?? "";
  return /PERMISSION_DENIED|permission_denied|permission-denied/i.test(`${code} ${message}`);
}

// UIDが変わっていた場合に「前の持ち主のUID」を求める。
// ①前回同期成功時のUID（lastKnownUid）と今のUIDが違えば、それが旧UID。
// ②lastKnownUid がまだ無い（この機能の導入前から使っている端末の初回同期）場合だけ、
//   クラウド側の currentUid を1回読んで比べる。読めるのは「現在の持ち主」か「管理者」だけ
//   （Rules）なので、持ち主なら同じUIDが返り（＝変化なし）、管理者は自分のUID変更後に
//   管理者権限を復旧したケースで旧UIDを知ることができる。一般ユーザーで既にUIDが変わって
//   いる場合は読めない（PERMISSION_DENIED）ため null＝旧UID不明として扱う。
async function resolvePreviousUid(playerId, uid, backupId, { database, ref, get }) {
  const lastKnownUid = getLastKnownUid(playerId);
  const detection = detectUidChange(lastKnownUid, uid);
  if (detection.changed) return detection.previousUid;
  if (lastKnownUid !== null) return null;
  try {
    const snapshot = await get(ref(database, `backups/${backupId}/currentUid`));
    const cloudUid = snapshot.val();
    if (typeof cloudUid === "string" && cloudUid && cloudUid !== uid) return cloudUid;
  } catch {
    // 読めない＝自分が持ち主ではない（または未作成）。旧UIDは不明のまま進める。
  }
  return null;
}

// 【2026-09-22改訂：同期結果を返す】js/identityBootstrap.js（起動時の「本人確認の関門」）が、
// この同期の結果で「クラウドへ自己ベスト等を再送信してよいか」を決めるため、結果を返すようにした。
//   { status: "synced" | "claimed" | "denied" | "no-change" | "no-auth" | "error", previousUid }
//   synced   … 持ち主として書けた（UID変更なし、または新規作成）
//   claimed  … ownerSecret による所有権の回復に成功した（UIDが変わっていた）
//   denied   … 持ち主でも claim でも書けなかった（＝このバックアップの持ち主確認が取れていない。
//              旧UIDが Firebase 側で消えた pre-v329 端末など）
//   no-change… 前回と内容が同じで書かなかった（前回の結果を引き継ぐ）
//   error    … 通信エラー等（次回再試行）
// 既存の呼び出し側（scheduleBackupSync／syncNow）は戻り値を使わなくても動作が変わらない。
let lastSyncResult = { status: "no-change", previousUid: null };

// ---------------------------------------------------------------------------
// 【2026-10-30追加・ホーム案F】バックアップの状態を「画面に出すため」だけに読む口（読むだけ）。
// 同期・書き込みの処理（performSyncCore）は変えない。結果を横から覚えておくだけにする。
// ・displayResult：この起動中に最後に返った同期の結果（まだ1回も無ければ null）
// ・lastSuccessAt：この端末で「本当に書き込めた」最後の時刻。synced／claimed を、前回と同じ内容で
//   書かずに済ませた場合（no-change の早い戻り）と区別し、本当に書いたときだけ localStorage に1つ保存する。
//   プレイヤーごとに分ける（別のプレイヤーの成功時刻を出さないため）。バックアップの対象のキーではない。
// 仕様：tools/prototype-renewal-2026-10-30/backup-status-spec.md
const BACKUP_LAST_SUCCESS_STORAGE_KEY = `${LOCAL_STORAGE_PREFIX}backupLastSuccessAt`;
let displayResult = null;
const backupStatusListeners = new Set();

function readLastSuccessMap() {
  try {
    const value = JSON.parse(localStorage.getItem(BACKUP_LAST_SUCCESS_STORAGE_KEY) ?? "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

function recordSyncResultForDisplay(result, wroteNow, playerId, now = Date.now()) {
  displayResult = result?.status ?? null;
  if (wroteNow && (displayResult === "synced" || displayResult === "claimed") && playerId) {
    try {
      const map = readLastSuccessMap();
      map[playerId] = now;
      localStorage.setItem(BACKUP_LAST_SUCCESS_STORAGE_KEY, JSON.stringify(map));
    } catch {
      // 保存できなくても同期そのものには影響しない（表示が「まだ確認していません」になるだけ）
    }
  }
  backupStatusListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // 表示側の失敗で同期を止めない
    }
  });
}

// 画面（ホーム・設定）に出すための状態。{ result, lastSuccessAt, checkedThisSession }
//   result：この起動中に最後に返った結果（"synced" | "claimed" | "denied" | "no-change" | "no-auth" | "error" | null）
//   lastSuccessAt：今のプレイヤーで最後に本当に書き込めた時刻（ミリ秒）。無ければ null
//   checkedThisSession：この起動中に同期の結果が1回でも返ったか
export function getBackupStatusForDisplay() {
  let playerId = null;
  try {
    playerId = getActivePlayer()?.playerId ?? null;
  } catch {
    playerId = null;
  }
  const at = playerId ? readLastSuccessMap()[playerId] : null;
  return {
    result: displayResult,
    lastSuccessAt: typeof at === "number" && Number.isFinite(at) ? at : null,
    checkedThisSession: displayResult !== null,
  };
}

// 状態が変わったら知らせてほしい画面用（戻り値の関数で購読をやめる）
export function onBackupStatusChange(listener) {
  backupStatusListeners.add(listener);
  return () => backupStatusListeners.delete(listener);
}

// テスト用：表示用の状態だけを、同期を動かさずに入れる（本物の同期・書き込みは呼ばない）
export function recordSyncResultForDisplayForTest(result, wroteNow, playerId, now) {
  recordSyncResultForDisplay(result, wroteNow, playerId, now);
}
export function resetBackupDisplayStateForTest() {
  displayResult = null;
}

// ---------------------------------------------------------------------------
// 【v475 sync B1・B2】書く前の確認（クラウドの方が新しいときは、古い端末の中身で自動の上書きをしない）
// ---------------------------------------------------------------------------
// heldInfo：止めている間の情報（画面に出す・本人が選ぶため）。この起動の間だけメモリに持つ（端末には保存しない。
//   次の起動でもう一度確かめる＝クラウドの印を読み直すので、止めた理由が古いまま残らない）
let heldInfo = null;
const HELD_STATUS = "held";
// 【v475b】止めたときに読んだバックアップの中身（この起動の間だけメモリに持つ。画面には数と分類の名前しか出さない）。
//   ［この端末の記録で上書きする］の前に、消える値を控えに残すため（planOverwriteHold）
let heldCloudEntries = null;
// 止めたときの「合わせる」（restoreFromBackup の mode。引き継ぎの "merge" とは別：planHeldMerge を使う）
const HELD_MERGE_MODE = "held-merge";
const HOLD_LOGICAL_KEY_FOR_SYNC = "identityMergeHold";
// 【v475b・同時書き込み】別の端末が書いている途中（予約）を見たときの、もう一度試すまでの時間
const BUSY_RETRY_MS = 20 * 1000;
let busyRetryTimer = null;

// 読み込みが Rules で断られたか（SDK の get() は書き込みと違い "Permission denied" という文で失敗する）
function isReadPermissionDenied(error) {
  return isPermissionDenied(error) || /permission denied/i.test(`${error?.code ?? ""} ${error?.message ?? ""}`);
}

function decodeCloudEntries(payloadValue) {
  const entries = {};
  Object.entries(payloadValue && typeof payloadValue === "object" ? payloadValue : {}).forEach(([firebaseKey, value]) => {
    if (typeof value === "string") entries[decodeKeyFromFirebase(firebaseKey)] = value;
  });
  return entries;
}

// サーバーの今の時刻（ミリ秒）。Firebase が知っている端末の時計とのずれ（.info/serverTimeOffset。通信は増えない）から求める。
// 読めなければ null（称号の取得日の「未来か」の判定は端末の時計になる）
async function readServerNowMs(database) {
  try {
    const { ref, onValue } = await import("https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js");
    const offset = await resolveWithin(
      new Promise((resolve) => {
        onValue(ref(database, ".info/serverTimeOffset"), (snap) => resolve(snap.val()), () => resolve(null), { onlyOnce: true });
      }),
      1500,
      null,
    );
    return Number.isFinite(offset) ? Date.now() + offset : null;
  } catch {
    return null;
  }
}

// 戻り値 kind：
//   "write"       … 書いてよい（cloudGen：クラウドの今の版番号・expectedWriteId：確かめたときのクラウドの writeId。印が無ければ null）
//   "busy"        … 【v475b】別の端末が今まさに書いている途中（予約の印）→ 今回は書かない（少しあとで確かめ直す）
//   "not-owner"   … クラウドを読めない＝まだ無い、または持ち主ではない（今までの道へ：新規作成・claim・denied）
//   "read-failed" … 一時的に読めなかった（通信・時間切れ）→ 今回は書かない（次の同期で確かめ直す）
//   "hold"        … クラウドの方が新しい記録を持つ → 書かない（heldInfo に理由を残す）
async function checkCloudBeforeWrite({ database, ref, get, backupId }) {
  const mark = readSyncMark(backupId);
  const read = (path) => get(ref(database, `backups/${backupId}/${path}`));
  let snaps;
  try {
    snaps = await resolveWithin(Promise.all([read(`payload/${SYNC_META_FIELD}`), read("updatedAt")]), NETWORK_LOAD_DEADLINE_MS, null);
  } catch (error) {
    if (isReadPermissionDenied(error)) return { kind: "not-owner", cloudGen: mark?.gen ?? 0 };
    return { kind: "read-failed", error };
  }
  if (!snaps) return { kind: "read-failed" };
  const cloudMeta = readCloudMeta(snaps[0].val());
  const cloudUpdatedAt = snaps[1].val();
  const verdict = decideCloudFreshness({ cloudMeta, cloudUpdatedAt, mark });
  const expectedWriteId = cloudMeta?.writeId ?? null;
  if (verdict.decision === "same") {
    heldInfo = null;
    heldCloudEntries = null;
    return { kind: "write", cloudGen: verdict.cloudGen, expectedWriteId };
  }
  // 止めている最中で、クラウドも変わっていない：もう一度 payload 全体を読まずに止めたままにする
  if (heldInfo && heldInfo.backupId === backupId && heldInfo.token === verdict.token) return { kind: "hold" };
  // 【v475b】別の端末が書いている途中（予約を置いて、まだ payload を書き終えていない）：今の payload は古いかもしれないので比べない
  const serverNowMs = await readServerNowMs(database);
  if (isFreshReservation(cloudMeta, serverNowMs)) return { kind: "busy" };

  // クラウドがこの端末の知らない書き込み：payload 全体を1回読み、称号だけ足し（B2）、止めるか決める（B1）
  let payloadSnap;
  try {
    payloadSnap = await resolveWithin(read("payload"), NETWORK_LOAD_DEADLINE_MS, null);
  } catch (error) {
    if (isReadPermissionDenied(error)) return { kind: "not-owner", cloudGen: mark?.gen ?? 0 };
    return { kind: "read-failed", error };
  }
  if (!payloadSnap) return { kind: "read-failed" };
  const cloudEntries = decodeCloudEntries(payloadSnap.val());

  // B2：称号は端末へ足す（和集合・取得日は信頼できる記録の早い方）。称号を消すことは無い
  let titlesAdded = 0;
  const localBefore = collectLocalBackupEntries();
  const titles = mergeTitlesTrusted(localBefore.achievements, cloudEntries.achievements, { serverNowMs });
  if (titles.changed) {
    try {
      localStorage.setItem(`${LOCAL_STORAGE_PREFIX}${getPlayerKeyPrefix()}achievements`, titles.raw);
      titlesAdded = titles.addedFromCloud.length;
    } catch {
      // 保存できなくても、クラウドの称号は上書きしない（下で止める）
      return holdWith({ backupId, verdict, cloudUpdatedAt, cloudMeta, cloudEntries, localEntries: localBefore, mark, serverNowMs, cloudOnly: findCloudOnlyRecords(cloudEntries, localBefore), titlesAdded: 0, titleSaveFailed: true });
    }
  }

  const localAfter = collectLocalBackupEntries();
  const cloudOnly = findCloudOnlyRecords(cloudEntries, localAfter);
  if (shouldHoldWrite(verdict.decision, cloudOnly)) return holdWith({ backupId, verdict, cloudUpdatedAt, cloudMeta, cloudEntries, localEntries: localAfter, mark, serverNowMs, cloudOnly, titlesAdded });
  heldInfo = null;
  heldCloudEntries = null;
  return { kind: "write", cloudGen: verdict.cloudGen, expectedWriteId, titlesAdded, localChanged: titles.changed };
}

function holdWith({ backupId, verdict, cloudUpdatedAt, cloudMeta = null, cloudEntries = {}, localEntries = {}, mark = null, serverNowMs = null, cloudOnly, titlesAdded, titleSaveFailed = false }) {
  // 【v475b】画面に並べる数（取得できた数だけ）と、「合わせる」「上書き」を選んだときに何が起きるかの下見（書かない）
  const cloudSavedAt = Number.isFinite(cloudMeta?.at) ? cloudMeta.at : Number.isFinite(cloudUpdatedAt) ? cloudUpdatedAt : null;
  let deviceSavedAt = null;
  try {
    const playerId = getActivePlayer()?.playerId;
    const value = readLastSuccessMap()[playerId];
    deviceSavedAt = Number.isFinite(value) ? value : null;
  } catch {
    deviceSavedAt = null;
  }
  let mergePreview = null;
  try {
    const preview = planHeldMerge(localEntries, cloudEntries, { synced: mark?.synced ?? null, serverNowMs });
    mergePreview = {
      fromCloudHistory: preview.report.fromCloud.history,
      deletedInBackup: preview.report.keptDeletedInBackup.reduce((sum, item) => sum + item.count, 0),
      unknownBase: preview.report.unknownBase,
    };
  } catch {
    mergePreview = null; // 下見できなくても止めることは変えない（画面の説明が短くなるだけ）
  }
  let overwriteHeldCount = 0;
  try {
    overwriteHeldCount = planOverwriteHold(localEntries, cloudEntries).keptKeys.length;
  } catch {
    overwriteHeldCount = 0;
  }
  heldCloudEntries = cloudEntries;
  heldInfo = {
    backupId,
    token: verdict.token,
    decision: verdict.decision,
    cloudGen: verdict.cloudGen,
    cloudAt: cloudSavedAt,
    cloudOnly,
    titlesAdded,
    titleSaveFailed,
    comparison: buildHeldComparison(localEntries, cloudEntries, { cloudSavedAt, deviceSavedAt }),
    mergePreview,
    overwriteHeldCount,
    dismissed: false,
  };
  return { kind: "hold" };
}

// 【v475b・同時書き込み（S8）】書く直前に、クラウドの syncMeta だけを「比べて交換」（runTransaction）で予約する。
//   確かめたとき（checkCloudBeforeWrite）から今までに、別の端末（同じ持ち主の別の中身・別のタブ・古い版のアプリ）が書いていたら、
//   交換は断られる（Firebase のサーバーが、今の値と比べてから書く）。断られたら、この端末の古い中身では書かない。
//   【なぜ syncMeta だけか】v2.2 の Rules のまま使える一番小さい場所のため（エミュレーターの調査：
//     backups/{id} 全体の交換は previousUids の検査に当たって断られる、payload 全体の交換は毎回 payload 全体〈最大で約1.4MB〉を読む）。
//   【流れ】①印を聞き始める（交換の1回目から本当の値で比べるため）→ ②交換（期待どおりなら予約の印に）→ ③聞くのをやめる
//   戻り値 kind："reserved"（予約できた）／"changed"（確かめたあとに誰かが書いた）／"denied"（Rules で断られた）／"failed"（通信・時間切れ）
async function reserveCloudWrite({ database, backupId, expectedWriteId, reservation }) {
  let unsubscribe = null;
  try {
    const { ref, onValue, runTransaction } = await import("https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js");
    const metaRef = ref(database, `backups/${backupId}/payload/${SYNC_META_FIELD}`);
    const listened = await resolveWithin(
      new Promise((resolve, reject) => {
        unsubscribe = onValue(metaRef, () => resolve(true), (error) => reject(error));
      }),
      NETWORK_LOAD_DEADLINE_MS,
      null,
    );
    if (!listened) return { kind: "failed" };
    const result = await resolveWithin(
      runTransaction(metaRef, (current) => (canReserveOver(current, expectedWriteId) ? reservation : undefined), { applyLocally: false }),
      NETWORK_LOAD_DEADLINE_MS,
      null,
    );
    if (!result) return { kind: "failed" };
    return { kind: result.committed ? "reserved" : "changed" };
  } catch (error) {
    if (isReadPermissionDenied(error)) return { kind: "denied" };
    return { kind: "failed", error };
  } finally {
    try {
      unsubscribe?.();
    } catch {
      // 聞くのをやめられなくても同期は続ける
    }
  }
}

function scheduleBusyRetry() {
  if (busyRetryTimer !== null) return;
  busyRetryTimer = setTimeout(() => {
    busyRetryTimer = null;
    if (pendingResyncNeeded && lastSyncResult.status !== HELD_STATUS) scheduleBackupSync();
  }, BUSY_RETRY_MS);
}

// 画面用：止めている理由（止めていなければ null）。中身は数と分類の名前だけ（記録の中身そのものは入れない）
export function getHeldBackupInfo() {
  return heldInfo ? { ...heldInfo, cloudOnly: { ...heldInfo.cloudOnly } } : null;
}

// 本人が選んだとき（js/backupHoldDialog.js から呼ぶ）。choice："merge" | "keep-device" | "later"
//   merge       … 今ある引き継ぎの統合（restoreFromBackup の merge＝js/transferMerge.js）でクラウドと合わせ、そのあと同期する。
//                 秘密（ownerSecret）は作り直さない（同じ持ち主の同じ端末のため）
//   keep-device … 今のクラウドの印を「分かっている」にして、この端末の中身で書く（称号は B2 で足してあるので消えない）
//   later       … 何も書かない。この起動の間は、案内を自動では出し直さない（ホームの注意の帯は残る）
// 【v475b】
//   ・今のプレイヤーのバックアップでなければ何もしない（プレイヤーを切り替えたあとに、別のプレイヤーの記録を混ぜない）
//   ・merge は、止めたときに見せたバックアップ（同じ印）のときだけ合わせる。そのあとにバックアップが変わっていたら合わせずに、
//     もう一度確かめる（画面の数と違う中身を合わせない）。中身は planHeldMerge（バックアップの方で消した記録は戻さない）
//   ・keep-device は、止めたときに見せたバックアップだけを上書きする（書く直前の「比べて交換」で、そのあとの書き込みがあれば断られ、
//     また止まる）。上書きの前に、消える値のうち小さいもの（自己ベスト・設定など）を「保留の控え」に残す（planOverwriteHold）
const HELD_CHANGED_REASON = "バックアップがそのあとで変わりました。もう一度、内容を確かめてから選んでください。";
export async function resolveHeldBackup(choice) {
  const info = heldInfo;
  if (!info) return { ok: true, status: lastSyncResult.status };
  let activeBackupId = null;
  try {
    activeBackupId = getBackupId(getActivePlayer().playerId);
  } catch {
    activeBackupId = null;
  }
  if (activeBackupId !== info.backupId) {
    heldInfo = null;
    heldCloudEntries = null;
    return { ok: false, status: lastSyncResult.status, reason: "プレイヤーが切り替わったため、選べませんでした。ホームから開き直してください。" };
  }
  if (choice === "later") {
    info.dismissed = true;
    return { ok: true, status: HELD_STATUS };
  }
  if (choice === "keep-device") {
    // 上書きの前の控え（書けなければ上書きしない＝控えを約束した値を黙って消さない）
    if (heldCloudEntries) {
      const { holdRaw } = planOverwriteHold(collectLocalBackupEntries(), heldCloudEntries);
      if (holdRaw) {
        try {
          localStorage.setItem(`${LOCAL_STORAGE_PREFIX}${getPlayerKeyPrefix()}${HOLD_LOGICAL_KEY_FOR_SYNC}`, holdRaw);
        } catch {
          return { ok: false, status: HELD_STATUS, reason: "この端末の保存の空きが足りないため、上書きの前の控えを残せませんでした。何も変えていません。" };
        }
      }
    }
    acknowledgeCloudToken(info.backupId, info.token);
    heldInfo = null;
    heldCloudEntries = null;
    lastSyncedFingerprint = null;
    const result = await syncBackupOwnership();
    if (result.status === HELD_STATUS) return { ok: false, status: HELD_STATUS, reason: HELD_CHANGED_REASON };
    return { ok: result.status === "synced" || result.status === "claimed", status: result.status };
  }
  if (choice === "merge") {
    const player = getActivePlayer();
    const mark = readSyncMark(info.backupId);
    const result = await restoreFromBackup(info.backupId, {
      keepOwnerSecret: true,
      ownerSecretInVault: isOwnerSecretInVault(player.playerId),
      mode: HELD_MERGE_MODE,
      expectedToken: info.token,
      synced: mark?.synced ?? null,
    });
    if (result.ok) {
      heldInfo = null;
      heldCloudEntries = null;
    } else if (result.failure === "changed") {
      // 止めたあとにバックアップが変わった：止めた理由を捨てて、次の同期でもう一度確かめる（新しい中身でまた止まる）
      heldInfo = null;
      heldCloudEntries = null;
      pendingResyncNeeded = true;
      lastSyncedFingerprint = null;
      await syncBackupOwnership();
      return { ok: false, failure: "changed", status: lastSyncResult.status, reason: HELD_CHANGED_REASON };
    }
    return { ...result, status: lastSyncResult.status };
  }
  return { ok: false, status: HELD_STATUS };
}

async function performSync() {
  // 「前回と同じ内容なので書かなかった」ときは、前回の結果の入れ物（lastSyncResult）がそのまま返る。
  // 本当に書いたときは新しい入れ物が作られる。この違いで「本当に書き込めた時刻」だけを残す。
  const before = lastSyncResult;
  let playerId = null;
  try {
    playerId = getActivePlayer()?.playerId ?? null;
  } catch {
    playerId = null;
  }
  const result = await performSyncCore();
  recordSyncResultForDisplay(result, result !== before, playerId);
  return result;
}

async function performSyncCore() {
  const player = getActivePlayer();
  const payload = buildBackupPayload();
  const fingerprint = fingerprintPayload(payload);
  if (fingerprint === lastSyncedFingerprint && !pendingResyncNeeded) return lastSyncResult;

  try {
    const { database, authReady, getCurrentUid } = await import("./firebaseClient.js");
    const { ref, get, update, serverTimestamp } = await import(
      "https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js"
    );
    await authReady;
    const uid = getCurrentUid();
    if (!uid) return { status: "no-auth", previousUid: null };

    const backupId = getOrCreateBackupId(player.playerId);
    if (!backupId) return { status: "error", previousUid: null };
    const lastKnownUidBeforeSync = getLastKnownUid(player.playerId);

    // 【v475 sync B1・B2】書く前に、クラウドが「この端末が最後に書いたもの」かを確かめる
    let guard = await checkCloudBeforeWrite({ database, ref, get, backupId });
    if (guard.kind === "read-failed") {
      // 一時的に読めない：確かめられないまま上書きしない（今までは読まずに書いていた）。次の同期で確かめ直す
      pendingResyncNeeded = true;
      return { status: "error", previousUid: null };
    }
    if (guard.kind === "hold") {
      pendingResyncNeeded = true;
      lastSyncResult = { status: HELD_STATUS, previousUid: null };
      return lastSyncResult;
    }
    if (guard.kind === "busy") {
      // 【v475b】別の端末が書いている途中：今回は書かない。少しあとで確かめ直す（表示は前の結果のまま）
      pendingResyncNeeded = true;
      scheduleBusyRetry();
      return { status: "busy", previousUid: null };
    }
    const writeId = generateWriteId();
    const device = getDeviceMark();
    // 【v475b・同時書き込み（S8）】確かめたあとに誰かが書いていないかを、書く直前にサーバーで比べて予約する（比べて交換）。
    //   予約が断られたら、もう一度確かめる（新しい中身で止める・称号を足す・書く、のどれかになる）。3回まで
    let reserved = false;
    if (guard.kind === "write") {
      let fallBackToPlainWrite = false;
      for (let attempt = 0; attempt < 3 && !reserved && !fallBackToPlainWrite; attempt += 1) {
        addPendingWriteId(backupId, writeId); // 予約が通って、返事だけ届かなかったときも「自分の印」と分かるように
        const reservation = buildReservationMeta({ cloudGen: guard.cloudGen ?? 0, writeId, device, serverTimestampValue: serverTimestamp() });
        const r = await reserveCloudWrite({ database, backupId, expectedWriteId: guard.expectedWriteId ?? null, reservation });
        if (r.kind === "reserved") {
          reserved = true;
          break;
        }
        if (r.kind === "denied") {
          // Rules で断られた：今までの書き込み（下）に任せる（持ち主でなければ、そこで denied になる）
          fallBackToPlainWrite = true;
          break;
        }
        if (r.kind === "failed") {
          // 通信・時間切れ：予約が通ったかどうか分からない。pending の印は残す（通っていれば次の確かめで「自分の印」になる）
          pendingResyncNeeded = true;
          return { status: "error", previousUid: null };
        }
        // changed：確かめ直す
        removePendingWriteId(backupId, writeId);
        guard = await checkCloudBeforeWrite({ database, ref, get, backupId });
        if (guard.kind === "read-failed") {
          pendingResyncNeeded = true;
          return { status: "error", previousUid: null };
        }
        if (guard.kind === "hold") {
          pendingResyncNeeded = true;
          lastSyncResult = { status: HELD_STATUS, previousUid: null };
          return lastSyncResult;
        }
        if (guard.kind === "busy") {
          pendingResyncNeeded = true;
          scheduleBusyRetry();
          return { status: "busy", previousUid: null };
        }
        if (guard.kind !== "write") {
          fallBackToPlainWrite = true; // not-owner：今までの道へ（新規作成・秘密による回復・denied）
          break;
        }
      }
      if (!reserved && !fallBackToPlainWrite) {
        // 3回とも、確かめる間に別の書き込みがあった：今回は書かない
        removePendingWriteId(backupId, writeId);
        pendingResyncNeeded = true;
        scheduleBusyRetry();
        return { status: "busy", previousUid: null };
      }
    }
    // 送る中身は、確かめたあとの端末の中身で作り直す（B2 で称号を足した分・確かめ直したときに足した分も一緒に送る）
    const outgoing = buildBackupPayload();
    const outgoingFingerprint = fingerprintPayload(outgoing);

    const firebaseSafeEntries = {};
    for (const [logicalKey, value] of Object.entries(outgoing.entries)) {
      firebaseSafeEntries[encodeKeyForFirebase(logicalKey)] = value;
    }
    // 書いた印（クラウドの版番号・この書き込みの乱数・この端末の印・サーバーの時刻）。payload の中に置く（v2.2 の Rules のまま書ける）。
    // 【v475b】予約と同じ writeId で書く（予約の「書いている途中」の印は、この書き込みで消える）。
    //   版番号（gen）は予約でも1つ、書き終えるときにもう1つ進める（Rules の候補 compat・strict の「書くたびに gen が1つ進む」にも合う。
    //   v2.2 は gen を見ない。アプリの中でも gen は印の目安で、同じかどうかは writeId で決めている）
    const syncMeta = buildSyncMeta({ cloudGen: (guard.cloudGen ?? 0) + (reserved ? 1 : 0), writeId, device, serverTimestampValue: serverTimestamp() });
    firebaseSafeEntries[SYNC_META_FIELD] = syncMeta;
    addPendingWriteId(backupId, writeId);

    // 従来どおりのフィールド（このアプリの「ローカルが正本」の設計は変えない）。
    // 【2026-09-15改訂】set()（ノード全体の置き換え）から update()（列挙したキーだけの上書き）へ変更。
    // 理由：ownerSecret・previousUids・transfer（引き継ぎコード）を、通常の同期で消してしまわないため
    // （以前は同期のたびに transfer が消え、発行直後の引き継ぎコードがデータ変更で無効になり得た）。
    const baseRecord = {
      schemaVersion: outgoing.schemaVersion,
      currentUid: uid,
      updatedAt: serverTimestamp(),
      displayName: outgoing.displayName,
      oshiMemberId: outgoing.oshiMemberId,
      achievementCount: outgoing.achievementCount,
      payload: firebaseSafeEntries,
    };

    // 【2026-09-15追加：所有権の自己修復】ownerSecret を毎回一緒に送る。
    // ・UIDが変わっていなければ：ただ保存されるだけ（既存ユーザーには次回起動時に自動で付与される。
    //   値は端末に1つだけ持ち、何度起動しても同じ値を送る＝冪等）。
    // ・UIDが変わっていれば：Rulesの「ownerSecretが一致すれば currentUid を自分へ書き換えてよい」枝を
    //   通り、この通常同期そのものが所有権の回復になる。合わせて旧UIDを previousUids に記録する。
    const ownerSecret = legacyRulesDetected ? null : getOrCreateOwnerSecret(player.playerId, generateOwnerSecret);
    const previousUid = legacyRulesDetected ? null : await resolvePreviousUid(player.playerId, uid, backupId, { database, ref, get });
    // UIDの変化を「前回同期時のUID」から検知した場合だけ、所有権の回復（claim）を試みる。
    // lastKnownUid が無くクラウドの currentUid を読めた（＝管理者）場合は、管理者の枝で書けるので claim は不要。
    const detectedByLastKnownUid = detectUidChange(getLastKnownUid(player.playerId), uid).changed;
    const needsClaim = !legacyRulesDetected && previousUid !== null && detectedByLastKnownUid && isValidOwnerSecret(ownerSecret);
    const rotatedOwnerSecret = needsClaim ? generateOwnerSecret() : null;

    // 試す順番：①claim（旧UIDの記録つき）→②claim（記録なし）→③通常（既に持ち主の場合）→④従来形式
    const buildWrites = ({ claim, withPreviousUid, withOwnerSecret, legacy }) => {
      const writes = { ...baseRecord };
      if (claim) {
        writes.ownerClaim = { secret: ownerSecret, at: serverTimestamp() };
        writes.ownerSecret = rotatedOwnerSecret;
      } else {
        if (withOwnerSecret && ownerSecret) writes.ownerSecret = ownerSecret;
        // 使い終わった証明（ownerClaim）が残っていれば消す（持ち主の通常同期で削除できる。
        // 無ければ何も起きない。旧Rules向けの従来形式では触らない）。
        if (!legacy) writes.ownerClaim = null;
      }
      if (withPreviousUid && previousUid) writes[`previousUids/${previousUid}`] = serverTimestamp();
      return writes;
    };
    const attempts = [];
    if (needsClaim) {
      attempts.push({ claim: true, withPreviousUid: true, withOwnerSecret: false });
      attempts.push({ claim: true, withPreviousUid: false, withOwnerSecret: false });
    } else if (previousUid) {
      attempts.push({ claim: false, withPreviousUid: true, withOwnerSecret: true });
    }
    attempts.push({ claim: false, withPreviousUid: false, withOwnerSecret: true });
    attempts.push({ claim: false, withPreviousUid: false, withOwnerSecret: false, legacy: true });
    // 【2026-09-22追加】lastKnownUid が無い（旧UIDが分からない）端末でも、持ち主としての書き込みが
    // 全て拒否されたら、最後に ownerSecret による claim（旧UIDの記録なし）を試す。
    // クラウド側に同じ ownerSecret が保存されていれば所有権を取り戻せる。無ければ拒否＝denied。
    const canClaimWithoutPreviousUid = !needsClaim && !legacyRulesDetected && isValidOwnerSecret(ownerSecret);
    const fallbackRotatedOwnerSecret = canClaimWithoutPreviousUid ? generateOwnerSecret() : null;
    if (canClaimWithoutPreviousUid) attempts.push({ claim: true, withPreviousUid: false, withOwnerSecret: false, fallbackClaim: true });

    let applied = null;
    let lastError = null;
    // 【2026-10-29追加】まず秘密の新しい置き場所（backupSecrets。管理者にも見えない）を使う形を試す。
    // v2.1 の Rules が未公開なら全部拒否されるので、下の従来の書き込み（旧置き場所）へ進む＝今までどおり動く。
    const vaultAttempts = vaultRulesUnavailable
      ? []
      : planVaultOwnershipAttempts({
          backupId,
          baseRecord,
          previousUid,
          needsClaim: previousUid !== null && detectedByLastKnownUid,
          canFallbackClaim: !(previousUid !== null && detectedByLastKnownUid),
          ownerSecret: getOrCreateOwnerSecret(player.playerId, generateOwnerSecret),
          pendingOwnerSecrets: getPendingOwnerSecrets(player.playerId),
          ownerSecretInVault: isOwnerSecretInVault(player.playerId),
          generateSecret: () => generateOwnerSecret(),
          serverTimestamp,
        });
    applied = await tryVaultOwnershipAttempts(player.playerId, vaultAttempts, { database, ref, update });
    if (!applied) for (const attempt of attempts) {
      try {
        const writes = buildWrites(attempt);
        if (attempt.fallbackClaim) writes.ownerSecret = fallbackRotatedOwnerSecret;
        await update(ref(database, `backups/${backupId}`), writes);
        applied = attempt;
        break;
      } catch (error) {
        lastError = error;
        if (!isPermissionDenied(error)) throw error;
      }
    }
    if (!applied) {
      // 全ての書き込みが権限で拒否された＝このバックアップの持ち主確認が取れていない。
      // （旧UIDが消えて lastKnownUid も ownerSecret のクラウド保存も無い pre-v329 端末が典型）
      // 例外にはせず「denied」として返す。ローカルのプレイには影響しない。
      pendingResyncNeeded = true;
      removePendingWriteId(backupId, writeId); // 拒否＝書かれていない
      console.warn("バックアップの持ち主確認が取れませんでした（UIDが変わった可能性があります。管理者による付け替えが必要です）", lastError);
      lastSyncResult = { status: "denied", previousUid: null };
      return lastSyncResult;
    }
    if (applied.legacy && (ownerSecret || previousUid)) legacyRulesDetected = true;
    // 新しい置き場所を試して拒否され、従来の書き込みが通った＝v2.1 の Rules はまだ公開されていない（このセッションは従来どおり）。
    // 端末の「移行済み」の印も外す（Rules が戻された場合、旧置き場所に秘密を書き直して自己修復できるようにする）
    if (!applied.vault && vaultAttempts.length > 0) {
      vaultRulesUnavailable = true;
      if (!applied.legacy && isOwnerSecretInVault(player.playerId)) setOwnerSecretInVault(player.playerId, false);
    }
    if (applied.claim && !applied.vault) {
      // 回復に成功した書き込みで ownerSecret を作り直したので、端末側も同じ値へ更新する。
      rotateOwnerSecret(player.playerId, () => (applied.fallbackClaim ? fallbackRotatedOwnerSecret : rotatedOwnerSecret));
      // 使い終わった証明をすぐ消す（もう持ち主なので通常の書き込みで削除できる）。
      // 失敗しても次回の通常同期で消えるため、ここでは失敗を無視する。
      try {
        await update(ref(database, `backups/${backupId}`), { ownerClaim: null });
      } catch {
        // 次回同期で削除される
      }
    }
    let recordedPreviousUid = applied.withPreviousUid ? previousUid : null;

    lastSyncedFingerprint = outgoingFingerprint;
    pendingResyncNeeded = false;
    // 【v475b】書けた中身の目印も覚える（「合わせる」で、バックアップの方で消した記録を戻さないため）
    commitWriteId(backupId, writeId, syncMeta.gen, localStorage, buildSyncedSnapshot(outgoing.entries));
    setLastKnownUid(player.playerId, uid);

    // 【2026-09-22追加：クラウド側に残された旧UIDの発見】このUIDでの初回同期（lastKnownUid が無かった）で
    // 持ち主として書けた場合、backups/{id}/previousUids（管理者の付け替え・過去の claim が残した旧UID）を
    // 1回だけ読み、未整理の旧UIDがあれば引き継ぎ対象にする。管理者が「友達の端末を触らずに」
    // currentUid を新UIDへ付け替えた後、本人の端末が次に起動したときに旧UIDの残骸
    // （presence 等、管理者には消せないもの）を本人が後継者として整理できるようにするため。
    // 【2026-10-28改訂：旧UIDが複数あっても忘れない】以前は最新の1件だけを拾っていた。今は未整理の旧UIDを
    // 古い順に全部、整理待ちの列（js/uidMergeQueue.js）へ足す。claim した直後（UIDが変わった直後）も1回読む
    // （同じ backupId の過去の claim が残した、さらに前の旧UIDを取りこぼさないため）。読み取りは同期1回につき最大1回。
    // 【2026-10-31追加・本人の実機（#Gr72 と #PWW2 の2行）】クラウドの previousUids には以前のIDが記録されているのに、
    // 端末の整理待ちの列に入っていないことがあった（2026-10-24 の切り替えの直後に、端末の記録か対応表の書き込みが
    // 途中で終わったと見られる）。起動ごとに1回だけ読み直し（読み取りだけ）、見つかった旧UIDは
    // 「本人の確認待ち」として列へ足す。この場合は自動では何も書かない・消さない（対応表も作らない）。
    const isSessionRecheck = !(lastKnownUidBeforeSync === null || applied.claim) && !cloudPreviousUidsRecheckedThisSession;
    const shouldDiscoverCloudPreviousUids = !applied.legacy && ((lastKnownUidBeforeSync === null || applied.claim) || isSessionRecheck);
    if (shouldDiscoverCloudPreviousUids) cloudPreviousUidsRecheckedThisSession = true;
    if (shouldDiscoverCloudPreviousUids) {
      try {
        const previousUidsSnap = await get(ref(database, `backups/${backupId}/previousUids`));
        const previousUids = previousUidsSnap.val();
        if (previousUids && typeof previousUids === "object") {
          const { getCompletedUidMerges } = await import("./playerProfile.js");
          const completed = getCompletedUidMerges(player.playerId);
          const candidates = Object.entries(previousUids)
            .filter(([oldUid, at]) => oldUid !== uid && typeof at === "number" && !completed.includes(oldUid))
            .sort((a, b) => a[1] - b[1]);
          for (const [oldUid] of candidates) {
            if (oldUid === recordedPreviousUid) continue;
            // 列へ足すだけ（同じ旧UIDは2件にならない・整理済みは作り直さない）。対応表は整理の直前に用意する
            setPendingUidMerge(player.playerId, { oldUid, backupId, requiresApproval: isSessionRecheck });
          }
          if (!isSessionRecheck && !recordedPreviousUid && candidates.length > 0) recordedPreviousUid = candidates[candidates.length - 1][0];
        }
      } catch {
        // 読めない（旧Rules等）場合は何もしない
      }
    }

    if (recordedPreviousUid) {
      // 旧UIDのデータ（ランキング・公開プロフィール・presence）の整理は js/identityBootstrap.js →
      // js/uidSupersession.js の runUidMigration が自動で行う（記録を失わない統合のみ）。
      // 自動で片付かなかった分だけ、フレンド画面の案内（js/fanProfilesScreen.js）から本人が実行する。
      setPendingUidMerge(player.playerId, { oldUid: recordedPreviousUid, backupId });
      const { recordUidSupersession } = await import("./uidSupersession.js");
      await recordUidSupersession(recordedPreviousUid, backupId);
    }
    lastSyncResult = { status: applied.claim ? "claimed" : "synced", previousUid: recordedPreviousUid };
    return lastSyncResult;
  } catch (error) {
    // 本人指示：通信に失敗してもローカルのプレイ自体には一切影響させない。
    // 次にscheduleBackupSync()が呼ばれたタイミングで自然に再試行される。
    pendingResyncNeeded = true;
    console.warn("プレイヤーデータのバックアップに失敗しました（ローカルのデータには影響ありません）", error);
    return { status: "error", previousUid: null };
  }
}

// 【2026-09-22追加】起動時の「本人確認の関門」（js/identityBootstrap.js）用：今すぐ同期し、結果を返す。
// syncNow() と同じだが、戻り値の status で「持ち主として書けたか／拒否されたか」を伝える。
export async function syncBackupOwnership() {
  if (debounceTimer !== null) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
  return performSync();
}

// 称号取得・クイズ完了・自己ベスト更新等、プレイヤーデータが変化した直後に呼ぶ。
// 短時間の連続呼び出しは1回のFirebase書き込みにまとめる（デバウンス）。
// 呼び出し側は結果を待つ必要が無い（await せず呼び捨てにしてよい設計）。
export function scheduleBackupSync() {
  if (debounceTimer !== null) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    debounceTimer = null;
    performSync();
  }, DEBOUNCE_MS);
}

// デバウンスを待たず、今すぐ同期する（アプリ起動時の初回同期・復旧直後の同期等、
// 「今すぐ確実に反映させたい」場面で使う）。
//
// 【既存ユーザーの初回バックアップについて】この関数を特別扱いする専用の「初回移行」処理は
// 用意していない。getOrCreateBackupId()が「無ければその場で発行する」設計のため、
// まだ一度もバックアップしたことが無いプレイヤー（真の新規ユーザーも、この機能が
// 実装される前から遊んでいた既存ユーザーも区別しない）が最初にsyncNow()を呼んだ瞬間、
// 自然にbackupIdが発行され、今のローカルデータがそのままクラウドへ送られる。
// この同期は常にローカル→クラウドの一方向であり、クラウド側の内容でローカルを
// 上書きすることは無いため、「新方式を入れた瞬間に既存データが初期化される」事故は
// 構造的に起こらない（本人指示への対応）。
export async function syncNow() {
  if (debounceTimer !== null) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
  await performSync();
}

// ---------------------------------------------------------------------------
// 復旧（本人が「データを復旧する」を選んだとき、新しい端末側で使う一連の関数）
// ---------------------------------------------------------------------------

// 6桁の復旧依頼番号を新しく作る（0埋めした数字の文字列。例："042817"）。
function generateRecoveryCode() {
  const n = Math.floor(Math.random() * 1000000);
  return String(n).padStart(6, "0");
}

// 復旧依頼を作成し、Firebaseへ登録する。戻り値の code を、本人が管理者へLINE等で
// 伝える想定（js/backupSync.js自身はLINE等の送信手段を一切持たない。番号を
// 表示するところまでがこの関数の責務）。
// 失敗した場合は { ok: false, reason } を返す（例外は投げない、呼び出し側が
// 画面にそのままエラー文言を出せるようにするため）。
export async function createRecoveryRequest() {
  // 【2026-12-14 v449 friends】オフラインなら、通信を始めずにすぐ伝える（何も書かない）
  if (isBrowserOffline()) return { ok: false, reason: OFFLINE_ACTION_NOTICE };
  let database, ref, set, serverTimestamp, uid;
  try {
    const firebaseClient = await import("./firebaseClient.js");
    const rtdb = await import("https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js");
    database = firebaseClient.database;
    ref = rtdb.ref;
    set = rtdb.set;
    serverTimestamp = rtdb.serverTimestamp;
    // 【2026-12-14 v449 friends】ログインを待ち続けない（電波が無い所で初めて開いたとき、ずっと「…しています」のままだった）。
    // 間に合わなければ下の「ログイン状態を確認できませんでした」で返す（何も書いていない）。
    uid = (await firebaseClient.waitForAuthReady()) ? firebaseClient.getCurrentUid() : null;
  } catch (error) {
    console.warn("復旧依頼の準備に失敗しました", error);
    return { ok: false, reason: "通信エラーにより復旧依頼を作成できませんでした。しばらくしてからもう一度お試しください。" };
  }
  if (!uid) return { ok: false, reason: "ログイン状態を確認できませんでした。通信環境をご確認のうえ、もう一度お試しください。" };

  // 【衝突回避について】recoveryRequests/{code}は「本人（newUidと一致するuid）だけが
  // 自分の分を読める」ルールのため、書き込み前に「このコードは既に使われていないか」を
  // get()で確認することができない（存在しない・他人のコードはそもそも読めない設計のため）。
  // 代わりに、firebase/database.rules.jsonの.writeルール自体が
  // 「!data.exists()（＝まだ誰も使っていないコード）のときだけ新規作成を許可する」形に
  // なっているため、衝突した場合はset()自体がPERMISSION_DENIEDで失敗する。
  // それを検知して、新しいコードで数回だけ再試行する（6桁＝100万通りに対しこのアプリの
  // 利用規模では衝突は極めて起こりにくいが、念のための保険）。
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = generateRecoveryCode();
    try {
      await set(ref(database, `recoveryRequests/${code}`), {
        newUid: uid,
        status: "pending",
        requestedAt: serverTimestamp(),
      });
      return { ok: true, code };
    } catch (error) {
      // このコードが既に使われていた（衝突した）可能性が高い。次のコードで再試行する。
      console.warn(`復旧依頼番号の発行に失敗しました（${attempt + 1}回目、コード衝突の可能性）`, error);
    }
  }
  return { ok: false, reason: "通信エラーにより復旧依頼を作成できませんでした。しばらくしてからもう一度お試しください。" };
}

// 復旧依頼の今の状態を確認する。管理者がまだ対応していなければstatus:"pending"、
// 対応済みならstatus:"resolved"とresolvedBackupIdが返る。
export async function checkRecoveryRequestStatus(code) {
  try {
    // 【2026-12-14 v449 friends】オフラインならすぐ伝える。ログイン・読み込みは時間を決めて待つ（読むだけ）。
    if (isBrowserOffline()) return { ok: false, reason: OFFLINE_ACTION_NOTICE };
    const { database, waitForAuthReady } = await import("./firebaseClient.js");
    const { ref, get } = await import("https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js");
    if (!(await waitForAuthReady())) return { ok: false, reason: "通信できなかったため、状態を確認できませんでした。電波の良い場所で、もう一度押してください。" };
    const snap = await resolveWithin(get(ref(database, `recoveryRequests/${code}`)), NETWORK_LOAD_DEADLINE_MS, null);
    if (snap === null) return { ok: false, reason: "通信できなかったため、状態を確認できませんでした。電波の良い場所で、もう一度押してください。" };
    if (!snap.exists()) return { ok: false, reason: "指定した番号の復旧依頼が見つかりませんでした" };
    const value = snap.val();
    return { ok: true, status: value.status, resolvedBackupId: value.resolvedBackupId ?? null };
  } catch (error) {
    console.warn("復旧依頼の状態確認に失敗しました", error);
    return { ok: false, reason: "通信エラーにより状態を確認できませんでした" };
  }
}

// バックアップの payload（Firebase のキーの形）を、今のプレイヤーの localStorage へ書き戻す。
// バックアップに入っているキーだけを書き、入っていないキーには触れない（＝古いバックアップに無いキー、
// たとえば後から足した pickedSongs は、端末の今の値がそのまま残る）。文字列でない値は飛ばす。
// 【2026-11-01 r8-music2】restoreFromBackup() の中にあった処理を、意味を変えずに関数へ分けた（テストで確かめるため）。
// 【2026-12-07 v443 photo-tech】途中で書けなくなったとき（端末の保存の空きが足りない＝QuotaExceededError など）は、
// この関数で書き換えたキーを全部「書く前の値」に戻してから、失敗を投げる（一部だけバックアップの値・一部だけ端末の値、
// という混ざった状態を残さない）。戻すのは逆の順番（書いていく途中と同じ状態を逆にたどるので、戻す途中で空きが足りなくなることはない）。
// storage：テスト用に差し替えられる（既定は localStorage）
export function writeRestoredEntries(firebaseEntries, storage = localStorage, { achievementsFinal = false } = {}) {
  const prefix = getPlayerKeyPrefix();
  const written = [];
  try {
    // 【v444 data-safety】空き不足の知らせ（js/storageSafety.js）は重ねない：失敗したら呼んだ側が詳しい案内を出す
    withStorageWarningsSuppressed(() => {
      for (const [firebaseKey, value] of Object.entries(firebaseEntries ?? {})) {
        if (typeof value !== "string") continue;
        const logicalKey = decodeKeyFromFirebase(firebaseKey);
        // 【v444】端末に1つだけのデータ（☆）：今の端末の☆と足し合わせて、端末のキーへ（プレイヤーの接頭辞を付けない）
        const deviceKey = BACKUP_DEVICE_KEYS[logicalKey];
        const storageKey = deviceKey ?? `${LOCAL_STORAGE_PREFIX}${prefix}${logicalKey}`;
        const before = storage.getItem(storageKey);
        // 【v453 backup2・称号】称号（achievements）は置き換えずに足し合わせる（この端末で取った称号を消さない。取得日は早い方）。
        //   ほかのキーは今までどおり置き換え（データごとの統合は引き継ぎ〈transfer〉の検討の範囲）
        // 【v475b】achievementsFinal … 呼ぶ側が称号を合わせ済み（planHeldMerge：信頼できる取得日の決まり）。ここでもう一度混ぜない
        const next = deviceKey ? DEVICE_KEY_MERGERS[logicalKey](before, value) : logicalKey === "achievements" && !achievementsFinal ? mergeRestoredAchievementsText(value, before) : value;
        if (next === before) continue;
        storage.setItem(storageKey, next);
        written.push({ storageKey, before });
      }
    });
    if (written.some(({ storageKey }) => storageKey === CALENDAR_FAVORITES_KEY)) notifyCalendarFavoritesChanged();
  } catch (error) {
    for (const { storageKey, before } of written.reverse()) {
      try {
        if (before === null) storage.removeItem(storageKey);
        else storage.setItem(storageKey, before);
      } catch {
        // 戻せなかったキーは、そのまま（バックアップの値）。下の失敗の知らせで、もう一度の復元を案内する
      }
    }
    throw error;
  }
}

// 【2026-12-16 v453 transfer】復元で書く値を作る（純粋関数。Firebase・localStorage に触れない。テストで直接確かめる）。
//   firebaseEntries：バックアップの payload（Firebase のキーの形）／deviceEntries：この端末の { 論理キー: 値 }
//   mode："replace"（payload をそのまま＝前からの動き）／"merge"（js/transferMerge.js で統合）
// 戻り値：{ entriesToWrite（Firebase のキーの形。writeRestoredEntries へ渡す）, incomingLogical, mergeReport, deviceHadData }
export function prepareRestoreEntries(firebaseEntries, { mode = TRANSFER_MODE_REPLACE, deviceEntries = {}, compareLyricsQuizResults = null, now, synced = null, serverNowMs = null } = {}) {
  const entries = firebaseEntries ?? {};
  // 論理キー（ドット区切り）へ戻した、引き継ぐデータ（数える・統合するため）
  const incomingLogical = {};
  Object.entries(entries).forEach(([firebaseKey, value]) => {
    if (typeof value === "string") incomingLogical[decodeKeyFromFirebase(firebaseKey)] = value;
  });
  const deviceHadData = hasMeaningfulLocalData(deviceEntries);
  if (mode !== TRANSFER_MODE_MERGE && mode !== HELD_MERGE_MODE) return { entriesToWrite: entries, incomingLogical, mergeReport: null, deviceHadData };

  // 【v475b】止めたときの「合わせる」：引き継ぎの統合を土台に、バックアップの方で消した記録を戻さない（planHeldMerge）
  const merged =
    mode === HELD_MERGE_MODE
      ? planHeldMerge(deviceEntries, incomingLogical, { synced, now: typeof now === "number" ? now : Date.now(), compareLyricsQuizResults, serverNowMs })
      : planTransferMerge(deviceEntries, incomingLogical, { compareLyricsQuizResults, now });
  const entriesToWrite = {};
  Object.entries(merged.entries).forEach(([logicalKey, value]) => {
    entriesToWrite[encodeKeyForFirebase(logicalKey)] = value;
  });
  // 端末に1つだけのデータ（☆）は統合の計画に入れていない：引き継ぐデータの値を渡し、今までどおり writeRestoredEntries で足し合わせる
  Object.keys(BACKUP_DEVICE_KEYS).forEach((logicalKey) => {
    const firebaseKey = encodeKeyForFirebase(logicalKey);
    if (typeof entries[firebaseKey] === "string") entriesToWrite[firebaseKey] = entries[firebaseKey];
  });
  return { entriesToWrite, incomingLogical, mergeReport: merged.report, deviceHadData, achievementsFinal: Boolean(merged.achievementsFinal) };
}

// 端末の保存の空きが足りないときの失敗か（ブラウザで名前が違う）
export function isStorageQuotaError(error) {
  if (!error) return false;
  const name = String(error.name ?? "");
  return name === "QuotaExceededError" || name === "NS_ERROR_DOM_QUOTA_REACHED" || error.code === 22 || error.code === 1014;
}

// 管理者が復旧依頼をbackupIdへ紐付けた後、実際にこの端末のローカルデータへ復元する。
// 【重要】ここだけがクラウド→ローカルの向きにデータを書き込む、唯一の場所。
// 現在アクティブなプレイヤーのバックアップ対象キーを、バックアップの内容で「置き換える」
// （バックアップに含まれないキーには触れない＝復元時点のローカルに元々あった、
// バックアップ対象外のデータ（サウンド設定等）は保持される）。
// 復元後は、以後の自動バックアップが同じbackupIdへ書き込まれるよう、
// このプレイヤーへそのbackupIdを覚えさせ、直ちに1回同期し直す。
// 【2026-10-29追加】options.keepOwnerSecret … 引き継ぎコードの受け取りで、クラウドへ書いたばかりの新しい秘密を端末も
//   既に持っている場合は true（ここで作り直すと、v383 では作り直した値をクラウドへ保存できず＝端末とクラウドの秘密が
//   ずれたままになり、次にUIDが変わったときに自動で回復できなくなっていたため）。
//   options.ownerSecretInVault … その秘密が新しい置き場所（backupSecrets）に書かれたか。
// 【2026-12-16 v453 transfer】options.mode … "replace"（今までどおり置き換え。既定）／"merge"（この端末の記録と統合する。
//   js/transferMerge.js の planTransferMerge。この端末だけの記録・良い方の自己ベストを残し、1つしか持てない値のこの端末の分は
//   保留の控え identityMergeHold に残す）。どちらも書くのは writeRestoredEntries（中身は変えていない）。
//   戻り値に incomingSummary（引き継いだデータの中身の数）・mergeReport（統合で足した・残した数）・deviceHadData を足した。
// 【v475b】mode "held-merge"（止めたときの「合わせる」）と、options.expectedToken（止めたときに見せたバックアップの印。
//   今のバックアップの印が違えば、何も書かずに failure "changed" を返す）・options.synced（端末の目印）を足した。
export async function restoreFromBackup(backupId, { keepOwnerSecret = false, ownerSecretInVault = false, mode = TRANSFER_MODE_REPLACE, expectedToken = null, synced = null } = {}) {
  // 【QAで発見・修正：2026-09-07】直前のローカル操作（設定変更・称号解除等）によって
  // scheduleBackupSync()のデバウンスタイマーが既に予約されている状態で復元を始めると、
  // このFirebase読み取り（get）の完了を待っている間にそのタイマーが先に発火し、
  // 「これから上書きされる古いローカルの内容」を復元対象のバックアップへ書き込んで
  // しまう競合があった（本人が意図して復元しようとしたバックアップの中身が、
  // 復元処理の最中に壊れる）。復元処理の一番最初でこのタイマーを確実に止めておく
  // （関数末尾のsyncNow()も同じ後始末を行うが、そこまで待つと手遅れになるため、
  // ここでも先んじて止める）。
  if (debounceTimer !== null) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
  // 【v454 ui3】端末へ書き終えたかどうか（このあとで失敗したときに「データはまだ前のまま」と言わないため）
  let wroteLocal = false;
  try {
    const { database, authReady, getCurrentUid } = await import("./firebaseClient.js");
    const { ref, get } = await import("https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js");
    await authReady;
    const uid = getCurrentUid();
    const snap = await get(ref(database, `backups/${backupId}`));
    if (!snap.exists()) return { ok: false, failure: "not-found", reason: "指定されたバックアップが見つかりませんでした" };

    const record = snap.val();
    if (record.currentUid !== uid) {
      // 管理者がcurrentUidをこの端末のUIDへ書き換える前に呼ばれてしまった場合の保険
      // （通常のUIフローでは起こらないはずだが、念のため復元前に必ず確認する）。
      return { ok: false, failure: "not-owner", reason: "このバックアップはまだこの端末に引き継がれていません（管理者の対応をお待ちください）" };
    }

    const entries = record.payload ?? {};
    if (typeof expectedToken === "string" && cloudTokenOf(readCloudMeta(entries[SYNC_META_FIELD]), record.updatedAt) !== expectedToken) {
      return { ok: false, failure: "changed", reason: "バックアップがそのあとで変わりました。もう一度、内容を確かめてから選んでください。" };
    }
    let compareLyricsQuizResults = null;
    if (mode === TRANSFER_MODE_MERGE || mode === HELD_MERGE_MODE) {
      try {
        ({ compareLyricsQuizResults } = await import("./lyricsQuizEngine.js"));
      } catch {
        compareLyricsQuizResults = null; // 比べられないときは、引き継ぐデータの歌詞クイズの記録を残す（planBackupMerge の決まり）
      }
    }
    const serverNowMs = mode === HELD_MERGE_MODE ? await readServerNowMs(database) : null;
    const { entriesToWrite, incomingLogical, mergeReport, deviceHadData, achievementsFinal } = prepareRestoreEntries(entries, {
      mode,
      deviceEntries: collectLocalBackupEntries(),
      compareLyricsQuizResults,
      synced,
      serverNowMs,
    });
    try {
      writeRestoredEntries(entriesToWrite, localStorage, { achievementsFinal });
      wroteLocal = true;
      // 【v475 sync B1】復元したクラウドの記録を「分かっている」にする（この直後の同期で止めないため）
      acknowledgeCloudToken(backupId, cloudTokenOf(readCloudMeta(entries[SYNC_META_FIELD]), record.updatedAt));
      heldInfo = null;
    } catch (error) {
      // 【v443】書き戻しの途中で空きが足りなくなった：端末のデータは書く前の状態に戻してある（writeRestoredEntries）
      if (isStorageQuotaError(error)) {
        return { ok: false, failure: "quota", reason: "この端末の保存の空きが足りないため、復元できませんでした。端末のデータは復元を始める前のままです。いらない写真・動画やアプリのデータを消して空きを作ってから、もう一度お試しください。", quota: true };
      }
      throw error;
    }

    const player = getActivePlayer();
    // このプレイヤーに、復元したbackupIdを覚えさせる（以後の自動バックアップの送り先を固定する）。
    applyRestoredPlayerInfo(player.playerId, { backupId, playerName: record.displayName });
    // 【2026-09-15追加】このバックアップは今この端末のものになった。ownerSecret を作り直して
    // 直後の同期で保存し、以前の端末が持っていた ownerSecret を無効化する（js/backupOwnership.js参照）。
    // lastKnownUid も今のUIDにそろえる（復元＝UID変更の検知対象ではない）。
    if (!keepOwnerSecret) rotateOwnerSecret(player.playerId, generateOwnerSecret);
    // 別のバックアップの「移行済み」の印を持ち越さない（作り直した秘密は直後の同期で新しい置き場所へ書かれる）
    setOwnerSecretInVault(player.playerId, keepOwnerSecret && ownerSecretInVault);
    setLastKnownUid(player.playerId, uid);

    lastSyncedFingerprint = null; // 復元直後は必ず1回同期し直す
    await syncNow();
    // 【2026-09-22追加】本人の前提（backupId）が変わったので、本人確認の関門を次回判定し直させる
    try {
      const { resetIdentityBootstrap } = await import("./identityBootstrap.js");
      resetIdentityBootstrap();
    } catch {
      // 関門モジュールが無い環境（テスト等）では無視
    }

    return {
      ok: true,
      restoredKeyCount: Object.values(entries).filter((value) => typeof value === "string").length, // 【v475】書いた印（syncMeta）は数えない
      displayName: record.displayName ?? null,
      mode: mode === TRANSFER_MODE_MERGE || mode === HELD_MERGE_MODE ? mode : TRANSFER_MODE_REPLACE,
      incomingSummary: summarizeEntries(incomingLogical),
      mergeReport,
      deviceHadData,
    };
  } catch (error) {
    console.warn("バックアップからの復元に失敗しました", error);
    if (wroteLocal) {
      // データは端末に入った。そのあとの仕上げ（同期・本人確認のやり直し）で止まった
      return { ok: false, failure: "after-write", reason: "データはこの端末に入りましたが、最後の処理で止まりました。アプリを開き直して、称号や履歴を確かめてください。" };
    }
    return { ok: false, failure: "network", reason: "通信エラーにより復元できませんでした。しばらくしてからもう一度お試しください。" };
  }
}

// ---------------------------------------------------------------------------
// 機種変更・データ引き継ぎ（2026-08-29新設）。管理者の承認を挟まず、
// 「今この端末を操作している本人」だけで完結する自己完結型の引き継ぎ。
// 【recoveryRequestsとの違い】管理者による「復旧を依頼する」（6桁コード→LINE等で
// 管理者へ連絡→管理者が承認）とは別の仕組み。旧端末をまだ本人が操作できる場合の
// 「ふつうの機種変更」用に、本人だけでその場で完結させる。旧端末が使えない・
// サイトデータを先に消してしまった等の「事故」の場合は、今まで通り管理者経由の
// 復旧を使う（js/backupSync.jsのcreateRecoveryRequest等、削除・変更していない）。
//
// 【安全設計】backups/{backupId}に、期限付き・1回限りの「合言葉」(secret)を1つだけ
// 持たせる（firebase/database.rules.json参照）。
// ・secretは長い（20文字・約100ビット相当）ランダム文字列で、backupId・UIDのどちらからも
//   推測できない。第三者が知る手段は、コードそのものを見る以外に無い。
// ・コード＝「backupId＋'.'＋secret」。新端末は、このコードをそのままコピー＆貼り付けで
//   使う想定（backupIdやUIDという言葉自体はUI上には出さない）。
// ・Firebase Rules側で「secretが保存済みの値と完全一致する場合だけ」currentUidの
//   書き換えを許可し、書き換えと同時にusedAtを必ず記録する（以後、同じコードは
//   二度と使えなくなる。Rules側の検証のためRules機能にハッシュ関数が無く、
//   平文の完全一致で「正しいコードを知っていること」を確認する設計にしている）。
// ・新しいコードを発行すると、古いsecretは上書きされて消えるため、常に「最後に発行した
//   1つだけ」が有効になる。
// ・新端末が引き継いだ瞬間、backups/{backupId}のcurrentUidが新端末のUIDに変わるため、
//   旧端末は（追加のルールを足さなくても）既存の「currentUidが自分と一致する場合だけ
//   書き込める」というルールにより、以後このバックアップへ書き込めなくなる
//   （新旧端末のデータ競合を構造的に防ぐ）。

// crypto.getRandomValues()を使い、TRANSFER_SECRET_LENGTH文字のランダムな合言葉を作る。
function generateTransferSecret() {
  const bytes = new Uint8Array(TRANSFER_SECRET_LENGTH);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => TRANSFER_SECRET_ALPHABET[byte % TRANSFER_SECRET_ALPHABET.length]).join("");
}

// 旧端末側：引き継ぎコードを新しく発行する。戻り値のcodeを、本人が新端末へ
// コピー＆貼り付け等で伝える想定（この関数自体はLINE等の送信手段を持たない）。
// 発行する前に必ず1回同期し直し、今のローカルの内容が確実にクラウドへ反映された
// 状態でコードを発行する（発行直前の変更が引き継ぎに漏れないようにするため）。
export async function createTransferCode() {
  // 【2026-12-14 v449 friends】オフラインなら、通信を始めずにすぐ伝える（何も書かない）
  if (isBrowserOffline()) return { ok: false, reason: OFFLINE_ACTION_NOTICE };
  let database, ref, update, serverTimestamp, uid;
  try {
    const firebaseClient = await import("./firebaseClient.js");
    const rtdb = await import("https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js");
    database = firebaseClient.database;
    ref = rtdb.ref;
    update = rtdb.update;
    serverTimestamp = rtdb.serverTimestamp;
    // 【2026-12-14 v449 friends】ログインを待ち続けない（電波が無い所で初めて開いたとき、ずっと「…しています」のままだった）。
    // 間に合わなければ下の「ログイン状態を確認できませんでした」で返す（何も書いていない）。
    uid = (await firebaseClient.waitForAuthReady()) ? firebaseClient.getCurrentUid() : null;
  } catch (error) {
    console.warn("引き継ぎコードの準備に失敗しました", error);
    return { ok: false, reason: "通信エラーにより引き継ぎコードを発行できませんでした。しばらくしてからもう一度お試しください。" };
  }
  if (!uid) return { ok: false, reason: "ログイン状態を確認できませんでした。通信環境をご確認のうえ、もう一度お試しください。" };

  await syncNow();

  const player = getActivePlayer();
  const backupId = getOrCreateBackupId(player.playerId);
  if (!backupId) return { ok: false, reason: "プレイヤー情報を取得できませんでした" };

  const secret = generateTransferSecret();
  const expiresAt = Date.now() + TRANSFER_CODE_VALID_MS;

  try {
    await update(ref(database, `backups/${backupId}/transfer`), {
      secret,
      createdAt: serverTimestamp(),
      expiresAt,
      // 【v475 sync】前の引き継ぎで付いた「使用済み」の印を消す。update は列挙しない項目を残すため、1回引き継いだバックアップでは
      // usedAt が残り、Rules の「まだ使われていないコード」（!transfer/usedAt.exists()）に当たって、2回目の引き継ぎ（次の機種変更）が
      // 必ず断られていた（エミュレーターで確認。画面には「通信がうまくいかず…」と出ていた）。持ち主の書き込みなので v2.2 のまま消せる
      usedAt: null,
    });
    return { ok: true, code: `${backupId}.${secret}`, expiresAt };
  } catch (error) {
    console.warn("引き継ぎコードの発行に失敗しました", error);
    return { ok: false, reason: "通信エラーにより引き継ぎコードを発行できませんでした。しばらくしてからもう一度お試しください。" };
  }
}

// 新端末側：引き継ぎコードを使って、このコードを発行した旧端末のバックアップを
// この端末のものにし、そのままローカルへ復元する。
// 【成功の仕組み】secretが一致する書き込みだけがFirebase Rules側で許可されるため、
// この関数はまず「currentUidを自分に、secretを検証用にそのまま送り返す」書き込みを試み、
// 通ればそのbackupIdは正式にこの端末のものになる。そのうえで既存のrestoreFromBackup()を
// そのまま呼び出し、ローカルへの反映・以後の自動同期の継続までまとめて行う
// （管理者経由の復旧と全く同じ最終処理を再利用する）。
// 【途中で通信が切れた場合の救済】所有権の書き換え自体は成功したがローカルへの反映だけ
// 失敗した場合、同じコードを再送信すると（既に使用済みのため）必ず失敗する。
// そのため、書き込みに失敗した場合も念のためrestoreFromBackup()を試す。
// 既にこの端末が持ち主になっていれば、そのまま復元に成功する。
// 【2026-12-16 v453 transfer】options.mode … restoreFromBackup と同じ（"replace" 既定＝今までどおり／"merge" 統合）。
//   どちらを使うかは、コードを送る前に画面で本人が選ぶ（js/main.js。この端末に記録があるときだけ確認を出す）。
export async function claimTransferCode(rawCode, { mode = TRANSFER_MODE_REPLACE } = {}) {
  const trimmed = (rawCode ?? "").trim();
  const dotIndex = trimmed.indexOf(".");
  if (dotIndex <= 0 || dotIndex === trimmed.length - 1) {
    return { ok: false, reason: "コードの形式が正しくありません。コピーした内容をそのまま貼り付けてください。" };
  }
  // 【2026-12-14 v449 friends】オフラインなら、通信を始めずにすぐ伝える（何も書かない）
  if (isBrowserOffline()) return { ok: false, reason: OFFLINE_ACTION_NOTICE };
  const backupId = trimmed.slice(0, dotIndex);
  const secret = trimmed.slice(dotIndex + 1);

  let database, ref, update, serverTimestamp, uid;
  try {
    const firebaseClient = await import("./firebaseClient.js");
    const rtdb = await import("https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js");
    database = firebaseClient.database;
    ref = rtdb.ref;
    update = rtdb.update;
    serverTimestamp = rtdb.serverTimestamp;
    // 【2026-12-14 v449 friends】ログインを待ち続けない（電波が無い所で初めて開いたとき、ずっと「…しています」のままだった）。
    // 間に合わなければ下の「ログイン状態を確認できませんでした」で返す（何も書いていない）。
    uid = (await firebaseClient.waitForAuthReady()) ? firebaseClient.getCurrentUid() : null;
  } catch (error) {
    console.warn("引き継ぎコードの確認に失敗しました", error);
    return { ok: false, reason: "通信エラーによりデータを引き継げませんでした。しばらくしてからもう一度お試しください。" };
  }
  if (!uid) return { ok: false, reason: "ログイン状態を確認できませんでした。通信環境をご確認のうえ、もう一度お試しください。" };

  // 【2026-09-15追加】所有権の書き換えと同時に ownerSecret も新しい値へ差し替える
  // （旧端末が持つ ownerSecret でこのバックアップを取り返せないようにする）。
  // Rulesが未公開で ownerSecret を受け付けない場合に備え、従来どおりの3項目だけでも再試行する。
  const claimedOwnerSecret = generateOwnerSecret();
  const baseClaim = {
    [`backups/${backupId}/currentUid`]: uid,
    [`backups/${backupId}/transfer/secret`]: secret,
    [`backups/${backupId}/transfer/usedAt`]: serverTimestamp(),
  };
  // 【2026-10-29追加】試す順番：①新しい形（秘密を backupSecrets へ。管理者に見えない）→②v383 の形（旧置き場所）→③3項目だけ。
  // ①は v2.1 の Rules でだけ通る。今の本番・v2 では拒否されるので②へ進む（今までどおり）。
  const playerId = getActivePlayer().playerId;
  let claimed = false;
  let claimedForm = null; // "vault" | "legacy" | "minimal"
  addPendingOwnerSecret(playerId, claimedOwnerSecret);
  const claimForms = [
    ["vault", buildVaultTransferClaimWrites({ backupId, uid, transferSecret: secret, newOwnerSecret: claimedOwnerSecret, serverTimestamp })],
    ["legacy", { ...baseClaim, [`backups/${backupId}/ownerSecret`]: claimedOwnerSecret }],
    ["minimal", baseClaim],
  ];
  let lastClaimError = null;
  for (const [form, writes] of claimForms) {
    try {
      await update(ref(database), writes);
      claimed = true;
      claimedForm = form;
      break;
    } catch (error) {
      lastClaimError = error;
    }
  }
  if (!claimed) console.warn("引き継ぎコードでの認証に失敗しました（無効・期限切れ・使用済みの可能性があります）", lastClaimError);
  if (claimed && claimedForm !== "minimal") {
    // クラウドへ書いた新しい秘密を端末の正式な値にする（restoreFromBackup では作り直さない＝端末とクラウドの秘密をそろえる）
    commitOwnerSecret(playerId, claimedOwnerSecret, { inVault: claimedForm === "vault" });
  } else {
    removePendingOwnerSecret(playerId, claimedOwnerSecret);
  }

  const keepOwnerSecret = claimed && claimedForm !== "minimal";
  const result = await restoreFromBackup(backupId, { keepOwnerSecret, ownerSecretInVault: claimedForm === "vault", mode });
  // 【v443】空きが足りなくて書き戻せなかったとき：コードの問題ではないので、そう言わない（このコードは、空きを作ってから同じものでもう一度使える＝上の「救済」）
  if (!result.ok && result.quota) {
    return { ok: false, quota: true, reason: "この端末の保存の空きが足りないため、データを移せませんでした。この端末のデータは前のままです。いらない写真・動画やアプリのデータを消して空きを作ってから、同じコードでもう一度お試しください。" };
  }
  if (!result.ok) {
    return { ok: false, failure: result.failure ?? null, claimed, reason: describeClaimFailure({ claimed, failure: result.failure }) };
  }
  return result;
}

// 【2026-12-16 v454 ui3・本人の指示 §7「コードの消費と復元の完了がずれて、再試行できなくなる道が無いか」】
// 引き継ぎに失敗したときの文（純粋関数）。前は、どんな失敗でも「無効・期限切れ・使用済み。旧端末で新しいコードを」と出していた。
// しかし、コードの受け付け（所有権の書き換え）が通ったあとに、読み込みだけが通信で失敗した場合：
//   ・旧端末はもう持ち主ではないので、新しいコードを発行できない（発行の前の同期が Rules で断られる）＝言われたとおりにすると行き止まり。
//   ・本当は、同じコードをもう一度送れば済む（claimTransferCode は書き込みが断られても restoreFromBackup を試す＝この端末が持ち主なら成功する）。
// そこで、受け付けが通ったか（claimed）と、読み込みの失敗の種類（failure）で文を分ける。
//   claimed：所有権の書き換えが通った／failure：restoreFromBackup の "not-found"・"not-owner"・"network"・"quota"
export function describeClaimFailure({ claimed, failure }) {
  if (failure === "after-write") {
    return "データはこの端末に入りましたが、最後の処理で止まりました。アプリを開き直して、称号や履歴を確かめてください（同じコードをもう一度送っても大丈夫です）。";
  }
  if (failure === "network") {
    return claimed
      ? "コードは受け付けられましたが、データの読み込み中に通信が切れました。この端末のデータはまだ前のままです。電波の良い所で、同じコードをもう一度送信してください（新しいコードは要りません）。"
      : "通信がうまくいかず、コードを確かめられませんでした。電波の良い所で、同じコードをもう一度送信してください。";
  }
  if (claimed) {
    // 受け付けは通ったのに、持ち主の確認やバックアップの読み込みで止まった（ふつうは起きない）
    return "コードは受け付けられましたが、データを読み込めませんでした。少し待ってから、同じコードをもう一度送信してください。続くときは、データ管理の「データを復旧する」から管理者へ依頼してください。";
  }
  return "このコードは無効か、有効期限切れ、またはすでに使用されています。旧端末で新しいコードを発行し直してください。";
}

// 【2026-12-16 v453 transfer】コードを送る前の確認に使う：今のプレイヤーの「この端末にあるもの」を数える（読むだけ・どこにも送らない）。
// hasData が false なら、今までどおり確認なしで引き継いでよい（初めて開いた端末）。
export function getLocalTransferSummary() {
  const entries = collectLocalBackupEntries();
  return { summary: summarizeEntries(entries), hasData: hasMeaningfulLocalData(entries) };
}

// 【v475 sync】電波が戻ったら、書けていない同期をもう一度試す（確かめる読み込みが圏外で失敗したときのため。
// 止めている（held）ときは試さない＝本人が選ぶまで書かない）
if (typeof globalThis.addEventListener === "function") {
  globalThis.addEventListener("online", () => {
    if (pendingResyncNeeded && lastSyncResult.status !== HELD_STATUS) scheduleBackupSync();
  });
}
