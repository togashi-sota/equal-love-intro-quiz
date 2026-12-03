// 歌詞クイズの「答え合わせで、その問題のヒントを全部見る」表示を組み立てるファイル。
// オフラインの歌詞クイズ（通常・苦手曲の練習・オリジナル問題作成。どれもjs/lyricsQuizScreen.js
// を通る）と、オンライン歌詞クイズ対戦（js/onlineLyricsQuizBattleScreen.js）の両方から使う。
//
// 【2026-12-03新設・本人指示：答え合わせで全ヒントを見たい】
// 以前は、例えばヒント2で正解すると「ヒント2まで使用」と出るだけで、まだ出していなかった
// ヒント3・4がどんな歌詞だったのかは分からなかった。回答が確定したあと（＝もう採点に
// 影響しない時点）だけ、その問題に実際に設定されていたヒントを全部見せる。
//
// 【採点とは完全に別】このファイルは「表示」だけを扱い、正誤・使用ヒント数・得点・
// 回答時間・履歴などには一切触れない。「回答の前に使ったヒントの数」（usedHintCount、
// 採点に使った値をそのまま受け取る）と、「答え合わせで見せたヒントの数」（ここで並べる
// 全ヒント）は別物として扱う。
//
// 【出題と同じ内容】ヒントの中身は、出題のときに作られたquestion.hints（js/lyricsSegmentEngine.js
// のbuildHintSequence()の戻り値）をそのまま使う。答え合わせ用に歌詞を選び直したり
// 作り直したりはしない。4つ未満しか無い問題は、ある分だけを並べる（足さない）。
//
// 【並び順と番号】今の歌詞クイズは「ヒントの番号（＝出した順、hintLevel）」と
// 「画面の並び順（＝歌詞の登場順、startLine）」を分けている（js/lyricsSegmentEngine.jsの
// computeRevealedHintLines()参照）。答え合わせでも同じ決まりにし、並びは歌詞の登場順、
// バッジの番号は出した順のまま変えない。混同しないよう、一覧の上に一言説明を添える。
//
// 【安全】歌詞はtextContentでだけ画面へ入れる（HTMLとして解釈させない）。
// 【保存しない】ここで作るデータは、その回の画面の中でだけ使う。Firebase・localStorage・
// プレイ履歴へは保存しない（リロード後に歌詞本文を残す仕組みは作らない、本人指示）。

import { computeStealHintProgress } from "./lyricsQuizBattleTiming.js";

export const HINT_REVIEW_HEADING = "この問題のヒント一覧";
export const HINT_REVIEW_ORDER_NOTE = "歌詞の順に並べています（番号はヒントを出した順）";
export const HINT_REVIEW_USED_LABEL = "使用";
export const HINT_REVIEW_UNUSED_LABEL = "答え合わせで公開";
export const HINT_REVIEW_OPEN_LABEL = "この問題のヒントを見る";
export const HINT_REVIEW_CLOSE_LABEL = "ヒントを閉じる";

// 1つのヒントの歌詞を、一覧で読みやすい1行の文字列にする（改行は空白へ、前後の空白は除く）。
// オンライン対戦の答え合わせ一覧（renderResolvedHintSummary）が以前からしていた整え方と同じ。
function toReviewText(hint) {
  const text = hint?.segment?.text;
  if (typeof text !== "string") return "";
  return text.replace(/\r?\n/g, " ").trim();
}

// 使ったヒントの数として有効な値か（0以上の整数）。nullなど無効な値のときは
// 「使った・使っていない」を区別しない（例：オンラインで回答しなかった問題）。
function isValidUsedHintCount(usedHintCount) {
  return Number.isInteger(usedHintCount) && usedHintCount >= 0;
}

