// 質問AI：聖地のおすすめ・推しメンの聖地・まだ行っていない聖地・ライブ会場（2026-12-07 v441 新設・本人の依頼「質問AIと聖地巡礼の連携を強化」）。DOM に触れない。
//
// 答えること（ほかの答え方が答えを出せなかったときに使う。js/qaEngine.js が呼ぶ）：
//   おすすめの聖地／おすすめの MV 撮影地／東京のおすすめ／今度行くならどこ／推しメンの聖地／野口衣織に関連する聖地／まだ行っていない聖地／ライブ会場
// おすすめの選び方（ただのランダムではない）：
//   1) 絞る：聞かれた地域・メンバー（推しメンはこの端末の設定）・曲・種類（MV の撮影地／ライブ会場）。訪問をおすすめしない場所・閉館は入れない
//   2) 点を付ける：確かさ（確認済み＞ファン調査による推定。推定も外さない）・訪問できるか（外から見るだけは少し下げる）・
//      行きたい（♡）に入れた場所は上げる・行った場所は下げる・推しメンゆかりは上げる
//   3) 点の高い候補（最大12か所）の中から、毎回ちがう3か所を選ぶ（random は外から渡せる。テストでは決まった値）
// 【決まり】
//   ・この端末の推しメン・行きたい・行った記録（options.device）は、答えを作るのに使うだけ。外へ送らない・保存しない。使ったときは答えにそう書く。
//   ・営業時間・今入れるかは確かめていないので、「行ける」と言い切らない（詳しく見る に「行く前に公式で確かめて」）。
//   ・現在地は使わない（「近くの聖地」は一覧の画面へ案内する：js/qaActions.js）。
//   ・聖地のデータ本体は読まない（索引 seichiSearchSummary と、確かさの小さな表 qaSeichiTraits だけ）。表に無い新しい場所も、確かさ不明として扱って動く。
import { SEICHI_SEARCH_SPOTS } from "./data/seichiSearchSummary.js";
import { QA_SEICHI_TRAITS_TEXT } from "./data/qaSeichiTraits.js";
import { SONGS } from "./data/songs.js";
import { MEMBERS, MEMBER_STATUS } from "./data/members.js";
import { SEICHI_NON_MV_LINKS, quoteTitle } from "./qaSeichiAsk.js";
import { readSeichiPlace, QA_PREFECTURE_REGIONS } from "./qaActions.js";

const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
const MEMBER_BY_ID = new Map(MEMBERS.map((member) => [member.id, member]));
const NON_MV = new Set(SEICHI_NON_MV_LINKS);
const REGION_OF = new Map(QA_PREFECTURE_REGIONS);
const TRAITS = new Map(
  String(QA_SEICHI_TRAITS_TEXT)
    .split(/\s+/)
    .filter(Boolean)
    .map((item) => {
      const [id, code = ""] = item.split(":");
      return [id, { status: code[0] === "c" ? "confirmed" : code[0] === "f" ? "fan" : "unknown", visit: code[1] === "o" ? "ok" : code[1] === "x" ? "outside" : code[1] === "n" ? "no" : "unknown", closed: code[2] === "1" }];
    })
);
// 1か所の形（索引の行から。海外の行は8つ目に国の情報）
const SPOTS = SEICHI_SEARCH_SPOTS.map((row) => {
  const trait = TRAITS.get(row[0]) ?? { status: "unknown", visit: "unknown", closed: false };
  const overseas = row[7] && typeof row[7] === "object" && typeof row[7].country === "string";
  return {
    spotId: row[0],
    name: row[1],
    prefecture: row[2],
    city: row[3] ?? "",
    kind: row[4] ?? "",
    mvSongIds: (row[5] ?? []).filter((id) => SONG_BY_ID.has(id) && !NON_MV.has(`${row[0]}--${id}`)),
    songIds: (row[5] ?? []).filter((id) => SONG_BY_ID.has(id)),
    memberIds: row[6] ?? [],
    overseas,
    ...trait,
  };
});
export const QA_SEICHI_GUIDE_SPOT_COUNT = SPOTS.length;
const shortName = (name) => String(name).replace(/（.*?）/g, "").trim();
const memberName = (id) => MEMBER_BY_ID.get(id)?.name ?? "";

