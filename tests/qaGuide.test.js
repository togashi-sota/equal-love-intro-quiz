// 【2026-12-07 v441 新設】質問AI：アプリの使い方の案内（js/qaAppGuide.js・js/data/qaAppGuide.js）と、
// 聖地のおすすめ・推しメンの聖地・まだ行っていない聖地・ライブ会場（js/qaSeichiGuide.js）、答えを短くする見せ方（js/qaAnswerView.js）のテスト。
// 質問は本人の依頼の一覧そのもの（評価の問題集の文は入れていない）。期待はデータから作る。
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { QA_APP_GUIDE, QA_APP_OVERVIEW } from "../js/data/qaAppGuide.js";
import { matchAppGuide, appGuideTarget, QA_APP_GUIDE_BY_ID } from "../js/qaAppGuide.js";
import { answerSeichiGuide, readSeichiGuideAsk, normalizeSeichiWords, QA_SEICHI_GUIDE_SPOT_COUNT } from "../js/qaSeichiGuide.js";
import { QA_SEICHI_TRAITS_TEXT } from "../js/data/qaSeichiTraits.js";
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_SEARCH_SPOTS } from "../js/data/seichiSearchSummary.js";
import { APP_SEARCH_FEATURES } from "../js/data/appSearchFeatures.js";
import { GUIDE_SECTIONS } from "../js/data/guideContent.js";
import { SPECIAL_MODES } from "../js/specialModesScreen.js";
import { isValidQaAction, qaActionToTarget } from "../js/qaActions.js";
import { buildQaAnswerView, findMissingInView } from "../js/qaAnswerView.js";
import { readQaDeviceContext } from "../js/qaDeviceContext.js";
import { setQaNewsProvider } from "../js/qaNewsBridge.js";
import { setYoutubeAppearanceSnapshotForTest } from "../js/youtubeAppearanceData.js";
import { loadSeedCalendarForQaTests } from "./qaNatural.test.js";
import { QA_FAKE_YOUTUBE, QA_FAKE_NEWS } from "./fixtures/qa/qaFakeSources.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-07";
// 決まった順の 0〜1 の数（mulberry32）
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const ask = (question, options = {}) => answerQuestion(question, { today: TODAY, conversation: createQaConversation(), random: seeded(7), ...options });
const NOGUCHI = "noguchi-iori";

async function fetchText(path) {
  const response = await fetch(path, { cache: "no-store" });
  return response.ok ? response.text() : "";
}

