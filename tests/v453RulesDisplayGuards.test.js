// v453 rules係（2026-12-16）の直しのテスト：他の人のカード・ランキングを「読むとき」の上限（Rules を変えなくても効く表示の守り）。
// - 公開プロフィール：名前は 40 文字まで・称号は 100 件まで（1つの ID は 64 文字まで）に切って表示する。
// - ランキング：0 ミリ秒の記録は表示しない（V3 を書く版のアプリは 0 より大きい記録しか送らない）・名前は 40 文字まで。
// どちらも、今の本番の Rules（v2.2）では改造したアプリから書けてしまう値（エミュレーターで確認：v453\rules\NOTES.md）。
// Firebase のデータそのものは消さない・変えない。普通のカード・記録の見え方は変わらない（下の「変わらない」の確認）。
import { assertEqual } from "./test-utils.js";
import {
  normalizePublicProfileEntry,
  clampDisplayText,
  PUBLIC_PROFILE_DISPLAY_NAME_MAX,
  PUBLIC_PROFILE_ACHIEVEMENT_IDS_MAX,
} from "../js/publicProfilePayloads.js";
import { normalizeLeaderboardEntry, LEADERBOARD_DISPLAY_NAME_MAX } from "../js/timeAttackLeaderboard.js";

export function runV453RulesDisplayGuardsTests() {
  // ---- 文字数で切る ----
  assertEqual(clampDisplayText("あいう", 5), "あいう", "上限より短い名前はそのまま");
  assertEqual(clampDisplayText("あいうえおか", 5), "あいうえお", "上限を超える名前は上限の文字数で切る");
  assertEqual(clampDisplayText("ab🎤🎤", 3), "ab🎤", "絵文字（2つで1文字）を途中で切らない");
  assertEqual(PUBLIC_PROFILE_DISPLAY_NAME_MAX, 40, "公開プロフィールの名前の上限は 40 文字（Rules の案と同じ）");
  assertEqual(LEADERBOARD_DISPLAY_NAME_MAX, 40, "ランキングの名前の上限は 40 文字（v2.2 の Rules と同じ）");

  // ---- 公開プロフィール ----
  const normal = normalizePublicProfileEntry("u1", {
    schemaVersion: 1,
    displayName: "そうた🎤",
    unlockedAchievementIds: ["intro_beginner", "intro_challenger"],
    hasNoMissMaster: true,
    updatedAt: 1,
    identityKey: "k".repeat(20),
  });
  assertEqual(normal.displayName, "そうた🎤", "普通の名前は変わらない");
  assertEqual(normal.unlockedAchievementIds.join(","), "intro_beginner,intro_challenger", "普通の称号の一覧は変わらない");
  const twenty = normalizePublicProfileEntry("u1", { displayName: "あ".repeat(20) });
  assertEqual(twenty.displayName, "あ".repeat(20), "アプリで入れられる最大（20 文字）の名前は変わらない");

  const forged = normalizePublicProfileEntry("u2", {
    displayName: "x".repeat(5000),
    unlockedAchievementIds: [...Array.from({ length: 5000 }, (_, i) => `a${i}`), 5, "y".repeat(65)],
  });
  assertEqual(Array.from(forged.displayName).length, 40, "5,000 文字の名前は 40 文字で表示する");
  assertEqual(forged.unlockedAchievementIds.length, PUBLIC_PROFILE_ACHIEVEMENT_IDS_MAX, "5,000 件の称号は 100 件までにする");
  assertEqual(forged.unlockedAchievementIds.includes(5), false, "数値の称号は除く（今まで通り）");
  const longId = normalizePublicProfileEntry("u3", { unlockedAchievementIds: ["ok", "y".repeat(65)] });
  assertEqual(longId.unlockedAchievementIds.join(","), "ok", "65 文字以上の称号 ID は除く");
  assertEqual(normalizePublicProfileEntry("u4", { displayName: "" }).displayName, "名無しのファン", "空の名前は今まで通り「名無しのファン」");
  assertEqual(normalizePublicProfileEntry("u5", "x".repeat(100)), null, "カードが文字列なら今まで通り null");

  // ---- ランキング ----
  const base = { displayName: "そうた", clearTimeMs: 12345, missCount: 0, achievedAt: 1 };
  assertEqual(normalizeLeaderboardEntry("u1", base).clearTimeMs, 12345, "普通の記録は変わらない");
  assertEqual(normalizeLeaderboardEntry("u1", base).displayName, "そうた", "普通の名前は変わらない");
  assertEqual(normalizeLeaderboardEntry("u1", { ...base, clearTimeMs: 0 }), null, "0 ミリ秒の記録は表示しない");
  assertEqual(normalizeLeaderboardEntry("u1", { ...base, clearTimeMs: 1 }).clearTimeMs, 1, "1 ミリ秒は表示する（0 より大きい記録はアプリの条件と同じく残す）");
  assertEqual(normalizeLeaderboardEntry("u1", { ...base, clearTimeMs: -5 }), null, "負の記録は今まで通り表示しない");
  const longName = normalizeLeaderboardEntry("u1", { ...base, displayName: "z".repeat(500) });
  assertEqual(longName.displayName.length, 40, "500 文字の名前は 40 文字で表示する");
}
