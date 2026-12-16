// 【2026-12-17 v455 merge4・本人の依頼 A§8】複数の端末の統合の競合・古いバックアップ・保留の控え。
// 各テストは「前の動き（再現）」を手順として書き、直した後の動きを確かめる。純粋関数とメモリーの保存先だけ（node でも動く）。
import { assertEqual } from "./test-utils.js";
import { planTransferMerge, describeTransferResult } from "../js/transferMerge.js";
import { planBackupMerge } from "../js/identityDataComparison.js";
import { recordFavoriteChange, mergeFavoriteSongLists, parseFavoritesLog, REMOVED_MAX, FAVORITES_LOG_KEY } from "../js/favoriteSongsLog.js";
import { planLiveNoteMerge, mergeLiveNotes, writeLiveNote, readLiveNote, readLiveNoteHeld, LIVE_NOTES_KEY, LIVE_NOTE_HELD_MAX } from "../js/photoMemories.js";
import {
  newerRestoredWorkChanges,
  heldTextsFromBackup,
  albumRenameFromBackup,
  albumPreviousNames,
  sanitizeWorkMeta,
  createPhotoStudioStore,
  createMemoryStudioBackend,
  WORKS_MAX,
  WORK_TEXT_HOLD_MAX,
} from "../js/photoStudioStore.js";
import { describeHolds, describeHoldValues, swapTransferHoldItem } from "../js/transferHoldViewer.js";

const J = (v) => JSON.stringify(v);
const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 17, 3, 0, 0);

function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

