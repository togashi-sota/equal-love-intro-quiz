// 【v470 係F】質問AI：巡礼プランナー・新着聖地への案内（2026-12-28 新設。本人の依頼 2026-12-27 の 12「質問AIとの連携」）。DOM に触れない。
//
// 答えること（例）：
//   「原宿で1時間で回れる聖地は？」 … エリア（データのおすすめエリア・市区町村）と時間から、プランナーと同じ計算で目安のプランを1つ示す
//   「東京ドームのライブ前に行ける聖地は？」 … 日程と会場が決まっている公演だけ。会場の周辺の場所の数と、公式の案内（開場・開演の文）をそのまま
//   「最近Instagramで追加された聖地は？」 … アプリに登録した日（addedOn）で数える。投稿の日・訪問の日とは言わない
//     【v471 news】期間を言わなければ7日（新着聖地の画面と同じ）。新しい聖地と、前からある聖地に足した登場を分けて数える
//   「とくべチュの撮影地を巡りたい」「衣織の聖地を巡りたい」 … プランに入れられる場所の数と、条件を入れたプランナーを開くボタン
//   「渋谷のイコラブの聖地を教えて」 … 市区町村の名前（渋谷→渋谷区）の場所の数（今までの答えが名前の切れ端の1か所だけだったとき）
//   「まだ行ったことがない聖地を探したい」 … 今の答え（js/qaSeichiGuide.js）に「行ったことがない場所だけ」でプランナーを開くボタンを足す
// 【決まり】
//   ・プランの計算・絞り込みは聖地巡礼の部品（js/seichiPlanner.js・js/seichiPlannerFacets.js）をそのまま使う（同じ計算を二重に書かない）。
//   ・聖地のデータ本体は大きいので、質問がプランナーの質問のときだけ読み込む（prepareSeichiPlannerForQa。js/qaScreen.js が答えの前に待つ）。
//     読み込めていないときは、ここは何も答えない（今までの答えのまま）。
//   ・移動時間は直線距離からの「目安」とはっきり書く。営業時間はアプリに無いと書く。データに無いもの（エリア・公演・期間）は推測しない。
//   ・現在地は使わない（プランナーの画面で［現在地から］を押したときだけ）。この端末の推しメン・行きたい・行った記録（device）は、
//     答えを作るのに読むだけで外へ送らない（今の質問AI と同じ。使ったときは答えにそう書く）。
//   ・案内のボタンは最大2つ（js/qaActions.js の決まり）。プランは作り始めない（画面で利用者が［プランを作る］を押す）。
import { MEMBERS } from "./data/members.js";
import { SONGS } from "./data/songs.js";
import { SEICHI_SEARCH_SPOTS } from "./data/seichiSearchSummary.js";
import { QA_SEICHI_TRAITS_TEXT } from "./data/qaSeichiTraits.js";
import { isValidQaAction, setQaPlannerClusterIds, setQaPlannerZoneIds, readSeichiPlace, readSeichiSpot, QA_MAX_ACTIONS } from "./qaActions.js";
import { normalizeSeichiWords } from "./qaSeichiGuide.js";
// 【v471 news】新着の決まり（公開日からある場所を新着に数えない）。小さな部品なので最初から読む
import { SEICHI_NEWS_BASELINE, seichiNewsDays } from "./seichiNews.js";
import { SEICHI_RECENT_ASK } from "./qaV460.js";
import { QA_PREFECTURE_REGIONS } from "./qaActions.js";

const MEMBER_BY_ID = new Map(MEMBERS.map((member) => [member.id, member]));
const QA_PREFECTURES = new Set(QA_PREFECTURE_REGIONS.map(([name]) => name));
const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
const memberName = (id) => MEMBER_BY_ID.get(id)?.name ?? "";
const songTitle = (id) => SONG_BY_ID.get(id)?.title ?? "";
const quote = (title) => (/^「.*」$/.test(String(title)) ? String(title) : `「${title}」`);
const shortName = (name) => String(name ?? "").replace(/（.*?）/g, "").trim();
const BASELINE_DAY = SEICHI_NEWS_BASELINE.through;
const md = (date) => `${Number(String(date).slice(5, 7))}月${Number(String(date).slice(8, 10))}日`;
const todayInJapan = () => new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);

// ---- 1. 聖地のデータの読み込み（プランナーの質問のときだけ）----
let data = null; // { today, index, areas, F（絞り込みの部品）, P（プランの部品） }
let loading = null;

// 質問がプランナー・新着聖地のデータを要るか（データを読まずに、言葉だけで決める）
export function needsSeichiPlannerData(rawText) {
  const ask = readSeichiPlannerAsk(rawText);
  return Boolean(ask && ask.needsData);
}

async function loadPlannerData(today) {
  const [spots, appearances, profiles, lives, model, F, P, S] = await Promise.all([
    import("./data/seichiSpots.js"),
    import("./data/seichiAppearances.js"),
    import("./data/memberProfiles.js"),
    import("./data/liveHistory.js"),
    import("./seichiModel.js"),
    import("./seichiPlannerFacets.js"),
    import("./seichiPlanner.js"),
    import("./seichiSchema.js"),
  ]);
  const index = model.buildSeichiIndex({ spots: spots.SEICHI_SPOTS, appearances: appearances.SEICHI_APPEARANCES, songs: SONGS, members: MEMBERS, profiles: profiles.MEMBER_PROFILES, lives: lives.LIVE_EVENTS, today });
  // 【v471】おすすめエリア（巡礼のまとまり）：データから数えて画面に出すものだけ（画面と同じ関数）
  return { today, index, areas: F.buildPlannerAreas(index, { today }), zones: F.recommendedPlannerZones(index, { today }), F, P, S };
}

// 答えの前に呼ぶ（js/qaScreen.js）。プランナーの質問でなければ何もしない。読み込めなければ false（答えは今までどおり）
export async function prepareSeichiPlannerForQa(rawText, { today = null, force = false } = {}) {
  if (!force && !needsSeichiPlannerData(rawText)) return false;
  const day = typeof today === "string" && /^\d{4}-\d{2}-\d{2}$/.test(today) ? today : todayInJapan();
  if (data && data.today === day) return true;
  if (!loading) {
    loading = loadPlannerData(day)
      .then((loaded) => {
        data = loaded;
        setQaPlannerClusterIds(loaded.areas.clusters.map((cluster) => cluster.id));
        setQaPlannerZoneIds(loaded.zones.map((zone) => zone.id));
        return true;
      })
      .catch((error) => {
        console.warn("[質問AI] 巡礼プランナーのデータを読み込めませんでした", error);
        return false;
      })
      .finally(() => {
        loading = null;
      });
  }
  return loading;
}
export function isSeichiPlannerDataReady() {
  return data !== null;
}
// テスト用：読み込んだデータを捨てる（読み込む前の動き＝今までの答えを確かめる）
export function resetSeichiPlannerDataForTest() {
  data = null;
  loading = null;
  setQaPlannerClusterIds([]);
  setQaPlannerZoneIds([]);
}

