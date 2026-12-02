// 質問AI：初めての人の質問（2026-12-03新設・R18 本人の依頼「オンラインサイン会とか、Type-A と Type-B の違いとか、初心者向けの質問にも」）。DOM に触れない。
//
// 【答えること】
//   1. 言葉の意味（「オンラインサイン会って何？」「箱推しって？」）：js/data/qaGlossary.js（一般的な意味だけ。公式の情報ではないと書く）
//   2. 初めてのライブ（「持ち物は？」「何時ごろ行けばいい？」「一人でも大丈夫？」）：js/data/liveGuideContent.js（ライブ初心者ガイド）
//   3. CD の Type の違い（「恋、はじめました。の Type-A と Type-B の違いは？」「Type-AとBって何が違うの？」）：js/data/cdBonus.js
// 【決まり】データに書いてあることだけを答える。公演・イベントで変わることは「公式の案内で確認」と書く。
import { QA_GLOSSARY } from "./data/qaGlossary.js";
import { LIVE_GUIDE_FAQ, LIVE_GUIDE_CHECKLIST, LIVE_GUIDE_CHAPTERS } from "./data/liveGuideContent.js";
import { CD_BONUS_WORKS } from "./data/cdBonus.js";
import { SONGS } from "./data/songs.js";
import { cdBonusWorkLabel } from "./cdBonusModel.js";

const make = (status, intent, fields = {}) => ({ status, intent, text: "", details: [], evidence: [], links: [], candidates: [], related: [], ...fields });
const GLOSSARY_EVIDENCE = { label: "アプリが用意した言葉の説明（一般的な意味。＝LOVE の公式の情報ではありません）", checkedAt: null, urls: [] };
const LIVE_GUIDE_EVIDENCE = { label: "ライブ初心者ガイド（アプリの説明。公式の案内の例・制作者の目安を含む）", checkedAt: null, urls: [] };
const CD_EVIDENCE = { label: "CD・特典映像図鑑（TYPE ごとの中身）", checkedAt: null, urls: [] };
const OPEN_LIVE_GUIDE = { label: "ライブ初心者ガイドを開く", target: { kind: "liveGuide" } };

const norm = (text) => String(text ?? "").normalize("NFKC").toLowerCase().replace(/[\s　・\-ー]/g, "");

// ---- 1. 言葉の意味 ----
const ASKS_MEANING = /って(何|なに|なん)|とは|の意味|ってどういう(意味|こと)|って[？?]$|ってなあに|何のこと|なんのこと|って何ですか|ってどんな(もの|イベント|こと)|ってなに|わからない|分からない|知らない/;
export function answerGlossary(rawText) {
  const raw = String(rawText ?? "").normalize("NFKC");
  if (!ASKS_MEANING.test(raw)) return null;
  const text = norm(raw);
  // 長い言葉から（「オンラインサイン会」を「サイン会」より先に）
  const hits = QA_GLOSSARY.flatMap((entry) => entry.words.map((word) => ({ entry, word: norm(word) }))).filter(({ word }) => word.length >= 2 && text.includes(word)).sort((a, b) => b.word.length - a.word.length);
  if (!hits.length) return null;
  const entry = hits[0].entry;
  // 質問が「（言葉）って何？」の形のときだけ（「その曲のセンターって？」「横スタのWアンコって何だった？」のような、データを聞く質問に答えない）
  const at = text.indexOf(hits[0].word);
  const before = text.slice(0, at).replace(/^(ねえ|ねぇ|あの|すみません|そもそも|ちなみに|初心者なんですが|初心者です|初心者なんだけど|よく聞く|よく見る|ライブでよく聞く|ファンの間で)[、,]?/, "").replace(/^(の|って|という|っていう|言葉の|用語の)/, "");
  const after = text.slice(at + hits[0].word.length);
  if (before.length > 0 && !/^(よく聞く|よく見る|みんなが言ってる|ファンが言う)$/.test(before)) return null;
  if (!/^(って|とは|の意味|て)(何|なに|なん|どういう(意味|こと)|どんな(もの|イベント|こと)|なあに)?(のこと|ですか|なの|だっけ|か|って)*[?？。!！]*$|^(が|を)(わからない|分からない|知らない)[?？。]*$|^(とは|の意味)[?？。]*$/.test(after)) return null;
  return make("answer", "glossary", {
    guarded: true,
    text: `「${entry.term}」：${entry.text}`,
    details: [entry.app ?? null, entry.varies ? "やり方・開催の有無・申し込み方法は、イベントごとに違います。＝LOVE の場合は、公式サイト・公式 SNS の案内で確認してください。" : null, "※ アプリが用意した一般的な説明で、公式の情報ではありません。"].filter(Boolean),
    evidence: [GLOSSARY_EVIDENCE],
  });
}

