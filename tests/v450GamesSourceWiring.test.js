// v450 games係の直し（2026-12-15）が、画面のファイルで本当に呼ばれているかを、ソースの文字で確かめるテスト。
// レビュー（M1〜M3）の指摘で新設。
//
// 【なぜソースの文字を確かめるのか】js/main.js・js/onlineBattleScreen.js・js/onlineLyricsQuizBattleScreen.js は
// Firebase への接続や大量の DOM 取得を伴うため、テストの中で安全に import できない
// （tests/lyricsQuizStealRaceAndHintSyncRegression.test.js と同じ理由）。
// 中身の計算（js/lyricsQuizBattleTiming.js・js/onlineBattleResume.js・js/timeAttackScreen.js）は別のテストで確かめているので、
// ここでは「その計算を、画面が正しい場所で呼んでいるか」だけを守る。
//
// readSource(path) を差し替えられるようにしてあるのは、前の作り（git の古いコミットの中身）でも同じテストを流し、
// 前の作りでは落ちることを確かめるため（ブラウザでは fetch で読む）。
import { assertEqual } from "./test-utils.js";

async function fetchSource(path) {
  const response = await fetch(path);
  return response.text();
}

// 「function 名前(」から、次の行頭の関数・export・let/const 宣言の手前までを切り出す（だいたいの関数本体）。
function sliceFunction(source, name) {
  const pattern = new RegExp(`^(?:export )?(?:async )?function ${name}\\(`, "m");
  const match = pattern.exec(source);
  if (!match) return "";
  const rest = source.slice(match.index + match[0].length);
  const end = rest.search(/\n(?:export |async function |function |let |const |\/\/ =====)/);
  return match[0] + (end === -1 ? rest : rest.slice(0, end));
}

