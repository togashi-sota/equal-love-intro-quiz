// 【v455 audio4・依頼 A§2】音源エラー（自動で検出した再生の失敗）のときの扱いを決める、DOM を使わない純粋関数のまとめ。
//
// 【なぜ切り出すか】js/main.js は document.getElementById を大量に呼ぶため、テストから直接読み込めない。
// 判断（どの状態か・何回まで再生し直せるか・記録に入るか・案内の文）だけをここに置き、
// tests/quizAudioErrorPolicy.test.js から確かめる（js/audioTroubleClassification.js と同じ方針）。
//
// 【区別する状態】
//   ・まだ一度も鳴っていない失敗（beforeAudible）：ブラウザが「鳴り始めた（playing）」を一度も知らせていない。
//     → 時間を止め、選択肢を押せなくし、［もう一度再生］［この問題をとばす］を出す。鳴ったら、その時から数える。
//   ・一部だけ鳴ってから止まった（afterAudible）：一度 playing が届いた後の失敗・止まり。
//     → もう聴き始めているので、時間は止めない・選択肢も押せる。［もう一度再生］だけを小さく出す
//       （時間は数え直さない。数え直すと「聴いてから失敗させて時間を消す」抜け道になる）。
//   ・画面ロック・別のアプリ（visibilitychange）・イヤホンを外した（pause）：鳴った後に止まったなら afterAudible と同じ扱い。
//     まだ鳴る前なら、ブラウザが再生を断ったときに beforeAudible として届く。
//   ・通信の切断：問題の音源は端末の中（IndexedDB）にあるので、1人用のモードの再生には通信を使わない。
//     通信が関係するのはオンライン対戦（今ある3回の仕組み）とランキングの送信だけ。
//
// 【検出できないこと】ブラウザが「再生に成功した（playing・再生位置が進む）」と言っても、
// スピーカーから本当に音が出たかは分からない（消音スイッチ・音量0・Bluetooth の切り替えなど）。
// その場合は今までどおり、プレイヤーが自分で「🔇 音が出ない」を押す（js/audioTroubleClassification.js）。

// 同じ問題で、自動の失敗のあと［もう一度再生］できる回数（最初の再生を除く）。
// 一瞬チャレンジ・「🔇 音が出ない」と同じく「合わせて3回まで鳴らしてみる」に合わせる。
export const QUIZ_AUDIO_ERROR_MAX_RETRIES_PER_QUESTION = 2;

// 1台で対戦：音源の失敗で問題を差し替えるのは、続けて何回までか（鳴った問題があれば数え直す）。
export const PARTY_AUDIO_MAX_CONSECUTIVE_REPLACEMENTS = 3;

// 失敗の種類を決める。hasBeenAudible：この問題で一度でも playing が届いたか。
export function classifyQuestionPlaybackFailure({ hasBeenAudible }) {
  return hasBeenAudible ? "afterAudible" : "beforeAudible";
}

// モードごとの扱い。共通のクイズ画面（renderQuestion）を使うオフラインのモードだけが対象。
// オンライン対戦（onlineBattle）は今ある仕組み（予備曲へ差し替え・3回続けば全員を中断）を使い、ここでは扱わない。
// 戻り値：
//   handled        … このしくみで扱うか
//   allowSkip      … ［この問題をとばす］を出すか
//   skipBlocksRecords … とばした回を自己ベスト・ランキング・称号に入れないか（記録の無いモードでは false）
export function resolveQuizAudioErrorPolicy({ playMode, specialModeId = null }) {
  if (playMode === "onlineBattle") return { handled: false, allowSkip: false, skipBlocksRecords: false };
  // 旧ローカル対戦（入口なし・結果コードを別の端末と比べる）：問題を減らすと比べられなくなるため、とばさない。
  // 鳴らないときは［もう一度再生］か、左上の［タイトルへ］で中止する。
  if (playMode === "localBattle") return { handled: true, allowSkip: false, skipBlocksRecords: false };
  const keepsRecords =
    playMode === "normal" ||
    playMode === "timeAttack" ||
    playMode === "randomPlayback" ||
    (playMode === "special" && specialModeId === "outroQuiz");
  if (keepsRecords) return { handled: true, allowSkip: true, skipBlocksRecords: true };
  if (playMode === "review" || playMode === "special") return { handled: true, allowSkip: true, skipBlocksRecords: false };
  return { handled: false, allowSkip: false, skipBlocksRecords: false };
}

