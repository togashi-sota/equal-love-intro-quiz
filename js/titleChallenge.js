// 称号への導線（v472 titles・本人の依頼 2026-12-28 §6〜§9）のうち、DOM を使わない部分。
//   ・ゲームモードごとに「そのモードで取れる称号」の一覧（設定画面の右上の［称号 n/m］の数はここから数える）
//   ・［この称号に挑戦する］で設定画面に入れる値（プリセット）と、今の設定がその称号の条件に合っているかの確かめ
//   ・いま挑戦している称号（端末のメモリだけ。保存しない）と、結果画面に出す「取れなかった理由」
// 画面の部品（ボタン・シート・挑戦中の帯）は js/titleGuide.js。
//
// 【決まり】
// ・称号の数は js/achievementDefinitions.js の ACHIEVEMENTS から数える（固定の数を書かない）。下の一覧にある id が
//   ACHIEVEMENTS に無ければ数えない（将来 id を消しても画面が壊れない）。
// ・判定そのもの（取れるかどうか）は今までどおり js/achievementEvaluation.js だけが決める。ここは「挑戦の案内」に使う
//   目安の確かめだけで、ここで称号を付与することは無い。
// ・複数のプレイの積み重ねが要る称号（＝LOVEマスター・＝LOVE完全制覇）は1回のゲームで挑戦できないので、
//   プリセットを持たない（一覧の進み具合のチェックリストへ案内する）。
import { ACHIEVEMENTS } from "./achievementDefinitions.js";
import {
  getInstantChallengeTitleCondition,
  listInstantChallengeShortfalls,
  INSTANT_SHORTFALL_TEXT,
  listQuizTitleShortfalls,
  QUIZ_SHORTFALL_TEXT,
} from "./achievementEvaluation.js";

const INTRO_TITLE_IDS = ["intro_beginner", "intro_challenger", "intro_ace", "no_miss_master", "lightning_fast"];
const OUTRO_TITLE_IDS = ["outro_beginner", "outro_challenger", "outro_ace", "outro_master", "complete_finale"];
const SHUFFLE_TITLE_IDS = ["shuffle_beginner", "shuffle_challenger", "shuffle_ace", "full_chorus_master", "melody_ace"];
const LYRIC_TITLE_IDS = ["lyric_beginner", "lyric_challenger", "lyric_ace", "song_master", "lyric_master"];
const INSTANT_TITLE_IDS = ["instant_beginner", "instant_challenger", "instant_ace", "instant_master", "instant_flash_answer"];

// 設定画面（モード）ごとの称号。どれも js/achievementEvaluation.js の modeId の判定と同じ範囲：
//   イントロクイズ（modeId intro）とタイムアタックのイントロ（timeAttack）は、成長段階・イントロマスター・電光石火
//   タイムアタックのランダム再生（timeAttackRandomPlayback）は、シャッフル系の成長段階だけ（マスター・絶対音感は単体のランダム再生だけ）
//   タイムアタックのアウトロ（timeAttackOutro）は、アウトロ系の成長段階・アウトロマスター・完全終曲
// オンライン対戦・ローカル対戦・パーティー対戦・苦手曲・オリジナル問題は、称号の判定をしない（どのファイルも判定を呼ばない）。
export const MODE_TITLE_GROUPS = Object.freeze({
  intro: Object.freeze({ label: "イントロクイズ", icon: "🎧", ids: INTRO_TITLE_IDS }),
  outroQuiz: Object.freeze({ label: "アウトロクイズ", icon: "🎬", ids: OUTRO_TITLE_IDS }),
  randomPlayback: Object.freeze({ label: "ランダム再生クイズ", icon: "🔀", ids: SHUFFLE_TITLE_IDS }),
  lyricsQuiz: Object.freeze({ label: "歌詞クイズ", icon: "🎤", ids: LYRIC_TITLE_IDS }),
  instantChallenge: Object.freeze({ label: "一瞬チャレンジ", icon: "⚡", ids: INSTANT_TITLE_IDS }),
  timeAttackIntro: Object.freeze({ label: "タイムアタック（イントロ）", icon: "⏱", ids: INTRO_TITLE_IDS }),
  timeAttackRandomPlayback: Object.freeze({ label: "タイムアタック（ランダム再生）", icon: "⏱", ids: SHUFFLE_TITLE_IDS.slice(0, 3) }),
  timeAttackOutro: Object.freeze({ label: "タイムアタック（アウトロ）", icon: "⏱", ids: OUTRO_TITLE_IDS }),
});

