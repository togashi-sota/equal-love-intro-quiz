// 聖地巡礼モード「MV・作品から探す（MV 図鑑）」の計算を担当するファイル（2026-12-03 UX v2 新設）。DOM に触れない。
//
// 【何をするか】1st シングルから作品の順（js/data/discography.js の DISCOGRAPHY の並び）に、作品 → 曲 → 撮影地 をつなぐ。
//   ・曲の動画：台帳（js/data/seichiMvLedger.js）に記録があれば台帳のとおり。無ければ、撮影地の調査で「MV」と確かめた登場
//     （seichiAppearances の kind: "mv"）がある曲だけを「MV」と呼ぶ。それ以外の曲の youtubeUrl は「公式の動画」と呼ぶ
//     （songs.js の youtubeUrl には、MV の無い曲の振り付け動画も入っているため。MV があるかのように扱わない）
//   ・撮影地：kind: "mv" の登場で songIds にその曲が入っているもの → スポット。同じ場所が複数の MV に出ても、スポットは1つ（曲ごとに並べる）
//   ・撮影地が無い曲も消さない（「撮影地はまだ確認できていません」）
// 【検索】作品番号（17th）・作品名・曲名（読み・別名は完全一致）・メンバー（名前・愛称は完全一致）・撮影地の名前・都道府県・地域・公開年。
//   空白で区切った言葉は全部に当たるものだけ（AND）。曖昧な言葉は、当たる曲を全部出す（1曲に決めつけない）。
//   正規化は全体検索と同じ js/searchNormalize.js（聖地の検索〈js/seichiModel.js〉と同じ）。
import { normalizeSearchText } from "./searchNormalize.js";
import { regionOfPrefecture } from "./seichiSchema.js";
import { youtubeVideoIdOf, buildOfficialVideoUrl, formatVideoTime } from "./seichiModel.js";
import { isOverseasSpot, countryNameOf } from "./seichiOverseas.js";

const norm = (text) => normalizeSearchText(text ?? "");

// 曲の別名に足す呼び方（MV 図鑑の中だけ。グループの呼び方で、曲「＝LOVE」も探せるように）。完全一致
const EXTRA_SONG_ALIASES = { love: ["イコラブ", "イコールラブ", "equallove", "=love"] };

export const MV_LEDGER_MV_VALUES = ["official", "none", "unknown"];
export const MV_LEDGER_RESEARCH_VALUES = ["found", "partial", "not-found", "not-applicable"];
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// 台帳を確かめて、使える行だけを songId → 行 の Map にする（知らない曲・形の違う行は使わない。同じ曲は最初の1行）
export function normalizeMvLedger(ledger, songIds) {
  const known = new Set(songIds);
  const map = new Map();
  (Array.isArray(ledger) ? ledger : []).forEach((row) => {
    if (!row || typeof row !== "object" || !known.has(row.songId) || map.has(row.songId)) return;
    if (!MV_LEDGER_MV_VALUES.includes(row.mv) || !MV_LEDGER_RESEARCH_VALUES.includes(row.locationResearch)) return;
    if (row.videoUrl !== null && row.videoUrl !== undefined && !youtubeVideoIdOf(row.videoUrl)) return;
    map.set(row.songId, {
      songId: row.songId,
      mv: row.mv,
      videoUrl: row.videoUrl ?? null,
      publishedAt: DATE_PATTERN.test(row.publishedAt ?? "") ? row.publishedAt : null,
      locationResearch: row.locationResearch,
      checkedAt: DATE_PATTERN.test(row.checkedAt ?? "") ? row.checkedAt : null,
      note: typeof row.note === "string" ? row.note.slice(0, 200) : null,
    });
  });
  return map;
}

// 作品の番号の英語の書き方（1st・2nd・3rd・4th… 11th・12th・13th・21st）
export function ordinalOf(number) {
  const n = Math.abs(Math.trunc(number));
  const lastTwo = n % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return `${n}th`;
  return `${n}${{ 1: "st", 2: "nd", 3: "rd" }[n % 10] ?? "th"}`;
}

const TYPE_LABELS = { single: "SINGLE", album: "ALBUM", digital: "配信シングル", special: "特別" };
export const MV_WORK_TYPE_FILTERS = [
  ["all", "すべて"],
  ["single", "シングル"],
  ["album", "アルバム"],
  ["digital", "配信"],
  ["special", "特別"],
];
export const MV_STATUS_FILTERS = [
  ["all", "すべて"],
  ["confirmed", "撮影地あり"],
  ["probable", "推定あり"],
  ["unknown", "撮影地まだ"],
];

// 作品の札（【17th SINGLE】の中身）
export function workLabelOf(workId, type) {
  const number = Number(String(workId).split("-")[1]) || 0;
  if (type === "single" || type === "album") return `${ordinalOf(number)} ${TYPE_LABELS[type]}`;
  return TYPE_LABELS[type] ?? "";
}

