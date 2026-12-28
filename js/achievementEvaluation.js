// 称号（実績）の判定ロジックを担当する、DOM・localStorageに一切触れない純粋関数群。
// 各モード（イントロクイズ・タイムアタック・ランダム再生クイズ・歌詞クイズ）は、
// プレイ終了時に共通形式の結果（normalizeQuizClearResult()の引数）を渡すだけでよく、
// 称号ごとの条件をモード側に直接書く必要はない（js/achievementProgress.jsが
// このファイルの関数を呼び出し、保存・イベント生成までを担当する）。
//
// 「回答に要した時間」の定義：画面遷移・結果画面の滞在時間・音源読み込み待ちを含まない、
// 純粋に「問題が表示されてから回答を確定するまで」の時間（各モードの既存のelapsedMs計測を
// そのまま使う。このファイルはミリ秒の値を受け取るだけで、計測方法自体は変更しない）。

// 電光石火・メロディアスの、平均回答時間のしきい値。
// 【2026-08-08追加】UI側（結果画面・プレイ履歴・称号一覧の「あと○秒」表示）も
// 必ずこの値をimportして使うこと。UI側に1700/1.7をベタ書きすると、将来この値を
// 変更したときに表示と判定がずれてしまう（本人指示）。
export const SPEED_THRESHOLD_MS = 1700;

// モードごとにバラバラな結果の形を、称号判定に必要な項目だけを持つ共通形式へ変換する。
export function normalizeQuizClearResult({
  modeId,
  questionCountValue,
  categoryFilterValue = null,
  correctCount,
  wrongCount,
  skippedCount,
  completed = true,
  averageResponseMs = null,
  maxHintLevelByQuestion = null,
  answerPoolSizeValue = null,
}) {
  const totalQuestions = correctCount + wrongCount + skippedCount;
  return {
    modeId,
    questionCountValue,
    categoryFilterValue,
    // 【2026-08-14改訂・本人指示】マスター・裏称号が要求する「本当の全曲」は、
    // 「questionCountValueがallである」だけでは不十分（「表題曲のみ」＋全曲、のような
    // カテゴリー絞り込み済みの"all"を誤って許してしまうため）。カテゴリー絞り込みが
    // 一切ない状態（categoryFilterValue==="all"）で、かつ出題数もそのプール全体（"all"）
    // であることの両方を要求する。isUnrestrictedFullPool()参照。
    isAllSongsMode: isUnrestrictedFullPool({ categoryFilterValue, questionCountValue }),
    totalQuestions,
    correctCount,
    wrongCount,
    skippedCount,
    completed,
    averageResponseMs,
    maxHintLevelByQuestion: Array.isArray(maxHintLevelByQuestion) ? maxHintLevelByQuestion : null,
    // 歌詞クイズだけが持つ「回答候補の難易度」軸（4/10/30/50/all）。他モードはnullのまま。
    // 【2026-08-13追加・本人指示】歌マスター・リリックマスターは、全曲モードに加えて
    // 「回答候補も最も難しいall（全曲検索）」設定であることを必須条件にするため保持する。
    answerPoolSizeValue,
  };
}

// 「本当の全曲」判定の共通関数（本人指示・2026-08-14：「複数称号でバラバラに全曲判定を
// 実装しない、1箇所の共通関数にする」）。
//
// 固定の曲数は一切ベタ書きしない：questionCountValue==="all"は、呼び出し側（各モードの
// 出題ロジック＝js/quiz.jsのresolveQuestionCount・js/lyricsQuizQuestionBuilder.js等）が
// 「その瞬間に実際に出題可能な曲プールの件数」へ動的に解決した上でのフラグなので、
// この関数自体は曲数を一切数えない。categoryFilterValue==="all"（カテゴリー絞り込みなし）
// と組み合わせることで、初めて「そのモードで現在正当に出題可能な最大母集団」を意味する
// （「表題曲のみ」等でカテゴリーを絞った状態の"全曲"は、この関数ではfalseになる）。
// 新曲・新音源・新歌詞が追加されても、各モードの出題ロジック側が自動的に新しい母集団を
// 反映するため、この関数を変更する必要は一切ない。
export function isUnrestrictedFullPool({ categoryFilterValue, questionCountValue }) {
  return categoryFilterValue === "all" && questionCountValue === "all";
}

