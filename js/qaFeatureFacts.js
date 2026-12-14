// 質問AI：アプリの使い方の「こうするとどうなる？」に、機能データの索引（js/data/qaFeatureIndex.js）の事実で答える（2026-12-14 v446 qa2 新設）。DOM に触れない。
//
// 選び方（言い方の丸暗記ではなく、言葉の重みの合計）：
//   1) 事実ごとの言葉の組（k）のうち、先頭の組（その事実の芯の言葉）に当たること
//   2) 質問に画面の名前・別名があること（アプリの話だと分かる）。
//      【v447】または、芯の言葉（"!" の組）に当たり、ほかの組にも1つ以上当たること（「歌詞が出てこない」のように画面の名前を言わない質問）
//   3) 当たった組の重みの合計（"!" の組は2、ほかは1）＋画面の名前（1）が 3 以上で、2番目の事実より多いこと（迷えば答えない）
// 【v447】言葉の組・画面の別名の「@名前」は、言葉のまとまり（QA_FEATURE_WORDS：漢字・ひらがな・話し言葉の言い換え）のどれかに当たる。
// 曲・メンバーの名前が入った質問には使わない（その曲・人の事実を答える今までの答え方に任せる）。
// 【v447】どの事実にも当たらないときは、画面そのもの（できること・行き方・必要なデータ・開くボタン）で答える（matchFeatureScreen）。
import { QA_FEATURE_SCREENS, QA_FEATURE_FACTS } from "./data/qaFeatureIndex.js";
import { expandFeatureWords } from "./qaFeatureWords.js";
import { answerAppGuideEntry, QA_APP_GUIDE_BY_ID } from "./qaAppGuide.js";
import { GUIDE_SECTIONS } from "./data/guideContent.js";

const norm = (text) => String(text ?? "").normalize("NFKC").replace(/[\s　]/g, "").replace(/[？?！!。．.]+$/, "");
export { expandFeatureWords };
const compile = (source) => new RegExp(expandFeatureWords(source).normalize("NFKC"), "i");
const SCREEN_BY_ID = new Map(QA_FEATURE_SCREENS.map((screen) => [screen.id, screen]));
const GUIDE_BY_ID = new Map(GUIDE_SECTIONS.map((section) => [section.id, section]));
const SCREEN_ALIASES = QA_FEATURE_SCREENS.map((screen) => ({ screen, patterns: screen.aliases.map(compile) }));
const ANCHORS = new Map(SCREEN_ALIASES.map(({ screen, patterns }) => [screen.id, patterns]));
const COMPILED = QA_FEATURE_FACTS.map((fact) => ({
  fact,
  avoid: fact.avoid ? compile(fact.avoid) : null,
  groups: fact.k.map((group) => ({ weight: group.startsWith("!") ? 2 : 1, pattern: compile(group.replace(/^!/, "")) })),
}));
// アプリの操作・決まりを聞く言い方（事実の質問「〇〇の発売日は？」と分ける）。【v447】話し言葉・ひらがな・困りごとの言い方を足した
const ASK = new RegExp([
  "でき|どうなる|どうやって|どうやる|どうすれば|どうしたら|なんで|なぜ|どうして|どこ|何|なに|なん|入る|入らない|消え|残る|残らない|変わ|出ない|出てこない|でない|でてこない",
  "たい|には|の$|って$|方法|ほうほう|やり方|やりかた|仕方|しかた|入れ方|いれかた|かた$|選べ|見れ|見られ|使え|ある|いい|大丈夫|勝手に|自動|[けれせめえ]る$|られる|なるの|される",
  "ない$|ないんだけど|んだけど|けど$|たら$|いつまで|いつから|は$|教えて|おしえて|知りたい|わから|分から|困っ|こまっ|てる$|でる$|ている$|って.{1,8}$",
  // 【v448 appguide】「もらい方」「つけ方」のような「〜方」で終わる質問
  "[いきしちにひみりぎじびぴけせてねへめれげぜでべぺ]方$",
  expandFeatureWords("@できない|@消えた|@音が出ない|@壊れた"),
].join("|"));
// 曲・ライブの事実を聞く質問（「最後の曲は？」「センターは？」）は、ここで答えない
// 機種変更・スマホを変える・自動の保存の質問は、今までの案内（2つのバックアップへのボタン）のほうが詳しいので、ここでは答えない
const LEAVE_TO_GUIDE = /機種変更|機種を?(変|替|換)|(スマホ|スマートフォン|携帯|端末|iPhone|Android)(を|が|に|へ)?.{0,6}(変え|替え|換え|かえ|乗り換え|買い替え|新しく|にしたら)|新しいスマホ|自動で(保存|バックアップ|残)/;
// 数を聞く質問（「称号は何個ある？」）は、事実の質問
const COUNT = /何(個|曲|人|種類|件|本|つ|か所|箇所)(ある|あるの|あります|いる|いるの|います)|いくつある|全部で/;
const NOT_APP = /センター|発売|作詞|作曲|誰が歌|メンバーは誰|出身|誕生日|身長|血液型|何枚目|売上|初披露|歌った|やった曲|何を歌|いい歌詞|好きな歌詞|アンコ/;

