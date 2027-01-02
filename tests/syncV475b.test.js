// 【v475b sync・本人の依頼 2027-01-02 v475b §1〜§2】同期の最終安全確認で足した決まりを固定するテスト。
//   ・取得日：信頼できる日が両方なら早い方／片方だけならそちら／どちらも信頼できなければ元の値のまま（「今」の日付を作らない）
//   ・同時書き込み：書く直前の「比べて交換」の予約（読み込みを増やすのではなく、サーバーが比べてから書く）
//   ・「記録を確認して合わせる」：データの種類ごとの扱い（端末だけ・バックアップだけ・両方・消したもの）
//   ・上書きの前の控え・画面に並べる数・画面の文（開発者の言葉を出さない）
// Firebase には触れない（localStorage は Map の偽物）。複数端末・同時書き込みの流れはエミュレーターの試験
// （C:\EqualLove-ai-lab\v475b\sync\emu\run.mjs）で確かめた。
import {
  readCloudMeta,
  isFreshReservation,
  buildReservationMeta,
  canReserveOver,
  buildSyncedSnapshot,
  commitWriteId,
  readSyncMark,
  addPendingWriteId,
  mergeTitlesTrusted,
  planHeldMerge,
  planOverwriteHold,
  buildHeldComparison,
  describeHeldBackup,
  decideCloudFreshness,
  RESERVATION_TTL_MS,
  SYNC_MARK_STORAGE_KEY,
} from "../js/backupSyncGuard.js";
import { isTrustedTitleDate, chooseTitleDate } from "../js/titleDateTrust.js";
import { planBackupMerge, mergeRestoredAchievementsText } from "../js/identityDataComparison.js";
import { prepareRestoreEntries, writeRestoredEntries } from "../js/backupSync.js";
import { assertEqual } from "./test-utils.js";

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    keys: () => [...map.keys()],
  };
}

const NOW = Date.parse("2027-01-02T12:00:00.000Z");
const opt = { serverNowMs: NOW };
const ach = (ids, at = {}) => JSON.stringify({ schemaVersion: 2, unlockedAchievementIds: ids, unlockedAtById: at });
const achOf = (raw) => JSON.parse(raw);
const T = (d) => `${d}T00:00:00.000Z`;
const hist = (list) => JSON.stringify({ schemaVersion: 1, entries: list.map(([id, playedAt]) => ({ id, schemaVersion: 1, playedAt, modeId: "x" })) });
const histIds = (raw) => JSON.parse(raw).entries.map((e) => e.id);
const P = (d) => Date.parse(T(d));

