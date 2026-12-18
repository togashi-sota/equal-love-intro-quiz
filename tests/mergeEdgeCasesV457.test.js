// 【2026-12-18 v457 merge7・本人の依頼 5】バックアップ・統合の境界条件。
//   ① お気に入り：外した → 足し直した曲が、外した印を持つ古いバックアップ・別の端末との統合で外れない（順番・時計のずれを変えて）
//   ② 同じ古いバックアップを何度も戻す：同じ結果のまま（重ならない・消したものが戻らない・控えが増えない）
//   ③ 2〜3台で同じ写真・別の写真の情報（題・タグ・公演・日付）を直し、違う順番で戻す：どの順でも同じ結果（項目のまとまりごとに新しい方）
//   ④ 途中で切れたバックアップ・途中で止まった復元：この端末のデータを壊さない・分かる文を出す
//   ⑤ 端末の時計のずれ（何時間・何日、前と先）：決まり（NOTES）のとおりに動き、あとで直した値が黙って消えない
// 試験のデータはテストの中で作る（本物の写真・利用者のデータ・Firebase は使わない）。node でも動く（localStorage が無ければ仮のものを使う）。
import { assertEqual } from "./test-utils.js";
import { recordFavoriteChange, mergeFavoriteSongLists, parseFavoritesLog } from "../js/favoriteSongsLog.js";
import { planTransferMerge } from "../js/transferMerge.js";
import { planLiveNoteMerge, LIVE_NOTES_KEY } from "../js/photoMemories.js";
import {
  createPhotoStudioStore,
  createMemoryStudioBackend,
  newerRestoredWorkChanges,
  heldTextsFromBackup,
  albumHeldNameFromBackup,
  stampWorkFieldTimes,
  sanitizeWorkMeta,
  workFieldTime,
} from "../js/photoStudioStore.js";
import { planZipBackup, buildZipPart, inspectZipBackups, restoreZipBackups, TRUNCATED_ZIP_REASON } from "../js/photoStudioZipBackup.js";

const H = 60 * 60 * 1000;
const DAY = 24 * H;
const NOW = Date.UTC(2026, 11, 18, 3, 0, 0);
const J = (v) => JSON.stringify(v);

// ---------------------------------------------------------------------------
// お気に入りの端末のまね：{ list, log }。merge(into, from) は「from のデータを into で引き継ぐ（両方の記録を残す）」と同じ計算
// ---------------------------------------------------------------------------
const device = () => ({ list: [], log: undefined });
const copy = (d) => ({ list: [...d.list], log: d.log });
function toggle(d, id, at) {
  const removing = d.list.includes(id);
  d.list = removing ? d.list.filter((x) => x !== id) : [...d.list, id];
  d.log = recordFavoriteChange(d.log, removing ? { removed: [id] } : { added: [id] }, d.list, at);
}
function merge(into, from, now) {
  const m = mergeFavoriteSongLists({ listRaw: J(from.list), logRaw: from.log }, { listRaw: J(into.list), logRaw: into.log }, { now });
  into.list = JSON.parse(m.listRaw);
  into.log = m.logRaw;
  return m;
}
const has = (d, id) => d.list.includes(id);

