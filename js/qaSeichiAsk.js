// 【R25】質問AI：聖地（MV の撮影地）を場所から引く質問（2026-12-05 新設）。DOM に触れない。
// 今までの答え方は「曲 → 撮影地」だけだった。ここでは逆向きと数・確かさの周りを、聖地の小さな索引（全体検索用）と MV の台帳で答える。
//  1) 場所 → MV の曲：「富士急ハイランドがロケ地になってるMVは何の曲？」「北海道でロケしたMVってある？」「角島のあたりで撮ったMV」
//  2) 場所が聖地か：「那須ハイランドパークってイコラブの聖地なの？」
//  3) 曲 → 撮影地の数：「流星群のMVのロケ地って、聖地のデータに何か所のってる？」
//  4) 同じ県：「劇薬中毒のMVのロケ地がある県で、ほかにMVを撮った曲ってある？」
//  5) 訪問をおすすめしない撮影地（学校・大学など）の行き方：案内しない
//  6) 聖地のデータに無い場所（「首里城がロケ地のMV」）：無いと答える（同じ県の別の場所で代わりに答えない）
// 聖地のデータ本体（大きい）は読まない（js/data/seichiSearchSummary.js と js/data/seichiMvLedger.js だけ）。
import { SONGS } from "./data/songs.js";
import { SEICHI_SEARCH_SPOTS } from "./data/seichiSearchSummary.js";
import { SEICHI_MV_LEDGER } from "./data/seichiMvLedger.js";
import { normalizeTerm } from "./qaText.js";
import { matchLength } from "./qaRecords.js";
import { makeResultSet, songItems } from "./qaResultSet.js";

const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
const LEDGER_BY_SONG = new Map(SEICHI_MV_LEDGER.map((row) => [row.songId, row]));
// 聖地の索引の「場所と曲」のうち、MV ではない登場（CM・YouTube・イベントでその場所に出た曲）。MV の撮影地を聞かれたときは数えない。
// 聖地のデータ本体（seichiAppearances.js）から作った表。テスト（tests/qaR25.test.js）で、データ本体と同じかを確かめる
// 【v437 海外】海外の聖地を入れて、ソウルの番組（SBS 人気歌謡『恋、はじめました。』）の1件が増えた
// 【v460 qa9】第77回紅白（NHKホール、テレビ・出場予定）の「とくべチュ、して」を足した（v460 seichi9 の追加。MV の撮影地ではない）
// 【v471 data】NHK大阪ホールの「うたコン」（テレビ。とくべチュ、して）を足した（MV の撮影地ではない）
// 【v473 data】新国立劇場の日本レコード大賞（テレビ。第67回 とくべチュ、して／第68回 恋、はじめました。）を足した（MV の撮影地ではない）
export const SEICHI_NON_MV_LINKS = ["miyashita-park--zettai-idol-yamenaide", "yomiuriland--the-5th", "ariake-kita-ryokudo-park--last-note-shika-shiranai", "nhk-hall--gekiyaku-chudoku", "nhk-hall--tokubechu-shite", "seoul-city--koi-hajimemashita", "nhk-osaka-hall--tokubechu-shite", "new-national-theatre-tokyo--tokubechu-shite", "new-national-theatre-tokyo--koi-hajimemashita"];
const NON_MV = new Set(SEICHI_NON_MV_LINKS);
const SPOTS = SEICHI_SEARCH_SPOTS.map((row) => ({ spotId: row[0], name: row[1], prefecture: row[2], city: row[3] ?? "", kind: row[4] ?? "", songIds: (row[5] ?? []).filter((id) => SONG_BY_ID.has(id) && !NON_MV.has(`${row[0]}--${id}`)) }));
const PREFECTURES = [...new Set(SPOTS.map((spot) => spot.prefecture))];
const ALL_PREFECTURES = ["北海道", "青森県", "岩手県", "宮城県", "秋田県", "山形県", "福島県", "茨城県", "栃木県", "群馬県", "埼玉県", "千葉県", "東京都", "神奈川県", "新潟県", "富山県", "石川県", "福井県", "山梨県", "長野県", "岐阜県", "静岡県", "愛知県", "三重県", "滋賀県", "京都府", "大阪府", "兵庫県", "奈良県", "和歌山県", "鳥取県", "島根県", "岡山県", "広島県", "山口県", "徳島県", "香川県", "愛媛県", "高知県", "福岡県", "佐賀県", "長崎県", "熊本県", "大分県", "宮崎県", "鹿児島県", "沖縄県"];
// 曲名を「」で囲む（曲名そのものが「」で始まり「」で終わるときは、そのまま。二重にしない）
export const quoteTitle = (title) => (/^「.*」$/.test(String(title ?? "")) ? String(title) : `「${title ?? ""}」`);
const prefShort = (pref) => (pref === "北海道" ? pref : pref.replace(/[都府県]$/, ""));
export const SPOTS_OF_SONG = new Map();
SPOTS.forEach((spot) => spot.songIds.forEach((songId) => SPOTS_OF_SONG.set(songId, [...(SPOTS_OF_SONG.get(songId) ?? []), spot])));
// 場所の名前の言葉（一般的な言葉は外す）
const SPOT_GENERIC = new Set(["駅", "公園", "周辺", "付近", "あたり", "辺り", "近く", "界隈", "遊歩道", "歩道橋", "海水浴場", "など", "商店街", "ホール", "大ホール", "会場", "店", "本店", "跡", "通り", "広場", "前", "山頂", "展望台", "施設", "ほか", "たもと", "手前", "坂道", "LOVE", "＝LOVE", "イコラブ", "FM", "1F"].map((word) => normalizeTerm(word)));
// 【v444 統合】グループの名前（＝LOVE）と同じ切れ端（「LOVE FM」の LOVE）は、場所の名前として読まない（「＝LOVEが出演した〜」をソラリアプラザの LOVE FM のスタジオと読まない）

