// 質問AI：アプリの使い方の案内（2026-12-07 v441 新設・本人の依頼「質問AIをアプリの使い方の案内係にする」）。DOM に触れない。
//
// 「写真をいっぱい保存したい」「友達と対戦したい」「機種変更したい」「このアプリは何ができるの？」のような質問に、
// 実際にある機能を短く答えて、その画面を開くボタン（actions の appFeature）を付ける。
// 機能の索引は js/data/qaAppGuide.js（行き先は全体検索の索引・特別モード・ホームの入口の名前で持つ）。
// 「どこにあるか」は遊び方・機能ガイド（js/data/guideContent.js の where）から読む（ガイドを直せば、ここの案内も同じになる）。
// 【決まり】索引に無い機能は答えない（ほかの答え方に任せる）。試験中の機能（status: "lab"）は「使える」と答えない。
import { QA_APP_GUIDE, QA_APP_OVERVIEW, QA_APP_GUIDE_KEYS } from "./data/qaAppGuide.js";
import { GUIDE_SECTIONS } from "./data/guideContent.js";
import { APP_SEARCH_FEATURES } from "./data/appSearchFeatures.js";
import * as appUpdatesData from "./data/appUpdates.js";
import { expandFeatureWords } from "./qaFeatureWords.js";

const GUIDE_BY_ID = new Map(GUIDE_SECTIONS.map((section) => [section.id, section]));
const FEATURE_BY_ID = new Map(APP_SEARCH_FEATURES.map((feature) => [feature.id, feature]));
export const QA_APP_GUIDE_BY_ID = new Map(QA_APP_GUIDE.map((entry) => [entry.id, entry]));
// 【v441 fix-qa】avoid：この言い方を含む質問には当てない（「写真集を探したい」「メンバーの写真を探したい」は自分の写真の質問ではない）
const WORDS = QA_APP_GUIDE.map((entry) => ({ entry, patterns: entry.words.map((word) => new RegExp(word, "i")), avoid: entry.avoid ? new RegExp(entry.avoid, "i") : null }));

// 【v442 qa-r30】ひらがなをカタカナにそろえる（音声入力の「いんとろくいず」「たいむあたっく」を索引の言葉に当てる）
export const foldKana = (text) => String(text ?? "").replace(/[ぁ-ゖ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) + 0x60));
const KEYS = Object.entries(QA_APP_GUIDE_KEYS ?? {})
  .map(([id, list]) => ({ entry: QA_APP_GUIDE.find((item) => item.id === id), keys: list.map(([word, weight]) => ({ pattern: new RegExp(foldKana(expandFeatureWords(word)), "i"), weight })) }))
  .filter((row) => row.entry);
const AVOID = new Map(WORDS.map(({ entry, avoid }) => [entry.id, avoid]));
// 2段目で使い方の質問と読む言い方（1段目の USAGE に足して）：「〜できたりする？」「〜載ってる？」「どこにまとまってるの？」「どういう機能？」「消えちゃうの？」
const USAGE_SOFT = /(でき|探せ|見れ|見られ|使え|作れ)たりする|載って(る|ます)|まとまって(る|ます)|どういう機能|どんな機能|どんな(クイズ|モード|遊び|ゲーム)|どういう(クイズ|モード|遊び|ゲーム)|(クイズ|モード)(って|とは)(何|なに|なん)|何が入|なにが入|どう使|使うの|開くの|どこに(ある|まとま|残|入)|残るの|消え(ちゃう|る|ます)|なくなる|られる[？?]?$|れる[？?]?$/;
const norm = (text) => String(text ?? "").normalize("NFKC").replace(/[\s　]/g, "").replace(/[？?！!。．.]+$/, "");