// 【v474 titles・本人の依頼 2027-01-01 §2】そのゲームの称号の一覧の上に出す、称号どうしの違いの説明（1〜2文）。
// 一瞬チャレンジだけ、段階（ビギナー〜マスター）と別の挑戦（即聞即答）が並ぶので、目的の違いを先に書く。
export const MODE_TITLE_GROUP_NOTES = Object.freeze({
  instantChallenge:
    "ビギナー→チャレンジャー→エース→マスターは、再生を短く・条件を厳しくしていく段階です（エース・マスターは10択・全曲。マスターは聞き直しもなし）。即聞即答は、全曲検索で曲名を思い出して答える別の挑戦です。",
});

// 【v475 titles・本人の依頼 2027-01-02 §2】そのゲームの称号の中の「最高の目標」（一覧での見せ方だけ）。
// 一瞬マスターは今までどおり「マスター称号」の欄に置いたまま、一瞬チャレンジの一覧（［称号 n/m］から開く一覧・
// 全称号一覧のステップアップの一瞬チャレンジ系の行）でも、段階のいちばん上だと分かる札を付ける。
// 【決まり】新しい称号 id は作らない。ここにある id は MODE_TITLE_GROUPS の ids にすでにあるものだけで、
// ［称号 n/m］の数（countModeTitles）・判定・取得日には関わらない（札を付けるだけ）。
export const MODE_TITLE_TOP_GOALS = Object.freeze({
  instantChallenge: Object.freeze({ id: "instant_master", label: "🏆 一瞬チャレンジの最高の目標" }),
});

// そのゲームの「最高の目標」（無ければ null。id がそのゲームの称号の一覧に無いときも null＝札を付けない）
export function getModeTitleTopGoal(groupKey) {
  const goal = MODE_TITLE_TOP_GOALS[groupKey];
  return goal && getModeTitleIds(groupKey).includes(goal.id) ? goal : null;
}

// 称号 id が、どれかのゲームの「最高の目標」なら、その札の文（全称号一覧のマスター称号の欄で使う）
export function findTopGoalLabel(achievementId) {
  const groupKey = Object.keys(MODE_TITLE_TOP_GOALS).find((key) => getModeTitleTopGoal(key)?.id === achievementId);
  return groupKey ? MODE_TITLE_TOP_GOALS[groupKey].label : null;
}

// タイムアタックは出題タイプ（time-attack-variant）で取れる称号が変わる
export function resolveTimeAttackGroupKey(variantValue) {
  if (variantValue === "randomPlayback") return "timeAttackRandomPlayback";
  if (variantValue === "outro") return "timeAttackOutro";
  return "timeAttackIntro";
}

const KNOWN_IDS = new Set(ACHIEVEMENTS.map((achievement) => achievement.id));

// そのモードの称号 id（ACHIEVEMENTS に実在するものだけ）
export function getModeTitleIds(groupKey) {
  const group = MODE_TITLE_GROUPS[groupKey];
  return group ? group.ids.filter((id) => KNOWN_IDS.has(id)) : [];
}

// ［称号 n/m］の n と m
export function countModeTitles(groupKey, unlockedIdSet) {
  const ids = getModeTitleIds(groupKey);
  return { unlocked: ids.filter((id) => unlockedIdSet.has(id)).length, total: ids.length };
}

// ===== ［この称号に挑戦する］のプリセット =====
// screenKey：開く設定画面（main.js が画面を開く）
// fields：その画面のラジオの name → 値（入れるだけ。［開始する］は利用者が押す）
// needs：今の設定がその称号の条件に合っているかの確かめに使う「最低限の条件」
//   minCount（数）／countAll（出題数が全曲）／categoryAll（カテゴリが全曲）／answerPoolAll（歌詞クイズの全曲検索）
//   instant（一瞬チャレンジ：js/achievementEvaluation.js の条件をそのまま使う）
// note：設定では選べない条件（ミスなし・平均1.7秒以内・やり直しなし など）の短い説明
const COUNT_PRESET = (count) => ({ minCount: count });
const FULL_PRESET = { countAll: true, categoryAll: true };

