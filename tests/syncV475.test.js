// 【v475 sync・本人の依頼 2027-01-02 §1】クラウドのバックアップを古い端末の中身で自動で上書きしない（案B1）＋称号は消えない（案B2）の試作。
// js/backupSyncGuard.js の純粋な部品を確かめる（Firebase には触れない。localStorage は Map の偽物を渡す）。
// 複数端末・古い中身に戻った端末・古い版のアプリ・圏外・同時書き込みなどの流れは、エミュレーターの試験
// （C:\EqualLove-ai-lab\v475\sync\emu\run.mjs）で確かめた。ここでは判定の決まりそのものを固定する。
import {
  decideCloudFreshness,
  readCloudMeta,
  cloudTokenOf,
  buildSyncMeta,
  readSyncMark,
  addPendingWriteId,
  commitWriteId,
  removePendingWriteId,
  acknowledgeCloudToken,
  isTrustedTitleDate,
  chooseTitleDate,
  mergeTitlesTrusted,
  findCloudOnlyRecords,
  countCloudOnlyHistory,
  shouldHoldWrite,
  describeHeldBackup,
  getDeviceMark,
  SYNC_META_FIELD,
} from "../js/backupSyncGuard.js";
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
const ach = (ids, at = {}) => JSON.stringify({ schemaVersion: 2, unlockedAchievementIds: ids, unlockedAtById: at });
const hist = (ids, base = Date.parse("2026-12-01T00:00:00.000Z")) => JSON.stringify({ schemaVersion: 1, entries: ids.map((id, i) => ({ id, playedAt: base - i * 1000, modeId: "x" })) });

function runMarkTests() {
  const s = memoryStorage();
  assertEqual(readSyncMark("b1", s), null, "v475sync: まだ書いたことが無ければ印は無い");
  addPendingWriteId("b1", "w1", s);
  assertEqual(readSyncMark("b1", s).pending, ["w1"], "v475sync: 送る前に返事待ちの印として控える");
  commitWriteId("b1", "w1", 3, s);
  const m = readSyncMark("b1", s);
  assertEqual([m.own, m.pending, m.gen], [["w1"], [], 3], "v475sync: 書けたら自分の印にし、版番号を覚える");
  addPendingWriteId("b1", "w2", s);
  removePendingWriteId("b1", "w2", s);
  assertEqual(readSyncMark("b1", s).pending, [], "v475sync: 断られた印は控えから消す");
  for (let i = 0; i < 12; i += 1) commitWriteId("b1", `x${i}`, i, s);
  assertEqual(readSyncMark("b1", s).own.length, 8, "v475sync: 自分の印は新しい8個まで");
  assertEqual(readSyncMark("b2", s), null, "v475sync: 印は backupId ごと（別のプレイヤーの印と混ざらない）");
  acknowledgeCloudToken("b1", "cloud-w", s);
  assertEqual(readSyncMark("b1", s).ack, "cloud-w", "v475sync: 本人が選んだクラウドの印を覚える");
  commitWriteId("b1", "w9", 20, s);
  assertEqual(readSyncMark("b1", s).ack, null, "v475sync: 次に書けたら、選んだ印は要らなくなる");
  const broken = memoryStorage({ "equalLoveIntroQuiz.backupSyncMark.v1": "{壊れた" });
  assertEqual(readSyncMark("b1", broken), null, "v475sync: 壊れた印は無いものとして扱う（今までどおりの動きになる）");
  const d1 = getDeviceMark(s);
  assertEqual([/^[0-9a-f]{24}$/.test(d1), getDeviceMark(s) === d1], [true, true], "v475sync: 端末の印は1回作ったら同じ値（乱数。個人の情報は入らない）");
}

