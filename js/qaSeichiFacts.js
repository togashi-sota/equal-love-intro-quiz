// 質問AI：聖地の情報そのもの（確定か推定か・どうして聖地か・情報の出どころ・場所の種類・関係する曲とメンバー）に答える（2026-12-07 v442 qa-r30 新設）。DOM に触れない。
//
// 例：「藻岩山の聖地の情報って確定？それとも推定？」「宇都宮動物園はどうしてイコラブの聖地なの？」「角島大橋が撮影地だっていう情報の出どころは？」
//     「北海きたえーるってどんな種類の聖地？」、会話の続き「その情報って公式なの？」「その中で確認済みのところは？」
// 使うとき：今までの答え方が、聞かれたこと（確かさ・理由・出どころ…）に答えていない答え（見つからない・画面の案内・「登録されています」だけ）のとき。
// 【決まり】
//   ・使うのは、聖地の小さな索引（seichiSearchSummary）・確かさの表（qaSeichiTraits）・根拠の表（qaSeichiFacts）だけ。聖地のデータ本体は読まない。
//   ・ファン調査による推定は、必ず「推定」と書く（公式の情報のように言わない）。私的な場所は表に無い（聖地のデータに載せていない）。
//   ・出典の URL は持たない（場所のページの［情報源を見る］へ案内する）。
import { SEICHI_SEARCH_SPOTS } from "./data/seichiSearchSummary.js";
import { QA_SEICHI_TRAITS_TEXT } from "./data/qaSeichiTraits.js";
import { QA_SEICHI_FACTS } from "./data/qaSeichiFacts.js";
import { SONGS } from "./data/songs.js";
import { MEMBERS } from "./data/members.js";
import { findSpotsInText, SEICHI_NON_MV_LINKS, quoteTitle } from "./qaSeichiAsk.js";

const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
const MEMBER_BY_ID = new Map(MEMBERS.map((member) => [member.id, member]));
const NON_MV = new Set(SEICHI_NON_MV_LINKS);
const ROW_BY_ID = new Map(SEICHI_SEARCH_SPOTS.map((row) => [row[0], row]));
const STATUS = new Map(
  String(QA_SEICHI_TRAITS_TEXT)
    .split(/\s+/)
    .filter(Boolean)
    .map((item) => {
      const [id, code = ""] = item.split(":");
      return [id, code[0] === "c" ? "confirmed" : code[0] === "f" ? "fan" : "unknown"];
    })
);
const SPOTS_OF_SONG = new Map();
SEICHI_SEARCH_SPOTS.forEach((row) => (row[5] ?? []).forEach((songId) => {
  if (NON_MV.has(`${row[0]}--${songId}`)) return;
  if (!SPOTS_OF_SONG.has(songId)) SPOTS_OF_SONG.set(songId, []);
  SPOTS_OF_SONG.get(songId).push(row[0]);
}));

// 聞いていること（1つの質問に2つあれば、両方答える）
const ASPECTS = [
  ["certainty", /確定|推定|確か(なの|な情報|められ|め済)|本当(に|なの)|ほんと(に|なの|う)|確認(済|され|でき)|うわさ|噂|信頼|公式(なの|の情報|に(確か|発表|認め)|か[？?]?$|情報)/],
  ["reason", /どうして|なぜ|なんで(?!す)|何で(聖地|イコラブ|＝LOVE)|理由|きっかけ|何があった|なにがあった|どういう(関係|つながり|ゆかり|場所)|ゆかり/],
  ["source", /出どころ|出所|情報源|ソース|出典|どこ(の|から)?の?情報|根拠|どこで(知|分か|わか)/],
  ["kind", /(どんな|何の|なんの|どういう)(種類|場所|ところ|スポット)|種類/],
  ["songs", /(どの|何の|なんの|何て|なんて)(曲|MV)|曲(は|って)?[？?]?$/i],
  ["places", /(ロケ地|撮影地|撮影場所|撮った(場所|ところ))(って|は|を|が)?(どこ|教えて|知りたい)/],
  ["members", /(誰|だれ|メンバー)(が|は)?.{0,8}(行|訪|来|関係|ゆかり|撮)|行った(の|メンバー|人)|(訪れた|訪問した)(の|メンバー|人)/],
];
export function readSeichiFactAspects(rawText) {
  const text = String(rawText ?? "").normalize("NFKC");
  return ASPECTS.filter(([, re]) => re.test(text)).map(([name]) => name);
}
// 会話の続きで、前の答えの場所を指す言葉（「そこ」「その情報」「その場所」「その中で」）
const POINTS_SPOT = /そこ|その(場所|聖地|情報|ロケ地|撮影地|スポット)|それ(って|は)|^(じゃあ)?(公式|確定|推定)/;
const POINTS_LIST = /その(中|うち)|このうち|そのなか|それらの/;