// 使い方を聞く言い方（〜したい・〜するには・やり方・どうやって・どこで・できる？）
const USAGE = /たい|どうするの|には(どう|何を?)する|たくて|には$|には[、,]|(って|は|も)?ある[？?]?$|ありますか|方法|やり方|仕方|どうやって|どうやったら|どうすれば|どうしたら|使い方|使える|できる|できます|どこで|どこから|どこにある|残し方|作り方|撮り方|見方|入れ方|方を教えて|ってどうやる|ってどこ|って何|ってなに|とは$|って[?？]?$|教えて|したいんだけど|(は|って)?どこ[？?]?$|やれる|遊べる|[でれせ]る[？?]$/;
// 数・量を聞く質問（「称号は何個ある？」）は、使い方ではなく事実の質問
// 特定のライブ・会場・日付・作品を名指しした質問（「東京ドーム公演の日をカレンダーで見たい」「2ndアルバムの曲一覧が見たい」）は、
// その事実・その画面に答える今までの答え方に任せる（機能の一般の案内で上書きしない）
const SPECIFIC_TARGET = /[^\s、。]{2,}(ドーム|アリーナ|スタジアム|競技場|ホール|劇場|会館|資料館|公園|ハマスタ)|\d+(月|\/)\d+|\d+日|周年|ANNIVERSARY|紅白|\d+(st|nd|rd|th)|(1|2|3|4|5|一|二|三|四|五)(枚目|作目)|初日|千秋楽|何曜日|何日/i;
const COUNT_ASK = /何(個|曲|人|回|種類|件|本|枚|つ|か所|箇所|カ所|ヶ所)|いくつ|どれくらい|どのくらい|全部で/;
// 【v442 qa-r30】データに載っているかを聞く質問（「それって聖地巡礼のデータに載ってる？」）は、使い方の質問ではない
const DATA_ASK = /(データ|記録|図鑑|一覧|索引)(に|には|で)(は)?(載|のって|ある|入って)|(それ|これ|あれ|その|この)(って|は)?.{0,12}載って/;
// 強い言い方（ほかの答え方が答えを出していても、使い方の案内を優先してよい）：主語が自分の操作で、曲・人の名前が無い短い質問
const STRONG_USAGE = /たい|たくて|には$|方法|やり方|仕方|どうやって|どうやったら|どうすれば|どうしたら|使い方|残し方|作り方|撮り方|入れ方/;
const PHOTO_FEATURE = /^(photo-|album$|story$|video-|seichi-backup$|transfer-photo$)/;
const POINTER = /(この|その|あの|さっきの|前の)(曲|人|子|メンバー|ライブ|公演|CD|シングル|アルバム|MV|場所|聖地)/;
// 「このアプリは何ができるの？」
const OVERVIEW = /(この|本)?アプリ(って|は|で|の)?(何|なに|なん)(が|を|に)?(でき|する|やれ|使え)|アプリ.{0,8}(できること|何に使え|何ができ)|(この|本)?アプリ(って|は)?(何|なに)(のアプリ|もの)|アプリの(機能|できること)(を)?(全部|一覧|教えて|は)|何ができるアプリ|できることは(何|なに)?|使い方を教えて$|^(使い方|このアプリの使い方)$|結局(何|なに|なん)ができる|アプリ.{0,4}機能(を|は)?.{0,6}(全部|ざっと|一覧|まとめて)|(この)?アプリ(に|って|は)?どんな機能/;

// 質問に当たる機能（いちばん長く当たったもの）。当たらなければ null
export function matchAppGuide(rawText) {
  const text = norm(rawText);
  if (!text) return null;
  let best = null;
  WORDS.forEach(({ entry, patterns, avoid }) => {
    if (avoid?.test(text)) return;
    patterns.forEach((pattern) => {
      const hit = pattern.exec(text);
      if (hit && (!best || hit[0].length > best.length)) best = { entry, length: hit[0].length };
    });
  });
  return best;
}