function testFavoriteReAdd() {
  console.log("--- v457 merge7 ① お気に入りの外す → 足し直す ---");
  // F1：同じ端末で 足す→外す→足し直す。外した印を持つ古いバックアップと、どちら向きに統合しても残る
  const a = device();
  toggle(a, "X", NOW - 3 * DAY);
  toggle(a, "X", NOW - 2 * DAY);
  const oldBackup = copy(a);
  toggle(a, "X", NOW - DAY);
  const r1 = copy(a);
  merge(r1, oldBackup, NOW);
  const r2 = copy(oldBackup);
  merge(r2, a, NOW);
  assertEqual([has(r1, "X"), has(r2, "X")], [true, true], "[v457 merge7] F1 足し直した曲は、外した印を持つ古いバックアップとどちら向きに統合しても残る");
  assertEqual(parseFavoritesLog(a.log).readded.X, parseFavoritesLog(oldBackup.log).removed.X, "[v457 merge7] F1 足し直しの印は、見た外した印の時刻そのもの");

  // F2：外す(A) → 足し直す(B、A の印を受け取ったあと) → また外す(A、B を受け取ったあと)。3台目 C は昔の一覧のまま。統合の順番を全部試す
  const A = device();
  const B = device();
  const C = device();
  toggle(A, "X", NOW - 10 * H);
  merge(B, A, NOW - 9.5 * H);
  merge(C, A, NOW - 9.5 * H); // C は X が入った頃の一覧
  toggle(A, "X", NOW - 9 * H);
  merge(B, A, NOW - 8 * H);
  toggle(B, "X", NOW - 7 * H);
  const bAfterReAdd = copy(B);
  merge(A, B, NOW - 6 * H);
  assertEqual(has(A, "X"), true, "[v457 merge7] F2 足し直しは別の端末に届く");
  toggle(A, "X", NOW - 5 * H); // 最後の操作：A で外す
  const finals = [];
  const sources = { A: copy(A), B: bAfterReAdd, C: copy(C) };
  const orders = [["A", "B", "C"], ["A", "C", "B"], ["B", "A", "C"], ["B", "C", "A"], ["C", "A", "B"], ["C", "B", "A"]];
  orders.forEach((order) => {
    const d = copy(sources[order[0]]);
    merge(d, sources[order[1]], NOW);
    merge(d, sources[order[2]], NOW);
    finals.push(has(d, "X"));
  });
  assertEqual(finals, [false, false, false, false, false, false], "[v457 merge7] F2 最後に外した曲は、3台をどの順で統合しても外れたまま");

  // F3：時計が2日遅れの端末が、外した印を受け取ってから足し直す（足した時刻は外した時刻より前に見える）→ 残る
  const p = device();
  const q = device();
  toggle(p, "X", NOW - 5 * H);
  toggle(p, "X", NOW - 4 * H);
  merge(q, p, NOW - 2 * DAY - 3 * H);
  toggle(q, "X", NOW - 2 * DAY - 2 * H);
  const r3 = copy(p);
  merge(r3, q, NOW);
  const r3b = copy(q);
  merge(r3b, p, NOW);
  assertEqual([has(r3, "X"), has(r3b, "X")], [true, true], "[v457 merge7] F3 時計が遅れた端末で足し直した曲も残る（前は外れた）");

  // F4：時計が3日進んだ端末の外した印（信じない時刻）→ 受け取った端末で足し直す → また統合（今・3日後）でも外れない
  const s = device();
  const t = device();
  toggle(s, "X", NOW - DAY);
  merge(t, s, NOW + 3 * DAY - 20 * H);
  toggle(t, "X", NOW + 3 * DAY - 10 * H);
  merge(s, t, NOW - 9 * H);
  assertEqual(has(s, "X"), false, "[v457 merge7] F4 先の時刻の外した印は、受け取ったときは外したまま（決められない＝外した方。控えに残る）");
  toggle(s, "X", NOW - 8 * H);
  const r4a = copy(s);
  merge(r4a, t, NOW);
  const r4b = copy(s);
  merge(r4b, t, NOW + 3 * DAY);
  const r4c = copy(t);
  merge(r4c, s, NOW);
  assertEqual([has(r4a, "X"), has(r4b, "X"), has(r4c, "X")], [true, true, true], "[v457 merge7] F4 そのあと足し直した曲は、今・3日後・逆向きのどの統合でも残る（前は外れた）");

  // F5：足し直しを受け取った、時計が2日遅れの端末で、もう一度外す → 外したことが前の足し直しに負けない
  const u = device();
  const v = device();
  toggle(u, "X", NOW - 6 * H);
  toggle(u, "X", NOW - 5 * H); // u：外す
  merge(v, u, NOW - 2 * DAY - 4 * H); // v（2日遅れ）：受け取る
  toggle(v, "X", NOW - 4 * H); // ……のちに v の時計が直ったあとで足し直す（足し直しの印＝u の外した時刻）
  merge(u, v, NOW - 3 * H);
  const late = device();
  late.list = [...u.list];
  late.log = u.log;
  merge(late, u, NOW - 2 * DAY - 2 * H);
  toggle(late, "X", NOW - 2 * DAY - 1 * H); // 2日遅れの端末で外す（記録の時刻は足し直しより前に見える）
  const removedAt = parseFavoritesLog(late.log).removed.X;
  assertEqual(removedAt > parseFavoritesLog(u.log).added.X || removedAt > (parseFavoritesLog(u.log).readded.X ?? 0), true, "[v457 merge7] F5 外す時刻は、知っている足した時刻より必ずあとに繰り上がる");
  const r5 = copy(u);
  merge(r5, late, NOW);
  assertEqual(has(r5, "X"), false, "[v457 merge7] F5 時計が遅れた端末であとから外した曲は、統合でも外れたまま");

  // F6：見ていない（同時の）操作：A で外す・B で別々に足す。時刻の新しい方。決められない（同じ時刻）なら外した方にして控えへ
  const g = device();
  const k = device();
  toggle(g, "X", NOW - 3 * H);
  merge(k, g, NOW - 3 * H);
  toggle(g, "X", NOW - 2 * H); // g：外す
  const kk = copy(k);
  toggle(kk, "X", NOW - 4 * H); // k：外す（同時の別操作）
  toggle(kk, "X", NOW - H); // k：足す（g の印を見ていない。時刻は g の外したあと）
  const m6 = copy(g);
  const res6 = merge(m6, kk, NOW);
  assertEqual([has(m6, "X"), res6.keptRemoved], [true, []], "[v457 merge7] F6 見ていない同時の操作は時刻の新しい方（あとで足した方）");
  const k2 = copy(k);
  toggle(k2, "X", NOW - 2.5 * H);
  toggle(k2, "X", NOW - 2.5 * H); // 外して足す（足した時刻＝g の外した時刻より前）
  const m6b = copy(g);
  const res6b = merge(m6b, k2, NOW);
  assertEqual([has(m6b, "X"), res6b.keptRemoved], [false, ["X"]], "[v457 merge7] F6 決められない・外した方があとなら外したまま（控えから戻せる）");

  // F7：前の版（v455・v456）の記録（readded が無い）とも統合できる・形は前と同じまま（readded が無ければ書かない）
  const legacyLog = JSON.stringify({ schemaVersion: 1, removed: { X: NOW - 2 * DAY }, added: { Y: NOW - 3 * DAY } });
  const fresh = recordFavoriteChange(legacyLog, { added: ["Z"] }, ["Y", "Z"], NOW);
  assertEqual(Object.keys(JSON.parse(fresh)).sort(), ["added", "removed", "schemaVersion"], "[v457 merge7] F7 足し直しが無ければ記録の形は前と同じ");
  const m7 = mergeFavoriteSongLists({ listRaw: J(["Y"]), logRaw: legacyLog }, { listRaw: J(["X", "Y"]) }, { now: NOW });
  assertEqual([JSON.parse(m7.listRaw), m7.keptRemoved], [["Y"], ["X"]], "[v457 merge7] F7 前の版の外した印も前と同じに効く");
  assertEqual(parseFavoritesLog("{壊れた").readded, {}, "[v457 merge7] F7 壊れた記録は空として読む");
}

