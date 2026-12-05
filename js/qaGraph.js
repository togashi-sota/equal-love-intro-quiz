// 質問AI：関係の表（R29・2026-12-06 新設）。DOM に触れない。新しいデータファイルは足さない
// 曲・人・作品（CD）・公演（曲順の記録）・ライブ（まとまり）・聖地（場所）・都道府県を、データの id でつないだ表を、初めて使うときに1回だけ作る。
// 【しくみ】
//  - もとは js/data の記録（members・songs・seichiSearchSummary・seichiMvLedger・commercials）と、qaLiveShows のライブのまとまり（曲順の記録）。データは書き写さず、id と並べ替えに使う値だけを持つ
//  - 聖地は、起動時に読む小さな索引（seichiSearchSummary.js。MV ではない登場は qaSeichiAsk の SPOTS_OF_SONG で外したもの）だけを使う。
//    聖地のデータ本体（seichiSpots.js・seichiAppearances.js、約 800KB）は聖地巡礼を開いたときだけ読む決まりなので、ここでは読まない。
//    そのため、撮影地の確かさ（公式・推定）は曲ごと（MV の台帳の注記）にしか分からない。公式と推定がまざる曲は「mixed」（場所ごとには決めない）
//  - 関係は両向きに引けるように、id の一覧の索引を作る（曲→センターの人／人→センターの曲 など）
//  - 公演の会場は、聖地の場所（会場の記録）と名前で結び、都道府県を引けるようにする（結べない会場は県が分からない＝県の条件では選ばない）
import { MEMBERS } from "./data/members.js";
import { SONGS } from "./data/songs.js";
import { SEICHI_SEARCH_SPOTS } from "./data/seichiSearchSummary.js";
import { SEICHI_MV_LEDGER } from "./data/seichiMvLedger.js";
import { SPOTS_OF_SONG } from "./qaSeichiAsk.js";
import { mvLocationCertainty } from "./qaStatus.js";
import { LIVE_SHOWS } from "./qaLiveShows.js";
import { COMMERCIALS } from "./data/commercials.js";
import { normalizeTerm } from "./qaText.js";

let graph = null;

// 会場の名前の比べ（かっこの中・空白・記号を外す）
const venueKey = (name) => normalizeTerm(String(name ?? "").replace(/[（(][^）)]*[）)]/g, "")).replace(/\s/g, "");

function addTo(map, key, value) {
  if (key === null || key === undefined) return;
  if (!map.has(key)) map.set(key, []);
  const list = map.get(key);
  if (!list.includes(value)) list.push(value);
}