// ［もう一度再生］を出せるか（この問題で、すでに何回再生し直したか）。
export function canRetryQuestionPlayback(retryCount) {
  return retryCount < QUIZ_AUDIO_ERROR_MAX_RETRIES_PER_QUESTION;
}

// 失敗が続くときの案内（普通の言葉で。検出できないことを「分かった」とは書かない）。
// sourceMessage：js/audio.js が出した理由の文（音源が入っていない等）。
// failedTimes：この回（プレイ）で、まだ一度も鳴らないまま失敗した回数の合計。
export function describeQuizAudioErrorAdvice({ sourceMessage = "", failedTimes = 1 }) {
  const isMissingAudio = sourceMessage.includes("読み込まれていません");
  const tips = [];
  if (isMissingAudio) {
    tips.push("この曲の音源が端末に入っていないようです。ホームの「データを追加・更新」で入れ直してください。");
    return tips;
  }
  if (failedTimes >= 2) {
    tips.push("マナーモード（消音）を切り、音量を上げてください。");
    tips.push("ほかのアプリが音を使っていたら止めてください。イヤホン・Bluetooth もつなぎ直してみてください。");
    tips.push("直らないときは、アプリを開き直すか、ホームの「データを追加・更新」で音源を入れ直してください。別のブラウザで開くと直ることもあります。");
  }
  return tips;
}

// 失敗した問題の案内パネルの文とボタン。
export function describeQuizAudioErrorPanel({ policy, retryCount, sourceMessage = "", failedTimes = 1 }) {
  const showRetry = canRetryQuestionPlayback(retryCount);
  const showSkip = policy.allowSkip;
  const title = "音源を再生できませんでした";
  let status = "まだ曲が鳴っていないので、時間は止めています。";
  if (!showRetry) status = "何度か試しましたが、この曲は再生できませんでした。";
  const tips = describeQuizAudioErrorAdvice({ sourceMessage, failedTimes });
  let skipNote = "";
  if (showSkip && policy.skipBlocksRecords) {
    skipNote = "とばすと、この回は自己ベスト・ランキング・称号に入りません（不正解にはなりません）。";
  } else if (showSkip) {
    skipNote = "とばした問題は、不正解にも苦手曲にも数えません。";
  } else {
    skipNote = "続けられないときは、左上のボタンで中止できます。";
  }
  return {
    title,
    status,
    tips,
    skipNote,
    showRetry,
    showSkip,
    retryLabel: "もう一度再生",
    skipLabel: "この問題をとばす",
  };
}

// ===== 【v456 audio5・依頼 2】手動の「🔇 音が出ない」を押したときの案内 =====
// 自動で検出した失敗（上）と同じ安全基準にそろえる：
//   ・［この問題をとばす］は不正解にしない。記録のあるモードでは、とばした回を自己ベスト・ランキング・称号に入れない
//     （resolveRunRecordEligibilityAfterAudioErrors を同じ数＝gameState.audioErrorSkippedCount で使う）。
//   ・どの問題でとばしても同じ扱い（難しい問題だけをとばして記録を作ることはできない）。
// 自動の失敗との違い（手動は「本当に鳴らなかったか」をアプリが確かめられない）：
//   ・時間は止めない。タイム系（記録のあるモード）で止めたり鳴らし直したりすると、
//     「聴いてから🔇を押して、考える時間・聴き直しを得る」抜け道になるため。
//   ・タイム系では［もう一度再生］を出さない（同じ理由）。記録の無い練習系だけ、今まで通り鳴らし直せる。
//   ・選択肢は押せるまま（そのまま答えてもよい）。曲が聞こえたら［このまま答える］で案内を閉じる。

