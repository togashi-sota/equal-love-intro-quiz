// v473 titles の画面の部品の恒久テスト（DOM を使う。tests.html で流す）。
//   ・一瞬チャレンジ以外の結果画面の「挑戦中の称号が取れなかった理由」の1行（js/titleGuide.js の showTitleChallengeResultNote）
//   ・4つの結果画面に理由の1行の場所があり、ふだんは隠れていること（index.html）
import { showTitleChallengeResultNote } from "../js/titleGuide.js";
import { setActiveTitleChallenge, clearActiveTitleChallenge } from "../js/titleChallenge.js";
import { assertEqual } from "./test-utils.js";

function makeNote() {
  const note = document.createElement("p");
  note.className = "title-challenge-result-note";
  note.hidden = true;
  return note;
}

const introRun = (overrides = {}) => ({
  modeId: "intro",
  questionCountValue: "20",
  categoryFilterValue: "all",
  correctCount: 4,
  wrongCount: 0,
  skippedCount: 0,
  completed: true,
  averageResponseMs: null,
  catalogSongCount: 84,
  ...overrides,
});

export function runTitlesV473DomTests() {
  clearActiveTitleChallenge();
  {
    const note = makeNote();
    showTitleChallengeResultNote(note, introRun());
    assertEqual(note.hidden, true, "§6 挑戦していないふだんのプレイでは、理由の1行は出さない");
  }
  {
    setActiveTitleChallenge("intro_ace", "intro");
    const note = makeNote();
    showTitleChallengeResultNote(note, introRun());
    assertEqual(note.hidden, false, "§6 イントロエースに挑戦して4問しか出なかった回は、理由の1行を出す");
    assertEqual(note.textContent.includes("実際に出題された問題数が足りない"), true, "§6 理由：実際に出題された問題数が足りない");
    showTitleChallengeResultNote(note, introRun({ correctCount: 20 }));
    assertEqual(note.hidden, true, "§6 届いた回は隠す（獲得の演出が出る）");
    showTitleChallengeResultNote(note, introRun({ correctCount: 20 }), { audioErrorBlocked: true });
    assertEqual(note.textContent.includes("音源を再生できずにとばした問題があった"), true, "§6 音源エラーで記録に入らない回は、それを理由に出す");
    showTitleChallengeResultNote(note, null);
    assertEqual(note.hidden, true, "§6 判定しない回（練習など）は隠す");
    showTitleChallengeResultNote(null, introRun()); // 場所の無い画面でも落ちない
    clearActiveTitleChallenge();
  }
  // 結果画面の場所（index.html）。テストのページには本物の画面が無いので、アプリの HTML を読んで確かめる
  return fetch("./index.html")
    .then((response) => response.text())
    .then((html) => {
      const doc = new DOMParser().parseFromString(html, "text/html");
      ["result-title-challenge-note", "time-attack-result-challenge-note", "random-playback-result-challenge-note", "lyrics-quiz-result-challenge-note", "instant-challenge-result-challenge-note"].forEach((id) => {
        const element = doc.getElementById(id);
        assertEqual(Boolean(element) && element.hidden && element.classList.contains("title-challenge-result-note"), true, `§6 結果画面に理由の1行の場所がある（#${id}、ふだんは隠れている）`);
      });
    });
}