// ---------------------------------------------------------------------------
// 取得日
// ---------------------------------------------------------------------------
function runTitleDateTests() {
  assertEqual(chooseTitleDate(T("2026-12-10"), T("2026-11-01"), opt), T("2026-11-01"), "v475b 取得日: 両方信頼できる → 早い方");
  assertEqual(chooseTitleDate(T("2026-12-10"), T("2027-05-01"), opt), T("2026-12-10"), "v475b 取得日: 片方が未来 → 信頼できる方（既存の正しい日を変えない）");
  assertEqual(chooseTitleDate(T("2027-05-01"), T("2026-12-10"), opt), T("2026-12-10"), "v475b 取得日: 端末が未来・バックアップが正しい → バックアップの日");
  assertEqual(chooseTitleDate(null, T("2026-12-10"), opt), T("2026-12-10"), "v475b 取得日: 片方にしか無い → その日");
  assertEqual(chooseTitleDate(T("2027-05-01"), T("2027-06-01"), opt), T("2027-05-01"), "v475b 取得日: どちらも未来 → 今ある値（端末）のまま。「今」を作らない");
  assertEqual(chooseTitleDate(null, T("2027-06-01"), opt), T("2027-06-01"), "v475b 取得日: 片方にしか無い未来の日 → 元の値のまま（日付を作らない・消さない）");
  assertEqual(chooseTitleDate(null, null, opt), null, "v475b 取得日: どちらにも無い → 無いまま（取得日不明）");
  assertEqual(isTrustedTitleDate(new Date(NOW + 9 * 60000).toISOString(), opt), true, "v475b 取得日: 10分以内の先は時計のずれの範囲として信頼する");

  // B2（自動で足すとき）：「今」に丸めない
  const future = mergeTitlesTrusted(ach([], {}), ach(["q"], { q: T("2027-03-01") }), opt);
  assertEqual([achOf(future.raw).unlockedAchievementIds, achOf(future.raw).unlockedAtById.q], [["q"], T("2027-03-01")], "v475b 取得日: 端末に無い称号の未来の日付は、称号を足し、日付は元のまま（今に丸めない）");
  const noDate = mergeTitlesTrusted(ach(["a"], {}), ach(["a"], {}), opt);
  assertEqual(noDate.changed, false, "v475b 取得日: 日付の無い称号（古い形・取得日不明）はそのまま（日付を作らない）");
  const noDateCloudOk = mergeTitlesTrusted(ach(["a"], {}), ach(["a"], { a: T("2026-10-01") }), opt);
  assertEqual(achOf(noDateCloudOk.raw).unlockedAtById.a, T("2026-10-01"), "v475b 取得日: 端末に日付が無く、バックアップに信頼できる日があれば、その日");
  const keep = mergeTitlesTrusted(ach(["a"], { a: T("2026-10-05") }), ach(["a"], { a: T("2020-01-01") }), opt);
  assertEqual([keep.changed, achOf(keep.raw).unlockedAtById.a], [false, T("2026-10-05")], "v475b 取得日: 古すぎる日（時計の遅れ）で正しい日を変えない");

  // 引き継ぎ・整理の統合（identityDataComparison）：片方だけ信頼できるときはそちら。ほかは今までどおり早い方
  const merged = (prev, cur) => achOf(mergeRestoredAchievementsText(prev, cur)).unlockedAtById.a;
  assertEqual(merged(ach(["a"], { a: T("2020-01-01") }), ach(["a"], { a: T("2026-10-05") })), T("2026-10-05"), "v475b 取得日（引き継ぎ）: 古すぎる日と正しい日 → 正しい日（前は古すぎる方が残っていた）");
  assertEqual(merged(ach(["a"], { a: T("2026-09-01") }), ach(["a"], { a: T("2026-10-05") })), T("2026-09-01"), "v475b 取得日（引き継ぎ）: 両方正しい → 早い方（今までどおり）");
  assertEqual(merged(ach(["a"], { a: T("2026-01-01") }), ach(["a"], { a: T("2026-03-01") })), T("2026-01-01"), "v475b 取得日（引き継ぎ）: どちらも信頼できない → 今までどおり早い方（前からのテストと同じ）");
  assertEqual(merged(ach(["a"], { a: T("2030-01-01") }), ach(["a"], { a: T("2026-10-05") })), T("2026-10-05"), "v475b 取得日（引き継ぎ）: 未来の日と正しい日 → 正しい日");

  // 古い形の称号データ（unlockedAtById が無い・schemaVersion 1）も読める
  const oldShape = JSON.stringify({ schemaVersion: 1, unlockedAchievementIds: ["a", "b"] });
  const m = mergeTitlesTrusted(oldShape, ach(["b", "c"], { b: T("2026-10-01"), c: T("2026-11-01") }), opt);
  assertEqual([achOf(m.raw).unlockedAchievementIds, achOf(m.raw).unlockedAtById], [["a", "b", "c"], { b: T("2026-10-01"), c: T("2026-11-01") }], "v475b 取得日: 古い形（日付の表が無い）の称号も読め、称号は消えない");
}

