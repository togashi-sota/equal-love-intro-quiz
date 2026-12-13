// 【2026-12-14 v446 qa2 新設】質問AI：アプリの使い方の機能データの索引（js/data/qaFeatureIndex.js・js/qaFeatureFacts.js）のテスト。
// 1) 索引の形（id が重ならない・画面がある・根拠のファイルがある）
// 2) 画面の文字が今も残っているか（check）。画面の文字が変わったらここが落ちる → 索引の答えも直す
// 3) どの事実も、自分の言葉（画面の名前＋事実の言葉の組の最初の言い方）で聞くと、その事実が選ばれる（言葉の組が別の事実と重なっていない）
// 4) 曲・メンバーの事実の質問・名前の入った質問には使わない。答えの形（開くボタン・根拠）
import { QA_FEATURE_SCREENS, QA_FEATURE_FACTS } from "../js/data/qaFeatureIndex.js";
import { matchFeatureFact, answerFeatureFact } from "../js/qaFeatureFacts.js";
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { isValidQaAction } from "../js/qaActions.js";
import { normalizeKanaQuestion } from "../js/qaParaphrase.js";
import { assertEqual } from "./test-utils.js";

async function fetchText(path) {
  const response = await fetch(path, { cache: "no-store" });
  return response.ok ? response.text() : null;
}
const firstWay = (group) => group.replace(/^!/, "").split("|")[0].replace(/[()?\\]/g, "").replace(/\.\{.*?\}/g, "");

export async function runQaFeatureIndexTests() {
  const screenIds = new Set(QA_FEATURE_SCREENS.map((screen) => screen.id));
  const factIds = QA_FEATURE_FACTS.map((fact) => fact.id);
  assertEqual(factIds.length, new Set(factIds).size, "機能の索引：事実の id が重ならない");
  assertEqual(QA_FEATURE_FACTS.filter((fact) => !screenIds.has(fact.screen)).map((fact) => fact.id), [], "機能の索引：事実の画面がどれも SCREENS にある");
  assertEqual(QA_FEATURE_SCREENS.filter((screen) => !screen.name || !screen.aliases?.length || !screen.can || !screen.steps?.length).map((screen) => screen.id), [], "機能の索引：画面ごとに名前・別名・できること・行き方がある");
  // 2) 根拠のファイルと画面の文字
  const cache = new Map();
  const read = async (file) => {
    if (!cache.has(file)) cache.set(file, await fetchText(`./${file}`));
    return cache.get(file);
  };
  const broken = [];
  for (const row of [...QA_FEATURE_SCREENS, ...QA_FEATURE_FACTS]) {
    for (const check of row.check ?? []) {
      const text = await read(check.file);
      if (text === null || !text.includes(check.text)) broken.push(`${row.id}：${check.file} に「${check.text}」が無い`);
    }
    for (const file of row.src ?? []) if ((await read(file)) === null) broken.push(`${row.id}：根拠のファイル ${file} が無い`);
  }
  assertEqual(broken, [], "機能の索引：画面の文字・根拠のファイルが今のコードにある（ずれたら索引を直す）");
  // 3) 自分の言葉で聞くと、その事実が選ばれる
  const byId = new Map(QA_FEATURE_SCREENS.map((screen) => [screen.id, screen]));
  const missed = QA_FEATURE_FACTS.filter((fact) => {
    const q = `${byId.get(fact.screen).aliases[0]}の${fact.k.map(firstWay).join("、")}はできる？`;
    return matchFeatureFact(q)?.fact.id !== fact.id;
  }).map((fact) => fact.id);
  assertEqual(missed, [], "機能の索引：どの事実も自分の言葉で選ばれる（言葉の組が重なっていない）");
  // 4) 使わない質問
  assertEqual(matchFeatureFact("思い出の写真って整理される？", { hasNamedEntity: true }), null, "機能の索引：名前の入った質問には使わない");
  assertEqual(matchFeatureFact("流星群のMVのセンターは誰？"), null, "機能の索引：曲の事実の質問には使わない");
  assertEqual(matchFeatureFact("思い出アルバム"), null, "機能の索引：聞き方の無い名前だけには使わない（今までの案内）");
  // 答えの形：開くボタンが正しい・根拠のファイルが付く・試験中は「使える」と言わない
  const conversation = createQaConversation();
  const a = answerQuestion("聖地の種類って1つしか選べないの？", { today: "2026-12-14", conversation });
  assertEqual([a.status, a.featureFactId, (a.actions ?? []).every((action) => isValidQaAction(action)), (a.actions ?? []).length > 0], ["answer", "seichi-multi", true, true], "機能の索引：答え（聖地の種類は複数）と開くボタン");
  const lab = answerFeatureFact(matchFeatureFact("思い出の写真を1本の動画ファイルにして保存できる？"));
  assertEqual([lab.intent, /試験中/.test(lab.text)], ["appGuideUnavailable", true], "機能の索引：試験中の機能は使えると言わない");
  const where = answerFeatureFact(matchFeatureFact("称号の対戦の結果はどこで見られる？"), "称号の対戦の結果はどこで見られる？");
  // 全部ひらがなの質問（音声入力など）：言葉の表で直す。漢字の多い質問は変えない
  assertEqual(normalizeKanaQuestion("いこらぶのいちばんあたらしいきょくってなに"), "＝LOVEの一番新しい曲ってなに", "ひらがなの言葉：ふだんの書き方に直す");
  assertEqual(normalizeKanaQuestion("野口衣織のセンター曲は？"), "野口衣織のセンター曲は？", "ひらがなの言葉：ひらがなが少ない質問は変えない");
  const kana = answerQuestion("いこらぶのいちばんあたらしいきょくってなに", { today: "2026-12-14", conversation: createQaConversation() });
  assertEqual(kana.status, "answer", "ひらがなの言葉：全部ひらがなの質問に答える");
  assertEqual(where.text.startsWith("場所は、ホームの上の［実績］"), true, "機能の索引：「どこで？」は場所を先に言う");
}