// ---- 誤変換・言い間違い（音声入力の「政治巡礼」など）----
// 「聖地」の読み「せいち」の同音の言葉は、後ろに巡礼・スポット・巡り があるときだけ直す（「生地」「整地」だけの文は直さない）
export function normalizeSeichiWords(rawText) {
  return String(rawText ?? "")
    .normalize("NFKC")
    .replace(/(政治|成地|生地|精地|整地|聖知|性地|製地|青地|清地|西地)(巡礼|じゅんれい|ジュンレイ|スポット|めぐり|巡り)/g, "聖地$2")
    .replace(/せいちじゅんれい|セイチジュンレイ/g, "聖地巡礼")
    .replace(/聖地(じゅんれい|ジュンレイ|巡れい)/g, "聖地巡礼")
    .replace(/(^|[^ぁ-ん])せいち(?=(は|を|って|の|に|で|が|[?？]|$))/g, "$1聖地")
    .replace(/ロケチ|ろけち/g, "ロケ地");
}

// ---- 質問の読み取り ----
const SEICHI_WORD = /聖地|巡礼|ロケ地|撮影地|撮影場所|ゆかり(の|が|のある)?(場所|地|スポット)|スポット/;
const RECOMMEND = /おすすめ|オススメ|お勧め|お薦め|おススメ|行くなら|行けば(いい|良い)|行ったらいい|どこ(に|へ)行こう|どこがいい|行ってみたい(所|場所|ところ)|次(に|は)どこ|今度(は)?どこ|行ける|行きやすい|行けそう|行きたい/;
// 条件を重ねた事実の質問（「〇〇の出身県にある聖地で、MVのロケ地になった曲は？」「公式に確認されたロケ地？」）は、
// おすすめではなく今までの答え方に任せる。「おすすめ」とはっきり聞いたときだけおすすめにする
const COMPLEX_FACT = /曲は|曲[？?]|表題曲|センター|以降|以前|出身|大使|しかも|公式に確認|確認されて|確かめられ|載って(る|いる|ます)[？?か]|決まって|ANNIVERSARY|周年|ツアー/i;
const EXPLICIT_RECOMMEND = /おすすめ|オススメ|お勧め|お薦め|おススメ/;
const UNVISITED = /(まだ)?(行って(い)?ない|行ったことが?ない|行けてない|未訪問|訪問してない)/;
const LIVE_VENUE = /ライブ会場|コンサート会場|公演会場|ライブ(を)?(した|やった|やってる|してる)(場所|会場|ところ)|出演した(ライブ)?(会場|場所)/;
const MV_ASK = /MV|ミュージックビデオ|PV|撮影地|ロケ地/i;
const NEAR_HERE = /近く|近い|近所|近場|この(辺|へん|あたり|辺り|周辺|付近)|周辺|付近|現在地|今いる|いまいる|いま居る|今居る|ここから/;
const OSHI = /推し(メン)?(に|の)?(ゆかり|関係|関連)|推し(メン)?の(聖地|場所|ロケ地|スポット)|最推し(の)?/;
const MEMBER_RELATION = /関連|関係|ゆかり|聖地|行った(場所|所)|ロケ地/;
const OTHER = /ほか(の|に)(おすすめ|候補|場所|聖地|ところ)?|他(の|に)(おすすめ|候補|場所|ところ)?|別の(おすすめ|候補|場所|聖地|ところ|所|スポット)|もう(一回|1回|ひとつ|1つ|一つ)|違う(場所|ところ|の)|入れ替え|選び直/;