function testRepeatedRestore() {
  console.log("--- v457 merge7 ② 同じ古いバックアップを何度も戻す ---");
  const a = device();
  toggle(a, "X", NOW - 3 * DAY);
  toggle(a, "Y", NOW - 3 * DAY);
  const old = copy(a);
  toggle(a, "X", NOW - DAY);
  const deviceEntries = { favoriteSongs: J(a.list), favoriteSongsLog: a.log, "oshi.members": J({ mostOshiMemberId: "m1" }) };
  const incoming = { favoriteSongs: J(old.list), favoriteSongsLog: old.log, "oshi.members": J({ mostOshiMemberId: "m2" }) };
  const snapshots = [];
  let d = { ...deviceEntries };
  for (let i = 0; i < 4; i += 1) {
    d = planTransferMerge(d, incoming, { now: NOW + i * 1000 }).entries;
    snapshots.push([d.favoriteSongs, (JSON.parse(d.identityMergeHold).holds ?? []).length]);
  }
  assertEqual(snapshots.map((s) => s[0]), [J(["Y"]), J(["Y"]), J(["Y"]), J(["Y"])], "[v457 merge7] 同じ古いデータを4回引き継いでも、外した曲は戻らない");
  assertEqual(snapshots.map((s) => s[1]), [1, 1, 1, 1], "[v457 merge7] 同じ中身の控えは重ねない（前は引き継ぐたびに1件ずつ増えた）");
  const differ = planTransferMerge(d, { ...incoming, "oshi.members": J({ mostOshiMemberId: "m3" }) }, { now: NOW + 9000 });
  assertEqual(JSON.parse(differ.entries.identityMergeHold).holds.length, 2, "[v457 merge7] 値が1つでも違えば、今までどおり控えを足す");
  assertEqual(differ.hold?.items?.some((item) => item.key === "oshi.members"), true, "[v457 merge7] 足した控えに違う値が入る");
}