// ---------------------------------------------------------------------------
// ① お気に入りから外した曲が、統合で戻る
// ---------------------------------------------------------------------------
function testFavorites() {
  // 再現：新しい端末 B で「ずっとずっと」を足して外した → 古い端末 A のコードで引き継いで統合
  let bLog = recordFavoriteChange(null, { added: ["love", "zz"] }, ["love", "zz"], NOW - 3 * DAY);
  bLog = recordFavoriteChange(bLog, { removed: ["zz"] }, ["love"], NOW - DAY);
  const device = { favoriteSongs: J(["love"]), [FAVORITES_LOG_KEY]: bLog };
  const incoming = { favoriteSongs: J(["love", "zz"]) }; // A は古い版（記録なし）で、ずっと前から入れていた
  const r = planTransferMerge(device, incoming, { now: NOW });
  assertEqual(JSON.parse(r.entries.favoriteSongs), ["love"], "[v455 merge4] お気に入り：この端末で外した曲は、引き継ぐデータに残っていても戻さない（前は戻った）");
  const favHold = r.hold?.items?.find((i) => i.key === "favoriteSongs");
  assertEqual(favHold ? JSON.parse(favHold.previous) : null, ["love", "zz"], "[v455 merge4] お気に入り：戻さなかった曲を含む一覧（前の決まりの和集合）は保留の控えに残す");
  assertEqual(r.report.favoritesKeptRemoved, 1, "[v455 merge4] お気に入り：外したままにした曲の数を結果に出す");
  const lines = describeTransferResult({ mode: "merge", report: r.report, incomingSummary: {} });
  assertEqual(lines.some((l) => l.includes("外した 1曲は、外したまま") && l.includes("保留の控え")), true, "[v455 merge4] お気に入り：結果の文に「外したまま・控えから戻せる」を書く");
  assertEqual(lines.some((l) => l.includes("控えに残した項目")), false, "[v455 merge4] お気に入りだけの控えは「推しメンなど」の行に数えない");

  // 控えから戻す：入れ替えれば外した曲も戻り、もう一度押せば元へ
  const P = "equalLoveIntroQuiz.";
  const st = fakeStorage({ [`${P}favoriteSongs`]: r.entries.favoriteSongs, [`${P}identityMergeHold`]: r.entries.identityMergeHold });
  const holdId = r.hold.id;
  assertEqual(swapTransferHoldItem(st, P, holdId, "favoriteSongs", { now: NOW }).ok, true, "[v455 merge4] お気に入りの控えを入れ替えられる");
  assertEqual(JSON.parse(st.getItem(`${P}favoriteSongs`)), ["love", "zz"], "[v455 merge4] 入れ替えると、外したままにした曲も戻る");
  swapTransferHoldItem(st, P, holdId, "favoriteSongs", { now: NOW });
  assertEqual(JSON.parse(st.getItem(`${P}favoriteSongs`)), ["love"], "[v455 merge4] もう一度押すと、外した状態に戻る（消える値が無い）");

  // 逆向き：引き継ぐ側（A）で外した曲が、この端末（B）の古い一覧から戻らない
  const aLog = recordFavoriteChange(recordFavoriteChange(null, { added: ["zz"] }, ["love", "zz"], NOW - 5 * DAY), { removed: ["zz"] }, ["love"], NOW - DAY);
  const r2 = planTransferMerge({ favoriteSongs: J(["love", "zz"]) }, { favoriteSongs: J(["love"]), [FAVORITES_LOG_KEY]: aLog }, { now: NOW });
  assertEqual(JSON.parse(r2.entries.favoriteSongs), ["love"], "[v455 merge4] お気に入り：引き継ぐ側で外した曲は、この端末の一覧から戻さない");

  // 外したあとで、もう片方の端末で足し直した曲は残す
  const bLog2 = recordFavoriteChange(null, { removed: ["zz"] }, ["love"], NOW - 3 * DAY);
  const aLog2 = recordFavoriteChange(null, { added: ["zz"] }, ["love", "zz"], NOW - DAY);
  const r3 = planTransferMerge({ favoriteSongs: J(["love"]), [FAVORITES_LOG_KEY]: bLog2 }, { favoriteSongs: J(["love", "zz"]), [FAVORITES_LOG_KEY]: aLog2 }, { now: NOW });
  assertEqual([JSON.parse(r3.entries.favoriteSongs), r3.report.favoritesKeptRemoved], [["love", "zz"], 0], "[v455 merge4] お気に入り：外したあとで別の端末で足し直した曲は残す");
  assertEqual(parseFavoritesLog(r3.entries[FAVORITES_LOG_KEY]).removed.zz, undefined, "[v455 merge4] 残した曲の「外した印」は統合した記録から消す");

  // どちらにも記録が無い（古い版のデータ同士）：前と同じ和集合
  const r4 = planTransferMerge({ favoriteSongs: J(["a"]) }, { favoriteSongs: J(["b"]) }, { now: NOW });
  assertEqual([JSON.parse(r4.entries.favoriteSongs), r4.entries[FAVORITES_LOG_KEY]], [["b", "a"], undefined], "[v455 merge4] 記録の無い古いデータ同士は、今までどおりの和集合（何も消さない）");

  // 時計が進みすぎた端末の「足した時刻」は信じない（外した方にする。控えから戻せる）
  const futureAdd = recordFavoriteChange(null, { added: ["zz"] }, ["zz"], NOW + 365 * DAY);
  const r5 = planTransferMerge({ favoriteSongs: J([]), [FAVORITES_LOG_KEY]: recordFavoriteChange(null, { removed: ["zz"] }, [], NOW - DAY) }, { favoriteSongs: J(["zz"]), [FAVORITES_LOG_KEY]: futureAdd }, { now: NOW });
  assertEqual([JSON.parse(r5.entries.favoriteSongs), r5.hold?.items?.some((i) => i.key === "favoriteSongs")], [[], true], "[v455 merge4] 1日以上先の時刻は信じない：外したままにして、控えを残す");

  // 片方の一覧が壊れている：その側の外した印も当てにしない
  const r6 = mergeFavoriteSongLists({ listRaw: J(["a", "b"]) }, { listRaw: "{壊れ", logRaw: recordFavoriteChange(null, { removed: ["b"] }, [], NOW) }, { now: NOW });
  assertEqual(JSON.parse(r6.listRaw), ["a", "b"], "[v455 merge4] 一覧が壊れている側の「外した印」では消さない");

  // 記録の上限（外した印は新しい方から REMOVED_MAX 件）
  let big = null;
  for (let i = 0; i < REMOVED_MAX + 20; i += 1) big = recordFavoriteChange(big, { removed: [`s${i}`] }, [], NOW - (REMOVED_MAX + 20 - i) * 1000);
  const parsed = parseFavoritesLog(big);
  assertEqual([Object.keys(parsed.removed).length, "s0" in parsed.removed, `s${REMOVED_MAX + 19}` in parsed.removed], [REMOVED_MAX, false, true], "[v455 merge4] 外した印は上限まで・古い方から捨てる（保存の大きさを抑える）");

  // 「以前のあなた／現在のあなた」の整理：記録は今を優先し、控え・食い違いの行を増やさない
  const plan = planBackupMerge({ favoriteSongs: J(["a"]), [FAVORITES_LOG_KEY]: bLog }, { favoriteSongs: J(["a"]), [FAVORITES_LOG_KEY]: aLog });
  assertEqual([plan.held.length, Object.keys(plan.writes).length], [0, 0], "[v455 merge4] 以前のあなたの整理：お気に入りの記録は今の値のまま（控えを増やさない）");
}

