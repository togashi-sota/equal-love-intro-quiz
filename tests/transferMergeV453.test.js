// 【2026-12-16 v453 transfer】引き継ぎコード・管理者経由の復旧の「置き換え問題」（本人の指示 §3）
// 1. この端末の中身を数える・記録があるかの判定（記録がある端末は、確認なしに上書きしない）
// 2. 統合の決まり（データごと）：称号＝和集合／履歴＝同じ記録は1件／得点＝高い方／タイム＝有効な短い方（.clean・hardClean は前の記録と混ぜない）
//    お気に入り＝和集合／公開設定＝公開しない方／1つしか持てない値＝引き継ぐデータの値＋この端末の値は控え／壊れた値では上書きしない
// 3. 復元で書く値（prepareRestoreEntries）と、端末への書き戻し（writeRestoredEntries・偽の保存先）
// 4. 確認の画面部品（統合が既定・やめると何もしない・置き換えを選べる）
// 試験のデータはこの中で作る小さな値だけ（利用者のデータ・Firebase は使わない）。
import { assertEqual } from "./test-utils.js";
import {
  summarizeEntries,
  hasMeaningfulLocalData,
  describeSummary,
  planTransferMerge,
  describeTransferConfirmation,
  describeTransferResult,
  TRANSFER_MODE_MERGE,
  TRANSFER_MODE_REPLACE,
} from "../js/transferMerge.js";
import { prepareRestoreEntries, writeRestoredEntries } from "../js/backupSync.js";
import { planBackupMerge } from "../js/identityDataComparison.js";
import { getPlayerKeyPrefix } from "../js/playerProfile.js";
import { showTransferConfirm, showTransferResult } from "../js/transferConfirmPanel.js";

const J = (v) => JSON.stringify(v);
const ach = (ids, at) => J({ schemaVersion: 1, unlockedAchievementIds: ids, unlockedAtById: at });
const hist = (entries) => J({ schemaVersion: 1, entries });

function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    dump: () => Object.fromEntries(map),
  };
}

function testSummary() {
  assertEqual(hasMeaningfulLocalData({}), false, "[v453 transfer] 何も無い端末は「記録なし」（今までどおり確認なしで引き継ぐ）");
  assertEqual(
    hasMeaningfulLocalData({ "publicProfile.enabled": "false", weakSongStats: J({ songs: { a: { wrong: 1 } } }) }),
    false,
    "[v453 transfer] 公開設定・苦手曲の集計だけの端末は「記録なし」（遊んだ記録が残っていない）"
  );
  assertEqual(hasMeaningfulLocalData({ achievements: ach(["first"], {}) }), true, "[v453 transfer] 称号が1つでもあれば「記録あり」");
  assertEqual(hasMeaningfulLocalData({ "highScore.5.all": "3" }), true, "[v453 transfer] 自己ベストが1つでもあれば「記録あり」");
  assertEqual(hasMeaningfulLocalData({ favoriteSongs: J(["s1"]) }), true, "[v453 transfer] お気に入りが1曲でもあれば「記録あり」");
  assertEqual(hasMeaningfulLocalData({ achievements: "{壊れた" }), false, "[v453 transfer] 壊れた値だけなら「記録なし」として数えない（落ちない）");
  const s = summarizeEntries({
    achievements: ach(["a", "b"], {}),
    playHistory: hist([{ id: "1" }, { id: "2" }]),
    unifiedPlayHistory: hist([{ id: "3" }]),
    "highScore.5.all": "4",
    "normalQuizTimeBest.clean.5.all": "30000",
    rankingCandidateBest: J({ bestsByCombo: { x: { clearTimeMs: 1 }, y: { clearTimeMs: 2 } } }),
    favoriteSongs: J(["s1", "s2", "s3"]),
    playlists: J([{ id: "p" }]),
    customQuizPresets: J({ presets: [{ id: "q" }, { id: "r" }] }),
    oshiMembers: J({ mostOshiMemberId: "m1" }),
    "calendarFavorites.v1": J({ items: [1] }),
  });
  assertEqual(
    [s.achievements, s.history, s.bests, s.favorites, s.playlists, s.presets, s.oshi],
    [2, 3, 4, 3, 1, 2, true],
    "[v453 transfer] 中身を数える：称号2・履歴3・自己ベスト4区分（ランキング候補の区分も）・お気に入り3・プレイリスト1・問題2・推しあり（☆は数えない）"
  );
  assertEqual(
    describeSummary(s),
    "称号 2個・プレイ履歴 3件・自己ベスト 4区分・お気に入り 3曲・プレイリスト 1件・オリジナル問題 2件・推しメンの設定",
    "[v453 transfer] 中身の1行の文"
  );
  assertEqual(describeSummary(summarizeEntries({})), "記録はありません", "[v453 transfer] 何も無いときの文");
}