// ---------------------------------------------------------------------------
// 同時書き込み：比べて交換の予約
// ---------------------------------------------------------------------------
function runReservationTests() {
  const meta = readCloudMeta({ gen: 3, writeId: "w3", state: "writing", at: NOW - 1000 });
  assertEqual(meta.state, "writing", "v475b 予約: 書いている途中の印を読む");
  assertEqual(readCloudMeta({ gen: 3, writeId: "w3", state: "???" }).state, null, "v475b 予約: 知らない state は無いものとして扱う");
  assertEqual(isFreshReservation(meta, NOW), true, "v475b 予約: 1分以内の予約は「書いている途中」");
  assertEqual(isFreshReservation({ ...meta, at: NOW - RESERVATION_TTL_MS - 1 }, NOW), false, "v475b 予約: 古い予約（途中で閉じた）は途中とみなさない");
  assertEqual(isFreshReservation({ ...meta, at: null }, NOW), true, "v475b 予約: 時刻の無い予約は、途中かもしれないので書かずに待つ");
  assertEqual(isFreshReservation(readCloudMeta({ gen: 3, writeId: "w3", at: NOW }), NOW), false, "v475b 予約: 書き終えた印は途中ではない");
  assertEqual(buildReservationMeta({ cloudGen: 4, writeId: "w5", device: "d", serverTimestampValue: 1 }), { gen: 5, writeId: "w5", state: "writing", device: "d", at: 1 }, "v475b 予約: 予約の値（同じ writeId・gen で本番の印を書く）");
  assertEqual(canReserveOver({ writeId: "w1" }, "w1"), true, "v475b 予約: 確かめたときと同じ印なら交換してよい");
  assertEqual(canReserveOver({ writeId: "w2" }, "w1"), false, "v475b 予約: 確かめたあとに別の書き込みがあれば交換しない（古い中身で書かない）");
  assertEqual(canReserveOver(null, "w1"), false, "v475b 予約: 確かめたあとに古い版のアプリが書いた（印が消えた）なら交換しない");
  assertEqual(canReserveOver(null, null), true, "v475b 予約: 印が無いまま（この版で初めて）なら交換してよい");
  assertEqual(canReserveOver({ writeId: "w9", state: "writing" }, null), false, "v475b 予約: 別の端末の予約があれば交換しない");
  // 自分の予約が通って返事だけ届かなかった：pending の印なので次は same（止まらない）
  const s = memoryStorage();
  addPendingWriteId("b1", "w7", s);
  assertEqual(decideCloudFreshness({ cloudMeta: readCloudMeta({ gen: 2, writeId: "w7", state: "writing", at: NOW }), mark: readSyncMark("b1", s) }).decision, "same", "v475b 予約: 自分が置いた予約は自分の印（same）");
}

// ---------------------------------------------------------------------------
// 最後に書けた中身の目印
// ---------------------------------------------------------------------------
function runSnapshotTests() {
  const entries = {
    unifiedPlayHistory: hist([["h2", P("2026-12-20")], ["h1", P("2026-12-10")]]),
    playlists: JSON.stringify([{ playlistId: "pl-1", songIds: [] }, { playlistId: "pl-2", songIds: [] }]),
    customQuizPresets: JSON.stringify({ presets: [{ id: "qp-1" }] }),
    favoriteSongs: '["s1"]',
  };
  const snap = buildSyncedSnapshot(entries);
  assertEqual(snap, { h: { unifiedPlayHistory: P("2026-12-20") }, c: { playlists: ["pl-1", "pl-2"], customQuizPresets: ["qp-1"] } }, "v475b 目印: 履歴の一番新しい時刻と、プレイリスト・問題セットの id だけを覚える（中身は覚えない）");
  const s = memoryStorage();
  commitWriteId("b1", "w1", 1, s, snap);
  assertEqual(readSyncMark("b1", s).synced, snap, "v475b 目印: 書けたときに覚える");
  commitWriteId("b1", "w2", 2, s);
  assertEqual(readSyncMark("b1", s).synced, snap, "v475b 目印: 目印を渡さない書き込みでは前の目印のまま");
  const old = memoryStorage({ [SYNC_MARK_STORAGE_KEY]: JSON.stringify({ b1: { own: ["w0"], pending: [], gen: 1, ack: null } }) });
  assertEqual([readSyncMark("b1", old).own, readSyncMark("b1", old).synced], [["w0"], undefined], "v475b 目印: v475 の形の印（目印なし）も読める");
  const broken = memoryStorage({ [SYNC_MARK_STORAGE_KEY]: JSON.stringify({ b1: { own: ["w0"], synced: { h: { unifiedPlayHistory: "x", other: 1 }, c: { playlists: "x" } } } }) });
  assertEqual(readSyncMark("b1", broken).synced, { h: {}, c: {} }, "v475b 目印: 形の違う目印は使わない（壊れた値で判断しない）");
}