// ---- 2. 質問の読み取り（データを読まない）----
const SEICHI = /聖地|巡礼|ロケ地|撮影地|撮影場所|新着聖地/;
// 後読みの正規表現は古い iPhone の Safari で読み込めないので使わない。前の1文字は (?:^|[^…]) で確かめる
const TIME = /(?:^|[^\d.月])(\d{1,2}(?:\.5)?)\s*時間(半)?|(?:^|[^\d月])(\d{2,3})\s*分(?!の)|半日|(?:^|[^\d月])(1|一)日(中|かけて|で|だけ|使って)|丸(一|1)日/;
const ROUND = /(回|巡|まわ|めぐ)(れる|れ(ます|そう)|る|りたい|って|ろう|ります|れない)|巡礼|プラン|ルート|空き時間/;
const LIVE_BEFORE = /(ライブ|公演|コンサート|開演|開場)(の)?(前|まで)|ライブ前|開演前|開場前/;
const LIVE_REACH = /聖地|巡礼|ロケ地|撮影地|行ける|行けそう|寄れる|寄り道|回れ|巡れ|まわれ|めぐれ/;
const RECENT = /最近|新しく|新た(に)?|新着|ここ(\d+|数)(日|週間|か月|ヶ月|カ月)|今週|今月|先週|この(1|一)?週間|この(1|一|ひと)?(か月|ヶ月|カ月|月)/;
const ADDED = /追加|登録|増え|入った|入りました|載った|加わ|投稿|公開|アップ/;
const POSTED = /投稿|ポスト|公開|アップ/;
const TOUR = /(巡|めぐ|回|まわ)りたい|巡礼(し|する|プラン)|(巡る|回る|まわる|めぐる)(プラン|順|ルート)|プラン(を)?(作|組|立)|ルート(を)?(作|組)|効率(よく|的に)/;
const MODE_WORDS = [
  ["walking", /徒歩|歩いて|歩き(で|だけ)/],
  ["transit", /電車|バス|公共交通|地下鉄|JR/],
  ["driving", /車で|クルマ|自動車|レンタカー|運転/],
];

function minutesOf(text) {
  const m = TIME.exec(text);
  if (!m) return null;
  if (m[1]) return Math.round((Number(m[1]) * 60 + (m[2] ? 30 : 0)) / 10) * 10;
  if (m[3]) return Math.round(Number(m[3]) / 10) * 10;
  if (/半日/.test(m[0])) return 240;
  return 480;
}
function feedSourceOf(text) {
  if (/Instagram|インスタ/i.test(text)) return "instagram";
  if (/(^|[^A-Za-z])X([^A-Za-z]|$)|ツイッター|Twitter|エックス/.test(text)) return "x";
  if (/YouTube|ユーチューブ|ようつべ/i.test(text)) return "youtube";
  if (/(^|[^A-Za-z])MV|ミュージックビデオ/i.test(text)) return "mv";
  return null;
}
function feedDaysOf(text) {
  if (/(90|九十)日|3(か月|ヶ月|カ月)|三(か月|ヶ月)/.test(text)) return 90;
  if (/30日|(1|一|ひと)(か月|ヶ月|カ月|月)|今月|先月/.test(text)) return 30;
  if (/(7|七)日|(1|一)週間|今週|先週/.test(text)) return 7;
  return null;
}

// 戻り値：null（プランナーの質問ではない）／{ kind: "time"|"live"|"feed"|"tour", needsData, minutes, mode, sources, kinds, feedSource, feedDays, feedBasis, oshi, text }
//   context：{ memberIds（質問の中の人）, songIds（質問の中の曲） }
export function readSeichiPlannerAsk(rawText, { memberIds = [], songIds = [] } = {}) {
  const text = normalizeSeichiWords(rawText);
  const seichi = SEICHI.test(text);
  const mode = MODE_WORDS.find(([, re]) => re.test(text))?.[0] ?? null;
  const oshi = /推し(メン)?(の|に|ゆかり)/.test(text);
  const base = { text, mode, oshi, memberId: memberIds.length === 1 ? memberIds[0] : null, songId: songIds.length === 1 ? songIds[0] : null };
  // 新着聖地（最近追加・最近の投稿）
  if ((seichi && RECENT.test(text) && ADDED.test(text)) || /新着聖地/.test(text)) {
    const posted = POSTED.test(text) && !/追加|登録/.test(text);
    return { ...base, kind: "feed", needsData: true, feedSource: feedSourceOf(text), feedDays: feedDaysOf(text), feedBasis: posted ? "posted" : "added" };
  }
  // ライブ前
  if (LIVE_BEFORE.test(text) && LIVE_REACH.test(text) && (seichi || /行ける|寄れる|寄り道/.test(text))) return { ...base, kind: "live", needsData: true };
  // 時間で回れる（「原宿で1時間で回れる聖地」「新宿で半日巡りたい」）
  const minutes = minutesOf(text);
  if (minutes && ROUND.test(text) && (seichi || TOUR.test(text))) return { ...base, kind: "time", needsData: true, minutes };
  // 巡りたい・プランを作りたい（「とくべチュの撮影地を巡りたい」）
  if (seichi && TOUR.test(text)) return { ...base, kind: "tour", needsData: true };
  return null;
}