function testMergeRecords() {
  // 称号：和集合・取得日は早い方
  {
    const device = { achievements: ach(["a", "b"], { a: "2026-12-01T00:00:00.000Z", b: "2026-12-02T00:00:00.000Z" }) };
    const incoming = { achievements: ach(["b", "c"], { b: "2026-11-01T00:00:00.000Z", c: "2026-11-02T00:00:00.000Z" }) };
    const { entries, report } = planTransferMerge(device, incoming);
    const v = JSON.parse(entries.achievements);
    assertEqual([...v.unlockedAchievementIds].sort(), ["a", "b", "c"], "[v453 transfer] 称号：両方の和集合（この端末だけの a も残る）");
    assertEqual(v.unlockedAtById.b, "2026-11-01T00:00:00.000Z", "[v453 transfer] 称号：両方にある称号の取得日は早い方");
    assertEqual(report.achievementsFromDevice, 1, "[v453 transfer] 称号：この端末から足した数＝1");
  }
  // 履歴：同じ記録（id）は1件・新しい順
  {
    const device = { unifiedPlayHistory: hist([{ id: "y", playedAt: 300 }, { id: "x", playedAt: 100 }]) };
    const incoming = { unifiedPlayHistory: hist([{ id: "z", playedAt: 400 }, { id: "y", playedAt: 300 }]) };
    const { entries, report } = planTransferMerge(device, incoming);
    const ids = JSON.parse(entries.unifiedPlayHistory).entries.map((e) => e.id);
    assertEqual(ids, ["z", "y", "x"], "[v453 transfer] 履歴：同じ記録は1件にまとめ、新しい順");
    assertEqual(report.historyFromDevice, 1, "[v453 transfer] 履歴：この端末から足した数＝1（重複の y は数えない）");
    // 同じものをもう一度統合しても増えない（やり直しても二重にならない）
    const again = planTransferMerge({ unifiedPlayHistory: entries.unifiedPlayHistory }, incoming);
    assertEqual(JSON.parse(again.entries.unifiedPlayHistory).entries.length, 3, "[v453 transfer] 履歴：同じ統合を2回しても件数は同じ（3件）");
  }
  // id の無い古い履歴（通常のイントロクイズ）：日時＋内容で同じ記録を判定
  {
    const e = { playedAt: 500, questionCountValue: 5, score: 4 };
    const { entries } = planTransferMerge({ playHistory: hist([e]) }, { playHistory: hist([{ ...e }]) });
    assertEqual(JSON.parse(entries.playHistory).entries.length, 1, "[v453 transfer] id の無い履歴も、日時＋内容が同じなら1件");
  }
  // 履歴の上限：入らない古い分を数える
  {
    const incomingList = Array.from({ length: 100 }, (_, i) => ({ id: `n${i}`, playedAt: 10000 + i }));
    const deviceList = Array.from({ length: 5 }, (_, i) => ({ id: `d${i}`, playedAt: 10 + i }));
    const { entries, report } = planTransferMerge({ playHistory: hist(deviceList) }, { playHistory: hist(incomingList) });
    assertEqual(JSON.parse(entries.playHistory).entries.length, 100, "[v453 transfer] 履歴：保存できる件数（100件）を超えない");
    assertEqual(report.droppedHistory, 5, "[v453 transfer] 履歴：入らなかった古い分（5件）を結果に出す");
  }
}