// ---------------------------------------------------------------------------
// ② 感想：別の端末で直した感想の競合
// ---------------------------------------------------------------------------
function testLiveNotes() {
  const key = "live-1|2026-05-01";
  // 再現：同じ公演の感想が両方にあると、前はずっとこの端末の文（別の端末であとで直した文が入らなかった）
  const st = fakeStorage({ [LIVE_NOTES_KEY]: J({ [key]: { note: "この端末の文", updatedAt: NOW - 3 * DAY } }) });
  assertEqual(mergeLiveNotes({ [key]: { note: "別の端末であとで直した文", updatedAt: NOW - DAY } }, st, { now: NOW }), 1, "[v455 merge4] 感想：あとで直した別の端末の文を入れる（前は 0）");
  assertEqual(readLiveNote(key, st), "別の端末であとで直した文", "[v455 merge4] 感想：新しい方の文になる");
  assertEqual(readLiveNoteHeld(key, st).map((x) => [x.note, x.reason]), [["この端末の文", "replaced"]], "[v455 merge4] 感想：置き換えた前の文は控えに残る");
  assertEqual(mergeLiveNotes({ [key]: { note: "別の端末であとで直した文", updatedAt: NOW - DAY } }, st, { now: NOW }), 0, "[v455 merge4] 感想：同じバックアップをもう一度戻しても変わらない");
  // 古いバックアップ（前の文）を後から：この端末の新しい文のまま。控えにすでにあるので増えない
  assertEqual([mergeLiveNotes({ [key]: { note: "この端末の文", updatedAt: NOW - 3 * DAY } }, st, { now: NOW }), readLiveNote(key, st), readLiveNoteHeld(key, st).length], [0, "別の端末であとで直した文", 1], "[v455 merge4] 感想：古いバックアップで新しい文を上書きしない");
  // この端末の方がはっきり新しい（古いバックアップ）：今の文のまま。前の版の文で控えを埋めない
  mergeLiveNotes({ [key]: { note: "もっと古い別の文", updatedAt: NOW - 10 * DAY } }, st, { now: NOW });
  assertEqual([readLiveNote(key, st), readLiveNoteHeld(key, st).length], ["別の端末であとで直した文", 1], "[v455 merge4] 感想：この端末の方が新しいときは今の文のまま（古い文は控えにも入れない）");
  // 同じ時刻なのに文が違う（どちらが新しいか決められない）：今の文のまま、別の文は控え
  const same = planLiveNoteMerge({ note: "A の文", updatedAt: NOW - DAY }, { note: "B の文", updatedAt: NOW - DAY }, NOW);
  assertEqual([same.action, same.record.note, same.record.held[0].note, same.record.held[0].reason], ["hold-incoming", "A の文", "B の文", "other"], "[v455 merge4] 感想：決められないときは今の文のまま、別の文を控えに残す");
  // 時計が1年先の端末の文は「新しい」と見ない
  const plan = planLiveNoteMerge({ note: "今日書いた文", updatedAt: NOW }, { note: "時計が先の端末の文", updatedAt: NOW + 365 * DAY }, NOW);
  assertEqual([plan.action, plan.record.note], ["hold-incoming", "今日書いた文"], "[v455 merge4] 感想：1日以上先の時刻は信じない（今の文のまま、控えに残す）");
  // 控えの上限と、書き直しで控えが消えないこと
  writeLiveNote(key, "書き直した文", st, { now: NOW + 1 });
  mergeLiveNotes({ [key]: { note: "4つ目", updatedAt: NOW + 1 } }, st, { now: NOW + 2 });
  mergeLiveNotes({ [key]: { note: "5つ目", updatedAt: NOW + 1 } }, st, { now: NOW + 3 });
  assertEqual([readLiveNote(key, st), readLiveNoteHeld(key, st).length], ["書き直した文", LIVE_NOTE_HELD_MAX], "[v455 merge4] 感想：書き直しても控えは残る・控えは3つまで");
  // 控えの文に入れ替える（それまでの文は控えへ。もう一度入れ替えられる）
  writeLiveNote(key, "4つ目", st, { keepPrevious: true, now: NOW + 4 });
  assertEqual([readLiveNote(key, st), readLiveNoteHeld(key, st).some((x) => x.note === "書き直した文" && x.reason === "swapped"), readLiveNoteHeld(key, st).some((x) => x.note === "4つ目")], ["4つ目", true, false], "[v455 merge4] 感想：控えの文に入れ替えると、それまでの文が控えに入る");
  // 消した感想：古いバックアップを戻しても戻らない（消した文は控えに残る）
  const st2 = fakeStorage({ [LIVE_NOTES_KEY]: J({ [key]: { note: "消す文", updatedAt: NOW - DAY } }) });
  writeLiveNote(key, "", st2, { now: NOW });
  mergeLiveNotes({ [key]: { note: "消す文", updatedAt: NOW - DAY } }, st2, { now: NOW });
  assertEqual([readLiveNote(key, st2), readLiveNoteHeld(key, st2)[0]?.reason], ["", "deleted"], "[v455 merge4] 感想：自分で消した感想は、古いバックアップから戻さない（消した文は控え）");
  // 古い版の形（held なし）も読める・書いた形を古い版が読む note は同じ
  const old = fakeStorage({ [LIVE_NOTES_KEY]: J({ [key]: { note: "古い版の文", updatedAt: 5 } }) });
  assertEqual([readLiveNote(key, old), readLiveNoteHeld(key, old)], ["古い版の文", []], "[v455 merge4] 感想：古い版の形をそのまま読める");
}

