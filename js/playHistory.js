// 「プレイ履歴」画面（全モード共通のタイムライン）のためのデータ層。
//
// 【設計方針：既存の履歴保存はそのまま】js/history.js（通常イントロクイズ）・
// js/timeAttackHistory.js（タイムアタック、ランダム再生variant込み）は、苦手曲モードの判定
// （computeWeakSongs・computeTimeAttackWeakSongs）が中身の形に依存しているため、保存形式を
// 一切変更しない。この2つは「読み取り時に統一表示形式へ変換するアダプター」
// （adaptIntroHistoryEntry・adaptTimeAttackHistoryEntry）だけを新設し、書き込みは今までどおり
// 各モードのファイルに任せる。
//
// このファイル（js/playHistory.js）は、今まで履歴を保存していなかったモード
// （ランダム再生クイズ・歌詞クイズ・苦手曲モード・オリジナル問題作成モード・ローカル対戦・
// オンライン対戦）専用の、新しい共通保存先を1つ追加する。
//
// 【共通表示形式】どのモードの結果も、最終的には以下の形にそろえてから履歴画面へ渡す
// （画面側がモードごとの分岐を大量に持たずに済むようにするため）：
//   { id, schemaVersion, playedAt, modeId, modeLabel, questionCount, isAllSongsMode,
//     correctCount, wrongCount, skippedCount, score, averageResponseMs, completed, details }
// details には、モード固有の情報（対戦順位・ルール名・ヒント数など）を自由に持たせてよい
// （画面側はdetailsの中身をモードごとに出し分けて表示する）。

import { getPlayerKeyPrefix } from "./playerProfile.js";
import { getHistoryEntries } from "./history.js";
import { getTimeAttackHistoryEntries } from "./timeAttackHistory.js";
import { calculateAverageResponseMs, formatResponseSeconds } from "./responseTime.js";
import { scheduleBackupSync } from "./backupSync.js";

function buildPlayHistoryKey() {
  return `equalLoveIntroQuiz.${getPlayerKeyPrefix()}unifiedPlayHistory`;
}
const CURRENT_SCHEMA_VERSION = 1;

// 保存する履歴の最大件数。js/history.js・js/timeAttackHistory.jsと同じ考え方。
// 【2026-09-09改訂・本人指示3-6：プレイ履歴の保存件数】オフライン・オンラインを合わせた
// 1つの保存先（この定数）を、全モードが共有している。以前は200件だったが、オンライン
// 対戦の記録が増えるとオフライン側の古い記録を押し出してしまう（逆も同様）ため、本人の
// 優先順位（1.安全に全件 → 2.オフライン200/オンライン200 → …）に沿って、まず件数自体を
// 大きく引き上げた。
// 【2026-09-12追記・本人指示：結果画面の問題別結果アコーディオンを完成させる】オンライン
// 対戦のentry.details.questionBreakdown（問題ごとの正解曲・全参加者の回答）を追加した際、
// 1件あたりのデータ量が実質的に増えたため、js/battleQuestionBreakdown.jsの
// capQuestionBreakdownForStorage()で保存時に最大30問ぶんまでへ切り詰める安全策を入れている
// （結果画面での表示自体は切り詰めない。あくまで「あとから履歴として残す量」だけの制限）。
// この安全策込みで、1件あたり数KB程度（参加人数・問題数が多い対戦でも）に収まる見込みのため、
// localStorageの一般的なオリジン容量（5〜10MB程度）に対して2000件でも十分な余裕を残せる。
// 完全に無制限にしなかったのは、将来的なlocalStorage圧迫を防ぐ最低限の安全弁として
// 上限そのものは残すべき、と判断したため。
export const MAX_PLAY_HISTORY_ENTRIES = 2000;

function generateEntryId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function loadPlayHistoryData() {
  const empty = { schemaVersion: CURRENT_SCHEMA_VERSION, entries: [] };
  try {
    const stored = localStorage.getItem(buildPlayHistoryKey());
    if (!stored) return empty;
    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed.entries)) return empty;
    return parsed;
  } catch {
    return empty;
  }
}

function savePlayHistoryData(data) {
  try {
    localStorage.setItem(buildPlayHistoryKey(), JSON.stringify(data));
    scheduleBackupSync(); // クラウドバックアップも更新する（2026-08-29追加、js/backupSync.js参照）
  } catch {
    // プライベートブラウジング等でlocalStorageが使えない環境でも、アプリ自体は動き続けられるようにする。
    // プレイ履歴の保存に失敗しても、自己ベスト・称号・ゲーム結果そのものには一切影響しない
    // （呼び出し側でこの関数の戻り値を待たずに進める設計にしているため）。
  }
}

// 1人用モード（ランダム再生クイズ・歌詞クイズ・苦手曲モード・オリジナル問題作成モード）用。
// 呼ぶたびに必ず新しい1件として保存する（idは自動採番）。
export function savePlayHistoryEntry(entryFields) {
  const entry = { id: generateEntryId(), schemaVersion: CURRENT_SCHEMA_VERSION, ...entryFields };
  const data = loadPlayHistoryData();
  data.entries.unshift(entry);
  if (data.entries.length > MAX_PLAY_HISTORY_ENTRIES) {
    data.entries.length = MAX_PLAY_HISTORY_ENTRIES;
  }
  data.schemaVersion = CURRENT_SCHEMA_VERSION;
  savePlayHistoryData(data);
  return entry;
}