// ---- 3. エリアを決める（データのおすすめエリア → 市区町村 → 登録済みの場所の周辺 → 都道府県）----
const cityStem = (city) => String(city).replace(/(区|市|町|村)$/, "");
// 市区町村の呼び名：「渋谷区」→ 渋谷区・渋谷、「横浜市西区」→ 横浜市西区・横浜市・横浜（区のある市は市の名前でも呼ぶ）
function cityWords(city) {
  const name = String(city ?? "");
  const words = [name, cityStem(name)];
  const ward = /^(.+?市)(.+区)$/.exec(name);
  if (ward) words.push(ward[1], cityStem(ward[1]));
  return [...new Set(words.filter((word) => word.length >= 2))];
}
function clusterTokens(cluster) {
  const words = String(cluster.name).replace(/のあたり/g, "").split(/[（）()・\s]+/).filter((word) => word.length >= 2);
  return [...new Set([...words, ...cityWords(cluster.city)])];
}
function resolveArea(text) {
  const { index, areas, zones } = data;
  // 【v471】都道府県の名前を「県・府・都・道」まで書いたとき（「広島県で半日」）は、行政の名前のまま（巡礼のまとまりにしない）
  const prefectureWord = areas.prefectures.find((pref) => text.includes(pref.name));
  if (prefectureWord && !zones.some((zone) => zone.words.some((word) => word.length > prefectureWord.name.length && text.includes(word)))) {
    return { area: { type: "prefecture", name: prefectureWord.name }, label: prefectureWord.name, word: prefectureWord.name };
  }
  // 【v471】おすすめエリア（巡礼のまとまり）：呼び名・言い方（原宿・お台場・梅田…）が質問に入っているもの。いくつも当たれば長い言葉の方
  const zoneHits = zones.map((zone) => ({ zone, word: [zone.label, ...zone.words].filter((word) => word.length >= 2 && text.includes(word)).sort((a, b) => b.length - a.length)[0] ?? null })).filter((item) => item.word);
  zoneHits.sort((a, b) => b.word.length - a.word.length || b.zone.count - a.zone.count);
  if (zoneHits.length) return { area: { type: "zone", id: zoneHits[0].zone.id }, label: zoneHits[0].zone.label, word: zoneHits[0].word, zone: zoneHits[0].zone };
  // おすすめエリア：名前の言葉（市区町村・代表の場所・括弧の中の呼び名「原宿」）が質問に入っているもの。いくつも当たれば長い言葉の方
  const hits = areas.clusters.map((cluster) => ({ cluster, word: clusterTokens(cluster).filter((word) => text.includes(word)).sort((a, b) => b.length - a.length)[0] ?? null })).filter((item) => item.word);
  hits.sort((a, b) => b.word.length - a.word.length || b.cluster.count - a.cluster.count);
  if (hits.length) return { area: { type: "cluster", id: hits[0].cluster.id }, label: hits[0].cluster.name, word: hits[0].word, cluster: hits[0].cluster };
  // 市区町村（名前そのもの、または「区・市」を外した名前。1つに決まるときだけ）
  const cities = areas.prefectures.flatMap((pref) => (pref.cities ?? []).map((city) => ({ prefecture: pref.name, ...city }))).filter((city) => cityWords(city.name).some((word) => text.includes(word)));
  if (cities.length === 1) return { area: { type: "city", prefecture: cities[0].prefecture, city: cities[0].name }, label: `${cities[0].prefecture}${cities[0].name}`, word: cities[0].name };
  // 登録済みの場所の名前（「東京ドームの周辺」）：その場所から 2km
  const spot = readSeichiSpot(text);
  const entry = spot ? index.byId.get(spot.spotId) : null;
  if (entry?.located) return { area: { type: "near", spotId: entry.id, radiusKm: 2 }, label: `${shortName(entry.spot.name)}の周辺 2km`, word: shortName(entry.spot.name) };
  const place = readSeichiPlace(text);
  if (place?.area && areas.prefectures.some((pref) => pref.name === place.area)) return { area: { type: "prefecture", name: place.area }, label: place.area, word: place.area };
  return null;
}
// 場所の言葉が書かれているのに、エリアに当たらないとき（「札幌で1時間」）：その言葉（推測で別のエリアにしない）
const PLACE_WORD = /^(.{2,10}?)(駅)?(で|の(近く|周辺|あたり|辺り)|周辺|付近|あたり|辺り|界隈)/;
const NOT_PLACE_WORD = /^(\d|一|半|丸|推し|最推し|MV|ライブ|イコラブ|＝LOVE|=LOVE|聖地|ロケ地|撮影|今日|明日|週末|休み|土日|最近|みんな|友達|ひとり|1人|一人|まだ|この|その|あの|どこ|徒歩|電車|車)/i;
// 現在地の近く（質問AI は現在地を使わない。プランナーの［現在地から］へ案内する）
const NEAR_HERE = /現在地|今いる|いまいる|今居る|ここから|この(辺|へん|あたり|辺り|近く)|近く|近所|近場/;
function unresolvedPlaceWord(text) {
  const m = PLACE_WORD.exec(text.replace(/^(イコラブの|＝LOVEの|=LOVEの)/, ""));
  return m && !NOT_PLACE_WORD.test(m[1]) ? m[1] : null;
}

// ---- 4. 答えの部品 ----
const EVIDENCE = [{ label: "聖地巡礼の記録と巡礼プランナーの計算（直線距離からの目安）", checkedAt: null, urls: [] }];
const ESTIMATE_NOTE = "移動時間は、登録した場所の直線距離から出した目安です。実際の道順・時間は Google マップで確かめてください。";
function make(fields) {
  return { status: "answer", details: [], evidence: EVIDENCE, links: [], candidates: [], related: [], note: null, leadSentences: 2, handled: ["seichi", "seichiPlanner"], ...fields };
}
const plannerAction = (params, label) => ({ type: "open", screen: "seichiPlanner", params: Object.fromEntries(Object.entries(params).filter(([, value]) => value !== null && value !== undefined && value !== "" && !(Array.isArray(value) && value.length === 0))), label });
const validActions = (list) => list.filter((action) => action && isValidQaAction(action)).slice(0, QA_MAX_ACTIONS);
const MODE_LABEL = { walking: "徒歩", transit: "電車・バス＋徒歩", driving: "車" };
const minutesLabel = (m) => (m === 240 ? "半日（4時間）" : m === 480 ? "1日（8時間）" : m < 60 ? `${m}分` : m % 60 === 0 ? `${m / 60}時間` : `${Math.floor(m / 60)}時間${m % 60}分`);
// 時間からひな形（同じ時間・同じ手段のものだけ。手段を言っていればその手段）
function templateFor(minutes, mode) {
  const t = data.P.PLANNER_TEMPLATES.find((item) => item.minutes === minutes && !item.live && Object.keys(item.conditions ?? {}).length === 0 && (!mode || item.mode === mode));
  return t ?? null;
}
// この端末の記録を、プランナーと同じ形にする（読むだけ。保存しない・送らない）
function deviceState(device) {
  const wish = Object.fromEntries((Array.isArray(device?.wishSpotIds) ? device.wishSpotIds : []).map((id) => [id, true]));
  const visits = (Array.isArray(device?.visitedSpotIds) ? device.visitedSpotIds : []).map((spotId) => ({ spotId }));
  const oshiIds = [device?.mostOshiMemberId, ...(Array.isArray(device?.oshiMemberIds) ? device.oshiMemberIds : [])].filter((id, i, list) => id && MEMBER_BY_ID.has(id) && list.indexOf(id) === i);
  // 答えに書く「この端末の何を使ったか」（使ったものだけ）
  const usedLabels = [oshiIds.length ? "推しメン" : null, Object.keys(wish).length ? "行きたい" : null, visits.length ? "行った記録" : null].filter(Boolean);
  return { state: { wish, visits }, oshiIds, used: usedLabels.length > 0, usedLabels };
}
const nameList = (entries, max = 3) => `${entries.slice(0, max).map((item) => shortName((item.entry ?? item).spot.name)).join("・")}${entries.length > max ? " など" : ""}`;
// 都道府県ごとの数（多い順）
function byPrefecture(entries) {
  const counts = new Map();
  entries.forEach(({ entry }) => counts.set(entry.spot.prefecture, (counts.get(entry.spot.prefecture) ?? 0) + 1));
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}
function rangeText(range, mode) {
  return mode === "walking" ? `約${data.P.formatPlanMinutes(range.mid)}` : data.P.formatPlanRange(range);
}

