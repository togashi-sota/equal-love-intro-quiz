// 歌詞クイズ「答え合わせで、その問題のヒントを全部見る」（2026-12-03新設・本人指示）のテスト。
//
// 【著作権】このテストの歌詞はすべて自作の仮の文（「かりのうたA」など）だけを使う。実在の歌詞は書かない。
//
// 確かめること：
//   ①並べる内容：出題したヒントそのもの・歌詞の登場順・番号は出した順・4つ未満はある分だけ
//   ②使ったヒントと答え合わせで初めて見せたヒントの区別（ヒント1〜4それぞれで正解・不正解・スキップ）
//   ③オフラインの1回分（10問）：回答の記録（runState）と問題の組み合わせが入れ替わらない・
//     採点（createLyricsQuizResult）・回答の記録を一切変えない
//   ④オンライン：ルール（正解数・ポイント・早押し）ごとに、決着が確定するまでヒントを出さない・
//     確定したら全員に同じヒント・最終結果から見返せる・途中で終わった問題は出さない
//   ⑤画面の組み立て：歌詞はtextContent（HTMLとして解釈しない）・はじめは閉じている
//   ⑥画面のファイルの配線（ソースの構造チェック。画面のファイルはFirebase接続などを伴い
//     tests.htmlへ安全にimportできないため、tests/lyricsQuizStealRaceAndHintSyncRegression.test.jsと同じ方式）
import { assertEqual } from "./test-utils.js";
import {
  buildHintReviewItems,
  countHintsRevealedAtReview,
  snapshotHintsForReview,
  pairAnswersWithQuestionHints,
  isLyricsBattleQuestionResolved,
  buildOnlineHintReviewEntries,
  recordPartyHintReview,
  renderHintReviewList,
  createHintReviewToggle,
  HINT_REVIEW_UNUSED_LABEL,
  HINT_REVIEW_HEADING,
} from "../js/lyricsQuizHintReview.js";
import {
  createLyricsQuizRunState,
  getCurrentQuestion,
  advanceHint,
  recordAnswerAndAdvance,
  isRunFinished,
} from "../js/lyricsQuizRunState.js";
import { createLyricsQuizResult, LYRICS_QUIZ_ANSWER_OUTCOME } from "../js/lyricsQuizEngine.js";
import { computeRevealedHintLines } from "../js/lyricsSegmentEngine.js";
import {
  createMatchProgress,
  recordAnswer,
  recordStealClaim,
  tick,
  advanceToNextQuestion,
  markPlayerDnf,
} from "../js/lyricsQuizMatchProgress.js";
import { SKIP_SELECTION } from "../js/battleModes/lyricsQuizBattleMode.js";
import { createDefaultBattleRuleSettings, getBattleRuleVersion } from "../js/battleRules/index.js";
import { renderQuestionBreakdownAccordion } from "../js/battleQuestionBreakdownUi.js";
import { PARTY_PHASE, normalizePartySettings, buildPartyPlayers, createPartyMatch } from "../js/partyBattleState.js";

// 仮のヒントを作る。startLinesは「歌詞の何行目か」（出した順＝配列の順とは別にばらばらにする）。
function makeFakeHints(prefix, startLines) {
  return startLines.map((startLine, index) => ({
    hintLevel: index + 1,
    segmentId: `${prefix}-seg-${index + 1}`,
    startLine,
    endLine: startLine,
    segment: { id: `${prefix}-seg-${index + 1}`, text: `かりのうた${prefix}${index + 1}` },
  }));
}

function makeFakeQuestion(songId, startLines = [12, 3, 25, 7]) {
  return {
    song: { id: songId, title: `仮の曲${songId}` },
    hints: makeFakeHints(songId, startLines),
    answerPool: [],
  };
}

function withBattleRule(ruleId) {
  return {
    battleRuleId: ruleId,
    battleRuleVersion: getBattleRuleVersion(ruleId),
    ...createDefaultBattleRuleSettings(ruleId),
  };
}

// lyricsQuizMatchProgressの状態を、Firebaseのmatchと同じ形（画面が読む形）へ写す。
function toFirebaseLikeMatch(state, answersByQuestion) {
  return {
    currentQuestionIndex: Math.min(state.currentQuestionIndex, state.questions.length - 1),
    questionStatus: state.status === "finished" ? "resolved" : state.currentQuestion.status,
    answers: answersByQuestion,
  };
}

async function fetchSource(path) {
  const response = await fetch(path, { cache: "no-store" });
  return response.text();
}

// コメント（// から行末まで）を取り除く。説明文に関数名が出てくるのを数えないため。
function stripLineComments(source) {
  return source.replace(/^\s*\/\/.*$/gm, "").replace(/\s\/\/ .*$/gm, "");
}

function functionBody(source, signature) {
  const start = source.indexOf(signature);
  if (start === -1) return "";
  const next = source.indexOf("\nfunction ", start + signature.length);
  const nextExport = source.indexOf("\nexport ", start + signature.length);
  const nextAsync = source.indexOf("\nasync function ", start + signature.length);
  const ends = [next, nextExport, nextAsync].filter((value) => value !== -1);
  return source.slice(start, ends.length ? Math.min(...ends) : undefined);
}

