// 【v474 sync・本人の依頼 2027-01-01 §4】起動時の称号の後付け（js/achievementProgress.js の syncInstantChallengeBackfill）が、
// クラウドバックアップへ送る中身（js/backupSync.js の buildBackupPayload）のうち「称号」以外を変えないことを確かめる。
// ・後付けは称号（achievements）を足すだけ：既存の称号・取得日を変えない、プレイ履歴・ランキングの自己ベスト・お気に入り・
//   聖地の記録などには触らない。足した称号の取得日は、記録にあるクリアの日（今日の日付にしない）。
// ・2回目以降の起動では何も足さない（送る中身も同じ）。
// ・復元（クラウド→端末）の向きでは、称号は置き換えずに足し合わせる（端末にしか無い称号を消さない・取得日は早い方）。
// Firebase には触れない（localStorage と純粋な組み立てだけ。テストで変えたキーは最後に元へ戻す）。
// どの一瞬の称号が後付けされるか（条件）は titles 係の範囲なので、ここでは決め打ちしない（足されたものの性質だけを見る）。
import { buildBackupPayload, writeRestoredEntries } from "../js/backupSync.js";
import { syncInstantChallengeBackfill } from "../js/achievementProgress.js";
import { setActivePlayerId, DEFAULT_PLAYER_ID } from "../js/playerProfile.js";
import { assertEqual } from "./test-utils.js";

const P = "equalLoveIntroQuiz.";
const CLEARED_AT = "2026-09-01T10:00:00.000Z";
const EXISTING_AT = "2026-08-20T09:00:00.000Z";
const SEED = {
  [`${P}achievements`]: JSON.stringify({ schemaVersion: 2, unlockedAchievementIds: ["intro_beginner"], unlockedAtById: { intro_beginner: EXISTING_AT } }),
  [`${P}unifiedPlayHistory`]: JSON.stringify([{ id: "h-1", playedAt: EXISTING_AT, mode: "dummy" }]),
  [`${P}rankingCandidateBest`]: JSON.stringify({ "dummy.all": { timeMs: 123456 } }),
  [`${P}timeAttackBest.all`]: "99999",
  [`${P}favoriteSongs`]: JSON.stringify(["song-x"]),
  // 一瞬チャレンジのクリア記録（1.5秒・4択・3問 と 0.5秒・10択・10問）。後付けの材料
  [`${P}instantChallengeClears`]: JSON.stringify({
    schemaVersion: 2,
    clearedCombos: {
      "1.5_4_3": { playDurationValue: "1.5", answerPoolSizeValue: "4", questionCountValue: "3", clearedAt: CLEARED_AT, clearCount: 1, noReplayClearedAt: null },
      "0.5_10_10": { playDurationValue: "0.5", answerPoolSizeValue: "10", questionCountValue: "10", clearedAt: "2026-09-05T10:00:00.000Z", clearCount: 2, noReplayClearedAt: null },
    },
  }),
};
// 聖地巡礼の記録（バックアップの対象外。後付けで変わらないことだけ見る）
const SEICHI_KEY = "equalLoveSeichi.v1";
const SEICHI_VALUE = JSON.stringify({ visits: { "spot-dummy": { at: "2026-12-01" } } });
const ACTIVE_KEY = `${P}activePlayerId`;

function withSeededStorage(run) {
  const keys = [...Object.keys(SEED), SEICHI_KEY, ACTIVE_KEY];
  const saved = new Map(keys.map((k) => [k, localStorage.getItem(k)]));
  try {
    setActivePlayerId(DEFAULT_PLAYER_ID);
    Object.entries(SEED).forEach(([k, v]) => localStorage.setItem(k, v));
    localStorage.setItem(SEICHI_KEY, SEICHI_VALUE);
    run();
  } finally {
    saved.forEach((value, key) => {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    });
  }
}

function runBackfillPayloadTests() {
  withSeededStorage(() => {
    const before = buildBackupPayload().entries;
    const added = syncInstantChallengeBackfill();
    const after = buildBackupPayload().entries;
    assertEqual(added.length > 0, true, "sync: この記録では後付けで一瞬の称号が1つ以上足される（試験の前提）");

    const changedKeys = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((k) => before[k] !== after[k]);
    assertEqual(changedKeys, ["achievements"], "sync: 後付けでバックアップの中身が変わるのは称号（achievements）だけ");

    const b = JSON.parse(before.achievements);
    const a = JSON.parse(after.achievements);
    assertEqual(b.unlockedAchievementIds.every((id) => a.unlockedAchievementIds.includes(id)), true, "sync: 後付けで既存の称号は1つも消えない");
    assertEqual(a.unlockedAtById.intro_beginner, EXISTING_AT, "sync: 後付けで既存の称号の取得日は変わらない");
    const clearDates = [CLEARED_AT, "2026-09-05T10:00:00.000Z"];
    assertEqual(added.every((id) => clearDates.includes(a.unlockedAtById[id])), true, "sync: 後付けの称号の取得日は、記録にあるクリアの日（今日にしない）");
    assertEqual(a.unlockedAchievementIds.length, b.unlockedAchievementIds.length + added.length, "sync: 足した数だけ増える（重ならない）");
    assertEqual(buildBackupPayload().achievementCount, a.unlockedAchievementIds.length, "sync: クラウドへ送る称号の数も合う");
    assertEqual(localStorage.getItem(SEICHI_KEY), SEICHI_VALUE, "sync: 後付けで聖地の記録は変わらない");
    assertEqual(Object.keys(after).some((k) => /seichi/i.test(k)), false, "sync: 聖地の記録はクラウドのバックアップに入らない（前からの仕様のまま）");

    const againAdded = syncInstantChallengeBackfill();
    assertEqual(againAdded, [], "sync: 2回目の起動では後付けは何も足さない");
    assertEqual(buildBackupPayload().entries, after, "sync: 2回目の起動で送る中身は1回目と同じ");
  });
}

// 復元（クラウド→端末）：称号は足し合わせ。端末で後付けした称号が、古いバックアップを戻しても消えない
function runRestoreKeepsDeviceTitlesTests() {
  withSeededStorage(() => {
    syncInstantChallengeBackfill();
    const device = JSON.parse(localStorage.getItem(`${P}achievements`));
    const olderCloud = JSON.stringify({ schemaVersion: 2, unlockedAchievementIds: ["intro_beginner", "outro_beginner"], unlockedAtById: { intro_beginner: "2026-08-01T00:00:00.000Z", outro_beginner: "2026-08-02T00:00:00.000Z" } });
    writeRestoredEntries({ achievements: olderCloud });
    const merged = JSON.parse(localStorage.getItem(`${P}achievements`));
    assertEqual(device.unlockedAchievementIds.every((id) => merged.unlockedAchievementIds.includes(id)), true, "sync: 古いバックアップを戻しても、端末の称号（後付けの分も）は消えない");
    assertEqual(merged.unlockedAchievementIds.includes("outro_beginner"), true, "sync: バックアップにだけある称号は足される");
    assertEqual(merged.unlockedAtById.intro_beginner, "2026-08-01T00:00:00.000Z", "sync: 両方にある称号の取得日は早い方");
  });
}

export function runSyncV474Tests() {
  runBackfillPayloadTests();
  runRestoreKeepsDeviceTitlesTests();
}