// ---- 5. 時間で回れる聖地 ----
function answerTime(ask, { device, today }) {
  const { F, P, index, areas } = data;
  const resolved = resolveArea(ask.text);
  const template = templateFor(ask.minutes, ask.mode);
  const mode = ask.mode ?? template?.mode ?? "walking";
  const conditions = { ...F.DEFAULT_PLANNER_CONDITIONS, area: resolved?.area ?? null, memberIds: ask.memberId ? [ask.memberId] : [], songIds: ask.songId ? [ask.songId] : [] };
  const params = { template: template?.id ?? null, area: resolved?.area ?? null, minutes: template ? null : ask.minutes, mode: ask.mode && ask.mode !== template?.mode ? ask.mode : template ? null : mode, memberId: ask.memberId, songId: ask.songId };
  const timeLabel = minutesLabel(ask.minutes);
  // エリアが決まらない：場所の言葉があれば「そのエリアは無い」、無ければ選び方の案内（おすすめエリアの名前と数はデータから）
  if (!resolved && NEAR_HERE.test(ask.text)) {
    return make({
      intent: "seichiPlannerTime",
      text: `今いる場所の近くで${timeLabel}のプランは、巡礼プランナーの［現在地から］で作れます。現在地は［現在地から］を押したときだけ使い、保存・送信はしません（質問AI は現在地を使いません）。`,
      notes: [ESTIMATE_NOTE],
      actions: validActions([plannerAction({ ...params, area: null }, `${timeLabel}のプランを作る`)]),
    });
  }
  if (!resolved) {
    const word = unresolvedPlaceWord(ask.text);
    const top = areas.clusters.slice(0, 4).map((cluster) => `${cluster.name} ${cluster.count}か所`);
    return make({
      intent: word ? "seichiPlannerAreaUnknown" : "seichiPlannerTime",
      text: word
        ? `「${word}」は、巡礼プランナーで選べるエリア（聖地のデータから作ったおすすめエリア・都道府県・市区町村・登録済みの場所の周辺）に当たりません。`
        : `${timeLabel}で回れる聖地は、どこで巡るかで変わります。巡礼プランナーでエリアを選ぶと、${timeLabel}・${MODE_LABEL[mode]}の目安でプランを作れます。`,
      details: top.length ? [`聖地が集まっているおすすめエリア：${top.join("・")}`] : [],
      notes: [ESTIMATE_NOTE],
      actions: validActions([plannerAction({ ...params, area: null }, `${timeLabel}のプランを作る`), word ? { type: "open", screen: "seichiSearch", params: { query: word }, label: `「${word}」の聖地をさがす` } : null]),
    });
  }
  const { state, oshiIds, used, usedLabels } = deviceState(device);
  const filtered = F.filterPlannerEntries(index, conditions, { today, state, oshiIds, areas });
  const candidates = filtered.entries;
  const estimated = filtered.excluded.estimated ?? 0;
  const where = (resolved.area.type === "cluster" || resolved.area.type === "zone") && resolved.word && !resolved.label.startsWith(resolved.word) ? `${resolved.word}（おすすめエリア「${resolved.label}」）` : resolved.label;
  const areaLine = resolved.area.type === "zone" ? `エリア：おすすめエリア「${resolved.label}」（${resolved.zone.hint}。聖地のデータから数えたまとまり）` : resolved.area.type === "cluster" ? `エリア：おすすめエリア「${resolved.label}」（半径1.5km。聖地のデータから作ったまとまり）` : `エリア：${resolved.label}`;
  if (!candidates.length) {
    return make({
      status: "answer",
      intent: "seichiPlannerNone",
      text: `${where}で、巡礼プランに入れられる確認済みの聖地は0か所です。${estimated ? `推定の場所が${estimated}か所あります（くわしい条件の［推定の場所も入れる］で入れられます）。` : ""}`,
      details: [areaLine],
      notes: ["訪問をおすすめしない場所・閉館した場所・座標の分からない場所・期間の終わった場所は、プランに入れていません。"],
      actions: estimated ? validActions([plannerAction(params, `${where}のプランナーを開く`)]) : [],
    });
  }
  const result = P.planRoute({ candidates, start: { type: "none" }, end: { type: "last" }, mode, budgetMinutes: ask.minutes, stays: {}, bufferRatio: 0.1, today, index, state, oshiIds });
  const stops = result.order.map((id) => index.byId.get(id)).filter(Boolean);
  // 【v471】本人の依頼 4：所要時間は推定と分かるように書く。電車・バス・車は時刻表・道路情報を使っていないので「回れる」と言い切らない
  const fitsText = { yes: mode === "walking" ? "" : "電車・バスの時刻表や道路の混み具合は使っていないので、時間内に回れるとは言い切れません。", maybe: "遅い方の目安では時間を超えることがあるので、Google マップで確かめてください。", no: `目安では${timeLabel}に収まりません。` }[result.fits] ?? "";
  const lead = stops.length
    ? `${where}で${timeLabel}・${MODE_LABEL[mode]}なら、目安で${stops.length}か所を回るプランになります（${stops.map((entry) => shortName(entry.spot.name)).join("→")}、合計 ${rangeText(result.totals.total, mode)}・直線距離からの推定）。${fitsText}`
    : `${where}で${timeLabel}・${MODE_LABEL[mode]}では、目安で回れる聖地がありません（時間を長くするか、エリアを広げてください）。`;
  const legTo = new Map(result.legs.filter((leg) => leg.toId).map((leg) => [leg.toId, leg]));
  const details = [
    `${areaLine}・プランに入れられる確認済みの聖地 ${candidates.length}か所${estimated ? `（推定 ${estimated}か所は入れていません）` : ""}`,
    ...result.stops.map((stop, i) => {
      const entry = index.byId.get(stop.spotId);
      const leg = i > 0 ? legTo.get(stop.spotId) : null;
      return `${i + 1}. ${shortName(entry?.spot.name)}（${leg ? `移動 ${leg.label}・` : ""}滞在 ${stop.stayMinutes}分）`;
    }),
  ];
  return make({
    intent: "seichiPlannerTime",
    text: lead,
    details,
    compactDetails: true,
    deviceNote: used ? `この端末の${usedLabels.join("・")}を使って選びました（外へ送っていません）。` : null,
    notes: [mode === "walking" ? ESTIMATE_NOTE : P.PLANNER_MODE_NOTES[mode], `${F.PLANNER_HOURS_NOTICE}。`, "出発地から1か所目までの移動は時間に入れていません。巡礼プランナーで順番・滞在時間を変えたり、出発地を決めたりできます。"],
    actions: validActions([plannerAction(params, `${where.replace(/（.*$/, "")}・${timeLabel}のプランを作る`)]),
    spotIds: stops.map((entry) => entry.id),
    seichiPlanner: { area: resolved.area, minutes: ask.minutes, mode, fits: result.fits },
  });
}

