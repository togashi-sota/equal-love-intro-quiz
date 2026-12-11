// 聖地巡礼の「おまかせ」（2026-12-07 v442 新設・本人の依頼 6章「おまかせ聖地紹介」）。DOM に触れない（画面は js/seichiScreen.js）。
//
// できること：
//   今日のおすすめ（その日のあいだは同じ1か所。［ほかの場所］で毎回ちがう場所）／推しメンゆかり／まだ行っていない／写真が充実／
//   地域（地方・海外）・曲で絞る（テーマと組み合わせられる）
// 選び方は質問AI の「おすすめの聖地は？」と同じ（js/seichiPick.js の点と選び方を共通に使う。別の仕組みを作らない）。
// 【決まり】
//   ・推しメン・行きたい（♡）・行った記録は、この端末の中から読んで、選ぶのに使うだけ（保存しない・外へ送らない）。現在地は使わない。
//   ・訪問をおすすめしない場所（no-visit）・閉店・閉館の場所は出さない。地域を選ばないときは国内から（海外は［海外］で）。
//   ・推定の場所も外さない（確認済みを少し優先するだけ）。理由の文で確認済みか推定かを書く。
import { scoreSeichiSpot, pickVariedSeichi, seededRandom, seichiPickTraitsOf } from "./seichiPick.js";
import { SEICHI_KIND_LABELS } from "./seichiSchema.js";

export const OMAKASE_THEMES = [
  { id: "today", label: "おまかせ" },
  { id: "oshi", label: "推しメン" },
  { id: "unvisited", label: "まだ行っていない" },
  { id: "photo", label: "写真が充実" },
];
export const OMAKASE_THEME_IDS = new Set(OMAKASE_THEMES.map((theme) => theme.id));
export const OMAKASE_OVERSEAS = "海外";
export const OMAKASE_WISH_CHANCE = 0.5; // ♡ 行きたいの場所を1か所目にする確率
export const OMAKASE_POOL_SIZE = 200; // 点の近い候補をどこまで入れるか（多いほど毎回ちがう。点が高いほど選ばれやすいのは同じ）
const TITLE_MAX = 28; // 理由の行の作品名（長い YouTube の題名は後ろを「…」に。全部は詳細で）
const shortTitle = (title) => ([...String(title ?? "")].length > TITLE_MAX ? `${[...String(title)].slice(0, TITLE_MAX - 1).join("")}…` : String(title ?? ""));

// MV の撮影地として数える登場（撮影協力の欄に名前があるだけ・取材記事だけの登場は入れない。js/seichiSchema.js の区分と同じ考え）
function isMvFilming(item) {
  return item?.kind === "mv" && item.evidenceKind !== "credit-only" && item.evidenceKind !== "interview";
}

// 索引（js/seichiModel.js の buildSeichiIndex）の1か所を、選ぶための形に。photoLevelOf(spotId) は 0・1・2（場所の写真の充実度）
export function omakaseSpotOf(entry, photoLevelOf = () => 0) {
  const traits = seichiPickTraitsOf(entry.spot);
  return {
    spotId: entry.id,
    ...traits,
    memberIds: [...(entry.memberIds ?? [])],
    songIds: [...(entry.songIds ?? [])],
    mvSongIds: [...new Set((entry.appearances ?? []).filter(isMvFilming).flatMap((item) => item.songIds ?? []))],
    region: entry.region ?? null,
    overseas: Boolean(entry.overseas),
    photo: photoLevelOf(entry.id) || 0,
    entry,
  };
}

// 曲の選択肢：訪問できる場所が1か所でもある曲（曲の並びは songs の順＝発売順）
export function omakaseSongOptions(spots, songs = []) {
  const usable = new Set(spots.filter((spot) => spot.visit !== "no" && !spot.closed).flatMap((spot) => spot.songIds));
  return songs.filter((song) => usable.has(song.id)).map((song) => ({ id: song.id, title: song.title }));
}

// 地域の選択肢：場所のある地方（決まった順）＋海外
export function omakaseRegionOptions(spots, regions = []) {
  const usable = spots.filter((spot) => spot.visit !== "no" && !spot.closed);
  const list = regions.filter((region) => usable.some((spot) => !spot.overseas && spot.region === region));
  if (usable.some((spot) => spot.overseas)) list.push(OMAKASE_OVERSEAS);
  return list;
}

function representativeText(entry, { songId = null } = {}) {
  const appearances = entry.appearances ?? [];
  const pick = (songId && appearances.find((item) => (item.songIds ?? []).includes(songId))) || appearances.find(isMvFilming) || appearances[0];
  if (!pick) return "";
  if (isMvFilming(pick)) return `${shortTitle(pick.title)}の撮影地`;
  const kind = SEICHI_KIND_LABELS[pick.kind] ?? "";
  return `${kind ? `${kind}「` : "「"}${shortTitle(pick.title)}」`;
}

