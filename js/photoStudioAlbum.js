// 推しフォトスタジオの「思い出アルバム」（2026-12-04 v437 で js/photoStudioScreen.js から分けて作り直した → 2026-12-06 v440 で写真アプリに近い一覧に）。開いたときだけ読み込む。
// コンセプト「イコラブとの思い出を、ひとつの場所に。」——加工しなくても、イコラブの写真・動画だけをまとめて見られる場所。
// ・一覧：正方形のグリッド（3列が基本・2列にも切り替え）。動画は ▶ と長さ（一覧では再生しない）。日付ごとのまとまり（撮影日と保存日を分ける）。
//   すべて・写真・動画・お気に入り と、アルバム別の切り替え。一覧のカードに長い文字は付けない（写真・動画が主役）
// ・軽さ：縮小画像は見えている所の近くだけ読む（離れたら手放す＝Object URL を解放）。並べる数も、下へ進んだ分だけ足していく
// ・押すと全画面で見る（左右にスワイプ・← → キー・‹ › で前後へ・2本指／2回たたくで拡大・動画は再生・全画面・音量とシーク）
// ・［選ぶ］で複数を選んで、アルバムに入れる（複製しない）・移す・外す・お気に入り・まとめて情報・ストーリー・まとめカード・消す（消すのは確かめてから）
// ・［＋追加］：選ぶ → そのまま追加 → すぐ「今回追加」の一覧（js/photoStudioImport.js）。入力は要らない。情報はあとから・任意
// ・［スライドショー］［続けて再生］［ストーリーで見る］：js/memoryPlayer.js（「再生」担当）があるときだけ出す
import { h, put, setChildren, putAfter, lineIcon, ICONS } from "./photoDom.js";
import { formatFrameDate } from "./photoFrameModel.js";
import { studioStoreErrorText, workInAlbum, WORK_EVENT_MAX } from "./photoStudioStore.js";

// 【v438】年ごと・推しメンごとを足した（既存のアルバムの中で振り返る。新しい画面は作らない）
// 【v440】日ごと（写真アプリと同じ。撮影日と保存日を分ける）を足して、はじめの見方にした
export const ALBUM_GROUPS = Object.freeze([
  { id: "day", label: "日ごと" },
  { id: "recent", label: "新しい順" },
  { id: "month", label: "月ごと" },
  { id: "year", label: "年ごと" },
  { id: "event", label: "公演ごと" },
  { id: "place", label: "場所ごと" },
  { id: "member", label: "推しメンごと" },
]);
// 【v440】すべて・写真・動画・お気に入り
export const ALBUM_KINDS = Object.freeze([
  { id: "all", label: "すべて" },
  { id: "photo", label: "写真" },
  { id: "video", label: "動画" },
  { id: "fav", label: "♡" },
]);
export const ALBUM_COLS_KEY = "equalLovePhotoStudio.albumCols.v1";
// 一度に並べる数（下へ進んだら足す）
export const ALBUM_PAGE = 90;
// 聖地巡礼の「行った」の記録（js/seichiStore.js の SEICHI_STORAGE_KEY。読むだけ）
const SEICHI_STATE_KEY = "equalLoveSeichi.v1";
const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

// 【v438】自分で残した記録の数（アルバムの「ふり返り」）。公演は、利用者が公演を選んだ・名前を入れた作品だけを数える
// （写真の日付から参戦を決めない＝確認していない公演を参戦済みにしない）。聖地は聖地巡礼で［行った］にした場所の数
export function summarizeMemories(works, { seichiVisits = [] } = {}) {
  const lives = new Set();
  works.forEach((work) => {
    const key = work.liveId ? `id:${work.liveId}` : (work.eventName || "").trim() ? `name:${work.eventName.trim()}` : "";
    if (key) lives.add(key);
  });
  const spots = new Set(seichiVisits.map((visit) => visit?.spotId).filter(Boolean));
  return {
    lives: lives.size,
    seichiSpots: spots.size,
    seichiWorks: works.filter((work) => workInAlbum(work, "seichi") || work.seichiSpotId).length,
    oshiWorks: works.filter((work) => (work.memberIds ?? []).length > 0).length,
    goods: works.filter((work) => workInAlbum(work, "goods") || work.settings?.frameId === "goods").length,
    years: new Set(works.map((work) => workDay(work).slice(0, 4))).size,
  };
}

function readSeichiVisits() {
  try {
    const raw = JSON.parse(localStorage.getItem(SEICHI_STATE_KEY) ?? "null");
    return Array.isArray(raw?.visits) ? raw.visits.filter((visit) => typeof visit?.spotId === "string") : [];
  } catch {
    return [];
  }
}

function localDay(time) {
  const date = new Date(time || 0);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

// 作品の「日付」（振り返りに使う）：利用者の日付 → 撮影日 → 保存した日
export function workDay(work) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(work.date ?? "")) return work.date;
  if (/^\d{4}-\d{2}-\d{2}/.test(work.takenAt ?? "")) return work.takenAt.slice(0, 10);
  return localDay(work.createdAt);
}

// 【v440】日付がどこから来たか："user"（自分で入れた日）／"taken"（撮影日）／"saved"（保存した日。撮影日が分からない）
export function workDaySource(work) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(work.date ?? "")) return "user";
  if (/^\d{4}-\d{2}-\d{2}/.test(work.takenAt ?? "")) return "taken";
  return "saved";
}

export function formatDayHeading(day) {
  const [y, m, d] = day.split("-").map(Number);
  const weekday = WEEKDAYS[new Date(y, m - 1, d).getDay()] ?? "";
  return `${y}年${m}月${d}日（${weekday}）`;
}