export async function runV450GamesSourceWiringTests(readSource = fetchSource) {
  const lyricsScreen = await readSource("js/onlineLyricsQuizBattleScreen.js");
  const main = await readSource("js/main.js");
  const battleScreen = await readSource("js/onlineBattleScreen.js");
  assertEqual([lyricsScreen.length > 1000, main.length > 1000, battleScreen.length > 1000], [true, true, true], "3つの画面ファイルのソースを読めた（前提）");

  // ===== M1：歌詞対戦のホストは、進行の時刻をサーバーの時計にそろえて使う =====
  {
    assertEqual(
      lyricsScreen.includes("computeHostServerNowMs({ localNowMs: Date.now(), serverTimeOffset })"),
      true,
      "hostServerNowMs() は、端末の時計にサーバーとのずれ（serverTimeOffset）を足して作っている"
    );
    const tickBody = sliceFunction(lyricsScreen, "runHostProgressionTick");
    assertEqual(tickBody.length > 0, true, "runHostProgressionTick() を見つけた（前提）");
    assertEqual(
      [
        tickBody.includes("tick(hostState, latestRoom.settings, hostServerNowMs())"),
        tickBody.includes("advanceToNextQuestion(hostState, hostServerNowMs())"),
        tickBody.includes("submittedAt: hostServerNowMs()"),
      ],
      [true, true, true],
      "ホストの進行（締め切り・次の問題・時間切れの回答）は hostServerNowMs() の時刻で進める"
    );
    assertEqual(
      [tickBody.includes("tick(hostState, latestRoom.settings, Date.now())"), tickBody.includes("advanceToNextQuestion(hostState, Date.now())")],
      [false, false],
      "ホストの進行に、サーバーとずれた端末の時計（Date.now()）をそのまま渡していない"
    );
    const enterBody = sliceFunction(lyricsScreen, "enterLyricsQuizBattlePlay");
    assertEqual(enterBody.length > 0, true, "enterLyricsQuizBattlePlay() を見つけた（前提）");
    const restoreIndex = enterBody.indexOf("restoreMatchProgressFromFirebase(");
    assertEqual(
      [restoreIndex !== -1 && enterBody.slice(restoreIndex, restoreIndex + 400).includes("nowMs: hostServerNowMs()"), enterBody.includes("hostUid: myUid, nowMs: hostServerNowMs() })")],
      [true, true],
      "試合に入るとき（進行の作り直し・新しく作るとき）も hostServerNowMs() の時刻を使う"
    );
  }

  // ===== M1：main.js が、オンライン対戦の続きの記録を読んで・保存している =====
  {
    const beginBody = sliceFunction(main, "beginOnlineBattlePlay");
    assertEqual(beginBody.length > 0, true, "beginOnlineBattlePlay() を見つけた（前提）");
    assertEqual(
      [
        beginBody.includes("decideOnlineBattleResume({"),
        beginBody.includes("snapshot: loadOnlineBattleResumeSnapshot()"),
        beginBody.includes("restoreTimeAttackRunProgress("),
        beginBody.includes("gameState.currentIndex = resume.nextIndex"),
      ],
      [true, true, true, true],
      "試合に入るとき、同じ試合の続きの記録があれば、終えた問題の記録を戻して続きの問題から始める"
    );
    assertEqual(
      beginBody.indexOf("decideOnlineBattleResume(") > beginBody.indexOf("startOnlineBattleQuiz("),
      true,
      "続きの記録は、問題を作り直した（startOnlineBattleQuiz）あとに戻す（戻した記録が消されない順番）"
    );
    const nextBody = sliceFunction(main, "goToNextOnlineBattleQuestionOrFinish");
    assertEqual(nextBody.includes("saveOnlineBattleResumeProgress()"), true, "1問終えて次へ進むたびに、続きの記録を保存する");
  }

  // ===== M2：問題の途中で閉じても、その問題で使った時間とミスが残る =====
  {
    const beginBody = sliceFunction(main, "beginOnlineBattlePlay");
    assertEqual(
      [beginBody.includes("nowMs: Date.now()"), beginBody.includes("currentQuestion: resume.currentQuestion"), beginBody.includes("resume.runEnded")],
      [true, true, true],
      "戻ったときは、途中だった問題の時間（戻った時刻で計算）とミスを引き継ぎ、脱落・全問済みならそのまま結果を送る"
    );
    const renderBody = sliceFunction(main, "renderQuestion");
    assertEqual(
      [renderBody.includes("onlineBattleQuestionStartedAtWallMs = Date.now()"), renderBody.includes("saveOnlineBattleResumeProgress()")],
      [true, true],
      "オンライン対戦の問題が始まったら、始まった時刻を続きの記録に残す"
    );
    const clickBody = sliceFunction(main, "handleTimedChoiceClick");
    assertEqual(clickBody.length > 0, true, "handleTimedChoiceClick() を見つけた（前提）");
    const normalMissIndex = clickBody.indexOf("registerTimeAttackMiss();");
    assertEqual(
      clickBody.slice(normalMissIndex, normalMissIndex + 200).includes("saveOnlineBattleResumeProgress()"),
      true,
      "ノーマルで間違えたら、そのミスをすぐ続きの記録に残す（閉じてミスを消せない）"
    );
    assertEqual(
      clickBody.split("saveOnlineBattleResumeProgress()").length - 1 >= 4,
      true,
      "正解・ハードの不正解・LOVE連チャンの脱落でも、1問を確定した直後に続きの記録を保存する（演出の待ち時間に閉じても答え直せない）"
    );
    const saveBody = sliceFunction(main, "saveOnlineBattleResumeProgress");
    assertEqual(
      [saveBody.includes('gameState.playMode !== "onlineBattle"'), saveBody.includes("startedAtWallMs: onlineBattleQuestionStartedAtWallMs")],
      [true, true],
      "続きの記録の保存はオンライン対戦のときだけで、問題の途中なら始まった時刻も入れる"
    );
  }

  // ===== M3：試合が終わったとき・抜けたときに、続きの記録を消す =====
  {
    const finishBody = sliceFunction(battleScreen, "finishOnlineBattleMatch");
    const okIndex = finishBody.indexOf("pendingFinishResult = null;\n  // 【2026-12-15");
    assertEqual(finishBody.includes("clearOnlineBattleResumeSnapshot()"), true, "結果を送れたら、続きの記録を消す");
    assertEqual(
      okIndex !== -1 && finishBody.indexOf("clearOnlineBattleResumeSnapshot()", okIndex) > okIndex,
      true,
      "消すのは送れたあと（送信に失敗して閉じても、記録から同じ結果を送り直せる）"
    );
    assertEqual(
      [
        sliceFunction(battleScreen, "quitOnlineBattleDuringQuiz").includes("clearOnlineBattleResumeSnapshot()"),
        sliceFunction(battleScreen, "abortOnlineBattleMatchDueToAudioTrouble").includes("clearOnlineBattleResumeSnapshot()"),
      ],
      [true, true],
      "「対戦をやめる」で抜けたとき・音が出ずに試合を無効にしたときも、続きの記録を消す"
    );
    const leaveIndex = battleScreen.indexOf("promptLeaveMatch(currentRoomId, currentMatchId, () => {");
    assertEqual(
      leaveIndex !== -1 && battleScreen.slice(leaveIndex, leaveIndex + 300).includes("clearOnlineBattleResumeSnapshot()"),
      true,
      "ゲストが「ルーム設定へ戻る」で試合を抜けたときも、続きの記録を消す"
    );
  }
}