// 記録の無い練習系で、手動で鳴らし直せる回数（最初の再生と合わせて3回。今までの「3回目で外す」と同じ数）。
export const MANUAL_AUDIO_TROUBLE_MAX_REPLAYS_PER_QUESTION = 2;

// timeSevere：js/audioTroubleClassification.js の isAudioTroubleTimeSevere の結果。
// replayCount：この問題で、手動で鳴らし直した回数。
export function describeManualAudioTroublePanel({ policy, timeSevere, replayCount = 0 }) {
  const showRetry = !timeSevere && replayCount < MANUAL_AUDIO_TROUBLE_MAX_REPLAYS_PER_QUESTION;
  const showSkip = Boolean(policy?.allowSkip);
  let status;
  if (timeSevere) {
    status = "時間は止まっていません。音が出たら［このまま答える］で続けられます。";
  } else if (showRetry) {
    status = "［もう一度再生］で、この問題を最初から鳴らし直します。";
  } else {
    status = "何度か鳴らし直しました。直らないときは、この問題をとばせます。";
  }
  const tips = [
    "マナーモード（消音）を切り、音量を上げてください。",
    "ほかのアプリが音を使っていたら止めてください。イヤホン・Bluetooth もつなぎ直してみてください。",
  ];
  let skipNote = "";
  if (showSkip && policy.skipBlocksRecords) {
    skipNote = "とばすと、この回は自己ベスト・ランキング・称号に入りません（不正解にはなりません）。やめるときは左上のボタンから。";
  } else if (showSkip) {
    skipNote = "とばした問題は、不正解にも苦手曲にも数えません。";
  }
  return {
    title: "音が出ませんか？",
    status,
    tips,
    skipNote,
    showRetry,
    showSkip,
    showClose: true,
    retryLabel: "もう一度再生",
    skipLabel: "この問題をとばす",
    closeLabel: "このまま答える",
  };
}

// 一部だけ鳴ってから止まったとき（途中のエラー・画面ロック・イヤホンを外した等）の短い案内。
export function describeQuizAudioStoppedNotice({ wasHidden = false }) {
  return wasHidden
    ? "画面を離れている間に、曲が止まりました。時間はそのまま進んでいます。"
    : "曲が途中で止まりました。時間はそのまま進んでいます。";
}

// この回を自己ベスト・ランキング・称号に入れてよいか。音源エラーでとばした問題が1問でもあれば入れない。
// （とばせる問題を選べると、難しい問題を避けて記録を作れるため。どの問題をとばしても同じ扱いにする）
export function resolveRunRecordEligibilityAfterAudioErrors({ audioErrorSkippedCount = 0 }) {
  if (audioErrorSkippedCount > 0) {
    return {
      eligible: false,
      reason: `今回は記録に入りません（音が出なかった問題を${audioErrorSkippedCount}問とばしたため）`,
    };
  }
  return { eligible: true, reason: "" };
}

// 1台で対戦：音源の失敗のあと、差し替えるか、対戦をやめて設定画面へ戻すか。
// consecutiveFailures：鳴らないまま差し替えが続いた回数（今回の失敗を含む）。
export function decidePartyAudioFailureAction({ consecutiveFailures }) {
  return consecutiveFailures >= PARTY_AUDIO_MAX_CONSECUTIVE_REPLACEMENTS ? "abort" : "replace";
}

// 1台で対戦を音源の失敗で終えたときの、設定画面に出す案内。
export function describePartyAudioAbortNotice() {
  return (
    "音源を続けて再生できなかったため、対戦を終了しました（記録には残していません）。" +
    "マナーモード（消音）を切って音量を上げ、ほかのアプリの音を止めてから、もう一度始めてください。" +
    "直らないときは、ホームの「データを追加・更新」で音源を入れ直すか、アプリを開き直してください。別のブラウザで開くと直ることもあります。"
  );
}