// ---------------------------------------------------------------------------
// 作品の情報：作品の情報の保存（updateWork）と同じく stampWorkFieldTimes を通した記録で確かめる（純粋関数）
// ---------------------------------------------------------------------------
const edit = (before, fields, at) => stampWorkFieldTimes(before, sanitizeWorkMeta({ ...before, ...fields, updatedAt: at }), at);
function applyBackup(current, incoming, now = NOW) {
  const changes = newerRestoredWorkChanges(current, incoming, { now });
  if (changes) return { ...current, ...changes };
  const held = heldTextsFromBackup(current, incoming, now);
  return held ? { ...current, textHold: held } : current;
}
const visible = (w) => J([w.title, w.date, w.eventName, w.liveId, w.placeName, w.memo, w.favorite, w.albumId, w.alsoAlbumIds, w.tags, w.memberIds]);

function testWorkFieldMerge() {
  console.log("--- v457 merge7 ③ 2〜3台で同じ作品の情報を直す ---");
  const base = sanitizeWorkMeta({ workId: "w-1", kind: "frame", photoIds: ["p-1"], title: "元の題", date: "2026-11-01", tags: ["元"], createdAt: NOW - 9 * DAY, updatedAt: NOW - 9 * DAY });
  // A：題（3日前）、B：日付とタグ（2日前）、C：公演（1日前）。みんな同じ元から
  const A = edit(base, { title: "A の題" }, NOW - 3 * DAY);
  const B = edit(base, { date: "2026-11-02", tags: ["元", "B"] }, NOW - 2 * DAY);
  const C = edit(base, { eventName: "試験の公演", liveId: "live-test" }, NOW - DAY);
  const all = { A, B, C };
  const orders = [["A", "B", "C"], ["A", "C", "B"], ["B", "A", "C"], ["B", "C", "A"], ["C", "A", "B"], ["C", "B", "A"]];
  const results = orders.map((order) => visible(applyBackup(applyBackup(all[order[0]], all[order[1]]), all[order[2]])));
  assertEqual(new Set(results).size, 1, "[v457 merge7] 3台の別々の直しは、どの順で戻しても同じ結果（前は順番で変わった）");
  const merged = JSON.parse(results[0]);
  assertEqual([merged[0], merged[1], merged[2], merged[3], merged[9]], ["A の題", "2026-11-02", "試験の公演", "live-test", ["元", "B"]], "[v457 merge7] 題・日付・タグ・公演のどれも入る");
  // 前の再現：B の端末で A を戻すと、A の題が控えにも残らずに入らなかった
  const onB = applyBackup(B, A);
  assertEqual(onB.title, "A の題", "[v457 merge7] B の端末で、前に直した A の題も入る");

  // 同じ項目を2台で直した：あとで直した方。置き換えた前の文は控え（どの順でも同じ文が表に出る）
  const A2 = edit(base, { title: "A の題（月曜）" }, NOW - 3 * DAY);
  const B2 = edit(base, { title: "B の題（火曜）" }, NOW - 2 * DAY);
  const ab = applyBackup(A2, B2);
  const ba = applyBackup(B2, A2);
  assertEqual([ab.title, ba.title], ["B の題（火曜）", "B の題（火曜）"], "[v457 merge7] 同じ項目はあとで直した方（どちらの端末でも）");
  assertEqual(ab.textHold?.[0]?.title, "A の題（月曜）", "[v457 merge7] 置き換えた前の題は控えに残る（黙って消えない）");

  // 同じバックアップを何度も戻しても変わらない（冪等）
  const once = applyBackup(A, B);
  const twice = applyBackup(once, B);
  assertEqual(J(twice), J(once), "[v457 merge7] 同じバックアップを2回戻しても変わらない");
  assertEqual(workFieldTime(once, "date"), NOW - 2 * DAY, "[v457 merge7] 選んだまとまりの時刻はバックアップの時刻");

  // 前の版の記録（fieldAt が無い）同士：前と同じ「作品全体の時刻」の決まり
  const oldA = sanitizeWorkMeta({ ...base, title: "古い版の A", updatedAt: NOW - 3 * DAY });
  const oldB = sanitizeWorkMeta({ ...base, date: "2026-11-03", updatedAt: NOW - 2 * DAY });
  const oldMerged = applyBackup(oldA, oldB);
  assertEqual([oldMerged.title, oldMerged.date, "fieldAt" in oldMerged], ["元の題", "2026-11-03", false], "[v457 merge7] 前の版の記録同士は前と同じ決まり（作品全体で新しい方・置き換えた題は控え）・fieldAt を足さない");
  assertEqual(oldMerged.textHold?.[0]?.title, "古い版の A", "[v457 merge7] 前の版の記録同士でも、置き換えた題は控えに残る");
  // 新しい版の記録 × 前の版の古いバックアップ：はっきり古いバックアップでは何も変えない
  assertEqual(newerRestoredWorkChanges(A, sanitizeWorkMeta({ ...base, title: "もっと古い題", updatedAt: NOW - 20 * DAY }), { now: NOW }), null, "[v457 merge7] 前の版の古いバックアップでは何も変えない");

  // 別の作品どうしは互いに影響しない
  const other = sanitizeWorkMeta({ workId: "w-2", kind: "frame", photoIds: ["p-2"], title: "別の作品", createdAt: NOW - DAY, updatedAt: NOW - DAY });
  assertEqual(newerRestoredWorkChanges(other, A, { now: NOW }), null, "[v457 merge7] 別の作品の記録は使わない");

  // タグ：あとで直した側のタグを足し合わせる（消したタグは、あとで直した側では消えたまま・前で戻らない）
  const tagged = edit(base, { tags: [] }, NOW - H); // この端末でタグを全部外した（いちばんあと）
  assertEqual(applyBackup(tagged, B).tags, [], "[v457 merge7] あとで外したタグは、前に直したバックアップで戻らない");
  assertEqual(applyBackup(B, tagged).tags, ["元", "B"], "[v457 merge7] あとで外したタグの側を戻しても、足し合わせの決まりで消さない（消すより残す）");
}