function runDecisionTests() {
  const meta = readCloudMeta({ gen: 5, writeId: "w5", device: "d", at: NOW });
  const mark = { own: ["w5", "w4"], pending: [], gen: 5, ack: null };
  assertEqual(decideCloudFreshness({ cloudMeta: meta, cloudUpdatedAt: NOW, mark }).decision, "same", "v475sync: クラウドが自分の最後の書き込みなら same（書いてよい）");
  assertEqual(decideCloudFreshness({ cloudMeta: meta, mark: { own: ["w3"], pending: ["w5"], gen: 3, ack: null } }).decision, "same", "v475sync: 返事待ちの印（書けたのに返事が届かなかった）も自分の書き込み");
  assertEqual(decideCloudFreshness({ cloudMeta: meta, mark: { own: ["w3"], pending: [], gen: 3, ack: null } }).decision, "cloud-newer", "v475sync: 知らない印ならクラウドの方が新しい（cloud-newer）");
  assertEqual(decideCloudFreshness({ cloudMeta: meta, mark: null }).decision, "cloud-newer", "v475sync: 端末に印が無いのにクラウドに新しい版の印がある＝端末が古く戻った");
  assertEqual(decideCloudFreshness({ cloudMeta: null, cloudUpdatedAt: NOW, mark: null }).decision, "first", "v475sync: どちらにも印が無い＝この版の初めての同期（first）");
  assertEqual(decideCloudFreshness({ cloudMeta: null, cloudUpdatedAt: NOW, mark }).decision, "legacy-writer", "v475sync: 端末は書いたことがあるのに印が消えた＝古い版のアプリが書いた");
  const ackToken = cloudTokenOf(null, NOW);
  assertEqual(decideCloudFreshness({ cloudMeta: null, cloudUpdatedAt: NOW, mark: { ...mark, ack: ackToken } }).decision, "same", "v475sync: 選んだ古い版の記録（legacy:updatedAt）も same");
  assertEqual(decideCloudFreshness({ cloudMeta: meta, mark: { own: [], pending: [], gen: 0, ack: "w5" } }).decision, "same", "v475sync: 復元・本人が選んだクラウドの印は same");
  // 時計を使わない：端末の時計がどれだけずれていても、判定は印だけで決まる
  const realNow = Date.now;
  try {
    Date.now = () => realNow() + 400 * 86400000;
    assertEqual(decideCloudFreshness({ cloudMeta: meta, mark: { own: ["w3"], pending: [], gen: 3, ack: null } }).decision, "cloud-newer", "v475sync: 端末の時計が400日進んでいても判定は同じ（時計を使わない）");
  } finally {
    Date.now = realNow;
  }
  assertEqual(readCloudMeta({ gen: 2 }), null, "v475sync: writeId の無い印は印として扱わない");
  assertEqual(readCloudMeta("文字"), null, "v475sync: 形の違う印は無いものとして扱う");
  assertEqual(buildSyncMeta({ cloudGen: 4, writeId: "w", device: "d", serverTimestampValue: { ".sv": "timestamp" } }), { gen: 5, writeId: "w", device: "d", at: { ".sv": "timestamp" } }, "v475sync: 書く印は クラウドの版＋1・乱数・端末の印・サーバーの時刻");
}