// ---------------------------------------------------------------------------
// ③ 作品の題・メモ／④ アルバム名
// ---------------------------------------------------------------------------
const baseWork = { workId: "w-1", kind: "plain", photoIds: ["ph-1"], title: "この端末の題", memo: "この端末のメモ", updatedAt: NOW - 3 * DAY, createdAt: 1, albumId: "other", alsoAlbumIds: [], tags: [], memberIds: [] };

async function testWorksAndAlbums() {
  // 再現：バックアップの方があとで直した作品だと、この端末の題は控え無しで置き換わっていた
  const changes = newerRestoredWorkChanges(baseWork, { ...baseWork, title: "別の端末の題", updatedAt: NOW - DAY }, { now: NOW });
  assertEqual([changes.title, changes.textHold?.[0]?.title, changes.textHold?.[0]?.memo, changes.textHold?.[0]?.reason], ["別の端末の題", "この端末の題", "この端末のメモ", "replaced"], "[v455 merge4] 作品：新しい方の題にし、この端末の前の題・メモは控え（textHold）に残す");
  // 時計が1年先の端末のバックアップは、ずっと勝ち続けない
  assertEqual(newerRestoredWorkChanges({ ...baseWork, updatedAt: NOW }, { ...baseWork, title: "時計が先", updatedAt: NOW + 365 * DAY }, { now: NOW }), null, "[v455 merge4] 作品：1日以上先の時刻のバックアップでは上書きしない（前は上書きした）");
  const held = heldTextsFromBackup({ ...baseWork, updatedAt: NOW }, { ...baseWork, title: "時計が先", updatedAt: NOW + 365 * DAY }, NOW);
  assertEqual([held?.[0]?.title, held?.[0]?.reason], ["時計が先", "other"], "[v455 merge4] 作品：時刻が当てにならず入れなかったバックアップの文は控えに残す");
  assertEqual(heldTextsFromBackup(baseWork, { ...baseWork, title: "同じ時刻の別の題" }, NOW)?.[0]?.title, "同じ時刻の別の題", "[v455 merge4] 作品：同じ時刻で文が違う（決められない）ときも控えに残す");
  assertEqual(heldTextsFromBackup(baseWork, { ...baseWork, title: "古い題", updatedAt: 5 }, NOW), null, "[v455 merge4] 作品：はっきり古いバックアップの文は控えにしない（控えを前の版の文で埋めない）");
  assertEqual(heldTextsFromBackup({ ...baseWork, updatedAt: NOW, textHold: held }, { ...baseWork, title: "時計が先", updatedAt: NOW + 365 * DAY }, NOW), null, "[v455 merge4] 作品：同じ文は控えに重ねない");
  assertEqual(heldTextsFromBackup(baseWork, { ...baseWork, tags: ["x"] }, NOW), null, "[v455 merge4] 作品：題・メモなどが同じなら控えを作らない");
  // 控えの形を守る（上限・おかしな値）
  const clean = sanitizeWorkMeta({ ...baseWork, textHold: [{ title: "1", heldAt: 4 }, { title: "2", heldAt: 3 }, { title: "3", heldAt: 2 }, { title: "4", heldAt: 1 }, { nothing: true }, "x"] });
  assertEqual(clean.textHold.map((x) => x.title), ["1", "2", "3"].slice(0, WORK_TEXT_HOLD_MAX), "[v455 merge4] 作品の控えは3つまで・空や形の違うものは捨てる");
  assertEqual("textHold" in sanitizeWorkMeta(baseWork), false, "[v455 merge4] 控えの無い作品の記録は前と同じ形（項目を増やさない）");

  // 保存先での動き：戻すと控えができ、そのあと情報を保存し直しても控えは残る
  const backend = createMemoryStudioBackend();
  const store = createPhotoStudioStore(backend, { probeStorage: null, now: () => NOW });
  const blob = new Blob([new Uint8Array([1, 2, 3])], { type: "image/jpeg" });
  await backend.write([
    { store: "photos", put: { photoId: "ph-1", hash: "h1", blob, thumb: blob, size: 3, createdAt: 1, type: "image/jpeg" } },
    { store: "works", put: { ...baseWork, thumb: blob } },
  ]);
  assertEqual(await store.applyNewerRestoredWork({ ...baseWork, title: "別の端末の題", updatedAt: NOW - DAY }), "updated", "[v455 merge4] 保存先：新しいバックアップは入る");
  await store.updateWork("w-1", { memo: "直したメモ" });
  const after = await store.getWork("w-1");
  assertEqual([after.title, after.memo, after.textHold?.[0]?.title], ["別の端末の題", "直したメモ", "この端末の題"], "[v455 merge4] 保存先：情報を保存し直しても、控えは消えない");
  assertEqual(await store.applyNewerRestoredWork({ ...baseWork, title: "古いバックアップの題", updatedAt: NOW - 9 * DAY }), "same", "[v455 merge4] 保存先：古いバックアップの文は入れない");
  assertEqual((await store.getWork("w-1")).title, "別の端末の題", "[v455 merge4] 保存先：古いバックアップで新しい題を上書きしない");
  const cur = await store.getWork("w-1");
  assertEqual(await store.applyNewerRestoredWork({ ...baseWork, title: "時計が1年先の端末の題", updatedAt: NOW + 365 * DAY }), "held", "[v455 merge4] 保存先：時計が先の端末の文は入れず、控えに残す（held）");
  assertEqual([(await store.getWork("w-1")).title, (await store.getWork("w-1")).updatedAt === cur.updatedAt], ["別の端末の題", true], "[v455 merge4] 保存先：控えに残すだけで、題と並び（updatedAt）は変えない");

  // ④ アルバム名
  const existingAlbum = { albumId: "a-1", name: "夏の遠征", nameUpdatedAt: NOW - 3 * DAY };
  const renamed = albumRenameFromBackup(existingAlbum, { albumId: "a-1", name: "2026 夏", nameUpdatedAt: NOW - DAY }, { now: NOW });
  assertEqual([renamed.name, albumPreviousNames(existingAlbum, renamed.name, NOW).map((x) => x.name)], ["2026 夏", ["夏の遠征"]], "[v455 merge4] アルバム名：新しい名前にし、前の名前は previousNames に残す");
  assertEqual(albumPreviousNames({ name: "c", previousNames: [{ name: "b" }, { name: "a" }, { name: "z" }] }, "d", NOW).map((x) => x.name), ["c", "b", "a"], "[v455 merge4] アルバム名の控えは3つまで（新しい方から）");
  assertEqual(albumRenameFromBackup({ albumId: "a-1", name: "今日直した名前", nameUpdatedAt: NOW }, { albumId: "a-1", name: "時計が先", nameUpdatedAt: NOW + 365 * DAY }, { now: NOW }), null, "[v455 merge4] アルバム名：1日以上先の時刻では変えない");
  assertEqual(albumRenameFromBackup({ albumId: "a-1", name: "今の名前", nameUpdatedAt: NOW }, { albumId: "a-1", name: "古い名前", nameUpdatedAt: NOW - DAY }, { now: NOW }), null, "[v455 merge4] アルバム名：古いバックアップの名前では変えない");
  const mine = await store.addAlbum("ツアー");
  await store.renameAlbum(mine.albumId, "ツアー2026");
  await store.restoreAlbum({ albumId: mine.albumId, name: "ツアー（別の端末）", nameUpdatedAt: NOW + 1000 });
  const albumNow = (await store.listAlbums()).find((a) => a.albumId === mine.albumId);
  assertEqual([albumNow.name, albumNow.previousNames?.[0]?.name], ["ツアー（別の端末）", "ツアー2026"], "[v455 merge4] 保存先：戻したアルバムに前の名前が残る");
  await store.renameAlbum(mine.albumId, "自分で直した");
  assertEqual((await store.listAlbums()).find((a) => a.albumId === mine.albumId).previousNames?.[0]?.name, "ツアー2026", "[v455 merge4] 保存先：自分で名前を直しても前の名前の控えは残る");
  // 同じ名前の別のアルバム（別の端末で別々に作った）：どちらも消さない（まとめるかは本人が決める）
  await store.addAlbum("遠征");
  await store.restoreAlbum({ albumId: "a-other-device-1", name: "遠征", order: 5, createdAt: 10 });
  assertEqual((await store.listAlbums()).filter((a) => a.name === "遠征").length, 2, "[v455 merge4] 同じ名前の別のアルバムは2つとも残す（勝手にまとめない＝中の作品の分け方を変えない）");
}