// 質問から絞り込みの条件を読む。聖地のおすすめ・一覧の質問でなければ null
//   context：{ memberIds（質問の中の人）, songIds（質問の中の曲）, device }
export function readSeichiGuideAsk(rawText, { memberIds = [], songIds = [] } = {}) {
  const text = normalizeSeichiWords(rawText);
  const seichi = SEICHI_WORD.test(text);
  const recommend = RECOMMEND.test(text);
  const unvisited = UNVISITED.test(text) && (seichi || /場所|ところ|所/.test(text));
  const liveVenue = LIVE_VENUE.test(text) && !/セトリ|セットリスト|何の曲|曲は|いつ/.test(text);
  const oshi = OSHI.test(text) && (seichi || /場所|スポット/.test(text));
  const memberAsk = memberIds.length === 1 && MEMBER_RELATION.test(text) && seichi;
  // 「今度行くならどこがおすすめ？」：聖地の言葉が無くても、行き先のおすすめを聞いていれば聖地のおすすめとして読む
  // 【v442 qa-r30】「流星群の聖地に行ってみたい」「ラストノートしか知らないの聖地を教えて」：曲の名前と聖地の言葉と「行きたい・教えて」は、その曲の聖地のおすすめ
  const songAsk = songIds.length === 1 && seichi && /行ってみたい|行きたい|巡りたい|めぐりたい|回りたい|まわりたい|(を|って)?教えて/.test(text);
  const goingAsk = recommend && /行く|行け|行こ|行っ|出かけ|旅行|遠征/.test(text) && /どこ|おすすめ|オススメ|お勧め/.test(text);
  const overseas = /海外|外国|国外/.test(text);
  // 「海外の聖地はいくつ？」「海外のロケ地は？」（おすすめでない一覧・数）
  const overseasList = overseas && seichi && !recommend && !liveVenue && !oshi && !memberAsk;
  // 「いま居る場所から近いロケ地」：場所の名前の無い「近く」は、近くの聖地の一覧へ（質問AI は現在地を使わない）
  const place = readSeichiPlace(text);
  const nearHere = seichi && !place && !overseas && NEAR_HERE.test(text) && !memberIds.length && !songIds.length;
  if (COMPLEX_FACT.test(text) && !EXPLICIT_RECOMMEND.test(text)) return null;
  if (nearHere) return { text, kind: "near" };
  if (overseasList) return { text, kind: "overseas" };
  if (!(liveVenue || oshi || memberAsk || unvisited || songAsk || (recommend && (seichi || goingAsk)))) return null;
  return {
    text,
    kind: liveVenue && !recommend ? "liveVenues" : unvisited && !recommend ? "unvisited" : "recommend",
    mvOnly: MV_ASK.test(text) && !liveVenue,
    liveOnly: liveVenue,
    area: overseas ? "海外" : place?.area ?? null,
    query: overseas ? null : place?.query ?? null,
    areaLabel: overseas ? "海外" : place?.label ?? null,
    oshi,
    memberId: memberAsk || (memberIds.length === 1 && seichi) ? memberIds[0] : null,
    songId: songIds.length === 1 ? songIds[0] : null,
    unvisited,
  };
}
export const asksOtherSeichiCandidates = (rawText) => OTHER.test(normalizeSeichiWords(rawText));

// 前の聖地の答えのあとの、場所だけを変える短い聞き直し（「その中で大阪は？」「じゃあ京都なら？」）。
// 前の質問の条件はそのままにして、場所だけ置きかえる。場所の名前が無い・ほかの話題の言葉があるときは null
export function readSeichiAreaFollowUp(rawText, lastAsk) {
  if (!lastAsk || !["liveVenues", "recommend", "unvisited"].includes(lastAsk.kind)) return null;
  const text = normalizeSeichiWords(rawText).replace(/[？?！!。\s]/g, "");
  if (text.length > 14) return null;
  const shape = /^(その中(で|だと|では)?|そのうち|じゃあ|では|それなら)?(.{1,8}?)(は|なら|だと|では)$/.exec(text);
  if (!shape) return null;
  const word = shape[3];
  // 「海外の聖地は？」のように、それだけで聖地の質問になっている文は聞き直しではない（新しい質問として読む）
  if (SEICHI_WORD.test(word) || RECOMMEND.test(word) || LIVE_VENUE.test(word)) return null;
  const overseas = /海外|外国|国外/.test(word);
  // 場所の言葉だけを取り出して、「〇〇の聖地」として場所を読む（「大阪」だけでは場所の読み取りが働かないため）
  const place = overseas ? null : readSeichiPlace(`${word}の聖地`);
  if (!overseas && !place?.area && !place?.query) return null;
  return {
    ...lastAsk,
    text,
    area: overseas ? "海外" : place.area ?? null,
    query: overseas ? null : place.query ?? null,
    areaLabel: overseas ? "海外" : place.label ?? null,
  };
}

