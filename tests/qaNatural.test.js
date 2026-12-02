// 【2026-12-02新設】質問AIの「自然な日本語」のテスト（本人の依頼 R13）。質問集は tests/qaNatural.cases.js（正解は人が書いた）。
// カレンダーは git の土台（data/calendar/official-schedule-seed.json）を読み、基準日 2026-12-02 で答えさせる。
// 数えるもの：正答／誤回答（答えたのに間違い・答えてはいけないのに答えた）／答えられなかった（候補・データに無い・読み取れない）
import { answerQuestion } from "../js/qaEngine.js";
import { fromStoredCalendarData } from "../js/calendarCore.js";
import { interpretCalendarData, setCalendarSnapshotForTest } from "../js/calendarData.js";
import { QA_NATURAL_TODAY, QA_NATURAL_TUNING, QA_NATURAL_HOLDOUT, QA_NATURAL_HOLDOUT2, QA_NATURAL_HOLDOUT3 } from "./qaNatural.cases.js";
import { assertEqual } from "./test-utils.js";

function haystackOf(answer) {
  return [answer.text, ...(answer.details ?? []), ...(answer.candidates ?? []).map((candidate) => `${candidate.label ?? ""} ${candidate.question ?? ""}`)].join("\n");
}

// 1問を採点する：correct／wrong（誤回答）／miss（答えられなかった）
export function judgeQaCase(testCase, answer) {
  const text = haystackOf(answer);
  const statusOk = testCase.ok.includes(answer.status);
  const hasOk = (testCase.has ?? []).every((word) => text.includes(word));
  const notOk = (testCase.not ?? []).every((word) => !text.includes(word));
  if (statusOk && hasOk && notOk) return "correct";
  // 答えた（answer）のに違う／入ってはいけない言葉が入っている → 誤回答
  if (answer.status === "answer" || !notOk) return "wrong";
  return "miss";
}

export function scoreQaCases(cases, today = QA_NATURAL_TODAY) {
  const results = cases.map((testCase) => {
    const answer = answerQuestion(testCase.q, { today });
    return { q: testCase.q, verdict: judgeQaCase(testCase, answer), status: answer.status, intent: answer.intent, text: answer.text };
  });
  const count = (verdict) => results.filter((result) => result.verdict === verdict).length;
  return { total: results.length, correct: count("correct"), wrong: count("wrong"), miss: count("miss"), results };
}

export async function loadSeedCalendarForQaTests() {
  const response = await fetch("./data/calendar/official-schedule-seed.json", { cache: "no-store" });
  const stored = await response.json();
  // 土台を読んだ日（2026-11-30）として「新しいデータ」として扱う（基準日の答えに「更新が止まっています」を混ぜない）
  setCalendarSnapshotForTest(interpretCalendarData(stored, { now: new Date("2026-11-30T00:00:00Z"), source: "published" }));
  return fromStoredCalendarData(stored).events.length;
}

const rate = (score) => `${score.correct}/${score.total}（${((score.correct / score.total) * 100).toFixed(1)}%）・誤回答 ${score.wrong}・答えられない ${score.miss}`;

export async function runQaNaturalTests() {
  console.log("\n=== 質問AI：自然な日本語の質問集 ===");
  await loadSeedCalendarForQaTests();
  const tuning = scoreQaCases(QA_NATURAL_TUNING);
  const holdout = scoreQaCases(QA_NATURAL_HOLDOUT);
  const holdout2 = scoreQaCases(QA_NATURAL_HOLDOUT2);
  const holdout3 = scoreQaCases(QA_NATURAL_HOLDOUT3);
  console.log(`調整用 ${rate(tuning)}`);
  console.log(`未知の質問集・第1集 ${rate(holdout)}（直す前の一度だけの測定：46/50）`);
  console.log(`未知の質問集・第2集 ${rate(holdout2)}（直す前の一度だけの測定：33/35）`);
  console.log(`未知の質問集・第3集 ${rate(holdout3)}（コミット 1d347a3 を直さずに一度だけ測定：40/40）`);
  tuning.results.filter((result) => result.verdict !== "correct").forEach((result) => console.log(`  調整用で外れ：${result.q} → ${result.verdict}（${result.status}）${result.text.slice(0, 60)}`));
  assertEqual(tuning.wrong, 0, `自然な質問（調整用 ${tuning.total}問）：誤回答 0`);
  assertEqual(holdout.wrong, 0, `自然な質問（未知 ${holdout.total}問）：誤回答 0`);
  assertEqual(tuning.correct / tuning.total >= 0.95, true, `自然な質問（調整用）：正答 95%以上（${rate(tuning)}）`);
  assertEqual(holdout2.wrong, 0, `自然な質問（未知・第2集 ${holdout2.total}問）：誤回答 0`);
  assertEqual(holdout3.wrong, 0, `自然な質問（未知・第3集 ${holdout3.total}問）：誤回答 0`);
  assertEqual(holdout.correct / holdout.total >= 0.85, true, `自然な質問（未知・第1集）：正答 85%以上（${rate(holdout)}）`);
  assertEqual(holdout2.correct / holdout2.total >= 0.85, true, `自然な質問（未知・第2集）：正答 85%以上（${rate(holdout2)}）`);
  assertEqual(QA_NATURAL_TUNING.length + QA_NATURAL_HOLDOUT.length + QA_NATURAL_HOLDOUT2.length >= 100, true, "質問集は100問以上");
  setCalendarSnapshotForTest(null);
}