const SPLIT = /[\s（）()・、〜～「」『』\-／/]+/;
// 名前の切れ端の後ろの一般的な言葉（〜のあたり・〜周辺・〜付近・〜など）は外す。「の」で分けた言葉は、分けた後の言葉だけを使う
const trimPiece = (piece) => piece.replace(/(の)?(あたり|辺り|周辺|付近|など|前|界隈)$/, "");
const tokensOfSpot = (spot) => [...new Set(String(spot.name).split(SPLIT).map(trimPiece).flatMap((piece) => (/の(?=.{2,})/.test(piece) ? piece.split(/の(?=.{2,})/).map(trimPiece) : [piece])).map((piece) => normalizeTerm(piece)).filter((token) => token.length >= 2 && !SPOT_GENERIC.has(token)))];
const SPOT_TOKENS = new Map(SPOTS.map((spot) => [spot.spotId, tokensOfSpot(spot)]));
const cityWords = (spot) => (String(spot.city).match(/[^市区町村郡]+[市区町村郡]?/g) ?? []).map((word) => normalizeTerm(word.replace(/(市|区|町|村|郡)$/, ""))).filter((word) => word.length >= 2);

// 質問に当たる聖地（名前の言葉が一番多く合うもの。同じ点は全部）
export function findSpotsInText(rawText, { minScore = 2 } = {}) {
  // 都道府県の名前は場所の名前として読まない（「北海道で」を「北海道立総合体育センター」の頭と読まない。県は readArea で読む）
  let raw = String(rawText ?? "").normalize("NFKC");
  ALL_PREFECTURES.forEach((pref) => (raw = raw.split(pref).join(" ")));
  ALL_PREFECTURES.forEach((pref) => (raw = raw.replace(new RegExp(`${prefShort(pref)}(?=(県|府|都)?(の|で|に|内|あたり|周辺|にある))`, "g"), " ")));
  const question = normalizeTerm(raw);
  const scored = [];
  SPOTS.forEach((spot) => {
    let score = 0;
    SPOT_TOKENS.get(spot.spotId).forEach((token) => {
      const length = matchLength(token, question);
      if (length >= 3 || (length === token.length && length >= 2)) score += length;
    });
    if (score >= minScore) scored.push({ spot, score });
  });
  if (!scored.length) return [];
  const top = Math.max(...scored.map((entry) => entry.score));
  return scored.filter((entry) => entry.score === top).map((entry) => entry.spot);
}
// 都道府県・市の言い方（聖地のある県だけ）
function readArea(rawText) {
  const text = String(rawText ?? "").normalize("NFKC");
  const pref = ALL_PREFECTURES.find((name) => text.includes(name) || new RegExp(`${prefShort(name)}(県|府|都)?(の|で|に|内|あたり|周辺|にある)`).test(text));
  if (pref) return { prefecture: pref };
  const question = normalizeTerm(text);
  const cities = SPOTS.filter((spot) => cityWords(spot).some((word) => question.includes(word)));
  return cities.length ? { city: cities[0].city, spots: cities } : null;
}
// 「X がロケ地」「X で撮った」「X のロケ地」の X（場所の言葉）
const PLACE_BEFORE = /([^\s、。,!?！？「」『』]{2,14}?)(が|で|の|に)?(ロケ地|撮影地|撮影場所|撮影され|撮影した|撮った|撮られ|ロケし|ロケを|聖地)/;
const NOT_PLACE = /MV|ミュージックビデオ|曲|イコラブ|＝LOVE|=LOVE|メンバー|どこ|何|なに|この|その|あの|どの|ほか|他/i;

