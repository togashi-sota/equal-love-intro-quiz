// お気に入り曲の「足した・外した」の記録（2026-12-17 v455 merge4・本人の依頼 A§8）。純粋関数だけ（DOM・localStorage・Firebase に触れない）。
//
// 【困っていたこと】お気に入り曲は「今の一覧」しか保存していなかった。引き継ぎで2台の記録を統合するとき（js/transferMerge.js）、
//   片方で外した曲がもう片方の一覧に残っていると、「外した」のか「その端末では一度も入れていない」のかが分からず、
//   消すよりはましとして和集合にしていた＝外した曲が戻っていた（v453 transfer の提案 C）。
// 【どうしたか】一覧（favoriteSongs）の形は変えずに、別のキー favoriteSongsLog に次の2つを持つ。
//     removed：{ 曲id: 外した時刻 }（消した印＝墓標。最大 REMOVED_MAX 件、新しい方を残す）
//     added  ：{ 曲id: 足した時刻 }（今お気に入りに入っている曲だけ。外したら消す）
//   統合では「片方の一覧にだけある曲」について、もう片方にその曲の「外した印」があり、
//   一覧にある側の「足した時刻」が外した時刻より新しいと言えないときは、戻さない（外したままにする）。
//   戻さなかった曲は、呼び出し側が「保留の控え」に残す（和集合の一覧を控えにする）。本人がいつでも戻せる。
// 【時計のずれ】時刻は端末の時計なので、2台の時計がずれていると前後を取り違えうる。そこで
//   ・今より1日より先の時刻は信じない（0＝分からない、として扱う）
//   ・分からない・同じ時刻のときは「外した」方にする。ただし必ず控えを残すので、間違っても本人が戻せる
// 【古い版のアプリ・古いバックアップ】favoriteSongsLog が無いときは、今までどおりの和集合（何も戻さないことはない）。
//   古い版のアプリはこのキーを読まない（バックアップを戻したときに、使われないキーが1つ増えるだけ）。
// 【v457 merge7】足し直しの印（readded）と、外す時刻の繰り上げ：
//   困っていたこと：外した印は「時刻の比べ合い」だけで決めていたので、時計が遅れた端末で足し直すと（足した時刻が外した時刻より前になる）、
//     また、時計が進んだ端末の外した印（1日より先＝信じない時刻）を受け取ったあとで足し直すと、本人が足し直した曲が次の統合でまた外れた。
//   どうしたか：足し直したときに「どの外した印を見て足し直したか」（その印の時刻そのもの）を readded に残す。
//     統合では、相手の外した印の時刻が readded 以下なら「その外した印を知ったうえで足し直した」と分かるので、時計に関係なく残す。
//     もう一度外したときは、外した時刻を「足した時刻・足し直しの印より必ずあと」に繰り上げる（遅れた時計の端末で外し直しても、前の足し直しに負けない）。
//   古い版（v455・v456）のアプリは readded を読まず、書き直すと消える。そのときは前と同じ「時刻の比べ合い」に戻るだけ。

export const FAVORITES_LOG_KEY = "favoriteSongsLog";
export const REMOVED_MAX = 300;
const ADDED_MAX = 1000;
// これより先の時刻は、時計が進みすぎた端末の値として信じない
export const FUTURE_TOLERANCE_MS = 24 * 60 * 60 * 1000;