// オンライン対戦用。matchIdから組み立てたidをそのまま使い、同じidが既にあれば何もしない
// （リロード・再接続・画面再描画で結果画面へ何度到達しても、1試合＝1件だけになるようにするため）。
// 戻り値：実際に新規保存した場合はtrue、既に保存済みで何もしなかった場合はfalse。
export function savePlayHistoryEntryIfNew(entry) {
  const data = loadPlayHistoryData();
  if (data.entries.some((existing) => existing.id === entry.id)) return false;
  data.entries.unshift({ schemaVersion: CURRENT_SCHEMA_VERSION, ...entry });
  if (data.entries.length > MAX_PLAY_HISTORY_ENTRIES) {
    data.entries.length = MAX_PLAY_HISTORY_ENTRIES;
  }
  data.schemaVersion = CURRENT_SCHEMA_VERSION;
  savePlayHistoryData(data);
  return true;
}

// この新しい保存先（他の2つの既存履歴は含まない）だけを読み取る。
export function getNativePlayHistoryEntries() {
  return loadPlayHistoryData().entries;
}

export function clearNativePlayHistoryEntries() {
  savePlayHistoryData({ schemaVersion: CURRENT_SCHEMA_VERSION, entries: [] });
}

// ===== 既存2ストアの読み取りアダプター（保存形式は一切変更しない、表示用の変換のみ） =====

const QUESTION_COUNT_VALUE_LABELS = { "5": 5, "10": 10, "20": 20, "50": 50 };

function resolveQuestionCountFromValue(questionCountValue, fallbackActualCount) {
  if (questionCountValue in QUESTION_COUNT_VALUE_LABELS) return QUESTION_COUNT_VALUE_LABELS[questionCountValue];
  return fallbackActualCount ?? null;
}

// entry.answers[]（曲ごとの内訳、result:"correct"|"wrong"|"skip"|"reveal"、elapsedMs）から、
// 正解した問題だけの平均回答時間を計算し直す（js/main.jsの称号判定と同じ定義・同じ
// calculateAverageResponseMs()を使うことで、値がずれないようにする）。
// answers配列が無い/空の古い履歴だけ、保存時点のaverageCorrectElapsedMsへフォールバックする
// （それも無ければnull＝「記録なし」として項目ごと非表示にする。推測値は出さない）。
function computeIntroAverageResponseMs(entry) {
  if (Array.isArray(entry.answers) && entry.answers.length > 0) {
    const elapsedList = entry.answers
      .filter((answer) => answer.result === "correct" && answer.elapsedMs !== null && answer.elapsedMs !== undefined)
      .map((answer) => answer.elapsedMs);
    if (elapsedList.length > 0) return calculateAverageResponseMs(elapsedList);
  }
  return entry.averageCorrectElapsedMs ?? null;
}

// js/history.js（通常イントロクイズ）の1件を、統一表示形式へ変換する。
export function adaptIntroHistoryEntry(entry) {
  return {
    id: `intro:${entry.id}`,
    schemaVersion: 1,
    playedAt: entry.playedAt,
    modeId: "intro",
    modeLabel: "イントロクイズ",
    questionCount: entry.questionCount,
    isAllSongsMode: entry.categoryFilterValue === "all",
    correctCount: entry.correctCount,
    wrongCount: entry.questionCount - entry.correctCount,
    skippedCount: null,
    score: entry.score,
    averageResponseMs: computeIntroAverageResponseMs(entry),
    completed: true,
    details: {
      rank: entry.rank,
      maxScore: entry.maxScore,
      isNewRecord: entry.isNewRecord,
      categoryFilterValue: entry.categoryFilterValue,
      titleResults: entry.titleResults,
    },
  };
}

const TIME_ATTACK_VARIANT_META = {
  intro: { modeId: "timeAttack", modeLabel: "タイムアタック" },
  randomPlayback: { modeId: "timeAttackRandomPlayback", modeLabel: "タイムアタック（ランダム再生）" },
  // 【2026-09-15追加、本人指示】アウトロvariant（曲の最後5秒）。
  outro: { modeId: "timeAttackOutro", modeLabel: "タイムアタック（アウトロ）" },
};

// entry.questions[]（問題ごとの内訳、isCorrect・elapsedMs）から、正解した問題だけの
// 平均回答時間を計算する（js/timeAttackScreen.jsのbuildAchievementResultInput()と
// 完全に同じ定義・同じcalculateAverageResponseMs()を使う）。この値は保存時に
// 別フィールドとして持たせず、常にここで算出し直す設計にしている（保存値と算出値が
// 将来ズレる余地をなくすため）。questions配列が無い/空の古い履歴はnull＝「記録なし」。
function computeTimeAttackAverageResponseMs(entry) {
  if (!Array.isArray(entry.questions) || entry.questions.length === 0) return null;
  const elapsedList = entry.questions
    .filter((question) => question.isCorrect && question.elapsedMs !== null && question.elapsedMs !== undefined)
    .map((question) => question.elapsedMs);
  return calculateAverageResponseMs(elapsedList);
}

