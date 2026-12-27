// 質問AI：使い方の案内（js/qaAppGuide.js）と聖地のおすすめ（js/qaSeichiGuide.js）を、いつ使うかを決める（2026-12-07 v441 新設）。DOM に触れない。
// js/qaEngine.js が、ふつうの答えを作ったあとに1回だけ呼ぶ。
//
// 【使うとき】
//   ・ふつうの答えが答えを出せなかった（見つけられない・登録なし・聞き返し）か、画面の案内だけ（appNavigation）だったとき
//   ・または、使い方をはっきり聞く短い質問（「写真をいっぱい保存したい」「動画をまとめて見たい」）で、曲・人の名前が無いとき
//   ・「ほかのおすすめは？」：前の答えが聖地のおすすめだったとき（前に出した場所を除いて選び直す）
// 【使わないとき】ふつうの答えが事実を答えた質問（「千葉県の聖地でライブ会場は？」「流星群のロケ地は？」）は、そのまま。
import { answerAppGuide, appGuideTarget } from "./qaAppGuide.js";
import { matchFeatureFact, featureFactGuideId, answerFeatureFact, matchFeatureScreen, answerFeatureScreen, withGuideSteps } from "./qaFeatureFacts.js";
import { answerSeichiGuide, readSeichiGuideAsk, asksOtherSeichiCandidates, readSeichiAreaFollowUp, normalizeSeichiWords } from "./qaSeichiGuide.js";
import { findSpotsInText } from "./qaSeichiAsk.js";
import { answerBeginnerGuide, LIVE_GOING } from "./qaBeginnerGuide.js";
// 【v470 係F】巡礼プランナー・新着聖地の案内（js/qaSeichiPlanner.js）
import { answerSeichiPlannerRequest } from "./qaSeichiPlanner.js";

// 今までの答え方が、聞かれたことに何も答えられなかった答え（「海外の聖地はいくつ？」を年齢と読み違えた、など）
const NOTHING_INTENTS = new Set(["unknown", "memberUnknownAttribute", "droppedCondition"]);
const WEAK_INTENTS = new Set(["unknown", "appNavigation", "memberUnknownAttribute", "droppedCondition"]);
// おすすめの質問で置きかえてよい答え（場所の一覧・MV の場所・曲や人のまとめ）。事実を答えた答え（ライブの詳細・数など）は置きかえない
// MV の場所（mvPlace など）・条件で探した答え（seichiReverse）は、聞かれたことに答えているので置きかえない
const SEICHI_OVERRIDABLE = /^(seichiNear|songSummary|memberTextSearch|memberSummary)$/;

// 数・一覧だけを返す答え（その質問の「〜したい」には答えていない）。使い方をはっきり聞く短い質問なら、使い方の案内で置きかえてよい
// 【v448 appguide】news：公式 NEWS の新しい発表を答えた答え。「最新情報ってどこで見るの？」「アプリのお知らせどこ？」の場所の質問には答えていない
// 【v448 appguide】feature：全体検索の候補の名前だけの答え（画面の質問AIでは全体検索を読み込むので、「イントロクイズの使い方」などがこれになり、使い方の案内が出なかった）
const GENERIC_BASE = /^(youtube|news|feature)$/;
// 【v451 guide】はじめての人の案内で置きかえてよい答え（使い方の一般の案内・全体検索の候補の名前だけ）。断った答え（speculation）は weak に入る
const BEGINNER_OVERRIDABLE = /^(appGuide|appGuideOverview|feature)$/;
// 【v448 appguide】予定の名前の答え（eventByName）も、「〜の使い方」をはっきり聞いた質問なら使い方の案内で置きかえる
//   （画面の質問AIは公式の予定を読み込むので、「YouTube 出演の使い方」が予定「祝！イコラブ6周年 YouTube Live！」の答えになっていた）
const USAGE_WORD = /使い方|つかいかた/;
// 【v447】カレンダーの機能を操作する言い方
const CALENDAR_OPERATION = /☆|★|星|スマホのカレンダー|カレンダーアプリ|iPhoneのカレンダー|Googleカレンダー|追加|送れ|送る|入れ|登録|付け|つけ/;
// 【v447】聖地の機能を操作する言い方（保存・記録・ルートを作る・消す・共有・バックアップ）
const SEICHI_OPERATION = /保存|登録|記録|残し|残す|残せ|ブックマーク|印|しるし|マーク|チェック|消し|消す|消せ|作り|作れ|作る|共有|バックアップ|リスト/;