// ---- 6. ライブ前 ----
function answerLive(ask, { today }) {
  const { F, P, index, areas } = data;
  const options = P.listLiveBeforeOptions(index, { today });
  const normalized = ask.text.replace(/\s/g, "");
  // 質問に会場・公演の名前があるか（会場の聖地の名前・公演の題）
  const named = options.filter((option) => option.venueSpotIds.some((id) => normalized.includes(shortName(index.byId.get(id)?.spot.name).replace(/\s/g, ""))) || normalized.includes(String(option.title).replace(/\s/g, "")));
  const spot = readSeichiSpot(ask.text);
  const optionsLine = options.map((option) => `${option.venueName}（${option.dates.map(md).join("・")}）`).join("・");
  if (!options.length) {
    return make({ status: "notFound", reason: "noData", intent: "seichiPlannerLiveNone", text: "日程と会場が決まっていて、会場が聖地巡礼に登録されている公演は、アプリに登録がありません。", notes: ["発表されていない公演の日程・会場は推測しません。"], actions: [] });
  }
  if (!named.length && spot) {
    return make({
      intent: "seichiPlannerLiveNone",
      text: `${shortName(spot.name)}で、日程と会場が決まっている公演はアプリに登録がありません。ライブ前の巡礼プランで選べる公演は、${optionsLine}です。`,
      notes: ["発表されていない公演の日程・会場は推測しません。"],
      actions: validActions([plannerAction({ template: "live-before" }, "ライブ前の巡礼プランを作る"), { type: "open", screen: "seichiSpot", params: { spotId: spot.spotId }, label: `聖地「${shortName(spot.name)}」を開く` }]),
    });
  }
  const option = named[0] ?? options[0];
  const mode = ask.mode ?? "transit";
  const radiusKm = P.LIVE_BEFORE_RADIUS_KM[mode];
  const liveDate = option.dates[0];
  const filtered = F.filterPlannerEntries(index, { ...F.DEFAULT_PLANNER_CONDITIONS, area: { type: "near", spotId: option.venueSpotId, radiusKm } }, { today: liveDate, areas });
  // 会場から近い順（直線距離）
  const venueSpot = index.byId.get(option.venueSpotId)?.spot;
  const around = filtered.entries.filter((item) => item.entry.id !== option.venueSpotId).sort((a, b) => data.S.distanceMeters(venueSpot, a.entry.spot) - data.S.distanceMeters(venueSpot, b.entry.spot));
  const venue = shortName(option.venueName);
  const text = named.length
    ? `${venue}の「${option.title}」（${option.dates.map(md).join("・")}）の前に、会場の周辺（${MODE_LABEL[mode]}で${radiusKm}km）で巡礼プランに入れられる確認済みの聖地は${around.length}か所です${around.length ? `（${nameList(around)}）` : ""}。会場に着きたい時刻と出発する時刻を入れると、巡礼プランナーが会場で終わるプランを作ります。`
    : `ライブ前の巡礼プランは、日程と会場が決まっている公演（${optionsLine}）で作れます。会場に着きたい時刻と出発する時刻を入れると、会場で終わるプランを作ります。`;
  return make({
    intent: "seichiPlannerLive",
    text,
    details: named.length ? [option.note ? `公式の案内：${option.note}` : "開場・開演の時刻はアプリに登録がありません。公式の案内で確かめてください。", `日にち：${option.dates.map(md).join("・")}（期間限定の場所は${md(liveDate)}に開催中かで数えています）`] : options.map((item) => `${item.venueName}：${item.title}（${item.dates.map(md).join("・")}）`),
    notes: [
      ESTIMATE_NOTE,
      "入場・物販のため、遅い方の目安でも余裕をもって会場に着く順番にします（余裕は 30・60・90分から選べます）。",
      // 【v471】到着の選び方（開場・開演が公式の案内で分かる公演だけ［開場30分前］［開演1時間前］。分からない公演は時刻を自分で入れる）
      named.length && option.times ? `会場に着きたい時刻は［${P.liveArrivalChoices(option.times).map((choice) => choice.label).join("］［")}］から選べます。` : "会場に着きたい時刻は、公式の案内で開場・開演を確かめて入れてください（アプリは推測しません）。",
      "到着の時刻は推定で、間に合うことは保証しません。出発の前に Google マップで実際の経路を確かめてください。",
      "発表されていない公演の日程・会場は推測しません。",
    ],
    actions: validActions([plannerAction({ template: "live-before", liveId: named.length ? option.liveId : null, mode: ask.mode && ask.mode !== "transit" ? ask.mode : null }, named.length ? `${venue}のライブ前のプランを作る` : "ライブ前の巡礼プランを作る")]),
    spotIds: around.map((item) => item.entry.id),
  });
}

// ---- 7. 新着聖地 ----
// 【v471 news】期間を言わない質問も、新着聖地の画面と同じ「最近7日」で答える（本人の依頼 2026-12-28：質問AIも7日に統一）。
//   数えるのは「聖地を登録」（新しい場所）と「登場を追加」（前からある場所に足した登場）。聖地巡礼の公開日からある場所は入れない（js/seichiNews.js）。
//   版ごとの追加の答え（js/qaV460.js）は、データを読み込めないときの答えとして残し、読み込めたときは1行の補足にする。
const FEED_LABEL = { instagram: "Instagram", x: "X", youtube: "YouTube", mv: "MV" };
function answerFeed(ask, base, { today }) {
  const { F, index } = data;
  const source = ask.feedSource;
  const days = seichiNewsDays(ask.feedDays);
  const basis = ask.feedBasis;
  const items = F.newSpotsFeed(index, { today, basis, source: source ?? "all", days });
  const since = F.addDaysText(today, -(days - 1));
  const sourceLabel = source ? `${FEED_LABEL[source]}${source === "mv" ? " の撮影地" : " につながる"}` : "";
  const what = basis === "posted" ? `${source && source !== "mv" ? `${FEED_LABEL[source]}で` : ""}公開された投稿・動画につながる聖地` : `アプリに登録した${sourceLabel}聖地`;
  // 0件のときは、長い期間の数も出す（推測ではなくデータの数）
  const longer = items.length ? null : [30, 90].filter((d) => d > days).map((d) => ({ d, n: F.newSpotsFeed(index, { today, basis, source: source ?? "all", days: d }).length })).find((item) => item.n > 0) ?? null;
  const spots = items.filter((item) => item.what === "spot").length;
  const split = basis === "posted" || !items.length ? "" : `：新しい聖地 ${spots}か所・前からある聖地に登場を追加 ${items.length - spots}か所`;
  const text = items.length
    ? `最近${days}日（${md(since)}〜${md(today)}）に${what}は、${items.length}か所です（${nameList(items)}）${split ? `。内訳${split}` : ""}。`
    : `最近${days}日（${md(since)}〜${md(today)}）に${what}は、0か所です。${longer ? `${longer.d}日以内なら${longer.n}か所あります。` : ""}`;
  const dateNote = basis === "posted"
    ? "日付は投稿・動画が公開された日です（メンバーがその日に訪れたとは限りません）。"
    : `日付はアプリのデータに登録した日です（投稿の日・訪問の日ではありません。前の投稿から見つけた場所も入ります）。聖地巡礼の公開日（${md(BASELINE_DAY)}）からある場所は入れていません。`;
  const feedDays = longer && !items.length ? longer.d : days;
  // コラボ・展示だけの場所・これからの予定の会場を「メンバーが訪れた聖地」と言わない（js/qaV460.js の答えと同じ配慮）
  const roleIds = (item) => (Array.isArray(item.entry.roles) ? item.entry.roles.map((role) => role.id) : []);
  const collabOnly = items.filter((item) => roleIds(item).length > 0 && roleIds(item).every((id) => id === "collab")).length;
  const upcoming = items.filter((item) => roleIds(item).includes("upcoming")).length;
  const roleLine = collabOnly || upcoming ? `うち${[collabOnly ? `期間限定のコラボ・展示だけの場所 ${collabOnly}か所` : "", upcoming ? `これから開催の予定がある場所 ${upcoming}か所` : ""].filter(Boolean).join("・")}（メンバーが訪れた場所とは限りません）。` : null;
  // 版ごとの追加の答え（js/qaV460.js）が先にあったときは、その1行目を補足に残す（どちらの数かを取り違えないように「版」と書く）
  const versionLine = base?.status === "answer" && base.intent === "seichiRecentAdditions" && typeof base.text === "string" ? `版ごとの記録：${base.text}` : null;
  return make({
    intent: "seichiPlannerFeed",
    text,
    details: [
      ...items.slice(0, 8).map((item) => `${shortName(item.entry.spot.name)}（${item.entry.spot.prefecture}${item.entry.spot.city ?? ""}）：${item.dateLabel} ${md(item.date)}${item.what === "appearance" && item.appearance?.title ? `（${item.appearance.title.length > 30 ? `${item.appearance.title.slice(0, 30)}…` : item.appearance.title}）` : ""}`),
      roleLine,
      versionLine,
    ].filter(Boolean),
    compactDetails: true,
    notes: [dateNote, "X・Instagram は、元の投稿へのリンクがある場所だけを数えています（自動で投稿を集めてはいません）。"],
    actions: validActions([
      plannerAction({ view: "feed", feedSource: source ?? "all", feedDays: QAFEED_DAYS.includes(feedDays) ? feedDays : 7, feedBasis: basis }, `新着聖地を開く${source ? `（${FEED_LABEL[source]}）` : ""}`),
    ]),
    spotIds: items.map((item) => item.entry.id),
  });
}
const QAFEED_DAYS = [7, 30, 90];