// 歌詞クイズの回答候補設定のうち、称号（歌マスター・リリックマスター）が要求する
// 「最も難しい設定」。ANSWER_POOL_SIZE_VALUES（js/lyricsQuizEngine.js）の最終値と同じ文字列を
// あえて複製している（この判定ファイルが歌詞クイズ専用ファイルに依存しない設計を保つため）。
// 実際のUIボタン表記は「全曲検索」（js/lyricsQuizScreen.jsの設定画面参照）。
const LYRICS_QUIZ_HARDEST_ANSWER_POOL_SIZE_VALUE = "all";

function isHardestLyricsQuizAnswerPool(result) {
  return result.answerPoolSizeValue === LYRICS_QUIZ_HARDEST_ANSWER_POOL_SIZE_VALUE;
}

// 「全問正解・誤答なし・未回答（スキップ）なし」の、称号判定で繰り返し使う共通条件。
// completed（LOVE連チャン等、途中で終了していないか）もあわせて確認する。
export function isCleanClear(result) {
  return (
    result.completed !== false &&
    result.totalQuestions > 0 &&
    result.correctCount === result.totalQuestions &&
    result.wrongCount === 0 &&
    result.skippedCount === 0
  );
}

function isFastEnough(result) {
  return result.averageResponseMs !== null && result.averageResponseMs <= SPEED_THRESHOLD_MS;
}

// マスター系（各系統の成長段階の4段階目）。イントロ・アウトロが対象。
// 【2026-08-14改訂・本人指示】ブロンズ/シルバー/ゴールド/プラチナは、成長段階系
// （イントロビギナー/チャレンジャー/エース）と条件が完全重複していたため廃止した。
// ノーミスマスターの条件自体は変わらないが、「全曲」の定義がisUnrestrictedFullPool()
// （カテゴリー絞り込みなしの本当の全曲）に厳格化された点はresult.isAllSongsModeの
// 計算（normalizeQuizClearResult参照）に集約済みで、この関数側の変更は不要。
// 【2026-08-30追加・本人指示⑥⑭】アウトロクイズ（modeId:"outroQuiz"）を追加。イントロと
// 全く同じ条件で「アウトロマスター」に加え、裏チャレンジ「完全終曲」も同時に判定する
// （本人確定仕様：完全終曲には電光石火のような平均回答時間の条件を課さないため、
// アウトロマスターと全く同じ条件で同時に解放される）。
export function evaluateNoMissMasterAchievement(result) {
  if (!isCleanClear(result) || !result.isAllSongsMode) return [];
  if (result.modeId === "intro" || result.modeId === "timeAttack") return ["no_miss_master"];
  // 【2026-09-15追加、本人指示】アウトロタイムアタック（modeId:"timeAttackOutro"）も対象に含める
  // （イントロタイムアタックがノーミスマスターの対象になるのと同じ扱い）。
  if (result.modeId === "outroQuiz" || result.modeId === "timeAttackOutro") return ["outro_master", "complete_finale"];
  return [];
}