// ---- 1. 索引の形と、行き先が今もあるか（古くならない仕組み）----
async function runIndexTests() {
  const ids = QA_APP_GUIDE.map((entry) => entry.id);
  assertEqual(ids.length, new Set(ids).size, "索引：id が重ならない");
  const featureIds = new Set(APP_SEARCH_FEATURES.map((feature) => feature.id));
  const modeIds = new Set(SPECIAL_MODES.map((mode) => mode.id));
  const guideIds = new Set(GUIDE_SECTIONS.map((section) => section.id));
  const html = await fetchText("./index.html");
  const broken = [];
  QA_APP_GUIDE.forEach((entry) => {
    entry.words.forEach((word) => {
      try {
        new RegExp(word);
      } catch {
        broken.push(`${entry.id}：言い方の正規表現 ${word}`);
      }
    });
    if (!entry.can || !entry.name) broken.push(`${entry.id}：名前・できること`);
    const open = entry.open ?? {};
    if (open.feature && !featureIds.has(open.feature)) broken.push(`${entry.id}：全体検索の機能 ${open.feature} が無い`);
    if (open.mode && !modeIds.has(open.mode)) broken.push(`${entry.id}：特別モード ${open.mode} が無い`);
    if (entry.guide && !guideIds.has(entry.guide)) broken.push(`${entry.id}：ガイドの項目 ${entry.guide} が無い`);
    if (entry.also && !QA_APP_GUIDE_BY_ID.has(entry.also)) broken.push(`${entry.id}：2つ目のボタン ${entry.also} が無い`);
    const target = appGuideTarget(entry.id);
    if (!target) broken.push(`${entry.id}：行き先を作れない`);
    // 行き先のボタン（ホームの入口）が index.html に今もあるか
    const selector = target?.action?.selector ?? null;
    if (selector) {
      const id = /^#([\w-]+)$/.exec(selector)?.[1];
      const attr = /^\[data-home-action="([\w-]+)"\]$/.exec(selector)?.[1];
      if (id && !html.includes(`id="${id}"`)) broken.push(`${entry.id}：index.html に id="${id}" が無い`);
      if (attr && !html.includes(`data-home-action="${attr}"`)) broken.push(`${entry.id}：index.html に ${selector} が無い`);
      if (!id && !attr && !/^[.#][\w-]+$/.test(selector)) broken.push(`${entry.id}：行き先の形 ${selector}`);
      if (/^\.[\w-]+$/.test(selector) && !html.includes(selector.slice(1))) broken.push(`${entry.id}：index.html に ${selector} が無い`);
    }
    if (!["ok", "lab", undefined].includes(entry.status)) broken.push(`${entry.id}：status`);
  });
  // 画面の文言が今も残っているか（作り直して文言が消えたら、案内の文も直す）
  for (const entry of QA_APP_GUIDE) {
    for (const check of entry.check ?? []) {
      // 【v457】改行の目印（<wbr>）は見える文字ではないので外して比べる
      const text = String(check.file === "index.html" ? html : await fetchText(`./${check.file}`)).replace(/<wbr\s*\/?>/gi, "");
      if (!text.includes(check.text)) broken.push(`${entry.id}：${check.file} に「${check.text}」が無い`);
    }
  }
  assertEqual(broken, [], "索引：言い方・行き先（全体検索の機能・特別モード・ホームの入口・ガイドの項目）・画面の文言が、今のアプリにある");
  assertEqual(QA_APP_GUIDE.length >= 40, true, `索引：機能の数（${QA_APP_GUIDE.length}）`);
  assertEqual(QA_APP_OVERVIEW.flatMap((group) => group.ids).every((id) => QA_APP_GUIDE_BY_ID.has(id)), true, "索引：「何ができる？」の例は、どれも索引の機能");
  // 試験中の機能は「使える」と答えない
  const lab = QA_APP_GUIDE.filter((entry) => entry.status === "lab");
  assertEqual(lab.map((entry) => entry.id), ["video-export"], "索引：試験中は動画の書き出しだけ");
  assertEqual(lab.every((entry) => /試験中|まだ/.test(entry.can) && !/できます。$/.test(entry.can)), true, "索引：試験中の機能の文は「まだ・試験中」");
}

// ---- 2. 本人の依頼の使い方の質問（全部）----
const USAGE_CASES = [
  ["写真をいっぱい保存したい", "photo-save"],
  ["動画をまとめて見たい", "video-watch"],
  ["写真をかわいく加工したい", "photo-decorate"],
  ["アルバムを作りたい", "album"],
  ["イントロクイズをしたい", "intro-quiz"],
  ["歌詞クイズで遊びたい", "lyrics-quiz"],
  ["友達と対戦したい", "battle"],
  ["コールを覚えたい", "call"],
  ["曲を聴きたい", "listen"],
  ["音源を入れたい", "audio-import"],
  ["苦手な曲を練習したい", "weak-songs"],
  ["推しメンを設定したい", "oshi"],
  ["称号を獲得したい", "achievements"],
  ["バックアップしたい", "backup"],
  ["機種変更したい", "transfer"],
  ["新しい機能は何？", "updates"],
];
function runUsageTests() {
  USAGE_CASES.forEach(([question, id]) => {
    const answer = ask(question);
    const actions = answer.actions ?? [];
    assertEqual([answer.status, answer.intent, answer.appGuideId], ["answer", "appGuide", id], `使い方：「${question}」→ ${id}`);
    assertEqual(actions.length >= 1 && actions.every((action) => isValidQaAction(action) && qaActionToTarget(action)), true, `使い方：「${question}」→ 開くボタンが確かめられる`);
    assertEqual(actions[0]?.params?.featureId, id, `使い方：「${question}」→ 1つ目のボタンはその機能`);
  });
  const overview = ask("このアプリは何ができるの？");
  assertEqual([overview.status, overview.intent, overview.details.length, overview.actions?.[0]?.params?.featureId], ["answer", "appGuideOverview", QA_APP_OVERVIEW.length, "guide"], "使い方：「このアプリは何ができるの？」→ まとまりの一覧と、遊び方・機能ガイド");
  // 公開していない機能
  ["動画を書き出したい", "思い出動画を作りたい", "写真を1本の動画にできる？"].forEach((question) => {
    const answer = ask(question);
    assertEqual([answer.intent, /試験中/.test(answer.text), /使えます|できます/.test(answer.text.replace(/使えません/g, ""))], ["appGuideUnavailable", true, false], `使い方：「${question}」→ 試験中で一般には使えないと答える`);
  });
  // 事実を聞く質問は、使い方の案内にしない
  [["称号は何個ある？", "appGuide"], ["モードは全部でいくつあるの？", "appGuide"], ["流星群のロケ地は？", "appGuide"], ["Be Selfishのコールを覚えたい", "appGuide"]].forEach(([question, not]) => {
    assertEqual(ask(question).intent !== not, true, `使い方：「${question}」は使い方の案内で答えない`);
  });
  // 特定のライブ・日付・作品を名指しした質問は、その事実の答えを残す（機能の一般の案内で上書きしない）
  ["さいたまスーパーアリーナ公演の日をカレンダーで見たい", "3rdアルバムの曲の一覧を見たい", "12月31日の予定をカレンダーで見たい"].forEach((question) => {
    assertEqual(ask(question).intent !== "appGuide", true, `使い方：「${question}」は機能の一般の案内で上書きしない`);
  });
  // 条件を重ねた事実の質問・MV の場所の質問は、おすすめにしない
  ["野口衣織の出身県にある聖地のうち、MVのロケ地になった曲は？", "流星群のMVの場所に行きたいんだけど、どこ？"].forEach((question) => {
    assertEqual(/^seichi(Recommend|GuideNone)$/.test(ask(question).intent), false, `聖地：「${question}」はおすすめで上書きしない`);
  });
  // 誤変換・言い方の揺れ
  assertEqual(matchAppGuide("動画をまとめてみたい")?.entry.id ?? null, "video-watch", "言い方：ひらがなの「みたい」（音声入力）でも当てる");
}

// ---- 3. 聖地の質問（本人の依頼の一覧・全部）----
function runSeichiTests() {
  const device = { oshiMemberIds: [NOGUCHI], mostOshiMemberId: NOGUCHI, wishSpotIds: [], visitedSpotIds: [] };
  const cases = [
    ["近くの聖地巡礼スポットは？", "appNavigation"],
    ["近くの聖地は？", "appNavigation"],
    ["近くの政治巡礼スポット", "appNavigation"],
    ["おすすめの聖地は？", "seichiRecommend"],
    ["おすすめのMV撮影地は？", "seichiRecommend"],
    ["推しメンの聖地は？", "seichiRecommend"],
    ["野口衣織に関連する聖地は？", "seichiRecommend"],
    ["東京のおすすめ聖地は？", "seichiRecommend"],
    ["海外の聖地は？", "seichiOverseas"],
    ["イコラブが出演したライブ会場は？", "seichiLiveVenues"],
    ["今度行くならどこがおすすめ？", "seichiRecommend"],
    ["まだ行っていない聖地は？", "seichiUnvisited"],
    ["聖地巡礼の写真の残し方は？", "appGuide"],
    ["写真を比較するには？", "appGuide"],
    ["自分だけの聖地を作るには？", "appGuide"],
  ];
  cases.forEach(([question, intent]) => {
    const answer = ask(question, { device });
    assertEqual([answer.status, answer.intent], ["answer", intent], `聖地：「${question}」→ ${intent}`);
    assertEqual((answer.actions ?? []).length >= 1 && answer.actions.every((action) => isValidQaAction(action)), true, `聖地：「${question}」→ 開くボタンがある`);
    // 営業・訪問できることを言い切らない
    assertEqual(/営業中|今すぐ行け|今も入れ|必ず入れ/.test(`${answer.text}${(answer.details ?? []).join("")}`), false, `聖地：「${question}」→ 営業・入れることを言い切らない`);
  });
  // 近くの聖地：質問AI は現在地を使わない（一覧の画面へ）
  const near = ask("近くの聖地は？");
  assertEqual([near.actions?.[0]?.params?.near, /現在地を使いません/.test(near.text)], [true, true], "聖地：近く → 一覧の画面へ（質問AI は現在地を使わない）");
  // 推しメン：この端末の設定を使ったと書く・その人ゆかりの場所だけ
  const oshi = ask("推しメンの聖地は？", { device });
  const spotById = new Map(SEICHI_SEARCH_SPOTS.map((row) => [row[0], row]));
  assertEqual([oshi.spotIds.every((id) => (spotById.get(id)?.[6] ?? []).includes(NOGUCHI)), /この端末の推しメン/.test(oshi.deviceNote ?? ""), /外へ送っていません/.test(oshi.deviceNote ?? "")], [true, true, true], "聖地：推しメンの聖地 → 推しメンゆかりの場所・端末の設定を使ったと書く");
  const unset = ask("推しメンの聖地は？", { device: { oshiMemberIds: [], wishSpotIds: [], visitedSpotIds: [] } });
  assertEqual([unset.intent, unset.actions?.[0]?.params?.featureId], ["seichiOshiUnset", "oshi"], "聖地：推しメンが未登録 → 登録の案内");
  // 東京のおすすめ：東京都の場所だけ
  const tokyo = ask("東京のおすすめ聖地は？");
  assertEqual(tokyo.spotIds.every((id) => spotById.get(id)?.[2] === "東京都"), true, "聖地：東京のおすすめ → 東京都の場所だけ");
  // MV 撮影地のおすすめ：MV の曲がある場所だけ
  const mv = ask("おすすめのMV撮影地は？");
  assertEqual(mv.spotIds.every((id) => (spotById.get(id)?.[5] ?? []).length > 0), true, "聖地：MV 撮影地のおすすめ → MV の曲がある場所だけ");
  // 誤変換
  assertEqual(normalizeSeichiWords("おすすめの政治巡礼スポット"), "おすすめの聖地巡礼スポット", "誤変換：政治巡礼 → 聖地巡礼");
  assertEqual(normalizeSeichiWords("この生地は柔らかい"), "この生地は柔らかい", "誤変換：巡礼の付かない「生地」は直さない");
  assertEqual(ask("おすすめの政治巡礼スポットは？").intent, "seichiRecommend", "誤変換：「おすすめの政治巡礼スポット」もおすすめ");
}

// ---- 4. おすすめの絞り方・ばらつき・端末の記録 ----
function runRecommendTests() {
  const traits = new Map(String(QA_SEICHI_TRAITS_TEXT).split(/\s+/).filter(Boolean).map((item) => item.split(":")));
  const spot = new Map(SEICHI_SPOTS.map((item) => [item.spotId, item]));
  // 表がデータ本体と同じ（本体に無い新しい場所は、表に無くてもよい＝確かさ不明として扱う）
  const mismatch = [...traits].filter(([id, code]) => {
    const s = spot.get(id);
    if (!s) return true;
    return code !== `${s.status === "confirmed" ? "c" : "f"}${s.visit === "ok" ? "o" : s.visit === "outside-only" ? "x" : "n"}${s.closed ? "1" : "0"}`;
  });
  assertEqual(mismatch, [], "おすすめ：確かさ・訪問の表が、聖地のデータ本体と同じ（違えば node tools/qa/build-seichi-traits.mjs で作り直す）");
  assertEqual(QA_SEICHI_GUIDE_SPOT_COUNT, SEICHI_SEARCH_SPOTS.length, "おすすめ：索引の全部の場所を候補にする");
  // 訪問をおすすめしない場所・閉館は出さない（いろいろな乱数で）
  const banned = new Set(SEICHI_SPOTS.filter((s) => s.visit === "no-visit" || s.closed).map((s) => s.spotId));
  const firsts = new Set();
  let bad = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const answer = answerSeichiGuide("おすすめの聖地は？", { random: seeded(seed) });
    answer.spotIds.forEach((id) => banned.has(id) && bad++);
    firsts.add(answer.spotIds.join(","));
  }
  assertEqual(bad, 0, "おすすめ：訪問をおすすめしない場所・閉館した場所は出さない");
  assertEqual(firsts.size >= 10, true, `おすすめ：毎回同じではない（40回で ${firsts.size} 通り）`);
  // 同じ乱数なら同じ答え（テストできる）
  assertEqual(answerSeichiGuide("おすすめの聖地は？", { random: seeded(3) }).spotIds, answerSeichiGuide("おすすめの聖地は？", { random: seeded(3) }).spotIds, "おすすめ：同じ乱数なら同じ");
  // 確認済みを優先（推定も外さない）：40回のうち、確認済みの割合が全体の割合より高い
  const confirmedShare = SEICHI_SEARCH_SPOTS.filter((row) => spot.get(row[0])?.status === "confirmed").length / SEICHI_SEARCH_SPOTS.length;
  let confirmed = 0;
  let total = 0;
  for (let seed = 1; seed <= 40; seed++) answerSeichiGuide("おすすめの聖地は？", { random: seeded(seed) }).spotIds.forEach((id) => { total++; if (spot.get(id)?.status === "confirmed") confirmed++; });
  assertEqual(confirmed / total >= confirmedShare, true, `おすすめ：確認済みを優先（${confirmed}/${total}・全体 ${Math.round(confirmedShare * 100)}%）`);
  // 推定の場所は、理由に「ファン調査による推定」と書く
  const fanTokyo = answerSeichiGuide("東京のおすすめ聖地は？", { random: seeded(11) });
  fanTokyo.spotIds.forEach((id, index) => {
    const label = spot.get(id)?.status === "confirmed" ? "確認済み" : "ファン調査による推定";
    assertEqual(fanTokyo.details[index].includes(label), true, `おすすめ：理由に確かさ（${label}）`);
  });
  // 行きたい（♡）は上げる・行った場所は後回し・まだ行っていない聖地は行った場所を出さない
  const wishId = "otaru-canal";
  let wishHits = 0;
  for (let seed = 1; seed <= 20; seed++) if (answerSeichiGuide("おすすめの聖地は？", { random: seeded(seed), device: { wishSpotIds: [wishId] } }).spotIds.includes(wishId)) wishHits++;
  assertEqual(wishHits >= 5, true, `おすすめ：♡行きたいの場所は選ばれやすい（20回で ${wishHits}回）`);
  const visitedAll = SEICHI_SEARCH_SPOTS.map((row) => row[0]).filter((id) => id !== wishId);
  const unvisited = answerSeichiGuide("まだ行っていない聖地は？", { random: seeded(5), device: { visitedSpotIds: visitedAll.slice(0, 200) } });
  assertEqual([unvisited.intent, unvisited.spotIds.some((id) => visitedAll.slice(0, 200).includes(id)), /行った記録（200件）/.test(unvisited.deviceNote)], ["seichiUnvisited", false, true], "まだ行っていない：行った場所を出さない・端末の記録を使ったと書く");
  // 「ほかのおすすめは？」：前に出した場所を除く
  const conversation = createQaConversation();
  const first = answerQuestion("おすすめの聖地は？", { today: TODAY, conversation, random: seeded(9) });
  const second = answerQuestion("ほかのおすすめは？", { today: TODAY, conversation, random: seeded(9) });
  assertEqual([second.intent, second.spotIds.some((id) => first.spotIds.includes(id))], ["seichiRecommend", false], "おすすめ：「ほかのおすすめは？」→ 前に出した場所を除いて選び直す");
  // 場所だけを変える聞き直し：前の答えの条件（ライブ会場）は残す。聖地の答えのあとでなければ使わない
  const venueTalk = createQaConversation();
  answerQuestion("＝LOVEが出演したライブ会場で聖地になっている所は？", { today: TODAY, conversation: venueTalk, random: seeded(3) });
  const kyushu = answerQuestion("じゃあ九州は？", { today: TODAY, conversation: venueTalk, random: seeded(3) });
  assertEqual([kyushu.intent, kyushu.spotIds.length > 0 && kyushu.spotIds.every((id) => ["福岡県", "佐賀県", "長崎県", "熊本県", "大分県", "宮崎県", "鹿児島県", "沖縄県"].includes(SEICHI_SEARCH_SPOTS.find((row) => row[0] === id)?.[2]))], ["seichiLiveVenues", true], "聞き直し：「じゃあ九州は？」→ 九州のライブ会場だけ");
  assertEqual(answerQuestion("海外の聖地は？", { today: TODAY, conversation: venueTalk, random: seeded(3) }).intent, "seichiOverseas", "聞き直し：「海外の聖地は？」は聖地の答えのあとでも新しい質問として読む");
  assertEqual(answerQuestion("じゃあ九州は？", { today: TODAY, conversation: createQaConversation(), random: seeded(3) }).intent !== "seichiLiveVenues", true, "聞き直し：前に聖地の答えが無ければ使わない");
  // 場所の名前の無い「近く」→ 近くの聖地の一覧へ。海外 → 国ごとの数
  const nearHere = ask("今いるところから近い撮影地ある？");
  assertEqual([nearHere.actions?.[0]?.params?.near, /現在地を使いません/.test(nearHere.text)], [true, true], "近く：場所の名前が無い「近い撮影地」→ 近くの聖地の一覧へ（質問AI は現在地を使わない）");
  const abroad = ask("国外の聖地はいくつ？");
  assertEqual([abroad.intent, abroad.spotIds.length > 0 && abroad.spotIds.every((id) => Boolean(SEICHI_SEARCH_SPOTS.find((row) => row[0] === id)?.[7]?.country))], ["seichiOverseas", true], "海外：国外の聖地の数 → 国ごとの数（海外の場所だけ）");
  // 読み取り
  assertEqual(readSeichiGuideAsk("北海道でおすすめのロケ地は？")?.area, "北海道", "読み取り：地域");
  assertEqual(readSeichiGuideAsk("流星群の撮影地は？"), null, "読み取り：おすすめ・一覧でない聖地の質問は、今までの答え方に任せる");
}

// ---- 5. 答えを短く（見せ方）----
function runViewTests() {
  const near = ask("近くの聖地は？");
  const view = buildQaAnswerView(near);
  assertEqual([view.lead.length, view.more.length > 0, findMissingInView(near, view)], [1, true, []], "見せ方：近くの聖地 → 最初の1文だけ見せ、現在地の扱いは［詳しく見る］");
  const overseas = ask("海外の聖地は？");
  const overseasView = buildQaAnswerView(overseas);
  assertEqual([overseasView.visibleRows, overseasView.hiddenCount > 0], [0, true], "見せ方：海外の聖地 → 国ごとの一覧はたたむ");
  const guide = ask("写真をいっぱい保存したい");
  const guideView = buildQaAnswerView(guide);
  assertEqual([guideView.lead.length, guideView.notes.length > 0, guide.note], [1, true, null], "見せ方：使い方の案内 → 1文と、補足は［詳しく見る］");
  const recommend = ask("おすすめの聖地は？", { device: { oshiMemberIds: [NOGUCHI], wishSpotIds: [], visitedSpotIds: [] } });
  const recommendView = buildQaAnswerView(recommend);
  assertEqual([recommendView.lead.length, Boolean(recommendView.deviceNote), recommendView.notes.some((line) => /公式の案内で確かめて/.test(line))], [1, true, true], "見せ方：おすすめ → 1文・端末の記録を使ったことは見える所・行く前の確認は［詳しく見る］");
}

// ---- 6. 端末の記録を読むだけ（位置は読まない）----
function runDeviceTests() {
  const memory = new Map([["equalLoveSeichi.v1", JSON.stringify({ version: 1, wish: { "otaru-canal": 5 }, visits: [{ visitId: "visit-0001", spotId: "mt-moiwa", date: "2026-12-01", method: "gps", memo: "メモ", createdAt: 3 }], routes: [] })]]);
  const storage = { getItem: (key) => memory.get(key) ?? null, setItem: () => { throw new Error("書かない"); }, removeItem: () => { throw new Error("消さない"); } };
  const context = readQaDeviceContext(storage);
  assertEqual([context.wishSpotIds, context.visitedSpotIds, Object.keys(context).sort()], [["otaru-canal"], ["mt-moiwa"], ["mostOshiMemberId", "oshiMemberIds", "visitedSpotIds", "wishSpotIds"]], "端末：行きたい・行った場所の id だけを読む（日付・メモ・位置は読まない・書かない）");
  const broken = readQaDeviceContext({ getItem: () => "{壊れた" });
  assertEqual([broken.wishSpotIds, broken.visitedSpotIds], [[], []], "端末：壊れた記録でも落ちない");
}


// ---- 7. 【v441 fix-qa】第三者レビュー review2 の V-04〜V-07（機種変更・バックアップ・前の人の引き継ぎ・昔の写真）----
// 言い換えも入れる（その1文だけに合わせない）。事実は画面（index.html の引き継ぎの画面）とコード（photoStudioZipBackup.js）で確かめた
const leadText = (answer) => buildQaAnswerView(answer).lead.join("");
const buttonIds = (answer) => (answer.actions ?? []).map((action) => action.params?.featureId ?? null);
// ボタンが実際に押す入口（引き継ぎの画面の2つのバックアップのボタンと同じ）
const buttonTargets = (answer) => (answer.actions ?? []).map((action) => qaActionToTarget(action)?.action?.selector ?? null);
const BACKUP_BUTTONS = ["#device-transfer-photo-backup", "#device-transfer-seichi-backup"];
function runFixQaTests() {
  // V-04 機種変更
  ["機種変更するときは？", "スマホ買い替えたらデータはどうなる？", "iPhoneに乗り換えるときの注意は？", "機種変更の前にやることは？"].forEach((question) => {
    const answer = ask(question);
    assertEqual([answer.status, answer.appGuideId, /引き継ぎ/.test(leadText(answer)), /写真・動画は引き継ぎコードでは移らない/.test(leadText(answer)), buttonIds(answer)[0]], ["answer", "transfer", true, true, "transfer"], `V-04：「${question}」→ 引き継ぎの案内と、写真・動画は移らないことを最初に見せる`);
  });
  ["スマホを変えるとき写真はどうなる？", "新しいスマホにしたら写真って消える？", "機種変したら思い出アルバムはどうなる？"].forEach((question) => {
    const answer = ask(question);
    assertEqual([answer.status, answer.appGuideId, /写真・動画は、引き継ぎコードでは移りません/.test(leadText(answer)), buttonTargets(answer)], ["answer", "transfer-photo", true, BACKUP_BUTTONS], `V-04：「${question}」→ 推測の質問として断らず、写真・動画の2つのバックアップへ`);
  });
  ["新しいスマホのCMに出てるメンバーは？", "引き継ぎは何回できる？"].forEach((question) => {
    assertEqual(/^transfer/.test(ask(question).appGuideId ?? ""), false, `V-04：「${question}」は機種変更の案内にしない（CM・数の質問）`);
  });
  // V-05 バックアップ：写真・動画は自動では残らないことを、まず見せる文に
  ["バックアップのやり方", "バックアップってどうやるの？", "データのバックアップ"].forEach((question) => {
    const answer = ask(question);
    const lead = leadText(answer);
    assertEqual([answer.appGuideId, /記録は自動でバックアップ/.test(lead), /写真・動画は自動では残りません/.test(lead), /思い出の写真・動画と聖地巡礼/.test(lead), buttonTargets(answer)], ["backup", true, true, true, BACKUP_BUTTONS], `V-05：「${question}」→ 記録は自動・写真と動画は自分でバックアップ（最初の答えに）`);
  });
  ["写真のバックアップは？", "写真って自動で保存される？", "写真が消えないようにしたい"].forEach((question) => {
    const answer = ask(question);
    assertEqual([answer.appGuideId, /自動では残りません/.test(leadText(answer)), /聖地巡礼/.test(leadText(answer))], ["photo-backup", true, true], `V-05：「${question}」→ 写真・動画は自動では残らない・2つのバックアップ`);
  });
  // フォトスタジオのバックアップには動画も入る（v438 の .zip）。「動画はこのファイルに入りません」と言わない
  const photoBackup = QA_APP_GUIDE.find((entry) => entry.id === "photo-backup");
  assertEqual([/動画/.test(photoBackup.can), [...(photoBackup.notes ?? [])].some((line) => /動画はこのファイルに入りません/.test(line))], [true, false], "V-05：フォトスタジオのバックアップに動画も入る（古い説明を残さない）");
  // V-06 使い方の質問は、前の人・曲の話を引き継がない（注も出さない）
  [["野口衣織に関連する聖地は？", "動画だけまとめて見たい", "video-watch"], ["Be Selfishのセンターは？", "機種変更するときは？", "transfer"], ["佐々木舞香の誕生日は？", "スライドショーで見たい", "video-watch"], ["野口衣織に関連する聖地は？", "昔の写真を探したい", "photo-find"]].forEach(([first, second, id]) => {
    const conversation = createQaConversation();
    ask(first, { conversation });
    const answer = ask(second, { conversation });
    const fresh = ask(second);
    assertEqual([answer.appGuideId, answer.contextNote ?? null, answer.effectiveQuestion ?? null, answer.text, buttonIds(answer)], [id, null, null, fresh.text, buttonIds(fresh)], `V-06：「${first}」のあとの「${second}」→ 前の名前を引き継がず、最初から聞いたときと同じ答え`);
  });
  // 使い方の質問のあとも、人の続きの質問は今までどおり（さっきの話題に戻れる）
  {
    const conversation = createQaConversation();
    ask("佐々木舞香の誕生日は？", { conversation });
    ask("スライドショーで見たい", { conversation });
    assertEqual(/佐々木舞香/.test(ask("出身は？", { conversation }).text), true, "V-06：使い方の質問をはさんでも、前の人の続きの質問（出身は？）には答えられる");
  }
  // V-07 昔の写真を探す → 思い出アルバムの［探す］・年ごとのふり返り（写真集・グッズの候補にしない）
  ["昔の写真を探したい", "2019年の写真を探したい", "前に撮った写真を見つけたい", "写真を年ごとに見たい", "古い動画を探す方法"].forEach((question) => {
    const answer = ask(question);
    assertEqual([answer.status, answer.appGuideId, /［探す］/.test(leadText(answer)), /年・月でふり返る/.test(leadText(answer)), buttonIds(answer)[0]], ["answer", "photo-find", true, true, "photo-find"], `V-07：「${question}」→ 思い出アルバムの［探す］と年ごとのふり返り`);
  });
  ["写真集を探したい", "ジャケット写真を探したい", "MVの写真を探したい", "メンバーの写真を探したい"].forEach((question) => {
    assertEqual(ask(question).appGuideId === "photo-find", false, `V-07：「${question}」は自分の写真の探し方にしない`);
  });
}

export async function runQaGuideTests() {
  await loadSeedCalendarForQaTests();
  setYoutubeAppearanceSnapshotForTest(QA_FAKE_YOUTUBE);
  setQaNewsProvider(() => QA_FAKE_NEWS);
  await runIndexTests();
  runUsageTests();
  runSeichiTests();
  runRecommendTests();
  runViewTests();
  runDeviceTests();
  runFixQaTests();
}