// question.hintsの「その時点の写し」を作る。結果画面で後から開くときも、出題したときと
// 全く同じ内容（番号・位置・歌詞）を見せるため、必要な値だけをコピーして凍結する
// （元の問題データを後から書き換えても、この写しは変わらない）。
export function snapshotHintsForReview(hints) {
  if (!Array.isArray(hints)) return Object.freeze([]);
  return Object.freeze(
    hints.map((hint, index) =>
      Object.freeze({
        hintLevel: Number.isInteger(hint?.hintLevel) ? hint.hintLevel : index + 1,
        startLine: Number.isFinite(hint?.startLine) ? hint.startLine : index,
        segment: Object.freeze({ text: typeof hint?.segment?.text === "string" ? hint.segment.text : "" }),
      })
    )
  );
}

// 答え合わせで並べる項目を作る純粋関数（DOMは触らない）。
// hints：question.hints（buildHintSequence()の戻り値、またはsnapshotHintsForReview()の写し）
// usedHintCount：回答の前に使ったヒントの数（採点に使った値）。nullなら使用／未使用を区別しない。
// 戻り値：[{ hintLevel, lineNumber, text, isUsed, isRevealedAtReview }]（歌詞の登場順）
export function buildHintReviewItems(hints, usedHintCount = null) {
  if (!Array.isArray(hints)) return [];
  const hasUsage = isValidUsedHintCount(usedHintCount);
  return hints
    .map((hint, index) => ({
      hintLevel: Number.isInteger(hint?.hintLevel) ? hint.hintLevel : index + 1,
      lineNumber: Number.isFinite(hint?.startLine) ? hint.startLine : index,
      text: toReviewText(hint),
    }))
    .filter((item) => item.text !== "")
    .map((item) => {
      const isRevealedAtReview = hasUsage && item.hintLevel > usedHintCount;
      return { ...item, isUsed: !isRevealedAtReview, isRevealedAtReview };
    })
    .sort((a, b) => a.lineNumber - b.lineNumber || a.hintLevel - b.hintLevel);
}

// 答え合わせで初めて見せたヒント（回答の前には出していなかったヒント）の数。
export function countHintsRevealedAtReview(hints, usedHintCount) {
  return buildHintReviewItems(hints, usedHintCount).filter((item) => item.isRevealedAtReview).length;
}

// オフラインの結果画面用：記録した回答（runState.answers）と、出題した問題（runState.questions）を
// 問題番号で組み合わせ、問題ごとの「ヒント一覧」データを作る純粋関数。
// 回答のsongIdと問題の曲idが食い違う場合（本来は起こらないが、万一の保険）は、別の問題の
// ヒントを見せてしまわないよう、その問題のヒントは空にする。
// 戻り値：[{ questionNumber, songId, songTitle, outcome, isCorrect, usedHintCount, hints }]
export function pairAnswersWithQuestionHints(questions, answers) {
  if (!Array.isArray(answers)) return [];
  return answers.map((answer, index) => {
    const question = Array.isArray(questions) ? questions[index] : null;
    const matches = Boolean(question && question.song && answer && answer.songId === question.song.id);
    return {
      questionNumber: index + 1,
      songId: answer?.songId ?? null,
      songTitle: matches ? question.song.title : "",
      outcome: answer?.outcome ?? null,
      isCorrect: answer?.isCorrect === true,
      usedHintCount: isValidUsedHintCount(answer?.hintsUsedCount) ? answer.hintsUsedCount : null,
      hints: matches ? snapshotHintsForReview(question.hints) : snapshotHintsForReview([]),
    };
  });
}

// オンライン歌詞クイズ対戦で、その問題の決着がもう確定しているか。
// 今の問題より前の問題は確定済み。今の問題は、ホストが確定させた（questionStatus=resolved）
// ときだけ確定。js/onlineLyricsQuizBattleScreen.jsのmaybeRecordMyOutcomeForResolvedQuestions()
// と同じ考え方（resolvedUpToIndex）。
export function isLyricsBattleQuestionResolved(match, questionIndex) {
  if (!match || typeof match.currentQuestionIndex !== "number") return false;
  if (!Number.isInteger(questionIndex) || questionIndex < 0) return false;
  if (questionIndex < match.currentQuestionIndex) return true;
  return questionIndex === match.currentQuestionIndex && match.questionStatus === "resolved";
}