function testMergeBests() {
  {
    const { entries, report } = planTransferMerge({ "highScore.5.all": "8" }, { "highScore.5.all": "6" });
    assertEqual(entries["highScore.5.all"], "8", "[v453 transfer] 得点：この端末の方が高ければ、この端末の記録");
    assertEqual(report.bestsFromDevice, 1, "[v453 transfer] 得点：この端末から残した区分＝1");
  }
  assertEqual(planTransferMerge({ "highScore.5.all": "5" }, { "highScore.5.all": "7" }).entries["highScore.5.all"], "7", "[v453 transfer] 得点：引き継ぐ方が高ければ、引き継ぐ記録");
  {
    const device = { "normalQuizTimeBest.clean.5.all": "30000", "normalQuizTimeBest.5.all": "20000" };
    const incoming = { "normalQuizTimeBest.clean.5.all": "35000" };
    const { entries } = planTransferMerge(device, incoming);
    assertEqual(entries["normalQuizTimeBest.clean.5.all"], "30000", "[v453 transfer] タイム：全問正解の記録（.clean）は短い方");
    assertEqual(entries["normalQuizTimeBest.5.all"], "20000", "[v453 transfer] タイム：前の決まりの記録（まちがいを含む）は別のキーのまま残る");
    assertEqual(
      entries["normalQuizTimeBest.clean.5.all"] !== "20000",
      true,
      "[v453 transfer] タイム：前の決まりの短い記録が、全問正解の記録に混ざらない"
    );
  }
  assertEqual(
    planTransferMerge({ "timeAttackBest.hardClean.5.all": "0" }, { "timeAttackBest.hardClean.5.all": "41000" }).entries["timeAttackBest.hardClean.5.all"],
    "41000",
    "[v453 transfer] タイム：0（有効でない記録）は短くても選ばない"
  );
  assertEqual(
    planTransferMerge({ "timeAttackBest.hardClean.5.all": "41000" }, { "timeAttackBest.hardClean.5.all": "0" }).entries["timeAttackBest.hardClean.5.all"],
    "41000",
    "[v453 transfer] タイム：引き継ぐ記録が 0（有効でない）なら、この端末の有効な記録"
  );
  assertEqual(
    planTransferMerge({ "timeAttackBest.normal.5.all": "-5" }, { "timeAttackBest.normal.5.all": "50000" }).entries["timeAttackBest.normal.5.all"],
    "50000",
    "[v453 transfer] タイム：マイナスの値も有効な記録として扱わない"
  );
  {
    const better = J({ questionsReached: 12, elapsedMs: 90000 });
    const worse = J({ questionsReached: 9, elapsedMs: 50000 });
    assertEqual(planTransferMerge({ "timeAttackBestReach.loveChain.all": better }, { "timeAttackBestReach.loveChain.all": worse }).entries["timeAttackBestReach.loveChain.all"], better, "[v453 transfer] 到達記録：多く進んだ方");
  }
  {
    const device = { rankingCandidateBest: J({ schemaVersion: 1, bestsByCombo: { a: { clearTimeMs: 1000 }, b: { clearTimeMs: 5000 } } }) };
    const incoming = { rankingCandidateBest: J({ schemaVersion: 1, bestsByCombo: { b: { clearTimeMs: 4000 }, c: { clearTimeMs: 3000 } } }) };
    const v = JSON.parse(planTransferMerge(device, incoming).entries.rankingCandidateBest).bestsByCombo;
    assertEqual([v.a.clearTimeMs, v.b.clearTimeMs, v.c.clearTimeMs], [1000, 4000, 3000], "[v453 transfer] ランキング候補：区分ごとに速い方・どちらかにしか無い区分も残る");
  }
}