// ---------------------------------------------------------------------------
// 「記録を確認して合わせる」：データの種類ごとの表（NOTES の表と同じ）
// ---------------------------------------------------------------------------
function runHeldMergeTableTests() {
  const lastWrite = P("2026-12-15"); // この端末が最後にバックアップへ書いたときの、一番新しい履歴
  const synced = { h: { unifiedPlayHistory: lastWrite }, c: { playlists: ["pl-old", "pl-both"], customQuizPresets: ["qp-old"] } };
  const device = {
    achievements: ach(["t-both", "t-device"], { "t-both": T("2026-12-01"), "t-device": T("2026-12-02") }),
    unifiedPlayHistory: hist([
      ["h-device-new", P("2026-12-20")], // 最後に書いたあと、この端末で遊んだ
      ["h-both", P("2026-12-12")],
      ["h-deleted-in-backup", P("2026-12-11")], // 最後に書いたときはあった → バックアップの方で消した
    ]),
    "highScore.intro.10": "8",
    "timeAttackBest.all": "60000",
    weakSongStats: JSON.stringify({ schemaVersion: 1, songs: { s1: { wrong: 1 } } }),
    instantChallengeClears: JSON.stringify({ schemaVersion: 2, clearedCombos: { a: { clearedAt: T("2026-12-01") } } }),
    favoriteSongs: '["f-both","f-device"]',
    favoriteSongsLog: JSON.stringify({ removed: {}, added: {} }),
    playlists: JSON.stringify([{ playlistId: "pl-both", songIds: [] }, { playlistId: "pl-old", songIds: [] }, { playlistId: "pl-new", songIds: [] }]),
    customQuizPresets: JSON.stringify({ presets: [{ id: "qp-old" }] }),
    oshiMembers: JSON.stringify({ mostOshiMemberId: "m-device", favoriteMemberIds: ["m-device"] }),
    "publicProfile.enabled": "true",
  };
  const cloud = {
    achievements: ach(["t-both", "t-cloud"], { "t-both": T("2026-11-20"), "t-cloud": T("2026-12-05") }),
    unifiedPlayHistory: hist([
      ["h-cloud", P("2026-12-18")],
      ["h-both", P("2026-12-12")],
    ]),
    "highScore.intro.10": "9",
    "timeAttackBest.all": "70000",
    weakSongStats: JSON.stringify({ schemaVersion: 1, songs: { s1: { wrong: 3 } } }),
    instantChallengeClears: JSON.stringify({ schemaVersion: 2, clearedCombos: { b: { clearedAt: T("2026-12-03") } } }),
    favoriteSongs: '["f-both","f-cloud"]',
    favoriteSongsLog: JSON.stringify({ removed: {}, added: {} }),
    playlists: JSON.stringify([{ playlistId: "pl-both", songIds: [] }]),
    customQuizPresets: JSON.stringify({ presets: [] }),
    oshiMembers: JSON.stringify({ mostOshiMemberId: "m-cloud", favoriteMemberIds: ["m-cloud"] }),
    "publicProfile.enabled": "false",
  };
  const plan = planHeldMerge(device, cloud, { synced, now: NOW, serverNowMs: NOW });
  const e = plan.entries;
  const a = achOf(e.achievements);
  assertEqual(a.unlockedAchievementIds, ["t-both", "t-device", "t-cloud"], "v475b 合わせる 称号: 端末だけ・両方・バックアップだけ、全部残す（称号は消えない）");
  assertEqual([a.unlockedAtById["t-both"], a.unlockedAtById["t-device"], a.unlockedAtById["t-cloud"]], [T("2026-11-20"), T("2026-12-02"), T("2026-12-05")], "v475b 合わせる 取得日: 両方にある称号は信頼できる早い方・片方だけの称号はその日");
  assertEqual(histIds(e.unifiedPlayHistory), ["h-device-new", "h-cloud", "h-both"], "v475b 合わせる 履歴: バックアップだけ・端末だけ（最後に書いたあと）・両方（1件）を残し、バックアップの方で消した記録は戻さない");
  assertEqual([e["highScore.intro.10"], e["timeAttackBest.all"]], ["9", "60000"], "v475b 合わせる 自己ベスト: 区分ごとに良い方（得点は高い方・タイムは短い方）");
  assertEqual(JSON.parse(e.weakSongStats).songs.s1.wrong, 3, "v475b 合わせる 苦手曲の集計: 足し算しない。バックアップの値（この端末の値は控え）");
  assertEqual(Object.keys(JSON.parse(e.instantChallengeClears).clearedCombos).sort(), ["a", "b"], "v475b 合わせる 一瞬チャレンジのクリア: 両方を残す");
  assertEqual(JSON.parse(e.favoriteSongs).sort(), ["f-both", "f-cloud", "f-device"], "v475b 合わせる お気に入り: 両方（外した記録のある曲は別の試験）");
  assertEqual(JSON.parse(e.playlists).map((p) => p.playlistId), ["pl-both", "pl-new"], "v475b 合わせる プレイリスト: 最後に書いたあとに作ったものは残し、バックアップの方で消したもの（pl-old）は戻さない");
  assertEqual(JSON.parse(e.customQuizPresets).presets, [], "v475b 合わせる オリジナル問題: バックアップの方で消したものは戻さない");
  assertEqual(JSON.parse(e.oshiMembers).mostOshiMemberId, "m-cloud", "v475b 合わせる 推しメン: 1つしか持てない値はバックアップの方");
  assertEqual(e["publicProfile.enabled"], "false", "v475b 合わせる 公開設定: 片方でも非公開なら非公開（勝手に公開を広げない）");
  const holds = JSON.parse(e.identityMergeHold).holds;
  const heldKeys = holds.flatMap((h) => h.items.map((item) => item.key)).sort();
  assertEqual(heldKeys, ["customQuizPresets", "oshiMembers", "playlists", "unifiedPlayHistory", "weakSongStats"], "v475b 合わせる 控え: 戻さなかった記録と、この端末の値（推し・苦手曲の集計）は「保留の控え」に残す（消さない）");
  assertEqual(holds.every((h) => h.kind === "transfer-merge"), true, "v475b 合わせる 控え: 今ある控えの画面（入れ替え）で戻せる種類");
  const histHold = holds.flatMap((h) => h.items).find((item) => item.key === "unifiedPlayHistory");
  assertEqual(histIds(histHold.previous).includes("h-deleted-in-backup") && histHold.current === e.unifiedPlayHistory, true, "v475b 合わせる 控え: 入れ替えると、戻さなかった記録も入った一覧になる");
  assertEqual([plan.report.fromCloud.titles, plan.report.fromCloud.history], [1, 1], "v475b 合わせる: バックアップから足す数（称号1・履歴1）");
  assertEqual(plan.report.keptDeletedInBackup.map((x) => [x.key, x.count]), [["unifiedPlayHistory", 1], ["playlists", 1], ["customQuizPresets", 1]], "v475b 合わせる: 戻さなかった数を種類ごとに数える");

  // お気に入り：外した記録のある曲は戻さない（v455 の決まりをそのまま使う）
  const favDevice = { favoriteSongs: '["f1"]', favoriteSongsLog: JSON.stringify({ removed: { f2: P("2026-12-20") }, added: { f1: P("2026-11-01") } }) };
  const favCloud = { favoriteSongs: '["f1","f2"]', favoriteSongsLog: JSON.stringify({ removed: {}, added: { f1: P("2026-11-01"), f2: P("2026-12-01") } }) };
  const fav = planHeldMerge(favDevice, favCloud, { synced, now: NOW });
  assertEqual(JSON.parse(fav.entries.favoriteSongs), ["f1"], "v475b 合わせる お気に入り: この端末で外した曲（外した記録がある）は戻さない");

  // 目印が無い（この版でまだ書いていない）：消したかどうか分からないので両方を残し、そう伝える
  const unknown = planHeldMerge({ unifiedPlayHistory: device.unifiedPlayHistory }, { unifiedPlayHistory: cloud.unifiedPlayHistory }, { synced: null, now: NOW });
  assertEqual([histIds(unknown.entries.unifiedPlayHistory).length, unknown.report.unknownBase], [4, ["プレイ履歴"]], "v475b 合わせる: 目印が無いときは両方を残し、「分からない」種類を伝える");

  // 最後に書いたときに無かった種類の履歴：全部この端末で新しくできた記録なので残す
  const fresh = planHeldMerge({ timeAttackHistory: hist([["ta1", P("2026-12-01")]]) }, { timeAttackHistory: hist([["ta0", P("2026-11-01")]]) }, { synced, now: NOW });
  assertEqual(histIds(fresh.entries.timeAttackHistory), ["ta1", "ta0"], "v475b 合わせる: 最後に書いたときに無かった種類の履歴は、全部残す");

  // 片方にしか無いキー：もう片方の値がそのまま残る
  const onlyOne = planHeldMerge({ "highScore.a": "5" }, { "highScore.b": "7" }, { synced, now: NOW });
  assertEqual([onlyOne.entries["highScore.a"], onlyOne.entries["highScore.b"]], ["5", "7"], "v475b 合わせる: 片方にしか無い記録は、そのまま残す");
}