// js/timeAttackHistory.js（タイムアタック、ランダム再生variant込み）の1件を、
// 統一表示形式へ変換する。
export function adaptTimeAttackHistoryEntry(entry) {
  const variant = entry.variant ?? "intro";
  const variantMeta = TIME_ATTACK_VARIANT_META[variant] ?? TIME_ATTACK_VARIANT_META.intro;
  return {
    id: `timeAttack:${entry.id}`,
    schemaVersion: 1,
    playedAt: entry.playedAt,
    modeId: variantMeta.modeId,
    modeLabel: variantMeta.modeLabel,
    questionCount: resolveQuestionCountFromValue(entry.questionCountValue, entry.questions?.length),
    isAllSongsMode: entry.categoryFilterValue === "all",
    correctCount: entry.correctCount,
    wrongCount: entry.missCount,
    skippedCount: null,
    score: null,
    averageResponseMs: computeTimeAttackAverageResponseMs(entry),
    completed: entry.completed,
    details: {
      rule: entry.rule,
      totalElapsedMs: entry.totalElapsedMs,
      failedAtQuestionNumber: entry.failedAtQuestionNumber,
      isNewRecord: entry.isNewRecord,
      categoryFilterValue: entry.categoryFilterValue,
    },
  };
}

// ===== 統一タイムライン =====

// 3つの保存先（通常イントロ・タイムアタック・その他モード用の新しい保存先）をすべて合わせて、
// 新しい順に並べた1本のタイムラインとして返す。履歴画面はこの関数だけを呼べばよい。
export function getUnifiedPlayHistoryEntries() {
  const introEntries = getHistoryEntries().map(adaptIntroHistoryEntry);
  const timeAttackEntries = getTimeAttackHistoryEntries().map(adaptTimeAttackHistoryEntry);
  const nativeEntries = getNativePlayHistoryEntries();
  return [...introEntries, ...timeAttackEntries, ...nativeEntries].sort((a, b) => b.playedAt - a.playedAt);
}

// 履歴画面のフィルターチップ用に、modeIdをどのチップに属させるかを決める対応表。
// 「対戦」チップには、ローカル対戦・オンライン対戦（3種）をまとめる（本人指示どおり）。
export const HISTORY_FILTER_CATEGORY = {
  intro: "intro",
  weakSongs: "intro",
  // 2026-08-29追加：苦手曲モードB（歌詞クイズ版）。エンジン自体が歌詞クイズのため、
  // 既存のweakSongs（イントロ側）とは別に"lyricsQuiz"フィルターへ分類する。
  weakSongsLyrics: "lyricsQuiz",
  customQuiz: "intro",
  // 2026-08-29追加：オリジナル問題作成モードのランダム再生タイプ・歌詞クイズタイプ
  // （⑭）。エンジンに応じてそれぞれのフィルターへ分類する。
  customQuizRandomPlayback: "randomPlayback",
  customQuizLyrics: "lyricsQuiz",
  // 2026-08-30追加：オリジナル問題作成モードのアウトロタイプ（本人指示⑦）・一瞬タイプ（後半②）。
  customQuizOutro: "intro",
  customQuizInstant: "randomPlayback",
  timeAttack: "timeAttack",
  timeAttackRandomPlayback: "timeAttack",
  timeAttackOutro: "timeAttack",
  randomPlayback: "randomPlayback",
  lyricsQuiz: "lyricsQuiz",
  localBattle: "battle",
  onlineTimeAttack: "battle",
  onlineRandomPlayback: "battle",
  onlineLyricsQuiz: "battle",
  // 【2026-09-09追加・本人指示：プレイ履歴の完成】アウトロ対戦・一瞬バトル・一瞬協力の
  // オンライン結果は、これまでこの対応表に無かったため以下の未定義扱いとして
  // フィルターに現れなかった（バグ）。他のオンライン対戦と同じ"battle"へ分類する。
  onlineOutroQuiz: "battle",
  onlineInstantBattle: "battle",
  onlineInstantCoop: "battle",
  // 2026-08-30追加：アウトロクイズ（イントロ系のフィルターへ）・一瞬チャレンジ
  // （ランダム再生系のフィルターへ、既存モードと見た目の近さで分類）。
  outroQuiz: "intro",
  instantChallenge: "randomPlayback",
  // 2026-08-30追加：苦手曲モードの5系統完全分離にともなう、アウトロ・シャッフル・
  // 一瞬タブ（weakSongsLyricsと同じ考え方で、対応するエンジンのフィルターへ分類する）。
  weakSongsOutro: "intro",
  weakSongsShuffle: "randomPlayback",
  weakSongsInstant: "randomPlayback",
  // 【2026-09-15追加・本人指示】パーティー対戦。旧1台対戦（localBattle）と同じく"battle"系だが、
  // 一覧では専用の「パーティー」タブに出す（下のisPartyHistoryEntry参照）。
  partyBattle: "battle",
};

// 【2026-09-09新設・本人指示3-1：プレイ履歴のオフライン/オンライン分離】modeIdだけを見て、
// その記録がオンライン対戦の結果かどうかを判定する（新しいフィールドを増やさず、既存の
// 命名規則「オンライン対戦の結果はonlineで始まるmodeIdを持つ」をそのまま利用する）。
export function isOnlineHistoryEntry(entry) {
  return typeof entry.modeId === "string" && entry.modeId.startsWith("online");
}