function testMergeSettingsAndHolds() {
  {
    const { entries, report } = planTransferMerge({ favoriteSongs: J(["s1", "s3"]) }, { favoriteSongs: J(["s2", "s1"]) });
    assertEqual(JSON.parse(entries.favoriteSongs), ["s2", "s1", "s3"], "[v453 transfer] お気に入り：和集合（引き継ぐ順＋この端末だけの曲）");
    assertEqual(report.favoritesFromDevice, 1, "[v453 transfer] お気に入り：この端末から足した曲＝1");
  }
  assertEqual(planTransferMerge({ favoriteSongs: J(["s1"]) }, {}).entries.favoriteSongs, J(["s1"]), "[v453 transfer] お気に入り：この端末にしか無ければ残る");
  assertEqual(planTransferMerge({ "publicProfile.enabled": "false" }, { "publicProfile.enabled": "true" }).entries["publicProfile.enabled"], "false", "[v453 transfer] 公開設定：この端末が「公開しない」なら公開しない");
  assertEqual(planTransferMerge({ "publicProfile.enabled": "true" }, { "publicProfile.enabled": "false" }).entries["publicProfile.enabled"], "false", "[v453 transfer] 公開設定：引き継ぐ方が「公開しない」なら公開しない");
  assertEqual(planTransferMerge({ "publicProfile.enabled": "true" }, { "publicProfile.enabled": "true" }).entries["publicProfile.enabled"], "true", "[v453 transfer] 公開設定：両方「公開する」なら公開する");
  {
    const deviceWeak = J({ schemaVersion: 1, songs: { a: { wrong: 3 } } });
    const incomingWeak = J({ schemaVersion: 1, songs: { a: { wrong: 1 } } });
    const device = { weakSongStats: deviceWeak, oshiMembers: J({ mostOshiMemberId: "m1" }), achievements: ach(["a"], {}) };
    const incoming = {
      weakSongStats: incomingWeak,
      oshiMembers: J({ mostOshiMemberId: "m2" }),
      identityMergeHold: J({ schemaVersion: 1, holds: [{ id: "old.1", items: [] }] }),
    };
    const { entries, report, hold } = planTransferMerge(device, incoming, { now: 1765850000000 });
    assertEqual(entries.weakSongStats, incomingWeak, "[v453 transfer] 苦手曲の集計：足さない・多い方も選ばない（引き継ぐデータの値）");
    assertEqual(JSON.parse(entries.oshiMembers).mostOshiMemberId, "m2", "[v453 transfer] 推しメン：引き継ぐデータの値");
    const holds = JSON.parse(entries.identityMergeHold).holds;
    assertEqual(holds.map((h) => h.id), ["old.1", "transfer.1765850000000"], "[v453 transfer] 控え：前からある控えを消さずに、引き継ぎの控えを1件足す");
    const items = holds[1].items;
    assertEqual(items.find((i) => i.key === "weakSongStats")?.previous, deviceWeak, "[v453 transfer] 控え：この端末の苦手曲の集計を残す（消さない）");
    assertEqual(items.find((i) => i.key === "oshiMembers")?.previous, J({ mostOshiMemberId: "m1" }), "[v453 transfer] 控え：この端末の推しメンを残す");
    assertEqual("uid" in hold, false, "[v453 transfer] 控え：UID を書かない");
    assertEqual(report.heldKeys.sort(), ["oshiMembers", "weakSongStats"], "[v453 transfer] 控えに残した項目を結果に出す");
  }
  {
    const { entries } = planTransferMerge({ playlists: J([{ id: "p1", name: "端末" }]), "calendarFavorites.v1": J({ items: [1] }) }, { achievements: ach(["z"], {}) });
    assertEqual(JSON.parse(entries.playlists)[0].id, "p1", "[v453 transfer] この端末にしか無いもの（プレイリスト）は残る");
    assertEqual("calendarFavorites.v1" in entries, false, "[v453 transfer] ☆（端末に1つだけ）は統合の計画に入れない（前からの足し合わせのまま）");
  }
  {
    // 【v453 レビュー R1-1】本物のプレイリストの形（playlistId）で、両方のプレイリストが残る・同じ playlistId は1件
    const { entries } = planTransferMerge(
      { playlists: J([{ playlistId: "dev1", playlistName: "端末", songIds: [] }, { playlistId: "same", playlistName: "同じ", songIds: [] }]) },
      { playlists: J([{ playlistId: "inc1", playlistName: "引き継ぐ", songIds: [] }, { playlistId: "same", playlistName: "同じ", songIds: [] }]) }
    );
    const ids = JSON.parse(entries.playlists).map((x) => x.playlistId).sort();
    assertEqual(ids, ["dev1", "inc1", "same"], "[v453 R1-1] 統合で、この端末だけのプレイリスト（playlistId）も残り、同じものは1件");
  }
  {
    // 【v453 レビュー R1-2・R1-3】推し（favoriteMemberIds だけ）・一瞬チャレンジのクリアだけの端末も「記録あり」
    assertEqual(hasMeaningfulLocalData({ oshiMembers: J({ favoriteMemberIds: ["m1"], mostOshiMemberId: null }) }), true, "[v453 R1-2] 推しだけ選んだ端末も確認を出す");
    assertEqual(hasMeaningfulLocalData({ instantChallengeClears: J({ schemaVersion: 2, clearedCombos: { "a|b": 1 } }) }), true, "[v453 R1-3] 一瞬チャレンジのクリアだけの端末も確認を出す");
    // 【v453 レビュー R1-4】引き継ぐデータに無い苦手曲の集計は、控えにしない（この端末の値がそのまま残る）
    const { report } = planTransferMerge({ weakSongStats: J({ songs: { s1: { wrong: 1 } } }), achievements: ach(["a"], {}) }, { achievements: ach(["b"], {}) });
    assertEqual(report.heldKeys.includes("weakSongStats"), false, "[v453 R1-4] 引き継ぐ側に無い項目は控えに入れない");
  }
  {
    const { entries, report } = planTransferMerge({ achievements: ach(["a"], {}) }, { achievements: "{壊れた" });
    assertEqual(JSON.parse(entries.achievements).unlockedAchievementIds, ["a"], "[v453 transfer] 引き継ぐ値が壊れていたら、この端末の値で上書きしない");
    assertEqual(report.unreadableKeys, ["achievements"], "[v453 transfer] 壊れていた項目を結果に出す");
  }
  // 「以前のあなた」の整理（同じ planBackupMerge）でも、壊れた 0 のタイムが勝たない
  {
    const plan = planBackupMerge({ "timeAttackBest.normal.5.all": "42000" }, { "timeAttackBest.normal.5.all": "0" });
    assertEqual(plan.writes["timeAttackBest.normal.5.all"], "42000", "[v453 transfer] 以前のあなたの整理：今の 0 より以前の有効なタイム");
    const plan2 = planBackupMerge({ "timeAttackBest.normal.5.all": "0" }, { "timeAttackBest.normal.5.all": "42000" });
    assertEqual(plan2.summary.changedKeyCount, 0, "[v453 transfer] 以前のあなたの整理：以前の 0 は選ばない（何も書かない）");
  }
}