// 作品の名前：曲の single（例：17thシングル「絶対アイドル辞めないで」）の「」の中。無ければ表題曲（なければ最初の曲）の題名
function workTitleOf(songs) {
  const lead = songs.find((song) => song.category === "表題曲") ?? songs[0];
  const match = /「([^」]+)」/.exec(lead?.single ?? "");
  return match ? match[1] : lead?.title ?? "";
}

// data：{ songs, discography, index（js/seichiModel.js の buildSeichiIndex）, ledger, profiles, sortSongs(songs, entry) }
// 戻り値：{ works: [...], songCount, locatedSongCount }
export function buildMvCatalog({ songs = [], discography = [], index, ledger = [], profiles = [], sortSongs = null } = {}) {
  const ledgerMap = normalizeMvLedger(ledger, songs.map((song) => song.id));
  const nicknamesOf = new Map(profiles.map((profile) => [profile.memberId, (profile.nicknames ?? []).map((nickname) => nickname.text).filter(Boolean)]));
  const membersById = index?.membersById ?? new Map();

  // 曲 → MV の撮影地（kind: "mv" の登場だけ。同じスポットは1つ）
  const locationsBySong = new Map();
  (index?.entries ?? []).forEach((entry) => {
    entry.appearances.forEach((appearance) => {
      if (appearance.kind !== "mv") return;
      (appearance.songIds ?? []).forEach((songId) => {
        if (!locationsBySong.has(songId)) locationsBySong.set(songId, new Map());
        const bySpot = locationsBySong.get(songId);
        const before = bySpot.get(entry.id);
        // 同じ場所に同じ曲の登場が2つあれば、再生位置を確かめた方を使う
        if (!before || (!Number.isInteger(before.appearance.timeSeconds) && Number.isInteger(appearance.timeSeconds))) bySpot.set(entry.id, { entry, appearance });
      });
    });
  });

  const works = [];
  discography.forEach((work) => {
    let workSongs = songs.filter((song) => song.workId === work.workId);
    if (workSongs.length === 0) return;
    if (typeof sortSongs === "function") workSongs = sortSongs(workSongs, work);
    const label = workLabelOf(work.workId, work.type);
    const title = workTitleOf(workSongs);
    const releaseDate = workSongs.map((song) => song.releaseDate).filter(Boolean).sort()[0] ?? null;
    const number = Number(String(work.workId).split("-")[1]) || 0;
    const workTerms = [label, title, work.type === "single" ? `${number}枚目` : "", ...new Set(workSongs.map((song) => song.single))].filter(Boolean).map(norm);
    const rows = workSongs.map((song) => buildSongRow(song, { ledgerMap, locationsBySong, membersById, nicknamesOf, workTerms, releaseDate }));
    works.push({ workId: work.workId, type: work.type, number, label, title, releaseDate, year: releaseDate ? releaseDate.slice(0, 4) : null, songs: rows });
  });
  const allRows = works.flatMap((work) => work.songs);
  return { works, songCount: allRows.length, locatedSongCount: allRows.filter((row) => row.locations.length > 0).length };
}

