// 質問AI：使い方の案内（js/qaAppGuide.js）と聖地のおすすめ（js/qaSeichiGuide.js）を、いつ使うかを決める（2026-12-07 v441 新設）。DOM に触れない。
// js/qaEngine.js が、ふつうの答えを作ったあとに1回だけ呼ぶ。
//
// 【使うとき】
//   ・ふつうの答えが答えを出せなかった（見つけられない・登録なし・聞き返し）か、画面の案内だけ（appNavigation）だったとき
//   ・または、使い方をはっきり聞く短い質問（「写真をいっぱい保存したい」「動画をまとめて見たい」）で、曲・人の名前が無いとき
//   ・「ほかのおすすめは？」：前の答えが聖地のおすすめだったとき（前に出した場所を除いて選び直す）
// 【使わないとき】ふつうの答えが事実を答えた質問（「千葉県の聖地でライブ会場は？」「流星群のロケ地は？」）は、そのまま。
import { answerAppGuide } from "./qaAppGuide.js";
import { answerSeichiGuide, readSeichiGuideAsk, asksOtherSeichiCandidates, normalizeSeichiWords } from "./qaSeichiGuide.js";

const WEAK_INTENTS = new Set(["unknown", "appNavigation", "memberUnknownAttribute", "droppedCondition"]);

export function answerQaGuideRequest(rawText, base, { memberIds = [], songIds = [], hasNamedEntity = false, device = null, random = Math.random, conversation = null } = {}) {
  const text = normalizeSeichiWords(rawText);
  const weak = !base || base.status !== "answer" || WEAK_INTENTS.has(base.intent);
  // 1) 前の答えが聖地のおすすめで、「ほかのおすすめは？」「別の場所」
  const last = conversation?.qaGuideLast ?? null;
  if (last?.ask && asksOtherSeichiCandidates(text) && text.length <= 24) {
    const again = answerSeichiGuide(text, { ask: last.ask, exclude: last.shown ?? [], device, random });
    if (again) return again;
  }
  // 2) 聖地のおすすめ・推しメンの聖地・まだ行っていない聖地・ライブ会場
  if (weak) {
    const ask = readSeichiGuideAsk(text, { memberIds, songIds });
    if (ask) {
      const seichi = answerSeichiGuide(text, { ask, device, random });
      if (seichi) return seichi;
    }
  }
  // 3) アプリの使い方
  return answerAppGuide(text, { strongOnly: !weak, hasNamedEntity: hasNamedEntity || memberIds.length > 0 || songIds.length > 0 });
}