// 【2026-09-15新設・本人指示：プレイ履歴に「パーティー」タブを追加】パーティー対戦の記録と、
// 旧1台対戦（localBattle）の過去の記録は「パーティー」タブにまとめる。旧記録は削除・書き換えせず、
// 「旧1台対戦」として引き続き閲覧できるようにする（本人確定：旧カードのdetailsを壊さない）。
export function isPartyHistoryEntry(entry) {
  return entry.modeId === "partyBattle" || entry.modeId === "localBattle";
}

// タブ（オフライン／オンライン／パーティー）でタイムラインを分ける。
// 【2026-09-15改訂】戻り値にparty（パーティー対戦＋旧1台対戦）を追加。offlineからは
// 旧1台対戦が抜ける（以前はオフラインタブの「1台対戦」チップで見ていたもの）。
export function splitHistoryEntriesByOnlineStatus(entries) {
  const offline = [];
  const online = [];
  const party = [];
  entries.forEach((entry) => {
    if (isPartyHistoryEntry(entry)) party.push(entry);
    else if (isOnlineHistoryEntry(entry)) online.push(entry);
    else offline.push(entry);
  });
  return { offline, online, party };
}

export const HISTORY_FILTER_LABELS = {
  all: "すべて",
  intro: "イントロ",
  randomPlayback: "ランダム",
  lyricsQuiz: "歌詞",
  timeAttack: "タイムアタック",
  // 【2026-09-15改訂・本人指示】旧「1台対戦」チップは、旧1台対戦の記録が「パーティー」タブへ
  // 移ったためオフラインタブの並び（HISTORY_FILTER_ORDER）から外した。ラベル自体は
  // 分類表（HISTORY_FILTER_CATEGORY）との整合のため残している。
  battle: "対戦",
};
export const HISTORY_FILTER_ORDER = ["all", "intro", "randomPlayback", "lyricsQuiz", "timeAttack"];

// 【2026-09-15新設】パーティータブ専用のフィルター（パーティー対戦／旧1台対戦）。
export const HISTORY_FILTER_LABELS_PARTY = {
  all: "すべて",
  partyBattle: "1台で対戦",
  localBattle: "旧1台対戦",
};
export const HISTORY_FILTER_ORDER_PARTY = ["all", "partyBattle", "localBattle"];

export function filterPartyHistoryEntries(entries, filterId) {
  if (!filterId || filterId === "all") return entries;
  return entries.filter((entry) => entry.modeId === filterId);
}

// 【2026-09-09新設・本人指示3-1：オフライン/オンライン分離】オンラインタブ専用の、より
// 粗いフィルター（6モードそれぞれではなく、系統でまとめる。件数が少ないタブで
// チップを増やしすぎないため）。
export const HISTORY_FILTER_LABELS_ONLINE = {
  all: "すべて",
  intro: "イントロ系",
  lyricsQuiz: "歌詞クイズ",
  instant: "一瞬系",
};
export const HISTORY_FILTER_ORDER_ONLINE = ["all", "intro", "lyricsQuiz", "instant"];
const HISTORY_FILTER_CATEGORY_ONLINE = {
  onlineTimeAttack: "intro",
  onlineRandomPlayback: "intro",
  onlineOutroQuiz: "intro",
  onlineLyricsQuiz: "lyricsQuiz",
  onlineInstantBattle: "instant",
  onlineInstantCoop: "instant",
};

// filterId（HISTORY_FILTER_ORDER_ONLINEのいずれか）で、オンラインタブのタイムラインを
// 絞り込む。"all"は絞り込まない（filterUnifiedPlayHistoryEntries()と同じ考え方）。
export function filterOnlineHistoryEntries(entries, filterId) {
  if (!filterId || filterId === "all") return entries;
  return entries.filter((entry) => HISTORY_FILTER_CATEGORY_ONLINE[entry.modeId] === filterId);
}

// filterId（HISTORY_FILTER_ORDERのいずれか）で、統一タイムラインを絞り込む。"all"は絞り込まない。
export function filterUnifiedPlayHistoryEntries(entries, filterId) {
  if (!filterId || filterId === "all") return entries;
  return entries.filter((entry) => HISTORY_FILTER_CATEGORY[entry.modeId] === filterId);
}

// modeIdごとの表示名・アイコン用キー（js/specialModeIcons.jsのbuildSpecialModeIcon()にそのまま渡せる値）。
// ホームの特別モードカードと同じアイコン・配色を再利用することで、「同じモードなのに
// ホームと履歴で見た目が違う」状態を避ける（本人指示）。
// 【v450 名前の統一】保存済みの記録の modeLabel は書き換えず（ユーザーデータの形と中身はそのまま）、
// 表示するときだけ前の名前を今の名前に読み替える。例：「苦手曲モード（歌詞）」→「苦手曲を練習（歌詞）」。
// 「旧1台対戦」（localBattle）の記録は別の機能なので読み替えない。
const LEGACY_MODE_LABEL_RENAMES = [
  ["苦手曲モード", "苦手曲を練習"],
  ["パーティー対戦", "1台で対戦"],
];

