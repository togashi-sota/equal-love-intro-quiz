// 【2026-12-17 v457 battle6】オンライン対戦の「🔇 音が出ない」申告が「有効か」を決める純粋関数。
//
// 【なぜ必要か】イントロ・ランダム再生・アウトロ対戦では、申告1件で試合全体が無効になる
// （勝敗なし・全員の記録なし・全員ロビーへ）。今までは「参加者が・対戦中に・今の試合へ」
// 書けば、全問を答え終えた人の申告でも試合が無効になった（負けそうな人が試合を無かった
// ことにできる）。一瞬バトル・一瞬協力でも、答えた後の人が申告を重ねると、もう一度鳴らす
// →予備曲へ差し替え→ロビーへ、と進められた。
// そこで「申告する理由がある人の申告だけを有効にする」。名前を出すより、不適切な無効化が
// できない仕組みを優先した（本人の依頼 2026-12-17d の3）。
//
// 【有効な申告の条件】
// ・共通：その試合の参加者で、「この試合だけ抜ける」（leftDuringMatch）をしていない。
// ・イントロ・ランダム再生・アウトロ対戦（各自のペースで進む）：
//     自分の progress.finished が true でない（＝まだ答えていない問題が残っている）。
//     送る側はさらに「今の問題にまだ答えていない」も確かめる（main.js の isAnswered）。
// ・一瞬バトル：今の問題（currentQuestionIndex）に、まだ答えていない
//     （instantAnswers・forcedSkips〈3分無操作の「わからない」〉が無い）。
// ・一瞬協力：今の問題の今の回（coopRoundNumber）に、まだ投票していない。
//
// 【送る側と受ける側の両方で使う】送る側は「送らない」、受ける側（ホストの進行・結果の確定・
// 画面の切り替え）は「無効な申告を無かったものとして扱う」。全員が同じ room のデータから
// 同じ答えを出すので、ホストとゲストで判断が分かれない。
// ただし、改造したアプリは送る側の確かめを飛ばせる。それを書き込みの段階で止めるのは
// Firebase Rules だけ（案は C:\EqualLove-ai-lab\v456\battle6\ に置いた。本番の Rules は別の判断）。

// 参加者として申告できる立場か（参加者で、途中で抜けていない）。
function isActiveParticipant(match, uid) {
  if (typeof uid !== "string" || uid.length === 0) return false;
  const participant = match?.participants?.[uid];
  if (!participant) return false;
  return participant.leftDuringMatch !== true;
}

// ---- イントロ・ランダム再生・アウトロ対戦（試合全体の無効化 matchInvalidated）----

// uid の人が、今この試合を無効にする申告をしてよいか（送る側の判定）。
// match: rooms/{roomId}/matches/{matchId}
export function canReportMatchInvalidation({ match, uid }) {
  if (!match) return false;
  if (!isActiveParticipant(match, uid)) return false;
  return match.progress?.[uid]?.finished !== true;
}

// 書かれている matchInvalidated が有効か（受ける側の判定）。
// 申告者が、申告できる立場でなければ（全問を答え終えた・抜けた・参加者でない）無効。
// 正しく作ったアプリでは、答え終えた後は🔇が消え、自動の失敗も「今の問題に答えていない」
// ときだけ申告するので、正しい申告がここで無効になることは無い。
export function isMatchInvalidationValid({ match }) {
  const flag = match?.matchInvalidated;
  if (!flag) return false;
  return canReportMatchInvalidation({ match, uid: flag.reportedByUid });
}

// ---- 一瞬バトル・一瞬協力（audioTroubleRecovery/reports）----

// uid の人が、今の問題で答え（投票）を済ませているか。
// mode: "instantBattle" | "instantCoop"
function hasAnsweredCurrentInstantQuestion({ match, uid, questionIndex, mode }) {
  if (mode === "instantCoop") {
    const roundNumber = match?.coopRoundNumber ?? 0;
    return Boolean(match?.coopVotes?.[questionIndex]?.[roundNumber]?.[uid]);
  }
  return Boolean(match?.instantAnswers?.[questionIndex]?.[uid]) || Boolean(match?.forcedSkips?.[questionIndex]?.[uid]);
}

// uid の人が、今の問題について「音が出ない」を申告してよいか（送る側の判定）。
// questionStatus が active（答えが出る前）で、今の問題で、まだ答えていない参加者だけ。
export function canReportInstantAudioTrouble({ match, uid, questionIndex, mode }) {
  if (!match) return false;
  if (typeof questionIndex !== "number" || match.currentQuestionIndex !== questionIndex) return false;
  if (match.questionStatus !== "active") return false;
  if (!isActiveParticipant(match, uid)) return false;
  return !hasAnsweredCurrentInstantQuestion({ match, uid, questionIndex, mode });
}

// ホストが受け取った申告（reports/{questionIndex}/{attemptSlot} の中身 { uid, reportedAt }）が有効か
// （受ける側の判定）。「申告した時点で、まだ答えていなかったか」を見る。
// 答え・投票の submittedAt と申告の reportedAt は、どちらも Firebase のサーバー時刻なので比べられる。
// ・答えが無い → 有効。
// ・答えがあるが、申告より後に答えた（押した直後に答えた）→ 有効（申告の時点では答えていない。
//   Rules も書き込みの時点で同じ判定をする）。
// ・申告より前に答えていた → 無効（古いアプリ・改造したアプリだけが送れる）。
// forcedSkips（3分無操作の「わからない」）は時刻を持たないので、受ける側では見ない（送る側と Rules で止める）。
export function isInstantAudioTroubleReportValid({ match, report, questionIndex, mode }) {
  if (!report || !match) return false;
  const uid = report.uid;
  if (typeof questionIndex !== "number" || match.currentQuestionIndex !== questionIndex) return false;
  if (match.questionStatus !== "active") return false;
  if (!isActiveParticipant(match, uid)) return false;
  const answer =
    mode === "instantCoop"
      ? match.coopVotes?.[questionIndex]?.[match.coopRoundNumber ?? 0]?.[uid]
      : match.instantAnswers?.[questionIndex]?.[uid];
  if (!answer) return true;
  const answeredAt = Number(answer.submittedAt);
  const reportedAt = Number(report.reportedAt);
  if (!Number.isFinite(answeredAt) || !Number.isFinite(reportedAt)) return false; // 時刻が無い答えは「前に答えた」とみなす（安全側）
  return reportedAt < answeredAt;
}