// 特定の作品・公演・日付・場所を名指しした質問・事実（いつ・誰・何曲・ロケ地）を聞く質問。画面の答えや、画面の名前の無い事実では答えない
const SPECIFIC = /\d{4}|\d+(年|月|日|st|nd|rd|th|枚目|周年|曲目|日目|作目)|[一二三四五六七八九十](枚目|作目|曲目|日目)|ファースト|セカンド|サード|最初の|初めて|最新|いつ|何曲|何県|何か所|誰|タイトル|日付|ロケ地|撮影地|セトリ|セットリスト|曲目|写真集|ドーム|アリーナ|スタジアム|競技場|ホール|公演|コンサート|ライブの|予定(は|って|の|なの)|やる予定|歌う予定|最年|年齢|何歳|地図/;
// アプリの画面・操作の話だと分かる言葉（画面の答えに使う）
const APP_OP = /アプリ|画面|機能|モード|ボタン|使い方|つかいかた|やり方|やりかた|どうやって|どうやる|どうすれば|どうしたら|方法|ほうほう|遊び方|あそびかた|開き方|入れ方|いれかた|読み込み方|始め方|はじめかた|方を教えて|わからない|分からない|困|(やり|遊び|あそび|練習し|入れ|いれ|使い|つかい|作り|つくり|変え|かえ|消し|始め|覚え|おぼえ|飾り|かざり|保存し|登録し)たい|でき(る|ます)(の|か)?$/;
const anyHit = (patterns, text) => patterns.some((pattern) => pattern.test(text));
// 「アンコール」の「コール」・「ダブルアンコール」は、アプリのコールの話ではない
const prepare = (rawText) => norm(rawText).replace(/(W|ダブル)?アンコール/gi, "アンコ");
// 【v447】曲・聖地・予定のデータを絞り込む質問（県の名前・「その中で」「今の曲から」・日付・「どの曲」）。アプリの操作の言葉が無ければ、画面の案内では答えない
//   （「沖縄県の聖地で、MVのロケ地になってる場所は？」「その中で表題曲だけ残して」は、データの質問）
const DATA_QUERY = /(北海道|東京都|京都府|大阪府|.{1,3}県)(の|に|にある)|\d+日目|最初に出て|は入って(る|います)$|都道府県|その中|そのなか|そのうち|その(県|曲|写真集|ライブ|公演|MV|1曲|人|メンバー|写真)|(いま|今)の曲|どの曲|だけ残し|\d{1,2}\/\d{1,2}|\d+月\d+日|\d+日(から|まで)|未確認|両A面|youtube|ユーチューブ|誰が|のほうは$|もう片方/i;
function usable(text, hasNamedEntity) {
  return Boolean(text) && !hasNamedEntity && text.length <= 80 && ASK.test(text) && !NOT_APP.test(text) && !COUNT.test(text) && !(DATA_QUERY.test(text) && !APP_OP.test(text));
}

// 【v447】事実の答えの使い方の案内の id：事実に guideId があればそれ、事実と同じ id の案内があればそれ、無ければ画面の案内
export const featureFactGuideId = (fact, screen) => fact.guideId ?? (QA_APP_GUIDE_BY_ID.has(fact.id) ? fact.id : screen?.guideId ?? null);