function testClockSkew() {
  console.log("--- v457 merge7 ⑤ 時計のずれ ---");
  const base = sanitizeWorkMeta({ workId: "w-9", kind: "frame", photoIds: ["p-9"], title: "元", createdAt: NOW - 9 * DAY, updatedAt: NOW - 9 * DAY });
  // この端末の時計が 300日先だったときに直した題 → 別の端末で（正しい時計で）あとで直した題：控えに残る（前は控えにも入らなかった＝R-3）
  const futureLocal = edit(base, { title: "先の時刻の題" }, NOW + 300 * DAY);
  const later = edit(base, { title: "あとで直した題" }, NOW - H);
  const r = applyBackup(futureLocal, later);
  assertEqual([r.title, r.textHold?.[0]?.title], ["先の時刻の題", "あとで直した題"], "[v457 merge7] R-3 この端末の時刻が先：今の題のまま、相手の題を控えへ");
  // 相手の時刻が 1日より先：変えない・控えへ（v455 の決まりのまま）
  const futureIncoming = edit(base, { title: "相手の先の題" }, NOW + 2 * DAY);
  const r2 = applyBackup(later, futureIncoming);
  assertEqual([r2.title, r2.textHold?.[0]?.title], ["あとで直した題", "相手の先の題"], "[v457 merge7] 相手の時刻が1日より先：変えずに控えへ");
  // ちょうど1日先は信じる（R-7：文の「1日より先」と同じ）
  const edge = edit(base, { title: "ちょうど1日先" }, NOW + DAY);
  assertEqual(applyBackup(later, edge).title, "ちょうど1日先", "[v457 merge7] R-7 ちょうど1日先の時刻は信じる");
  // 何時間か遅れた端末で、あとから直した日付：前の直しより時刻が前に見えるので、前の直しが残る（決まり：時刻で比べる。控えは文だけ）
  const ahead = edit(base, { date: "2026-12-01" }, NOW - 2 * H);
  const behind = edit(base, { date: "2026-12-02" }, NOW - 5 * H);
  assertEqual([applyBackup(ahead, behind).date, applyBackup(behind, ahead).date], ["2026-12-01", "2026-12-01"], "[v457 merge7] 時刻の比べ合いはどちらの端末でも同じ結果（数時間の遅れは見分けられない＝NOTES の限界）");

  // 感想（R-3）
  const note = planLiveNoteMerge({ note: "先の時刻の感想", updatedAt: NOW + 300 * DAY }, { note: "あとで直した感想", updatedAt: NOW - H }, NOW);
  assertEqual([note.action, note.record?.note, note.record?.held?.[0]?.note], ["hold-incoming", "先の時刻の感想", "あとで直した感想"], "[v457 merge7] R-3 感想：この端末の時刻が先なら、相手の文を控えへ（前は捨てた）");
  assertEqual(planLiveNoteMerge({ note: "今の感想", updatedAt: NOW - H }, { note: "古い感想", updatedAt: NOW - DAY }, NOW).action, "same", "[v457 merge7] 感想：はっきり古いバックアップの文は控えにしない（前と同じ）");

  // アルバムの名前：決められないときは、バックアップの名前を前の名前の控えへ
  const heldName = albumHeldNameFromBackup({ albumId: "a-1", name: "先の名前", nameUpdatedAt: NOW + 300 * DAY }, { albumId: "a-1", name: "あとの名前", nameUpdatedAt: NOW - H }, { now: NOW });
  assertEqual(heldName?.[0]?.name, "あとの名前", "[v457 merge7] アルバム：この端末の時刻が先なら、バックアップの名前を控えへ");
  assertEqual(albumHeldNameFromBackup({ albumId: "a-1", name: "今の名前", nameUpdatedAt: NOW - H }, { albumId: "a-1", name: "古い名前", nameUpdatedAt: NOW - DAY }, { now: NOW }), null, "[v457 merge7] アルバム：はっきり古い名前は控えにしない");
  assertEqual(albumHeldNameFromBackup({ albumId: "a-1", name: "今の名前", nameUpdatedAt: NOW - H, previousNames: [{ name: "あとの名前" }] }, { albumId: "a-1", name: "あとの名前", nameUpdatedAt: NOW - H }, { now: NOW }), null, "[v457 merge7] アルバム：もう控えにある名前は重ねない");
}