function introLikePreset(screenKey, countName, tierId) {
  const tier = {
    intro_beginner: 5, intro_challenger: 10, intro_ace: 20,
    outro_beginner: 5, outro_challenger: 10, outro_ace: 20,
    shuffle_beginner: 5, shuffle_challenger: 10, shuffle_ace: 20,
    lyric_beginner: 5, lyric_challenger: 10, lyric_ace: 20,
  }[tierId];
  if (tier) {
    return { screenKey, fields: { [countName]: String(tier) }, needs: COUNT_PRESET(tier), note: "1問でも間違える・スキップすると対象外" };
  }
  return null;
}

const INSTANT_FIELD = {
  duration: "instant-challenge-play-duration",
  pool: "instant-challenge-answer-pool-size",
  count: "instant-challenge-question-count",
  category: "instant-challenge-category-filter",
};

// 称号 id → { [groupKey]: プリセット }。挑戦はそのモードの設定画面で行う（タイムアタックの画面から押したら、
// タイムアタックの設定に入れる）。全称号一覧から押したときは、最初に書いたモード（DEFAULT_GROUP_BY_ID）を使う。
export function buildTitleChallengePreset(achievementId, groupKey) {
  // そのモードで取れない称号には、プリセットを作らない（別のモードの設定を入れてしまわないため）
  if (!MODE_TITLE_GROUPS[groupKey]?.ids.includes(achievementId)) return null;
  switch (groupKey) {
    case "intro":
    case "timeAttackIntro": {
      const isTa = groupKey === "timeAttackIntro";
      const screenKey = isTa ? "timeAttackSetup" : "gameHub";
      const countName = isTa ? "time-attack-question-count" : "question-count";
      const categoryName = isTa ? "time-attack-category-filter" : "category-filter";
      const extra = isTa ? { "time-attack-variant": "intro" } : {};
      const tier = introLikePreset(screenKey, countName, achievementId);
      if (tier) return { ...tier, fields: { ...extra, ...tier.fields } };
      if (achievementId === "no_miss_master" || achievementId === "lightning_fast") {
        return {
          screenKey,
          fields: { ...extra, [countName]: "all", [categoryName]: "all" },
          needs: FULL_PRESET,
          note: achievementId === "lightning_fast" ? "全問ノーミスで、平均回答1.7秒以内" : "全問ノーミス（誤答・スキップなし）",
        };
      }
      return null;
    }
    case "timeAttackRandomPlayback": {
      const tier = introLikePreset("timeAttackSetup", "time-attack-question-count", achievementId);
      return tier ? { ...tier, fields: { "time-attack-variant": "randomPlayback", ...tier.fields } } : null;
    }
    case "outroQuiz":
    case "timeAttackOutro": {
      const isTa = groupKey === "timeAttackOutro";
      const screenKey = isTa ? "timeAttackSetup" : "outroQuizSetup";
      const countName = isTa ? "time-attack-question-count" : "outro-quiz-question-count";
      const categoryName = isTa ? "time-attack-category-filter" : "outro-quiz-category-filter";
      const extra = isTa ? { "time-attack-variant": "outro" } : {};
      const tier = introLikePreset(screenKey, countName, achievementId);
      if (tier) return { ...tier, fields: { ...extra, ...tier.fields } };
      if (achievementId === "outro_master" || achievementId === "complete_finale") {
        return { screenKey, fields: { ...extra, [countName]: "all", [categoryName]: "all" }, needs: FULL_PRESET, note: "全問ノーミス（誤答・スキップなし）" };
      }
      return null;
    }
    case "randomPlayback": {
      const tier = introLikePreset("randomPlaybackSetup", "random-playback-question-count", achievementId);
      if (tier) return tier;
      if (achievementId === "full_chorus_master" || achievementId === "melody_ace") {
        return {
          screenKey: "randomPlaybackSetup",
          fields: { "random-playback-question-count": "all", "random-playback-category-filter": "all" },
          needs: FULL_PRESET,
          note: achievementId === "melody_ace" ? "全問ノーミスで、平均回答1.7秒以内" : "全問ノーミス（誤答・スキップなし）",
        };
      }
      return null;
    }
    case "lyricsQuiz": {
      const tier = introLikePreset("lyricsQuizSetup", "lyrics-quiz-question-count", achievementId);
      if (tier) return { ...tier, note: "1問でも間違える・スキップすると対象外（回答方式は自由）" };
      if (achievementId === "song_master" || achievementId === "lyric_master") {
        return {
          screenKey: "lyricsQuizSetup",
          fields: { "lyrics-quiz-question-count": "all", "lyrics-quiz-category-filter": "all", "lyrics-quiz-answer-pool-size": "all" },
          needs: { ...FULL_PRESET, answerPoolAll: true },
          note: achievementId === "lyric_master" ? "全問ノーミスで、全問ヒント1のまま正解" : "全問ノーミス（誤答・スキップなし）",
        };
      }
      return null;
    }
    case "instantChallenge": {
      const condition = getInstantChallengeTitleCondition(achievementId);
      if (!condition) return null;
      const presets = {
        instant_beginner: { [INSTANT_FIELD.duration]: "1.5", [INSTANT_FIELD.pool]: "4", [INSTANT_FIELD.count]: "3" },
        instant_challenger: { [INSTANT_FIELD.duration]: "1", [INSTANT_FIELD.pool]: "4", [INSTANT_FIELD.count]: "5" },
        instant_ace: { [INSTANT_FIELD.duration]: "0.5", [INSTANT_FIELD.pool]: "10", [INSTANT_FIELD.count]: "10", [INSTANT_FIELD.category]: "all" },
        // 【v474 titles・§1・§5】一瞬マスターは一瞬エースと同じ設定（0.5秒・10択・10問・全曲）。違いは遊び方（聞き直し0回）だけ
        instant_master: { [INSTANT_FIELD.duration]: "0.5", [INSTANT_FIELD.pool]: "10", [INSTANT_FIELD.count]: "10", [INSTANT_FIELD.category]: "all" },
        instant_flash_answer: { [INSTANT_FIELD.duration]: "0.5", [INSTANT_FIELD.pool]: "all", [INSTANT_FIELD.count]: "10" },
      };
      const notes = {
        instant_beginner: "全問正解（「もう一度聞く」は何回でも可）",
        instant_challenger: "全問正解（「もう一度聞く」は何回でも可）",
        // 【v474 titles・§2】5つの違いが分かる言い方にそろえる（「もう一度聞く」「やり直す」の回数は条件の一覧に並ぶ）
        instant_ace: "全問正解（「もう一度聞く」は使ってよい。聞き直しなしなら一瞬マスター）",
        instant_master: "全問正解（一瞬エースの条件＋聞き直しなし。一瞬チャレンジの段階の最後）",
        instant_flash_answer: "全曲検索で挑む、段階とは別の挑戦。全問正解（出題範囲の全曲の音源が必要）",
      };
      return { screenKey: "instantChallengeSetup", fields: presets[achievementId], needs: { instant: condition }, note: notes[achievementId] };
    }
    default:
      return null;
  }
}

