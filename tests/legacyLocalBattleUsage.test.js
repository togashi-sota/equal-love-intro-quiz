// 【v455 games4・依頼 A§4】入口が無い旧ローカル対戦（対戦コード・結果コードの方式。js/localBattle*.js）の
// 「今も使われている所」と「使われていない所」を固定するテスト。
// 旧モードは 2026-09-15 に「1台で対戦」（js/partyBattle*.js）へ置き換え、ホームからは開けない。
// ただし、次の3つは今のゲームが使っているため、旧モードを整理するときも消してはいけない：
//   1. js/localBattle.js の buildBattleQuestions・validateBattleConfig・PENALTY_SECONDS_VALUES
//      … オンライン対戦（タイムアタック。js/battleModes/timeAttackBattleMode.js）の出題・設定の点検。
//        出題が1問でも変わると、版の違う端末どうしで問題がずれる（js/onlineBattleQuizCatalog.js のコメント）。
//   2. js/localBattleResult.js の computeNormalFinalRecordMs … オンライン対戦の記録の計算（js/onlineBattleScreen.js ほか）。
//   3. js/localBattleScreen.js の QUESTION_COUNT_LABELS・CATEGORY_LABELS … オンラインの歌詞・一瞬（協力）の設定の表示。
// 過去の記録（プレイ履歴の modeId "localBattle"）は js/playHistory.js だけで表示する（旧モードのファイルは要らない）。
import { assertEqual } from "./test-utils.js";
import { buildBattleQuestions, validateBattleConfig, PENALTY_SECONDS_VALUES } from "../js/localBattle.js";
import { computeNormalFinalRecordMs } from "../js/localBattleResult.js";
import { QUESTION_COUNT_LABELS, CATEGORY_LABELS } from "../js/localBattleScreen.js";
import { isPartyHistoryEntry, displayHistoryModeLabel, HISTORY_FILTER_ORDER_PARTY, filterPartyHistoryEntries } from "../js/playHistory.js";

const fetchText = async (file) => (await fetch(file, { cache: "no-store" })).text();

export async function runLegacyLocalBattleUsageTests() {
  // ===== 1. 入口が無いこと（ホーム・ゲームの一覧・ガイド・アプリ内の質問のガイドから開けない） =====
  const special = await fetchText("./js/specialModesScreen.js");
  assertEqual(/id:\s*"localBattle"/.test(special), false, "旧ローカル対戦：ゲームの一覧（specialModesScreen.js）にカードが無い");
  const home = await fetchText("./js/homeScreen.js");
  assertEqual(/value:\s*"localBattle"/.test(home), false, "旧ローカル対戦：ホームのボタン（homeScreen.js）から開かない");
  for (const file of ["./js/data/guideContent.js", "./js/data/qaAppGuide.js"]) {
    const text = await fetchText(file);
    assertEqual(/mode:\s*"localBattle"/.test(text), false, `旧ローカル対戦：${file} の［開く］から開かない`);
  }
  // URL の決まった引数（?calltext 等）で旧モードを開く道は無い
  const main = await fetchText("./js/main.js");
  assertEqual(/params\.get\("(battle|code|localBattle)"\)/.test(main), false, "旧ローカル対戦：URL の引数から開く道が無い");

  // ===== 2. 今のゲームが使っている部品（消してはいけない） =====
  assertEqual(typeof buildBattleQuestions, "function", "localBattle.js の buildBattleQuestions はオンライン対戦が使う");
  assertEqual(typeof validateBattleConfig, "function", "localBattle.js の validateBattleConfig はオンライン対戦が使う");
  assertEqual(Array.isArray(PENALTY_SECONDS_VALUES), true, "localBattle.js の PENALTY_SECONDS_VALUES はオンライン対戦が使う");
  assertEqual(typeof computeNormalFinalRecordMs, "function", "localBattleResult.js の computeNormalFinalRecordMs はオンライン対戦が使う");
  assertEqual(QUESTION_COUNT_LABELS["10"], "10問", "localBattleScreen.js の QUESTION_COUNT_LABELS はオンラインの歌詞・一瞬（協力）が使う");
  assertEqual(CATEGORY_LABELS.all, "全曲", "localBattleScreen.js の CATEGORY_LABELS はオンラインの一瞬（協力）が使う");
  const timeAttackBattle = await fetchText("./js/battleModes/timeAttackBattleMode.js");
  assertEqual(/from "\.\.\/localBattle\.js"/.test(timeAttackBattle), true, "オンラインのタイムアタック対戦は localBattle.js を読む（整理のときに一緒に移すこと）");
  const onlineBattle = await fetchText("./js/onlineBattleScreen.js");
  assertEqual(/from "\.\/localBattleResult\.js"/.test(onlineBattle), true, "オンライン対戦の画面は localBattleResult.js を読む");
  for (const file of ["./js/onlineLyricsQuizBattleScreen.js", "./js/onlineInstantCoopBattleScreen.js"]) {
    const text = await fetchText(file);
    assertEqual(/from "\.\/localBattleScreen\.js"/.test(text), true, `${file} は localBattleScreen.js の表示名を読む`);
  }

  // 同じ設定なら、同じ問題が出る（オンライン対戦の端末どうしで問題がずれないための前提）
  {
    const config = { seed: 12345, questionCountValue: "5", categoryFilterValue: "all", reserveCount: 2 };
    const ids = (qs) => qs.map((q) => `${q.song.id}:${q.choices.map((c) => c.id).join(",")}`).join("|");
    const first = buildBattleQuestions(config);
    const second = buildBattleQuestions(config);
    assertEqual(first.length >= 5, true, "buildBattleQuestions：5問（＋予備）を作る");
    assertEqual(ids(first), ids(second), "buildBattleQuestions：同じ種なら同じ問題・同じ選択肢の並び");
  }

  // ===== 3. 過去の記録（旧ローカル対戦の履歴）は、旧モードのファイル無しで表示できる =====
  const oldEntry = { id: "old-1", modeId: "localBattle", playedAt: "2026-09-01T00:00:00.000Z", details: {} };
  assertEqual(isPartyHistoryEntry(oldEntry), true, "旧ローカル対戦の記録は「パーティー」タブに入る");
  assertEqual(HISTORY_FILTER_ORDER_PARTY.includes("localBattle"), true, "「旧1台対戦」の絞り込みが残っている");
  assertEqual(filterPartyHistoryEntries([oldEntry], "localBattle").length, 1, "「旧1台対戦」で絞り込むと過去の記録が出る");
  assertEqual(typeof displayHistoryModeLabel(oldEntry), "string", "旧ローカル対戦の記録に表示名が付く");
}