function buildSongRow(song, { ledgerMap, locationsBySong, membersById, nicknamesOf, workTerms, releaseDate }) {
  const ledger = ledgerMap.get(song.id) ?? null;
  const locations = [...(locationsBySong.get(song.id)?.values() ?? [])].map(({ entry, appearance }) => {
    const probable = appearance.status === "fan-probable" || entry.spot.status === "fan-probable";
    return {
      spotId: entry.id,
      entry,
      appearance,
      status: probable ? "probable" : "confirmed",
      timeSeconds: Number.isInteger(appearance.timeSeconds) ? appearance.timeSeconds : null,
      timeLabel: Number.isInteger(appearance.timeSeconds) ? formatVideoTime(appearance.timeSeconds) : "",
      videoUrl: buildOfficialVideoUrl(appearance.url, appearance.timeSeconds),
    };
  });
  // 確認済みの撮影地を先に
  locations.sort((a, b) => (a.status === b.status ? 0 : a.status === "confirmed" ? -1 : 1));

  // 動画：台帳 → 調査で MV と確かめた登場 → 曲の公式の動画（MV とは呼ばない）
  const mvAppearanceUrl = locations.map((item) => item.appearance.url).find((url) => youtubeVideoIdOf(url)) ?? null;
  let video = null;
  if (ledger?.mv === "official") {
    const url = ledger.videoUrl ?? song.youtubeUrl ?? mvAppearanceUrl;
    video = youtubeVideoIdOf(url) ? { kind: "mv", url, videoId: youtubeVideoIdOf(url) } : null;
  } else if (ledger?.mv === "none") {
    video = youtubeVideoIdOf(song.youtubeUrl) ? { kind: "video", url: song.youtubeUrl, videoId: youtubeVideoIdOf(song.youtubeUrl) } : null;
  } else if (mvAppearanceUrl) {
    video = { kind: "mv", url: mvAppearanceUrl, videoId: youtubeVideoIdOf(mvAppearanceUrl) };
  } else if (youtubeVideoIdOf(song.youtubeUrl)) {
    video = { kind: "video", url: song.youtubeUrl, videoId: youtubeVideoIdOf(song.youtubeUrl) };
  }

  let locationState = "unknown";
  if (locations.length > 0) locationState = locations.every((item) => item.status === "probable") ? "probable" : "found";
  // MV が無い曲は「MV はありません」を先に（台帳の locationResearch が not-applicable でも、「スタジオなど」と出さない）
  else if (ledger?.mv === "none") locationState = "no-mv";
  else if (ledger?.locationResearch === "not-applicable") locationState = "not-applicable";
  else if (ledger?.locationResearch === "not-found") locationState = "not-found";

  const memberIds = new Set(locations.flatMap((item) => item.appearance.memberIds ?? []));
  const memberNames = [...memberIds].map((id) => membersById.get(id)?.name).filter(Boolean);
  // センターのメンバー（songs.js の center は名前）も、愛称で探せるように
  const centerIds = (song.center ?? []).map((name) => [...membersById.values()].find((member) => member.name === name)?.id).filter(Boolean);
  const partial = [
    ...workTerms,
    song.title,
    song.searchReading,
    song.category,
    releaseDate?.slice(0, 4),
    song.releaseDate?.slice(0, 4),
    ledger?.publishedAt?.slice(0, 4),
    ...(song.center ?? []),
    ...memberNames,
    ...locations.flatMap((item) => [item.entry.spot.name, item.entry.spot.prefecture, item.entry.spot.city, regionOfPrefecture(item.entry.spot.prefecture)]),
    // 【v437 海外】海外の撮影地は、国名・現地の名前・「海外」でも見つかる
    ...locations.filter((item) => isOverseasSpot(item.entry.spot)).flatMap((item) => ["海外", countryNameOf(item.entry.spot), item.entry.spot.localName]),
  ]
    .filter(Boolean)
    .map(norm);
  const exact = new Set(
    [
      ...(song.searchAliases ?? []).flatMap((alias) => (typeof alias === "string" ? [alias] : [alias.text, alias.reading])),
      ...(EXTRA_SONG_ALIASES[song.id] ?? []),
      ...[...memberIds, ...centerIds].flatMap((id) => nicknamesOf.get(id) ?? []),
    ]
      .filter(Boolean)
      .map(norm),
  );
  return {
    songId: song.id,
    title: song.title,
    category: song.category,
    releaseDate: song.releaseDate ?? null,
    video,
    ledger,
    locations,
    locationState,
    memberNames,
    search: { partial, exact },
  };
}

// 空白で区切って正規化（空の語は捨てる）
export function splitMvQuery(query) {
  return String(query ?? "")
    .split(/[\s　]+/)
    .map(norm)
    .filter(Boolean);
}

function rowMatches(row, tokens) {
  return tokens.every((token) => row.search.exact.has(token) || row.search.partial.some((text) => text.includes(token)));
}

function statusMatches(row, status) {
  if (status === "confirmed") return row.locations.some((item) => item.status === "confirmed");
  if (status === "probable") return row.locations.some((item) => item.status === "probable");
  if (status === "unknown") return row.locations.length === 0;
  return true;
}

// 絞り込み：{ query, status, type, order（"release"：作品順〈初期〉／"new"：新しい順） }
// 戻り値：作品の一覧（当たった曲だけを持つ。曲が1つも当たらない作品は出さない）
export function filterMvCatalog(catalog, { query = "", status = "all", type = "all", order = "release" } = {}) {
  const tokens = splitMvQuery(query);
  const works = catalog.works
    .filter((work) => type === "all" || work.type === type)
    .map((work) => ({ ...work, songs: work.songs.filter((row) => statusMatches(row, status) && (tokens.length === 0 || rowMatches(row, tokens))) }))
    .filter((work) => work.songs.length > 0);
  if (order === "new") return works.sort((a, b) => String(b.releaseDate ?? "").localeCompare(String(a.releaseDate ?? "")));
  return works;
}

// 作品の撮影地（地図で見る用。スポットの id。同じ場所は1つ）
export function workLocationSpotIds(work) {
  return [...new Set(work.songs.flatMap((row) => row.locations.map((item) => item.spotId)))];
}

// 撮影地の状態の言葉（画面に出す）
export function locationStateText(row) {
  if (row.locationState === "found") return "";
  if (row.locationState === "probable") return "";
  // 【v437 海外】台帳の注が「海外（…）で撮影」の曲は、スタジオ・アニメとは書かない（聖地のデータに海外の撮影地がまだ無いとき）
  if (row.locationState === "not-applicable" && /海外/.test(String(row.ledger?.note ?? ""))) return String(row.ledger.note).replace(/（国内の聖地の対象外）/, "").trim();
  if (row.locationState === "not-applicable") return "実際の撮影地の対象外（スタジオ・アニメなど）";
  if (row.locationState === "not-found") return "撮影地は調べましたが、見つかっていません";
  if (row.locationState === "no-mv") return "MV はありません";
  return "撮影地はまだ確認できていません";
}