// 全称号一覧から挑戦するときに使うモード（その称号が最初に属するモード）
export function resolveDefaultTitleGroup(achievementId) {
  for (const key of ["intro", "outroQuiz", "randomPlayback", "lyricsQuiz", "instantChallenge"]) {
    if (MODE_TITLE_GROUPS[key].ids.includes(achievementId)) return key;
  }
  return null;
}

// 条件の短い一覧（挑戦中の帯・次の目標に出す）。例：「0.5秒・10択・10問以上・出題範囲は全曲」
export function summarizeTitleChallenge(achievementId, groupKey) {
  const preset = buildTitleChallengePreset(achievementId, groupKey);
  if (!preset) return null;
  const parts = [];
  const needs = preset.needs;
  if (needs.instant) {
    const c = needs.instant;
    // 0.5秒は一番短い選択肢なので「以下」を付けない
    parts.push(c.maxPlayDurationSec <= 0.5 ? "0.5秒" : `${c.maxPlayDurationSec}秒以下`);
    // 【v473 titles・§3】回答方式が決まっている称号（一瞬エース＝10択だけ）は「以上」を付けない
    parts.push(
      c.answerPoolValues
        ? c.answerPoolValues.map((value) => (value === "all" ? "全曲検索" : `${value}択`)).join("・")
        : c.minAnswerPoolRank === Number.POSITIVE_INFINITY
          ? "全曲検索"
          : `${c.minAnswerPoolRank}択以上`
    );
    parts.push(`${c.minQuestionCount}問以上`);
    if (c.requiresFullCatalog) parts.push("出題範囲は全曲");
    // 【v474 titles・§5】遊び方の条件も、始める前に読めるように並べる（一瞬マスターは両方0回、即聞即答は聞き直し0回）
    if (c.requiresNoReplay) parts.push("もう一度聞く 0回");
    if (c.maxRestartCount === 0) parts.push("やり直す 0回");
  } else {
    if (needs.minCount) parts.push(`${needs.minCount}問以上`);
    if (needs.countAll) parts.push("出題数 全曲");
    if (needs.categoryAll) parts.push("カテゴリ 全曲");
    if (needs.answerPoolAll) parts.push("回答方式 全曲検索");
  }
  return { conditions: parts.join("・"), note: preset.note, playRules: describeInstantPlayRules(needs.instant) };
}