// ---- 8. 巡りたい（曲・人・種類・情報源・エリア）----
function tourConditions(ask) {
  const text = ask.text;
  const kinds = [];
  const sources = [];
  if (/(^|[^A-Za-z])MV|ミュージックビデオ|撮影地|ロケ地|撮影場所/i.test(text) && !/YouTube|ユーチューブ/i.test(text)) kinds.push("mv");
  if (/YouTube|ユーチューブ/i.test(text)) kinds.push("youtube");
  if (/ライブ会場/.test(text)) kinds.push("live");
  if (/Instagram|インスタ/i.test(text)) sources.push("instagram");
  if (/(^|[^A-Za-z])X([^A-Za-z]|$)|ツイッター|Twitter/.test(text)) sources.push("x");
  // 曲・人を言っていない「撮影地」だけの質問は MV の撮影地。曲を言っているときは、その曲の場所に MV の撮影地の印を重ねない
  //（曲の場所には紅白の会場のような MV ではない登場もある。曲で絞れば十分）
  return { kinds, sources, filming: kinds.includes("mv") };
}
// その曲の MV の撮影地か（曲の場所でも、紅白の会場のような MV ではない登場は撮影地ではない）
function isSongFilmingEntry(entry, songId) {
  return (entry.appearances ?? []).some((item) => item.kind === "mv" && (item.songIds ?? []).includes(songId) && data.S.isFilmingAppearance(item));
}
function answerTour(ask, base, { device, today }) {
  const { F, index, areas } = data;
  const { kinds: askedKinds, sources, filming } = tourConditions(ask);
  // 曲の撮影地：その曲の MV の撮影地だけを数える。撮影地が無い曲は、曲につながるほかの場所を「撮影地」と言わずに出す
  let kinds = askedKinds;
  let songNote = null;
  if (ask.songId && filming) {
    // 推定の場所も入れて数える（撮影地が「登録されていない」のか「推定だけ」なのかを分けるため）
    const songAll = F.filterPlannerEntries(index, { ...F.DEFAULT_PLANNER_CONDITIONS, songIds: [ask.songId], confirmedOnly: false }, { today, areas });
    const filmingCount = songAll.entries.filter((item) => isSongFilmingEntry(item.entry, ask.songId)).length;
    if (filmingCount === 0) {
      kinds = askedKinds.filter((id) => id !== "mv");
      songNote = `${quote(songTitle(ask.songId))}の MV の撮影地で、巡礼プランに入れられる場所は登録されていません。`;
    }
  }
  const { state, oshiIds, used } = deviceState(device);
  const memberIds = ask.memberId ? [ask.memberId] : [];
  const oshi = ask.oshi && !memberIds.length;
  // 何も条件の無い「聖地を巡りたい」は、プランナーの入口の案内だけ（数は出さない）
  if (!memberIds.length && !ask.songId && !kinds.length && !sources.length && !oshi) {
    const resolved = resolveArea(ask.text);
    if (!resolved) return null;
    const filtered = F.filterPlannerEntries(index, { ...F.DEFAULT_PLANNER_CONDITIONS, area: resolved.area }, { today, state, oshiIds, areas });
    const est = filtered.excluded.estimated ?? 0;
    // 聖地のさがす（推定も入った一覧）も残す：都道府県はその県で、市区町村はその名前で
    const search = resolved.area.type === "prefecture" ? { type: "open", screen: "seichiSearch", params: { area: resolved.area.name }, label: `${resolved.area.name}の聖地をさがす` } : resolved.area.type === "city" ? { type: "open", screen: "seichiSearch", params: { query: resolved.area.city }, label: `「${resolved.area.city}」の聖地をさがす` } : null;
    return make({
      intent: "seichiPlannerTour",
      text: `${resolved.label}で巡礼プランに入れられる確認済みの聖地は${filtered.entries.length}か所です${filtered.entries.length ? `（${nameList(filtered.entries)}）` : ""}。${est ? `推定の場所（${est}か所）は、くわしい条件の［推定の場所も入れる］で入れられます。` : ""}`,
      notes: [ESTIMATE_NOTE, `${F.PLANNER_HOURS_NOTICE}。`],
      actions: validActions([filtered.entries.length ? plannerAction({ area: resolved.area, mode: ask.mode }, `${resolved.label.replace(/（.*$/, "")}のプランを作る`) : null, search]),
      spotIds: filtered.entries.map((item) => item.entry.id),
    });
  }
  if (oshi && !oshiIds.length) return null; // 推しメンが決まっていない：今の答え（推しメンを登録する案内）のまま
  const conditions = { ...F.DEFAULT_PLANNER_CONDITIONS, kinds, sources, memberIds, oshi, songIds: ask.songId ? [ask.songId] : [] };
  const allRaw = F.filterPlannerEntries(index, conditions, { today, state, oshiIds, areas });
  // 曲の撮影地を聞かれたときは、その曲の MV の撮影地だけ（MV の印は場所ごとなので、ほかの曲の MV の場所を外す）
  const all = ask.songId && kinds.includes("mv") ? { ...allRaw, entries: allRaw.entries.filter((item) => isSongFilmingEntry(item.entry, ask.songId)) } : allRaw;
  // 推定で外した数（曲の撮影地のときは、その曲の撮影地だけを数える）
  const estimated = ask.songId && kinds.includes("mv")
    ? F.filterPlannerEntries(index, { ...conditions, confirmedOnly: false }, { today, state, oshiIds, areas }).entries.filter((item) => isSongFilmingEntry(item.entry, ask.songId)).length - all.entries.length
    : all.excluded.estimated ?? 0;
  const who = [ask.songId ? `${quote(songTitle(ask.songId))}の` : "", memberIds.length ? `${memberName(memberIds[0])}ゆかりの` : oshi ? `推しメン（${oshiIds.map(memberName).join("・")}）ゆかりの` : "", kinds.includes("mv") ? "MV 撮影地の" : kinds.includes("youtube") ? "YouTube ロケ地の" : kinds.includes("live") ? "ライブ会場の" : "", sources.length ? `${sources.map((id) => FEED_LABEL[id]).join("・")}につながる` : ""].filter(Boolean).join("");
  // エリア：質問にあればそれ。無ければエリアを決めない（【v471】本人の依頼 2：いちばん多い都道府県に勝手に絞らない。
  //   プランナーは「全国」の該当する聖地の数をエリアごとに出し、利用者がエリアを選ぶ）。文には、いちばん多い都道府県の数を参考に出す
  const resolved = resolveArea(ask.text);
  const prefs = byPrefecture(all.entries);
  const area = resolved?.area ?? (prefs.length ? { type: "prefecture", name: prefs[0][0] } : null);
  const openArea = resolved?.area ?? null;
  const inAreaIds = new Set(all.entries.map((item) => item.entry.id));
  const inArea = area ? F.filterPlannerEntries(index, { ...conditions, area }, { today, state, oshiIds, areas }).entries.filter((item) => inAreaIds.has(item.entry.id)) : [];
  const areaLabel = resolved?.label ?? (area ? area.name : "");
  const otherLabel = songNote ? `曲につながるほかの聖地で` : `${who}聖地で`;
  const lead0 = all.entries.length
    ? `${otherLabel}、巡礼プランに入れられる確認済みの場所は${all.entries.length}か所です（${prefs.slice(0, 4).map(([pref, n]) => `${pref} ${n}`).join("・")}${prefs.length > 4 ? " など" : ""}）。${area ? `${resolved ? `${areaLabel}では` : `いちばん多い${areaLabel}では`}${inArea.length}か所${inArea.length ? `（${nameList(inArea)}）` : ""}です。` : ""}`
    : `${otherLabel}、巡礼プランに入れられる確認済みの場所は0か所です。${estimated ? `推定の場所が${estimated}か所あります（くわしい条件の［推定の場所も入れる］で入れられます）。` : ""}`;
  const lead = songNote ? `${songNote}${lead0}` : lead0;
  const params = { template: oshi ? "oshi" : null, area: openArea && inArea.length ? openArea : null, memberId: ask.memberId, songId: ask.songId, kinds, sources, mode: ask.mode };
  const second = ask.songId && base?.actions?.find((action) => action.screen === "mvBook") ? base.actions.find((action) => action.screen === "mvBook") : null;
  return make({
    intent: "seichiPlannerTour",
    text: lead,
    details: all.entries.length ? prefs.slice(0, 6).map(([pref, n]) => `${pref}：${n}か所（${nameList(all.entries.filter((item) => item.entry.spot.prefecture === pref))}）`) : [],
    leadSentences: songNote ? 3 : 2,
    compactDetails: true,
    deviceNote: used && oshi ? "この端末の推しメンを使って選びました（外へ送っていません）。" : null,
    notes: [...(estimated && all.entries.length ? [`推定の場所（${estimated}か所）は入れていません（くわしい条件の［推定の場所も入れる］で入れられます）。`] : []), openArea ? "巡礼プランナーは1つのエリアの中で回る順番を作ります。エリアは画面で変えられます。" : "巡礼プランナーでは、該当する聖地の数をエリアごとに見て、回るエリアを選べます。", ESTIMATE_NOTE],
    actions: all.entries.length ? validActions([plannerAction(params, `${openArea && inArea.length ? `${areaLabel.replace(/（.*$/, "")}で` : ""}${songNote ? `${quote(songTitle(ask.songId))}の` : who}聖地のプランを作る`), second]) : base?.actions?.length ? base.actions.slice(0, QA_MAX_ACTIONS) : [],
    spotIds: all.entries.map((item) => item.entry.id),
  });
}