// 成長段階系（イントロ/アウトロ/シャッフル/リリックの4系統×ビギナー(5)/チャレンジャー(10)/エース(20)）。
// 【2026-08-13追加・本人指示】既存の最上位称号とは別に、初心者〜中級者向けの自然な
// 成長ステップとして用意する。カテゴリー・回答方式は問わない（isCleanClear()が
// questionCountValue・correctCount・wrongCount・skippedCount・completedしか見ないため）。
// イントロ系・シャッフル系は、それぞれ「単体クイズ」と「タイムアタックのその出題タイプ」の
// 両方のmodeIdを対象にする（js/timeAttackScreen.js・js/randomPlaybackScreen.jsの実際のmodeId
// 文字列に合わせている。イントロクイズ側のmodeMasterに相当する概念が無いのは、フルコーラス
// マスター・歌マスターと違って「単体全曲モード」の称号ではなく5/10/20の段階制のため）。
// 【2026-08-30追加・本人指示⑥】アウトロクイズ（modeId:"outroQuiz"、通常導線のみ）を
// 4系統目として追加。
const GROWTH_TIER_ORDER = ["5", "10", "20"];
const GROWTH_MODE_GROUP_BY_MODE_ID = {
  intro: "intro",
  timeAttack: "intro",
  outroQuiz: "outro",
  timeAttackOutro: "outro",
  randomPlayback: "shuffle",
  timeAttackRandomPlayback: "shuffle",
  lyricsQuiz: "lyric",
};
const GROWTH_TIER_IDS_BY_GROUP = {
  intro: { 5: "intro_beginner", 10: "intro_challenger", 20: "intro_ace" },
  outro: { 5: "outro_beginner", 10: "outro_challenger", 20: "outro_ace" },
  shuffle: { 5: "shuffle_beginner", 10: "shuffle_challenger", 20: "shuffle_ace" },
  lyric: { 5: "lyric_beginner", 10: "lyric_challenger", 20: "lyric_ace" },
};

// 【2026-08-14改訂・本人指示】カスケードを2段階にした：
//   ①5/10/20問の間のカスケード（20問ノーミスなら3段階すべて）は元から実装済みのまま維持。
//   ②新規：その系統で「本当の全曲」（isUnrestrictedFullPool、カテゴリー絞り込みなしの
//     真の全曲）をノーミスクリアした場合も、3段階すべてを自動的に取得する。
//     「全曲マスターなのにビギナー未取得」という不自然な状態を無くすため。
// 【v472 titles・本人の依頼 2026-12-28 §5】「20問ノーミスなら5問・10問も取れる」と同じ考え方を、
// 完全一致のために取りこぼしていた場合にも広げた（今までの取り方は1つも減らさない＝足すだけ）：
//   ・50問をノーミス → 以前は 5/10/20 のどれでもないため何も取れなかった → 3段階すべて
//   ・カテゴリーを絞った「全曲」（例：表題曲のみの全23問）をノーミス → 以前は何も取れなかった
//     → 実際に出題された問題数（totalQuestions）が 5/10/20 以上の段階
// 実際の問題数を数えるのは、設定の数ではなく「本当に解いた数」で最低数を満たしたかを見るため。
// 以前からの取り方（設定の数 5/10/20 による段階・本当の全曲での3段階）は、そのまま残している
// （音源不足で設定より少なく出題された回の扱いを、この回で勝手に厳しくしないため。NOTES の「本人の判断が要る」）。
export function evaluateGrowthTierAchievements(result) {
  const group = GROWTH_MODE_GROUP_BY_MODE_ID[result.modeId];
  if (!group) return [];
  if (!isCleanClear(result)) return [];

  if (result.isAllSongsMode) {
    return GROWTH_TIER_ORDER.map((value) => GROWTH_TIER_IDS_BY_GROUP[group][value]);
  }

  const tierIndexBySetting = GROWTH_TIER_ORDER.indexOf(result.questionCountValue);
  const tierIndexByActualCount = GROWTH_TIER_ORDER.reduce(
    (highest, value, index) => (result.totalQuestions >= Number(value) ? index : highest),
    -1
  );
  const tierIndex = Math.max(tierIndexBySetting, tierIndexByActualCount);
  if (tierIndex === -1) return [];
  return GROWTH_TIER_ORDER.slice(0, tierIndex + 1).map((value) => GROWTH_TIER_IDS_BY_GROUP[group][value]);
}

