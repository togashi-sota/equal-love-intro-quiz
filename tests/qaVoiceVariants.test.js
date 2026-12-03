// 【2026-12-03新設】質問AI：音声入力・スマホの変換で起きやすい「漢字とかなが混ざった曲名」を読むテスト。
//   js/qaEngine.js の kanjiReadingVariants（曲名と読みを、かなの部分で突き合わせて作る言い方）
import { answerQuestion, kanjiReadingVariants } from "../js/qaEngine.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-03";
const ask = (question) => answerQuestion(question, { today: TODAY });

export function runQaVoiceVariantsTests() {
  const variants = kanjiReadingVariants("絶対アイドル辞めないで", "ぜったいあいどるやめないで");
  assertEqual(variants.includes("絶対アイドルやめないで"), true, "音声入力の言い方：「絶対アイドルやめないで」（辞→や）を曲名の言い方として作る");
  assertEqual(variants.includes("ぜったいアイドル辞めないで"), true, "音声入力の言い方：「ぜったいアイドル辞めないで」も作る");
  assertEqual(kanjiReadingVariants("呪って呪って", "のろってのろって").includes("呪ってのろって"), true, "音声入力の言い方：「呪ってのろって」を作る");
  assertEqual(kanjiReadingVariants("君の第3ボタン", "きみのだいさんぼたん").length, 0, "音声入力の言い方：数字を含む曲名は推測で作らない");
  assertEqual(kanjiReadingVariants("Want you！Want you！", "うぉんちゅーうぉんちゅー").length, 0, "音声入力の言い方：漢字の無い曲名は作らない");

  const release = ask("絶対アイドルやめないでの発売日は");
  assertEqual(release.status === "answer" && release.text.includes("2024年7月31日"), true, "音声入力の言い方：「絶対アイドルやめないでの発売日は」に答える");
  const compare = ask("内緒話と絶対アイドルやめないでどっちが先");
  assertEqual(compare.status === "answer" && compare.text.includes("絶対アイドル辞めないで") && compare.text.includes("先"), true, "音声入力の言い方：「内緒話と絶対アイドルやめないでどっちが先」で2曲を比べる");
  const reversed = ask("絶対アイドルやめないで どっち先 内緒話");
  assertEqual(reversed.status === "answer" && reversed.text.includes("先"), true, "音声入力の言い方：句読点の無い並び（「〜 どっち先 内緒話」）でも2曲を比べる");
}
