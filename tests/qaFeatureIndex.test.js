// 【2026-12-14 v446 qa2 新設・v447 appguide で広げた】質問AI：アプリの使い方の機能データの索引（js/data/qaFeatureIndex.js・js/qaFeatureFacts.js）のテスト。
// 1) 索引の形（id が重ならない・画面がある・根拠のファイルがある・画面ごとに できること／行き方／設定／必要なデータ／困りごと／開くボタン）
// 2) 画面の文字が今も残っているか（check）・答えと行き方の［ボタンの名前］が今の画面のファイルにあるか。画面の文字が変わったらここが落ちる → 索引の答えも直す
// 3) どの事実も、自分の言葉（画面の名前＋事実の言葉の組の最初の言い方）で聞くと、その事実が選ばれる（言葉の組が別の事実と重なっていない）
// 4) 曲・メンバーの事実の質問・名前の入った質問には使わない。答えの形（開くボタン・根拠・手順の形 display）。試験中・無い機能の答え方
// 5)【v447】言い方を変えても当たるか（ひらがな・話し言葉・「〜したい」「〜できない」「〜ってどこ？」）。質問の例とは別の言い方
import { QA_FEATURE_SCREENS, QA_FEATURE_FACTS, QA_FEATURE_WORDS } from "../js/data/qaFeatureIndex.js";
import { QA_APP_GUIDE_KEYS } from "../js/data/qaAppGuide.js";
import { GUIDE_SECTIONS } from "../js/data/guideContent.js";
import { matchFeatureFact, answerFeatureFact, matchFeatureScreen, answerFeatureScreen } from "../js/qaFeatureFacts.js";
import { unknownFeatureWords } from "../js/qaFeatureWords.js";
import { isKnownAppGuideId } from "../js/qaAppGuide.js";
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { isValidQaAction } from "../js/qaActions.js";
import { normalizeKanaQuestion } from "../js/qaParaphrase.js";
import { assertEqual } from "./test-utils.js";

async function fetchText(path) {
  const response = await fetch(path, { cache: "no-store" });
  return response.ok ? response.text() : null;
}
// 言葉の組の最初の言い方（「@苦手」は、そのまとまりの最初の言葉）
const firstWay = (group) => {
  const head = group.replace(/^!/, "").split("|")[0];
  const word = head.startsWith("@") ? QA_FEATURE_WORDS[head.slice(1).replace(/[(.].*$/, "")]?.split("|")[0] ?? head : head;
  return word.replace(/[()?\\]/g, "").replace(/\.\{.*?\}/g, "").replace(/\(\?<?[!=][^)]*\)/g, "");
};
// 遊び方・機能ガイドの文（js/data/guideContent.js など）は説明の文なので、ボタンの名前の確かめには使わない（画面の本物のファイルで確かめる）
const GUIDE_DATA = /^js\/data\/(guideContent|gameGuideContent|qaAppGuide|qaFeatureIndex)\.js$/;
const labelsOf = (text) => [...String(text ?? "").matchAll(/［([^［］]+)］/g)].map((hit) => hit[1]);