// 【v442 qa-r30】2段目：言葉の重みの合計で機能を選ぶ（QA_APP_GUIDE_KEYS）。合計 3 以上・2番目より多いときだけ。迷えば null
export function matchAppGuideScored(rawText) {
  const text = foldKana(norm(rawText));
  if (!text) return null;
  const scored = KEYS.map(({ entry, keys }) => {
    if (AVOID.get(entry.id)?.test(rawText)) return { entry, score: 0 };
    return { entry, score: keys.reduce((sum, key) => sum + (key.pattern.test(text) ? key.weight : 0), 0) };
  }).sort((a, b) => b.score - a.score);
  const [best, second] = scored;
  if (!best || best.score < 3 || best.score <= (second?.score ?? 0)) return null;
  return { entry: best.entry, length: 0, scored: true, score: best.score };
}

// 機能の名前で選ぶのは、やり方そのものを聞く言い方のときだけ（「〜したい」は、名前が一般の言葉と重なるので使わない）
const NAME_USAGE = /使い方|やり方|どうやって|どうやったら|どうすれば|どうしたら|開き方|どこから開/;
// 【v442 qa-r30】機能の名前（画面の名前と同じ。かっこの中は除く）がそのまま質問にあるか。いちばん長く当たった名前の機能。当たらなければ null
const NAME_KEYS = QA_APP_GUIDE.map((entry) => ({ entry, name: foldKana(norm(String(entry.name ?? "").replace(/（.*?）/g, ""))) })).filter((row) => row.name.length >= 4);
export function matchAppGuideName(rawText) {
  const text = foldKana(norm(rawText));
  if (!text) return null;
  const hits = NAME_KEYS.filter((row) => text.includes(row.name) && !AVOID.get(row.entry.id)?.test(rawText)).sort((a, b) => b.name.length - a.name.length);
  if (!hits.length || (hits[1] && hits[1].name.length === hits[0].name.length)) return null;
  return { entry: hits[0].entry, length: hits[0].name.length, scored: true, byName: true };
}

// 機能の行き先（main.js の openSearchTarget が受け取る形）。行き先が今の索引に無ければ null
export function appGuideTarget(entryId) {
  const entry = QA_APP_GUIDE_BY_ID.get(entryId);
  const open = entry?.open;
  if (!open) return null;
  if (open.feature) {
    const feature = FEATURE_BY_ID.get(open.feature);
    return feature ? { kind: "feature", action: feature.action } : null;
  }
  if (open.mode) return { kind: "feature", action: { type: "specialMode", modeId: open.mode } };
  if (open.click) return { kind: "feature", action: { type: "click", selector: open.click } };
  return null;
}
export const isKnownAppGuideId = (entryId) => Boolean(appGuideTarget(entryId));

const openLabel = (entry) => entry.openLabel ?? `${entry.name.replace(/（.*?）$/, "")}を開く`;
function guideAction(entry, label = null) {
  if (!entry || !isKnownAppGuideId(entry.id)) return null;
  return { type: "open", screen: "appFeature", params: { featureId: entry.id }, label: label ?? openLabel(entry) };
}
const GUIDE_EVIDENCE = { label: "アプリの機能の索引（このアプリに今ある画面・機能だけ。遊び方・機能ガイドと同じ説明）", checkedAt: null, urls: [] };

// 答えの形（js/qaEngine.js の result と同じ項目）。leadSentences：まず見せる文の数（残りは［詳しく見る］）
function make(fields) {
  return { status: "answer", details: [], evidence: [GUIDE_EVIDENCE], links: [], candidates: [], related: [], note: null, leadSentences: 1, ...fields };
}

// 新しい機能（js/data/appUpdates.js の新しい順の3件。データの形が変わっても落ちないように、あるものだけ使う）
function latestUpdates() {
  const list = Array.isArray(appUpdatesData.APP_UPDATES) ? appUpdatesData.APP_UPDATES : [];
  return list.filter((item) => item && typeof item.title === "string" && typeof item.date === "string").slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)).slice(0, 3);
}
const formatDate = (iso) => {
  const [y, m, d] = String(iso).split("-").map(Number);
  return y && m && d ? `${m}月${d}日` : "";
};