// 【v474 titles・本人の依頼 2027-01-01 §5】ゲーム中の操作で失う条件（「もう一度聞く」・［やり直す］）を、
// 挑戦の帯に別の1行で出すための文。設定では選べず、遊んでいる途中で押すと取れなくなる条件だけを書く。
// 条件が無い称号（ビギナー・チャレンジャー・一瞬チャレンジ以外）は null（帯は今までどおり）。
export function describeInstantPlayRules(condition) {
  if (!condition) return null;
  const rules = [];
  if (condition.requiresNoReplay) rules.push("「もう一度聞く」0回");
  if (condition.maxRestartCount === 0) rules.push("［やり直す］0回");
  if (rules.length === 0) return null;
  return `遊び方の条件：${rules.join("・")}（1回でも押すと、この回は取れません）`;
}

// 今の設定（name → 値を返す関数）が、その称号の「設定で選べる条件」に合っているか。
// 戻り値：理由の文の配列（空なら合っている）。遊ぶ前なので、全問正解・やり直しなどは確かめない。
// audio：{ playableSongCount, catalogSongCount }（一瞬チャレンジの全曲の音源。分からなければ null＝確かめない）
export function checkSettingsForTitle(achievementId, groupKey, readValue, audio = null) {
  const preset = buildTitleChallengePreset(achievementId, groupKey);
  if (!preset) return [];
  const needs = preset.needs;
  if (needs.instant) {
    const run = {
      playDurationValue: readValue(INSTANT_FIELD.duration),
      answerPoolSizeValue: readValue(INSTANT_FIELD.pool),
      questionCount: Number(readValue(INSTANT_FIELD.count)),
      categoryFilterValue: readValue(INSTANT_FIELD.category),
      playableSongCount: audio ? audio.playableSongCount : Number.POSITIVE_INFINITY,
      catalogSongCount: audio ? audio.catalogSongCount : 1,
    };
    return listInstantChallengeShortfalls(needs.instant, run, { checkPlay: false }).map((key) => INSTANT_SHORTFALL_TEXT[key]);
  }
  const reasons = [];
  const countName = Object.keys(preset.fields).find((name) => name.endsWith("question-count"));
  const categoryName = Object.keys(preset.fields).find((name) => name.endsWith("category-filter")) ??
    countName?.replace("question-count", "category-filter");
  const count = countName ? readValue(countName) : null;
  if (needs.minCount && !(count === "all" || Number(count) >= needs.minCount)) reasons.push("必要な問題数に達していない");
  if (needs.countAll && count !== "all") reasons.push("出題数が全曲ではない");
  if (needs.categoryAll && categoryName && readValue(categoryName) !== "all") reasons.push("カテゴリが全曲ではない");
  if (needs.answerPoolAll && readValue("lyrics-quiz-answer-pool-size") !== "all") reasons.push("回答方式が全曲検索ではない");
  const variant = preset.fields["time-attack-variant"];
  if (variant && readValue("time-attack-variant") !== variant) reasons.push("出題タイプが違う");
  return reasons;
}