// ---------------------------------------------------------------------------
// ストアと ZIP を通した確かめ（メモリーの保存先）
// ---------------------------------------------------------------------------
const bytes = (length, seed) => new Uint8Array(length).map((_, i) => (i * 29 + seed * 13 + (i >> 7)) & 255);
const jpeg = (seed, length = 700) => new Blob([bytes(length + seed, seed)], { type: "image/jpeg" });
const photo = (seed) => ({ blob: jpeg(seed), thumb: jpeg(seed + 400), width: 10, height: 10, thumbWidth: 10, thumbHeight: 10 });
async function zipOf(store, name) {
  const plan = await planZipBackup(store);
  const files = [];
  for (let i = 0; i < plan.parts.length; i += 1) files.push(new File([await buildZipPart(plan, i)], `${i + 1}-${name}`, { type: "application/zip" }));
  return files;
}
const restore = async (files, store) => restoreZipBackups(await inspectZipBackups(files, store), store);
async function snapshot(store) {
  const works = (await store.listWorks()).map(({ thumb, fieldAt, textHold, updatedAt, ...w }) => w).sort((a, b) => (a.workId < b.workId ? -1 : 1));
  return J([works, (await store.listPhotos()).length, (await store.listAlbums()).map((a) => a.name).sort()]);
}
function clockAt(start) {
  let time = start;
  const clock = () => (time += 1000);
  clock.set = (value) => {
    time = value;
  };
  return clock;
}