// 表マスター2種：フルコーラスマスター（ランダム再生クイズ）・歌マスター（歌詞クイズ）。
// フルコーラスマスターは本当の全曲（isAllSongsMode、カテゴリー絞り込みなし）・ノーミスのみが
// 条件（時間は問わない）。歌マスターはそれに加えて、回答候補も最も難しいall（UI表記：全曲検索）
// 設定を使っていることが条件（本人指示・2026-08-13：回答方式に難易度軸があるなら最難関を必須に）。
export function evaluateModeMasterAchievements(result) {
  if (!isCleanClear(result) || !result.isAllSongsMode) return [];
  if (result.modeId === "randomPlayback") return ["full_chorus_master"];
  if (result.modeId === "lyricsQuiz" && isHardestLyricsQuizAnswerPool(result)) return ["song_master"];
  return [];
}

// 裏称号のうち、平均回答時間が条件に入る2種：電光石火（イントロ/タイムアタック）・
// メロディアス（ランダム再生クイズ）。どちらも全曲モード・ノーミス・1.7秒以内が条件。
export function evaluateSpeedAchievements(result) {
  if (!isCleanClear(result) || !result.isAllSongsMode || !isFastEnough(result)) return [];

  if (result.modeId === "intro" || result.modeId === "timeAttack") return ["lightning_fast"];
  if (result.modeId === "randomPlayback") return ["melody_ace"];
  return [];
}

// 裏称号のうち、ヒント使用状況が条件に入る1種：リリックマスター（歌詞クイズ）。
// 全曲モード・ノーミスに加えて、全問「その問題で到達した最大ヒント段階」が1であることが条件。
// （表示中のヒントをヒント1へ戻しても、到達済みの最大段階は変わらないため誤魔化せない。
//   js/lyricsQuizRunState.js・js/lyricsQuizScreen.jsのhintsUsedCount＝到達最大段階の仕様に準拠）
export function evaluateHintAchievements(result) {
  if (result.modeId !== "lyricsQuiz") return [];
  if (!isCleanClear(result) || !result.isAllSongsMode) return [];
  // 【2026-08-13追加・本人指示】表マスター（歌マスター）と同じ理由で、回答候補も
  // 最も難しいall（全曲から探す）設定であることを必須にする。
  if (!isHardestLyricsQuizAnswerPool(result)) return [];
  if (!Array.isArray(result.maxHintLevelByQuestion) || result.maxHintLevelByQuestion.length === 0) return [];

  const allFirstHintOnly = result.maxHintLevelByQuestion.every((level) => level === 1);
  return allFirstHintOnly ? ["lyric_master"] : [];
}

// 一瞬チャレンジの5称号（一瞬ビギナー〜マスター＋裏チャレンジ「即聞即答」、2026-08-30追加・
// 本人指示⑦⑪⑬）。一瞬チャレンジはgameStateを経由しない独立進行（js/instantChallengeScreen.js参照）のため、
// normalizeQuizClearResult・evaluateDirectAchievementsの共通経路には乗らず、この専用関数を
// 直接呼び出す（js/instantChallengeScreen.jsのrenderInstantChallengeResult()参照）。
//
// 【v472 titles・本人の依頼 2026-12-28 §1〜§3】以前は「再生時間・回答候補数・出題数の3つが完全に一致したときだけ」
// 取れる判定だった（例：一瞬エースは 1秒・10択・10問 だけ。0.5秒でクリアしても 1秒 と一致しないので取れない。
// 27通りの組み合わせのうち称号が出るのは4通りだけだった：v472\titles\before_matrix.txt）。
// 今は称号ごとに「この条件以上の難しさか」を1つずつ確かめ、満たしたものを全部返す（＝上位の条件で
// クリアすれば、まだ持っていない下位も同時に取れる）。
//   maxPlayDurationSec : 再生時間はこれ以下（短いほど難しい）
//   minAnswerPoolRank  : 回答候補はこれ以上（4択 < 10択 < 全曲検索）
//   minQuestionCount   : 実際に出題された問題数はこれ以上（3/5/10 に完全一致しなくてよい）
//   requiresFullCatalog: 出題範囲が「全曲」で、その端末で全曲の音源がそろっている（isInstantChallengeFullCatalogRun）
//   maxRestartCount    : 途中の［やり直す］の回数はこれ以下（null は問わない＝従来どおり）
//   requiresNoReplay   : 「もう一度聞く」を一度も使わない（即聞即答だけ）
// 即聞即答は裏チャレンジ（特殊条件）なので、条件の中身は以前と同じ（0.5秒・全曲検索・10問・聞き直し0回）のまま。
// 出題数の選択肢が 3/5/10 だけのため、10問「以上」にしても以前と同じ組み合わせだけが当たる。
export const INSTANT_ANSWER_POOL_RANK = Object.freeze({ 4: 4, 10: 10, all: Number.POSITIVE_INFINITY });

