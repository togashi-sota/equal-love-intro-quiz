// 【2026-12-14 v449 統合】カレンダーを読めていない（電波が悪い等）ときの質問AI。
// 予定の質問と読んでも、曲名の条件などで答えられる質問は答える。予定だけの質問は「読み込めていない」の案内のまま。
// テストのあと、カレンダーの状態を元に戻す（後のテストに影響させない）。
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { getCalendarSnapshot, setCalendarSnapshotForTest, CALENDAR_STATE } from "../js/calendarData.js";
import { CALENDAR_UNAVAILABLE_TEXT } from "../js/qaEventSearch.js";
import { assertEqual } from "./test-utils.js";

const ask = (question) => answerQuestion(question, { today: "2026-12-07", conversation: createQaConversation() });

export async function runQaCalendarOfflineV449Tests() {
  const saved = getCalendarSnapshot();
  try {
    setCalendarSnapshotForTest({ ...saved, events: [], state: CALENDAR_STATE.ERROR, error: "offline" });
    const suki = ask("「好き」って入ってる曲名の曲、それぞれいつ出た？");
    assertEqual([suki.status, String(suki.text).includes("2022年9月28日")], ["answer", true], "v449：カレンダーを読めなくても、曲名の条件＋発売日は答える");
    const hana = ask("タイトルに「花」が入ってる配信限定曲、あれって誰のソロ？");
    assertEqual([hana.status, String(hana.text).includes("齊藤なぎさ")], ["answer", true], "v449：カレンダーを読めなくても、曲名の条件＋誰のソロは答える");
    const live = ask("ツアーファイナルっていつ？");
    assertEqual([live.intent, live.text === CALENDAR_UNAVAILABLE_TEXT], ["eventByName", true], "v449：予定だけの質問は「カレンダーを読み込めていない」の案内のまま");
  } finally {
    setCalendarSnapshotForTest(saved);
  }
}