// 復元の書き込み（prepareRestoreEntries → writeRestoredEntries）を通しても、称号の日付は合わせた値のまま
function runHeldMergeRestoreTests() {
  const device = { achievements: ach(["a"], { a: T("2027-05-01") }) };
  const cloud = { achievements: ach(["a"], { a: T("2027-04-01") }), syncMeta: { gen: 1, writeId: "w" } };
  const prepared = prepareRestoreEntries(cloud, { mode: "held-merge", deviceEntries: device, now: NOW, serverNowMs: NOW });
  assertEqual(prepared.achievementsFinal, true, "v475b 合わせる: 称号は合わせ済みとして書く");
  const s = memoryStorage({ "equalLoveIntroQuiz.achievements": device.achievements });
  writeRestoredEntries(prepared.entriesToWrite, s, { achievementsFinal: true });
  assertEqual(achOf(s.getItem("equalLoveIntroQuiz.achievements")).unlockedAtById.a, T("2027-05-01"), "v475b 合わせる: どちらも信頼できない日付なら、端末の元の値を変えない");
  assertEqual(s.getItem("equalLoveIntroQuiz.syncMeta"), null, "v475b 合わせる: 書いた印（syncMeta）は端末へ書かない");
  // 引き継ぎ（transfer の merge）の道は今までどおり
  const transfer = prepareRestoreEntries({ achievements: ach(["b"], { b: T("2026-10-01") }) }, { mode: "merge", deviceEntries: { achievements: ach(["a"], { a: T("2026-09-01") }) }, now: NOW });
  assertEqual([transfer.achievementsFinal, achOf(transfer.entriesToWrite.achievements).unlockedAchievementIds.sort()], [false, ["a", "b"]], "v475b: 引き継ぎの統合の道は今までどおり");
}