// 【v447】使い方の答えのすぐあとの、短い続けての質問（「機種変するんだけど」→「写真や動画はどうなる？」→「聖地の行った記録は？」）：
//   話題を決めた質問（会話の最初の使い方の質問）と続けて読んで、使い方の案内を探す。別の機能が当たったときだけ、その答えにする
const FOLLOW_UP_GUIDE = /^(じゃあ|では|で、?|あと|それと|ちなみに)?.{1,14}(は|はどうなる|もどうなる|どうなる|も|って|のほうは|はどうするの|はどうすれば)$/;
const FOLLOW_UP_BASE = /^(unknown|speculation|appGuide.*)$/;
function answerGuideFollowUp(rawText, base, conversation) {
  const topic = conversation?.qaAppGuideTopic ?? null;
  const text = String(rawText ?? "").normalize("NFKC").replace(/[\s　]/g, "").replace(/[？?！!。．.]+$/, "");
  if (!topic || text.length > 18 || !FOLLOW_UP_GUIDE.test(text) || (base && !FOLLOW_UP_BASE.test(base.intent ?? ""))) return null;
  const guide = answerAppGuide(`${topic.text} ${text}`);
  return guide && guide.appGuideId && guide.appGuideId !== topic.id && /^appGuide/.test(guide.intent) ? withGuideSteps(guide) : null;
}

export function answerQaGuideRequest(rawText, base, options = {}) {
  const conversation = options.conversation ?? null;
  const followed = answerGuideFollowUp(rawText, base, conversation);
  const guided = followed ?? answerQaGuideRequestOnce(rawText, base, options);
  // 【v470 係F】巡礼プランナーの質問（時間・ライブ前・新着・巡りたい）と、聖地の答えに足すプランナーのボタン。
  // 使い方の続けての質問（followed）には使わない。当てはまらなければ今までの答えのまま
  const planned = followed ? null : answerSeichiPlannerRequest(rawText, base, guided, { memberIds: options.memberIds ?? [], songIds: options.songIds ?? [], device: options.device ?? null, today: options.today ?? null });
  const answer = planned ?? guided;
  if (conversation) {
    // 話題：続けての質問で答えたときは、話題を決めた質問のまま。使い方で答えたときはその質問。ほかの答えのあとは消す
    const isGuide = answer?.status === "answer" && /^appGuide/.test(answer.intent ?? "") && answer.appGuideId;
    conversation.qaAppGuideTopic = followed ? conversation.qaAppGuideTopic : isGuide ? { id: answer.appGuideId, text: String(rawText ?? "").replace(/[？?！!。．.]+$/, "") } : null;
  }
  return answer;
}