// 「次の目標」：そのモードの称号のうち、まだ取っていない最初の1つ（すべて取得済みなら null）
export function findNextTitleGoal(groupKey, unlockedIdSet) {
  return getModeTitleIds(groupKey).find((id) => !unlockedIdSet.has(id) && buildTitleChallengePreset(id, groupKey)) ?? null;
}

// ===== いま挑戦している称号（端末のメモリだけ） =====
let activeChallenge = null; // { achievementId, groupKey }

export function setActiveTitleChallenge(achievementId, groupKey) {
  activeChallenge = buildTitleChallengePreset(achievementId, groupKey) ? { achievementId, groupKey } : null;
  return activeChallenge;
}
export function getActiveTitleChallenge() {
  return activeChallenge;
}
export function clearActiveTitleChallenge() {
  activeChallenge = null;
}

// 一瞬チャレンジの結果画面：挑戦中の称号が一瞬チャレンジのもので、この回で条件に届かなかったときだけ、短い理由の文を返す。
// 届いた（または挑戦中でない）ときは null（新しい称号の演出は既存の仕組みが出す。通常のプレイでは何も足さない）。
export function describeInstantChallengeOutcome(run, challenge = activeChallenge) {
  if (!challenge || challenge.groupKey !== "instantChallenge") return null;
  const condition = getInstantChallengeTitleCondition(challenge.achievementId);
  if (!condition) return null;
  const reasons = listInstantChallengeShortfalls(condition, {
    ...run,
    restartCount: run.restartCount ?? Number.POSITIVE_INFINITY,
  });
  if (reasons.length === 0) return null;
  const name = ACHIEVEMENTS.find((achievement) => achievement.id === challenge.achievementId)?.name ?? challenge.achievementId;
  return `挑戦中の「${name}」は、今回は条件に届きませんでした：${reasons.map((key) => INSTANT_SHORTFALL_TEXT[key]).join("・")}`;
}

// 【v475 titles・本人の依頼 2027-01-02 §3／v475b titles・本人の依頼 2027-01-02 §4】ゲーム中の操作で条件を外れたときの小さな状態表示
// （一瞬チャレンジの問題画面の上の行）。文は「この回は○○対象外」の1行だけ。
// 出すのは「一瞬チャレンジの称号に［この称号に挑戦する］から挑戦している回で、遊んでいる途中の操作で、その称号の条件を外れた」ときだけ。
//   ・「途中の操作」は2つ：「もう一度聞く」（条件 requiresNoReplay）と、問題画面の［戻る］→［やり直す］（条件 maxRestartCount）
//   ・どの称号が対象かは、条件の表（js/achievementEvaluation.js の INSTANT_CHALLENGE_TITLE_CONDITIONS）から決める。
//     いまの条件では 一瞬エース（やり直し0回）・一瞬マスター（やり直し0回＋聞き直し0回）・即聞即答（聞き直し0回）。
//     一瞬ビギナー・一瞬チャレンジャーはどちらの操作でも外れないので、何も出さない
//   ・外れたかどうかは、判定と同じ関数（listInstantChallengeShortfalls）に同じ形の材料を渡し、"restart"・"replay" の理由が出たかで決める
//     （表示の決まりを別に書かないので、判定と必ず一致する。判定そのものは変えない）
//   ・ふだんのプレイ（挑戦していない回）・ほかのゲームの称号に挑戦中・苦手曲やオリジナル問題の一瞬（練習で判定しない）・
//     その称号を取得済みのときは null（何も出さない）
//   ・確認のダイアログは出さない（押した瞬間に音を出す・やり直すのは今までどおり。表示はボタンを動かさない）
//   run：{ replayCount（この回の「もう一度聞く」の合計）, restartCount（この挑戦の［やり直す］の回数）,
//          practiceModeId（練習の入口なら文字列）, isUnlocked（その称号を取得済みか） }
// 材料が欠けているとき（数が分からない）は「外れた」と言わない（分からないことを対象外と出さない）。
const IN_PLAY_SHORTFALL_KEYS = Object.freeze(["restart", "replay"]);

// いまの挑戦の称号の条件のうち、ゲーム中の操作で外れるもの（やり直しの上限か、聞き直し0回）を持つ条件。無ければ null
function getInPlayTitleCondition(challenge) {
  if (!challenge || challenge.groupKey !== "instantChallenge") return null;
  const condition = getInstantChallengeTitleCondition(challenge.achievementId);
  if (!condition) return null;
  return condition.maxRestartCount !== null || condition.requiresNoReplay ? condition : null;
}