export const INSTANT_CHALLENGE_TITLE_CONDITIONS = Object.freeze([
  Object.freeze({ id: "instant_beginner", maxPlayDurationSec: 1.5, minAnswerPoolRank: 4, minQuestionCount: 3, requiresFullCatalog: false, maxRestartCount: null, requiresNoReplay: false }),
  Object.freeze({ id: "instant_challenger", maxPlayDurationSec: 1, minAnswerPoolRank: 4, minQuestionCount: 5, requiresFullCatalog: false, maxRestartCount: null, requiresNoReplay: false }),
  Object.freeze({ id: "instant_ace", maxPlayDurationSec: 0.5, minAnswerPoolRank: 10, minQuestionCount: 10, requiresFullCatalog: true, maxRestartCount: 0, requiresNoReplay: false }),
  Object.freeze({ id: "instant_master", maxPlayDurationSec: 0.5, minAnswerPoolRank: 10, minQuestionCount: 10, requiresFullCatalog: false, maxRestartCount: null, requiresNoReplay: false }),
  Object.freeze({ id: "instant_flash_answer", maxPlayDurationSec: 0.5, minAnswerPoolRank: Number.POSITIVE_INFINITY, minQuestionCount: 10, requiresFullCatalog: false, maxRestartCount: null, requiresNoReplay: true }),
]);

export function getInstantChallengeTitleCondition(achievementId) {
  return INSTANT_CHALLENGE_TITLE_CONDITIONS.find((condition) => condition.id === achievementId) ?? null;
}

// 「全曲」で、しかも端末にその全曲の音源がそろっている回か（一瞬エース用）。
//   playableSongCount : この回の出題範囲（端末に音源がある曲だけ）の曲数
//   catalogSongCount  : 同じカテゴリー「全曲」で、アプリとして出題できる曲数（音源の準備がある曲。端末の取り込みは問わない）
// 「全曲」を選んでも、端末に音源が10曲しか無ければ実際の範囲は10曲になる（js/instantChallengeScreen.js の
// resolvePlayableSongPool）。それを「全曲」とみなすと抜け道になるので、1曲でも足りなければ「全曲」に数えない。
// 曲数は固定で書かない（新曲が増えたら catalogSongCount が自動で増える）。
export function isInstantChallengeFullCatalogRun({ categoryFilterValue, playableSongCount, catalogSongCount }) {
  return (
    categoryFilterValue === "all" &&
    Number.isFinite(playableSongCount) &&
    Number.isFinite(catalogSongCount) &&
    catalogSongCount > 0 &&
    playableSongCount >= catalogSongCount
  );
}