function answerQaGuideRequestOnce(rawText, base, { memberIds = [], songIds = [], hasNamedEntity = false, device = null, random = Math.random, conversation = null } = {}) {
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
  const named = hasNamedEntity || memberIds.length > 0 || songIds.length > 0;
  // 1c)【v447】聖地の機能の操作（「行きたい聖地を保存しておきたい」「行った聖地を記録に残したい」）は、おすすめの場所ではなく使い方で答える
  const matchedFact = matchFeatureFact(text, { hasNamedEntity: named });
  // 【v447】聖地の場所の名前を挙げた質問（「北海きたえーるってどんな種類の聖地？」）は、その場所のデータの質問。聖地の画面の事実では答えない
  const fact = matchedFact?.screen?.id === "seichi" && findSpotsInText(text, { minScore: 4 }).length ? null : matchedFact;
  //     聖地の機能の決まり（「現在地はどこかに送られる？」）の事実がよく当たる（5以上）ときも、近くの聖地の案内より先に答える
  if (fact?.screen?.id === "seichi" && ((fact.score >= 4 && SEICHI_OPERATION.test(text)) || (fact.score >= 5 && weak))) return answerFeatureFact(fact, text);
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
  // 2b)【v451 guide】はじめての人の「何から聴けばいい？」「音源がなくても何ができる？」「ライブに初めて行く」「推しメンの曲を覚えたい」
  //     （js/qaBeginnerGuide.js）。聖地のおすすめ（2）より後：「初心者におすすめの聖地」は聖地の答えのまま（レビューの指摘）。
  //     ふつうの答えが答えを出せなかった・好みの質問として断った・使い方の一般の案内だったときだけ
  //     「初めてライブに行きます。何を準備すればいい？」は、グループの初ステージ（firstLive）と読まれるので、自分が行く話のときだけ置きかえる
  const beginner = answerBeginnerGuide(text, { hasNamedEntity: named });
  if (beginner && (weak || BEGINNER_OVERRIDABLE.test(base?.intent ?? "") || (base?.intent === "firstLive" && beginner.beginnerKind === "live" && LIVE_GOING.test(text)))) return beginner;
  // 3a)【v446 qa2】アプリの決まり・操作の「こうするとどうなる？」：機能データの索引の事実（js/qaFeatureFacts.js）。
  //     ふつうの答えが答えを出せなかった・使い方の一般の案内だったとき、または事実の言葉がよく当たる（5以上）とき
  //     「〜したい」で、使い方の案内がもう答えている質問（「写真を60枚まとめて保存したい」）は、その画面の案内のまま。
  //     【v447】ただし、同じ画面の事実がよく当たる（4以上、または芯の言葉とほかの言葉の両方）とき・困りごと／無い機能の事実のときは、案内の文に事実を続ける（「プレイ履歴を消したい」→ 消し方）
  const wantsTo = /たい(んだけど|です|な|の)?[。！!？?]?$/.test(String(text ?? "").trim());
  const general = () => withGuideSteps(answerAppGuide(text, { strongOnly: !weak, genericBase: GENERIC_BASE.test(base?.intent ?? "") || (base?.intent === "eventByName" && USAGE_WORD.test(text)), hasNamedEntity: named }));
  if (fact && wantsTo) {
    const guide = general();
    if (!guide) return answerFeatureFact(fact, text);
    const factGuideId = featureFactGuideId(fact.fact, fact.screen);
    const sameEntry = guide.appGuideId && guide.appGuideId === factGuideId;
    // 開く画面が同じ（思い出アルバムの「探す」と「ふり返り」など）なら、索引の事実のほうが聞かれたことに近い
    const target = (id) => JSON.stringify(appGuideTarget(id) ?? null);
    const sameTarget = !sameEntry && guide.appGuideId && factGuideId && target(guide.appGuideId) === target(factGuideId) && target(factGuideId) !== "null";
    const strongFact = fact.score >= 4 || fact.hits >= 2;
    // 事実が使い方の案内そのものに結び付いている（guideId）なら、案内のほうがくわしい（「前に撮った写真を見つけたい」→ 思い出アルバムの［探す］）
    if (sameEntry && factGuideId !== fact.screen?.guideId) return guide;
    if (sameEntry && strongFact && guide.intent === "appGuide") return answerFeatureFact(fact, text, { lead: guide.text });
    if (sameTarget && strongFact && guide.intent === "appGuide") return answerFeatureFact(fact, text);
    if (["trouble", "absent"].includes(fact.fact.kind) && guide.intent === "appGuide") return answerFeatureFact(fact, text);
    return guide;
  }
  if (fact && (weak || /^appGuide/.test(base?.intent ?? "") || fact.score >= 5)) {
    // 事実が使い方の案内の1項目そのもの（同じ id・guideId）で、案内もその項目を選んだときは、案内の答え（ボタン・補足がそろっている）
    const linked = featureFactGuideId(fact.fact, fact.screen);
    if (linked && linked !== fact.screen?.guideId) {
      const guide = general();
      if (guide?.appGuideId === linked) return guide;
    }
    return answerFeatureFact(fact, text);
  }
  // 【v447】予定の数・一覧の答え（calendar）でも、カレンダーの操作（☆・スマホのカレンダーに追加）を聞いた質問は、操作の答えにする
  if (fact && fact.screen?.id === "calendar" && /^calendar/.test(base?.intent ?? "") && fact.hits >= 2 && CALENDAR_OPERATION.test(text)) return answerFeatureFact(fact, text);
  // 3) アプリの使い方
  const guide = general();
  if (guide) return guide;
  // 3b)【v447】使い方の案内の索引に無い言い方でも、画面の名前と使い方を聞く言い方があれば、その画面（できること・行き方・開くボタン）で答える
  if (weak) {
    const screen = matchFeatureScreen(text, { hasNamedEntity: named });
    if (screen) return answerFeatureScreen(screen, text);
  }
  return null;
}