// ---------------------------------------------------------------------------
// 上書きの前の控え
// ---------------------------------------------------------------------------
function runOverwriteHoldTests() {
  const device = { "highScore.x": "9", "highScore.y": "3", oshiMembers: '{"mostOshiMemberId":"m1"}', unifiedPlayHistory: hist([["h1", 1]]), achievements: ach(["a"]) };
  const cloud = { "highScore.x": "5", "highScore.y": "8", oshiMembers: '{"mostOshiMemberId":"m2"}', unifiedPlayHistory: hist([["h2", 2]]), achievements: ach(["b"]), "highScore.z": "4" };
  const r = planOverwriteHold(device, cloud, { now: NOW });
  assertEqual(r.keptKeys.sort(), ["highScore.y", "oshiMembers"], "v475b 上書き: バックアップの方が良い自己ベスト・違う設定だけを控えに（この端末の方が良い記録・履歴・称号は入れない）");
  const hold = JSON.parse(r.holdRaw).holds.at(-1);
  assertEqual([hold.kind, hold.items.find((i) => i.key === "highScore.y").previous], ["transfer-merge", "8"], "v475b 上書き: 控えには入れ替えて戻せる形で残す");
  assertEqual(planOverwriteHold({ "highScore.x": "9" }, { "highScore.x": "9" }).holdRaw, null, "v475b 上書き: 失われるものが無ければ控えを作らない");
}