// 使い方の質問の答え。使い方の質問でなければ null
//   options.strongOnly：ほかの答え方がもう答えを出しているとき（強い言い方の質問だけ答える）
export function answerAppGuide(rawText, { strongOnly = false, hasNamedEntity = false, genericBase = false } = {}) {
  const text = norm(rawText);
  if (!text) return null;
  // 【v442 qa-r30】「［参考写真と比べる］の使い方を教えて」：機能の名前があれば、全体の案内よりその機能を優先する
  const featureFirst = /使い方を教えて$/.test(text) && text.length > 8 && (matchAppGuide(text) || matchAppGuideScored(text) || matchAppGuideName(text));
  if (OVERVIEW.test(text) && !hasNamedEntity && !featureFirst) {
    const rows = QA_APP_OVERVIEW.map((group) => `${group.label}：${group.text}`);
    return make({
      intent: "appGuideOverview",
      text: "＝LOVE の曲で遊ぶクイズ、曲・歌詞・コール、ライブとメンバーの情報、聖地巡礼、写真の思い出づくりができます。",
      details: rows,
      notes: ["くわしい使い方は［遊び方・機能ガイド］にまとめています。", "ここで「〜したい」と聞くと、その機能の画面を案内します（例：写真をいっぱい保存したい・友達と対戦したい）。"],
      actions: [guideAction(QA_APP_GUIDE_BY_ID.get("guide"), "遊び方・機能ガイドを開く")].filter(Boolean),
      nextQuestions: ["写真をいっぱい保存したい", "友達と対戦したい", "コールを覚えたい"],
    });
  }
  // 【v442 qa-r30】試験中の機能（動画の書き出し）の言葉があれば、ほかの機能（写真の保存・ストーリー）より先に「まだ使えない」と答える
  const labHit = WORDS.find(({ entry, patterns, avoid }) => entry.status === "lab" && !avoid?.test(text) && patterns.some((pattern) => pattern.test(text)));
  const softUsage = USAGE_SOFT.test(text) && !DATA_ASK.test(text);
  const hit = (labHit ? { entry: labHit.entry, length: 0 } : null) ?? matchAppGuide(text) ?? (USAGE.test(text) || softUsage ? matchAppGuideScored(text) ?? (NAME_USAGE.test(text) ? matchAppGuideName(text) : null) : null);
  if (!hit) return null;
  const { entry } = hit;
  // 使い方を聞く言い方が無い質問（「称号は何個？」「音源って何？」）は、ほかの答え方に任せる。新しい機能の質問だけは「何？」でよい
  // 機能の名前だけの短い質問（「スライドショー」「機種変更」）も使い方の質問として読む
  // 試験中の機能（動画の書き出し）は、名前が出たら使い方を聞いていなくても「まだ使えない」と答える
  // 【v441 fix-qa V-04】anyAsk の機能（機種変更・バックアップ）は、話題そのものがやり方の質問なので、「〜するときは？」「写真はどうなる？」も使い方として読む（数を聞く質問は除く）
  const usage = entry.status === "lab" || (hit.scored && !COUNT_ASK.test(text) && !DATA_ASK.test(text)) || (softUsage && !COUNT_ASK.test(text)) || ((USAGE.test(text) && !COUNT_ASK.test(text)) || entry.id === "updates" || text.length <= hit.length + 2 || (entry.anyAsk && !COUNT_ASK.test(text)));
  if (!usage) return null;
  // 曲・人の名前や「この曲」「その人」がある質問（「Be Selfishのコールを覚えたい」「この曲のコールを練習したい」）は、
  // その曲・人の画面へ案内する答え方（js/qaActions.js）に任せる
  // 【v445 qa】ただし写真の機能（飾る・保存・アルバム・バックアップ）は、「このライブの写真」でも行き先は同じなので案内する
  if (hasNamedEntity || (POINTER.test(text) && !PHOTO_FEATURE.test(entry.id))) return null;
  if (entry.status !== "lab" && SPECIFIC_TARGET.test(text)) return null;
  // 試験中の機能（動画の書き出し）は、ほかの答え方が答えを出していても「まだ使えない」と答える（使えると誤解させない）
  // ほかの答え方が答えを出した質問は、上書きしない（試験中の機能だけは例外）。
  // ただし、ほかの答えが一覧の数だけの答え（YouTube 出演図鑑の本数など）で、使い方をはっきり聞く短い質問
  // （「動画をまとめて見たい」）なら、使い方で答える
  // 【v448 appguide】一覧の数だけの答え（YouTube・公式 NEWS）のときは、「どこ（で見る）？」と場所を聞く短い質問も使い方で答える
  if (strongOnly && entry.status !== "lab" && !(genericBase && (STRONG_USAGE.test(text) || softUsage || entry.anyAsk || /どこ/.test(text)) && text.length <= 40)) return null;
  return answerAppGuideEntry(entry);
}