const NEAR_WORD = /([^\s、。,!?！？「」『』]{2,10}?)(の)?(近く|周辺|あたり|辺り|付近|界隈|エリア)(に|で|の|にある)?/;
const PLACE_NAME = /(城|島|山|岳|川|湖|沼|駅|公園|神社|寺|橋|海|浜|港|岬|温泉|空港|牧場|園|タワー|ランド|パーク|ホテル|学校|大学|館|ドーム|スタジアム|商店街|モール|ビル|通り|滝|峠|高原|渓谷)$/;
const spotsContaining = (word) => {
  const key = normalizeTerm(word);
  return key.length >= 2 ? SPOTS.filter((spot) => normalizeTerm(`${spot.name}${spot.city}`).includes(key)) : [];
};
// 【R26】「（場所）でMVを撮った曲」「撮影したMV」も撮影した場所の言い方
const LOC_WORD = /ロケ地|ロケ(し|を|で)|撮影(地|場所|され|した|して|の場所)|で撮(っ|影|ら)|撮った(場所|所)|撮られ|聖地|巡礼|で(MV|PV|ミュージックビデオ)(を|が)?(撮|撮影)/i;
const ASKS_SONG = /(MV|曲)(は|って)?[？?]?$|何の曲|なんの曲|何て曲|なんて曲|どの曲|どれ|どのMV|どんなMV|何のMV|なんのMV|曲(は|って|を|が)|MV(って|は|が|も)?(ある|あります|ありますか)|あるの|ある[？?]|教えて|知りたい/i;
const ASKS_IS_SEICHI = /聖地(なの|なん|です|って|か|に(なって|登録))/;
const ASKS_COUNT = /何か所|何箇所|何カ所|何ヶ所|何ケ所|いくつ|何個/;
// 【R26】聖地の場所の種類の言い方（索引の kind）
const SPOT_KIND_WORDS = [
  { re: /ライブ会場|ライブ(を)?(した|やった|やってる)|ライブの会場|コンサート会場|公演会場/, kinds: ["ライブ会場"], label: "ライブ会場" },
  { re: /お店|飲食店|ご飯|ごはん|食べ|レストラン|グルメ/, kinds: ["お店", "飲食店", "カフェ", "コラボ店舗"], label: "お店" },
  { re: /カフェ/, kinds: ["カフェ"], label: "カフェ" },
  { re: /温泉/, kinds: ["温泉"], label: "温泉" },
  { re: /観光地|観光スポット/, kinds: ["観光地"], label: "観光地" },
  { re: /イベント会場/, kinds: ["イベント会場"], label: "イベント会場" },
];
const ASKS_ACCESS = /行き方|アクセス|どうやって行|行きたい|行ける|行っていい|行ってみたい|訪ねたい|訪問|見学|巡礼したい|めぐりたい|巡りたい/;