async function testStoresAndZip() {
  console.log("--- v457 merge7 ②③④ ストアと ZIP ---");
  const notesBefore = globalThis.localStorage.getItem(LIVE_NOTES_KEY);
  try {
    // 元の端末 O：作品2つ → ZIP を3台（A・B・C）へ
    const clockO = clockAt(NOW - 10 * DAY);
    const O = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockO });
    const w1 = (await O.addPlainPhoto({ title: "元の題1", date: "2026-11-01" }, photo(1))).work.workId;
    const w2 = (await O.addPlainPhoto({ title: "元の題2" }, photo(2))).work.workId;
    const baseZip = await zipOf(O, "base.zip");
    const devices = {};
    for (const [name, start] of [["A", NOW - 3 * DAY], ["B", NOW - 2 * DAY], ["C", NOW - DAY]]) {
      const clock = clockAt(start);
      devices[name] = createPhotoStudioStore(createMemoryStudioBackend(), { now: clock });
      devices[name].clock = clock;
      await restore(baseZip, devices[name]);
    }
    // A：w1 の題、B：w1 の日付とタグ・w2 の題、C：w1 の公演
    await devices.A.updateWork(w1, { title: "A で直した題" });
    await devices.B.updateWork(w1, { date: "2026-11-05", tags: ["B のタグ"] });
    await devices.B.updateWork(w2, { title: "B で直した題2" });
    await devices.C.updateWork(w1, { eventName: "試験の公演", liveId: "live-test" });
    const zips = { A: await zipOf(devices.A, "a.zip"), B: await zipOf(devices.B, "b.zip"), C: await zipOf(devices.C, "c.zip") };
    const finals = [];
    for (const order of [["A", "B", "C"], ["C", "B", "A"], ["B", "A", "C"]]) {
      const target = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockAt(NOW) });
      for (const name of order) await restore(zips[name], target);
      finals.push(await snapshot(target));
    }
    assertEqual(new Set(finals).size, 1, "[v457 merge7] 3台の ZIP をどの順で戻しても、同じ結果");
    const check = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockAt(NOW) });
    for (const name of ["C", "A", "B"]) await restore(zips[name], check);
    const got1 = await check.getWork(w1);
    const got2 = await check.getWork(w2);
    assertEqual([got1.title, got1.date, got1.tags, got1.eventName, got2.title], ["A で直した題", "2026-11-05", ["B のタグ"], "試験の公演", "B で直した題2"], "[v457 merge7] どの台の直しも入る（題・日付・タグ・公演・別の作品の題）");

    // 同じ古いバックアップ（元）を何度も戻す：変わらない・作品も写真も増えない
    const before = await snapshot(check);
    for (let i = 0; i < 3; i += 1) await restore(baseZip, check);
    assertEqual(await snapshot(check), before, "[v457 merge7] 同じ古いバックアップを3回戻しても、作品・写真・情報は変わらない");
    for (let i = 0; i < 2; i += 1) await restore(zips.B, check);
    assertEqual(await snapshot(check), before, "[v457 merge7] 同じ新しいバックアップを2回戻しても変わらない");

    // A 自身：B の ZIP を戻したあと、さらに A で題を直してから古い A の ZIP・B の ZIP をまた戻す → A の新しい題は消えない
    await restore(zips.B, devices.A);
    devices.A.clock.set(NOW - 2 * H);
    await devices.A.updateWork(w1, { title: "A でさらに直した題" });
    await restore(zips.A, devices.A);
    await restore(zips.B, devices.A);
    assertEqual((await devices.A.getWork(w1)).title, "A でさらに直した題", "[v457 merge7] あとで直した題は、古い ZIP を何度戻しても消えない");

    // 途中で止まった復元（空きが足りない）：止まる前の作品は壊れず、もう一度戻せば全部そろう
    const backend = createMemoryStudioBackend();
    const broken = createPhotoStudioStore(backend, { now: clockAt(NOW) });
    await restore(zips.C, broken);
    await broken.updateWork(w2, { title: "この端末で直した題2" });
    const beforeStop = await broken.getWork(w2);
    backend.failWrites = 1;
    let stopped = null;
    try {
      await restore(zips.B, broken);
    } catch (error) {
      stopped = error;
    }
    assertEqual([stopped?.code ?? "なし", (await broken.getWork(w2)).title], ["quota", beforeStop.title], "[v457 merge7] 途中で止まっても、この端末の作品は書き換わらない（空きが足りないと分かる知らせ）");
    await restore(zips.B, broken);
    assertEqual((await broken.getWork(w1)).date, "2026-11-05", "[v457 merge7] もう一度戻すと、止まった分も入る");

    // 途中で切れた ZIP・空の ZIP：この端末に何も書かず、分かる文
    const whole = new Uint8Array(await zips.B[0].arrayBuffer());
    const cut = new File([whole.slice(0, Math.floor(whole.length / 2))], "cut.zip");
    const snap = await snapshot(broken);
    const inspected = await inspectZipBackups([cut, new File([], "empty.zip")], broken);
    assertEqual([inspected.ok, inspected.errors.map((e) => e.reason)], [false, [TRUNCATED_ZIP_REASON, TRUNCATED_ZIP_REASON]], "[v457 merge7] 途中で切れた・空の ZIP は「途中で切れています」と伝える（前は「バックアップではありません」）");
    assertEqual(await snapshot(broken), snap, "[v457 merge7] 途中で切れた ZIP を選んでも、この端末は変わらない");
    const notZip = await inspectZipBackups([new File(["こんにちは"], "memo.zip")], broken);
    assertEqual(notZip.errors[0]?.reason, "推しフォトスタジオのバックアップではありません", "[v457 merge7] ZIP でないファイルは前と同じ文");

    // R-5：決められない感想は「足す」に数えず、控えの数として別に
    globalThis.localStorage.setItem(LIVE_NOTES_KEY, J({ "live-x|1": { note: "先の時刻の感想", updatedAt: NOW + 300 * DAY } }));
    const noteStore = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockAt(NOW) });
    const noteSrc = createPhotoStudioStore(createMemoryStudioBackend(), { now: clockAt(NOW - DAY) });
    await noteSrc.addPlainPhoto({ title: "感想用" }, photo(7));
    const plan = await planZipBackup(noteSrc);
    plan.liveNotes = { "live-x|1": { note: "別の端末の感想", updatedAt: NOW - H } };
    const noteZip = [new File([await buildZipPart(plan, 0)], "n.zip")];
    const ins = await inspectZipBackups(noteZip, noteStore);
    assertEqual([ins.newLiveNotes, ins.heldLiveNotes], [0, 1], "[v457 merge7] R-5 控えに入るだけの感想は「足す」に数えず、控えの数に（前は「足す」に数えた）");
    const restored = await restoreZipBackups(ins, noteStore);
    const after = JSON.parse(globalThis.localStorage.getItem(LIVE_NOTES_KEY))["live-x|1"];
    assertEqual([restored.liveNotesAdded, after.note, after.held?.[0]?.note], [0, "先の時刻の感想", "別の端末の感想"], "[v457 merge7] R-3 戻したあと：今の感想のまま、別の端末の感想は控えに");
  } finally {
    if (notesBefore === null) globalThis.localStorage.removeItem(LIVE_NOTES_KEY);
    else globalThis.localStorage.setItem(LIVE_NOTES_KEY, notesBefore);
  }
}

export async function runMergeEdgeCasesV457Tests() {
  // node で流すとき用の仮の localStorage（ブラウザでは本物を使い、触ったキーは最後に元へ戻す）
  if (!globalThis.localStorage) {
    const map = new Map();
    globalThis.localStorage = { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k) };
  }
  testFavoriteReAdd();
  testRepeatedRestore();
  testWorkFieldMerge();
  testClockSkew();
  await testStoresAndZip();
}