function testPrepareAndWrite() {
  const fb = { "highScore~5~all": "6", achievements: ach(["b"], {}), "calendarFavorites~v1": J({ schemaVersion: 1, items: [] }), weird: 5 };
  {
    const r = prepareRestoreEntries(fb, { mode: TRANSFER_MODE_REPLACE, deviceEntries: { "highScore.5.all": "9" } });
    assertEqual(r.entriesToWrite, fb, "[v453 transfer] 置き換え：バックアップの中身をそのまま渡す（前からの動き）");
    assertEqual([r.mergeReport, r.deviceHadData], [null, true], "[v453 transfer] 置き換え：統合の結果は無し・この端末に記録があったことは返す");
  }
  {
    const device = { "highScore.5.all": "9", achievements: ach(["a"], {}), "normalQuizTimeBest.clean.5.all": "30000" };
    const r = prepareRestoreEntries(fb, { mode: TRANSFER_MODE_MERGE, deviceEntries: device, now: 1 });
    assertEqual(r.entriesToWrite["highScore~5~all"], "9", "[v453 transfer] 統合：Firebase の形のキー（~）に戻して、高い方を書く");
    assertEqual(r.entriesToWrite["normalQuizTimeBest~clean~5~all"], "30000", "[v453 transfer] 統合：この端末だけの記録も書く値に入る");
    assertEqual(typeof r.entriesToWrite["calendarFavorites~v1"], "string", "[v453 transfer] 統合：☆は引き継ぐ値をそのまま渡す（書くときに足し合わせる）");
    assertEqual("weird" in r.entriesToWrite, false, "[v453 transfer] 統合：文字列でない値は書かない");
    assertEqual(r.incomingLogical["highScore.5.all"], "6", "[v453 transfer] 引き継ぐデータを論理キーで返す（画面の数に使う）");

    // 偽の保存先へ書き戻す（writeRestoredEntries は変えていない。渡す値だけが違う）
    const prefix = `equalLoveIntroQuiz.${getPlayerKeyPrefix()}`;
    const storage = fakeStorage({
      [`${prefix}highScore.5.all`]: "9",
      [`${prefix}achievements`]: device.achievements,
      [`${prefix}normalQuizTimeBest.clean.5.all`]: "30000",
      [`${prefix}soundSettings`]: "keep",
    });
    // ☆の足し合わせは本物の localStorage のキーを読むので、ここでは☆を外して書く
    const toWrite = { ...r.entriesToWrite };
    delete toWrite["calendarFavorites~v1"];
    writeRestoredEntries(toWrite, storage);
    const after = storage.dump();
    assertEqual(after[`${prefix}highScore.5.all`], "9", "[v453 transfer] 書き戻し：この端末の高い得点のまま");
    assertEqual([...JSON.parse(after[`${prefix}achievements`]).unlockedAchievementIds].sort(), ["a", "b"], "[v453 transfer] 書き戻し：称号は両方");
    assertEqual(after[`${prefix}normalQuizTimeBest.clean.5.all`], "30000", "[v453 transfer] 書き戻し：この端末だけの自己ベストタイムが消えない");
    assertEqual(after[`${prefix}soundSettings`], "keep", "[v453 transfer] 書き戻し：バックアップの対象外（音などの設定）には触れない");
  }
}