export function displayHistoryModeLabel(entry) {
  const label = typeof entry?.modeLabel === "string" ? entry.modeLabel : "";
  return LEGACY_MODE_LABEL_RENAMES.reduce((text, [oldName, newName]) => (text.startsWith(oldName) ? newName + text.slice(oldName.length) : text), label);
}

export const HISTORY_MODE_DISPLAY = {
  intro: { label: "イントロクイズ", iconKey: "intro" },
  randomPlayback: { label: "ランダム再生クイズ", iconKey: "randomPlayback" },
  lyricsQuiz: { label: "歌詞クイズ", iconKey: "lyricsQuiz" },
  weakSongs: { label: "苦手曲を練習", iconKey: "weakSongs" },
  // 2026-08-29追加：苦手曲モードB（歌詞クイズ版）。専用アイコンは作らず、歌詞クイズと
  // 同じiconKeyを再利用する（本人指示：既存のデザインを再利用し、新しい意匠を増やさない）。
  weakSongsLyrics: { label: "苦手曲を練習（歌詞）", iconKey: "lyricsQuiz" },
  // 2026-08-29追加：オリジナル問題作成モードのランダム再生タイプ・歌詞クイズタイプ（⑭）。
  // 専用アイコンは作らず、それぞれ対応するエンジンのiconKeyを再利用する。
  customQuizRandomPlayback: { label: "オリジナル問題（ランダム再生）", iconKey: "randomPlayback" },
  customQuizLyrics: { label: "オリジナル問題（歌詞）", iconKey: "lyricsQuiz" },
  // 2026-08-30追加：オリジナル問題作成モードのアウトロタイプ（本人指示⑦）・一瞬タイプ（後半②）。
  customQuizOutro: { label: "オリジナル問題（アウトロ）", iconKey: "outroQuiz" },
  customQuizInstant: { label: "オリジナル問題（一瞬）", iconKey: "instantChallenge" },
  customQuiz: { label: "オリジナル問題", iconKey: "originalQuiz" },
  timeAttack: { label: "タイムアタック", iconKey: "timeAttack" },
  timeAttackRandomPlayback: { label: "タイムアタック（ランダム再生）", iconKey: "timeAttack" },
  timeAttackOutro: { label: "タイムアタック（アウトロ）", iconKey: "timeAttack" },
  localBattle: { label: "1台対戦", iconKey: "localBattle" },
  // 【2026-09-15追加】パーティー対戦（ホームのカードと同じアイコン）。
  partyBattle: { label: "1台で対戦", iconKey: "partyBattle" },
  onlineTimeAttack: { label: "オンライン対戦（イントロ）", iconKey: "onlineBattle" },
  onlineRandomPlayback: { label: "オンライン対戦（ランダム再生）", iconKey: "onlineBattle" },
  onlineLyricsQuiz: { label: "オンライン対戦（歌詞）", iconKey: "onlineBattle" },
  // 【2026-09-09追加・本人指示：プレイ履歴の完成】HISTORY_FILTER_CATEGORYと同じ理由で追加。
  onlineOutroQuiz: { label: "オンライン対戦（アウトロ）", iconKey: "onlineBattle" },
  onlineInstantBattle: { label: "オンライン対戦（一瞬バトル）", iconKey: "onlineBattle" },
  onlineInstantCoop: { label: "オンライン対戦（一瞬協力）", iconKey: "onlineBattle" },
  // 2026-08-30追加：アウトロクイズ・一瞬チャレンジ。
  outroQuiz: { label: "アウトロクイズ", iconKey: "outroQuiz" },
  instantChallenge: { label: "一瞬チャレンジ", iconKey: "instantChallenge" },
  // 2026-08-30追加：苦手曲モードの5系統完全分離にともなう、アウトロ・シャッフル・一瞬タブ。
  // 専用アイコンは作らず、対応するエンジンのiconKeyを再利用する（weakSongsLyricsと同じ方針）。
  weakSongsOutro: { label: "苦手曲を練習（アウトロ）", iconKey: "outroQuiz" },
  weakSongsShuffle: { label: "苦手曲を練習（シャッフル）", iconKey: "randomPlayback" },
  weakSongsInstant: { label: "苦手曲を練習（一瞬）", iconKey: "instantChallenge" },
};

// ===== 一覧カード・サマリー用の表示ヘルパー（純粋関数） =====

const BATTLE_RULE_LABELS = { normal: "タイムアタック", hard: "正解数バトル", loveChain: "ノーミスチャレンジ" };
// 【2026-08-31改訂・本人指示による3ルール全面見直し】表示名をクラシック/奪い取り/コンボ→
// 正解数バトル/早押しバトル/ポイントバトルへ変更（内部のbattleRuleId自体は既存のまま）。
const LYRICS_BATTLE_RULE_LABELS = { classic: "正解数バトル", steal: "早押しバトル", combo: "ポイントバトル" };
const MEDAL_BY_RANK = { 1: "🥇", 2: "🥈", 3: "🥉" };

function formatRank(rank) {
  if (rank === null || rank === undefined) return null;
  return `${MEDAL_BY_RANK[rank] ?? `${rank}位`}`;
}

function formatSecondsFromMs(ms) {
  return `${(ms / 1000).toFixed(2)}秒`;
}