// オンラインの試合の最終結果画面用：問題ごとの「ヒント一覧」データを作る純粋関数。
// 決着が確定していない問題（試合が途中で終わって出題されなかった問題など）は、
// まだ誰にも見せていないヒントなので、hintsを空にして見せない。
// usedHintCountは「決着の前に自分の画面に出ていたヒントの段階数」。この端末が覚えている値
// （seenHintLevelByQuestion、画面側が決着のときに記録）と、自分の回答の記録（hintLevel）の
// 大きいほう。どちらも無い問題（途中復帰で回答も記録も無い等）はnull＝区別しない。
// 戻り値：[{ questionIndex, hints, usedHintCount }]
export function buildOnlineHintReviewEntries({ questions, match, myUid, seenHintLevelByQuestion = {} }) {
  if (!Array.isArray(questions)) return [];
  return questions.map((question, questionIndex) => {
    const resolved = isLyricsBattleQuestionResolved(match, questionIndex);
    const myHintLevel = myUid ? match?.answers?.[questionIndex]?.[myUid]?.hintLevel : undefined;
    const seenLevel = seenHintLevelByQuestion?.[questionIndex];
    const candidates = [myHintLevel, seenLevel].filter((value) => isValidUsedHintCount(value));
    return {
      questionIndex,
      hints: resolved ? snapshotHintsForReview(question?.hints) : snapshotHintsForReview([]),
      usedHintCount: candidates.length > 0 ? Math.max(...candidates) : null,
    };
  });
}

// パーティーモード（同じ端末で遊ぶローカル対戦）の歌詞タイプ用：正解の曲名を公開した
// （runtime.solutionRevealed＝その問題の決着が確定した）問題を、遊んだ順に記録していく純粋関数。
// 同じ問題の更新は何度届いても1回だけ記録する（key＝問題番号・サドンデスかどうか・曲id）。
// usedHintCountは、出題中に（時間経過で）出ていたヒントの段階数（答え合わせで全文を見せる前の数）。
// 戻り値：新しい記録の配列（引数のlogは書き換えない）。
export function recordPartyHintReview(log, { runtime, lyricsElapsedMs }) {
  const currentLog = Array.isArray(log) ? log : [];
  const question = runtime?.question;
  if (runtime?.solutionRevealed !== true || !question?.song) return currentLog;
  const key = `${runtime.isSuddenDeath ? "sd" : "q"}:${runtime.questionNumber}:${question.song.id}`;
  if (currentLog.some((entry) => entry.key === key)) return currentLog;
  const hints = snapshotHintsForReview(question.hints);
  const hintTexts = hints.map((hint) => hint.segment.text);
  const elapsedMs = Number.isFinite(lyricsElapsedMs) ? lyricsElapsedMs : 0;
  const { levels } = computeStealHintProgress({ elapsedMs, hintTexts });
  return [
    ...currentLog,
    {
      key,
      label: runtime.isSuddenDeath ? "サドンデス" : `第${runtime.questionNumber}問`,
      songTitle: question.song.title ?? "",
      usedHintCount: levels.length,
      hints,
    },
  ];
}

// ===== ここから下はDOMを組み立てる関数（画面側から呼ぶ） =====