// ---- 2. 初めてのライブ ----
// 【R18】ガイドの段を探す手がかり：[質問の言葉, 段の言葉, 答えに出す行の言葉]
const GUIDE_TOPICS = [
  [/チケット.{0,10}(アプリ|受け取|どう|どこ|電子)|電子チケット.{0,6}(どの|何|アプリ)/, /電子チケット|公式アプリ/, /アプリ|電子チケット/],
  [/ペンライト.{0,10}(大きさ|長さ|サイズ|決まり|ルール|禁止|持ち込)/, /長さ26cm|公式グッズのペンライト/, /長さ|大きい|発光|改造/],
  [/モバイルオーダー/, /モバイルオーダー|バーコード/, /支払|事前決済|バーコード/],
  [/本人確認|身分証/, /本人確認/, /本人確認|身分証/],
  [/転売|譲渡|再発行/, /転売|譲渡/, /転売|譲渡|再発行/],
  // 【R18】グッズの交換（トレード）：ライブ初心者ガイドの決まり
  [/トレード|グッズ(の)?交換/, /トレード/, /トレード|交換/],
];
const LIVE_BEGINNER = /トレード|グッズ(の)?交換|チケット.{0,10}(アプリ|受け取|どう|どこ|電子)|ペンライト.{0,10}(大きさ|長さ|サイズ|決まり|ルール|禁止|持ち込)|モバイルオーダー|転売|譲渡|(初めて|はじめて|初心者|初参戦|初参加)(の)?(ライブ|現場|参戦|コンサート)|ライブ(に|で|って|には|の)?(何|なに)(を)?(持って|持ち物|着て)|持ち物|何時(ごろ|頃|くらい|ぐらい)?(に)?(行|着|会場)|何分前に(行|着)|(一人|ひとり|1人)(で)?(参加|参戦)|(一人|ひとり|1人)で(ライブ|行って|行く|行っ)|コール(を)?(知らな|分からな|わからな)|ペンライト(は|って)?(必要|何本|いる|公式以外|ないと)|ペンラ(は|って)?(必要|何本)|服装|身分証|本人確認|電子チケット|トイレ|写真(は|って)?(撮っ|とっ)(て)?(いい|大丈夫|OK)|雨の日|グッズ(を)?(買わ|の買い方|どうやって|どこで)|推し(が)?(決まって|いない)|メンバーカラー(は|を)?(守|絶対)/;
// 質問の言葉 → よくある質問の答え（ライブ初心者ガイドの LIVE_GUIDE_FAQ）の手がかり
const FAQ_KEYS = [
  [/一人|ひとり|1人/, "一人参加"],
  [/コール(を)?(知らな|分からな|わからな)/, "コールを知らなくても"],
  [/ペンライト(は|って)?何本/, "何本"],
  [/公式以外|ほかのペンライト|他のペンライト/, "公式以外"],
  [/ペンライト(は|って)?(必要|いる|ないと)/, "ペンライトは必要"],
  [/服装|何を着|何着/, "服装"],
  [/何時(ごろ|頃|くらい|ぐらい)?(に)?(行|着|会場)|何分前/, "何分前"],
  [/グッズ(を)?買わ/, "グッズを買わなくても"],
  [/トイレ/, "トイレ"],
  [/写真(は|って)?(撮っ|とっ)/, "写真は撮って"],
  [/メンバーカラー/, "メンバーカラーは絶対"],
  [/推し(が)?(決まって|いない)/, "推しが決まっていなくても"],
  [/身分証|本人確認/, "身分証明書"],
  [/電子チケット/, "電子チケット"],
  [/雨/, "雨の日"],
];
export function answerLiveBeginner(rawText) {
  const raw = String(rawText ?? "").normalize("NFKC");
  if (!LIVE_BEGINNER.test(raw)) return null;
  // 曲・メンバー・公演の名前を聞いている質問（「初めてのライブはいつ？」）は、ほかの答え方に任せる
  if (/(初めて|はじめて|最初)の(ライブ|コンサート)(は|って)?(いつ|どこ|何|なに)/.test(raw) && !/持ち物|持って|何時|服装/.test(raw)) return null;
  // 持ち物（ペンライトの決まりなど、ガイドの段の話題のときは段で答える）
  if (/持ち物|持って(いく|行く|く)|何を持|何持って/.test(raw) && !GUIDE_TOPICS.some(([pattern]) => pattern.test(raw))) {
    return make("answer", "liveBeginner", { guarded: true,
      text: `初めてのライブの持ち物の目安です（ライブ初心者ガイドのチェックリスト）。必須：${LIVE_GUIDE_CHECKLIST.find((group) => group.id === "must").items.map((item) => item.label).join("・")}。`,
      details: LIVE_GUIDE_CHECKLIST.filter((group) => group.id !== "must").map((group) => `${group.title}：${group.items.map((item) => item.label).join("・")}${group.note ? `（${group.note}）` : ""}`).concat(["持ち込めるもの・本人確認書類の種類は、公演ごとの公式の案内で確認してください。"]),
      evidence: [LIVE_GUIDE_EVIDENCE],
      links: [OPEN_LIVE_GUIDE],
    });
  }
  // グッズの買い方
  if (/グッズ(を)?(の)?(買い方|どうやって|どこで|買うには|購入)/.test(raw) && !/買わ/.test(raw)) {
    const chapter = LIVE_GUIDE_CHAPTERS.find((entry) => entry.id === "goods");
    const flow = chapter?.blocks.find((block) => block.title === "基本の流れ");
    if (flow) return make("answer", "liveBeginner", { guarded: true, text: `会場でのグッズの買い方の基本の流れです（ライブ初心者ガイド）：${flow.items.slice(0, 4).join("／")}。`, details: [...flow.items.slice(4), "モバイルオーダーの有無や使い方は、公演によって違います。参加する公演の物販案内を確認してください。"], evidence: [LIVE_GUIDE_EVIDENCE], links: [OPEN_LIVE_GUIDE] });
  }
  const key = FAQ_KEYS.find(([pattern]) => pattern.test(raw));
  const faq = key ? LIVE_GUIDE_FAQ.find((entry) => entry.q.includes(key[1])) : null;
  // 【R18】チケット・ペンライトの決まり・モバイルオーダー：ガイドの章の段（公式の案内の例）から
  const topic = GUIDE_TOPICS.find(([pattern]) => pattern.test(raw));
  if (topic && !faq) {
    const blocks = LIVE_GUIDE_CHAPTERS.filter((chapter) => chapter.id !== "welcome").flatMap((chapter) => chapter.blocks.map((entry) => ({ chapter, block: entry }))).filter(({ block }) => topic[1].test(`${block.title ?? ""} ${(block.items ?? []).join(" ")} ${block.text ?? ""}`));
    // 答えの言葉が入った行がある段を先に
    const block = blocks.find(({ block }) => (block.items ?? [block.text]).some((line) => topic[2].test(line ?? ""))) ?? blocks[0];
    if (block) {
      const lines = block.block.items ?? [block.block.text].filter(Boolean);
      const hit = lines.filter((line) => topic[2].test(line));
      return make("answer", "liveBeginner", { guarded: true, text: `${block.block.title ?? block.chapter.title}（ライブ初心者ガイド）：${(hit.length ? hit : lines).slice(0, 2).join("／")}`, details: [...lines.filter((line) => !hit.includes(line)).slice(0, 4), block.block.kind === "official" ? "過去の公演の公式の案内の例です。決まりは公演ごとに変わることがあるので、参加する公演の案内も確認してください。" : "制作者の説明です。公演ごとの案内も確認してください。"], evidence: [LIVE_GUIDE_EVIDENCE], links: [OPEN_LIVE_GUIDE] });
    }
  }
  if (faq) return make("answer", "liveBeginner", { guarded: true, text: `${faq.q} → ${faq.a}`, details: ["ライブ初心者ガイドの「初心者のよくある質問」より。決まりは公演ごとに変わることがあるので、参加する公演の案内も確認してください。"], evidence: [LIVE_GUIDE_EVIDENCE], links: [OPEN_LIVE_GUIDE] });
  return null;
}