// 【R26】場所を指す言葉（「その県」「そこ」「その場所」）を、前の答えの場所に置きかえる（前の答えに県・聖地の名前がちょうど1つあるときだけ）
// previous：{ text（前の答えの文）} ／ 戻り値：null ／ { text（置きかえた質問）, place }
const PREF_POINTER = /(その|この|同じ)(県|都道府県)/;
const SPOT_POINTER = /そこ|その場所|そのロケ地|その撮影地|その聖地|そのスポット/;
export function resolvePlacePointer(rawText, previous) {
  const text = String(rawText ?? "").normalize("NFKC");
  const before = String(previous?.text ?? "").normalize("NFKC");
  if (!before) return null;
  const prefPointer = PREF_POINTER.exec(text);
  if (prefPointer) {
    const prefs = ALL_PREFECTURES.filter((pref) => before.includes(pref));
    return prefs.length === 1 ? { text: text.replace(prefPointer[0], prefs[0]), place: prefs[0] } : null;
  }
  const spotPointer = SPOT_POINTER.exec(text);
  if (!spotPointer) return null;
  // 名前がそのまま書かれている聖地（ほかの聖地の名前の一部でないもの）
  const named = SPOTS.filter((spot) => before.includes(spot.name.normalize("NFKC")));
  const spots = named.filter((spot) => !named.some((other) => other !== spot && other.name.includes(spot.name)));
  return spots.length === 1 ? { text: text.replace(spotPointer[0], spots[0].name), place: spots[0].name } : null;
}