// 履歴1件を、一覧カードに出す1〜2行程度の要約テキストへ変換する（純粋関数。DOMに触れない）。
// モードごとに持っている情報がまるで違うため、ここで出し分ける（画面側はモード分岐を持たない）。
export function describeEntrySummaryLines(entry) {
  const lines = [];
  const scopeLabel = entry.isAllSongsMode === null ? null : entry.isAllSongsMode ? "全曲" : "絞り込みあり";
  const questionCountLabel = entry.questionCount !== null ? `${entry.questionCount}問` : null;

  switch (entry.modeId) {
    case "intro":
    case "weakSongs":
    case "customQuiz":
    case "outroQuiz":
    case "customQuizOutro":
    case "weakSongsOutro": {
      lines.push([questionCountLabel, scopeLabel].filter(Boolean).join("・"));
      const scoreText = entry.score !== null ? `・${entry.score}点` : "";
      const averageText = formatResponseSeconds(entry.averageResponseMs);
      lines.push(
        `${entry.correctCount}/${entry.questionCount}問正解${scoreText}${averageText ? `・平均${averageText}` : ""}`
      );
      break;
    }
    case "randomPlayback":
    case "weakSongsShuffle": {
      lines.push(
        [questionCountLabel, scopeLabel, BATTLE_RULE_LABELS[entry.details?.rule]].filter(Boolean).join("・")
      );
      const averageText = formatResponseSeconds(entry.averageResponseMs);
      lines.push(
        entry.completed
          ? `${entry.correctCount}/${entry.questionCount}問正解${averageText ? `・平均${averageText}` : ""}`
          : "途中で終了"
      );
      break;
    }
    case "instantChallenge":
    case "weakSongsInstant":
    case "customQuizInstant": {
      lines.push([questionCountLabel, scopeLabel].filter(Boolean).join("・"));
      const clearText = entry.details?.isCleared ? "🎉 クリア" : "";
      lines.push(`${entry.correctCount}/${entry.questionCount}問正解${clearText ? `・${clearText}` : ""}`);
      break;
    }
    case "lyricsQuiz": {
      lines.push([questionCountLabel, scopeLabel].filter(Boolean).join("・"));
      const hintText =
        entry.details?.averageHintsUsed !== undefined ? `・平均ヒント${entry.details.averageHintsUsed.toFixed(1)}` : "";
      lines.push(`${entry.correctCount}/${entry.questionCount}問正解${hintText}`);
      break;
    }
    case "timeAttack":
    case "timeAttackRandomPlayback": {
      lines.push([questionCountLabel, scopeLabel, BATTLE_RULE_LABELS[entry.details?.rule]].filter(Boolean).join("・"));
      const averageLabel = formatResponseSeconds(entry.averageResponseMs);
      lines.push(
        entry.completed
          ? [`クリア ${formatSecondsFromMs(entry.details?.totalElapsedMs ?? 0)}`, averageLabel ? `平均${averageLabel}` : null]
              .filter(Boolean)
              .join("・")
          : `${entry.details?.failedAtQuestionNumber ?? "?"}問目で失敗`
      );
      break;
    }
    case "localBattle":
    case "onlineTimeAttack":
    case "onlineRandomPlayback":
    // 【2026-09-12追加・本人指示5「全オンラインモードの履歴保存を最終監査」で発見し修正】
    // onlineOutroQuiz・onlineInstantBattleは、保存の実体がonlineTimeAttack等と
    // 完全に同じ共有関数（js/onlineBattleScreen.jsのsaveOnlineBattleHistoryEntry）を
    // 通るため、entry.detailsの形も完全に同じ。ここに登録が漏れていたせいで、
    // 履歴カードの一覧に順位・正解数などが表示されず、出題数だけの寂しい表示に
    // なっていた（保存自体は正しくできていたので、データの欠落ではなく表示漏れ）。
    case "onlineOutroQuiz":
    case "onlineInstantBattle": {
      const ruleLabel = BATTLE_RULE_LABELS[entry.details?.rule];
      lines.push(
        [ruleLabel, entry.details?.participantCount ? `${entry.details.participantCount}人対戦` : null]
          .filter(Boolean)
          .join("・")
      );
      // 【2026-09-15追加・本人指示：プレイ履歴へ「途中退出」を保存する】自分の意思で
      // 対戦を途中離脱した場合（details.isVoluntaryLeave）は、通信エラー等による
      // 未完走（DNF）とは明確に区別した文言で表示する。順位・勝敗としては表示しない。
      if (entry.details?.isVoluntaryLeave) {
        lines.push(`🚪 途中退出・正解${entry.correctCount ?? 0}／ミス${entry.wrongCount ?? 0}`);
      } else if (!entry.completed) {
        lines.push("途中終了（DNF）");
      } else {
        const rankText = formatRank(entry.details?.myRank);
        lines.push([rankText, `正解${entry.correctCount}／ミス${entry.wrongCount}`].filter(Boolean).join(" / "));
      }
      break;
    }
    // 【2026-09-15追加・本人指示】パーティー対戦：人数・出題タイプ・回答方式と、優勝者・得点を要約する。
    case "partyBattle": {
      const details = entry.details ?? {};
      lines.push(
        [
          details.playerCount ? `${details.playerCount}人` : null,
          details.quizTypeLabel ?? null,
          questionCountLabel,
          details.answerMethod === "voice" ? "音声回答" : details.answerMethod === "fourChoice" ? "4択" : null,
        ]
          .filter(Boolean)
          .join("・")
      );
      const winner = Array.isArray(details.standings) ? details.standings.find((standing) => standing.isWinner) : null;
      lines.push(
        [
          winner ? `🏆 ${winner.playerName} ${winner.score}pt` : null,
          details.hadSuddenDeath ? "サドンデスあり" : null,
        ]
          .filter(Boolean)
          .join(" / ")
      );
      break;
    }
    case "onlineLyricsQuiz": {
      const ruleLabel = LYRICS_BATTLE_RULE_LABELS[entry.details?.battleRuleId] ?? entry.details?.battleRuleId;
      lines.push(
        [`歌詞対戦・${ruleLabel}`, entry.details?.participantCount ? `${entry.details.participantCount}人対戦` : null]
          .filter(Boolean)
          .join(" / ")
      );
      // 【2026-09-06改訂・本人指示9：正解数バトルからポイント概念を撤廃】正解数バトル
      // （battleRuleId === "classic"）だけは「◯pt」ではなく「◯問正解」で表示する。
      // 早押しバトル・ポイントバトルは従来どおりポイント表示のまま（本人指示11：
      // ポイントバトルのメイン指標は従来通りポイント）。
      const isClassicRule = entry.details?.battleRuleId === "classic";
      const scoreText = isClassicRule
        ? entry.correctCount !== null && entry.correctCount !== undefined
          ? `${entry.correctCount}問正解`
          : null
        : entry.score !== null
          ? `${entry.score}pt`
          : null;
      if (entry.details?.isVoluntaryLeave) {
        lines.push(`🚪 途中退出${scoreText ? `・${scoreText}` : ""}`);
      } else if (!entry.completed) {
        lines.push("途中退出（DNF）");
      } else {
        const rankText = formatRank(entry.details?.myRank);
        lines.push([rankText, scoreText].filter(Boolean).join(" / "));
      }
      break;
    }
    // 【2026-09-12追加・本人指示5「全オンラインモードの履歴保存を最終監査」で発見し修正】
    // onlineInstantCoopは専用の保存経路（js/onlineInstantCoopBattleScreen.js）を持ち、
    // details.memberCountという固有フィールドを持つため、他の対戦モードとは別枠にする。
    // 結果画面と同じ「チームで◯/◯問正解！」という言い回しに揃えている。
    case "onlineInstantCoop": {
      const memberCountLabel = entry.details?.memberCount ? `${entry.details.memberCount}人協力` : null;
      lines.push([questionCountLabel, memberCountLabel].filter(Boolean).join("・"));
      // 【2026-09-15追加・本人指示：プレイ履歴へ「途中退出」を保存する】以前はcompletedを
      // 一切見ておらず、途中離脱でも常に「チームで◯問正解！」という完走時と同じ文言に
      // なってしまっていた（本人指示：途中退出を通常完走として誤表示しない）。
      if (entry.details?.isVoluntaryLeave) {
        lines.push(`🚪 途中退出・チームで${entry.correctCount ?? 0}/${entry.questionCount ?? "?"}問正解`);
      } else {
        lines.push(`チームで${entry.correctCount}/${entry.questionCount}問正解！`);
      }
      break;
    }
    default:
      if (questionCountLabel) lines.push(questionCountLabel);
  }

  return lines.filter((line) => line !== "");
}