// 質問に当たる事実（{ fact, screen, score }）。当たらなければ null
export function matchFeatureFact(rawText, { hasNamedEntity = false } = {}) {
  const text = prepare(rawText);
  if (!usable(text, hasNamedEntity) || LEAVE_TO_GUIDE.test(text)) return null;
  const scored = [];
  for (const { fact, groups, avoid } of COMPILED) {
    if (!groups[0].pattern.test(text) || avoid?.test(text)) continue;
    const anchored = anyHit(ANCHORS.get(fact.screen) ?? [], text);
    // 点に足す画面の名前は、芯の言葉と別の所に当たったときだけ（「苦手」が芯の言葉と画面の名前の両方に数えられないように）
    const anchor = anchored && anyHit(ANCHORS.get(fact.screen) ?? [], text.replace(groups[0].pattern, "")) ? 1 : 0;
    const hitGroups = groups.filter((group) => group.pattern.test(text));
    // 画面の名前が無いときは、困りごと・無い機能の事実で、芯の言葉（重み2）とほかの組の両方に当たり、特定の作品・公演・日付を名指ししていないときだけ
    if (!anchored && !(["trouble", "absent"].includes(fact.kind) && groups[0].weight === 2 && hitGroups.length >= 2 && !SPECIFIC.test(text))) continue;
    const score = hitGroups.reduce((sum, group) => sum + group.weight, 0) + anchor;
    const max = groups.reduce((sum, group) => sum + group.weight, 0) + 1;
    scored.push({ fact, screen: SCREEN_BY_ID.get(fact.screen), score, ratio: score / max, hits: hitGroups.length, at: text.search(groups[0].pattern) });
  }
  // 同じ点なら、事実の言葉のうち当たった割合が大きいほう（言葉の少ない事実が、たまたま同じ点の長い事実に負けないように）
  // 【v447】それでも同じなら、芯の言葉が文の後ろにあるほう（「苦手曲で遊んでも称号は増える？」の聞きたいことは、後ろの「称号」）
  scored.sort((a, b) => b.score - a.score || b.ratio - a.ratio || b.hits - a.hits || b.at - a.at);
  const [best, second] = scored;
  if (!best || best.score < 3) return null;
  if (second && second.score === best.score && second.ratio === best.ratio && second.hits === best.hits && second.at === best.at) return null;
  return best;
}

// 【v447】画面そのものに当たるか（いちばん長く当たった別名の画面）。同じ長さで別の画面が並べば答えない
const SCREEN_ASK = /(は|って|とは|モード|画面)$/;
export function matchFeatureScreen(rawText, { hasNamedEntity = false } = {}) {
  const text = prepare(rawText);
  if (!text || text.length > 60 || !(usable(text, hasNamedEntity) || (!hasNamedEntity && SCREEN_ASK.test(text) && !NOT_APP.test(text) && !COUNT.test(text) && !DATA_QUERY.test(text)))) return null;
  if (SPECIFIC.test(text)) return null;
  let best = null;
  let tie = false;
  for (const { screen, patterns } of SCREEN_ALIASES) {
    const length = Math.max(0, ...patterns.map((pattern) => pattern.exec(text)?.[0].length ?? 0));
    if (!length) continue;
    if (!best || length > best.length) {
      best = { screen, length, word: patterns.map((pattern) => pattern.exec(text)?.[0] ?? "").sort((x, y) => y.length - x.length)[0] };
      tie = false;
    } else if (length === best.length && best.screen.guideId !== screen.guideId) tie = true;
  }
  if (!best || tie || best.length < 2) return null;
  // アプリの操作の言葉があるか、画面の名前そのもの（5文字以上）に当たったときだけ（「アルバム」「予定」「ロケ地」だけの質問は、曲・ライブの事実の質問かもしれない）
  // 【v447】画面の名前だけを「どこ？」と聞く質問（「せっていってどこ」）も、画面の答えにする
  const onlyWhere = /^(って|は)?(どこ|どこにある|どこで見(る|れる|られる)|どこから開く)(の)?$/.test(text.replace(best.word, ""));
  return APP_OP.test(text) || best.length >= 5 || onlyWhere ? best : null;
}

const askWhereOf = (rawText) => /どこ(で|から|に|を)?(見|開|ある|設定|変え|でき)|どこにある|どこから|どこ$|ってどこ|場所は/.test(norm(rawText));
const stepsDisplay = (title, rows) => (rows?.length ? { type: "steps", title, rows: rows.map((name) => ({ name })) } : null);