// ---------------------------------------------------------------------------
// ⑤ 古いバックアップを後から（引き継ぎ）／⑥ 保留の控えの表示
// ---------------------------------------------------------------------------
const NAMES = { "otani-emiri": "大谷映美里", "saito-kiara": "齋藤樹愛羅" };
const SONG_TITLES = { love: "＝LOVE", zz: "ずっとずっと" };
const resolvers = { memberNameOf: (id) => NAMES[id] ?? "", songTitleOf: (id) => SONG_TITLES[id] ?? "" };

function testOldBackupAndHoldView() {
  const P = "equalLoveIntroQuiz.";
  // 古いバックアップの推しメン：引き継ぐ値になり、この端末の新しい値は控え（本人が見て戻せる）
  const r = planTransferMerge({ oshiMembers: J({ mostOshiMemberId: "saito-kiara", favoriteMemberIds: ["saito-kiara"] }) }, { oshiMembers: J({ mostOshiMemberId: "otani-emiri", favoriteMemberIds: ["otani-emiri"] }) }, { now: NOW });
  const st = fakeStorage({ [`${P}oshiMembers`]: r.entries.oshiMembers, [`${P}identityMergeHold`]: r.entries.identityMergeHold });
  const holds = JSON.parse(r.entries.identityMergeHold).holds;
  const view = describeHolds(holds, st, P, resolvers)[0].items[0];
  assertEqual(view.detail, "今：最推し 大谷映美里／前：最推し 齋藤樹愛羅", "[v455 merge4] 控えの画面：推しメンの今の値と前の値を名前で1行に出す");
  swapTransferHoldItem(st, P, holds[0].id, "oshiMembers", { now: NOW });
  assertEqual(describeHolds(JSON.parse(st.getItem(`${P}identityMergeHold`)).holds, st, P, resolvers)[0].items[0].detail, "今：最推し 齋藤樹愛羅／引き継いだ値：最推し 大谷映美里", "[v455 merge4] 控えの画面：戻したあとは「今」と「引き継いだ値」を出す");
  // 表に無い id・UID は出さない
  const unknown = describeHoldValues("oshiMembers", J({ mostOshiMemberId: "uid-abc123", favoriteMemberIds: [] }), J({ mostOshiMemberId: null, favoriteMemberIds: ["x-1", "x-2"] }), resolvers);
  assertEqual([unknown.includes("uid-abc123"), unknown.includes("x-1"), unknown], [false, false, "今：最推し （今のアプリの一覧に無いメンバー）／前：推し 2人"], "[v455 merge4] 控えの画面：表に無い id は出さない（数だけ）");
  // お気に入り曲・苦手曲の集計・設定（生の値は出さない）
  assertEqual(describeHoldValues("favoriteSongs", J(["love"]), J(["love", "zz", "unknown-song"]), resolvers), "今：1曲／前：3曲（前にだけある曲：ずっとずっと ほか1曲）", "[v455 merge4] 控えの画面：お気に入りは曲数と、前にだけある曲名を2つまで");
  assertEqual(describeHoldValues("weakSongStats", J({ songs: { a: {}, b: {} } }), J({ songs: { a: {} } }), resolvers), "今：2曲分／前：1曲分", "[v455 merge4] 控えの画面：苦手曲の集計は曲数だけ");
  assertEqual(describeHoldValues("titles.equalLoveKaiden", "secret-ish", "other", resolvers), "", "[v455 merge4] 控えの画面：形を決めていない設定の値は出さない");
  assertEqual(describeHoldValues("oshiMembers", "{壊れ", J({}), resolvers), "", "[v455 merge4] 控えの画面：読めない値なら行を出さない");
  // 整理（以前のあなた）の控え：以前・現在
  const viewHold = describeHolds([{ id: "p.1", savedAt: NOW, kind: "backup-merge", items: [{ key: "oshiMembers", previous: J({ mostOshiMemberId: "otani-emiri" }), current: J({ mostOshiMemberId: "saito-kiara" }) }] }], st, P, resolvers)[0].items[0];
  assertEqual([viewHold.state, viewHold.detail], ["view", "現在：最推し 齋藤樹愛羅／以前：最推し 大谷映美里"], "[v455 merge4] 整理の控えも、以前と現在の値を名前で出す（見るだけ）");
  assertEqual(describeHolds(holds, st, P)[0].items[0].detail.includes("一覧に無い"), true, "[v455 merge4] 名前の表を渡さないときは名前を出さない（id も出さない）");
}