function parseJson(raw) {
  if (typeof raw !== "string") return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function cleanTimes(value) {
  const out = {};
  if (!value || typeof value !== "object" || Array.isArray(value)) return out;
  for (const [id, at] of Object.entries(value)) {
    if (typeof id === "string" && id && id.length <= 80 && Number.isFinite(at) && at > 0) out[id] = at;
  }
  return out;
}

// 形の正しいところだけ読む（壊れていれば空の記録）
export function parseFavoritesLog(raw) {
  const value = parseJson(raw);
  return { removed: cleanTimes(value?.removed), added: cleanTimes(value?.added), readded: cleanTimes(value?.readded) };
}

function newestFirst(times, max) {
  return Object.fromEntries(
    Object.entries(times)
      .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
      .slice(0, max),
  );
}

function serialize(log) {
  const readded = newestFirst(log.readded ?? {}, ADDED_MAX);
  // readded は無ければ書かない（前の版と同じ形のまま）
  return JSON.stringify({ schemaVersion: 1, removed: newestFirst(log.removed, REMOVED_MAX), added: newestFirst(log.added, ADDED_MAX), ...(Object.keys(readded).length ? { readded } : {}) });
}

// お気に入りを足した・外したときに、記録を新しくする。戻り値：保存する文字列
//   added・removed：今回足した・外した曲の id の配列／nextIds：変えたあとの一覧（added はこの一覧にある曲だけ残す）
export function recordFavoriteChange(logRaw, { added = [], removed = [] } = {}, nextIds = [], now = Date.now()) {
  const log = parseFavoritesLog(logRaw);
  added.forEach((id) => {
    // 【v457 merge7】外した印を見て足し直した：その印の時刻を readded に残す（統合で、この印には負けない）
    if (id in log.removed) log.readded[id] = Math.max(log.readded[id] ?? 0, log.removed[id]);
    log.added[id] = now;
    delete log.removed[id];
  });
  removed.forEach((id) => {
    // 【v457 merge7】外す時刻は、この端末が知っている「足した・足し直し」より必ずあとにする（時計が遅れていても、外したことが前の足し直しに負けない）
    log.removed[id] = Math.max(now, (log.added[id] ?? 0) + 1, (log.readded[id] ?? 0) + 1);
    delete log.added[id];
    delete log.readded[id];
  });
  const inList = new Set(nextIds);
  Object.keys(log.added).forEach((id) => {
    if (!inList.has(id)) delete log.added[id];
  });
  Object.keys(log.readded).forEach((id) => {
    if (!inList.has(id)) delete log.readded[id];
  });
  return serialize(log);
}

function trusted(at, now) {
  return Number.isFinite(at) && at > 0 && at <= now + FUTURE_TOLERANCE_MS ? at : 0;
}

// 2つの記録を1つに（同じ曲は新しい方の時刻）。一覧にある曲の「外した印」は消す（今入っているので）
function mergeLogs(a, b, listIds, now) {
  const pick = (x, y) => Math.max(trusted(x, now), trusted(y, now));
  const removed = {};
  const added = {};
  const readded = {};
  new Set([...Object.keys(a.removed), ...Object.keys(b.removed)]).forEach((id) => {
    if (!listIds.has(id)) removed[id] = pick(a.removed[id], b.removed[id]) || Math.min(a.removed[id] ?? Infinity, b.removed[id] ?? Infinity);
  });
  new Set([...Object.keys(a.added), ...Object.keys(b.added)]).forEach((id) => {
    if (listIds.has(id)) added[id] = pick(a.added[id], b.added[id]) || Math.min(a.added[id] ?? Infinity, b.added[id] ?? Infinity);
  });
  // 足し直しの印は時刻の比べ合いではなく「どの外した印を知っているか」なので、大きい方（あとの印）をそのまま残す（信じない時刻でも捨てない）
  new Set([...Object.keys(a.readded ?? {}), ...Object.keys(b.readded ?? {})]).forEach((id) => {
    if (listIds.has(id)) readded[id] = Math.max(a.readded?.[id] ?? 0, b.readded?.[id] ?? 0);
  });
  return { removed, added, readded };
}

// 2台のお気に入りを統合する（純粋関数）。
//   base：優先する側（引き継ぎでは引き継ぐデータ）の { listRaw, logRaw }、other：もう片方（この端末）の { listRaw, logRaw }
// 戻り値：{ listRaw（統合した一覧）, logRaw（統合した記録。どちらにも記録が無ければ undefined）,
//           unionRaw（前の決まり＝和集合の一覧。控えに使う）, addedFromOther（other だけにあって残した曲の数）,
//           keptRemoved: [曲id]（片方で外したので戻さなかった曲） }
// 一覧が読めない側は、今までどおりの扱い（base が読めなければ base の値のまま、other が読めなければ base のまま）
export function mergeFavoriteSongLists(base, other, { now = Date.now() } = {}) {
  const baseList = parseJson(base?.listRaw);
  const otherList = parseJson(other?.listRaw);
  if (base?.listRaw !== undefined && !Array.isArray(baseList)) return { listRaw: base.listRaw, logRaw: base?.logRaw, unionRaw: base.listRaw, addedFromOther: 0, keptRemoved: [] };
  // もう片方の一覧が読めない（壊れている）：その側の「外した印」も当てにしない＝優先する側のまま
  if (other?.listRaw !== undefined && !Array.isArray(otherList)) return { listRaw: base?.listRaw, logRaw: base?.logRaw, unionRaw: base?.listRaw, addedFromOther: 0, keptRemoved: [] };
  const baseIds = (Array.isArray(baseList) ? baseList : []).filter((id) => typeof id === "string");
  const otherIds = Array.isArray(otherList) ? otherList.filter((id) => typeof id === "string") : [];
  const baseLog = parseFavoritesLog(base?.logRaw);
  const otherLog = parseFavoritesLog(other?.logRaw);

  const baseSet = new Set(baseIds);
  const otherSet = new Set(otherIds);
  // 一覧にある側の「足した時刻」が、もう片方の「外した時刻」より新しいか。分からない・同じなら「外したまま」
  const removedByOtherSide = (id, havingLog, lackingLog) => {
    if (!(id in lackingLog.removed)) return false;
    // 【v457 merge7】一覧にある側が、この外した印（同じ時刻かそれより前の印）を見たうえで足し直している → 残す（時計に関係なく）
    if ((havingLog.readded?.[id] ?? 0) >= lackingLog.removed[id]) return false;
    const removedAt = trusted(lackingLog.removed[id], now);
    const addedAt = trusted(havingLog.added[id], now);
    return !(removedAt > 0 && addedAt > removedAt);
  };
  const keptRemoved = [];
  const merged = [];
  baseIds.forEach((id) => {
    if (merged.includes(id)) return;
    if (!otherSet.has(id) && removedByOtherSide(id, baseLog, otherLog)) keptRemoved.push(id);
    else merged.push(id);
  });
  let addedFromOther = 0;
  otherIds.forEach((id) => {
    if (baseSet.has(id) || merged.includes(id) || keptRemoved.includes(id)) return;
    if (removedByOtherSide(id, otherLog, baseLog)) keptRemoved.push(id);
    else {
      merged.push(id);
      addedFromOther += 1;
    }
  });
  const unionIds = [...new Set([...baseIds, ...otherIds])];
  const hasLog = typeof base?.logRaw === "string" || typeof other?.logRaw === "string";
  // 変わらないときは、優先する側の文字列をそのまま返す（余計な書き込みをしない）
  const unchanged = keptRemoved.length === 0 && addedFromOther === 0 && base?.listRaw !== undefined;
  return {
    listRaw: unchanged ? base.listRaw : JSON.stringify(merged),
    logRaw: hasLog ? serialize(mergeLogs(baseLog, otherLog, new Set(merged), now)) : undefined,
    unionRaw: JSON.stringify(unionIds),
    addedFromOther,
    keptRemoved,
  };
}