function testDescriptions() {
  const summary = summarizeEntries({ achievements: ach(["a", "b"], {}), "highScore.5.all": "4" });
  const c = describeTransferConfirmation(summary);
  assertEqual(c.device[0], "この端末にあるもの：称号 2個・自己ベスト 1区分", "[v453 transfer] 確認：この端末にあるもの");
  assertEqual(c.merge.length, 4, "[v453 transfer] 確認：統合の説明は 追加・残る・変わる・失われうる の4行");
  assertEqual(c.replace[0], "失われる：この端末の 自己ベスト 1区分 は、引き継ぐデータで置き換わります（元に戻せません）", "[v453 transfer] 確認：置き換えは失われるものをはっきり書く（称号は数えない）");
  assertEqual(c.replace[1], "残る：称号は、置き換えを選んでも両方を残します", "[v453 transfer] 確認：置き換えでも称号は残る（backup2 の決まり）");
  assertEqual(c.unchanged[0].startsWith("変わらないもの：思い出の写真・動画"), true, "[v453 transfer] 確認：変わらないもの（写真・動画・聖地など）");
  const lines = describeTransferResult({
    mode: TRANSFER_MODE_MERGE,
    report: { achievementsFromDevice: 2, historyFromDevice: 3, bestsFromDevice: 1, favoritesFromDevice: 0, otherFromDevice: 0, droppedHistory: 0, heldKeys: ["oshiMembers"], unreadableKeys: [] },
    incomingSummary: summary,
  });
  assertEqual(lines[0], "引き継いだデータ：称号 2個・自己ベスト 1区分", "[v453 transfer] 結果：引き継いだデータの中身");
  assertEqual(lines[1], "この端末の記録から足したもの：称号 2個・プレイ履歴 3件・自己ベスト 1区分（この端末の方が良い記録）", "[v453 transfer] 結果：この端末から足したもの");
  assertEqual(lines[2].includes("控えに残した項目：1種類"), true, "[v453 transfer] 結果：控えに残した項目");
  assertEqual(
    describeTransferResult({ mode: TRANSFER_MODE_REPLACE, report: null, deviceHadData: true, incomingSummary: summary })[1],
    "この端末にあった記録は、引き継いだデータで置き換えました（称号は両方を残しています）",
    "[v453 transfer] 結果：置き換えを選んだときの文"
  );
}