// ---- 3. CD の Type の違い ----
const TYPE_DIFF = /(Type|タイプ|TYPE|形態|通常盤|初回)/i;
const ASKS_DIFF = /違い|違う|ちがい|ちがう|何が違|どう違|差|比べ|どれを買|どれがいい|どっちを買|どっちがいい/;
function workFrom(parsed) {
  const raw = parsed.raw.normalize("NFKC");
  if (parsed.workIds?.length) return CD_BONUS_WORKS.find((work) => work.workId === parsed.workIds[0]) ?? null;
  if (parsed.songIds?.length) {
    const song = SONGS.find((entry) => entry.id === parsed.songIds[0]);
    return CD_BONUS_WORKS.find((work) => work.workId === song?.workId) ?? null;
  }
  // 【R18】「最新シングル」「一番新しいシングル」：発売日がいちばん新しいシングル
  if (/最新(の)?シングル|一番新しいシングル|いちばん新しいシングル/.test(raw)) return CD_BONUS_WORKS.filter((work) => work.kind === "single" && work.releaseDate && (work.types ?? []).length).sort((a, b) => b.releaseDate.localeCompare(a.releaseDate))[0] ?? null;
  const numbered = /(\d{1,2})(?:st|nd|rd|th|枚目)(?:の)?(シングル|アルバム)/i.exec(raw);
  if (numbered) return CD_BONUS_WORKS.find((work) => work.workId === `${numbered[2] === "アルバム" ? "album" : "single"}-${String(numbered[1]).padStart(2, "0")}`) ?? null;
  return null;
}
const typeLine = (type) => {
  const songs = (type.tracks ?? []).filter((track) => !track.instrumental).map((track) => `「${track.title}」`);
  const videos = (type.videos ?? []).map((video) => video.title);
  return `${type.name}（${type.format ?? ""}${type.edition ? `・${type.edition}` : ""}）：${songs.length ? `曲 ${songs.join("・")}` : ""}${type.disc ? `／${type.disc} ${videos.length ? `${videos.slice(0, 3).join("・")}${videos.length > 3 ? ` ほか${videos.length - 3}本` : ""}` : "（中身の登録なし）"}` : ""}${(type.inserts ?? []).length ? `／封入物 ${type.inserts.join("・")}` : ""}`;
};
// 【R18】「劇薬中毒の通常盤には何が入ってる？」「21stシングルで、映像のディスクが付かないCDだけのTYPEは？」
function answerEditionContents(parsed) {
  const raw = parsed.raw.normalize("NFKC");
  const work = workFrom(parsed);
  if (!work || (work.types ?? []).length < 2) return null;
  const cdOnlyAsk = /CDだけ|CDのみ|CD only|ディスクが(付かない|ない|無い)|映像(が|の)?(付かない|ない|無い)/i.test(raw);
  const regularAsk = /通常盤/.test(raw) && /何が|なにが|中身|入って|収録|内容|どの(タイプ|TYPE|Type)|どれ|(は|って)(何|なに)/i.test(raw);
  // 【R18】「何タイプ出てる？」：TYPE の数
  if (!cdOnlyAsk && !regularAsk && /何タイプ|何種類|(タイプ|TYPE|Type)(は|って)?(いくつ|何個|何種|全部で)/i.test(raw) && !/何が入|中身|それぞれ|内容|特典|初回/.test(raw)) {
    return make("answer", "typeCount", { guarded: true, text: `${cdBonusWorkLabel(work)}「${work.title}」の CD は、${work.types.length}タイプです：${work.types.map((type) => `${type.name}（${[type.edition, type.disc ? `${type.disc}付き` : "CD のみ"].filter(Boolean).join("・")}）`).join("、")}。`, answerCount: work.types.length, subjectWorkId: work.workId, evidence: [CD_EVIDENCE] });
  }
  if (!cdOnlyAsk && !regularAsk) return null;
  const regularTypes = work.types.filter((type) => /^通常盤/.test(type.edition ?? ""));
  const types = cdOnlyAsk ? work.types.filter((type) => /CD\s*のみ|CD only/i.test(type.format ?? "") || !type.disc) : regularTypes;
  if (!types.length) return make("notFound", "typeContents", { reason: "noData", guarded: true, text: `${cdBonusWorkLabel(work)}「${work.title}」に${cdOnlyAsk ? "CD だけの TYPE" : "通常盤"}は、登録されていません。`, evidence: [CD_EVIDENCE] });
  return make("answer", "typeContents", { guarded: true, text: `${cdBonusWorkLabel(work)}「${work.title}」の${cdOnlyAsk ? "CD だけ（映像のディスクが付かない）の TYPE" : "通常盤"}は、${types.map((type) => `${type.name}（${type.format ?? ""}${type.edition ? `・${type.edition}` : ""}）`).join("・")}です。`, details: types.map(typeLine), subjectWorkId: work.workId, evidence: [CD_EVIDENCE] });
}