// ---------------------------------------------------------------------------
// 画面に並べる数・文
// ---------------------------------------------------------------------------
function runComparisonAndTextTests() {
  const device = { achievements: ach(["a", "b"]), unifiedPlayHistory: hist([["h1", 1]]) };
  const cloud = { achievements: ach(["a", "b", "c"]), unifiedPlayHistory: hist([["h1", 1], ["h2", 2]]), favoriteSongs: '["s"]' };
  const c = buildHeldComparison(device, cloud, { cloudSavedAt: NOW, deviceSavedAt: null });
  assertEqual(c.rows, [
    { label: "称号", device: "2個", cloud: "3個" },
    { label: "プレイ履歴", device: "1件", cloud: "2件" },
    { label: "お気に入り曲", device: "なし", cloud: "1曲" },
  ], "v475b 比べる数: 数えられた種類だけを並べる（両方に無い種類は出さない）");
  assertEqual([c.cloudSavedAt, c.deviceSavedAt], [NOW, null], "v475b 比べる数: 分からない時刻は null（推測で出さない）");

  const d = describeHeldBackup({ cloudAt: NOW, cloudOnly: { history: 2, bests: 1, otherLabels: ["推しメン"] }, titlesAdded: 1, comparison: c, mergePreview: { fromCloudHistory: 2, deletedInBackup: 1, unknownBase: [] }, overwriteHeldCount: 1 }, { formatTime: () => "1月2日 21:00" });
  assertEqual(d.choices.map((x) => x.label), ["記録を確認して合わせる（おすすめ）", "この端末の記録で上書きする", "あとで決める"], "v475b 文: 選択肢は本人の案の言葉");
  const all = JSON.stringify(d);
  assertEqual(/第\d+版|syncMeta|writeId|gen|backupId|UID/.test(all), false, "v475b 文: 開発者の言葉（第○版・syncMeta・writeId・gen・backupId・UID）を出さない");
  assertEqual(d.choices[0].note.includes("バックアップの方で消した記録（1件）は戻しません"), true, "v475b 文: 合わせるの説明に、消した記録を戻さないことを書く（実際の処理と同じ）");
  assertEqual(d.choices[1].note.includes("プレイ履歴 2件") && d.choices[1].note.includes("称号は消えません"), true, "v475b 文: 上書きの説明に、失われる記録の数を書く");
  assertEqual(d.comparisonTimes, ["バックアップが最後に保存された：1月2日 21:00"], "v475b 文: 分からない時刻（この端末の最後のバックアップ）は出さない");
  const none = describeHeldBackup({});
  assertEqual([none.comparison, none.comparisonTimes], [null, []], "v475b 文: 数が無ければ比べる表を出さない");
}