function testPanel() {
  if (typeof document === "undefined") return;
  const box = document.createElement("div");
  box.id = "t-transfer-confirm";
  document.body.appendChild(box);
  try {
    const calls = [];
    const summary = summarizeEntries({ achievements: ach(["a"], {}) });
    showTransferConfirm(box, { summary, onConfirm: (m) => calls.push(["ok", m]), onCancel: () => calls.push(["cancel"]) });
    // 【v454 ui3 §7】ラジオ2つ＋［この内容で］→ ボタン3つ（両方残す〈おすすめ・最初のフォーカス〉／置き換える〈2段目の確認つき〉／キャンセル）に作り直した。
    // 確かめる意味（2つの選び方・統合が既定のおすすめ・キャンセルは何もしない・置き換えを選んで進める）は同じ。
    const merge = box.querySelector(".transfer-confirm-merge");
    const replace = box.querySelector(".transfer-confirm-replace");
    assertEqual([box.hidden, !!merge, !!replace, merge.classList.contains("is-recommended")], [false, true, true, true], "[v453 transfer] 確認の部品：2つの選び方・統合が既定（おすすめ）");
    box.querySelector(".transfer-confirm-cancel").click();
    assertEqual([calls, box.hidden, box.childElementCount], [[["cancel"]], true, 0], "[v453 transfer] 確認の部品：［やめる］は何もしないで閉じる");
    let clock = 1000;
    showTransferConfirm(box, { summary, onConfirm: (m) => calls.push(["ok", m]), onCancel: () => calls.push(["cancel"]), now: () => clock });
    box.querySelector(".transfer-confirm-replace").click();
    clock += 1000;
    box.querySelector(".transfer-confirm-replace-yes").click();
    assertEqual(calls[1], ["ok", "replace"], "[v453 transfer] 確認の部品：置き換えを選んで進める");
    showTransferConfirm(box, { summary: summarizeEntries({ favoriteSongs: J(["<img src=x onerror=alert(1)>"]) }), onConfirm: () => {}, onCancel: () => {} });
    assertEqual(box.querySelector("img"), null, "[v453 transfer] 確認の部品：文字は textContent で入れる（タグにならない）");
    let reloaded = 0;
    const stop = showTransferResult(box, { headline: "完了", lines: ["a", "b"], onReload: () => (reloaded += 1), fallbackMs: 100000 });
    box.querySelector(".transfer-result-reload").click();
    stop();
    assertEqual([reloaded, box.querySelectorAll("li").length], [1, 2], "[v453 transfer] 結果の部品：行を並べ、ボタンで再読み込み");
  } finally {
    box.remove();
  }
}

export async function runTransferMergeV453Tests() {
  testSummary();
  testMergeRecords();
  testMergeBests();
  testMergeSettingsAndHolds();
  testPrepareAndWrite();
  testDescriptions();
  testPanel();
}
