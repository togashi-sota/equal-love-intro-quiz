// 質問AI：アプリの使い方の「こうするとどうなる？」に、機能データの索引（js/data/qaFeatureIndex.js）の事実で答える（2026-12-14 v446 qa2 新設）。DOM に触れない。
//
// 選び方（言い方の丸暗記ではなく、言葉の重みの合計）：
//   1) 質問に画面の名前・別名（写真・聖地・カレンダー・☆・質問AI・クイズ…）があること（アプリの話だと分かる）
//   2) 事実ごとの言葉の組（k）のうち、先頭の組（その事実の芯の言葉）に当たること
//   3) 当たった組の重みの合計（"!" の組は2、ほかは1）＋画面の名前（1）が 3 以上で、2番目の事実より多いこと（迷えば答えない）
// 曲・メンバーの名前が入った質問には使わない（その曲・人の事実を答える今までの答え方に任せる）。
import { QA_FEATURE_SCREENS, QA_FEATURE_FACTS } from "./data/qaFeatureIndex.js";
import { answerAppGuideEntry } from "./qaAppGuide.js";

const norm = (text) => String(text ?? "").normalize("NFKC").replace(/[\s　]/g, "").replace(/[？?！!。．.]+$/, "");
const SCREEN_BY_ID = new Map(QA_FEATURE_SCREENS.map((screen) => [screen.id, screen]));
const ANCHORS = new Map(QA_FEATURE_SCREENS.map((screen) => [screen.id, new RegExp(screen.aliases.map((alias) => alias.normalize("NFKC").replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "i")]));
const COMPILED = QA_FEATURE_FACTS.map((fact) => ({
  fact,
  avoid: fact.avoid ? new RegExp(fact.avoid, "i") : null,
  groups: fact.k.map((group) => ({ weight: group.startsWith("!") ? 2 : 1, pattern: new RegExp(group.replace(/^!/, "").normalize("NFKC"), "i") })),
}));
// アプリの操作・決まりを聞く言い方（事実の質問「〇〇の発売日は？」と分ける）
const ASK = /でき|でき(る|ない)|どうなる|どうやって|どうすれば|どうしたら|なんで|なぜ|どうして|どこ|何|なに|なん|入る|入らない|消え|残る|残らない|変わ|出ない|出てこない|たい|には|の$|って$|方法|選べ|見れ|見られ|使え|ある|いい|大丈夫|勝手に|自動|[けれせめえ]る$|られる|なるの|される/;
// 曲・ライブの事実を聞く質問（「最後の曲は？」「センターは？」）は、ここで答えない
// 機種変更・スマホを変える・自動の保存の質問は、今までの案内（2つのバックアップへのボタン）のほうが詳しいので、ここでは答えない
const LEAVE_TO_GUIDE = /機種変更|機種を?(変|替|換)|(スマホ|スマートフォン|携帯|端末|iPhone|Android)(を|が|に|へ)?.{0,6}(変え|替え|換え|かえ|乗り換え|買い替え|新しく|にしたら)|新しいスマホ|自動で(保存|バックアップ|残)/;
// 数を聞く質問（「称号は何個ある？」）は、事実の質問
const COUNT = /何(個|曲|人|種類|件|本|つ|か所|箇所)(ある|あるの|あります|いる|いるの|います)|いくつある|全部で/;
const NOT_APP = /センター|発売|作詞|作曲|誰が歌|メンバーは誰|出身|誕生日|身長|血液型|何枚目|売上|初披露|歌った|やった曲|何を歌|いい歌詞|好きな歌詞|アンコ/;

// 質問に当たる事実（{ fact, screen, score }）。当たらなければ null
export function matchFeatureFact(rawText, { hasNamedEntity = false } = {}) {
  // 「アンコール」の「コール」・「ダブルアンコール」は、アプリのコールの話ではない
  const text = norm(rawText).replace(/(W|ダブル)?アンコール/gi, "アンコ");
  if (!text || hasNamedEntity || text.length > 80 || !ASK.test(text) || NOT_APP.test(text) || LEAVE_TO_GUIDE.test(text) || COUNT.test(text)) return null;
  const scored = [];
  for (const { fact, groups, avoid } of COMPILED) {
    if (!groups[0].pattern.test(text) || avoid?.test(text)) continue;
    const anchor = ANCHORS.get(fact.screen)?.test(text) ? 1 : 0;
    if (!anchor) continue;
    const score = groups.reduce((sum, group) => sum + (group.pattern.test(text) ? group.weight : 0), 0) + anchor;
    const max = groups.reduce((sum, group) => sum + group.weight, 0) + 1;
    scored.push({ fact, screen: SCREEN_BY_ID.get(fact.screen), score, ratio: score / max, hits: groups.filter((group) => group.pattern.test(text)).length });
  }
  // 同じ点なら、事実の言葉のうち当たった割合が大きいほう（言葉の少ない事実が、たまたま同じ点の長い事実に負けないように）
  scored.sort((a, b) => b.score - a.score || b.ratio - a.ratio || b.hits - a.hits);
  const [best, second] = scored;
  if (!best || best.score < 3) return null;
  if (second && second.score === best.score && second.ratio === best.ratio) return null;
  return best;
}

// 事実の答え（js/qaEngine.js の result と同じ項目）。開くボタンは、その画面の機能（js/data/qaAppGuide.js）と同じ
export function answerFeatureFact(match, rawText = "") {
  const { fact, screen } = match;
  // 「どこで見られる？」「どこから？」：場所（事実の where、無ければ画面の行き方）を先に言う
  const askWhere = /どこ(で|から|に|を)?(見|開|ある|設定|変え|でき)|どこにある|どこから/.test(norm(rawText));
  const place = fact.where ?? (screen?.steps?.length ? screen.steps.join(" → ") : null);
  const base = screen?.guideId ? answerAppGuideEntry(screen.guideId) : null;
  const steps = screen?.steps?.length ? `行き方：${screen.steps.join(" → ")}` : null;
  return {
    status: "answer",
    intent: fact.lab ? "appGuideUnavailable" : "appGuide",
    text: askWhere && place ? `場所は、${place}です。${fact.a}` : fact.a,
    details: [steps, screen ? `画面：${screen.name}` : null].filter(Boolean),
    notes: screen?.settings?.length ? [`関連する設定：${screen.settings.join("・")}`] : [],
    evidence: [{ label: "アプリの機能データの索引（今のアプリの画面の文字・決まりから作ったもの）", checkedAt: null, urls: [] }],
    sources: fact.src.map((file) => ({ file, key: fact.id })),
    links: [],
    candidates: [],
    related: [],
    note: null,
    leadSentences: 2,
    actions: base?.actions ?? [],
    appGuideId: screen?.guideId ?? null,
    featureFactId: fact.id,
  };
}