// いまの挑戦が「途中の操作で外れる状態表示」の対象か（対象でないときは、取得済みかを読みに行かずに済ませるため）
export function isReplayStatusChallenge(challenge = activeChallenge) {
  return Boolean(getInPlayTitleCondition(challenge));
}

// この回の途中の操作で外れた理由の鍵（"restart"・"replay"）。外れていなければ空の配列
export function listInPlayChallengeShortfalls(run, challenge = activeChallenge) {
  const condition = getInPlayTitleCondition(challenge);
  if (!condition || !run) return [];
  const replayCount = Number(run.replayCount);
  const restartCount = Number(run.restartCount);
  // 結果画面で判定に渡すのと同じ意味の材料：noReplayUsed は「この回のどの問題でも聞き直していない」、restartCount は［やり直す］の回数。
  // 全問正解・最後まで遊んだことは、まだ分からないので「満たした」ことにして、途中の操作の理由だけを取り出す
  const reasons = listInstantChallengeShortfalls(condition, {
    isCleared: true,
    completed: true,
    noReplayUsed: !(replayCount > 0),
    restartCount: Number.isFinite(restartCount) ? restartCount : 0,
  });
  return reasons.filter((key) => IN_PLAY_SHORTFALL_KEYS.includes(key));
}

export function describeReplayChallengeStatus(run, challenge = activeChallenge) {
  if (!isReplayStatusChallenge(challenge)) return null;
  if (!run || run.practiceModeId || run.isUnlocked) return null;
  if (listInPlayChallengeShortfalls(run, challenge).length === 0) return null;
  const name = ACHIEVEMENTS.find((achievement) => achievement.id === challenge.achievementId)?.name ?? challenge.achievementId;
  // SE（幅320）でも［設定に戻る］の右の1行に収まる長さにする（「の」を入れると末尾が切れた：v475 の撮影で確認）。
  // 聞き直し・やり直しのどちらで外れても同じ文（理由は結果画面の1行に出る：describeInstantChallengeOutcome）
  return `この回は${name}対象外`;
}

// 【v473 titles・本人の依頼 2026-12-31 §6】一瞬チャレンジ以外のゲームの結果画面：［この称号に挑戦する］から来た回で、
// 挑戦中の称号に届かなかったときだけ、短い理由の文を返す（ふだんのプレイ・届いたとき・別のゲームの称号に挑戦中のときは null）。
//   result：js/achievementEvaluation.js の normalizeQuizClearResult() の形（そのモードが称号の判定に使ったもの）
//   audioErrorBlocked：音源を再生できずにとばした問題があり、記録・称号に入れない回
// 挑戦中のまとまり（groupKey）と、遊んだモード（result.modeId）が合うときだけ出す（タイムアタックの画面から挑戦したら、タイムアタックの結果だけ）。
const GROUP_KEYS_BY_RESULT_MODE_ID = Object.freeze({
  intro: ["intro"],
  timeAttack: ["timeAttackIntro"],
  outroQuiz: ["outroQuiz"],
  timeAttackOutro: ["timeAttackOutro"],
  randomPlayback: ["randomPlayback"],
  timeAttackRandomPlayback: ["timeAttackRandomPlayback"],
  lyricsQuiz: ["lyricsQuiz"],
});

export function describeQuizTitleChallengeOutcome(result, { audioErrorBlocked = false } = {}, challenge = activeChallenge) {
  if (!challenge || !result) return null;
  if (!GROUP_KEYS_BY_RESULT_MODE_ID[result.modeId]?.includes(challenge.groupKey)) return null;
  const reasons = listQuizTitleShortfalls(challenge.achievementId, result, { audioErrorBlocked });
  if (!reasons || reasons.length === 0) return null;
  const name = ACHIEVEMENTS.find((achievement) => achievement.id === challenge.achievementId)?.name ?? challenge.achievementId;
  return `挑戦中の「${name}」は、今回は条件に届きませんでした：${reasons.map((key) => QUIZ_SHORTFALL_TEXT[key]).join("・")}`;
}