// ---- 候補の絞り込みと点 ----
function inArea(spot, ask) {
  if (ask.area === "海外") return spot.overseas;
  if (ask.area) return spot.prefecture === ask.area || REGION_OF.get(spot.prefecture) === ask.area;
  if (ask.query) return `${spot.name}${spot.prefecture}${spot.city}`.normalize("NFKC").replace(/\s/g, "").includes(String(ask.query).normalize("NFKC").replace(/\s/g, ""));
  return true;
}
function scoreSpot(spot, { wish, visited, memberIds, ask }) {
  let score = spot.status === "confirmed" ? 3 : spot.status === "fan" ? 1.5 : 1;
  if (spot.visit === "ok") score += 1;
  if (wish.has(spot.spotId)) score += 3;
  if (visited.has(spot.spotId)) score -= ask.unvisited ? 99 : 4;
  if (memberIds.length && spot.memberIds.some((id) => memberIds.includes(id))) score += 2;
  if (spot.mvSongIds.length) score += 0.5;
  return score;
}
// 理由（短く）：確かさ・種類（MV の曲）・推しメン・行きたい
function reasonOf(spot, { wish, memberIds }) {
  const parts = [];
  parts.push(spot.status === "confirmed" ? "確認済み" : spot.status === "fan" ? "ファン調査による推定" : "確かさは場所のページで確認");
  if (spot.mvSongIds.length) parts.push(`MV ${spot.mvSongIds.slice(0, 2).map((id) => quoteTitle(SONG_BY_ID.get(id)?.title)).join("")}の撮影地`);
  else if (spot.kind) parts.push(spot.kind);
  const members = spot.memberIds.filter((id) => memberIds.includes(id)).map(memberName).filter(Boolean);
  if (members.length) parts.push(`${members.join("・")}ゆかり`);
  if (wish.has(spot.spotId)) parts.push("♡行きたいに入れた場所");
  if (spot.visit === "outside") parts.push("外から見るだけ");
  return parts.join("・");
}
// 点の高い候補（最大 poolSize か所）から、count か所をちがう順で選ぶ
function pickVaried(scored, count, random, poolSize = 12) {
  const sorted = scored.slice().sort((a, b) => b.score - a.score || a.spot.spotId.localeCompare(b.spot.spotId));
  const top = sorted[0]?.score ?? 0;
  // いちばん点の高い候補から 2.5 点以内（確認済み・推定の差より少し広い）を候補にする（少なすぎれば上から poolSize まで）
  let pool = sorted.filter((entry) => entry.score >= top - 2.5).slice(0, poolSize);
  if (pool.length < count) pool = sorted.slice(0, Math.max(count, Math.min(poolSize, sorted.length)));
  const chosen = [];
  const rest = pool.slice();
  while (chosen.length < count && rest.length) {
    // 点が高いほど少し選ばれやすく（重み＝点＋1）
    const total = rest.reduce((sum, entry) => sum + Math.max(entry.score, 0) + 1, 0);
    let r = random() * total;
    let index = 0;
    for (; index < rest.length - 1; index++) {
      r -= Math.max(rest[index].score, 0) + 1;
      if (r < 0) break;
    }
    chosen.push(rest.splice(index, 1)[0]);
  }
  return { chosen, poolSize: pool.length };
}

const EVIDENCE = [{ label: "聖地巡礼の記録（場所の索引と、確認済み・推定の区別）", checkedAt: null, urls: [] }];
const VISIT_NOTE = "営業時間・今入れるかどうかは、アプリでは確かめていません。行く前に公式の案内で確かめてください。";

function make(fields) {
  return { status: "answer", details: [], evidence: EVIDENCE, links: [], candidates: [], related: [], note: null, leadSentences: 1, handled: ["seichi"], ...fields };
}
const spotAction = (spot) => ({ type: "open", screen: "seichiSpot", params: { spotId: spot.spotId }, label: `「${shortName(spot.name)}」を開く` });