// 選んだ理由（短く・1行）。カードに出ている作品名・確認済みの札は繰り返さず、「なぜこの場所か」だけ：
//   推しメンゆかり／♡ 行きたい／曲を選んだときはその曲の何の場所か／写真のテーマでは写真のこと／訪問のしやすさ／推定なら公式の確認が無いこと
export function omakaseReasonOf(spot, { memberIds = [], wish = new Set(), memberName = () => "", theme = "today", songId = null } = {}) {
  const parts = [];
  const members = spot.memberIds.filter((id) => memberIds.includes(id)).map(memberName).filter(Boolean);
  if (members.length) parts.push(`推しメン ${members.slice(0, 2).join("・")}ゆかり`);
  if (wish.has(spot.spotId)) parts.push("♡ 行きたいに入れた場所");
  if (songId) {
    const work = representativeText(spot.entry ?? {}, { songId });
    if (work) parts.push(work);
  }
  if (theme === "photo") parts.push(spot.photo === 2 ? "場面の場所に近い写真あり" : "場所の写真あり");
  if (theme === "unvisited") parts.push("まだ行った記録なし");
  if (spot.status === "fan") parts.push("ファンの調査による推定（公式の確認なし）");
  // 【v445 seichi】予約制の場所（データ本体の visitCondition）は「一般に訪問できる」と書かない
  const reservation = spot.entry?.spot?.visitCondition === "reservation";
  parts.push(spot.visit === "outside" ? "外から見るだけの場所" : spot.visit === "ok" ? (reservation ? "予約した人だけ入れる場所" : "一般に訪問できる場所") : "訪問できるかは詳細で");
  return `選んだ理由：${parts.join("・")}`;
}

// おまかせで選ぶ。
//   spots：omakaseSpotOf の形の一覧／theme：OMAKASE_THEMES の id／region：地方の名前・"海外"・""／songId：曲の id・null
//   device：{ oshiIds: [], wish: Set, visited: Set }（この端末の中の推しメン・行きたい・行った記録）
//   exclude：前に出した場所（［ほかの場所］）／random：0〜1 の数の関数（今日のおすすめは日付の種で決まった並び）
// 返す値：{ picks: [{ spot, reason }], poolCount, empty: null | "oshi-unset" | "none" | "all-visited", usedDevice: [] }
export function pickOmakase(spots, { theme = "today", region = "", songId = null, device = {}, exclude = [], random = Math.random, count = 3, memberName = () => "" } = {}) {
  const wish = device.wish instanceof Set ? device.wish : new Set(device.wish ?? []);
  const visited = device.visited instanceof Set ? device.visited : new Set(device.visited ?? []);
  const oshiIds = (device.oshiIds ?? []).filter(Boolean);
  const result = { picks: [], poolCount: 0, empty: null, usedDevice: [] };
  if (theme === "oshi" && oshiIds.length === 0) {
    result.empty = "oshi-unset";
    return result;
  }
  let pool = spots.filter((spot) => spot.visit !== "no" && !spot.closed);
  if (region === OMAKASE_OVERSEAS) pool = pool.filter((spot) => spot.overseas);
  else if (region) pool = pool.filter((spot) => !spot.overseas && spot.region === region);
  // 地域を選ばないときは国内から（国内に無いときだけ海外も）
  else if (pool.some((spot) => !spot.overseas)) pool = pool.filter((spot) => !spot.overseas);
  if (songId) pool = pool.filter((spot) => spot.songIds.includes(songId));
  if (theme === "oshi") pool = pool.filter((spot) => spot.memberIds.some((id) => oshiIds.includes(id)));
  if (theme === "photo") pool = pool.filter((spot) => spot.photo > 0);
  if (theme === "unvisited") {
    const before = pool.length;
    pool = pool.filter((spot) => !visited.has(spot.spotId));
    if (before > 0 && pool.length === 0) result.empty = "all-visited";
  }
  result.poolCount = pool.length;
  if (pool.length === 0) {
    result.empty = result.empty ?? "none";
    return result;
  }
  // 推しメンは、推しメンのテーマでなくても少し優先する（質問AI の「おすすめ」と同じ）
  const memberIds = oshiIds;
  if (oshiIds.length) result.usedDevice.push("推しメン");
  if (wish.size) result.usedDevice.push("行きたい");
  if (visited.size) result.usedDevice.push("行った記録");
  const excluded = new Set(exclude);
  const fresh = pool.filter((spot) => !excluded.has(spot.spotId));
  const usable = fresh.length ? fresh : pool;
  const scored = usable.map((spot) => ({ spot, score: scoreSeichiSpot(spot, { wish, visited, memberIds, unvisited: theme === "unvisited", preferPhoto: theme === "photo", memberBonus: theme === "oshi" ? 2 : 1 }) }));
  // 候補は点の近い 200 か所まで・同じ点の並びは混ぜる（毎回 id の若い同じ場所にならないように。質問AI は 12 か所・id の順のまま）
  // ♡ 行きたいの場所は、候補が多いと点の差だけではほとんど出ないので、半分の確率で1か所目を ♡ の中から選ぶ（毎回は出さない）
  const wished = scored.filter((item) => wish.has(item.spot.spotId) && !visited.has(item.spot.spotId));
  const fromWish = wished.length > 0 && random() < OMAKASE_WISH_CHANCE ? pickVariedSeichi(wished, 1, random, OMAKASE_POOL_SIZE, { shuffleTies: true }).chosen : [];
  const others = scored.filter((item) => !fromWish.some((picked) => picked.spot.spotId === item.spot.spotId));
  const { chosen: rest } = pickVariedSeichi(others, Math.min(count - fromWish.length, others.length), random, OMAKASE_POOL_SIZE, { shuffleTies: true });
  const chosen = [...fromWish, ...rest];
  result.picks = chosen.map(({ spot }) => ({ spot, reason: omakaseReasonOf(spot, { memberIds, wish, memberName, theme, songId }) }));
  return result;
}

// 今日のおすすめの種（日付。同じ日は同じ場所。端末ごとの記録で変わることはある）
export function todaySeed(date) {
  return seededRandom(`seichi-today:${date}`);
}
