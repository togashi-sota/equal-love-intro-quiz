// 質問AI：使い方の案内（js/qaAppGuide.js）と聖地のおすすめ（js/qaSeichiGuide.js）を、いつ使うかを決める（2026-12-07 v441 新設）。DOM に触れない。
// js/qaEngine.js が、ふつうの答えを作ったあとに1回だけ呼ぶ。
//
// 【使うとき】
//   ・ふつうの答えが答えを出せなかった（見つけられない・登録なし・聞き返し）か、画面の案内だけ（appNavigation）だったとき
//   ・または、使い方をはっきり聞く短い質問（「写真をいっぱい保存したい」「動画をまとめて見たい」）で、曲・人の名前が無いとき
//   ・「ほかのおすすめは？」：前の答えが聖地のおすすめだったとき（前に出した場所を除いて選び直す）
// 【使わないとき】ふつうの答えが事実を答えた質問（「千葉県の聖地でライブ会場は？」「流星群のロケ地は？」）は、そのまま。
import { answerAppGuide } from "./qaAppGuide.js";
import { matchFeatureFact, answerFeatureFact } from "./qaFeatureFacts.js";
import { answerSeichiGuide, readSeichiGuideAsk, asksOtherSeichiCandidates, readSeichiAreaFollowUp, normalizeSeichiWords } from "./qaSeichiGuide.js";

// 今までの答え方が、聞かれたことに何も答えられなかった答え（「海外の聖地はいくつ？」を年齢と読み違えた、など）
const NOTHING_INTENTS = new Set(["unknown", "memberUnknownAttribute", "droppedCondition"]);
const WEAK_INTENTS = new Set(["unknown", "appNavigation", "memberUnknownAttribute", "droppedCondition"]);
// おすすめの質問で置きかえてよい答え（場所の一覧・MV の場所・曲や人のまとめ）。事実を答えた答え（ライブの詳細・数など）は置きかえない
// MV の場所（mvPlace など）・条件で探した答え（seichiReverse）は、聞かれたことに答えているので置きかえない
const SEICHI_OVERRIDABLE = /^(seichiNear|songSummary|memberTextSearch|memberSummary)$/;

// 数・一覧だけを返す答え（その質問の「〜したい」には答えていない）。使い方をはっきり聞く短い質問なら、使い方の案内で置きかえてよい
const GENERIC_BASE = /^(youtube)$/;

export function answerQaGuideRequest(rawText, base, { memberIds = [], songIds = [], hasNamedEntity = false, device = null, random = Math.random, conversation = null } = {}) {
  const text = normalizeSeichiWords(rawText);
  const weak = !base || base.status !== "answer" || WEAK_INTENTS.has(base.intent);
  // 1) 前の答えが聖地のおすすめで、「ほかのおすすめは？」「別の場所」
  const last = conversation?.qaGuideLast ?? null;
  if (last?.ask && asksOtherSeichiCandidates(text) && text.length <= 24) {
    const again = answerSeichiGuide(text, { ask: last.ask, exclude: last.shown ?? [], device, random });
    if (again) return again;
  }
  // 1b) 前の答えが聖地の答えで、「その中で大阪は？」：場所だけ変えて答え直す
  const areaAsk = readSeichiAreaFollowUp(text, last?.ask);
  if (areaAsk) {
    const again = answerSeichiGuide(text, { ask: areaAsk, device, random });
    if (again) return again;
  }
  // 2) 聖地のおすすめ・推しメンの聖地・まだ行っていない聖地・ライブ会場・海外・近く
  //    「おすすめ」「行ける・行きやすい」をはっきり聞いた質問は、場所の一覧・曲や人のまとめ（聖地を聞いたことに答えていない答え）より、おすすめを優先する
  const ask = readSeichiGuideAsk(text, { memberIds, songIds });
  // 近く・海外の数は、今までの答え方が何も答えられなかったとき（見つからない・条件の読み違い）だけ。今までの答え方が「海外の聖地はまだ登録されていません」などと
  // 自分のデータで答えた答えは、そのまま残す
  const narrowKind = ["near", "overseas"].includes(ask?.kind);
  const useSeichi = ask && (narrowKind ? !base || NOTHING_INTENTS.has(base.intent) : weak || (["recommend", "unvisited"].includes(ask.kind) && SEICHI_OVERRIDABLE.test(base?.intent ?? "")));
  if (useSeichi) {
    const seichi = answerSeichiGuide(text, { ask, device, random });
    // 「見つからない」は、今までの答えが答えを出していればそちらを残す
    // （「訪問をおすすめしない場所です」などの控えた答えも残す。置きかえるのは「うまく見つけられません」だけ）
    if (seichi && (seichi.status === "answer" || !base || base.intent === "unknown")) return seichi;
  }
  // 3a)【v446 qa2】アプリの決まり・操作の「こうするとどうなる？」：機能データの索引の事実（js/qaFeatureFacts.js）。
  //     ふつうの答えが答えを出せなかった・使い方の一般の案内だったとき、または事実の言葉がよく当たる（5以上）とき
  const named = hasNamedEntity || memberIds.length > 0 || songIds.length > 0;
  const fact = matchFeatureFact(text, { hasNamedEntity: named });
  //     「〜したい」で、使い方の案内がもう答えている質問（「写真を60枚まとめて保存したい」）は、その画面の案内のまま
  const wantsTo = /たい(んだけど|です|な)?[。！!？?]?$/.test(String(text ?? "").trim());
  const general = () => answerAppGuide(text, { strongOnly: !weak, genericBase: GENERIC_BASE.test(base?.intent ?? ""), hasNamedEntity: named });
  if (fact && wantsTo) return general() ?? answerFeatureFact(fact, text);
  if (fact && (weak || /^appGuide/.test(base?.intent ?? "") || fact.score >= 5)) return answerFeatureFact(fact, text);
  // 3) アプリの使い方
  return general();
}