const statusLabel = (id) => ({ confirmed: "確認済み", fan: "ファン調査による推定" }[STATUS.get(id)] ?? "確かさ不明");
const spotName = (id) => ROW_BY_ID.get(id)?.[1] ?? id;
const spotWhere = (id) => {
  const row = ROW_BY_ID.get(id);
  return row ? `「${row[1]}」（${row[2]}${row[3] ?? ""}）` : `「${id}」`;
};
const songsOf = (id) => (ROW_BY_ID.get(id)?.[5] ?? []).filter((songId) => SONG_BY_ID.has(songId) && !NON_MV.has(`${id}--${songId}`));
const membersOf = (id) => (ROW_BY_ID.get(id)?.[6] ?? []).map((memberId) => MEMBER_BY_ID.get(memberId)?.name).filter(Boolean);
const EVIDENCE = { label: "聖地巡礼の記録（場所の確かさ・根拠の文・情報源の種類。出典は聖地巡礼の場所のページの［情報源を見る］）", checkedAt: null, urls: [] };

function certaintySentence(id) {
  const status = STATUS.get(id);
  if (status === "confirmed") return `${spotWhere(id)}は、確認済みの聖地です（公式の発表・メンバーや施設の公式の投稿などで確かめられています）。`;
  if (status === "fan") return `${spotWhere(id)}は、ファン調査による推定の聖地です（公式には撮影地として発表されていません）。`;
  return `${spotWhere(id)}の確かさは、アプリに登録されていません。`;
}

// 1か所について、聞かれたことに答える
function answerOneSpot(id, aspects) {
  const [evidenceText, kinds] = QA_SEICHI_FACTS[id] ?? ["", ""];
  const row = ROW_BY_ID.get(id);
  const songs = songsOf(id).map((songId) => quoteTitle(SONG_BY_ID.get(songId).title));
  const members = membersOf(id);
  const parts = [];
  aspects.forEach((aspect) => {
    if (aspect === "certainty") parts.push(certaintySentence(id));
    if (aspect === "reason") parts.push(`${spotWhere(id)}が聖地として登録されている理由：${evidenceText || "根拠の文は登録されていません"}（${statusLabel(id)}）。`);
    if (aspect === "source") parts.push(`${spotWhere(id)}の情報の出どころ（情報源の種類）は、${kinds ? kinds.split("／").join("・") : "登録されていません"}です（${statusLabel(id)}）。`);
    if (aspect === "kind") parts.push(`${spotWhere(id)}は、聖地巡礼では「${row?.[4] ?? "種類不明"}」として登録されています（${statusLabel(id)}）。`);
    if (aspect === "songs") parts.push(songs.length ? `${spotWhere(id)}が撮影地の MV は、${songs.join("・")}です（${statusLabel(id)}）。` : `${spotWhere(id)}は、MV の撮影地としては登録されていません。`);
    if (aspect === "members") parts.push(members.length ? `${spotWhere(id)}に関係するメンバー（登録上）は、${members.join("・")}です（${statusLabel(id)}）。` : `${spotWhere(id)}に関係するメンバーは、登録されていません。`);
  });
  // 根拠の文は、理由を聞いていなくても詳しく見る に入れる（答えの確かさを確かめられるように）
  const details = [
    `確かさ：${statusLabel(id)}`,
    evidenceText && !aspects.includes("reason") ? `根拠：${evidenceText}` : null,
    kinds && !aspects.includes("source") ? `情報源の種類：${kinds.split("／").join("・")}` : null,
    "くわしい出典は、聖地巡礼の場所のページの［情報源を見る］で見られます。",
  ].filter(Boolean);
  return { text: parts.join(""), details };
}