// ---- 9. 市区町村の名前の聖地（「渋谷のイコラブの聖地を教えて」）：データを読まずに、全体検索の索引で数える ----
const TRAITS = new Map(String(QA_SEICHI_TRAITS_TEXT).split(/\s+/).filter(Boolean).map((item) => { const [id, code = ""] = item.split(":"); return [id, { status: code[0] === "c" ? "confirmed" : code[0] === "f" ? "fan" : "unknown", visitNo: code[1] === "n", closed: code[2] === "1" }]; }));
const TRAIT_STATUS = new Map([...TRAITS].map(([id, trait]) => [id, trait.status]));
// プランナーは1つのエリアの中で組むので、人・曲の聖地のボタンは「確認済みで訪問できる場所がいちばん多い都道府県」で開く（データを読まずに、索引の小さな表で数える。
// 閉館・訪問をおすすめしない場所は数えない）。海外の行は使わない。当たる都道府県が無ければ null
function busiestPrefecture({ memberIds = [], songId = null } = {}) {
  const counts = new Map();
  SEICHI_SEARCH_SPOTS.forEach((row) => {
    if (row[7] && typeof row[7] === "object") return;
    const trait = TRAITS.get(row[0]);
    if (!trait || trait.status !== "confirmed" || trait.visitNo || trait.closed) return;
    if (memberIds.length && !(row[6] ?? []).some((id) => memberIds.includes(id))) return;
    if (songId && !(row[5] ?? []).includes(songId)) return;
    counts.set(row[2], (counts.get(row[2]) ?? 0) + 1);
  });
  const top = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  return top ? top[0] : null;
}
const SUMMARY_CITIES = (() => {
  const map = new Map();
  SEICHI_SEARCH_SPOTS.forEach((row) => {
    if (!row[3] || (row[7] && typeof row[7] === "object")) return; // 海外の行は使わない
    const key = `${row[2]}\u0000${row[3]}`;
    if (!map.has(key)) map.set(key, { prefecture: row[2], city: row[3], spotIds: [] });
    map.get(key).spotIds.push(row[0]);
  });
  return [...map.values()];
})();
const SPOT_NAME = new Map(SEICHI_SEARCH_SPOTS.map((row) => [row[0], row[1]]));
// 「渋谷の」「新宿区の」「渋谷で」：市区町村の名前（または「区・市」を外した名前）のすぐ後ろに場所の言い方があるときだけ。1つに決まるときだけ
function cityInText(text) {
  const hits = SUMMARY_CITIES.filter((item) => {
    const words = [item.city, cityStem(item.city)].filter((word) => word.length >= 2);
    return words.some((word) => new RegExp(`${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(区|市)?(の|で|に|周辺|付近|あたり|辺り|エリア|にある)`).test(text));
  });
  return hits.length === 1 ? hits[0] : null;
}
function answerCity(rawText, base) {
  if (base?.status !== "answer" || base.intent !== "seichiNear") return null;
  const text = normalizeSeichiWords(rawText);
  if (/MV|ミュージックビデオ|ロケ地|撮影/i.test(text)) return null; // MV の撮影地を聞く質問は今の答えのまま
  const city = cityInText(text);
  const shown = Array.isArray(base.spotIds) ? base.spotIds.length : 0;
  // 今の答えが、その市区町村の場所をもう数えているとき（同じか多い）は、そのまま
  if (!city || city.spotIds.length <= shown) return null;
  const confirmed = city.spotIds.filter((id) => TRAIT_STATUS.get(id) === "confirmed").length;
  const fan = city.spotIds.filter((id) => TRAIT_STATUS.get(id) === "fan").length;
  const names = city.spotIds.slice(0, 6).map((id) => shortName(SPOT_NAME.get(id)));
  return make({
    intent: "seichiCity",
    text: `${city.prefecture}${city.city}の聖地は、聖地巡礼に${city.spotIds.length}か所あります（${names.join("・")}${city.spotIds.length > 6 ? " など" : ""}）。`,
    details: [`確認済み ${confirmed}か所・ファン調査による推定 ${fan}か所`, ...city.spotIds.slice(0, 12).map((id) => shortName(SPOT_NAME.get(id)))],
    compactDetails: true,
    leadSentences: 1,
    notes: ["巡礼プランナーで、この市区町村の聖地を回る順番と目安の時間を出せます（推定の場所は、くわしい条件で入れたときだけ入ります）。"],
    actions: validActions([
      { type: "open", screen: "seichiSearch", params: { query: city.city }, label: `「${city.city}」の聖地をさがす` },
      confirmed ? plannerAction({ area: { type: "city", prefecture: city.prefecture, city: city.city } }, `${city.city}のプランを作る`) : null,
    ]),
    spotIds: city.spotIds,
    seichiQuery: city.city,
  });
}