// 1つの称号の条件を、1回のプレイ（または今の設定）と照らし合わせ、足りない点を「理由の鍵」で返す。
// run: { playDurationValue, answerPoolSizeValue, questionCount, isCleared, noReplayUsed,
//        categoryFilterValue, playableSongCount, catalogSongCount, restartCount, completed }
// 設定画面の「挑戦中」の案内（まだ遊んでいない）でも使うため、isCleared・completed を省略したときは、
// その項目は確かめない（checkPlay:false）。
//   "playDuration" 再生時間が長い／"answerPool" 回答候補が少ない／"questionCount" 問題数が足りない／
//   "category" 出題範囲が全曲ではない／"catalogAudio" 全曲を選んだが音源がそろっていない／
//   "restart" やり直しを使った／"replay" 聞き直しを使った／"notCompleted" 途中で終わった／"notAllCorrect" 全問正解ではない
export function listInstantChallengeShortfalls(condition, run, { checkPlay = true } = {}) {
  const reasons = [];
  if (!condition || !run) return ["unknown"];
  if (checkPlay) {
    if (run.completed === false) reasons.push("notCompleted");
    else if (!run.isCleared) reasons.push("notAllCorrect");
  }
  const durationSec = Number(run.playDurationValue);
  if (!Number.isFinite(durationSec) || durationSec > condition.maxPlayDurationSec) reasons.push("playDuration");
  const poolRank = INSTANT_ANSWER_POOL_RANK[run.answerPoolSizeValue];
  if (poolRank === undefined || poolRank < condition.minAnswerPoolRank) reasons.push("answerPool");
  if (!(Number(run.questionCount) >= condition.minQuestionCount)) reasons.push("questionCount");
  if (condition.requiresFullCatalog) {
    if (run.categoryFilterValue !== "all") reasons.push("category");
    else if (!isInstantChallengeFullCatalogRun(run)) reasons.push("catalogAudio");
  }
  if (checkPlay && condition.maxRestartCount !== null && !((run.restartCount ?? 0) <= condition.maxRestartCount)) {
    reasons.push("restart");
  }
  if (checkPlay && condition.requiresNoReplay && !run.noReplayUsed) reasons.push("replay");
  return reasons;
}

// 理由の鍵 → 結果画面・設定画面に出す短い文（本人の例：「やり直しを1回使用した」「出題範囲が全曲ではない」…）
export const INSTANT_SHORTFALL_TEXT = Object.freeze({
  notCompleted: "最後まで遊んでいない",
  notAllCorrect: "全問正解ではなかった",
  playDuration: "再生時間が長い",
  answerPool: "回答候補が少ない",
  questionCount: "必要な問題数に達していない",
  category: "出題範囲が全曲ではない",
  catalogAudio: "全曲の音源がそろっていない",
  restart: "途中で［やり直す］を使った",
  replay: "「もう一度聞く」を使った",
  unknown: "条件を確かめられなかった",
});

// isCleared: 出題された全問に正解したか（js/instantChallengeScreen.jsが判定した結果をそのまま渡す）。
// questionCountValueには「設定で選んだ問題数」ではなく「実際に出題された問題数」（answers.length）を
// 渡すこと（出題可能な曲が少ない端末で、設定より少ない問題数で完走した場合を正しく除外するため）。
// categoryFilterValue・playableSongCount・catalogSongCount・restartCount は v472 で足した（一瞬エースの「全曲」
// 「やり直し0回」の判定に使う）。渡されなければ一瞬エースは取れない（分からないものを満たしたことにしない）。
export function evaluateInstantChallengeAchievements({
  playDurationValue,
  answerPoolSizeValue,
  questionCountValue,
  isCleared,
  noReplayUsed,
  categoryFilterValue = null,
  playableSongCount = null,
  catalogSongCount = null,
  restartCount = null,
}) {
  if (!isCleared) return [];
  const run = {
    playDurationValue,
    answerPoolSizeValue,
    questionCount: Number(questionCountValue),
    isCleared,
    noReplayUsed,
    categoryFilterValue,
    playableSongCount,
    catalogSongCount,
    // やり直しの回数が分からない（古い呼び出し）ときは、満たしたことにしない
    restartCount: restartCount === null ? Number.POSITIVE_INFINITY : restartCount,
    completed: true,
  };
  return INSTANT_CHALLENGE_TITLE_CONDITIONS.filter((condition) => listInstantChallengeShortfalls(condition, run).length === 0).map(
    (condition) => condition.id
  );
}