// options：base（今までの答え）・conversation。答えなければ null
// 聖地の話だと分かる言葉（無ければ、前の答えが聖地の場所で、それを指しているときだけ）
const SEICHI_CONTEXT = /聖地|巡礼|ロケ地|撮影地|撮影場所|撮った場所|スポット/;
export function answerSeichiFact(rawText, { base = null, conversation = null } = {}) {
  const text = String(rawText ?? "").normalize("NFKC");
  const aspects = readSeichiFactAspects(text);
  if (!aspects.length) return null;
  const lastSpots = Array.isArray(conversation?.seichiFactSpots) ? conversation.seichiFactSpots : [];
  if (!SEICHI_CONTEXT.test(text) && !(lastSpots.length && (POINTS_SPOT.test(text) || POINTS_LIST.test(text)))) return null;
  // 会話の続き「その中で確認済み（推定）のところは？」：前の答えの場所の一覧を、確かさで絞る
  if (POINTS_LIST.test(text) && lastSpots.length >= 2 && aspects.includes("certainty")) {
    const wantFan = /推定/.test(text) && !/確認済|確定|公式/.test(text);
    const hits = lastSpots.filter((id) => STATUS.get(id) === (wantFan ? "fan" : "confirmed"));
    const label = wantFan ? "ファン調査による推定" : "確認済み";
    if (!hits.length) return result({ status: "notFound", reason: "noData", text: `前の答えの場所（${lastSpots.length}か所）に、${label}の場所はありません。`, spotIds: [] });
    return result({ text: `前の答えの場所のうち、${label}の場所は${hits.map((id) => `「${spotName(id)}」`).join("・")}です。`, details: hits.map((id) => `${spotName(id)}：${QA_SEICHI_FACTS[id]?.[0] ?? ""}`), spotIds: hits });
  }
  // 場所を1つに決める：質問の中の名前 → 会話の続きなら前の答えの場所（1か所のとき）
  let spots = findSpotsInText(text, { minScore: 3 }).map((spot) => spot.spotId);
  // 同じ点の場所が2つ以上（「角島大橋」と、名前に角島が入るホテル）：名前（かっこの前）がそのまま質問にある場所が1つなら、それにする
  if (spots.length > 1) {
    const exact = spots.filter((id) => text.includes(String(spotName(id)).replace(/[（(].*$/, "").replace(/(周辺|付近|あたり|界隈)$/, "").trim()));
    if (exact.length === 1) spots = exact;
  }
  if (spots.length !== 1 && POINTS_SPOT.test(text) && lastSpots.length === 1) spots = lastSpots;
  if (spots.length === 1 && !(aspects.length === 1 && aspects[0] === "places")) {
    const { text: answerText, details } = answerOneSpot(spots[0], aspects);
    return result({ text: answerText, details, spotIds: spots, refs: [{ type: "spot", id: spots[0] }], sourceRecords: [{ file: "js/data/seichiSpots.js", key: spots[0] }] });
  }
  // 曲の撮影地の確かさ（「Be Selfish の MV の撮影地って公式？推定？」）：曲の撮影地を全部、確かさ付きで
  const songId = base?.answerSongId ?? (conversation?.lastAnswerSongId && POINTS_SPOT.test(text) ? conversation.lastAnswerSongId : null);
  const songSpots = songId ? SPOTS_OF_SONG.get(songId) ?? [] : [];
  if (songSpots.length && (aspects.includes("certainty") || aspects.includes("source") || aspects.includes("places"))) {
    const song = SONG_BY_ID.get(songId);
    const lines = songSpots.map((id) => `${spotName(id)}：${statusLabel(id)}${aspects.includes("source") && QA_SEICHI_FACTS[id]?.[1] ? `（情報源：${QA_SEICHI_FACTS[id][1].split("／").join("・")}）` : ""}`);
    const all = new Set(songSpots.map((id) => STATUS.get(id)));
    const lead = aspects.includes("places") && !aspects.includes("certainty") && !aspects.includes("source") ? `${[...new Set(songSpots.map((id) => ROW_BY_ID.get(id)?.[2]).filter(Boolean))].join("・")}にあります` : all.size === 1 && all.has("confirmed") ? "すべて確認済みです" : all.size === 1 && all.has("fan") ? "すべてファン調査による推定です（公式には発表されていません）" : "確認済みと推定がまざっています";
    return result({ text: `${quoteTitle(song.title)}の MV の撮影地（聖地巡礼に${songSpots.length}か所）は、${lead}：${lines.slice(0, 6).join("・")}${songSpots.length > 6 ? " など" : ""}。`, details: songSpots.slice(0, 12).map((id) => `${spotName(id)}：${QA_SEICHI_FACTS[id]?.[0] ?? ""}`), spotIds: songSpots, answerSongId: songId });
  }
  return null;
}

function result(fields) {
  return { status: "answer", intent: "seichiFact", details: [], evidence: [EVIDENCE], links: [], candidates: [], related: [], note: null, ...fields };
}

// 今までの答えが、聞かれたこと（確かさ・理由・出どころ…）に答えていないか（置きかえてよいか）
const REPLACEABLE = new Set(["unknown", "appNavigation", "seichiSpotInfo", "droppedCondition", "memberUnknownAttribute", "memberRecordSearch", "memberTextSearch", "resultFilter", "ambiguousReference", "unresolvedReference"]);
export function shouldUseSeichiFact(base, aspects) {
  if (!base || !aspects.length) return false;
  if (REPLACEABLE.has(base.intent) || base.status === "unknown") return true;
  // 曲のまとめだけを答えた答え（「〇〇のロケ地ってどこ？」）は、撮影地の一覧で置きかえる。MV の撮影地を答えた答え（mvPlace・seichiReverse）は置きかえない
  if (base.intent === "songSummary") return aspects.includes("places");
  return false;
}

// 答えの場所を会話に残す（次のターンの「その情報って公式？」「その中で確認済みは？」のため）
export function rememberSeichiFactSpots(conversation, answer) {
  if (!conversation || !answer) return;
  const ids = Array.isArray(answer.spotIds) && answer.spotIds.length ? answer.spotIds : (answer.refs ?? []).filter((ref) => ref?.type === "spot").map((ref) => ref.id);
  conversation.seichiFactSpots = ids.filter((id) => ROW_BY_ID.has(id)).slice(0, 30);
}