function runTitleDateTests() {
  const opt = { serverNowMs: NOW };
  assertEqual(isTrustedTitleDate("2026-12-31T10:00:00.000Z", opt), true, "v475sync: ふつうの過去の日付は信頼できる");
  assertEqual(isTrustedTitleDate("2027-02-11T10:00:00.000Z", opt), false, "v475sync: サーバーの今より先（未来）の日付は信頼しない");
  assertEqual(isTrustedTitleDate(new Date(NOW + 5 * 60000).toISOString(), opt), true, "v475sync: 10分以内の先はずれの範囲として信頼する");
  assertEqual(isTrustedTitleDate("2025-05-01T00:00:00.000Z", opt), false, "v475sync: 称号の仕組みより前（2026-08-01 より前）の日付は信頼しない");
  assertEqual(isTrustedTitleDate("あした", opt), false, "v475sync: 日付として読めない値は信頼しない");
  assertEqual(chooseTitleDate("2026-12-10T00:00:00.000Z", "2026-11-01T00:00:00.000Z", opt), "2026-11-01T00:00:00.000Z", "v475sync: 両方信頼できれば早い方");
  assertEqual(chooseTitleDate("2026-12-10T00:00:00.000Z", "2025-01-01T00:00:00.000Z", opt), "2026-12-10T00:00:00.000Z", "v475sync: 早くても信頼できない日付（時計の遅れ）は選ばない");
  assertEqual(chooseTitleDate("2027-03-01T00:00:00.000Z", "2026-12-20T00:00:00.000Z", opt), "2026-12-20T00:00:00.000Z", "v475sync: 端末が未来の日付なら、クラウドの信頼できる日付");
  assertEqual(chooseTitleDate("2027-03-01T00:00:00.000Z", "2027-04-01T00:00:00.000Z", opt), "2027-03-01T00:00:00.000Z", "v475sync: どちらも信頼できなければ端末の値のまま（変えない）");
}

function runMergeTitlesTests() {
  const opt = { serverNowMs: NOW };
  const device = ach(["a", "b"], { a: "2026-10-01T00:00:00.000Z", b: "2026-12-01T00:00:00.000Z" });
  const cloud = ach(["b", "c"], { b: "2026-11-01T00:00:00.000Z", c: "2026-12-24T00:00:00.000Z" });
  const r = mergeTitlesTrusted(device, cloud, opt);
  const v = JSON.parse(r.raw);
  assertEqual(v.unlockedAchievementIds, ["a", "b", "c"], "v475sync: 称号は和集合（端末の並びのまま、クラウドにだけある称号を後ろに足す）");
  assertEqual([v.unlockedAtById.a, v.unlockedAtById.b, v.unlockedAtById.c], ["2026-10-01T00:00:00.000Z", "2026-11-01T00:00:00.000Z", "2026-12-24T00:00:00.000Z"], "v475sync: 取得日は信頼できる早い方・足した称号はクラウドの日");
  assertEqual([r.addedFromCloud, r.datesChanged.length], [["c"], 1], "v475sync: 足した称号と変えた取得日を数える");
  const same = mergeTitlesTrusted(device, device, opt);
  assertEqual([same.changed, same.raw === device], [false, true], "v475sync: 同じなら文字列もそのまま（余計な書き込みをしない）");
  const onlyDevice = mergeTitlesTrusted(ach(["a", "z"], { a: "2026-10-01T00:00:00.000Z", z: "2026-12-30T00:00:00.000Z" }), ach(["a"], { a: "2026-10-01T00:00:00.000Z" }), opt);
  assertEqual(JSON.parse(onlyDevice.raw).unlockedAchievementIds, ["a", "z"], "v475sync: 端末にだけある称号は消さない（B2 は足すだけ）");
  const future = mergeTitlesTrusted(ach(["b"], { b: "2026-12-20T00:00:00.000Z" }), ach(["b"], { b: "2027-03-01T00:00:00.000Z" }), opt);
  assertEqual([future.changed, JSON.parse(future.raw).unlockedAtById.b], [false, "2026-12-20T00:00:00.000Z"], "v475sync: クラウドの未来の日付で端末の取得日を変えない");
  const futureOnlyCloud = mergeTitlesTrusted(ach([], {}), ach(["q"], { q: "2027-03-01T00:00:00.000Z" }), opt);
  assertEqual(JSON.parse(futureOnlyCloud.raw).unlockedAchievementIds, ["q"], "v475sync: 日付が信頼できなくても称号そのものは足す（称号を落とさない）");
  // 【v475b】本人の依頼 §1【取得日】：根拠なく「今」に丸めるのをやめた。元の値をそのまま残す（画面は「取得済み」と出す）
  assertEqual(JSON.parse(futureOnlyCloud.raw).unlockedAtById.q, "2027-03-01T00:00:00.000Z", "v475b: 端末に無い称号のクラウドの未来の日付は「今」に丸めず、元の値のまま残す（日付を作らない）");
  const oldOnlyCloud = mergeTitlesTrusted(ach([], {}), ach(["o"], { o: "2020-01-01T00:00:00.000Z" }), opt);
  assertEqual(JSON.parse(oldOnlyCloud.raw).unlockedAtById.o, "2020-01-01T00:00:00.000Z", "v475sync: 古すぎる日付（時計の遅れ）は正しい日が分からないので、そのまま残す（日付を作らない）");
  assertEqual(mergeTitlesTrusted(device, "{壊れた", opt).raw, device, "v475sync: クラウドの称号が読めなければ端末の値のまま");
  assertEqual(mergeTitlesTrusted("{壊れた", cloud, opt).raw, "{壊れた", "v475sync: 端末の称号が読めなければ触らない（壊れた値を別の値で消さない）");
  assertEqual(mergeTitlesTrusted(undefined, cloud, opt).raw, cloud, "v475sync: 端末に称号が無ければクラウドの値");
  const extra = JSON.parse(mergeTitlesTrusted(JSON.stringify({ schemaVersion: 2, unlockedAchievementIds: ["a"], unlockedAtById: {}, note: "keep" }), cloud, opt).raw);
  assertEqual(extra.note, "keep", "v475sync: 称号の値のほかの項目は端末の値を残す");
}