// 聖地のおすすめ・一覧の答え。当てはまらなければ null
//   options.device：{ oshiMemberIds, mostOshiMemberId, wishSpotIds, visitedSpotIds }（この端末の中の設定と記録。無ければ使わない）
//   options.exclude：前に出した場所（「ほかのおすすめは？」）
//   options.random：0〜1 の数を返す関数（テストで決まった値を渡す）
export function answerSeichiGuide(rawText, { memberIds = [], songIds = [], device = null, exclude = [], random = Math.random, ask: givenAsk = null } = {}) {
  const ask = givenAsk ?? readSeichiGuideAsk(rawText, { memberIds, songIds });
  if (!ask) return null;
  const wish = new Set(Array.isArray(device?.wishSpotIds) ? device.wishSpotIds : []);
  const visited = new Set(Array.isArray(device?.visitedSpotIds) ? device.visitedSpotIds : []);
  const oshiIds = [device?.mostOshiMemberId, ...(Array.isArray(device?.oshiMemberIds) ? device.oshiMemberIds : [])].filter((id, index, list) => id && MEMBER_BY_ID.has(id) && list.indexOf(id) === index);
  const usedDevice = [];
  // 近くの聖地：一覧の画面へ（現在地は一覧の画面で許可したときだけ。質問AI は使わない）
  if (ask.kind === "near") {
    return make({
      intent: "appNavigation",
      text: "近くの聖地は、［近くの聖地］の一覧で近い順に見られます。一覧は写真つきで、距離は直線です。現在地は、一覧の画面で許可したときだけ使います（質問AI は現在地を使いません・送りません）。",
      actions: [{ type: "open", screen: "seichiSearch", params: { near: true }, label: "近くの聖地の一覧を開く" }],
      screen: "seichiSearch",
      evidence: [{ label: "アプリの画面の案内（アプリに登録されているデータ）", checkedAt: null, urls: [] }],
    });
  }
  // 海外の聖地の数（国ごと）
  if (ask.kind === "overseas") {
    const abroad = SPOTS.filter((spot) => spot.overseas);
    if (!abroad.length) return null;
    const byCountry = new Map();
    abroad.forEach((spot) => byCountry.set(spot.prefecture, [...(byCountry.get(spot.prefecture) ?? []), spot]));
    const countries = [...byCountry].sort((a, b) => b[1].length - a[1].length);
    return make({
      intent: "seichiOverseas",
      text: `海外の聖地は${abroad.length}か所です（${countries.map(([country, spots]) => `${country} ${spots.length}`).join("・")}）。`,
      details: countries.map(([country, spots]) => `${country}：${spots.slice(0, 3).map((spot) => shortName(spot.name)).join("・")}${spots.length > 3 ? " など" : ""}`),
      compactDetails: true,
      actions: [{ type: "open", screen: "seichiSearch", params: { area: "海外" }, label: "海外の聖地をさがす" }],
      spotIds: abroad.map((spot) => spot.spotId),
    });
  }
  // 推しメンの聖地：この端末の推しメンの設定を使う（無ければ設定の案内）
  let memberFilter = ask.memberId ? [ask.memberId] : [];
  if (ask.oshi && !memberFilter.length) {
    if (!oshiIds.length) {
      return make({
        status: "answer",
        intent: "seichiOshiUnset",
        text: "推しメンがまだ登録されていないので、推しメンの聖地を選べません。",
        notes: ["推しメンを登録すると、その人ゆかりの聖地をおすすめできます（推しメンの設定はこの端末の中で読むだけで、外へ送りません）。", "メンバーの名前で「野口衣織に関連する聖地は？」と聞くこともできます。"],
        actions: [{ type: "open", screen: "appFeature", params: { featureId: "oshi" }, label: "推しメンを登録する" }, { type: "open", screen: "appFeature", params: { featureId: "seichi" }, label: "聖地巡礼を開く" }],
        nextQuestions: ["おすすめの聖地は？"],
      });
    }
    memberFilter = oshiIds;
    usedDevice.push("推しメン");
  }
  const preferMembers = memberFilter.length ? memberFilter : ask.kind === "recommend" && oshiIds.length ? oshiIds : [];
  if (!memberFilter.length && preferMembers.length) usedDevice.push("推しメン");
  if (wish.size && ask.kind === "recommend") usedDevice.push("行きたい");
  if (visited.size) usedDevice.push("行った記録");
  // 1) 絞る
  const excluded = new Set(exclude);
  let pool = SPOTS.filter((spot) => spot.visit !== "no" && !spot.closed && inArea(spot, ask));
  // 地域を言っていないおすすめは、国内の場所から（海外は「海外のおすすめは？」で）。国内に無ければ海外も入れる
  if (!ask.area && !ask.query && pool.some((spot) => !spot.overseas)) pool = pool.filter((spot) => !spot.overseas);
  if (ask.mvOnly) pool = pool.filter((spot) => spot.mvSongIds.length);
  if (ask.liveOnly) pool = pool.filter((spot) => spot.kind === "ライブ会場");
  if (ask.songId) pool = pool.filter((spot) => spot.songIds.includes(ask.songId));
  if (memberFilter.length) pool = pool.filter((spot) => spot.memberIds.some((id) => memberFilter.includes(id)));
  const whoLabel = memberFilter.length ? memberFilter.map(memberName).join("・") : "";
  const scopeLabel = [ask.areaLabel, whoLabel ? `${whoLabel}ゆかり` : "", ask.songId ? `${quoteTitle(SONG_BY_ID.get(ask.songId)?.title)}の` : "", ask.liveOnly ? "ライブ会場" : ask.mvOnly ? "MV 撮影地" : ""].filter(Boolean).join("の");
  const searchAction = ask.area ? { type: "open", screen: "seichiSearch", params: { area: ask.area }, label: `${ask.areaLabel}の聖地をさがす` } : ask.query ? { type: "open", screen: "seichiSearch", params: { query: ask.query }, label: `「${ask.query}」の聖地をさがす` } : memberFilter.length === 1 ? { type: "open", screen: "seichiSearch", params: { memberId: memberFilter[0] }, label: `${whoLabel}の聖地をさがす` } : { type: "open", screen: "appFeature", params: { featureId: "seichi" }, label: "聖地巡礼を開く" };
  const deviceNote = usedDevice.length ? `この端末の${[...new Set(usedDevice)].join("・")}を使って選びました（外へ送っていません）。` : null;
  if (!pool.length) {
    return make({
      status: "notFound",
      reason: "noData",
      intent: "seichiGuideNone",
      text: `${scopeLabel || "その条件"}の聖地は、聖地巡礼に登録されていません。`,
      notes: ["訪問をおすすめしない場所・閉館した場所は、おすすめに入れていません。"],
      actions: [searchAction],
    });
  }
  // 2) ライブ会場の一覧（おすすめでなく「どこ？」）
  if (ask.kind === "liveVenues") {
    const byRegion = new Map();
    pool.forEach((spot) => {
      const region = spot.overseas ? "海外" : REGION_OF.get(spot.prefecture) ?? spot.prefecture;
      byRegion.set(region, [...(byRegion.get(region) ?? []), spot]);
    });
    const sample = pickVaried(pool.map((spot) => ({ spot, score: scoreSpot(spot, { wish, visited: new Set(), memberIds: preferMembers, ask }) })), 3, random).chosen.map((entry) => entry.spot);
    return make({
      intent: "seichiLiveVenues",
      text: `${ask.areaLabel ? `${ask.areaLabel}の` : ""}＝LOVE が出演したライブ会場は、聖地巡礼に${pool.length}か所あります（${sample.map((spot) => shortName(spot.name)).join("・")} など）。`,
      details: [...byRegion].sort((a, b) => b[1].length - a[1].length).map(([region, spots]) => `${region}：${spots.length}か所（${spots.slice(0, 3).map((spot) => shortName(spot.name)).join("・")}${spots.length > 3 ? " など" : ""}）`),
      compactDetails: true,
      notes: ["聖地巡礼に載っているライブ会場だけを数えています（全部の公演の会場ではありません）。過去の公演・セットリストは［ライブ］で見られます。"],
      actions: [searchAction, { type: "open", screen: "appFeature", params: { featureId: "live-hub" }, label: "ライブの記録を開く" }],
      spotIds: pool.map((spot) => spot.spotId),
      seichiGuide: { ask, shown: [] },
    });
  }
  // 3) まだ行っていない聖地
  if (ask.kind === "unvisited") {
    if (!device) {
      return make({ intent: "seichiUnvisited", text: "行った記録は聖地巡礼の［マイ巡礼］で見られます。記録の無い場所が、まだ行っていない聖地です。", notes: ["行った記録はこの端末の中だけにあります。"], actions: [{ type: "open", screen: "appFeature", params: { featureId: "seichi" }, label: "聖地巡礼を開く" }] });
    }
    const rest = pool.filter((spot) => !visited.has(spot.spotId) && !excluded.has(spot.spotId));
    const scored = rest.map((spot) => ({ spot, score: scoreSpot(spot, { wish, visited, memberIds: preferMembers, ask }) }));
    const { chosen } = pickVaried(scored, 3, random);
    const picks = chosen.map((entry) => entry.spot);
    const lead = visited.size ? `まだ行っていない聖地は${rest.length}か所です。たとえば${picks.map((spot) => `「${shortName(spot.name)}」`).join("・")}。` : `まだ行った記録がありません。たとえば${picks.map((spot) => `「${shortName(spot.name)}」`).join("・")}はどうでしょう。`;
    return make({
      intent: "seichiUnvisited",
      text: lead,
      details: picks.map((spot) => `${shortName(spot.name)}（${spot.prefecture}${spot.city}）：${reasonOf(spot, { wish, memberIds: preferMembers })}`),
      deviceNote: visited.size ? `この端末の行った記録（${visited.size}件）を使いました（外へ送っていません）。` : "この端末に行った記録がありません（記録は［✓ 行った］で残せます）。",
      notes: [VISIT_NOTE],
      actions: [picks[0] ? spotAction(picks[0]) : null, searchAction].filter(Boolean),
      spotIds: picks.map((spot) => spot.spotId),
      nextQuestions: ["ほかのおすすめは？"],
      seichiGuide: { ask, shown: picks.map((spot) => spot.spotId) },
    });
  }
  // 4) おすすめ
  const candidates = pool.filter((spot) => !excluded.has(spot.spotId));
  const usable = candidates.length ? candidates : pool;
  const scored = usable.map((spot) => ({ spot, score: scoreSpot(spot, { wish, visited, memberIds: preferMembers, ask }) }));
  const { chosen, poolSize } = pickVaried(scored, Math.min(3, usable.length), random);
  const picks = chosen.map((entry) => entry.spot);
  const names = picks.map((spot) => `「${shortName(spot.name)}」`).join("・");
  const lead = `${excluded.size ? "ほかの" : ""}${scopeLabel ? `${scopeLabel}の` : ""}おすすめは、${names}です。`;
  return make({
    intent: "seichiRecommend",
    text: lead,
    details: picks.map((spot) => `${shortName(spot.name)}（${spot.overseas ? spot.prefecture : `${spot.prefecture}${spot.city}`}）：${reasonOf(spot, { wish, memberIds: preferMembers })}`),
    deviceNote,
    notes: [
      `選び方：${pool.length}か所から、確認済みの場所・♡行きたいに入れた場所${preferMembers.length ? "・推しメンゆかりの場所" : ""}を優先し、行った場所は後回しにして、点の近い${poolSize}か所の中から毎回ちがう3か所を選んでいます（推定の場所も入ります）。`,
      "訪問をおすすめしない場所・閉館した場所は入れていません。",
      VISIT_NOTE,
    ],
    actions: [picks[0] ? spotAction(picks[0]) : null, searchAction].filter(Boolean),
    spotIds: picks.map((spot) => spot.spotId),
    nextQuestions: ["ほかのおすすめは？", "近くの聖地は？"],
    seichiGuide: { ask, shown: [...excluded, ...picks.map((spot) => spot.spotId)] },
  });
}