// ---- 10. 今の聖地の答えにプランナーのボタンを足す（データを読まない）----
// ・まだ行っていない聖地（seichiUnvisited）：「行ったことがない場所だけ」でプランナーを開く（記録はプランナーがこの端末で読む。質問AI は送らない）
// ・人・曲・推しメンの聖地のおすすめ（seichiRecommend）：その人・曲の条件でプランナーを開く（1つめのボタン〈おすすめの1か所〉と入れかえる）
function withPlannerButton(answer, device = null) {
  if (!answer || answer.status !== "answer") return null;
  const ask = answer.seichiGuide?.ask ?? null;
  if (answer.intent === "seichiUnvisited") {
    const planner = plannerAction({ unvisited: true }, "行ったことがない聖地でプランを作る");
    const keep = (answer.actions ?? []).filter((action) => action.screen !== "appFeature" || answer.actions.length === 1);
    const actions = validActions([...(keep.length > 1 ? keep.slice(0, 1) : keep), planner]);
    if (!actions.some((action) => action.screen === "seichiPlanner")) return null;
    return { ...answer, actions: actions.length > QA_MAX_ACTIONS ? actions.slice(0, QA_MAX_ACTIONS) : actions, notes: [...(answer.notes ?? []), "巡礼プランナーの［行ったことがない場所］で、行った記録の無い場所だけでプランを作れます（記録はこの端末の中で読むだけです）。"] };
  }
  if (answer.intent === "seichiRecommend" && ask && (ask.memberId || ask.songId || ask.oshi) && !ask.liveOnly) {
    // 推しメンの聖地：この端末の推しメン（答えの理由に使った人。答えの選び方と同じ）
    const oshiIds = ask.oshi && !ask.memberId ? deviceState(device).oshiIds : [];
    const prefecture = ask.area && QA_PREFECTURES.has(ask.area) ? ask.area : busiestPrefecture({ memberIds: ask.memberId ? [ask.memberId] : oshiIds, songId: ask.songId ?? null });
    // 確認済みで訪問できる場所が無い（推定だけ・訪問をおすすめしない場所だけ）ときは、プランナーのボタンを足さない（開いても0か所になるため）
    if (!prefecture) return null;
    // 【v471】質問に都道府県があればそれ。無ければエリアを決めずに開く（いちばん多い都道府県に勝手に絞らない。本人の依頼 2）
    const askedArea = ask.area && QA_PREFECTURES.has(ask.area) ? ask.area : null;
    const params = { template: ask.oshi && !ask.memberId ? "oshi" : null, memberId: ask.memberId ?? null, songId: ask.songId ?? null, kinds: ask.mvOnly && !ask.songId ? ["mv"] : [], area: askedArea ? { type: "prefecture", name: askedArea } : null };
    const who = ask.memberId ? memberName(ask.memberId) : ask.songId ? quote(songTitle(ask.songId)) : "推しメン";
    const planner = plannerAction(params, `${who}の聖地でプランを作る${askedArea ? `（${askedArea}）` : ""}`);
    if (!isValidQaAction(planner)) return null;
    const search = (answer.actions ?? []).find((action) => action.screen === "seichiSearch") ?? (answer.actions ?? [])[0] ?? null;
    return { ...answer, actions: validActions([search, planner]) };
  }
  return null;
}

// ---- 11. 入口（js/qaGuideRequest.js が、ふつうの答え〈base〉と使い方・聖地の案内〈guided〉を作ったあとに呼ぶ）----
// 戻り値：置きかえる答え ／ null（今の答えのまま）
const WEAK = new Set(["unknown", "appNavigation", "memberUnknownAttribute", "droppedCondition", "feature"]);
export function answerSeichiPlannerRequest(rawText, base, guided, { memberIds = [], songIds = [], device = null, today = null } = {}) {
  const day = typeof today === "string" && /^\d{4}-\d{2}-\d{2}$/.test(today) ? today : todayInJapan();
  const current = guided ?? base;
  // 1) データを読まない部分：市区町村の聖地・今の答えにボタンを足す
  const city = guided ? null : answerCity(rawText, base);
  if (city) return city;
  const ask = readSeichiPlannerAsk(rawText, { memberIds, songIds });
  if (!ask) return withPlannerButton(guided, device);
  if (!data) return withPlannerButton(guided, device);
  // 2) プランナーの質問：今の答えが答えを出せていない（見つからない・画面の案内だけ）か、聖地のおすすめ・場所の一覧だったときに置きかえる
  //    （「〜を巡りたい」に3か所のおすすめや MV 図鑑の案内だけでは、聞かれたことに答えていないため）
  // ライブ前：会場の名前が予定の名前に当たった答え（「これまでの東京ドームの予定で一番新しいのは…」）は、聞かれたこと（聖地）に答えていない
  //    断った・控えた答え（訪問をおすすめしない場所・私生活など）は置きかえない。見つからない答えは「うまく見つけられません」だけ置きかえる
  if (current && /NoVisit|privacy|speculation|fanClub/i.test(current.intent ?? "")) return withPlannerButton(guided, device);
  // 【v471 news】「最近追加された聖地は？」は使い方の案内（appGuide）に当たることがあり、これまでは js/qaV460.js が版ごとの追加に置きかえていた。
  //   同じ言い方（SEICHI_RECENT_ASK）のときだけ、ここで新着聖地（7日）の答えにする（「聖地を登録するには？」などの使い方の質問はそのまま）
  const recentAsk = ask.kind === "feed" && SEICHI_RECENT_ASK.test(String(rawText ?? "").normalize("NFKC")) && /^appGuide/.test(current?.intent ?? "");
  const replaceable = !current || recentAsk || (current.status !== "answer" && (current.intent === "unknown" || current.reason === "partialCondition")) || WEAK.has(current.intent) || /^(seichiRecommend|seichiNear|seichiGuideNone|seichiRecentAdditions|seichiOshiUnset)$/.test(current.intent ?? "") || (ask.kind === "live" && /^(eventByName|seichiSpot.*)$/.test(current.intent ?? ""));
  if (!replaceable) return withPlannerButton(guided, device);
  // 推しメンが決まっていない「推しメンの聖地を巡りたい」は、今の答え（推しメンを登録する案内）
  if (current?.intent === "seichiOshiUnset") return null;
  let answer = null;
  if (ask.kind === "feed") answer = answerFeed(ask, current, { today: day });
  else if (ask.kind === "live") answer = answerLive(ask, { today: day });
  else if (ask.kind === "time") answer = answerTime(ask, { device, today: day });
  else if (ask.kind === "tour") answer = answerTour(ask, current, { device, today: day });
  return answer ?? withPlannerButton(guided, device);
}