function runCloudOnlyTests() {
  const device = { achievements: ach(["a"]), unifiedPlayHistory: hist(["h1"]), favoriteSongs: '["s1"]', "timeAttackBest.all": "90000" };
  const cloud = { achievements: ach(["a", "b"]), unifiedPlayHistory: hist(["h2", "h1"]), favoriteSongs: '["s1","s2"]', "timeAttackBest.all": "80000", weakSongStats: '{"x":1}' };
  const r = findCloudOnlyRecords(cloud, device);
  assertEqual([r.titles, r.history, r.bests], [1, 1, 1], "v475sync: クラウドにだけある称号・履歴・良い自己ベストを数える");
  assertEqual(r.otherKeys.sort(), ["favoriteSongs", "weakSongStats"], "v475sync: 値の違うそのほかのキー（お気に入り・苦手曲の集計）も見せる");
  const onlyDeviceNew = findCloudOnlyRecords({ favoriteSongs: '["s1"]' }, { favoriteSongs: '["s1"]', playlists: "[1]" });
  assertEqual(onlyDeviceNew.otherKeys, [], "v475sync: 端末にだけあるキーは失われないので数えない");
  assertEqual(shouldHoldWrite("cloud-newer", r), true, "v475sync: cloud-newer でクラウドにだけある記録があれば止める");
  assertEqual(shouldHoldWrite("cloud-newer", findCloudOnlyRecords({ achievements: ach(["a", "b"]) }, { achievements: ach(["a"]) })), false, "v475sync: 違いが称号だけなら止めない（称号は B2 で先に足す）");
  assertEqual(shouldHoldWrite("legacy-writer", findCloudOnlyRecords({ favoriteSongs: '["s2"]' }, { favoriteSongs: '["s1"]' })), false, "v475sync: 古い版が書いた場合、お気に入りの違いだけでは止めない（この端末の変更の方が新しいのがふつう）");
  assertEqual(shouldHoldWrite("first", findCloudOnlyRecords({ unifiedPlayHistory: hist(["h9", "h1"]) }, { unifiedPlayHistory: hist(["h1"]) })), true, "v475sync: 初めての同期でもクラウドにだけ履歴があれば止める（この版へ上がる前に古く戻った端末）");
  assertEqual(shouldHoldWrite("same", r), false, "v475sync: same なら止めない");
  // 履歴の上限：端末が上限いっぱいなら、端末の一番古い記録より前のもの（上限で自然に捨てた分）は数えない
  const full = Array.from({ length: 100 }, (_, i) => `n${i}`);
  const deviceFull = hist(full, Date.parse("2026-12-10T00:00:00.000Z"));
  const cloudOlder = JSON.stringify({ schemaVersion: 1, entries: [...JSON.parse(hist(full.slice(0, 99), Date.parse("2026-12-10T00:00:00.000Z"))).entries, { id: "old", playedAt: Date.parse("2026-01-01T00:00:00.000Z") }] });
  assertEqual(countCloudOnlyHistory("playHistory", cloudOlder, deviceFull), 0, "v475sync: 上限で捨てた古い履歴は止める理由にしない");
  assertEqual(countCloudOnlyHistory("playHistory", hist(["new", ...full.slice(0, 99)], Date.parse("2026-12-11T00:00:00.000Z")), deviceFull), 1, "v475sync: 端末の記録より新しい、クラウドにだけある履歴は数える");
}