// playedAt（Date.now()のミリ秒）を「7/28 14:32」のような表示用文字列にする。
export function formatPlayedAt(playedAt) {
  const date = new Date(playedAt);
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${month}/${day} ${hours}:${minutes}`;
}

// 履歴詳細モーダル用に、entry 1件を { label, value } の配列へ変換する（純粋関数）。
// 存在しない項目（null・undefined）は配列に含めない＝画面側は無理に「0」や「―」を出さず、
// その項目ごと表示しない（本人指示）。
export function describeEntryDetailFields(entry) {
  const fields = [];
  const push = (label, value) => {
    if (value === null || value === undefined || value === "") return;
    fields.push({ label, value });
  };

  push("日時", formatPlayedAt(entry.playedAt));
  push("モード", displayHistoryModeLabel(entry));
  push("問題数", entry.questionCount !== null ? `${entry.questionCount}問` : null);
  push("出題範囲", entry.isAllSongsMode === null ? null : entry.isAllSongsMode ? "全曲" : "絞り込みあり");
  push("正解数", entry.correctCount !== null ? `${entry.correctCount}問` : null);
  push("誤答数", entry.wrongCount !== null ? `${entry.wrongCount}問` : null);
  push("未回答・スキップ数", entry.skippedCount !== null ? `${entry.skippedCount}問` : null);
  // 【2026-09-06改訂・本人指示9：正解数バトルからポイント概念を撤廃】歌詞クイズ対戦の
  // 正解数バトル（battleRuleId === "classic"）だけは、上の「正解数」と同じ値を
  // 「スコア」欄に「◯点」として重複表示しない（ポイント/スコアという概念自体を
  // 見せないため）。他のモード・他のルールは従来どおり表示する。
  const isOnlineLyricsClassicEntry = entry.modeId === "onlineLyricsQuiz" && entry.details?.battleRuleId === "classic";
  if (!isOnlineLyricsClassicEntry) {
    push("スコア", entry.score !== null ? `${entry.score}点` : null);
  }
  push("平均回答時間", formatResponseSeconds(entry.averageResponseMs));

  const details = entry.details ?? {};
  push("ルール", BATTLE_RULE_LABELS[details.rule] ?? null);
  push(
    "対戦ルール",
    details.battleRuleId ? (LYRICS_BATTLE_RULE_LABELS[details.battleRuleId] ?? details.battleRuleId) : null
  );
  push("経過時間", details.totalElapsedMs !== undefined ? formatSecondsFromMs(details.totalElapsedMs) : null);
  push("到達した問題", details.failedAtQuestionNumber ? `${details.failedAtQuestionNumber}問目` : null);
  push("使用ヒント合計", details.totalHintsUsed !== undefined ? `${details.totalHintsUsed}回` : null);
  push(
    "平均ヒント段階",
    details.averageHintsUsed !== undefined ? `${details.averageHintsUsed.toFixed(1)}` : null
  );
  push("初手正解数", details.firstHintCorrectCount !== undefined ? `${details.firstHintCorrectCount}問` : null);
  push("新記録", details.isNewRecord ? "🎉 新記録" : null);
  // 【2026-09-15追加・本人指示】パーティー対戦の設定項目。
  if (entry.modeId === "partyBattle") {
    push("人数", details.playerCount ? `${details.playerCount}人` : null);
    push("出題タイプ", details.quizTypeLabel ?? null);
    push("選曲", details.songSourceLabel ?? null);
    push("回答方式", details.answerMethod === "voice" ? "音声回答" : details.answerMethod === "fourChoice" ? "4択回答" : null);
    push("お手つき", typeof details.otetsuki === "boolean" ? (details.otetsuki ? "あり" : "なし") : null);
    push("音声回答の制限時間", details.voiceStartTimeoutSec ? `${details.voiceStartTimeoutSec}秒` : null);
    push(
      "一瞬の設定",
      details.instantClipSec ? `${details.instantClipSec}秒×最大${details.instantMaxListens}回` : null
    );
    push("サドンデス", details.hadSuddenDeath ? `あり（${details.suddenDeathQuestionCount}問）` : "なし");
  }
  // 【2026-09-15追加・本人指示：一瞬バトルの結果／履歴データモデルを完成させる】
  // 順位判定に使った「正解した問題だけの再視聴合計」を、参考記録の「総再視聴回数」と
  // はっきり区別して見せる（本人指示：どちらがランキングに使われた値か分かるように）。
  push("正解した問題での再視聴合計（順位判定用）", details.correctOnlyReplaySum !== undefined ? `${details.correctOnlyReplaySum}回` : null);
  push("総再視聴回数（参考記録）", details.totalReplayCount !== undefined ? `${details.totalReplayCount}回` : null);

  if (details.participantCount) {
    push("参加人数", `${details.participantCount}人`);
    // 【2026-09-15追加・本人指示：プレイ履歴へ「途中退出」を保存する】自分の意思での
    // 途中離脱（isVoluntaryLeave）は、通信エラー等によるDNFとは別の文言で表示し、
    // 順位（myRankは常にnull）としては絶対に表示しない。
    push(
      "あなたの順位",
      details.isVoluntaryLeave
        ? "🚪 途中退出（順位対象外）"
        : details.isDnf
          ? "途中終了（DNF）"
          : details.myRank
            ? `${formatRank(details.myRank)}`
            : null
    );
    if (Array.isArray(details.standings)) {
      const standingsText = details.standings
        .map((standing) => {
          const name = standing.playerName ?? standing.displayName ?? "";
          if (standing.isDnf) return `${name}：DNF${standing.isYou ? "（あなた）" : ""}`;
          const rankText = standing.rank ? `${standing.rank}位` : "";
          // パーティー対戦は各自の得点も併記する（誰が何点だったかを見返せるように）
          const scoreText = typeof standing.score === "number" && entry.modeId === "partyBattle" ? `（${standing.score}pt）` : "";
          return `${rankText} ${name}${scoreText}${standing.isYou ? "（あなた）" : ""}`.trim();
        })
        .join(" / ");
      push("参加者・順位", standingsText);
    }
  }

  return fields;
}

// 統一タイムライン全体のサマリー（総プレイ回数・正答率が計算できる範囲での全体正答率）。
// correctCount・questionCountがnullの記録（DNF等）は正答率の計算から除外する。
export function computeUnifiedHistorySummary(entries) {
  const totalPlayCount = entries.length;
  const countable = entries.filter((entry) => entry.correctCount !== null && entry.questionCount !== null);
  const totalQuestionCount = countable.reduce((sum, entry) => sum + entry.questionCount, 0);
  const totalCorrectCount = countable.reduce((sum, entry) => sum + entry.correctCount, 0);
  const overallAccuracy = totalQuestionCount > 0 ? totalCorrectCount / totalQuestionCount : null;
  return { totalPlayCount, totalQuestionCount, overallAccuracy };
}