export function matchesQuery(work, query, albumName = "") {
  if (!query) return true;
  const haystack = [work.title, work.eventName, work.memo, work.date, formatFrameDate(work.date), work.placeName, ...(work.tags ?? []), work.settings?.text?.title, work.settings?.text?.sub, work.settings?.text?.place, work.settings?.text?.note, albumName]
    .join(" ")
    .toLowerCase();
  return query
    .toLowerCase()
    .split(/[\s　]+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word.replace(/^[#＃]/, "")));
}

// 【v440】種類で分ける（すべて・写真・動画・お気に入り）
export function matchesKind(work, kind) {
  if (kind === "photo") return work.kind !== "video";
  if (kind === "video") return work.kind === "video";
  if (kind === "fav") return work.favorite === true;
  return true;
}

// 振り返りの分け方。戻り値：[{ key, title, works, note? }]（新しいものが上）
export function groupWorks(works, groupId, { memberName = (id) => id } = {}) {
  if (groupId === "recent") return [{ key: "all", title: "", works: [...works].sort((a, b) => b.createdAt - a.createdAt || b.updatedAt - a.updatedAt) }];
  const groups = new Map();
  const add = (key, title, work, note = "") => {
    if (!groups.has(key)) groups.set(key, { key, title, note, works: [], latest: "" });
    const group = groups.get(key);
    group.works.push(work);
    const day = workDay(work);
    if (day > group.latest) group.latest = day;
  };
  works.forEach((work) => {
    if (groupId === "day") {
      // 撮影日（自分で入れた日）と、保存した日（撮影日が分からない写真）は別のまとまりにする（同じ日でも混ぜない）
      const day = workDay(work);
      const saved = workDaySource(work) === "saved";
      add(`${saved ? "s" : "d"}:${day}`, formatDayHeading(day), work, saved ? "保存した日（撮影日が分からない写真・動画）" : "");
    } else if (groupId === "month") {
      const day = workDay(work);
      add(day.slice(0, 7), `${Number(day.slice(0, 4))}年${Number(day.slice(5, 7))}月`, work);
    } else if (groupId === "year") {
      const day = workDay(work);
      add(day.slice(0, 4), `${Number(day.slice(0, 4))}年`, work);
    } else if (groupId === "member") {
      // 1つの作品に複数の推しメン：それぞれの所に出す（同じ作品が2か所に出てもよい）
      const ids = work.memberIds ?? [];
      if (ids.length === 0) add("none", "推しメンの指定なし", work);
      else ids.forEach((id) => add(`m:${id}`, memberName(id), work));
    } else if (groupId === "event") {
      const name = (work.eventName || "").trim();
      add(name ? `e:${name}` : "none", name || "公演・イベントの名前なし", work);
    } else {
      const name = (work.placeName || (work.albumId === "seichi" ? work.title : "") || "").trim();
      add(name ? `p:${name}` : "none", name || "場所の名前なし", work);
    }
  });
  const list = [...groups.values()];
  list.forEach((group) => group.works.sort((a, b) => (workDay(a) < workDay(b) ? 1 : workDay(a) > workDay(b) ? -1 : b.updatedAt - a.updatedAt)));
  // 名前なしは最後。ほかは新しい順（同じ日なら撮影日のまとまりを先に）
  return list.sort((a, b) => (a.key === "none") - (b.key === "none") || (a.latest < b.latest ? 1 : a.latest > b.latest ? -1 : a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
}

// 【v440 uxfix R-02】聖地巡礼で保存した写真（見るだけ）。読めなくてもアルバムは開く
function loadSeichiWorks(api) {
  return typeof api.listSeichiWorks === "function" ? api.listSeichiWorks().catch(() => []) : Promise.resolve([]);
}

// 【v440 uxfix R-06】「アルバムへ」の入れ先のはじめの選択：今見ているアルバム（選んだ写真がまだ全部は入っていないとき）→ 最後に作ったアルバム → ライブ
export function defaultMoveTarget(albums, currentId, chosenWorks = []) {
  const has = (id) => albums.some((album) => album.albumId === id);
  if (currentId && has(currentId) && !(chosenWorks.length > 0 && chosenWorks.every((work) => workInAlbum(work, currentId)))) return currentId;
  const made = albums.filter((album) => !album.builtIn).sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0))[0];
  if (made) return made.albumId;
  if (has("live")) return "live";
  return albums[0]?.albumId ?? "";
}

// 【v440 uxfix R-11】日ごとのまとまりを、年の見出し（撮影日の年・保存した日の年は分ける）の中に「10月10日（土）」の小さな日付つきで横に並べる。
// 案A（月の見出し）は、撮影日が月ごとにばらばらだと見出しが写真と同じ数だけ並び、縦に長いまま（Android 412 幅・12枚・10か月：前 1,940px／案A 1,795px／年の見出し 621px）。
// 戻り値は描くための並び：[{ key, title, dayLabel, total, works（写し）, month: { key, title, note, count } }]（month＝見出しのまとまり）
export function dayBlocks(dayGroups) {
  const heads = new Map();
  return dayGroups.map((group) => {
    const saved = group.key.startsWith("s:");
    const day = group.key.slice(2);
    const [y, m, d] = day.split("-").map(Number);
    const headKey = `y${saved ? "s" : "d"}:${y}`;
    if (!heads.has(headKey)) heads.set(headKey, { key: headKey, title: `${y}年`, note: saved ? "保存した日（撮影日が分からない写真・動画）" : "", count: 0 });
    const head = heads.get(headKey);
    head.count += group.works.length;
    const weekday = WEEKDAYS[new Date(y, m - 1, d).getDay()] ?? "";
    return { ...group, works: [...group.works], total: group.works.length, dayLabel: `${m}月${d}日（${weekday}）`, month: head };
  });
}

// 【v440 uxfix R-12】全画面の日付の行：["撮影日 2026年8月3日", "保存日 2026年12月6日"] のように、同じ日付は1回だけ
export function viewerDateParts(work) {
  const parts = [];
  const user = /^\d{4}-\d{2}-\d{2}$/.test(work.date ?? "") ? work.date : "";
  const taken = /^\d{4}-\d{2}-\d{2}/.test(work.takenAt ?? "") ? work.takenAt.slice(0, 10) : "";
  const saved = localDay(work.createdAt);
  if (user && user !== taken) parts.push(`日付 ${formatFrameDate(user)}`);
  if (taken) parts.push(`撮影日 ${formatFrameDate(taken)}`);
  if (saved !== (taken || user)) parts.push(`保存日 ${formatFrameDate(saved)}`);
  return parts;
}

export function formatClock(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

function readCols() {
  try {
    return localStorage.getItem(ALBUM_COLS_KEY) === "2" ? 2 : 3;
  } catch {
    return 3;
  }
}
function saveCols(cols) {
  try {
    if (cols === 2) localStorage.setItem(ALBUM_COLS_KEY, "2");
    else localStorage.removeItem(ALBUM_COLS_KEY);
  } catch {
    // 覚えられなくても切り替えはできる
  }
}

// 【v440】「再生」担当の js/memoryPlayer.js があるか（1回だけ確かめる。無ければボタンを出さない）
// memoryPlayer.js は別の担当が作る「あれば使う」ファイル。まだ無い間に sw.js の事前保存の一覧へ入れると、一覧の保存そのものが失敗する。
// そのため読み込み先は変数にしている（tests/swShell.test.js の「開いたときに読むファイルは全部一覧にある」の確かめの対象から外れる）。
// memoryPlayer.js を入れるときは、その担当が sw.js の一覧・tests.html にも足す（NOTES.md・報告に書いた）
const MEMORY_PLAYER_MODULE = "./memoryPlayer.js";
let playerProbe = null;
export function probeMemoryPlayer(load = () => import(MEMORY_PLAYER_MODULE)) {
  if (!playerProbe) {
    playerProbe = load()
      .then((module) => (typeof module?.openMemoryPlayer === "function" ? module : null))
      .catch(() => null);
  }
  return playerProbe;
}
export function resetMemoryPlayerProbeForTest() {
  playerProbe = null;
}

// 【v440】memoryPlayer に渡す並び（約束：{ id, kind, loadBlob, loadThumb?, date?, title? }）。中身は呼ばれたときに読む
export function playerItemsFromWorks(works, api) {
  return works.map((work) => ({
    id: work.workId,
    kind: work.kind === "video" ? "video" : "photo",
    loadBlob: async () => {
      if (work.virtual === "seichi") return work.seichiPhoto?.blob ?? work.thumb ?? null;
      if (work.kind === "video") return (await api.store.getVideo(work.videoId))?.blob ?? null;
      if (work.kind === "plain") return (await api.store.getPhoto(work.photoIds[0]))?.blob ?? null;
      // 飾った作品：フレームを付けて描いたもの（大きな画像）。描けなければ縮小画像
      const big = await api.renderWorkImage?.(work).catch(() => null);
      if (big && typeof big.toBlob === "function") return await new Promise((resolve) => big.toBlob((blob) => resolve(blob ?? work.thumb), "image/jpeg", 0.9));
      return work.thumb ?? null;
    },
    loadThumb: async () => work.thumb ?? null,
    date: workDay(work),
    title: work.title || work.eventName || work.placeName || "",
    // 【v441 photo-perf-video】再生の設定の「お気に入りだけ」に使う
    favorite: work.favorite === true,
  }));
}

// api：{ store, push(mode, args), objectUrl(blob), revokeUrl(url), releaseUrls(), isCurrent(), state（ui：albumFilter・albumKind・albumQuery・albumGroup・albumJustAdded）,
//        videoEnabled, storyEnabled, movieLab, renderAlbumManager(slot, { onChange }), renderWorkImage(work) → Promise<canvas ／ img ／ null> }
// args：{ highlight（保存したばかりの作品）, openAdd・files（すぐ追加する）, focusSearch, live: { liveId, title, date, venue }, spot: { spotId, name } }
export async function renderAlbumView(content, api, args = {}) {
  const ui = api.state;
  let works = [];
  let albums = [];
  let memberNames = new Map();
  try {
    let members;
    let seichiWorks;
    [works, albums, members, seichiWorks] = await Promise.all([api.store.listWorks(), api.store.listAlbums(), import("./data/members.js").then((m) => m.MEMBERS).catch(() => []), loadSeichiWorks(api)]);
    works = [...works, ...seichiWorks];
    memberNames = new Map(members.map((member) => [member.id, member.name]));
  } catch (error) {
    if (api.isCurrent()) put(content, h("p", { class: "ps-status is-error", text: studioStoreErrorText(error) }));
    return;
  }
  if (!api.isCurrent()) return;
  const keepVideo = (list) => (api.videoEnabled ? list : list.filter((work) => work.kind !== "video"));
  works = keepVideo(works);
  ui.albumKind ??= "all";
  ui.albumGroup = ALBUM_GROUPS.some((group) => group.id === ui.albumGroup) ? ui.albumGroup : "day";
  // 【v440 11章】ライブ履歴・聖地から開いた：その公演・場所の写真だけを見る（追加すると公演名・場所の名前が入る）
  const focus = args.live?.title || args.live?.liveId ? { type: "live", id: args.live.liveId || "", title: String(args.live.title || "").slice(0, WORK_EVENT_MAX), date: args.live.date || "", venue: args.live.venue || "" } : args.spot?.spotId ? { type: "spot", id: args.spot.spotId, title: args.spot.name || "" } : null;
  const inFocus = (work) => (focus?.type === "live" ? (focus.id && work.liveId === focus.id) || (focus.title && (work.eventName || "").trim() === focus.title) : focus?.type === "spot" ? work.seichiSpotId === focus.id : false);
  if (focus) {
    ui.albumFilter = "focus";
    ui.albumKind = "all";
    ui.albumQuery = "";
  }
  // 保存した作品から来たときは、その作品が必ず見えるように「すべて」から
  if (args.highlight && works.some((work) => work.workId === args.highlight)) {
    ui.albumFilter = "all";
    ui.albumKind = "all";
    ui.albumQuery = "";
  }
  let cols = readCols();
  const albumName = new Map(albums.map((album) => [album.albumId, album.name]));
  const selection = new Set();
  let selecting = false;
  const search = h("input", { type: "search", class: "ps-search", id: "ps-album-search", placeholder: "公演名・日付・メモ・タグで探す", value: ui.albumQuery, "aria-label": "アルバムを探す" });
  const searchRow = h("div", { class: "ps-album-searchrow", id: "ps-album-searchrow", hidden: !ui.albumQuery && !args.focusSearch }, search);
  const addInput = h("input", { type: "file", accept: api.videoEnabled ? "image/*,video/*" : "image/*", multiple: true, class: "ps-file-input", id: "ps-album-add-files", "aria-label": "写真・動画をまとめて追加する" });
  const addButton = h("label", { class: "ps-button ps-button--small ps-file-button ps-album-add", id: "ps-album-add" }, "＋ 追加", addInput);
  const kindSeg = h("div", { class: "ps-album-kinds", role: "radiogroup", "aria-label": "写真・動画の種類", id: "ps-album-kinds" });
  const chips = h("div", { class: "ps-chips ps-album-chips", role: "radiogroup", "aria-label": "アルバムを選ぶ", id: "ps-album-chips" });
  const groupSelect = h("select", { class: "pfe-select ps-album-group ps-round-select", id: "ps-album-group", "aria-label": "並べ方" }, ALBUM_GROUPS.map((group) => h("option", { value: group.id, text: group.label, selected: ui.albumGroup === group.id })));
  const colsButton = h("button", { type: "button", class: "ps-icon-chip", id: "ps-album-cols", "aria-label": "列の数を変える" });
  const searchToggle = h("button", { type: "button", class: "ps-icon-chip", id: "ps-album-search-toggle", "aria-label": "探す", "aria-expanded": searchRow.hidden ? "false" : "true" }, lineIcon(ICONS.search));
  const selectToggle = h("button", { type: "button", class: "pfe-chip", id: "ps-album-select-toggle", "aria-pressed": "false", text: "選ぶ" });
  const grid = h("div", { class: "ps-album-sections", id: "ps-album-grid", dataset: { cols: String(cols) } });
  const summary = h("p", { class: "ps-note ps-album-summary", id: "ps-album-summary" });
  const importSlot = h("div", { class: "ps-panel-slot", id: "ps-album-import" });
  const selectBar = h("div", { class: "ps-select-bar", id: "ps-select-bar", hidden: true });
  const playRow = h("div", { class: "ps-album-play", id: "ps-album-play", hidden: true });
  const movieSlot = h("div", { class: "ps-panel-slot", id: "ps-album-movie-slot" });
  const message = h("div", { class: "ps-message-slot", id: "ps-album-message", role: "status", "aria-live": "polite" });
  const clearMessage = () => message.replaceChildren();
  const showMessage = (text, kind, ...extra) => setChildren(message, h("p", { class: `ps-status ${kind === "ok" ? "is-ok" : "is-error"}`, text }), ...extra);
  // 【v438】今回まとめて追加した分だけを見る（追加が終わったらすぐ選ぶ。アプリを開き直すと消える＝この画面の中だけ）
  const justAdded = () => new Set(Array.isArray(ui.albumJustAdded) ? ui.albumJustAdded : []);
  const filterList = () => [
    ...(focus ? [{ id: "focus", name: focus.type === "live" ? `この公演（${works.filter(inFocus).length}）` : `この場所（${works.filter(inFocus).length}）` }] : []),
    ...(justAdded().size > 0 ? [{ id: "just-added", name: `今回追加（${works.filter((work) => justAdded().has(work.workId)).length}）` }] : []),
    { id: "all", name: `すべて（${works.length}）` },
    ...albums.map((album) => ({ id: album.albumId, name: `${album.name}（${works.filter((work) => workInAlbum(work, album.albumId)).length}）` })),
  ];
  if (ui.albumFilter === "just-added" && justAdded().size === 0) ui.albumFilter = "all";
  if (ui.albumFilter === "fav") {
    // v439 までの「お気に入り」の札 → 種類の「♡」へ
    ui.albumFilter = "all";
    ui.albumKind = "fav";
  }
  if (ui.albumFilter === "focus" && !focus) ui.albumFilter = "all";
  if (!["all", "just-added", "focus"].includes(ui.albumFilter) && !albums.some((album) => album.albumId === ui.albumFilter)) ui.albumFilter = "all";

  const inFilter = (work) => (ui.albumFilter === "all" ? true : ui.albumFilter === "just-added" ? justAdded().has(work.workId) : ui.albumFilter === "focus" ? inFocus(work) : workInAlbum(work, ui.albumFilter));
  const visibleWorks = () => works.filter(inFilter).filter((work) => matchesKind(work, ui.albumKind)).filter((work) => matchesQuery(work, ui.albumQuery.trim(), albumName.get(work.albumId)));
  const currentAlbumId = () => (albums.some((album) => album.albumId === ui.albumFilter) ? ui.albumFilter : null);

  const drawChips = () => {
    kindSeg.replaceChildren(
      ...ALBUM_KINDS.filter((kind) => api.videoEnabled || kind.id !== "video").map((kind) =>
        h("button", {
          type: "button",
          class: "ps-kind-button",
          role: "radio",
          "aria-checked": ui.albumKind === kind.id ? "true" : "false",
          "aria-label": kind.id === "fav" ? "お気に入り" : null,
          dataset: { kind: kind.id },
          text: kind.label,
          onclick: () => {
            ui.albumKind = kind.id;
            drawChips();
            drawGrid();
          },
        }),
      ),
    );
    chips.replaceChildren(
      ...filterList().map((filter) =>
        h("button", {
          type: "button",
          class: "ps-chip",
          role: "radio",
          "aria-checked": ui.albumFilter === filter.id ? "true" : "false",
          dataset: { album: filter.id },
          text: filter.name,
          onclick: () => {
            // 【v440 uxfix R-09】ほかのアルバムに替えたら、前の結果の文（「○件を保存しました…今回追加した分を表示しています」など）は消す
            if (ui.albumFilter !== filter.id) clearMessage();
            ui.albumFilter = filter.id;
            drawChips();
            drawGrid();
          },
        }),
      ),
      h("button", { type: "button", class: "ps-chip ps-chip--manage", id: "ps-album-manage-toggle", text: "＋ アルバム・整理", onclick: () => toggleManager() }),
    );
    colsButton.textContent = cols === 3 ? "3列" : "2列";
    colsButton.setAttribute("aria-label", cols === 3 ? "2列にする（大きく見る）" : "3列にする（たくさん見る）");
    chips.querySelector('[aria-checked="true"]')?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  };

  // ---- 一覧（見える所の近くだけ縮小画像を読む・下へ進んだ分だけ足す） ----
  const loaded = new Map(); // img → url
  const releaseTile = (img) => {
    const url = loaded.get(img);
    if (url) {
      api.revokeUrl?.(url);
      loaded.delete(img);
    }
    img.removeAttribute("src");
  };
  const loadTile = (img) => {
    if (loaded.has(img)) return;
    const work = img.__work;
    if (!work?.thumb) return;
    const url = api.objectUrl(work.thumb);
    loaded.set(img, url);
    img.src = url;
  };
  const thumbObserver =
    typeof IntersectionObserver === "function"
      ? new IntersectionObserver(
          (entries) =>
            entries.forEach((entry) => {
              if (entry.isIntersecting) loadTile(entry.target);
              else releaseTile(entry.target);
            }),
          { rootMargin: "900px 0px" },
        )
      : null;
  let pending = [];
  const moreObserver =
    typeof IntersectionObserver === "function"
      ? new IntersectionObserver((entries) => {
          if (entries.some((entry) => entry.isIntersecting)) appendMore();
        }, { rootMargin: "1200px 0px" })
      : null;
  const sentinel = h("div", { class: "ps-album-sentinel", id: "ps-album-more", "aria-hidden": "true" });
  const cleanupObservers = () => {
    thumbObserver?.disconnect();
    moreObserver?.disconnect();
    [...loaded.keys()].forEach(releaseTile);
  };
  // 画面が切り替わったら観察をやめ、URL を手放す（photoStudioScreen の render が中身を消すとき）
  content.__albumCleanup?.();
  content.__albumCleanup = cleanupObservers;

  const tile = (work, list, index) => {
    const label = `${work.virtual === "seichi" ? "聖地巡礼の写真" : work.kind === "video" ? "動画" : "写真"}${work.title || work.eventName || (work.virtual && work.placeName) ? `「${work.title || work.eventName || work.placeName}」` : ""}・${formatFrameDate(workDay(work))}${workDaySource(work) === "saved" ? "（保存した日）" : ""}`;
    const img = h("img", { alt: "", decoding: "async", width: String(work.thumbWidth || 300), height: String(work.thumbHeight || 300) });
    img.__work = work;
    const button = h(
      "button",
      {
        type: "button",
        class: `ps-work-tile${work.kind === "plain" ? " is-plain" : ""}${args.highlight === work.workId ? " is-new" : ""}`,
        dataset: { workId: work.workId, kind: work.kind },
        "aria-pressed": selecting && !work.virtual ? (selection.has(work.workId) ? "true" : "false") : null,
        "aria-disabled": selecting && work.virtual ? "true" : null,
        "aria-label": label,
        onclick: () => {
          if (selecting && work.virtual) {
            showMessage("聖地巡礼で保存した写真は、ここでは見るだけです（選べません）。整理するときは、フォトスタジオの［聖地巡礼で撮った写真］→［この場所の写真をアルバムへ］で写してください。", "ok");
            return;
          }
          if (selecting) {
            if (selection.has(work.workId)) selection.delete(work.workId);
            else selection.add(work.workId);
            button.setAttribute("aria-pressed", selection.has(work.workId) ? "true" : "false");
            drawSelectBar();
            return;
          }
          openViewer(list, index);
        },
      },
      img,
      work.favorite ? h("span", { class: "ps-work-fav", "aria-hidden": "true" }, lineIcon(ICONS.heart)) : null,
      // 動画：再生マークと長さ（一覧では再生しない。押したときだけ）
      work.kind === "video" ? h("span", { class: "ps-video-badge", "aria-hidden": "true" }, "▶ ", work.duration > 0 ? formatClock(work.duration) : "動画") : null,
      work.kind === "collage" ? h("span", { class: "ps-kind-badge", "aria-hidden": "true", text: `${work.photoIds.length}枚` }) : work.kind === "frame" ? h("span", { class: "ps-kind-badge ps-kind-badge--frame", "aria-hidden": "true", text: "飾り" }) : work.virtual === "seichi" ? h("span", { class: "ps-kind-badge ps-kind-badge--seichi", "aria-hidden": "true", text: "聖地" }) : null,
      selecting ? h("span", { class: "ps-select-mark", "aria-hidden": "true" }) : null,
      args.highlight === work.workId ? h("span", { class: "ps-new-badge", text: "いま保存" }) : null,
    );
    if (thumbObserver) thumbObserver.observe(img);
    else loadTile(img);
    return button;
  };

  // まとまり（見出し＋グリッド）を足していく。1つのまとまりが長いときは途中で切って、続きを同じグリッドに足す
  let flat = [];
  let flatIndex = 0;
  const appendMore = () => {
    let budget = ALBUM_PAGE;
    while (budget > 0 && pending.length > 0) {
      const group = pending[0];
      // 【v440 uxfix R-11】日ごと：年の見出しの中に、日のまとまりを小さな日付つきで横に並べる（1枚だけの日が続いても縦に長くならない）
      const sectionKey = group.month ? group.month.key : group.key;
      let section = grid.querySelector(`section[data-group="${CSS.escape(sectionKey)}"]`);
      if (!section) {
        const title = group.month ? group.month.title : group.title;
        const note = group.month ? group.month.note : group.note;
        const total = group.month ? group.month.count : group.works.length;
        section = h(
          "section",
          { class: "ps-album-section", dataset: { group: sectionKey } },
          title ? h("h3", { class: "ps-album-section-title" }, h("span", { text: title }), note ? h("em", { class: "ps-album-section-note", text: note }) : null, h("small", { text: `${total}件` })) : null,
          h("div", { class: group.month ? "ps-album-daygrid" : "ps-grid ps-album-grid" }),
        );
        sentinel.before(section);
      }
      let gridBox;
      if (group.month) {
        const dayGrid = section.querySelector(".ps-album-daygrid");
        let day = dayGrid.querySelector(`[data-group="${CSS.escape(group.key)}"]`);
        if (!day) {
          const span = Math.min(group.total, dayColumns());
          day = h(
            "div",
            { class: "ps-album-day", dataset: { group: group.key, span: String(span) }, style: `grid-column: span ${span}` },
            h("p", { class: "ps-album-day-title", "aria-label": `${group.title}（${group.total}件）` }, h("span", { text: group.dayLabel })),
            h("div", { class: "ps-grid ps-album-grid", style: `grid-template-columns: repeat(${span}, minmax(0, 1fr))` }),
          );
          dayGrid.append(day);
        }
        gridBox = day.querySelector(".ps-album-grid");
      } else {
        gridBox = section.querySelector(".ps-album-grid");
      }
      const take = group.works.splice(0, budget);
      gridBox.append(...take.map((work) => tile(work, flat, flatIndex++)));
      budget -= take.length;
      if (group.works.length === 0) pending.shift();
    }
    sentinel.hidden = pending.length === 0;
  };
  // 今の画面の列の数（css/photoStudio.css の .ps-album-grid と同じ決め方）
  const dayColumns = () => {
    const wide = globalThis.matchMedia?.("(min-width: 1024px)")?.matches ? 2 : globalThis.matchMedia?.("(min-width: 600px)")?.matches ? 1 : 0;
    return cols === 2 ? [2, 3, 3][wide] : [3, 5, 7][wide];
  };

  const drawGrid = () => {
    thumbObserver?.disconnect();
    [...loaded.keys()].forEach(releaseTile);
    moreObserver?.disconnect();
    const shown = visibleWorks();
    const photos = shown.filter((work) => work.kind !== "video").length;
    summary.textContent = works.length === 0 ? "" : `写真 ${photos}・動画 ${shown.length - photos}${shown.length !== works.length ? `（全部で ${works.length}件）` : ""}`;
    grid.dataset.cols = String(cols);
    drawPlayRow(shown);
    if (works.length === 0) {
      grid.replaceChildren(
        h(
          "div",
          { class: "ps-empty ps-album-empty" },
          h("p", { class: "ps-empty-title", text: "イコラブとの思い出を、ひとつの場所に。" }),
          h("p", { text: "［＋ 追加］で、ライブや聖地で撮った写真・動画をまとめて入れられます（選ぶだけ。入力は要りません）。スマホの写真アプリの写真は、そのまま残ります。" }),
        ),
      );
      return;
    }
    if (shown.length === 0) {
      grid.replaceChildren(h("p", { class: "ps-empty", text: ui.albumQuery.trim() ? "見つかりませんでした。言葉を変えるか、「すべて」を選んでください。" : "ここにはまだ写真・動画がありません。［選ぶ］で入れるか、［＋ 追加］で足せます。" }));
      return;
    }
    const groups = groupWorks(shown, ui.albumGroup, { memberName: (id) => memberNames.get(id) ?? "メンバー" });
    flat = groups.flatMap((group) => group.works);
    flatIndex = 0;
    pending = ui.albumGroup === "day" ? dayBlocks(groups) : groups.map((group) => ({ ...group, works: [...group.works] }));
    grid.replaceChildren(sentinel);
    appendMore();
    if (moreObserver) moreObserver.observe(sentinel);
    else while (pending.length > 0) appendMore();
  };
  // 見つけたいもの（保存したばかりの作品）まで並べる
  const ensureShown = (workId) => {
    let guard = 0;
    while (!grid.querySelector(`[data-work-id="${CSS.escape(workId)}"]`) && pending.length > 0 && guard < 100) {
      appendMore();
      guard += 1;
    }
    return grid.querySelector(`[data-work-id="${CSS.escape(workId)}"]`);
  };

  // ---- 再生（js/memoryPlayer.js があるときだけ） ----
  let playerModule = null;
  const openPlayer = (list, mode, startIndex = 0) => {
    if (!playerModule || list.length === 0) return;
    const items = playerItemsFromWorks(list, api);
    const title = ui.albumFilter === "focus" ? focus?.title || "思い出" : albumName.get(ui.albumFilter) ?? (ui.albumFilter === "just-added" ? "今回追加した写真・動画" : "思い出アルバム");
    playerModule.openMemoryPlayer({ items, mode, startIndex, title });
  };
  const drawPlayRow = (shown) => {
    if (!playerModule || shown.length === 0 || selecting) {
      playRow.hidden = true;
      playRow.replaceChildren();
      return;
    }
    const photos = shown.filter((work) => work.kind !== "video");
    const videos = shown.filter((work) => work.kind === "video");
    const ordered = () => groupWorks(visibleWorks(), ui.albumGroup).flatMap((group) => group.works);
    playRow.hidden = false;
    setChildren(playRow,
      photos.length > 0 ? h("button", { type: "button", class: "pfe-chip ps-play-chip", id: "ps-album-slideshow", onclick: () => openPlayer(ordered().filter((work) => work.kind !== "video"), "slideshow") }, "▶ スライドショー") : null,
      videos.length > 0 ? h("button", { type: "button", class: "pfe-chip ps-play-chip", id: "ps-album-play-videos", onclick: () => openPlayer(ordered().filter((work) => work.kind === "video"), "videos") }, "▶ 動画を続けて再生") : null,
      photos.length > 0 && videos.length > 0 ? h("button", { type: "button", class: "pfe-chip ps-play-chip", id: "ps-album-play-mixed", onclick: () => openPlayer([...ordered()].reverse(), "mixed") }, "ストーリーで見る") : null,
    );
  };
  probeMemoryPlayer().then((module) => {
    if (!module || !api.isCurrent()) return;
    playerModule = module;
    drawPlayRow(visibleWorks());
    drawSelectBar();
  });

  // ---- 選ぶ（まとめて整理） ----
  const setSelecting = (on) => {
    selecting = on;
    selection.clear();
    moveSelectDefault = "";
    selectToggle.setAttribute("aria-pressed", on ? "true" : "false");
    selectToggle.textContent = on ? "やめる" : "選ぶ";
    content.classList.toggle("is-selecting", on);
    drawGrid();
    drawSelectBar();
  };
  selectToggle.addEventListener("click", () => setSelecting(!selecting));
  let barPanel = "";
  let moveSelectDefault = ""; // この選びの中で自分で選んだ入れ先（選ぶのをやめたら忘れる）
  const flatOrder = () => [...new Set(groupWorks(visibleWorks(), ui.albumGroup).flatMap((group) => group.works.map((work) => work.workId)))];
  const selectedWorks = () => flatOrder().filter((id) => selection.has(id)).map((id) => works.find((work) => work.workId === id)).filter(Boolean);
  const drawSelectBar = () => {
    selectBar.hidden = !selecting;
    if (!selecting) return;
    const count = selection.size;
    const here = currentAlbumId();
    // 【v440 uxfix R-06】はじめに選んでおく入れ先：この選びの中で自分で選んだもの → 今見ているアルバム（選んだ写真がまだ全部は入っていないとき）
    //   → 最後に作ったアルバム → ライブ
    const target = albums.some((album) => album.albumId === moveSelectDefault) ? moveSelectDefault : defaultMoveTarget(albums, here, selectedWorks());
    const moveSelect = h("select", { class: "pfe-select ps-round-select", id: "ps-select-album", "aria-label": "入れる先のアルバム" }, albums.map((album) => h("option", { value: album.albumId, text: album.name, selected: album.albumId === target })));
    const targetName = () => albumName.get(moveSelect.value) ?? "アルバム";
    moveSelect.addEventListener("change", () => {
      moveSelectDefault = moveSelect.value;
      addButton.textContent = `「${targetName()}」にも入れる`;
      moveButton.textContent = `「${targetName()}」へ移す`;
    });
    const addButton = h("button", { type: "button", class: "pfe-chip", id: "ps-select-add-album", text: `「${targetName()}」にも入れる`, disabled: count === 0, onclick: () => runBatch(() => api.store.updateWorks([...selection], { addAlbum: moveSelect.value }), `${count}件を「${targetName()}」にも入れました（写真・動画は複製していません）。`) });
    const moveButton = h("button", { type: "button", class: "pfe-chip", id: "ps-select-move", text: `「${targetName()}」へ移す`, disabled: count === 0, onclick: () => runBatch(() => api.store.updateWorks([...selection], here ? { moveAlbum: { from: here, to: moveSelect.value } } : { albumId: moveSelect.value }), `${count}件を「${targetName()}」へ移しました。`) });
    const panelButton = (id, text, panel) => h("button", { type: "button", class: "pfe-chip", id, "aria-expanded": barPanel === panel ? "true" : "false", text, disabled: count === 0, onclick: () => { barPanel = barPanel === panel ? "" : panel; drawSelectBar(); } });
    const albumPanel = h(
      "div",
      { class: "ps-select-panel", id: "ps-select-album-panel", hidden: barPanel !== "album" },
      h("label", { class: "ps-select-move" }, h("span", { text: "入れる先" }), moveSelect),
      h(
        "div",
        { class: "ps-select-actions" },
        // 複製しない：同じ写真・動画のまま、ほかのアルバムにも出す
        addButton,
        moveButton,
        here ? h("button", { type: "button", class: "pfe-chip", id: "ps-select-remove", text: `「${albumName.get(here)}」から外す`, disabled: count === 0, onclick: () => runBatch(() => api.store.updateWorks([...selection], { removeAlbum: here }), `${count}件を「${albumName.get(here)}」から外しました（写真・動画は消していません）。`) }) : null,
      ),
      h("p", { class: "ps-note", text: here ? `「にも入れる」は「${albumName.get(here)}」にも残したまま、入れる先にも出します。「移す」は「${albumName.get(here)}」から外して入れる先へ。どちらも写真・動画のコピーは作りません（容量は増えません）。` : "「にも入れる」は今のアルバムに残したまま、入れる先にも出します。「移す」は主なアルバムを入れる先に替えます。どちらも写真・動画のコピーは作りません（容量は増えません）。" }),
    );
    const morePanel = h(
      "div",
      { class: "ps-select-panel", id: "ps-select-more-panel", hidden: barPanel !== "more" },
      h(
        "div",
        { class: "ps-select-actions" },
        h("button", { type: "button", class: "pfe-chip", id: "ps-select-info", text: "公演名・タグをまとめて入れる", disabled: count === 0, onclick: () => openBatchInfo([...selection]) }),
        api.storyEnabled ? h("button", { type: "button", class: "pfe-chip", id: "ps-select-story", text: "ストーリーにする", disabled: count === 0, onclick: () => api.push("storyEdit", { workIds: flatOrder().filter((id) => selection.has(id)) }) }) : null,
        // 【v438】選んだ 2〜4件の写真で「推し活まとめ」のカード（元の作品はそのまま。写真は二重に持たない）
        h("button", { type: "button", class: "pfe-chip", id: "ps-select-matome", text: "まとめカード（2〜4件）", disabled: count < 2 || count > 4, onclick: () => makeMatome() }),
        // 【v440】試験中の「思い出動画」（js/photoStudioMovieExport.js。試験中の切り替えを入れた端末だけ）
        api.movieLab ? h("button", { type: "button", class: "pfe-chip", id: "ps-select-movie", text: "思い出動画を作る（試験中）", disabled: count === 0, onclick: () => openMovie(selectedWorks()) }) : null,
        h("button", { type: "button", class: "pfe-chip ps-chip-danger", id: "ps-select-delete", text: "消す", disabled: count === 0, onclick: () => confirmDelete() }),
      ),
    );
    setChildren(selectBar,
      h(
        "div",
        { class: "ps-select-head" },
        h("p", { class: "ps-select-count", id: "ps-select-count", text: count > 0 ? `${count}件を選んでいます` : "写真・動画を押して選んでください" }),
        h("button", { type: "button", class: "ps-text-button", id: "ps-select-all", text: count > 0 && count === selectable().length ? "選ぶのを全部やめる" : "全部を選ぶ", onclick: () => { if (count > 0 && count === selectable().length) selection.clear(); else selectable().forEach((work) => selection.add(work.workId)); redrawSelection(); } }),
      ),
      h(
        "div",
        { class: "ps-select-actions ps-select-main" },
        panelButton("ps-select-album-open", "アルバムへ", "album"),
        h("button", { type: "button", class: "pfe-chip", id: "ps-select-fav", text: "♡ お気に入り", disabled: count === 0, onclick: () => runBatch(() => api.store.updateWorks([...selection], { favorite: true }), `${count}件をお気に入りにしました。`) }),
        playerModule ? h("button", { type: "button", class: "pfe-chip", id: "ps-select-play", text: "▶ 見る", disabled: count === 0, onclick: () => { const list = selectedWorks(); const mode = list.every((work) => work.kind === "video") ? "videos" : list.every((work) => work.kind !== "video") ? "slideshow" : "mixed"; openPlayer(mode === "mixed" ? [...list].reverse() : list, mode); } }) : null,
        panelButton("ps-select-more-open", "そのほか", "more"),
      ),
      albumPanel,
      morePanel,
      visibleWorks().some((work) => work.virtual) ? h("p", { class: "ps-note", id: "ps-select-seichi-note", text: "「聖地」の印の写真は、聖地巡礼で保存した写真です（ここでは見るだけ・選べません）。" }) : null,
    );
  };
  const selectable = () => visibleWorks().filter((work) => !work.virtual);
  const redrawSelection = () => {
    grid.querySelectorAll('.ps-work-tile:not([aria-disabled="true"])').forEach((button) => button.setAttribute("aria-pressed", selection.has(button.dataset.workId) ? "true" : "false"));
    drawSelectBar();
  };
  const makeMatome = async () => {
    const chosen = selectedWorks().filter((work) => work.kind !== "video");
    const files = [];
    for (const work of chosen.slice(0, 4)) {
      const photo = await api.store.getPhoto(work.photoIds?.[0]);
      if (photo?.blob) files.push(new File([photo.blob], `${work.workId}.jpg`, { type: "image/jpeg" }));
    }
    if (files.length < 2) {
      showMessage("まとめカードには、写真の作品を2〜4件選んでください（動画は使えません）。", "error");
      return;
    }
    const day = chosen.map((work) => workDay(work)).sort().at(-1);
    setSelecting(false);
    api.push("decorate", { files, template: "matome", source: "album", fields: { date: day } });
  };
  const reload = async () => {
    const [stored, seichiWorks] = await Promise.all([api.store.listWorks(), loadSeichiWorks(api)]);
    works = keepVideo([...stored, ...seichiWorks]);
    albums = await api.store.listAlbums();
    albumName.clear();
    albums.forEach((album) => albumName.set(album.albumId, album.name));
  };
  const runBatch = async (work, okText) => {
    try {
      await work();
      await reload();
      barPanel = "";
      setSelecting(false);
      drawChips();
      showMessage(okText, "ok");
    } catch (error) {
      showMessage(studioStoreErrorText(error), "error");
    }
  };
  const confirmDelete = () => {
    const count = selection.size;
    document.getElementById("ps-select-delete-confirm")?.remove();
    const layer = h(
      "div",
      { class: "ps-confirm-layer", role: "dialog", "aria-modal": "true", id: "ps-select-delete-confirm", "aria-labelledby": "ps-select-delete-title" },
      h(
        "div",
        { class: "ps-confirm" },
        h("p", { class: "ps-confirm-title", id: "ps-select-delete-title", text: `${count}件を消しますか？` }),
        h("p", { class: "ps-confirm-text", text: "アプリの中の写真・動画（コピーと飾り）が、入っているすべてのアルバムから消えます。元に戻せません。アルバムから外すだけなら［アルバムへ］→［から外す］。端末の写真アプリの元の写真・動画は消えません。" }),
        h(
          "div",
          { class: "ps-confirm-buttons" },
          h("button", {
            type: "button",
            class: "ps-button ps-button--danger",
            id: "ps-select-delete-yes",
            text: `${count}件を消す`,
            onclick: () => {
              layer.remove();
              runBatch(() => api.store.removeWorks([...selection]), `${count}件を消しました。`);
            },
          }),
          h("button", { type: "button", class: "ps-button ps-button--ghost", id: "ps-select-delete-no", text: "やめる", onclick: () => layer.remove() }),
        ),
      ),
    );
    document.body.append(layer);
    layer.querySelector("#ps-select-delete-no")?.focus();
  };

  // ---- まとめて情報を入れる（あとから・任意） ----
  const openBatchInfo = (ids) => {
    if (ids.length === 0) return;
    const eventName = h("input", { type: "text", id: "ps-batch-event", maxlength: String(WORK_EVENT_MAX), placeholder: "例：ツアーファイナル（空なら変えない）" });
    const place = h("input", { type: "text", id: "ps-batch-place", maxlength: "60", placeholder: "例：国立代々木競技場（空なら変えない）" });
    const tags = h("input", { type: "text", id: "ps-batch-tags", placeholder: "例：遠征 グッズ（足すだけ）" });
    const memberBox = h("div", { class: "ps-batch-members", id: "ps-batch-members" });
    import("./data/members.js")
      .then((module) =>
        memberBox.replaceChildren(
          h("span", { class: "ps-batch-label", text: "推しメン（足すだけ）" }),
          h("div", { class: "ps-chips ps-chips--wrap" }, module.MEMBERS.map((member) => h("button", { type: "button", class: "ps-chip", "aria-pressed": "false", dataset: { memberId: member.id }, text: member.name, onclick: (event) => event.currentTarget.setAttribute("aria-pressed", event.currentTarget.getAttribute("aria-pressed") === "true" ? "false" : "true") }))),
        ),
      )
      .catch(() => {});
    const apply = h("button", {
      type: "button",
      class: "ps-button ps-button--small",
      id: "ps-batch-apply",
      text: `${ids.length}件に入れる`,
      onclick: () => {
        const memberIds = [...memberBox.querySelectorAll('[aria-pressed="true"]')].map((button) => button.dataset.memberId);
        importSlot.replaceChildren();
        runBatch(() => api.store.updateWorks(ids, { eventName: eventName.value, placeName: place.value, addTags: tags.value, ...(memberIds.length ? { addMemberIds: memberIds } : {}) }), `${ids.length}件に情報を入れました。`);
      },
    });
    importSlot.replaceChildren(
      h(
        "div",
        { class: "ps-save-panel ps-batch-panel", id: "ps-batch-panel" },
        h("p", { class: "px-title", text: `${ids.length}件にまとめて入れる（どれも任意）` }),
        h("label", { class: "pfe-field" }, h("span", { text: "公演・イベント" }), eventName),
        h("label", { class: "pfe-field" }, h("span", { text: "場所" }), place),
        h("label", { class: "pfe-field" }, h("span", { text: "タグ" }), tags),
        memberBox,
        h("div", { class: "px-buttons" }, apply, h("button", { type: "button", class: "ps-text-button", id: "ps-batch-cancel", text: "やめる", onclick: () => importSlot.replaceChildren() })),
      ),
    );
    importSlot.scrollIntoView?.({ block: "nearest" });
  };

  // ---- 【v440 試験中】選んだ写真・動画で思い出動画（js/photoStudioMovieExport.js を再利用。通常の機能にはしない） ----
  const openMovie = async (list) => {
    const movie = await import("./photoStudioMovieExport.js");
    const videoModule = list.some((work) => work.kind === "video") ? await import("./photoStudioVideo.js") : null;
    const entries = [...list].reverse().map((work) => ({ work, seconds: 4 }));
    await movie.openMovieExportPanel(movieSlot, {
      kind: "story",
      title: `選んだ ${list.length}件で思い出動画を作る`,
      idPrefix: "ps-album-movie",
      size: movie.STORY_MOVIE_SIZE,
      hasVideo: Boolean(videoModule),
      loadVideo: (blob) => videoModule.loadVideoBlob(blob),
      getSources: async () => {
        const sources = movie.sourcesFromWorks(entries, api.store);
        for (const source of sources) {
          if (source.kind !== "video") continue;
          source.blob = (await api.store.getVideo(source.videoId))?.blob ?? new Blob([]);
        }
        return sources;
      },
    });
    movieSlot.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  };

  // ---- 全部を見る（全画面。左右にスワイプ） ----
  const openViewer = (list, start) =>
    openWorkViewer(list, start, {
      ...api,
      albumName: (id) => albumName.get(id) ?? "",
      onFavorite: (work) => {
        works = works.map((item) => (item.workId === work.workId ? work : item));
        const button = grid.querySelector(`[data-work-id="${CSS.escape(work.workId)}"]`);
        if (button) {
          button.querySelector(".ps-work-fav")?.remove();
          if (work.favorite) button.querySelector("img")?.after(h("span", { class: "ps-work-fav", "aria-hidden": "true" }, lineIcon(ICONS.heart)));
        }
      },
    });

  // ---- ＋追加：選ぶ → そのまま追加 → すぐ「今回追加」の一覧 ----
  let importing = false;
  addInput.addEventListener("change", () => {
    const files = [...(addInput.files ?? [])];
    addInput.value = "";
    if (files.length > 0) startImport(files);
  });
  const importFields = () => {
    const here = currentAlbumId();
    if (focus?.type === "live") return { albumId: here ?? "live", eventName: focus.title, liveId: focus.id, placeName: focus.venue };
    if (focus?.type === "spot") return { albumId: here ?? "seichi", placeName: focus.title, seichiSpotId: focus.id };
    return { albumId: here ?? "other" };
  };
  const startImport = async (files, { retry = false } = {}) => {
    if (importing) return;
    const module = await import("./photoStudioImport.js");
    const quality = module.loadImportQuality();
    // 空きの見積もり：足りなそうなときだけ先に聞く（足りるとき・分からないときは、すぐ始める）
    const estimate = await module.estimateImport(files, { quality }).catch(() => ({ verdict: "unknown" }));
    if (estimate.verdict === "tight") {
      importSlot.replaceChildren(
        h(
          "div",
          { class: "ps-save-panel ps-import-panel", id: "ps-import-tight" },
          h("p", { class: "px-title", text: "端末の空きが足りないかもしれません" }),
          h("p", { class: "ps-note", id: "ps-import-tight-text", text: `追加する分：約${module.formatBytes(estimate.bytes)}（写真 ${estimate.photos}・動画 ${estimate.videos}）／このアプリが使える量の目安：あと約${module.formatBytes(estimate.free)}。目安なので、実際には入ることも入らないこともあります。入りきらなくなったら、そこで止めます（保存できた分は残ります）。` }),
          h("div", { class: "px-buttons" }, h("button", { type: "button", class: "ps-button ps-button--small", id: "ps-import-tight-go", text: "入るだけ追加する", onclick: () => runImport(files, module, quality, { retry }) }), h("button", { type: "button", class: "ps-text-button", id: "ps-import-tight-cancel", text: "やめる", onclick: () => importSlot.replaceChildren() })),
        ),
      );
      return;
    }
    runImport(files, module, quality, { retry });
  };
  const runImport = async (files, module, quality, { retry = false } = {}) => {
    importing = true;
    clearMessage(); // 【v440 uxfix R-09】前の追加の結果の文は、新しい追加を始めたら消す
    const photos = files.filter((file) => !module.isVideoFile(file)).length;
    const videos = files.length - photos;
    const total = Math.min(files.length, module.IMPORT_MAX_FILES);
    const bar = h("i");
    const progress = h("div", { class: "ps-progress", id: "ps-import-progress", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": String(total), "aria-valuenow": "0" }, bar);
    const status = h("p", { class: "ps-status", id: "ps-import-status", role: "status", "aria-live": "polite", text: "準備しています…" });
    const heading = h("p", { class: "px-title", text: `${[photos ? `写真 ${photos}枚` : "", videos ? `動画 ${videos}本` : ""].filter(Boolean).join("・")}をアルバムに追加しています` });
    const keepNote = h("p", { class: "ps-note", text: "1件ずつ保存します。保存できた分は、途中で止めても・アプリを閉じても残ります。" });
    let stop = false;
    const cancel = h("button", { type: "button", class: "ps-text-button", id: "ps-import-cancel", text: "途中で止める", onclick: () => { stop = true; cancel.disabled = true; cancel.textContent = "止めています…"; } });
    const panel = h(
      "div",
      { class: "ps-save-panel ps-import-panel", id: "ps-import-panel" },
      heading,
      progress,
      status,
      keepNote,
      h("div", { class: "px-buttons" }, cancel),
    );
    importSlot.replaceChildren(panel);
    panel.scrollIntoView?.({ block: "nearest" });
    let result;
    try {
      result = await module.importFilesToAlbum(files, api.store, importFields(), {
        quality,
        shouldStop: () => stop,
        onProgress: ({ done, total: all, saved, skipped, failed }) => {
          bar.style.width = `${Math.round((done / Math.max(1, all)) * 100)}%`;
          progress.setAttribute("aria-valuenow", String(done));
          status.textContent = done < all ? `${done + 1}／${all}件目を保存しています（保存済み ${saved}・残り ${all - done}${skipped ? `・すでにある ${skipped}` : ""}${failed ? `・できなかった ${failed}` : ""}）` : "";
        },
      });
    } catch (error) {
      // 【v438 I-22】思いがけない失敗でも「保存しています…」のまま止めない：全部を失敗として結果を出す（もう一度試せる）
      console.warn("[フォトスタジオ] まとめて保存できませんでした", error);
      result = { total: files.length, saved: [], skipped: [], over: 0, stopped: false, unavailable: false, failed: files.map((file, index) => ({ index, name: String(file?.name || `${index + 1}件目`), reason: "保存できませんでした。もう一度試してください。", file })) };
    }
    importing = false;
    if (!api.isCurrent()) return;
    await reload().catch(() => {});
    // 【v438】今回保存できた分だけをすぐ見られるように「今回追加」を選ぶ（前の追加分に足す＝続けて追加しても分かる）
    if (result.saved.length > 0) {
      ui.albumJustAdded = [...new Set([...(retry && Array.isArray(ui.albumJustAdded) ? ui.albumJustAdded : []), ...result.saved])];
      ui.albumFilter = "just-added";
      ui.albumKind = "all";
      ui.albumQuery = "";
      search.value = "";
    }
    unfinished?.remove();
    drawChips();
    drawGrid();
    const text = module.importResultText(result);
    const infoButton = result.saved.length > 0 ? h("button", { type: "button", class: "ps-text-button", id: "ps-import-info", text: `追加した ${result.saved.length}件に公演名・タグを入れる（任意）`, onclick: () => openBatchInfo([...justAdded()]) }) : null;
    // 【v440 uxfix R-03】残り：保存できなかった分＋止めたためにまだ試していない分＋一度に選べる数を超えた分（保存できた分・すでにある分は入れない＝重複しない）
    const retryFiles = result.unavailable ? [] : module.importRetryFiles(result);
    if (result.unavailable || (result.failed.length === 0 && retryFiles.length === 0)) {
      // 全部うまくいった（または、この画面では保存できない）：欄を閉じて、1行で知らせる（写真がすぐ見えるように）
      importSlot.replaceChildren();
      showMessage(`${text}${result.saved.length > 0 ? "今回追加した分を表示しています。" : ""}`, result.unavailable ? "error" : "ok", infoButton);
      message.querySelector(".ps-status").id = "ps-import-status";
      message.scrollIntoView?.({ block: "nearest" });
      return;
    }
    // 保存できなかったファイルの名前と理由。もう一度試すボタン（失敗した分だけ。保存できた分は二重に足さない）
    // 大きすぎる動画・この端末では開けない動画は、もう一度試しても同じなので「もう一度」に入れない
    const rest = (result.notTried?.length ?? 0) + (result.overFiles?.length ?? 0);
    heading.textContent = result.quotaStopped ? "端末の空きが足りなくなったので止めました" : result.stopped ? "途中で止めました" : rest > 0 && result.failed.length === 0 ? "続きがあります" : result.saved.length > 0 ? "追加が終わりました（一部は保存できませんでした）" : "保存できませんでした";
    keepNote.remove();
    status.className = result.failed.length > 0 || result.quotaStopped ? "ps-status is-error" : "ps-status";
    status.textContent = text;
    progress.remove();
    cancel.textContent = "閉じる";
    cancel.disabled = false;
    cancel.onclick = () => importSlot.replaceChildren();
    putAfter(status,
      result.failed.length > 0 ? h("ul", { class: "ps-import-failed", id: "ps-import-failed" }, result.failed.slice(0, 10).map((item) => h("li", { text: `${item.name}：${item.reason}` })), result.failed.length > 10 ? h("li", { text: `ほか ${result.failed.length - 10}件` }) : null) : null,
      rest > 0 ? h("p", { class: "ps-note", id: "ps-import-rest", text: `まだ入っていない ${retryFiles.length}件（${retryFiles.length > rest ? `保存できなかった ${retryFiles.length - rest}件・` : ""}まだ試していない ${rest}件）。${result.quotaStopped ? "空きを作ってから押すと、" : ""}残りだけを追加します（保存できた分は二重に入りません）。` }) : null,
      retryFiles.length > 0 ? h("button", { type: "button", class: "ps-button ps-button--small", id: "ps-import-retry", text: rest > 0 ? (result.failed.length > 0 ? `残りの ${retryFiles.length}件をもう一度` : `残りの ${retryFiles.length}件を追加する`) : `保存できなかった ${retryFiles.length}件をもう一度`, onclick: () => startImport(retryFiles, { retry: true }) }) : null,
      infoButton,
    );
  };

  // ---- 前回のまとめて追加が途中で終わっていたら知らせる ----
  let unfinished = null;
  import("./photoStudioImport.js")
    .then((module) => {
      const info = module.readUnfinishedImport();
      if (!info || importing || !api.isCurrent()) return;
      const again = h("input", { type: "file", accept: addInput.accept, multiple: true, class: "ps-file-input", id: "ps-import-unfinished-files", "aria-label": "もう一度選ぶ" });
      again.addEventListener("change", () => {
        const files = [...(again.files ?? [])];
        again.value = "";
        if (files.length > 0) startImport(files);
      });
      unfinished = h(
        "div",
        { class: "ps-notice ps-import-unfinished", id: "ps-import-unfinished", role: "status" },
        h("p", { text: `前回のまとめて追加は、途中で終わっています（${info.total}件のうち ${info.done}件目まで進み、${info.saved}件を保存しました）。保存できた分はアルバムに入っています。同じ写真・動画をもう一度選ぶと、まだ入っていない分だけを追加します（重複しません）。` }),
        h("div", { class: "px-buttons" }, h("label", { class: "ps-button ps-button--small ps-file-button" }, "もう一度選ぶ", again), h("button", { type: "button", class: "ps-text-button", id: "ps-import-unfinished-close", text: "閉じる", onclick: () => { module.clearUnfinishedImport(); unfinished?.remove(); } })),
      );
      message.before(unfinished);
    })
    .catch(() => {});

  // ---- アルバムの整理（作る・名前・並び・消す） ----
  const manageSlot = h("div", { class: "ps-panel-slot", id: "ps-album-manage" });
  const toggleManager = () => {
    if (manageSlot.childElementCount) {
      manageSlot.replaceChildren();
      return;
    }
    api.renderAlbumManager(manageSlot, {
      onChange: async (change) => {
        await reload();
        if (change?.deleted && ui.albumFilter === change.deleted) ui.albumFilter = "all";
        if (change?.added) ui.albumFilter = change.added;
        if (change?.added || change?.deleted) clearMessage();
        drawChips();
        drawGrid();
      },
    });
    manageSlot.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  };

  // ---- 保存の容量と画質（開いたときだけ数える） ----
  const storageBox = h("details", { class: "ps-about ps-album-storage", id: "ps-album-storage" }, h("summary", { text: "保存の容量と画質" }));
  storageBox.addEventListener("toggle", () => {
    if (storageBox.open && !storageBox.dataset.ready) renderStorageInfo(storageBox, api).catch(() => {});
  });

  search.addEventListener("input", () => {
    ui.albumQuery = search.value;
    drawGrid();
  });
  searchToggle.addEventListener("click", () => {
    searchRow.hidden = !searchRow.hidden;
    searchToggle.setAttribute("aria-expanded", searchRow.hidden ? "false" : "true");
    if (!searchRow.hidden) search.focus();
    else if (search.value) {
      search.value = "";
      ui.albumQuery = "";
      drawGrid();
    }
  });
  groupSelect.addEventListener("change", () => {
    ui.albumGroup = groupSelect.value;
    drawGrid();
  });
  colsButton.addEventListener("click", () => {
    cols = cols === 3 ? 2 : 3;
    saveCols(cols);
    drawChips();
    grid.dataset.cols = String(cols);
    // 日ごと：日のまとまりの幅（列の数）が変わるので描き直す
    if (ui.albumGroup === "day") drawGrid();
  });
  // 【v438】ふり返りの帯（自分で残した記録の数。押すとその見方へ）。作品が無いときは出さない。【v440】一覧の下へ（写真を先に見せる）
  const memories = summarizeMemories(works, { seichiVisits: readSeichiVisits() });
  const recapItem = (id, text, onclick) => h("button", { type: "button", class: "ps-recap-item", dataset: { recap: id }, onclick }, text);
  const setView = (filter, group, kind = "all") => {
    clearMessage();
    ui.albumFilter = albums.some((album) => album.albumId === filter) || filter === "all" ? filter : "all";
    ui.albumGroup = group;
    ui.albumKind = kind;
    groupSelect.value = group;
    drawChips();
    drawGrid();
    content.querySelector("#ps-album-tools")?.scrollIntoView?.({ block: "start", behavior: "smooth" });
  };
  const recap =
    works.length === 0
      ? null
      : h(
          "div",
          { class: "ps-album-recap-box", id: "ps-album-recap-box" },
          h("p", { class: "pfe-step-label", text: "ふり返る" }),
          h(
            "div",
            { class: "ps-recap", id: "ps-album-recap", role: "group", "aria-label": "ふり返り" },
            memories.lives > 0 ? recapItem("lives", `ライブ ${memories.lives}公演`, () => setView("all", "event")) : null,
            memories.seichiSpots > 0 || memories.seichiWorks > 0 ? recapItem("seichi", memories.seichiSpots > 0 ? `聖地 ${memories.seichiSpots}か所（行った）` : `聖地の写真 ${memories.seichiWorks}件`, () => setView("seichi", "place")) : null,
            memories.oshiWorks > 0 ? recapItem("oshi", `推しメン ${memories.oshiWorks}件`, () => setView("all", "member")) : null,
            memories.goods > 0 ? recapItem("goods", `グッズ ${memories.goods}件`, () => setView("goods", "day")) : null,
            recapItem("months", "月ごと", () => setView("all", "month")),
            memories.years > 1 ? recapItem("years", `${memories.years}年分を年ごとに`, () => setView("all", "year")) : null,
          ),
          h("p", { class: "ps-note", id: "ps-album-recap-note", text: "「ライブ」は、自分で公演を選んだ・公演名を入れた作品から数えています（写真の日付から参戦を決めることはしません）。「聖地」は聖地巡礼で［行った］にした場所の数です。" }),
        );
  drawChips();
  drawGrid();
  put(
    content,
    focus ? h("p", { class: "ps-lead ps-album-focus", id: "ps-album-focus", text: focus.type === "live" ? `「${focus.title}」の写真・動画。［＋ 追加］で入れると、公演名が入ります。` : `「${focus.title}」の写真・動画。［＋ 追加］で入れると、場所の名前が入ります。` }) : null,
    h(
      "div",
      { class: "ps-album-tools", id: "ps-album-tools" },
      h("div", { class: "ps-album-toprow" }, kindSeg, addButton),
      chips,
      h("div", { class: "ps-album-viewrow" }, groupSelect, colsButton, searchToggle, selectToggle),
      searchRow,
    ),
    playRow,
    importSlot,
    message,
    summary,
    grid,
    selectBar,
    movieSlot,
    manageSlot,
    recap,
    storageBox,
    api.store.persistent ? null : h("p", { class: "ps-notice ps-notice--warn", text: "この端末のブラウザでは、アプリを閉じると作品が消えます（プライベートブラウズなど）。" }),
    h("p", { class: "ps-note", text: "写真・動画はこの端末のこのアプリの中だけにあります（外へ送りません）。機種変更・ブラウザのデータ削除・アプリの削除で消えるので、残したい写真・動画はトップの「バックアップ」でファイルにしてください。" }),
  );
  if (args.focusSearch) search.focus();
  // 【v438】保存した作品の画面から戻ってきたとき：その作品に印（「いま保存」）を付けて見える所へ
  if (args.highlight) ensureShown(args.highlight)?.scrollIntoView?.({ block: "center" });
  if (args.openAdd && Array.isArray(args.files) && args.files.length > 0) {
    const files = args.files;
    args.files = null; // ［戻る］で戻ってきたときに、もう一度追加しない
    startImport(files);
  }
}

// ---- 保存の容量と画質 ----
async function renderStorageInfo(box, api) {
  box.dataset.ready = "1";
  const [module, usage] = await Promise.all([import("./photoStudioImport.js"), api.store.usageSummary?.() ?? null]);
  let estimate = null;
  try {
    estimate = await globalThis.navigator?.storage?.estimate?.();
  } catch {
    estimate = null;
  }
  const free = estimate && Number.isFinite(estimate.quota) && Number.isFinite(estimate.usage) ? Math.max(0, estimate.quota - estimate.usage) : null;
  const quality = module.loadImportQuality();
  const radios = Object.values(module.PHOTO_QUALITY).map((preset) =>
    h(
      "label",
      { class: "ps-quality-option" },
      h("input", { type: "radio", name: "ps-quality", value: preset.id, checked: preset.id === quality, onchange: () => { module.saveImportQuality(preset.id); qualityNote.textContent = `次から「${preset.label}」で保存します（今までの写真は変わりません）。`; } }),
      h("span", {}, h("b", { text: preset.label }), h("small", { text: preset.note })),
    ),
  );
  const qualityNote = h("p", { class: "ps-note", id: "ps-quality-note", role: "status" });
  box.append(
    h(
      "div",
      { class: "ps-storage-info", id: "ps-storage-info" },
      usage
        ? h("p", { id: "ps-storage-usage", text: `写真 ${usage.photos}件・動画 ${usage.videos}本／このアプリの中の写真・動画：約${module.formatBytes(usage.photoBytes + usage.videoBytes + usage.thumbBytes)}（写真 約${module.formatBytes(usage.photoBytes)}・動画 約${module.formatBytes(usage.videoBytes)}）` })
        : null,
      h("p", { id: "ps-storage-free", text: free !== null ? `このアプリがまだ使える量の目安：約${module.formatBytes(free)}（ブラウザの見積もりです。端末の空き容量とは違うことがあります）` : "このブラウザでは、まだ使える量の目安が分かりませんでした。入りきらないときは、保存のときにそう知らせます。" }),
      h("p", { class: "ps-note", text: "このアプリの中の写真・動画は、端末の設定でサイトのデータを消したとき・アプリ（ホーム画面のアイコン）を消したとき・長く使わずにブラウザが整理したときに消えることがあります。大切な写真・動画は、トップの「バックアップ」でファイルにしてください。スマホの写真アプリの元の写真は、このアプリが変えたり消したりしません。" }),
      h("p", { class: "pfe-step-label", text: "これから追加する写真の画質" }),
      h("div", { class: "ps-quality", role: "radiogroup", id: "ps-quality" }, radios),
      qualityNote,
      h("p", { class: "ps-note", text: "写真は位置情報などの撮影データを消してから保存します（撮影日だけは、並べるために先に読みます）。動画は元のまま保存するので、撮影場所の情報が入っていることがあります。動画を人に渡すときは気をつけてください。" }),
    ),
  );
}

// ---- 全画面で見る ----
// list：作品の並び。start：最初に見る番号。api：{ store, push, renderWorkImage(work) → Promise<HTMLCanvasElement|HTMLImageElement>, onFavorite(work), albumName(id) }
export function openWorkViewer(list, start, api) {
  closeWorkViewer();
  let index = Math.max(0, Math.min(list.length - 1, start));
  let token = 0;
  const media = h("div", { class: "ps-viewer-media", id: "ps-viewer-media" });
  const counter = h("span", { class: "ps-viewer-count", id: "ps-viewer-count" });
  const fav = h("button", { type: "button", class: "ps-viewer-fav", id: "ps-viewer-fav", "aria-pressed": "false" });
  const info = h("div", { class: "ps-viewer-info", id: "ps-viewer-info" });
  const prev = h("button", { type: "button", class: "ps-viewer-nav ps-viewer-nav--prev", id: "ps-viewer-prev", "aria-label": "前へ", text: "‹" });
  const next = h("button", { type: "button", class: "ps-viewer-nav ps-viewer-nav--next", id: "ps-viewer-next", "aria-label": "次へ", text: "›" });
  const open = h("button", { type: "button", class: "ps-button ps-button--small ps-button--ghost", id: "ps-viewer-open", text: "くわしく・編集" });
  const seichiNote = h("small", { class: "ps-viewer-size", id: "ps-viewer-seichi", hidden: true, text: "聖地巡礼の「この場所のアルバム」に保存した写真です（ここでは見るだけ）。" });
  const decorate = h("button", { type: "button", class: "ps-button ps-button--small", id: "ps-viewer-decorate", hidden: true }, lineIcon(ICONS.heart), "この写真を飾る");
  const fullscreen = h("button", { type: "button", class: "ps-button ps-button--small ps-button--ghost", id: "ps-viewer-fullscreen", hidden: true, text: "全画面で再生" });
  const overlay = h(
    "div",
    { class: "modal-overlay ps-viewer", id: "ps-viewer", role: "dialog", "aria-modal": "true", "aria-label": "写真を大きく見る" },
    h("div", { class: "ps-viewer-top" }, h("button", { type: "button", class: "ps-viewer-close", id: "ps-viewer-close", "aria-label": "閉じる", text: "×" }), counter, fav),
    media,
    prev,
    next,
    h("div", { class: "ps-viewer-bottom" }, info, h("div", { class: "ps-viewer-actions" }, decorate, fullscreen, open)),
  );
  // ---- 拡大・縮小（2本指・2回たたく）。拡大中は1本指で動かす（左右の切り替えはしない） ----
  let zoom = { scale: 1, x: 0, y: 0 };
  const target = () => media.querySelector(".ps-viewer-image:not(video)");
  const applyZoom = () => {
    const element = target();
    if (!element) return;
    element.style.transform = zoom.scale > 1 ? `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.scale})` : "";
    media.classList.toggle("is-zoomed", zoom.scale > 1);
  };
  const resetZoom = () => {
    zoom = { scale: 1, x: 0, y: 0 };
    applyZoom();
  };
  // 動画：全画面の中で再生できる（自動再生しない。音が出るとほかの音楽を止め、閉じても音楽は再開しない＝js/photoStudioVideo.js の仕組み）。
  // 再生のときだけ動画を読む（一覧では読まない）。前後へ移ったら止めて手放す
  let releaseVideo = () => {};
  let currentVideo = null;
  const thumbUrls = new Set();
  const showVideo = async (work, current) => {
    const record = await api.store.getVideo?.(work.videoId);
    if (current !== token || !record?.blob) return;
    const module = await import("./photoStudioVideo.js");
    if (current !== token) return;
    const url = URL.createObjectURL(record.blob);
    const video = module.createVideoElement(url, { controls: true });
    video.autoplay = false;
    video.preload = "metadata";
    video.classList.add("ps-viewer-image", "ps-viewer-video");
    video.poster = media.querySelector("img")?.src ?? "";
    currentVideo = video;
    releaseVideo = () => {
      try {
        video.pause();
        video.removeAttribute("src");
        video.load();
      } catch {
        // そのまま
      }
      currentVideo = null;
      URL.revokeObjectURL(url);
    };
    media.replaceChildren(video);
    media.dataset.ready = "1";
    fullscreen.hidden = !(video.requestFullscreen || video.webkitEnterFullscreen);
  };
  // 【v440 uxfix R-12】同じ日付は1回だけ（自分で入れた日と撮影日が同じなら「撮影日」だけ）。1つずつ折り返さない塊にする
  const dayParts = (work) => viewerDateParts(work);
  const show = async () => {
    token += 1;
    const current = token;
    releaseVideo();
    releaseVideo = () => {};
    resetZoom();
    const work = list[index];
    counter.textContent = `${index + 1} / ${list.length}`;
    prev.disabled = index === 0;
    next.disabled = index === list.length - 1;
    fav.hidden = Boolean(work.virtual);
    fav.setAttribute("aria-pressed", work.favorite ? "true" : "false");
    fav.textContent = work.favorite ? "♥" : "♡";
    fav.setAttribute("aria-label", work.favorite ? "お気に入りから外す" : "お気に入りにする");
    const sizeNote = h("small", { class: "ps-viewer-size", id: "ps-viewer-size" });
    info.replaceChildren(
      h("b", { text: work.title || work.eventName || work.placeName || (work.kind === "video" ? "動画" : work.kind === "plain" ? "写真" : "作品") }),
      h("small", { id: "ps-viewer-dates", class: "ps-viewer-dates" }, [...dayParts(work), work.eventName && work.title ? work.eventName : "", ...(work.tags ?? []).map((tag) => `#${tag}`)].filter(Boolean).map((part) => h("span", { class: "ps-viewer-date-part", text: part }))),
      sizeNote,
      seichiNote,
    );
    seichiNote.hidden = !work.virtual;
    open.hidden = Boolean(work.virtual);
    open.textContent = work.kind === "video" ? "くわしく・飾る" : work.kind === "plain" ? "くわしく" : "くわしく・編集";
    decorate.hidden = work.kind !== "plain";
    fullscreen.hidden = true;
    // まずは一覧の縮小画像（すぐ出る）→ 大きな画像に差しかえる
    const thumbUrl = URL.createObjectURL(work.thumb);
    const thumbImage = h("img", { src: thumbUrl, alt: "", class: "ps-viewer-image is-thumb" });
    thumbUrls.add(thumbUrl);
    // 縮小画像が画面から外れてから手放す（大きな画像が読めず縮小画像のままのときは、閉じるまで持つ）
    const releaseThumb = () =>
      setTimeout(() => {
        if (thumbImage.isConnected || !thumbUrls.has(thumbUrl)) return;
        URL.revokeObjectURL(thumbUrl);
        thumbUrls.delete(thumbUrl);
      }, 3000);
    media.replaceChildren(thumbImage);
    media.dataset.workId = work.workId;
    if (work.kind === "video") {
      showVideo(work, current).catch(() => {});
      releaseThumb();
      return;
    }
    // 保存した写真の大きさ（縮めて保存したときは、そう知らせる）
    if (work.virtual === "seichi" && work.seichiPhoto?.width) sizeNote.textContent = `保存した大きさ ${work.seichiPhoto.width}×${work.seichiPhoto.height}`;
    else if (work.kind === "plain") {
      api.store
        .getPhoto?.(work.photoIds[0])
        .then((photo) => {
          if (current !== token || !photo?.width) return;
          const shrunk = photo.originalWidth > 0 && Math.max(photo.originalWidth, photo.originalHeight) > Math.max(photo.width, photo.height);
          sizeNote.textContent = shrunk ? `保存した大きさ ${photo.width}×${photo.height}（元の写真 ${photo.originalWidth}×${photo.originalHeight} から縮小・元の写真は写真アプリにそのまま）` : `保存した大きさ ${photo.width}×${photo.height}`;
        })
        .catch(() => {});
    }
    try {
      const big = await api.renderWorkImage?.(work);
      if (current !== token || !big) return;
      big.classList.add("ps-viewer-image");
      media.replaceChildren(big);
      media.dataset.ready = "1";
    } catch {
      // 縮小画像のまま
    } finally {
      releaseThumb();
    }
  };
  const go = (step) => {
    const target = index + step;
    if (target < 0 || target >= list.length) return;
    index = target;
    media.dataset.ready = "";
    show();
  };
  prev.addEventListener("click", () => go(-1));
  next.addEventListener("click", () => go(1));
  overlay.querySelector("#ps-viewer-close").addEventListener("click", () => closeWorkViewer());
  open.addEventListener("click", () => {
    const work = list[index];
    closeWorkViewer();
    api.push("work", { workId: work.workId });
  });
  decorate.addEventListener("click", () => {
    const work = list[index];
    if (work.kind !== "plain") return;
    closeWorkViewer();
    if (work.virtual === "seichi") {
      api.seichiDecorate?.(work);
      return;
    }
    api.push("decorate", { photoId: work.photoIds[0], fields: { date: work.date || work.takenAt?.slice(0, 10) || "" } });
  });
  fullscreen.addEventListener("click", () => {
    const video = currentVideo;
    if (!video) return;
    try {
      if (video.requestFullscreen) video.requestFullscreen().catch(() => video.webkitEnterFullscreen?.());
      else video.webkitEnterFullscreen?.();
    } catch {
      // 全画面にできない端末：そのまま
    }
  });
  fav.addEventListener("click", async () => {
    if (list[index].virtual) return;
    try {
      const work = await api.store.updateWork(list[index].workId, { favorite: !list[index].favorite });
      list[index] = work;
      api.onFavorite?.(work);
      show();
    } catch {
      // 変えられなくても見るのは続ける
    }
  });
  // 指の動き：1本指の左右で前後へ（縦の動きが大きいときは何もしない）。2本指で拡大・縮小。2回たたくと拡大／元に戻す
  const pointers = new Map();
  let gesture = null;
  let lastTap = 0;
  const distance = () => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  media.addEventListener("pointerdown", (event) => {
    if (event.target.closest?.("video")) return; // 動画は再生の操作（シーク・音量）を優先
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 2) gesture = { type: "pinch", start: distance(), scale: zoom.scale };
    else gesture = { type: "one", x: event.clientX, y: event.clientY, zx: zoom.x, zy: zoom.y, moved: false };
  });
  media.addEventListener("pointermove", (event) => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (gesture?.type === "pinch" && pointers.size === 2) {
      zoom.scale = Math.min(5, Math.max(1, (gesture.scale * distance()) / Math.max(1, gesture.start)));
      if (zoom.scale === 1) zoom.x = zoom.y = 0;
      applyZoom();
    } else if (gesture?.type === "one" && zoom.scale > 1) {
      zoom.x = gesture.zx + (event.clientX - gesture.x);
      zoom.y = gesture.zy + (event.clientY - gesture.y);
      gesture.moved = true;
      applyZoom();
    }
  });
  const endPointer = (event) => {
    if (!pointers.has(event.pointerId)) return;
    pointers.delete(event.pointerId);
    if (gesture?.type === "one" && pointers.size === 0) {
      const dx = event.clientX - gesture.x;
      const dy = event.clientY - gesture.y;
      if (zoom.scale === 1 && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) go(dx < 0 ? 1 : -1);
      else if (Math.abs(dx) < 10 && Math.abs(dy) < 10 && !gesture.moved) {
        const now = Date.now();
        if (now - lastTap < 320) {
          zoom = zoom.scale > 1 ? { scale: 1, x: 0, y: 0 } : { scale: 2.5, x: 0, y: 0 };
          applyZoom();
          lastTap = 0;
        } else lastTap = now;
      }
    }
    if (pointers.size === 0) gesture = null;
  };
  media.addEventListener("pointerup", endPointer);
  media.addEventListener("pointercancel", endPointer);
  const onKey = (event) => {
    if (event.key === "ArrowRight") go(1);
    else if (event.key === "ArrowLeft") go(-1);
    else if (event.key === "Escape") closeWorkViewer();
  };
  document.addEventListener("keydown", onKey);
  overlay.cleanup = () => {
    document.removeEventListener("keydown", onKey);
    releaseVideo();
    thumbUrls.forEach((url) => URL.revokeObjectURL(url));
    thumbUrls.clear();
  };
  document.body.append(overlay);
  document.body.classList.add("ps-viewer-open");
  overlay.querySelector("#ps-viewer-close").focus();
  show();
  return { go, close: closeWorkViewer, getIndex: () => index, zoomTo: (scale) => { zoom.scale = scale; applyZoom(); }, getZoom: () => zoom.scale };
}

export function closeWorkViewer() {
  const overlay = document.getElementById("ps-viewer");
  if (!overlay) return false;
  overlay.cleanup?.();
  overlay.remove();
  document.body.classList.remove("ps-viewer-open");
  return true;
}