// ---------------------------------------------------------------------------
// ⑦ 保存の上限を超えたとき
// ---------------------------------------------------------------------------
async function testLimits() {
  const mk = (n, base, start) => J({ schemaVersion: 1, entries: Array.from({ length: n }, (_, i) => ({ id: `${base}-${i}`, playedAt: start - i * 2 })) });
  const r = planTransferMerge({ unifiedPlayHistory: mk(1500, "dev", 2e12) }, { unifiedPlayHistory: mk(1500, "inc", 2e12 - 1) }, { now: NOW });
  const kept = JSON.parse(r.entries.unifiedPlayHistory).entries;
  assertEqual([kept.length, r.report.droppedHistory, kept[kept.length - 1].playedAt > 2e12 - 3000 * 2], [2000, 1000, true], "[v455 merge4] 履歴：上限 2,000件。入らないのは古い方 1,000件で、数を結果に出す（前と同じ決まり）");
  // 写真：戻すときは上限で止めない（消さない）。超えたあとは新しく保存できず、理由を出す
  const backend = createMemoryStudioBackend();
  const store = createPhotoStudioStore(backend, { probeStorage: null });
  const blob = new Blob([new Uint8Array([1, 2, 3])], { type: "image/jpeg" });
  const ops = [{ store: "photos", put: { photoId: "ph-base", hash: "h0", blob, thumb: blob, size: 3, createdAt: 1, type: "image/jpeg" } }];
  for (let i = 0; i < WORKS_MAX - 1; i += 1) ops.push({ store: "works", put: { workId: `w-${i}`, kind: "plain", photoIds: ["ph-base"], createdAt: 1, updatedAt: 1 + i, albumId: "other", alsoAlbumIds: [], tags: [], memberIds: [], thumb: blob } });
  await backend.write(ops);
  let restored = 0;
  for (let i = 0; i < 3; i += 1) if ((await store.restoreWork({ workId: `w-r-${i}`, kind: "plain", photoIds: ["ph-base"], createdAt: 1, updatedAt: 1 }, blob, new Map([["ph-base", "ph-base"]]))) === "added") restored += 1;
  let code = null;
  try {
    await store.addWork({}, [{ blob, thumb: blob, hash: "h0" }], { thumb: blob });
  } catch (error) {
    code = error.code;
  }
  assertEqual([restored, (await store.listWorks()).length, code], [3, WORKS_MAX + 2, "full"], "[v455 merge4] 写真：戻すときは上限を超えても消さずに入れる。超えたら新しい保存は理由つきで止める");
}