export function runSyncV475bTests() {
  runTitleDateTests();
  runReservationTests();
  runSnapshotTests();
  runHeldMergeTableTests();
  runHeldMergeRestoreTests();
  runOverwriteHoldTests();
  runComparisonAndTextTests();
}

// ---------------------------------------------------------------------------
// 画面（ブラウザだけ）：開いただけ・閉じただけ・1回押しただけでは何も選ばない／先の日付を日付として出さない
// ---------------------------------------------------------------------------
export async function runSyncV475bBrowserTests() {
  if (typeof document === "undefined") return;
  const { renderBackupHoldDialog } = await import("../js/backupHoldDialog.js");
  const { formatUnlockedDate } = await import("../js/achievementList.js");
  const info = {
    cloudAt: NOW,
    cloudOnly: { history: 2, bests: 1, otherLabels: ["推しメン"] },
    titlesAdded: 1,
    comparison: { rows: [{ label: "称号", device: "3個", cloud: "3個" }, { label: "プレイ履歴", device: "10件", cloud: "12件" }], cloudSavedAt: NOW, deviceSavedAt: NOW - 86400000 },
    mergePreview: { fromCloudHistory: 2, deletedInBackup: 0, unknownBase: [] },
    overwriteHeldCount: 1,
  };
  const chosen = [];
  const dialog = document.createElement("dialog");
  document.body.append(dialog);
  renderBackupHoldDialog(dialog, info, { onChoose: (id) => chosen.push(id) });
  assertEqual(chosen, [], "v475b 画面: 開いただけでは何も選ばない（何も書かない）");
  const rows = [...dialog.querySelectorAll(".backup-hold-compare tbody tr")].map((tr) => [...tr.children].map((c) => c.textContent));
  assertEqual(rows, [["称号", "3個", "3個"], ["プレイ履歴", "10件", "12件"]], "v475b 画面: この端末とバックアップの数を並べる");
  assertEqual(dialog.querySelectorAll(".backup-hold-time").length, 2, "v475b 画面: 最後に保存した時刻を2つ出す（分かるときだけ）");
  assertEqual(/第\d+版|syncMeta|writeId/.test(dialog.textContent), false, "v475b 画面: 開発者の言葉が出ない");
  const keep = dialog.querySelector('[data-choice="keep-device"]');
  keep.click();
  assertEqual([chosen, keep.dataset.armed, keep.querySelector("b").textContent], [[], "1", "もう一度押すと上書きします"], "v475b 画面: 上書きは1回押しただけでは進まない");
  dialog.querySelector(".backup-hold-close").click();
  assertEqual(chosen, ["later"], "v475b 画面: ×は「あとで決める」と同じ（上書きしない）");
  keep.click();
  assertEqual(chosen, ["later", "keep-device"], "v475b 画面: 2回押したときだけ上書きを選ぶ");
  dialog.remove();
  assertEqual(formatUnlockedDate("2026-12-01T00:00:00.000Z", NOW), "2026/12/1 獲得", "v475b 画面: ふつうの取得日は今までどおり出す");
  assertEqual(formatUnlockedDate("2027-03-01T00:00:00.000Z", NOW), null, "v475b 画面: 先の（未来の）取得日は日付として出さない（「取得済み」と出る）。保存の値は変えない");
}