function build() {
  const started = typeof performance !== "undefined" ? performance.now() : Date.now();
  const memberIdByName = new Map(MEMBERS.map((member) => [member.name, member.id]));
  const members = new Map(MEMBERS.map((member) => [member.id, {
    id: member.id,
    name: member.name,
    birthday: member.birthday ?? null,
    pref: member.birthplace ?? null,
    blood: member.bloodType ?? null,
    active: member.status === "active",
    color: member.memberColor?.name ?? null,
  }]));
  const songs = new Map();
  const centerSongsOf = new Map();
  const singerSongsOf = new Map();
  const songsOfWork = new Map();
  SONGS.forEach((song) => {
    const centerIds = (song.center ?? []).map((name) => memberIdByName.get(name)).filter(Boolean);
    const singerIds = (song.members ?? []).map((name) => memberIdByName.get(name)).filter(Boolean);
    songs.set(song.id, { id: song.id, title: song.title, date: song.releaseDate ?? null, category: song.category ?? null, centerIds, centerType: song.centerType ?? null, singerIds, workId: song.workId ?? null, mvDate: null, spots: [], perfIds: [], debutPerfIds: [] });
    centerIds.forEach((id) => addTo(centerSongsOf, id, song.id));
    singerIds.forEach((id) => addTo(singerSongsOf, id, song.id));
    addTo(songsOfWork, song.workId, song.id);
  });
  SEICHI_MV_LEDGER.forEach((entry) => {
    const song = songs.get(entry.songId);
    if (song && entry.publishedAt) song.mvDate = entry.publishedAt;
  });
  // 索引の1行：[spotId, 名前, 都道府県, 市区町村, 種類の名前, 曲の id, メンバーの id]。会場（ライブ会場・イベント会場）は venue を付ける
  const spots = new Map(SEICHI_SEARCH_SPOTS.map((row) => [row[0], { id: row[0], name: row[1], pref: row[2] ?? null, kind: row[4] ?? null, venue: /会場$/.test(row[4] ?? "") && row[4] !== "展示会場", mvSongIds: [], showKeys: [] }]));
  const spotsOfPref = new Map();
  spots.forEach((spot) => addTo(spotsOfPref, spot.pref, spot.id));
  // MV の撮影地（MV ではない登場は SPOTS_OF_SONG の時点で外してある）。確かさは曲ごと（MV の台帳）
  const STATUS_OF_LABEL = { 確認済み: "confirmed", 推定: "fan-probable", 一部確認済み: "mixed" };
  SPOTS_OF_SONG.forEach((list, songId) => {
    const song = songs.get(songId);
    if (!song) return;
    const status = STATUS_OF_LABEL[mvLocationCertainty(songId)?.label] ?? null;
    list.forEach((entry) => {
      const spot = spots.get(entry.spotId);
      if (!spot) return;
      if (!song.spots.some((item) => item.spotId === spot.id)) song.spots.push({ spotId: spot.id, status });
      if (!spot.mvSongIds.includes(songId)) spot.mvSongIds.push(songId);
    });
  });
  // 会場の名前 → 聖地の場所（会場の記録）
  const venueSpots = [...spots.values()].filter((spot) => spot.venue).map((spot) => ({ spot, key: venueKey(spot.name) })).filter((entry) => entry.key.length >= 3);
  const spotOfVenue = (name) => {
    const key = venueKey(name);
    if (key.length < 3) return null;
    return (venueSpots.find((entry) => entry.key === key) ?? venueSpots.find((entry) => entry.key.includes(key) || key.includes(entry.key)))?.spot ?? null;
  };
  // ライブのまとまり・公演
  const shows = new Map();
  const perfs = new Map();
  LIVE_SHOWS.forEach((show) => {
    const venueIds = [];
    (show.venues ?? []).forEach((venue) => {
      const spot = spotOfVenue(venue.name);
      if (spot && !venueIds.includes(spot.id)) venueIds.push(spot.id);
    });
    const perfIds = [];
    (show.perfs ?? []).forEach((perf) => {
      const spot = spotOfVenue(perf.venue);
      if (spot && !venueIds.includes(spot.id)) venueIds.push(spot.id);
      // ファンの資料にしか無い行（referenceOnly）は使わない。debut：曲順の記録の注記に「初披露」とある（「初披露ではない」などの打ち消しは除く）
      const items = (perf.items ?? []).filter((item) => item.songId && songs.has(item.songId) && !item.referenceOnly).map((item) => ({ order: item.order, songId: item.songId, section: item.section ?? null, form: item.form ?? null, debut: /初披露/.test(item.note ?? "") && !/初披露(では|じゃ)?(ない|なく)|初披露か|初披露\?|初披露？/.test(item.note ?? "") }));
      perfs.set(perf.id, { id: perf.id, showKey: show.key, date: perf.date, venue: perf.venue ?? null, spotId: spot?.id ?? null, items });
      perfIds.push(perf.id);
      items.forEach((item) => {
        const song = songs.get(item.songId);
        if (!song.perfIds.includes(perf.id)) song.perfIds.push(perf.id);
        if (item.debut && !song.debutPerfIds.includes(perf.id)) song.debutPerfIds.push(perf.id);
      });
    });
    shows.set(show.key, { key: show.key, title: show.title, startDate: show.startDate, status: show.status, type: show.type, venueIds, perfIds });
  });
  shows.forEach((show) => show.venueIds.forEach((id) => spots.get(id)?.showKeys.push(show.key)));
  songs.forEach((song) => song.perfIds.sort((a, b) => String(perfs.get(a).date).localeCompare(String(perfs.get(b).date))));
  // CM・広告（ブランドの呼び名ごと）：出た人（個人・ユニットの記録の人。グループ名義の記録は別に持つ）
  // 呼び名：会社名（頭の「日本」を外す）・「」の中の商品名・× で並べた名前・商品名の中の4文字以上の英語の語（「Galaxy」）
  const brands = new Map();
  const brandKeys = (text) => {
    const raw = String(text ?? "");
    const parts = raw.split(/[×「」]/).map((part) => part.trim()).filter(Boolean);
    const keys = new Set();
    parts.forEach((part) => {
      keys.add(normalizeTerm(part.replace(/^日本/, "")));
      const head = part.split(/[\s　（(]/)[0];
      keys.add(normalizeTerm(head.replace(/^日本/, "")));
      (part.match(/[A-Za-z][A-Za-z0-9-]{3,}/g) ?? []).forEach((word) => keys.add(normalizeTerm(word)));
    });
    return [...keys].filter((key) => key.length >= 3);
  };
  COMMERCIALS.forEach((cm) => {
    if (!cm.brand) return;
    const ids = (cm.memberIds ?? []).filter((id) => members.has(id));
    brandKeys(cm.brand).forEach((key) => {
      if (!brands.has(key)) brands.set(key, { name: key, key, memberIds: [], groupMemberIds: [], hasGroup: false, cmIds: [] });
      const brand = brands.get(key);
      brand.cmIds.push(cm.id);
      if (cm.isGroup) {
        brand.hasGroup = true;
        ids.forEach((id) => { if (!brand.groupMemberIds.includes(id)) brand.groupMemberIds.push(id); });
      } else ids.forEach((id) => { if (!brand.memberIds.includes(id)) brand.memberIds.push(id); });
    });
  });
  const membersOfPref = new Map();
  members.forEach((member) => addTo(membersOfPref, member.pref, member.id));
  const ended = typeof performance !== "undefined" ? performance.now() : Date.now();
  const perfsOfShow = (key) => shows.get(key)?.perfIds ?? [];
  return { members, songs, spots, shows, perfs, perfsOfShow, brands, centerSongsOf, singerSongsOf, songsOfWork, spotsOfPref, membersOfPref, buildMs: ended - started };
}

export function getQaGraph() {
  if (!graph) graph = build();
  return graph;
}

// 大きさの目安（テスト・測定用）：表の行の数
export function qaGraphStats() {
  const g = getQaGraph();
  return { members: g.members.size, songs: g.songs.size, spots: g.spots.size, shows: g.shows.size, perfs: g.perfs.size, buildMs: g.buildMs };
}