// containerの中身を「この問題のヒント一覧」に作り直す。戻り値は並べたヒントの数
// （0なら一覧自体を隠す）。歌詞はtextContentでだけ入れる。
export function renderHintReviewList(
  container,
  hints,
  { usedHintCount = null, showHeading = true, showOrderNote = true } = {}
) {
  if (!container) return 0;
  container.replaceChildren();
  const items = buildHintReviewItems(hints, usedHintCount);
  container.hidden = items.length === 0;
  if (items.length === 0) return 0;

  // 使っていないヒントが1つも無い（全部使い切った・区別しない）ときは、印を付けない。
  const hasReviewOnly = items.some((item) => item.isRevealedAtReview);

  if (showHeading) {
    const heading = document.createElement("p");
    heading.className = "lyrics-hint-review-heading";
    heading.textContent = HINT_REVIEW_HEADING;
    container.appendChild(heading);
  }
  // 1つしか無いときは並び順の説明は不要。
  if (showOrderNote && items.length > 1) {
    const note = document.createElement("p");
    note.className = "lyrics-hint-review-note";
    note.textContent = HINT_REVIEW_ORDER_NOTE;
    container.appendChild(note);
  }

  const list = document.createElement("ul");
  list.className = "lyrics-hint-review-list";
  items.forEach((item) => {
    const li = document.createElement("li");
    li.className = "lyrics-hint-review-item";
    if (item.isRevealedAtReview) li.classList.add("is-review-only");
    li.dataset.hintLevel = String(item.hintLevel);

    const head = document.createElement("span");
    head.className = "lyrics-hint-review-item-head";
    const badge = document.createElement("span");
    badge.className = "lyrics-hint-review-badge";
    badge.textContent = `ヒント${item.hintLevel}`;
    head.appendChild(badge);
    if (hasReviewOnly) {
      const tag = document.createElement("span");
      tag.className = item.isRevealedAtReview ? "lyrics-hint-review-tag is-review-only" : "lyrics-hint-review-tag";
      tag.textContent = item.isRevealedAtReview ? HINT_REVIEW_UNUSED_LABEL : HINT_REVIEW_USED_LABEL;
      head.appendChild(tag);
    }
    li.appendChild(head);

    const text = document.createElement("span");
    text.className = "lyrics-hint-review-text";
    text.textContent = item.text;
    li.appendChild(text);

    list.appendChild(li);
  });
  container.appendChild(list);
  return items.length;
}

// 結果画面の各問題に付ける［この問題のヒントを見る］ボタンと、押すと開くヒント一覧を作る。
// はじめは閉じている。中身は最初に開いたときに1回だけ組み立てる（10問ぶんを毎回全部
// 作らないため）。ヒントが1つも無い問題ではnullを返す（ボタン自体を出さない）。
// hintsは作った時点で写しを取るため、後で元の問題データが変わっても中身は入れ替わらない。
export function createHintReviewToggle(hints, { usedHintCount = null } = {}) {
  const snapshot = snapshotHintsForReview(hints);
  if (buildHintReviewItems(snapshot, usedHintCount).length === 0) return null;

  const wrapper = document.createElement("div");
  wrapper.className = "lyrics-hint-review-toggle";

  const button = document.createElement("button");
  button.type = "button";
  button.className = "lyrics-hint-review-toggle-button";
  button.textContent = HINT_REVIEW_OPEN_LABEL;
  button.setAttribute("aria-expanded", "false");

  const panel = document.createElement("div");
  panel.className = "lyrics-hint-review is-in-result";
  panel.hidden = true;

  let isBuilt = false;
  button.addEventListener("click", (event) => {
    // 結果画面の<details>の<summary>の中に置かれても、開閉が親へ伝わらないようにする。
    event.stopPropagation();
    const willOpen = panel.hidden;
    if (willOpen && !isBuilt) {
      renderHintReviewList(panel, snapshot, { usedHintCount, showHeading: false });
      isBuilt = true;
    }
    panel.hidden = !willOpen;
    button.setAttribute("aria-expanded", willOpen ? "true" : "false");
    button.textContent = willOpen ? HINT_REVIEW_CLOSE_LABEL : HINT_REVIEW_OPEN_LABEL;
  });

  wrapper.appendChild(button);
  wrapper.appendChild(panel);
  return wrapper;
}