// 事実の答え（js/qaEngine.js の result と同じ項目）。開くボタンは、その画面の機能（js/data/qaAppGuide.js）と同じ
//   lead：前に付ける文（「〜したい」の質問で、画面の案内の文を先に言うとき）
export function answerFeatureFact(match, rawText = "", { lead = "" } = {}) {
  const { fact, screen } = match;
  // 「どこで見られる？」「どこから？」：場所（事実の where、無ければ画面の行き方）を先に言う
  const askWhere = askWhereOf(rawText);
  const place = fact.where ?? (screen?.steps?.length ? screen.steps.join(" → ") : null);
  const guideId = featureFactGuideId(fact, screen);
  // 【v448 appguide】openId：答えの下のボタンだけを別の画面にする（「引き継ぎコードはいつまで？」→ 機種変更・データ引き継ぎ。画面の案内 backup は写真のバックアップを開くため）
  const base = fact.openId ? answerAppGuideEntry(fact.openId) : guideId ? answerAppGuideEntry(guideId) : null;
  const steps = screen?.steps?.length ? `行き方：${screen.steps.join(" → ")}` : null;
  // 困りごとの事実は、遊び方・機能ガイドの「困ったとき」の手順を、手順の形で見せる（ガイドを直せば、ここも同じになる）
  const guide = fact.guide ? GUIDE_BY_ID.get(fact.guide) : null;
  const display = fact.kind === "trouble" && guide?.steps?.length ? stepsDisplay("対処のしかた", guide.steps) : stepsDisplay(`行き方（${screen?.name ?? ""}）`, screen?.steps);
  const text = askWhere && place ? `場所は、${place}です。${fact.a}` : fact.a;
  return {
    status: "answer",
    intent: fact.lab ? "appGuideUnavailable" : "appGuide",
    text: lead ? `${lead}${text}` : text,
    details: [steps, screen ? `画面：${screen.name}` : null].filter(Boolean),
    notes: [screen?.settings?.length ? `関連する設定：${screen.settings.join("・")}` : null, screen?.needs ? `必要なデータ：${screen.needs}` : null].filter(Boolean),
    evidence: [{ label: "アプリの機能データの索引（今のアプリの画面の文字・決まりから作ったもの）", checkedAt: null, urls: [] }],
    sources: fact.src.map((file) => ({ file, key: fact.id })),
    links: [],
    candidates: [],
    related: [],
    note: null,
    leadSentences: 2,
    actions: base?.actions ?? [],
    appGuideId: featureFactGuideId(fact, screen),
    featureFactId: fact.id,
    featureScreenId: screen?.id ?? null,
    ...(display ? { display } : {}),
  };
}

// 【v447】画面の答え：できること＋行き方（手順の形）＋必要なデータ＋開くボタン
export function answerFeatureScreen(match, rawText = "") {
  const { screen } = match;
  const base = screen.guideId ? answerAppGuideEntry(screen.guideId) : null;
  const place = screen.steps.join(" → ");
  const text = askWhereOf(rawText) ? `${screen.name.replace(/（.*?）$/, "")}は、${place}です。${screen.can}` : screen.can;
  return {
    status: "answer",
    intent: "appGuide",
    text,
    details: [`行き方：${place}`],
    notes: [screen.needs ? `必要なデータ：${screen.needs}` : null, screen.settings?.length ? `関連する設定：${screen.settings.join("・")}` : null].filter(Boolean),
    evidence: [{ label: "アプリの機能データの索引（今のアプリの画面の文字・決まりから作ったもの）", checkedAt: null, urls: [] }],
    sources: (screen.src ?? []).map((file) => ({ file, key: screen.id })),
    links: [],
    candidates: [],
    related: [],
    note: null,
    leadSentences: 1,
    actions: base?.actions ?? [],
    appGuideId: screen.guideId ?? null,
    featureScreenId: screen.id,
    display: stepsDisplay(`行き方（${screen.name}）`, screen.steps),
  };
}

// 【v447】使い方の案内（js/qaAppGuide.js）の答えに、行き方を手順の形（display steps）で足す。
//   行き方は、遊び方・機能ガイドの where（無ければ、同じ機能を開く索引の画面の steps）。分からない答えはそのまま
export function withGuideSteps(answer) {
  if (!answer || answer.display || answer.status !== "answer" || !answer.appGuideId) return answer;
  const entry = QA_APP_GUIDE_BY_ID.get(answer.appGuideId);
  const where = entry?.guide ? GUIDE_BY_ID.get(entry.guide)?.where : null;
  const screen = QA_FEATURE_SCREENS.find((row) => row.guideId === answer.appGuideId && row.steps?.length);
  const rows = where ? where.split(/\s*→\s*/).filter(Boolean) : screen?.steps;
  const title = `行き方（${String(entry?.name ?? screen?.name ?? "").replace(/（.*?）$/, "")}）`;
  const display = stepsDisplay(title, rows);
  return display ? { ...answer, display } : answer;
}