function runRestoreCompatTests() {
  // クラウドの payload には書いた印（syncMeta：オブジェクト）が入る。復元はそれを端末へ書かない（v474 も同じ決まり：文字列でない値は飛ばす）
  const entries = { achievements: ach(["a"]), [SYNC_META_FIELD]: { gen: 3, writeId: "w3" } };
  const prepared = prepareRestoreEntries(entries, { mode: "merge", deviceEntries: {} });
  assertEqual(SYNC_META_FIELD in prepared.incomingLogical, false, "v475sync: 統合の計画に書いた印は入らない");
  const s = memoryStorage();
  writeRestoredEntries(entries, s);
  assertEqual(s.keys().some((k) => k.includes(SYNC_META_FIELD)), false, "v475sync: 復元しても端末に syncMeta のキーは増えない");
  assertEqual(s.getItem("equalLoveIntroQuiz.achievements"), entries.achievements, "v475sync: ほかのキーは今までどおり戻る");
  // 古いバックアップ（印が無い）も今までどおり戻せる
  const s2 = memoryStorage();
  writeRestoredEntries({ achievements: ach(["old"]) }, s2);
  assertEqual(JSON.parse(s2.getItem("equalLoveIntroQuiz.achievements")).unlockedAchievementIds, ["old"], "v475sync: 印の無い古いバックアップも戻せる");
}

function runDescribeTests() {
  // 【v475b】本人の依頼 §2：開発者の言葉（第○版など）を出さない・選択肢は本人の案の言葉。詳しくは tests/syncV475b.test.js
  const d = describeHeldBackup({ cloudGen: 12, cloudAt: Date.parse("2026-12-31T03:04:00.000Z"), cloudOnly: { history: 3, bests: 1, otherLabels: ["設定・お気に入り"] }, titlesAdded: 2 }, { formatTime: () => "12月31日 12:04" });
  assertEqual(d.cloudOnlyLines, ["プレイ履歴 3件", "自己ベスト 1区分（バックアップの方が良い記録）", "設定・お気に入り"], "v475sync: 止めた理由は数と分類の名前だけ（記録の中身は出さない）");
  assertEqual(!d.lead.includes("第12版") && d.lead.includes("12月31日 12:04"), true, "v475b: 保存した時刻（サーバーの時刻）は出し、版の番号は出さない");
  assertEqual(d.titlesNote.includes("称号 2個"), true, "v475sync: 足した称号の数を出す");
  assertEqual(d.choices.map((c) => c.id), ["merge", "keep-device", "later"], "v475sync: 選べるのは 合わせる／この端末で上書き／あとで");
  const longest = Math.max(...[d.title, ...d.choices.map((c) => c.label)].map((t) => t.length));
  assertEqual(longest <= 20, true, "v475sync: 見出し・ボタンの文は20文字以内（iPhone SE の幅で2行に収まる目安）");
}

export function runSyncV475Tests() {
  runMarkTests();
  runDecisionTests();
  runTitleDateTests();
  runMergeTitlesTests();
  runCloudOnlyTests();
  runRestoreCompatTests();
  runDescribeTests();
}