// 【v472 titles・本人の依頼 2026-12-28 §4】過去の一瞬チャレンジのクリア記録（js/instantChallengeClearStore.js）から、
// 新しい条件で取れていたはずの称号を、記録に必要な条件が全部ある場合だけ選ぶ（推測で付与しない）。
// クリア記録にあるのは「再生時間・回答候補数・実際の問題数・初めてクリアした日時」（全問正解で完走した回だけ。
// 苦手曲・オリジナル問題の練習は記録されない）。出題範囲（カテゴリ）・全曲の音源・やり直しの回数は記録に無いので、
// それが条件に入る一瞬エースは補わない。即聞即答は条件が以前と同じで、その場で付与済みのため対象にしない。
// 古い形（schemaVersion 1：問題数が無い "0.5_4" のような記録）は、問題数が分からないので使わない。
// 戻り値：[{ id, unlockedAt }]（unlockedAt は、その条件を満たした記録のうち一番早いクリア日時）
const INSTANT_BACKFILL_IDS = ["instant_beginner", "instant_challenger", "instant_master"];
export function collectInstantChallengeBackfill(clearRecords) {
  if (!Array.isArray(clearRecords)) return [];
  const earliestById = new Map();
  clearRecords.forEach((record) => {
    if (!record || typeof record !== "object") return;
    const { playDurationValue, answerPoolSizeValue, questionCountValue, clearedAt } = record;
    if (typeof playDurationValue !== "string" || typeof answerPoolSizeValue !== "string" || typeof questionCountValue !== "string") return;
    if (typeof clearedAt !== "string" || Number.isNaN(new Date(clearedAt).getTime())) return;
    const run = {
      playDurationValue,
      answerPoolSizeValue,
      questionCount: Number(questionCountValue),
      isCleared: true,
      completed: true,
      noReplayUsed: false,
      categoryFilterValue: null,
      restartCount: Number.POSITIVE_INFINITY,
    };
    INSTANT_BACKFILL_IDS.forEach((id) => {
      const condition = getInstantChallengeTitleCondition(id);
      if (listInstantChallengeShortfalls(condition, run).length > 0) return;
      const previous = earliestById.get(id);
      if (!previous || new Date(clearedAt) < new Date(previous)) earliestById.set(id, clearedAt);
    });
  });
  return INSTANT_BACKFILL_IDS.filter((id) => earliestById.has(id)).map((id) => ({ id, unlockedAt: earliestById.get(id) }));
}

// 複合称号（＝LOVEマスター・＝LOVE完全制覇）。単発のプレイ結果だけでは判定できず、
// 「これまでに解放済みの称号id集合」を横断して判定する。
// js/achievementDefinitions.jsのcompositeOfをそのまま使い、称号ごとの必要idをここに
// ベタ書きしない（将来、複合称号が増えても定義ファイル側の追記だけで対応できるようにするため）。
export function evaluateCompositeAchievements(unlockedIdSet, achievementDefinitions) {
  const earned = [];
  achievementDefinitions.forEach((achievement) => {
    if (!achievement.compositeOf) return;
    if (unlockedIdSet.has(achievement.id)) return; // すでに達成済みなら再判定不要
    const allRequirementsMet = achievement.compositeOf.every((requiredId) => unlockedIdSet.has(requiredId));
    if (allRequirementsMet) earned.push(achievement.id);
  });
  return earned;
}

// 1回のプレイ結果から、達成した（新規・既存を問わない）称号idを全部まとめて返す。
// 複合称号はここでは判定しない（js/achievementProgress.js側で、保存後の最新の
// 解放済みid集合を使って別途判定する）。
export function evaluateDirectAchievements(result) {
  return [
    ...evaluateGrowthTierAchievements(result),
    ...evaluateNoMissMasterAchievement(result),
    ...evaluateModeMasterAchievements(result),
    ...evaluateSpeedAchievements(result),
    ...evaluateHintAchievements(result),
  ];
}