// 戻り値：答えの形 ／ null（聖地の質問ではない・場所が決まらない）
// 【R26】excludeSongIds：「ほかにも」「ほかの曲」のとき、前の答えの曲を除く
export function answerSeichiQuestion(rawText, { songIds = [], memberIds = [], excludeSongIds = [] } = {}) {
  const text = String(rawText ?? "").normalize("NFKC");
  // 撮影した場所・聖地の言葉がある質問だけ（「MVが出ていた曲」「MVを監督した」のような、場所でない MV の質問には使わない）
  if (!LOC_WORD.test(text)) return null;
  const base = { evidence: [{ label: "聖地巡礼の記録（MV の撮影地）", checkedAt: null, urls: [] }], handled: ["seichi"] };
  // 5) 訪問をおすすめしない撮影地の行き方
  if (songIds.length === 1 && ASKS_ACCESS.test(text)) {
    const note = LEDGER_BY_SONG.get(songIds[0])?.note ?? "";
    if (/訪問はおすすめしません|一般公開されていない/.test(note)) {
      const song = SONG_BY_ID.get(songIds[0]);
      return { status: "notFound", intent: "seichiNoVisit", reason: "noData", text: `「${song.title}」の MV の撮影地は、訪問をおすすめしない場所のため、行き方は案内していません（${note}）。`, details: ["学校・大学などの敷地には、関係者の許可なく入らないでください。"], ...base, answerSongId: song.id };
    }
    return null;
  }
  // 3) 曲 → 撮影地の数
  if (songIds.length === 1 && ASKS_COUNT.test(text)) {
    const song = SONG_BY_ID.get(songIds[0]);
    const spots = SPOTS_OF_SONG.get(song.id) ?? [];
    if (!spots.length) return null;
    return { status: "answer", intent: "seichiSpotCount", text: `「${song.title}」の MV の撮影地は、聖地巡礼のデータに${spots.length}か所あります（${spots.map((spot) => spot.name).join("・")}）。`, details: spots.map((spot) => `${spot.name}（${spot.prefecture}${spot.city}）`), answerSongId: song.id, refs: spots.map((spot) => ({ type: "spot", id: spot.spotId })), sourceRecords: spots.map((spot) => ({ file: "js/data/seichiAppearances.js", key: `${spot.spotId}--${song.id}` })), ...base };
  }
  // 3b) 曲 → 撮影地の都道府県（「MVを何県で撮影したの？」「ロケ地は何県？」）
  if (songIds.length === 1 && /何県|どこの県|何都道府県|どの県|どの都道府県|都道府県は/.test(text) && !/ほか|他|同じ/.test(text)) {
    const song = SONG_BY_ID.get(songIds[0]);
    const spots = SPOTS_OF_SONG.get(song.id) ?? [];
    if (!spots.length) return null;
    const prefs = [...new Set(spots.map((spot) => spot.prefecture))];
    return { status: "answer", intent: "seichiSongPrefecture", text: `「${song.title}」の MV の撮影地は、${prefs.join("・")}です（${spots.map((spot) => spot.name).join("・")}）。`, details: spots.map((spot) => `${spot.name}（${spot.prefecture}${spot.city}）`), answerSongId: song.id, refs: spots.map((spot) => ({ type: "spot", id: spot.spotId })), sourceRecords: spots.map((spot) => ({ file: "js/data/seichiAppearances.js", key: `${spot.spotId}--${song.id}` })), ...base };
  }
  // 4) 同じ県（「〜のロケ地がある県で、ほかに」）
  if (songIds.length === 1 && /(ロケ地|撮影地|撮影場所)(が|の)?(ある|と同じ)(県|都道府県|府|都)|同じ(県|都道府県)/.test(text)) {
    const song = SONG_BY_ID.get(songIds[0]);
    const prefs = [...new Set((SPOTS_OF_SONG.get(song.id) ?? []).map((spot) => spot.prefecture))];
    if (!prefs.length) return null;
    const others = [...new Set(SPOTS.filter((spot) => prefs.includes(spot.prefecture)).flatMap((spot) => spot.songIds))].filter((id) => id !== song.id);
    const list = others.map((id) => SONG_BY_ID.get(id)).filter(Boolean);
    return list.length
      ? { status: "answer", intent: "seichiSamePrefecture", text: `「${song.title}」の MV の撮影地がある${prefs.join("・")}で、ほかに MV を撮った曲は${list.map((s) => `「${s.title}」`).join("・")}です（聖地巡礼の記録）。`, details: list.map((s) => `「${s.title}」：${(SPOTS_OF_SONG.get(s.id) ?? []).filter((spot) => prefs.includes(spot.prefecture)).map((spot) => spot.name).join("・")}`), resultSet: makeResultSet("song", `${prefs.join("・")}で撮った MV の曲`, songItems(list), "given"), answerSongId: list.length === 1 ? list[0].id : null, ...base }
      : { status: "notFound", intent: "seichiSamePrefecture", reason: "noData", text: `${prefs.join("・")}で MV を撮った曲は、「${song.title}」のほかには聖地巡礼に登録されていません。`, ...base };
  }
  // 1)・2) 場所から
  if (songIds.length) return null;
  // 【R26】県・市で絞った聖地を、場所の種類（ライブ会場・お店・温泉・観光地…）でさらに絞る（「千葉県の聖地でライブ会場のところは？」）
  const kindAsk = SPOT_KIND_WORDS.find((entry) => entry.re.test(text));
  const areaForKind = kindAsk && /聖地|巡礼|スポット/.test(text) ? readArea(text) : null;
  if (kindAsk && areaForKind) {
    const inArea = areaForKind.prefecture ? SPOTS.filter((spot) => spot.prefecture === areaForKind.prefecture) : areaForKind.spots ?? [];
    const label = areaForKind.prefecture ?? areaForKind.city;
    const hits = inArea.filter((spot) => kindAsk.kinds.includes(spot.kind));
    if (!hits.length) return { status: "notFound", intent: "seichiAreaKind", reason: "noData", text: `${label}の聖地に、${kindAsk.label}として登録されている場所はありません（聖地巡礼の記録）。`, ...base };
    return { status: "answer", intent: "seichiAreaKind", text: `${label}の聖地で${kindAsk.label}は、${hits.length}か所です：${hits.slice(0, 10).map((spot) => spot.name).join("・")}${hits.length > 10 ? " など" : ""}。`, details: hits.slice(0, 12).map((spot) => `${spot.name}（${spot.kind}・${spot.prefecture}${spot.city}）`), refs: hits.slice(0, 6).map((spot) => ({ type: "spot", id: spot.spotId })), spotIds: hits.map((spot) => spot.spotId), sourceRecords: hits.slice(0, 6).map((spot) => ({ file: "js/data/seichiSpots.js", key: spot.spotId })), ...base };
  }
  // 場所の数を聞く質問（「北海道の聖地って何か所ある？」）は、曲を聞く質問として読まない
  const asksCount = ASKS_COUNT.test(text);
  const asksSong = !asksCount && ASKS_SONG.test(text);
  const asksIs = ASKS_IS_SEICHI.test(text);
  if (!asksSong && !asksIs && !NEAR_WORD.test(text) && !(PLACE_BEFORE.test(text) && /MV|ミュージックビデオ/i.test(text))) return null;
  // 場所の言葉：「X の近く・周辺・あたり」の X（名前・市町村に X が入っている聖地）→ 名前の言葉が合う聖地 → 都道府県・市
  // 決め方の順：①名前の言葉がはっきり合う聖地（4文字以上）②「X の近く・あたり」「X のロケ地・X で撮った」の X が名前・市町村に入る聖地 ③都道府県・市
  const near = NEAR_WORD.exec(text);
  const nearWord = near ? near[1].replace(/^.*(の|、)/, "").replace(/駅$/, "") : null;
  const placeWord = PLACE_BEFORE.exec(text);
  const word = placeWord && !NOT_PLACE.test(placeWord[1]) ? placeWord[1].replace(/^.*(の|、)/, "") : null;
  // 【v438 I-07】「東京の近く」「大阪のあたり」：都道府県の名前は、名前の一致ではなく、その都道府県の場所で探す
  // （名前に「東京」が入る千葉県の場所を、東京の近くと言わない）
  const nearPref = nearWord ? ALL_PREFECTURES.find((pref) => pref === nearWord || prefShort(pref) === nearWord) ?? null : null;
  let spots = findSpotsInText(text, { minScore: 4 });
  if (!spots.length && nearPref) spots = SPOTS.filter((spot) => spot.prefecture === nearPref);
  if (!spots.length && nearWord && nearWord.length >= 2 && !nearPref) spots = spotsContaining(nearWord);
  if (!spots.length && word && word.length >= 2 && !ALL_PREFECTURES.some((pref) => pref === word || prefShort(pref) === word)) spots = spotsContaining(word);
  if (!spots.length) spots = findSpotsInText(text);
  const area = readArea(text);
  if (!spots.length && area?.prefecture) spots = SPOTS.filter((spot) => spot.prefecture === area.prefecture);
  else if (!spots.length && area?.spots) spots = area.spots;
  // 場所の名前らしい言葉（〜城・〜島・〜駅・〜公園など）が、聖地のデータに無い（「沖縄の首里城」「鹿児島の桜島」）：無いと答える
  if (word && PLACE_NAME.test(word) && !spotsContaining(word).length && !findSpotsInText(word).length) {
    return { status: "notFound", intent: "seichiPlaceUnknown", reason: "noData", text: `「${word}」が撮影地の MV は、聖地巡礼のデータに登録されていません。`, details: ["聖地巡礼に登録されている撮影地だけを答えています（同じ県のほかの場所で代わりに答えることはしません）。"], ...base };
  }
  if (spots.length && asksCount && (area?.prefecture || nearWord)) {
    const mvOnly = /MV|ミュージックビデオ|PV|ロケ|撮影|撮った|撮られ/i.test(text);
    const counted = mvOnly ? spots.filter((spot) => spot.songIds.length) : spots;
    const label = nearWord ?? area.prefecture;
    if (!counted.length) return null;
    return { status: "answer", intent: "seichiSpotCount", text: `${label}${mvOnly ? "で MV の撮影地として" : "の聖地として"}聖地巡礼に登録されている場所は、${counted.length}か所です（${counted.slice(0, 5).map((spot) => spot.name).join("・")}${counted.length > 5 ? " など" : ""}）。`, details: counted.slice(0, 12).map((spot) => `${spot.name}（${spot.kind}）`), refs: counted.slice(0, 6).map((spot) => ({ type: "spot", id: spot.spotId })), spotIds: counted.map((spot) => spot.spotId), ...base };
  }
  if (!spots.length || (!asksSong && !asksIs && !near)) return null;
  // MV を聞いていない「聖地」の質問（「幕張の近くにイコラブの聖地ってある？」）：場所の一覧で答える（MV の曲は場所の説明に入れる）
  if (!/MV|ミュージックビデオ|PV|ロケ|撮影|撮った|撮られ/i.test(text) && !(asksIs && spots.length === 1)) {
    const label = nearWord ?? area?.prefecture ?? area?.city ?? spots[0].name;
    // 【v438 I-19】曲名にかぎかっこが付いている曲（「ドライブ デート 都内」）は、かぎかっこを重ねない
    const lines = spots.slice(0, 8).map((spot) => `${spot.name}（${spot.kind}${spot.songIds.length ? `・MV：${spot.songIds.map((id) => quoteTitle(SONG_BY_ID.get(id)?.title)).join("")}` : ""}）`);
    const lead = nearPref ? `${nearPref}の聖地は、聖地巡礼に${spots.length}か所あります（「${nearWord}の近く」は${nearPref}の中で探しています）` : `${label}の近くの聖地は、聖地巡礼に${spots.length}か所あります`;
    // 【v438 再テスト N-3】下の一覧は最大12か所だけ。全部の数と合わないように見えないよう、一部だけ出していることを書く
    const partNote = spots.length > 12 ? `下には12か所だけ出しています。全部は${nearPref ? `［${nearPref}の聖地をさがす］` : "聖地巡礼の画面"}から見られます。` : "";
    return { status: "answer", intent: "seichiNear", text: `${lead}：${lines.join("・")}${spots.length > 8 ? " など" : ""}。${partNote}`, details: spots.slice(0, 12).map((spot) => `${spot.name}（${spot.prefecture}${spot.city}）`), refs: spots.slice(0, 6).map((spot) => ({ type: "spot", id: spot.spotId })), spotIds: spots.map((spot) => spot.spotId), seichiQuery: nearPref ? null : nearWord ?? null, seichiArea: nearPref, sourceRecords: spots.slice(0, 6).map((spot) => ({ file: "js/data/seichiSpots.js", key: spot.spotId })), ...base };
  }
  // 曲を聞いているときは、MV の曲がある場所だけ（同じ名前のライブ会場などは外す）
  if (spots.some((spot) => spot.songIds.length)) spots = spots.filter((spot) => spot.songIds.length);
  const excluded = /ほか|他/.test(text) ? new Set(excludeSongIds) : new Set();
  const songs = [...new Set(spots.flatMap((spot) => spot.songIds))].filter((id) => !excluded.has(id)).map((id) => SONG_BY_ID.get(id)).filter(Boolean);
  const where = area?.prefecture && !findSpotsInText(text).length ? area.prefecture : spots.length === 1 ? `「${spots[0].name}」（${spots[0].prefecture}${spots[0].city}）` : `${spots.slice(0, 3).map((spot) => spot.name).join("・")}${spots.length > 3 ? " など" : ""}`;
  const sourceRecords = spots.flatMap((spot) => spot.songIds.map((songId) => ({ file: "js/data/seichiAppearances.js", key: `${spot.spotId}--${songId}` })));
  if (!songs.length) {
    if (asksIs && spots.length === 1) return { status: "answer", intent: "seichiSpotInfo", text: `${where}は聖地巡礼に登録されています（種類：${spots[0].kind}）。MV の撮影地としての登録はありません。`, refs: [{ type: "spot", id: spots[0].spotId }], sourceRecords: [{ file: "js/data/seichiSpots.js", key: spots[0].spotId }], ...base };
    return { status: "notFound", intent: "seichiReverse", reason: "noData", text: `${where}が撮影地の MV は、聖地巡礼のデータに登録されていません。`, ...base };
  }
  const songText = songs.map((song) => `「${song.title}」`).join("・");
  const exceptText = excluded.size ? [...excluded].map((id) => SONG_BY_ID.get(id)?.title).filter(Boolean).map((title) => `「${title}」`).join("・") : "";
  const lead = asksIs && spots.length === 1 ? `${where}は、${songText}の MV の撮影地として聖地巡礼に登録されています。` : `${where}が撮影地の MV は、${exceptText ? `${exceptText}のほかに` : ""}${songText}です（聖地巡礼の記録）。`;
  return {
    status: "answer",
    intent: "seichiReverse",
    text: lead,
    details: songs.map((song) => `「${song.title}」：${spots.filter((spot) => spot.songIds.includes(song.id)).map((spot) => spot.name).join("・")}`),
    resultSet: makeResultSet("song", `${where}が撮影地の MV の曲`, songItems(songs), "given"),
    answerSongId: songs.length === 1 ? songs[0].id : null,
    refs: spots.map((spot) => ({ type: "spot", id: spot.spotId })),
    spotIds: spots.map((spot) => spot.spotId),
    sourceRecords: [...sourceRecords, ...spots.slice(0, 3).map((spot) => ({ file: "js/data/seichiSpots.js", key: spot.spotId }))],
    ...base,
  };
}