// 画面の部品（document がある所だけ）：作品の文の控え。［この文を入力欄に入れる］は入力欄に入れるだけ（保存しない）
async function testWorkTextHoldBox() {
  if (typeof document === "undefined") return;
  const { workTextHoldBox } = await import("../js/photoStudioScreen.js");
  assertEqual(workTextHoldBox({ ...baseWork }, {}, document.createElement("div")), null, "[v455 merge4] 画面：控えの無い作品には何も足さない（画面を長くしない）");
  const inputs = { title: document.createElement("input"), eventName: document.createElement("input"), place: document.createElement("input"), memo: document.createElement("textarea") };
  inputs.title.value = "今の題";
  const message = document.createElement("div");
  const box = workTextHoldBox({ ...baseWork, textHold: [{ title: "前の題", memo: "前のメモ", eventName: "", placeName: "", updatedAt: NOW - DAY, heldAt: NOW, reason: "replaced" }] }, inputs, message);
  assertEqual([box.tagName, box.open, box.querySelector("summary").textContent], ["DETAILS", false, "前の文・別の端末の文（1件）"], "[v455 merge4] 画面：作品の文の控えは閉じた折りたたみで出す");
  box.querySelector("button").click();
  assertEqual([inputs.title.value, inputs.memo.value, message.textContent.includes("［情報を保存］")], ["前の題", "前のメモ", true], "[v455 merge4] 画面：控えの文を入力欄へ入れ、保存は本人が押す");
}