export async function runQaFeatureIndexTests() {
  const screenIds = new Set(QA_FEATURE_SCREENS.map((screen) => screen.id));
  const factIds = QA_FEATURE_FACTS.map((fact) => fact.id);
  const factById = new Map(QA_FEATURE_FACTS.map((fact) => [fact.id, fact]));
  const guideIds = new Set(GUIDE_SECTIONS.map((section) => section.id));
  console.log(`機能の索引：画面 ${QA_FEATURE_SCREENS.length}・事実 ${QA_FEATURE_FACTS.length}`);
  assertEqual(QA_FEATURE_SCREENS.length >= 25 && QA_FEATURE_FACTS.length >= 110, true, "機能の索引：アプリの全部の画面（ゲームの各モード・対戦・記録・データ・写真・聖地・カレンダー・情報・設定・困ったとき）");
  assertEqual(factIds.length, new Set(factIds).size, "機能の索引：事実の id が重ならない");
  assertEqual(QA_FEATURE_SCREENS.length, screenIds.size, "機能の索引：画面の id が重ならない");
  assertEqual(QA_FEATURE_FACTS.filter((fact) => !screenIds.has(fact.screen)).map((fact) => fact.id), [], "機能の索引：事実の画面がどれも SCREENS にある");
  // 1) 画面ごとの項目
  const missingFields = QA_FEATURE_SCREENS.filter((screen) => !screen.name || !screen.aliases?.length || !screen.can || !screen.steps?.length || !Array.isArray(screen.settings) || typeof screen.needs !== "string" || !screen.needs || !Array.isArray(screen.troubles) || !screen.src?.length).map((screen) => screen.id);
  assertEqual(missingFields, [], "機能の索引：画面ごとに 名前・別名・できること・行き方・関連する設定・必要なデータ・困りごと・根拠のファイル がある");
  assertEqual(QA_FEATURE_SCREENS.filter((screen) => !isKnownAppGuideId(screen.guideId)).map((screen) => screen.id), [], "機能の索引：画面ごとに開くボタン（使い方の案内の機能 js/data/qaAppGuide.js）がある");
  assertEqual(QA_FEATURE_SCREENS.flatMap((screen) => screen.troubles.filter((id) => !factById.has(id)).map((id) => `${screen.id}→${id}`)), [], "機能の索引：画面の困りごとが、どれも事実にある");
  assertEqual([...QA_FEATURE_SCREENS, ...QA_FEATURE_FACTS].filter((row) => row.guide && !guideIds.has(row.guide)).map((row) => row.id), [], "機能の索引：遊び方・機能ガイドの項目（guide）が今もある");
  assertEqual(QA_FEATURE_FACTS.filter((fact) => fact.kind && !["trouble", "absent"].includes(fact.kind)).map((fact) => fact.id), [], "機能の索引：事実の種類は trouble・absent だけ");
  // 言葉のまとまり（@名前）が全部あり、正規表現として読める
  const sources = [
    ...QA_FEATURE_SCREENS.flatMap((screen) => screen.aliases),
    ...QA_FEATURE_FACTS.flatMap((fact) => [...fact.k, fact.avoid ?? ""]),
    ...Object.values(QA_APP_GUIDE_KEYS).flatMap((list) => list.map(([word]) => word)),
  ];
  assertEqual([...new Set(sources.flatMap(unknownFeatureWords))], [], "機能の索引：言葉のまとまり（@名前）がどれも QA_FEATURE_WORDS にある");
  const badRegex = Object.entries(QA_FEATURE_WORDS).filter(([, pattern]) => {
    try {
      new RegExp(pattern);
      return false;
    } catch {
      return true;
    }
  }).map(([name]) => name);
  assertEqual(badRegex, [], "機能の索引：言葉のまとまりが正規表現として読める");
  // 2) 根拠のファイルと画面の文字
  const cache = new Map();
  const read = async (file) => {
    if (!cache.has(file)) cache.set(file, await fetchText(`./${file}`));
    return cache.get(file);
  };
  const broken = [];
  for (const row of [...QA_FEATURE_SCREENS, ...QA_FEATURE_FACTS]) {
    for (const check of row.check ?? []) {
      // 【v457】画面の文の中の改行の目印（<wbr>）は、見える文字ではないので外して比べる（文字を大きくしたとき言葉の境目で折るために入れた）
      const raw = await read(check.file);
      const text = raw === null ? null : raw.replace(/<wbr\s*\/?>/gi, "");
      if (text === null || !text.includes(check.text)) broken.push(`${row.id}：${check.file} に「${check.text}」が無い`);
    }
    for (const file of row.src ?? []) if ((await read(file)) === null) broken.push(`${row.id}：根拠のファイル ${file} が無い`);
  }
  assertEqual(broken, [], "機能の索引：画面の文字・根拠のファイルが今のコードにある（ずれたら索引を直す）");
  // 【v447】無い機能の事実は、無いことの根拠（checkAbsent：その文字が画面のファイルに無い）か、画面の文字（check）を持つ。checkAbsent の文字が画面に出てきたら、機能ができたかもしれないので落とす
  assertEqual(QA_FEATURE_FACTS.filter((fact) => fact.kind === "absent" && !(fact.checkAbsent?.length || fact.check?.length)).map((fact) => fact.id), [], "機能の索引：無い機能の事実には、無いことの根拠がある");
  const appeared = [];
  for (const fact of QA_FEATURE_FACTS) {
    for (const check of fact.checkAbsent ?? []) {
      const text = await read(check.file);
      if (text === null || text.includes(check.text)) appeared.push(`${fact.id}：${check.file} に「${check.text}」がある（または読めない）`);
    }
  }
  assertEqual(appeared, [], "機能の索引：無い機能の文字が、今の画面のファイルにまだ無い（出てきたら「ありません」の答えを直す）");
  assertEqual(QA_FEATURE_FACTS.filter((fact) => fact.guideId && !isKnownAppGuideId(fact.guideId)).map((fact) => fact.id), [], "機能の索引：事実の開くボタン（guideId）が使い方の案内にある");
  // 答え・できること・行き方・設定の［ボタンの名前］が、index.html か根拠のファイル（画面の本物のファイル）にある
  const screenById = new Map(QA_FEATURE_SCREENS.map((screen) => [screen.id, screen]));
  const missingLabels = [];
  for (const row of [...QA_FEATURE_SCREENS, ...QA_FEATURE_FACTS]) {
    const screen = row.screen ? screenById.get(row.screen) : row;
    const files = [...new Set(["index.html", ...(row.src ?? []), ...(screen?.src ?? [])])].filter((file) => !GUIDE_DATA.test(file));
    const texts = await Promise.all(files.map(read));
    const labels = [row.a, row.can, row.where, ...(row.steps ?? []), ...(row.settings ?? [])].flatMap(labelsOf);
    for (const label of new Set(labels)) if (!texts.some((text) => text?.includes(label))) missingLabels.push(`${row.id}：［${label}］`);
  }
  assertEqual(missingLabels, [], "機能の索引：答えと行き方のボタンの名前が、今の画面のファイルにある");
  // 3) 自分の言葉で聞くと、その事実が選ばれる
  const missed = QA_FEATURE_FACTS.filter((fact) => {
    const q = `${firstWay(screenById.get(fact.screen).aliases[0])}の${fact.k.map(firstWay).join("、")}はできる？`;
    return matchFeatureFact(q)?.fact.id !== fact.id;
  }).map((fact) => fact.id);
  assertEqual(missed, [], "機能の索引：どの事実も自分の言葉で選ばれる（言葉の組が重なっていない）");
  // 画面も、名前で使い方を聞くと選ばれる（同じ機能を開く画面どうしは、どちらでもよい）
  const missedScreens = QA_FEATURE_SCREENS.filter((screen) => {
    const hit = matchFeatureScreen(`${firstWay(screen.aliases[0])}の使い方を教えて`);
    return !hit || (hit.screen.id !== screen.id && hit.screen.guideId !== screen.guideId);
  }).map((screen) => screen.id);
  assertEqual(missedScreens, [], "機能の索引：どの画面も、名前で使い方を聞くと選ばれる");
  // 4) 使わない質問
  assertEqual(matchFeatureFact("思い出の写真って整理される？", { hasNamedEntity: true }), null, "機能の索引：名前の入った質問には使わない");
  assertEqual(matchFeatureFact("流星群のMVのセンターは誰？"), null, "機能の索引：曲の事実の質問には使わない");
  assertEqual(matchFeatureFact("思い出アルバム"), null, "機能の索引：聞き方の無い名前だけには使わない（今までの案内）");
  assertEqual(matchFeatureScreen("ナツマトペのセンターは？"), null, "機能の索引：画面の答えも、曲の事実の質問には使わない");
  assertEqual(matchFeatureFact("アンコールで歌った曲は？"), null, "機能の索引：「アンコール」をコールの話にしない");
  // 【v447】曲・聖地・予定のデータを絞り込む質問（県・「その中で」・日付・「どの曲」）は、画面の案内にしない
  [
    "沖縄県の聖地で、MVのロケ地になってる場所はどこ？",
    "その中で、ロケ地がファンの推定じゃなくて確認済みのものは？",
    "いまの曲のなかからシングルの表題曲だけ残してくれる？",
    "11月23日から29日の週で、テレビの予定に名前が出てたメンバーは？",
    "2人がどっちも入ってる曲は？",
  ].forEach((q) => assertEqual([matchFeatureFact(q), matchFeatureScreen(q)], [null, null], `機能の索引：データの質問「${q}」には使わない`));
  // 【v447】使い方の続けての質問（一連の会話）：話題を決めた質問と続けて読む
  {
    const talk = createQaConversation();
    const ids = ["今度機種変するんだけど", "写真や動画はどうなる？", "聖地の行った記録は？"].map((q) => answerQuestion(q, { today: "2026-12-14", conversation: talk }).appGuideId);
    assertEqual(ids, ["transfer", "transfer-photo", "seichi-backup"], "機能の索引：機種変更の話の続き（写真や動画は？・聖地の記録は？）");
    const other = createQaConversation();
    const after = ["呪って呪っては何枚目のシングル？", "写真や動画はどうなる？"].map((q) => answerQuestion(q, { today: "2026-12-14", conversation: other }));
    assertEqual(after[1].appGuideId === "transfer-photo", false, "機能の索引：使い方の話のあとでなければ、続けての質問として読まない");
  }
  // 答えの形：開くボタンが正しい・根拠のファイルが付く・試験中は「使える」と言わない
  const conversation = createQaConversation();
  const a = answerQuestion("聖地の種類って1つしか選べないの？", { today: "2026-12-14", conversation });
  assertEqual([a.status, a.featureFactId, (a.actions ?? []).every((action) => isValidQaAction(action)), (a.actions ?? []).length > 0], ["answer", "seichi-multi", true, true], "機能の索引：答え（聖地の種類は複数）と開くボタン");
  const lab = answerFeatureFact(matchFeatureFact("思い出の写真を1本の動画ファイルにして保存できる？"));
  assertEqual([lab.intent, /試験中/.test(lab.text)], ["appGuideUnavailable", true], "機能の索引：試験中の機能は使えると言わない");
  assertEqual(QA_FEATURE_FACTS.filter((fact) => fact.lab).map((fact) => [fact.id, /試験中/.test(fact.a) && !/使えます/.test(fact.a)]).filter(([, ok]) => !ok), [], "機能の索引：試験中の事実の答えは、どれも「試験中」と言い「使えます」と言わない");
  assertEqual(QA_FEATURE_FACTS.filter((fact) => fact.kind === "absent" && !/ありません/.test(fact.a)).map((fact) => fact.id), [], "機能の索引：無い機能の事実は「ありません」と答える");
  const where = answerFeatureFact(matchFeatureFact("称号の対戦の結果はどこで見られる？"), "称号の対戦の結果はどこで見られる？");
  assertEqual(where.text.startsWith("場所は、ホームの上の［称号］"), true, "機能の索引：「どこで？」は場所を先に言う");
  // 手順の形（display steps）：使い方の答えは手順＋画面を開くボタン
  const how = answerQuestion("苦手な曲だけ練習したい", { today: "2026-12-14", conversation: createQaConversation() });
  assertEqual([how.status, how.display?.type, how.display?.rows?.length > 0, (how.actions ?? []).length > 0, (how.actions ?? []).every((action) => isValidQaAction(action))], ["answer", "steps", true, true, true], "機能の索引：使い方の答えは手順の形と開くボタン");
  const trouble = answerQuestion("歌詞が表示されない", { today: "2026-12-14", conversation: createQaConversation() });
  assertEqual([trouble.featureFactId, trouble.display?.type, trouble.display?.title], ["lyrics-missing", "steps", "対処のしかた"], "機能の索引：困りごとの答えは、対処の手順（遊び方・機能ガイドの困ったとき）");
  const screenAnswer = answerFeatureScreen(matchFeatureScreen("ランダム再生クイズってどこ？"), "ランダム再生クイズってどこ？");
  assertEqual([screenAnswer.featureScreenId, screenAnswer.text.startsWith("ランダム再生クイズは、ホームの「ゲームで遊ぶ」"), screenAnswer.display?.type, screenAnswer.actions.length > 0], ["random-quiz", true, "steps", true], "機能の索引：画面の答え（どこ？→ 行き方を先に。手順と開くボタン）");
  // 5) 言い方を変えても当たる（質問の例・開発用の問題とは別の言い方）
  const ways = [
    ["かしがでない", "lyrics-missing"],
    ["曲の音が鳴らないんだけど", "trouble-nosound"],
    ["苦手曲が1曲も出てこない", "weak-empty"],
    ["タイムアタックってスキップできる？", "timeattack-no-skip"],
    ["オンライン対戦の途中で電波が悪くなったら？", "online-disconnect"],
    ["履歴って検索できる？", "history-no-search"],
    ["スマホが故障して引き継ぎコードが出せない", "backup-restore"],
  ];
  assertEqual(ways.map(([q, id]) => [q, matchFeatureFact(q)?.fact.id ?? null]).filter(([q, got], i) => got !== ways[i][1]), [], "機能の索引：言い方を変えても、その事実が選ばれる（ひらがな・話し言葉・〜できない）");
  const screenWays = [
    ["一瞬チャレンジってどうやるの", "instant"],
    ["しゅうろくきょくはどこで見れる", "works"],
    ["せっていってどこ", "settings"],
  ];
  assertEqual(screenWays.map(([q, id]) => [q, matchFeatureScreen(q)?.screen.id ?? null]).filter(([q, got], i) => got !== screenWays[i][1]), [], "機能の索引：言い方を変えても、その画面が選ばれる");
  // 全部ひらがなの質問（音声入力など）：言葉の表で直す。漢字の多い質問は変えない
  assertEqual(normalizeKanaQuestion("いこらぶのいちばんあたらしいきょくってなに"), "＝LOVEの一番新しい曲って何", "ひらがなの言葉：ふだんの書き方に直す");
  assertEqual(normalizeKanaQuestion("野口衣織のセンター曲は？"), "野口衣織のセンター曲は？", "ひらがなの言葉：ひらがなが少ない質問は変えない");
  const kana = answerQuestion("いこらぶのいちばんあたらしいきょくってなに", { today: "2026-12-14", conversation: createQaConversation() });
  assertEqual(kana.status, "answer", "ひらがなの言葉：全部ひらがなの質問に答える");
}