// 【v442 qa-r30】機能1つの案内の答え（会話の続き「それってどこから開くの？」でも同じ答えを出す）
//   whereFirst：「どこから開くの？」の続きでは、場所（無ければ答えの下のボタン）を先に言う
export function answerAppGuideEntry(entryOrId, { whereFirst = false } = {}) {
  const entry = typeof entryOrId === "string" ? QA_APP_GUIDE_BY_ID.get(entryOrId) : entryOrId;
  if (!entry) return null;
  const guide = entry.guide ? GUIDE_BY_ID.get(entry.guide) : null;
  const where = guide?.where ? `場所：${guide.where}` : null;
  if (whereFirst && entry.status !== "lab" && entry.id !== "updates") {
    const base = answerAppGuideEntry(entry);
    const lead = guide?.where ? `${entry.name.replace(/（.*?）$/, "")}の場所は、${guide.where}です。` : `この下の［${openLabel(entry)}］から開けます。`;
    return { ...base, text: `${lead}${base.text}`, leadSentences: 1 };
  }
  const notes = [where, ...(entry.notes ?? [])].filter(Boolean);
  const also = entry.also ? QA_APP_GUIDE_BY_ID.get(entry.also) : null;
  if (entry.status === "lab") {
    return make({ intent: "appGuideUnavailable", text: entry.can, notes, actions: [guideAction(entry)].filter(Boolean), appGuideId: entry.id });
  }
  if (entry.id === "updates") {
    const updates = latestUpdates();
    return make({
      intent: "appGuide",
      // 【v448 appguide】「アプリのお知らせどこ」に場所を先に答える（ベルの場所は entry.can。画面に出るのは最初の2文）
      text: updates.length ? `${entry.can}最近増えたのは、${updates.map((item) => `「${item.title}」`).join("・")}などです。` : entry.can,
      details: updates.map((item) => `${formatDate(item.date)}：${item.title}`),
      leadSentences: 2,
      actions: [guideAction(entry, "新しい機能の一覧を開く")].filter(Boolean),
      appGuideId: entry.id,
    });
  }
  const actions = [guideAction(entry), also ? guideAction(also) : null].filter(Boolean);
  if (guide && actions.length < 2) actions.push({ type: "open", screen: "appGuide", params: { sectionId: guide.id }, label: "使い方を読む" });
  return make({ intent: "appGuide", text: entry.can, notes, actions: actions.slice(0, 2), appGuideId: entry.id, leadSentences: entry.leadSentences ?? 1 });
}

// 遊び方・機能ガイドの項目があるか（ボタン appGuide の確かめ）
export const isKnownGuideSection = (sectionId) => GUIDE_BY_ID.has(sectionId);

// 【v442 qa-r30】使い方の答えのあとの短い続き（「それってどこから開くの？」「そこへはどうやって行くの？」「その機能の使い方は？」）
const FOLLOW_UP = /^(じゃあ|では|で)?[、,]?(それ|そこ|その機能|その画面|これ|あれ)(って|は|の|へ|に|を)?.{0,12}(どこ|開|使い方|やり方|どうやって|どうすれば|どうしたら|行け|行く)/;
export function readAppGuideFollowUp(rawText) {
  const text = norm(rawText);
  return text.length <= 24 && FOLLOW_UP.test(text);
}