export async function runLyricsQuizHintReviewTests() {
  // ===== ①並べる内容 =====
  {
    const hints = makeFakeHints("A", [12, 3, 25, 7]);
    const items = buildHintReviewItems(hints, 2);
    assertEqual(items.map((item) => item.hintLevel), [2, 4, 1, 3], "答え合わせの一覧は歌詞の登場順（startLine昇順）に並ぶ");
    assertEqual(items.map((item) => item.lineNumber), [3, 7, 12, 25], "並びの基準は歌詞の行番号");
    assertEqual(
      items.map((item) => item.text),
      ["かりのうたA2", "かりのうたA4", "かりのうたA1", "かりのうたA3"],
      "ヒントの中身は出題したときのsegment.textそのまま（作り直さない）"
    );
    const revealed = computeRevealedHintLines(hints, 4).map((line) => line.level);
    assertEqual(
      items.map((item) => item.hintLevel),
      revealed,
      "並び順・番号は、出題中のヒント欄（computeRevealedHintLines）と同じ決まり"
    );

    const twoHints = makeFakeHints("B", [5, 1]);
    assertEqual(buildHintReviewItems(twoHints, 1).length, 2, "ヒントが4つ未満の問題は、ある分だけ（足さない）");
    assertEqual(buildHintReviewItems([], 1), [], "ヒントが無い問題は空");
    assertEqual(buildHintReviewItems(null, 1), [], "ヒントの配列が無くても壊れない");

    const withBlank = makeFakeHints("C", [1, 2, 3]);
    withBlank[1].segment.text = "  ";
    assertEqual(buildHintReviewItems(withBlank, 1).length, 2, "中身が空のヒントは並べない");

    const multiLine = makeFakeHints("D", [1]);
    multiLine[0].segment.text = "かりの\nうた";
    assertEqual(buildHintReviewItems(multiLine, 1)[0].text, "かりの うた", "改行は空白にして1行で見せる");
  }

  // ===== ②使ったヒントと、答え合わせで初めて見せたヒント =====
  {
    const hints = makeFakeHints("E", [12, 3, 25, 7]);
    for (let used = 1; used <= 4; used++) {
      const items = buildHintReviewItems(hints, used);
      const reviewOnlyLevels = items.filter((item) => item.isRevealedAtReview).map((item) => item.hintLevel).sort();
      const expected = [1, 2, 3, 4].filter((level) => level > used);
      assertEqual(reviewOnlyLevels, expected, `ヒント${used}まで使った問題：答え合わせで初めて見せるのはヒント${used + 1}以降だけ`);
      assertEqual(countHintsRevealedAtReview(hints, used), 4 - used, `ヒント${used}まで使った問題の「答え合わせで公開」の数`);
      assertEqual(items.length, 4, `ヒント${used}まで使った問題でも、答え合わせでは全4ヒントを並べる`);
    }
    assertEqual(
      buildHintReviewItems(hints, null).some((item) => item.isRevealedAtReview),
      false,
      "使ったヒントの数が分からない（null）ときは、使用／未使用を区別しない"
    );
    assertEqual(
      buildHintReviewItems(hints, "2").some((item) => item.isRevealedAtReview),
      false,
      "使ったヒントの数が数値でない値なら区別しない（誤った印を付けない）"
    );
  }

  // ===== 写し（snapshot）は、元のデータが後で変わっても入れ替わらない =====
  {
    const hints = makeFakeHints("F", [4, 2]);
    const snapshot = snapshotHintsForReview(hints);
    hints[0].segment.text = "かきかえたうた";
    hints.push({ hintLevel: 3, startLine: 9, segment: { text: "あとからふえたうた" } });
    assertEqual(snapshot.length, 2, "写しを取ったあとに元の配列が増えても、写しは増えない");
    assertEqual(snapshot[0].segment.text, "かりのうたF1", "写しを取ったあとに元の歌詞が書き換わっても、写しは変わらない");
    assertEqual(Object.isFrozen(snapshot) && Object.isFrozen(snapshot[0]), true, "写しは凍結されている（後から書き換えられない）");
  }

  // ===== ③オフラインの1回分：記録と問題の組み合わせ・採点を変えない =====
  {
    // 10問：ヒント1〜4で正解・ヒント1/2で不正解・ヒント1でわからない・ヒント4でスキップ・ヒントが2つの問題・最終問題
    const plan = [
      { songId: "s1", hints: 1, outcome: "correct" },
      { songId: "s2", hints: 2, outcome: "correct" },
      { songId: "s3", hints: 3, outcome: "correct" },
      { songId: "s4", hints: 4, outcome: "correct" },
      { songId: "s5", hints: 1, outcome: "wrong" },
      { songId: "s6", hints: 2, outcome: "wrong" },
      { songId: "s7", hints: 1, outcome: "skip" },
      { songId: "s8", hints: 4, outcome: "skip" },
      { songId: "s9", hints: 2, outcome: "correct", startLines: [9, 2] },
      { songId: "s10", hints: 2, outcome: "wrong" },
    ];
    const questions = plan.map((step) => makeFakeQuestion(step.songId, step.startLines ?? [12, 3, 25, 7]));
    const questionsJsonBefore = JSON.stringify(questions);
    let state = createLyricsQuizRunState(questions);
    plan.forEach((step, index) => {
      for (let i = 1; i < step.hints; i++) state = advanceHint(state);
      const outcome =
        step.outcome === "correct"
          ? LYRICS_QUIZ_ANSWER_OUTCOME.CORRECT
          : step.outcome === "wrong"
            ? LYRICS_QUIZ_ANSWER_OUTCOME.WRONG_ANSWER
            : LYRICS_QUIZ_ANSWER_OUTCOME.SKIPPED;
      // 画面と同じく、状態を進める「前」に今の問題を取り出しておく（答え合わせカードに渡す問題）
      const answeredQuestion = getCurrentQuestion(state);
      const usedBefore = state.currentHintCount;
      state = recordAnswerAndAdvance(state, outcome, 1000 + index);
      assertEqual(answeredQuestion.song.id, step.songId, `第${index + 1}問：答え合わせカードに渡す問題は、今答えた問題（次の問題ではない）`);
      const items = buildHintReviewItems(answeredQuestion.hints, usedBefore);
      assertEqual(
        items.filter((item) => item.isRevealedAtReview).length,
        Math.max(0, answeredQuestion.hints.length - step.hints),
        `第${index + 1}問（ヒント${step.hints}・${step.outcome}）：答え合わせで公開するのは使わなかったヒントだけ`
      );
    });
    assertEqual(isRunFinished(state), true, "10問すべて回答し終わった（前提）");

    const answersJsonBefore = JSON.stringify(state.answers);
    const resultBefore = JSON.stringify(createLyricsQuizResult(state.answers));
    const entries = pairAnswersWithQuestionHints(state.questions, state.answers);
    // 結果画面の［この問題のヒントを見る］を全部組み立てて開く（表示の操作をすべて行う）
    entries.forEach((entry) => {
      const toggle = createHintReviewToggle(entry.hints, { usedHintCount: entry.usedHintCount });
      toggle?.querySelector("button")?.click();
    });
    assertEqual(JSON.stringify(state.answers), answersJsonBefore, "答え合わせ・見返しの表示を作っても、回答の記録（正誤・使用ヒント数・回答時間）は変わらない");
    assertEqual(JSON.stringify(createLyricsQuizResult(state.answers)), resultBefore, "答え合わせ・見返しの表示を作っても、採点結果（正解数・合計ヒント・平均・ヒント1で正解・時間）は変わらない");
    assertEqual(JSON.stringify(questions), questionsJsonBefore, "問題データ（歌詞のヒント）も書き換えない");

    assertEqual(entries.length, 10, "結果画面の見返しは10問ぶん");
    assertEqual(entries.map((entry) => entry.songId), plan.map((step) => step.songId), "問題番号と曲のidが正しく対応している");
    assertEqual(entries.map((entry) => entry.usedHintCount), plan.map((step) => step.hints), "見返しの「使ったヒントの数」は採点に使った値（hintsUsedCount）そのまま");
    entries.forEach((entry, index) => {
      assertEqual(
        entry.hints.map((hint) => hint.segment.text),
        questions[index].hints.map((hint) => hint.segment.text),
        `第${index + 1}問の見返しのヒントは、その問題に出題したヒントと同じ（前後の問題と入れ替わらない）`
      );
    });
    assertEqual(entries[8].hints.length, 2, "ヒントが2つしか無い問題は、見返しでも2つだけ");
    assertEqual(entries[9].questionNumber, 10, "最終問題（第10問）も見返せる");

    // 万一、回答と問題の曲が食い違ったら、その問題のヒントは出さない（別の問題のヒントを見せない保険）
    const broken = pairAnswersWithQuestionHints(questions, [{ ...state.answers[0], songId: "s2" }]);
    assertEqual(broken[0].hints.length, 0, "回答と問題の曲idが食い違うときは、ヒントを出さない（取り違え防止）");
    assertEqual(pairAnswersWithQuestionHints(questions, null), [], "回答の記録が無いときは空");
  }

  // ===== ④オンライン：決着が確定するまで出さない・確定したら全員に同じ内容 =====
  {
    assertEqual(isLyricsBattleQuestionResolved({ currentQuestionIndex: 2, questionStatus: "active" }, 2), false, "出題中（active）の今の問題は未確定");
    assertEqual(isLyricsBattleQuestionResolved({ currentQuestionIndex: 2, questionStatus: "resolved" }, 2), true, "ホストが確定させた今の問題は確定");
    assertEqual(isLyricsBattleQuestionResolved({ currentQuestionIndex: 2, questionStatus: "active" }, 1), true, "前の問題は確定済み");
    assertEqual(isLyricsBattleQuestionResolved({ currentQuestionIndex: 2, questionStatus: "resolved" }, 3), false, "まだ出していない次の問題は未確定");
    assertEqual(isLyricsBattleQuestionResolved(null, 0), false, "試合のデータが無いときは未確定扱い");

    const ruleCases = [
      { ruleId: "classic", label: "正解数バトル" },
      { ruleId: "combo", label: "ポイントバトル" },
      { ruleId: "steal", label: "早押し・奪い取り" },
    ];
    ruleCases.forEach(({ ruleId, label }) => {
      const settings = withBattleRule(ruleId);
      const questions = [makeFakeQuestion("q1"), makeFakeQuestion("q2"), makeFakeQuestion("q3")];
      const players = ["host", "guestA", "guestB"];
      let state = createMatchProgress({ questions, allPlayerUids: players, hostUid: "host", nowMs: 0 });
      const answersByQuestion = {};
      const syncAnswers = () => {
        answersByQuestion[state.currentQuestionIndex] = { ...state.currentQuestion.answersByUid };
      };

      // 第1問：guestAがヒント1で不正解、ほかはまだ回答中（一部だけ先に回答）
      state = recordAnswer(state, "guestA", { selectedSongId: "wrong-song", hintLevel: 1, submittedAt: 500 });
      syncAnswers();
      state = tick(state, settings, 1000);
      let match = toFirebaseLikeMatch(state, answersByQuestion);
      players.forEach((uid) => {
        const entries = buildOnlineHintReviewEntries({ questions, match, myUid: uid });
        assertEqual(entries[0].hints.length, 0, `${label}：一部だけ回答した時点では、${uid}にも第1問の残りのヒントを出さない（決着前に漏れない）`);
      });

      // 早押しは正解者が出た時点、それ以外は全員の回答がそろった時点で決着
      if (ruleId === "steal") {
        state = recordAnswer(state, "guestB", { selectedSongId: "q1", hintLevel: 2, submittedAt: 1500 });
        state = recordStealClaim(state, "guestB", 1500);
      } else {
        state = recordAnswer(state, "guestB", { selectedSongId: "q1", hintLevel: 2, submittedAt: 1500 });
        syncAnswers();
        state = tick(state, settings, 1600);
        assertEqual(state.currentQuestion.status, "active", `${label}：まだホストが回答していないので未決着（前提）`);
        match = toFirebaseLikeMatch(state, answersByQuestion);
        assertEqual(
          buildOnlineHintReviewEntries({ questions, match, myUid: "guestB" })[0].hints.length,
          0,
          `${label}：正解した人にも、全員の決着前は残りのヒントを出さない`
        );
        state = recordAnswer(state, "host", { selectedSongId: "q1", hintLevel: 3, submittedAt: 1700 });
      }
      syncAnswers();
      state = tick(state, settings, 1800);
      assertEqual(state.currentQuestion.status, "resolved", `${label}：ルールどおりに決着した（前提）`);
      match = toFirebaseLikeMatch(state, answersByQuestion);
      const hostEntries = buildOnlineHintReviewEntries({ questions, match, myUid: "host" });
      const guestAEntries = buildOnlineHintReviewEntries({ questions, match, myUid: "guestA" });
      const rejoinEntries = buildOnlineHintReviewEntries({ questions, match, myUid: "rejoined-without-answer" });
      assertEqual(hostEntries[0].hints.length, 4, `${label}：決着したら第1問のヒントを全部見せる`);
      assertEqual(
        JSON.stringify(hostEntries[0].hints),
        JSON.stringify(guestAEntries[0].hints),
        `${label}：ホストと参加者で、同じ問題・同じヒントを見せる`
      );
      assertEqual(
        JSON.stringify(rejoinEntries[0].hints),
        JSON.stringify(hostEntries[0].hints),
        `${label}：途中復帰で回答の記録が無い人にも、同じヒントを見せる`
      );
      assertEqual(guestAEntries[0].usedHintCount, 1, `${label}：参加者Aの「使ったヒント」は自分の回答のヒント段階（1）`);
      assertEqual(rejoinEntries[0].usedHintCount, null, `${label}：回答していない人は使用／未使用を区別しない`);
      assertEqual(hostEntries[1].hints.length, 0, `${label}：まだ出していない第2問のヒントは出さない`);
      const seenEntries = buildOnlineHintReviewEntries({
        questions,
        match,
        myUid: "guestA",
        seenHintLevelByQuestion: { 0: 3 },
      });
      assertEqual(seenEntries[0].usedHintCount, 3, `${label}：決着の前に画面に出ていた段階（3）が回答の記録（1）より大きければ、そちらを境目にする`);
      assertEqual(
        buildOnlineHintReviewEntries({ questions, match, myUid: "rejoined-without-answer", seenHintLevelByQuestion: { 0: 2 } })[0].usedHintCount,
        2,
        `${label}：回答の記録が無くても、この端末が覚えている段階があれば使う`
      );

      // 第2問：参加者Bが途中退出し、残りの2人は誰も答えず時間切れ（3分無操作の放置救済で
      // ホストが「わからない」扱いにする＝スキップの回答が入る）
      state = advanceToNextQuestion(state, 2000);
      assertEqual(state.currentQuestionIndex, 1, `${label}：次の問題へ正しく進んだ（前提）`);
      match = toFirebaseLikeMatch(state, answersByQuestion);
      assertEqual(
        buildOnlineHintReviewEntries({ questions, match, myUid: "host" })[1].hints.length,
        0,
        `${label}：次の問題の出題中は、その問題のヒントを出さない`
      );
      assertEqual(
        buildOnlineHintReviewEntries({ questions, match, myUid: "host" })[0].hints.length,
        4,
        `${label}：前の問題のヒントは見返せるまま（入れ替わらない）`
      );
      state = markPlayerDnf(state, "guestB");
      state = tick(state, settings, 2500);
      assertEqual(state.currentQuestion.status, "active", `${label}：途中退出だけでは決着しない（前提）`);
      match = toFirebaseLikeMatch(state, answersByQuestion);
      assertEqual(
        buildOnlineHintReviewEntries({ questions, match, myUid: "guestA" })[1].hints.length,
        0,
        `${label}：途中退出が出ても、決着前はヒントを出さない`
      );
      const timeoutAt = 2000 + 3 * 60 * 1000;
      state = recordAnswer(state, "host", { selectedSongId: SKIP_SELECTION, hintLevel: 1, submittedAt: timeoutAt });
      state = recordAnswer(state, "guestA", { selectedSongId: SKIP_SELECTION, hintLevel: 1, submittedAt: timeoutAt });
      syncAnswers();
      state = tick(state, settings, timeoutAt + 60 * 1000);
      assertEqual(state.currentQuestion.status, "resolved", `${label}：時間切れで決着した（前提）`);
      match = toFirebaseLikeMatch(state, answersByQuestion);
      const afterTimeout = buildOnlineHintReviewEntries({ questions, match, myUid: "guestB" });
      assertEqual(afterTimeout[1].hints.length, 4, `${label}：時間切れで決着したら、全員にヒントを全部見せる`);
      assertEqual(afterTimeout[2].hints.length, 0, `${label}：試合が第2問で終わった場合、出題しなかった第3問のヒントは最終結果でも出さない`);
      assertEqual(
        afterTimeout[0].hints.map((hint) => hint.segment.text),
        questions[0].hints.map((hint) => hint.segment.text),
        `${label}：最終結果の第1問のヒントは、出題した第1問のヒントと同じ`
      );
    });
  }

  // ===== ④-2 パーティーモード（同じ端末のローカル対戦・歌詞タイプ） =====
  {
    const question = makeFakeQuestion("p1", [12, 3, 25, 7]);
    const baseRuntime = { question, questionNumber: 1, isSuddenDeath: false, solutionRevealed: false };
    let log = recordPartyHintReview([], { runtime: baseRuntime, lyricsElapsedMs: 5000 });
    assertEqual(log.length, 0, "パーティー：正解を公開する前（出題中）は記録しない");
    // ヒント1（7文字）を1文字/秒で出し切り＋2秒待ちのあと、ヒント2の途中まで出ていた時点で決着
    const revealed = { ...baseRuntime, solutionRevealed: true };
    log = recordPartyHintReview(log, { runtime: revealed, lyricsElapsedMs: 7000 + 2000 + 3000 });
    assertEqual(log.length, 1, "パーティー：正解を公開した問題を記録する");
    assertEqual(log[0].usedHintCount, 2, "パーティー：出題中に出ていたヒントの数（ヒント2の途中まで＝2）");
    assertEqual(log[0].label, "第1問", "パーティー：問題番号のラベル");
    const again = recordPartyHintReview(log, { runtime: revealed, lyricsElapsedMs: 999999 });
    assertEqual(again, log, "パーティー：同じ問題の更新が何度届いても二重に記録しない");
    const sudden = recordPartyHintReview(log, {
      runtime: { question: makeFakeQuestion("p2"), questionNumber: 1, isSuddenDeath: true, solutionRevealed: true },
      lyricsElapsedMs: 0,
    });
    assertEqual(sudden.map((entry) => entry.label), ["第1問", "サドンデス"], "パーティー：サドンデスの問題も別に記録する");
    assertEqual(log.length, 1, "パーティー：記録の関数は元の配列を書き換えない");
    assertEqual(
      log[0].hints.map((hint) => hint.segment.text),
      question.hints.map((hint) => hint.segment.text),
      "パーティー：記録したヒントは出題したヒントと同じ"
    );
  }

  // ===== ④-3 パーティーモード：本物の進行エンジンを回して、記録のタイミングを確かめる =====
  // （歌詞タイプ＝音源不要。tests/partyBattleResultPresentation.test.jsのengine flowと同じ作り）
  {
    const { createPartyBattleEngine } = await import("../js/partyBattleEngine.js");
    const settings = normalizePartySettings({ playerCount: 2, playerNames: ["あ", "い"], quizType: "lyrics", answerMethod: "fourChoice", questionCountValue: "5", otetsuki: false });
    const built = buildPartyPlayers(settings);
    const songs = [{ id: "s1", title: "曲A" }, { id: "s2", title: "曲B" }, { id: "s3", title: "曲C" }, { id: "s4", title: "曲D" }];
    const questions = songs.slice(0, 2).map((song) => ({
      song,
      choices: songs,
      hints: makeFakeHints(song.id, [12, 3, 25, 7]),
      revealStartTimeSec: 0,
      revealStartTimeSecByHintLevel: { 1: 0, 2: 0, 3: 0, 4: 0 },
    }));
    const match = createPartyMatch({ settings, players: built.players, layout: built.layout, seats: built.seats, questions, plannedCount: 2, seed: 1 });
    const [p1, p2] = match.players.map((player) => player.id);
    let latest = null;
    let log = [];
    const engine = createPartyBattleEngine({
      onUpdate: (snapshot) => {
        latest = snapshot;
        log = recordPartyHintReview(log, { runtime: snapshot.runtime, lyricsElapsedMs: snapshot.ui?.lyricsElapsedMs });
      },
    });
    engine.load(match, { poolSongs: songs, distractorSongs: songs, songsWithLyrics: [] });
    engine.start();
    const waitFor = (predicate, ms = 10000) =>
      new Promise((resolve, reject) => {
        const startedAt = Date.now();
        const tick = () => {
          if (predicate()) return resolve();
          if (Date.now() - startedAt > ms) return reject(new Error("timeout"));
          setTimeout(tick, 50);
        };
        tick();
      });
    try {
      await waitFor(() => latest?.runtime?.phase === PARTY_PHASE.ACTIVE);
      assertEqual(log.length, 0, "パーティー（エンジン）：出題中は記録しない（先に見せない）");
      engine.pressChoice(p1, "s2", performance.now()); // 第1問の正解はs1 → 不正解（お手つき無し）
      assertEqual(latest.runtime.phase, PARTY_PHASE.WRONG_RESULT, "パーティー（エンジン）：不正解（前提）");
      assertEqual(log.length, 0, "パーティー（エンジン）：不正解でまだ問題が続くときは記録しない（決着前）");
      await waitFor(() => latest?.runtime?.phase === PARTY_PHASE.ACTIVE);
      engine.pressChoice(p2, "s1", performance.now()); // 正解
      assertEqual(latest.runtime.phase, PARTY_PHASE.CORRECT_RESULT, "パーティー（エンジン）：正解（前提）");
      assertEqual(log.map((entry) => entry.label), ["第1問"], "パーティー（エンジン）：正解で決着した第1問を記録");
      assertEqual(log[0].usedHintCount >= 1 && log[0].usedHintCount <= 4, true, "パーティー（エンジン）：出題中に出ていた段階数を記録");
      engine.next();
      await waitFor(() => latest?.runtime?.phase === PARTY_PHASE.ACTIVE && latest.runtime.questionNumber === 2);
      assertEqual(log.length, 1, "パーティー（エンジン）：第2問の出題中は第2問を記録しない");
      engine.passAll();
      assertEqual(latest.runtime.phase, PARTY_PHASE.PASS_RESULT, "パーティー（エンジン）：全員PASS（前提）");
      assertEqual(log.map((entry) => entry.label), ["第1問", "第2問"], "パーティー（エンジン）：全員PASSで決着した第2問も記録（順番どおり）");
      assertEqual(
        log.map((entry) => entry.hints.map((hint) => hint.segment.text).join("|")),
        questions.map((question) => question.hints.map((hint) => hint.segment.text).join("|")),
        "パーティー（エンジン）：各問題のヒントは出題したものと同じ（入れ替わらない）"
      );
    } finally {
      engine.dispose();
      ["equalLoveIntroQuiz.partyBattle.recentNames", "equalLoveIntroQuiz.partyBattle.lastSettings"].forEach((key) => localStorage.removeItem(key));
    }
  }

  // ===== ⑤画面の組み立て =====
  {
    const container = document.createElement("div");
    const hints = makeFakeHints("G", [12, 3, 25, 7]);
    hints[2].segment.text = '<img src=x onerror="window.__hintReviewXss=1">かりの<b>うた</b>';
    const count = renderHintReviewList(container, hints, { usedHintCount: 2 });
    assertEqual(count, 4, "一覧に4つのヒントを並べた");
    assertEqual(container.hidden, false, "ヒントがあるときは一覧を表示する");
    assertEqual(container.querySelector(".lyrics-hint-review-heading")?.textContent, HINT_REVIEW_HEADING, "見出しは「この問題のヒント一覧」");
    assertEqual(container.querySelectorAll("img, b").length, 0, "歌詞はHTMLとして解釈しない（タグが要素にならない）");
    assertEqual(
      [...container.querySelectorAll(".lyrics-hint-review-text")].some((node) => node.textContent.includes("<img")),
      true,
      "歌詞の中の記号は、そのまま文字として表示する"
    );
    assertEqual(window.__hintReviewXss, undefined, "歌詞の中のスクリプトは実行されない");
    assertEqual(
      [...container.querySelectorAll(".lyrics-hint-review-badge")].map((node) => node.textContent),
      ["ヒント2", "ヒント4", "ヒント1", "ヒント3"],
      "バッジの番号は出した順のまま、並びは歌詞の登場順"
    );
    assertEqual(container.querySelectorAll(".lyrics-hint-review-item.is-review-only").length, 2, "ヒント2まで使った問題：未使用の2つに印");
    assertEqual(
      [...container.querySelectorAll(".lyrics-hint-review-tag.is-review-only")].every((node) => node.textContent === HINT_REVIEW_UNUSED_LABEL),
      true,
      "未使用のヒントの印は「答え合わせで公開」"
    );

    renderHintReviewList(container, hints, { usedHintCount: 4 });
    assertEqual(container.querySelectorAll(".lyrics-hint-review-tag").length, 0, "全ヒントを使い切ったときは、使用／未使用の印を出さない");
    assertEqual(container.querySelectorAll(".lyrics-hint-review-item").length, 4, "作り直すと前の中身は残らない（二重に並ばない）");

    renderHintReviewList(container, [], { usedHintCount: 1 });
    assertEqual(container.hidden, true, "ヒントが無いときは一覧ごと隠す");

    const toggle = createHintReviewToggle(makeFakeHints("H", [3, 1, 2]), { usedHintCount: 1 });
    const button = toggle.querySelector("button");
    const panel = toggle.querySelector(".lyrics-hint-review");
    assertEqual(panel.hidden, true, "結果画面の［この問題のヒントを見る］ははじめ閉じている");
    assertEqual(panel.querySelectorAll(".lyrics-hint-review-item").length, 0, "閉じている間は中身を組み立てない");
    assertEqual(button.getAttribute("aria-expanded"), "false", "閉じているときaria-expanded=false");
    button.click();
    assertEqual(panel.hidden, false, "押すとヒントが開く");
    assertEqual(panel.querySelectorAll(".lyrics-hint-review-item").length, 3, "開くとその問題のヒントが全部並ぶ（3つの問題は3つ）");
    assertEqual(button.getAttribute("aria-expanded"), "true", "開いているときaria-expanded=true");
    button.click();
    assertEqual(panel.hidden, true, "もう一度押すと閉じる");
    button.click();
    assertEqual(panel.querySelectorAll(".lyrics-hint-review-item").length, 3, "開き直しても二重に並ばない");
    assertEqual(createHintReviewToggle([], { usedHintCount: 1 }), null, "ヒントが無い問題にはボタンを付けない");

    // 対戦の問題別結果：差し込み口を使ったときだけボタンが付き、使わないとき（履歴画面など）は今までどおり
    const breakdown = [
      { questionNumber: 1, correctSongTitle: "仮の曲1", rows: [{ name: "A", isYou: true, selectedTitle: "仮の曲1", isCorrect: true, hintLevel: 2 }] },
      { questionNumber: 2, correctSongTitle: "仮の曲2", rows: [] },
    ];
    const plainContainer = document.createElement("div");
    renderQuestionBreakdownAccordion(plainContainer, breakdown);
    assertEqual(plainContainer.querySelectorAll(".lyrics-hint-review-toggle").length, 0, "差し込み口を使わない画面（履歴など）には何も足さない");
    assertEqual(plainContainer.querySelectorAll("details").length, 2, "問題別結果そのものは今までどおり2問ぶん");
    const extraContainer = document.createElement("div");
    const reviewHints = [makeFakeHints("I", [2, 1]), []];
    renderQuestionBreakdownAccordion(extraContainer, breakdown, {
      renderItemExtra: (item, index, body) => {
        const t = createHintReviewToggle(reviewHints[index], { usedHintCount: 1 });
        if (t) body.appendChild(t);
      },
    });
    assertEqual(extraContainer.querySelectorAll(".lyrics-hint-review-toggle").length, 1, "ヒントがある問題だけに［この問題のヒントを見る］が付く");
    assertEqual(
      extraContainer.querySelectorAll("details")[0].querySelector(".lyrics-hint-review-toggle") !== null,
      true,
      "ボタンは対応する問題（第1問）の中に付く"
    );
  }

  // ===== ⑥画面のファイルの配線（ソースの構造チェック） =====
  {
    const offline = await fetchSource("js/lyricsQuizScreen.js");
    const presentBody = functionBody(offline, "function presentAnswerOutcome(");
    assertEqual(presentBody.length > 0, true, "presentAnswerOutcome()がある（前提）");
    assertEqual(presentBody.includes("setTimeout"), false, "オフライン：回答後に時間で自動的に次の問題へ進む経路が無い（ヒントを読む前に進まない）");
    assertEqual(presentBody.includes("getLyricsQuizRevealAudioEnabled()"), true, "オフライン：答え合わせ音源のON/OFF設定は今までどおり見ている");
    assertEqual(
      presentBody.includes("showAnswerRevealWithAudio(") && presentBody.includes("showAnswerReveal("),
      true,
      "オフライン：音源ONは音源付き、OFFは音源なしの、同じ答え合わせカードを通る"
    );
    assertEqual(
      stripLineComments(offline).includes("scheduleAnswerFeedbackAdvance"),
      false,
      "オフライン：4択の自動進行（0.9秒）は使われていない"
    );

    const showBody = functionBody(offline, "function showAnswerReveal(");
    assertEqual(
      showBody.includes("renderHintReviewList(questionElements.answerRevealHints, question.hints, { usedHintCount: hintLevelUsed })"),
      true,
      "オフライン：答え合わせカードに、今答えた問題のヒント（question.hints）と回答の前に使ったヒントの数を渡す"
    );
    const hideBody = functionBody(offline, "function hideAnswerReveal(");
    assertEqual(hideBody.includes("answerRevealHints.replaceChildren()"), true, "オフライン：次の問題へ進むときに前の問題のヒント一覧を空にする");

    ["function handleAnswerSelected(", "function handleSkipButtonClick("].forEach((signature) => {
      const body = functionBody(offline, signature);
      const capture = body.indexOf("const hintLevelUsedForReveal = runState.currentHintCount;");
      const advance = body.indexOf("runState = recordAnswerAndAdvance(");
      assertEqual(
        capture !== -1 && advance !== -1 && capture < advance,
        true,
        `オフライン：${signature.replace("function ", "").replace("(", "")}は状態を進める前に使ったヒントの数を確定させる（次の問題の値と入れ替わらない）`
      );
    });
    const breakdownBody = functionBody(offline, "function renderBreakdown(");
    assertEqual(
      breakdownBody.includes("pairAnswersWithQuestionHints(runState.questions, runState.answers)") && breakdownBody.includes("createHintReviewToggle("),
      true,
      "オフライン：結果画面の各問題に［この問題のヒントを見る］を付ける"
    );
    const resultBody = functionBody(offline, "export function renderLyricsQuizResult(");
    assertEqual(resultBody.includes("savePlayHistoryEntry({"), true, "（前提）結果画面の関数を読めた");
    assertEqual(
      /savePlayHistoryEntry\(\{[\s\S]*?\}\);/.exec(resultBody)?.[0].includes("hints") ?? true,
      false,
      "オフライン：プレイ履歴にはヒント（歌詞）を保存しない"
    );

    const online = await fetchSource("js/onlineLyricsQuizBattleScreen.js");
    const hintAreaBody = functionBody(online, "function renderHintArea(");
    const resolvedCallIndex = hintAreaBody.indexOf("renderResolvedHintSummary(");
    const resolvedGuardIndex = hintAreaBody.indexOf("if (isResolved) {");
    assertEqual(
      resolvedGuardIndex !== -1 && resolvedCallIndex > resolvedGuardIndex && resolvedCallIndex - resolvedGuardIndex < 80,
      true,
      "オンライン：全ヒントの一覧（renderResolvedHintSummary）は、問題の決着が確定したとき（isResolved）だけ出す"
    );
    assertEqual(
      (stripLineComments(online).match(/renderResolvedHintSummary\(/g) ?? []).length,
      2,
      "オンライン：全ヒントの一覧を出す呼び出しは、決着後の1か所だけ（定義＋呼び出し1つ）"
    );
    assertEqual(
      online.includes('const isResolved = match.questionStatus === "resolved";'),
      true,
      "オンライン：決着の判定は、ホストが確定させた共有の状態（questionStatus）を使う（自分が回答したかどうかではない）"
    );
    const actionBody = functionBody(online, "function renderHintActionButtons(");
    assertEqual(
      actionBody.includes("const shouldHide = isResolved || myAnsweredThisQuestion;"),
      true,
      "オンライン：回答したあとは、自分だけ次のヒントを開くボタンを出さない（決着前の先読み防止）"
    );
    const resultEntry = functionBody(online, "export function enterLyricsQuizResult(");
    assertEqual(
      resultEntry.includes("buildOnlineHintReviewEntries({") &&
        resultEntry.includes("questions: currentQuestions,") &&
        resultEntry.includes("renderItemExtra"),
      true,
      "オンライン：試合の最終結果の問題別結果から、各問題のヒントを見返せる"
    );
    assertEqual(
      resultEntry.includes("saveLyricsQuizBattleHistoryEntry(room, rankedEntries, questionBreakdown);"),
      true,
      "オンライン：履歴へ保存する問題別結果は今までどおり（ヒントは混ぜない）"
    );
    const summaryBody = functionBody(online, "function renderResolvedHintSummary(");
    assertEqual(summaryBody.includes("innerHTML"), false, "オンライン：答え合わせのヒントはinnerHTMLを使わずに組み立てる");
    assertEqual(summaryBody.includes("全4段階"), false, "オンライン：ヒントが4つ未満の問題で「全4段階」と出さない");

    // Firebaseへ送る処理は、この表示用のファイルを使わない（歌詞を新しく送らない）
    for (const path of ["js/lyricsQuizBattleFirebase.js", "js/lyricsQuizBattleFirebasePayloads.js"]) {
      const source = await fetchSource(path);
      assertEqual(source.includes("lyricsQuizHintReview"), false, `${path}：答え合わせ表示のデータをFirebaseへ送らない`);
    }
    const review = await fetchSource("js/lyricsQuizHintReview.js");
    assertEqual(/localStorage|indexedDB|firebase|innerHTML/i.test(review.replace(/\/\/.*$/gm, "")), false, "答え合わせ表示のファイルは保存・通信・innerHTMLを使わない");

    const party = await fetchSource("js/partyBattleScreen.js");
    const partyRender = functionBody(party, "function renderPartyHintReview(");
    assertEqual(
      partyRender.includes("quizType !== PARTY_QUIZ_TYPE.LYRICS"),
      true,
      "パーティー：結果画面のヒントの見返しは歌詞タイプの試合だけ（イントロなどには出さない）"
    );
    assertEqual(functionBody(party, "function startMatch(").includes("partyHintReviewLog = [];"), true, "パーティー：次の試合の開始で記録を空に戻す");
    const partyPlay = await fetchSource("js/partyBattlePlayScreen.js");
    assertEqual(
      partyPlay.includes("const isReviewingAllHints = canRevealSolution(runtime);"),
      true,
      "パーティー：全ヒントを全文で見せるのは、正解の曲名を公開した（決着した）あとだけ"
    );

    const sw = await fetchSource("sw.js");
    assertEqual(sw.includes('"./js/lyricsQuizHintReview.js"'), true, "sw.jsのAPP_SHELLにjs/lyricsQuizHintReview.jsがある（オフラインでも動く）");
  }
}
