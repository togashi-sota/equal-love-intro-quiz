// 聖地の「おすすめ」の選び方（2026-12-07 v442 新設）。質問AI（js/qaSeichiGuide.js）と聖地巡礼の画面の「おまかせ」（js/seichiOmakase.js）で共通に使う。
// DOM に触れない・データを読まない（呼ぶ側が、場所を下の形にして渡す）。
//
// 場所の形（呼ぶ側が作る）：
//   { spotId, status: "confirmed" | "fan" | "unknown", visit: "ok" | "outside" | "no" | "unknown", closed: boolean,
//     memberIds: [], mvSongIds: [], photo: 0 | 1 | 2（省略可。0＝場所の写真なし・1＝写真あり・2＝場面の場所に近い写真あり）}
// 選び方（ただのランダムではない）：
//   1) 点を付ける：確かさ（確認済み＞推定）・訪問できるか・行きたい（♡）は上げる・行った場所は下げる・推しメンゆかりは上げる・MV の撮影地は少し上げる
//   2) 点の高い候補（最大 poolSize か所）の中から、毎回ちがう count か所を選ぶ（点が高いほど少し選ばれやすい）
// 【決まり】推しメン・行きたい・行った記録は、呼ぶ側がこの端末の中から渡す（ここでは保存しない・外へ送らない）。

// 1か所の点。wish・visited は Set、memberIds は優先するメンバー（推しメン・聞かれた人）
//   unvisited：「まだ行っていない」を聞かれたとき（行った場所は実質出さない）
//   preferPhoto：「写真が充実」のとき（写真のある場所・場面に近い写真のある場所を上げる）
//   memberBonus：推しメン・聞かれた人のゆかりの場所に足す点（質問AI は 2。おまかせの「おまかせ」は 1＝推しメンの場所ばかりにしない）
export function scoreSeichiSpot(spot, { wish = new Set(), visited = new Set(), memberIds = [], unvisited = false, preferPhoto = false, memberBonus = 2 } = {}) {
  let score = spot.status === "confirmed" ? 3 : spot.status === "fan" ? 1.5 : 1;
  if (spot.visit === "ok") score += 1;
  if (wish.has(spot.spotId)) score += 3;
  if (visited.has(spot.spotId)) score -= unvisited ? 99 : 4;
  if (memberIds.length && (spot.memberIds ?? []).some((id) => memberIds.includes(id))) score += memberBonus;
  if ((spot.mvSongIds ?? []).length) score += 0.5;
  if (preferPhoto) score += spot.photo === 2 ? 2 : spot.photo === 1 ? 1 : 0;
  return score;
}

// 点の高い候補（最大 poolSize か所）から、count か所をちがう順で選ぶ。scored は [{ spot, score }]、random は 0〜1 の数を返す関数
//   shuffleTies：同じ点の場所の並びを random で混ぜる（false＝今までどおり spotId の順。質問AI は今までどおり）。
//   同じ点の場所が多いと、spotId の順では毎回 id の若い同じ場所が候補になるため、おまかせ（聖地巡礼の画面）は混ぜる
export function pickVariedSeichi(scored, count, random = Math.random, poolSize = 12, { shuffleTies = false } = {}) {
  const order = new Map(shuffleTies ? scored.map((entry) => [entry.spot.spotId, random()]) : []);
  const tie = shuffleTies ? (a, b) => order.get(a.spot.spotId) - order.get(b.spot.spotId) || a.spot.spotId.localeCompare(b.spot.spotId) : (a, b) => a.spot.spotId.localeCompare(b.spot.spotId);
  const sorted = scored.slice().sort((a, b) => b.score - a.score || tie(a, b));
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

// 決まった種（「今日の日付」など）から、同じ並びの 0〜1 の数を返す関数（今日のおすすめを、その日のあいだは同じにする）
export function seededRandom(seed) {
  let hash = 2166136261;
  for (const char of String(seed)) {
    hash ^= char.codePointAt(0);
    hash = Math.imul(hash, 16777619);
  }
  let state = hash >>> 0;
  return () => {
    // mulberry32
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 聖地のデータ本体の1か所（js/data/seichiSpots.js の形）から、確かさ・訪問・閉館を上の形に（tools/qa/build-seichi-traits.mjs と同じ読み方）
export function seichiPickTraitsOf(spot) {
  return {
    status: spot?.status === "confirmed" ? "confirmed" : spot?.status === "fan-probable" ? "fan" : "unknown",
    visit: spot?.visit === "ok" ? "ok" : spot?.visit === "outside-only" ? "outside" : spot?.visit ? "no" : "unknown",
    closed: Boolean(spot?.closed),
  };
}