// 画面の部品（document がある所だけ）：ライブの思い出の感想の控え。［この文にする］で入れ替え、それまでの文は控えへ
async function testLiveNoteHeldUi() {
  if (typeof document === "undefined" || typeof localStorage === "undefined") return;
  const { renderMemoryHead } = await import("../js/photoMemoryPage.js");
  const saved = localStorage.getItem(LIVE_NOTES_KEY);
  const slot = document.createElement("div");
  document.body.append(slot);
  try {
    localStorage.setItem(LIVE_NOTES_KEY, J({ "live-x|2026-10-15": { note: "今の感想", updatedAt: 5, held: [{ note: "別の端末の感想", updatedAt: 4, heldAt: 6, reason: "other" }] } }));
    const works = [{ workId: "m0", kind: "plain", takenAt: "2026-10-15T19:00", eventName: "公演X", liveId: "live-x", photoIds: ["p"], thumb: null }];
    renderMemoryHead(slot, { focus: { type: "live", id: "live-x", title: "公演X", date: "2026-10-15", venue: "" }, works: () => works, api: { store: { updateWorks: async () => 0 }, push: () => {} }, openPlayer: () => {}, playerItems: () => [], loadPlayer: async () => null, suggestCard: null });
    const held = slot.querySelector("#ps-memory-note-held");
    assertEqual([Boolean(held), held?.open, held?.querySelector("summary")?.textContent], [true, false, "前の文・別の端末の文（1件）"], "[v455 merge4] 画面：感想の控えは閉じた折りたたみで、感想の欄の下に出る");
    held.querySelector("button").click();
    assertEqual([slot.querySelector("#ps-memory-note").value, readLiveNote("live-x|2026-10-15"), readLiveNoteHeld("live-x|2026-10-15").map((x) => x.note)], ["別の端末の感想", "別の端末の感想", ["今の感想"]], "[v455 merge4] 画面：［この文にする］で入れ替え、それまでの文は控えに残る");
  } finally {
    slot.remove();
    if (saved === null) localStorage.removeItem(LIVE_NOTES_KEY);
    else localStorage.setItem(LIVE_NOTES_KEY, saved);
  }
}

// 【v455 レビュー R-1】控えから戻したお気に入り曲が、次の統合でまた外れないこと（入れ替えで記録も書く）
function testFavoritesSwapThenMergeAgain() {
  const t0 = Date.parse("2026-12-01T00:00:00Z");
  const now = Date.parse("2026-12-17T00:00:00Z");
  const aList = JSON.stringify(["Y"]);
  const aLog = recordFavoriteChange(undefined, { removed: ["X"] }, ["Y"], t0 + 1000);
  const m1 = mergeFavoriteSongLists({ listRaw: aList, logRaw: aLog }, { listRaw: JSON.stringify(["X", "Y"]) }, { now });
  assertEqual(m1.keptRemoved, ["X"], "R-1：1回目の統合では外したまま（控えへ）");
  const prefix = "equalLoveIntroQuiz.";
  const mem = new Map([
    [`${prefix}favoriteSongs`, m1.listRaw],
    [`${prefix}${FAVORITES_LOG_KEY}`, m1.logRaw],
    [`${prefix}identityMergeHold`, JSON.stringify({ schemaVersion: 1, holds: [{ id: "h1", kind: "transfer-merge", savedAt: now, items: [{ key: "favoriteSongs", previous: m1.unionRaw, current: m1.listRaw }] }] })],
  ]);
  const storage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
  const swapped = swapTransferHoldItem(storage, prefix, "h1", "favoriteSongs", { now: now + 500 });
  assertEqual(swapped.ok, true, "R-1：控えから戻せる");
  assertEqual(JSON.parse(mem.get(`${prefix}favoriteSongs`)).includes("X"), true, "R-1：戻した一覧に X");
  assertEqual(Boolean(parseFavoritesLog(mem.get(`${prefix}${FAVORITES_LOG_KEY}`)).added.X), true, "R-1：戻した曲は記録でも「足した」");
  const m2 = mergeFavoriteSongLists({ listRaw: mem.get(`${prefix}favoriteSongs`), logRaw: mem.get(`${prefix}${FAVORITES_LOG_KEY}`) }, { listRaw: aList, logRaw: aLog }, { now: now + 1000 });
  assertEqual(JSON.parse(m2.listRaw).includes("X"), true, "R-1：もう一度統合しても X は外れない");
  const back = swapTransferHoldItem(storage, prefix, "h1", "favoriteSongs", { now: now + 2000 });
  assertEqual(back.ok && Boolean(parseFavoritesLog(mem.get(`${prefix}${FAVORITES_LOG_KEY}`)).removed.X), true, "R-1：もう一度入れ替えると、記録も「外した」に戻る");
}

export async function runMergeConflictsV455Tests() {
  testFavoritesSwapThenMergeAgain();
  await testWorkTextHoldBox();
  await testLiveNoteHeldUi();
  testFavorites();
  testLiveNotes();
  await testWorksAndAlbums();
  testOldBackupAndHoldView();
  await testLimits();
}