export function answerTypeDifference(parsed) {
  const edition = answerEditionContents(parsed);
  if (edition) return edition;
  const raw = parsed.raw.normalize("NFKC");
  if (!TYPE_DIFF.test(raw) || !ASKS_DIFF.test(raw)) return null;
  const explicit = workFrom(parsed);
  // 「通常盤と初回限定盤の違い」：限定の種類（データの edition）で分けて答える
  if (/通常盤|初回|限定盤/.test(raw) && !/(Type|タイプ)[-\s]?[A-F]/i.test(raw)) {
    const withEdition = explicit ?? CD_BONUS_WORKS.filter((work) => work.kind === "single" && (work.types ?? []).some((type) => /通常盤/.test(type.edition ?? "")) && (work.types ?? []).some((type) => /限定/.test(type.edition ?? ""))).sort((a, b) => String(b.releaseDate).localeCompare(String(a.releaseDate)))[0];
    const first = QA_GLOSSARY.find((entry) => entry.id === "first-press");
    const regular = QA_GLOSSARY.find((entry) => entry.id === "regular");
    return make("answer", "typeDifference", {
      text: `初回限定盤（初回仕様限定盤）は、発売の最初の時期だけの形で、映像のディスクや封入物が付くことが多いです。通常盤は限定ではない形で、CD だけのことが多いです。${withEdition ? `例：${cdBonusWorkLabel(withEdition)}「${withEdition.title}」は、${withEdition.types.map((type) => `${type.name}＝${type.edition ?? "（登録なし）"}（${type.format ?? ""}）`).join("・")}です。` : ""}`,
      details: [withEdition ? withEdition.types.map(typeLine).join("\n") : null, `言葉の説明：${first.text}`, `言葉の説明：${regular.text}`, "※ 例は CD・特典映像図鑑の登録から。言葉の説明はアプリが用意した一般的な説明です。"].filter(Boolean),
      subjectWorkId: withEdition?.workId ?? null,
      guarded: true,
      evidence: [CD_EVIDENCE, GLOSSARY_EVIDENCE],
    });
  }
  const latest = CD_BONUS_WORKS.filter((work) => work.kind === "single" && (work.types ?? []).length >= 2).sort((a, b) => String(b.releaseDate).localeCompare(String(a.releaseDate)))[0];
  const work = explicit ?? latest;
  if (!work || (work.types ?? []).length < 2) return null;
  // 聞かれた TYPE だけ（「Type-A と Type-B」）。言っていなければ全部
  const asked = [...raw.matchAll(/(?:Type|タイプ|TYPE)[-\s]?([A-F])|(?:^|[^A-Za-z])([A-F])(?=[とや、・]|(?:Type|タイプ))/gi)].map((m) => (m[1] ?? m[2]).toUpperCase());
  const types = asked.length >= 2 ? work.types.filter((type) => asked.includes(type.id)) : /通常盤/.test(raw) ? work.types : work.types;
  const lines = types.map(typeLine);
  const sameSongs = new Set(types.map((type) => (type.tracks ?? []).filter((track) => !track.instrumental).map((track) => track.songId).join(","))).size === 1;
  const lead = explicit
    ? `${cdBonusWorkLabel(work)}「${work.title}」の${types.map((type) => type.name).join("・")}の違いです。${sameSongs ? "入っている曲は同じで、" : "入っている曲も違い、"}付いている映像・封入物が違います。`
    : `CD の Type は、同じシングルを、付いている映像（Blu-ray など）や封入物（生写真など）を変えて出したものです。例として、いちばん新しいシングル（${cdBonusWorkLabel(work)}「${work.title}」）の中身です。${sameSongs ? "入っている曲は同じです。" : "Type によって入っている曲も違います。"}`;
  return make("answer", "typeDifference", { text: lead, details: lines, subjectWorkId: work.workId, guarded: true, evidence: [CD_EVIDENCE], links: [{ label: "CD・特典映像図鑑で見る", target: { kind: "cdBonus", workId: work.workId } }] });
}

export function answerBeginnerQuestion(parsed) {
  const type = answerTypeDifference(parsed);
  if (type) return type;
  // メンバー・曲・作品の名前がある質問は、その人・曲のことを聞いている（「きあらちゃんのペンラって何色？」）
  if (parsed.memberIds?.length || parsed.songIds?.length || parsed.workIds?.length || parsed.ambiguousMembers?.length) return null;
  return answerLiveBeginner(parsed.raw) ?? answerGlossary(parsed.raw);
}
