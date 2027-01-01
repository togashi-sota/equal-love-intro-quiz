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
import { studioStoreErrorText, workInAlbum, workInAlbumView, WORK_EVENT_MAX, ALBUM_NAME_MAX, WORKS_MAX } from "./photoStudioStore.js";
import { isOnThisDay, liveSuggestCard } from "./photoStudioHome.js";
import { memoryDay, workInLiveFocus } from "./photoMemories.js";
import { syncScrollLockState } from "./scrollLock.js";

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
// 【v440】すべて・写真・動画・お気に入り → 【v441】すべて・写真・動画・アルバム（お気に入りは「アルバム」の中の1つ）
export const ALBUM_KINDS = Object.freeze([
  { id: "all", label: "すべて" },
  { id: "photo", label: "写真" },
  { id: "video", label: "動画" },
  { id: "albums", label: "アルバム" },
]);
// 【v441】「最近追加」に入れる日数・まとめて共有できる数・アルバムの名前の長さ・線の絵
export const RECENT_DAYS = 30;
export const SHARE_MAX = 30;
const ALBUM_NAME_LIMIT = ALBUM_NAME_MAX;
const PLAY_PATH = "M8 5.5v13l10.5-6.5Z";
const CHECK_PATH = "M5 12.5l4.5 4.5L19 7";
const MORE_PATH = "M5 12h.01M12 12h.01M19 12h.01";
export const ALBUM_COLS_KEY = "equalLovePhotoStudio.albumCols.v1";
// 一度に並べる数（下へ進んだら足す）
export const ALBUM_PAGE = 90;
// 【v455 photo4】探す言葉を打つとき：この件数以上なら、打ち終わるまで SEARCH_WAIT_MS 待ってから描き直す（変換中は描かない）
export const SEARCH_WAIT_FROM = 1500;
export const SEARCH_WAIT_MS = 200;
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
  // 【v441】日付は撮影日（無ければ保存した日）でも探す：「2019」「2019年」「9月」「9/1」（初見レビュー：🔍がアルバムの名前しか探せないように見えた）
  const day = workDay(work);
  const [y, m, d] = day.split("-").map(Number);
  const dayWords = y ? [day, `${y}年`, `${y}年${m}月`, `${m}月`, `${m}月${d}日`, `${m}/${d}`, `${y}/${m}/${d}`] : [];
  const haystack = [work.title, work.eventName, work.memo, work.date, formatFrameDate(work.date), work.placeName, work.seichiPhoto?.spotName, ...dayWords, ...(work.tags ?? []), work.settings?.text?.title, work.settings?.text?.sub, work.settings?.text?.place, work.settings?.text?.note, ...[].concat(albumName)]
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
      add(`${saved ? "s" : "d"}:${day}`, formatDayHeading(day), work, saved ? "追加した日（撮影日が分からない写真・動画）" : ""); // 【v451 photo】言葉を「追加した日」にそろえる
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
    if (!heads.has(headKey)) heads.set(headKey, { key: headKey, title: `${y}年`, note: saved ? "追加した日（撮影日が分からない写真・動画）" : "", count: 0 });
    const head = heads.get(headKey);
    head.count += group.works.length;
    const weekday = WEEKDAYS[new Date(y, m - 1, d).getDay()] ?? "";
    return { ...group, works: [...group.works], total: group.works.length, dayLabel: `${m}月${d}日（${weekday}）`, month: head };
  });
}

// 【v441 fix-photo V-10】dayBlocks の並びから、年の見出しの一覧（上から順）：[{ key, year, saved, count }]
export function yearHeads(blocks) {
  const seen = new Map();
  blocks.forEach((block) => {
    const head = block.month;
    if (head && !seen.has(head.key)) seen.set(head.key, { key: head.key, year: head.key.slice(3), saved: head.key.startsWith("ys:"), count: head.count });
  });
  return [...seen.values()];
}

// 【v440 uxfix R-12】全画面の日付の行：["撮影日 2026年8月3日", "保存日 2026年12月6日"] のように、同じ日付は1回だけ
export function viewerDateParts(work) {
  const parts = [];
  const user = /^\d{4}-\d{2}-\d{2}$/.test(work.date ?? "") ? work.date : "";
  const taken = /^\d{4}-\d{2}-\d{2}/.test(work.takenAt ?? "") ? work.takenAt.slice(0, 10) : "";
  const saved = localDay(work.createdAt);
  if (user && user !== taken) parts.push(`日付 ${formatFrameDate(user)}`);
  if (taken) parts.push(`撮影日 ${formatFrameDate(taken)}`);
  if (saved !== (taken || user)) parts.push(`追加した日 ${formatFrameDate(saved)}`); // 【v451 photo】「保存日」→「追加した日」（ほかの画面とそろえる）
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
    // 【v451 photo】撮影日の分からない写真・動画（日付が保存した日だけ）には日付を出さない。
    // 前は保存した日を出していたため、再生の画面・思い出動画（タイトルの期間・写真に入れる日付）で、保存した日が撮影した日に見えた
    date: workDaySource(work) === "saved" ? "" : workDay(work),
    title: work.title || work.eventName || work.placeName || "",
    // 【v441 photo-perf-video】再生の設定の「お気に入りだけ」に使う
    favorite: work.favorite === true,
  }));
}

// 【v441】思い出アルバムを「写真・動画が主役」に作り直した（本人の iPhone のスクショ4：操作の帯が4段・選んだときの操作も常に見えていた）。
// ・ふだん：［すべて｜写真｜動画｜アルバム］と［＋追加］、その下に小さく［▶ 再生］［選ぶ］［探す］［表示］だけ。
//   アルバムの札（ライブ・イベント…）は「アルバム」の中の表紙つきの一覧へ。並べ方・列の数は［表示］を押したときだけ。
// ・選ぶとき：上は「N件を選んでいます・やめる・全部」、下に固定の帯［アルバムに追加・お気に入り・再生・共有・消す・その他］。選ぶのをやめると消える。
// ・聖地巡礼の写真（見るだけ・複製しない）も選べる：再生・共有・アルバムに追加・お気に入り（印だけを覚える。写真は写さない）。消すのは聖地巡礼で。
// api：{ store, push(mode, args), objectUrl(blob), revokeUrl(url), releaseUrls(), isCurrent(), state（ui）,
//        videoEnabled, storyEnabled, movieLab, renderAlbumManager(slot, { onChange }), renderWorkImage(work), listSeichiWorks(), seichiDecorate(work),
//        updateSeichiRefs(photoIds, change) }
// args：{ highlight, openAdd・files, focusSearch, live, spot, pickFor: "decorate"（飾る写真を選ぶ）, albumId（このアルバムを開く） }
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
  const picking = args.pickFor === "decorate";
  // 【v441】ほかの画面から新しく開いたときは「すべて」から（前に開いたアルバム・種類・言葉を持ち越さない）。
  // ［戻る］で戻ってきたとき（同じ args をもう一度描く）は、見ていた所のまま
  if (!args.shown) {
    args.shown = true;
    ui.albumFilter = "all";
    ui.albumKind = "all";
    ui.albumQuery = "";
    ui.albumReturn = null;
  }
  // v439 までの種類「♡」・札「お気に入り」→ 【v441】「お気に入り」のアルバム（アルバムの一覧の中）
  if (ui.albumKind === "fav" || ui.albumFilter === "fav") {
    ui.albumKind = "all";
    ui.albumFilter = "fav";
  }
  if (!ALBUM_KINDS.some((kind) => kind.id === ui.albumKind)) ui.albumKind = "all";
  ui.albumGroup = ALBUM_GROUPS.some((group) => group.id === ui.albumGroup) ? ui.albumGroup : "day";
  // 【v444 photo】day：写真のホームの「思い出」（日ごとのまとまり）から開いたとき
  const focus = args.live?.title || args.live?.liveId ? { type: "live", id: args.live.liveId || "", title: String(args.live.title || "").slice(0, WORK_EVENT_MAX), date: args.live.date || "", venue: args.live.venue || "", strictDay: args.memory === true } : args.spot?.spotId ? { type: "spot", id: args.spot.spotId, title: args.spot.name || "" } : /^\d{4}-\d{2}-\d{2}$/.test(args.day ?? "") ? { type: "day", id: args.day, title: formatDayHeading(args.day) } : null;
  // 【v447 photo3】公演は日付が分かればその日の作品だけ（同じ公演の DAY2 の写真が DAY1 のページに入らないように）
  const inFocus = (work) => (focus?.type === "live" ? workInLiveFocus(work, focus) : focus?.type === "spot" ? work.seichiSpotId === focus.id : focus?.type === "day" ? memoryDay(work) === focus.id : false);
  if (focus) {
    ui.albumFilter = "focus";
    ui.albumKind = "all";
    ui.albumQuery = "";
  }
  if (typeof args.albumId === "string" && albums.some((album) => album.albumId === args.albumId)) {
    ui.albumFilter = args.albumId;
    if (ui.albumKind === "albums") ui.albumKind = "all";
    ui.albumReturn = null; // ほかの画面から直接開いた：［戻る］はその画面へ
  }
  // 【v442】写真のホームの「過去の今ごろ」などから、そのまとまりを直接開く
  if (["on-this-day", "recent", "fav"].includes(args.smart)) {
    ui.albumFilter = args.smart;
    ui.albumKind = "all";
    ui.albumReturn = null;
  }
  // 【v445 photo】1年のふり返りの［アルバムで全部見る］：その年を月ごとに
  if (/^\d{4}$/.test(String(args.year ?? "")) && works.some((work) => workDay(work).startsWith(`${args.year}-`))) {
    ui.albumFilter = `y:${args.year}`;
    ui.albumKind = "all";
    ui.albumGroup = "month";
    ui.albumReturn = null;
  }
  if (picking) {
    ui.albumKind = "photo";
    ui.albumFilter = "all";
  }
  if (args.highlight && works.some((work) => work.workId === args.highlight)) {
    ui.albumFilter = "all";
    ui.albumKind = "all";
    ui.albumQuery = "";
  }
  let cols = readCols();
  const albumName = new Map(albums.map((album) => [album.albumId, album.name]));
  const selection = new Set();
  let selecting = false;
  const justAdded = () => new Set(Array.isArray(ui.albumJustAdded) ? ui.albumJustAdded : []);
  // 見ている「まとまり」：all（すべて）・アルバム・smart（お気に入り・最近追加・今回追加・この公演）・y:2026（年のふり返り）
  const smartFilters = () => [
    ...(focus ? [{ id: "focus", name: focus.type === "live" ? "この公演" : focus.type === "day" ? focus.title : "この場所", test: inFocus }] : []),
    ...(justAdded().size > 0 ? [{ id: "just-added", name: "今回追加", test: (work) => justAdded().has(work.workId) }] : []),
    { id: "recent", name: "最近追加", note: "30日以内に入れた分", test: (work) => (work.createdAt || 0) >= Date.now() - RECENT_DAYS * 86400000 },
    // 【v442】過去の今ごろ：前の年の、今日の前後1週間に撮った（撮影日の分かる）写真・動画。無ければカードを出さない
    { id: "on-this-day", name: "過去の今ごろ", note: "前の年の、今日の前後1週間", test: (work) => isOnThisDay(work) },
    { id: "fav", name: "お気に入り", test: (work) => work.favorite === true },
  ];
  const yearOf = (filter) => (/^y:\d{4}$/.test(filter) ? filter.slice(2) : "");
  const filterTest = (filter) => {
    if (filter === "all") return () => true;
    const smart = smartFilters().find((item) => item.id === filter);
    if (smart) return smart.test;
    if (yearOf(filter)) return (work) => workDay(work).startsWith(yearOf(filter));
    return (work) => workInAlbumView(work, filter);
  };
  const filterName = (filter) => (filter === "all" ? "すべて" : smartFilters().find((item) => item.id === filter)?.name ?? (yearOf(filter) ? `${yearOf(filter)}年` : albumName.get(filter) ?? ""));
  const filterValid = (filter) => filter === "all" || smartFilters().some((item) => item.id === filter) || Boolean(yearOf(filter)) || albums.some((album) => album.albumId === filter);
  if (!filterValid(ui.albumFilter)) ui.albumFilter = "all";
  const kindForList = () => (ui.albumKind === "albums" ? "all" : ui.albumKind);
  const visibleWorks = () => works.filter(filterTest(ui.albumFilter)).filter((work) => matchesKind(work, kindForList())).filter((work) => matchesQuery(work, ui.albumQuery.trim(), [work.albumId, ...(work.alsoAlbumIds ?? [])].map((id) => albumName.get(id) ?? "")));
  const currentAlbumId = () => (albums.some((album) => album.albumId === ui.albumFilter) ? ui.albumFilter : null);
  const groupFor = () => (ui.albumFilter === "recent" || ui.albumFilter === "just-added" ? "recent" : yearOf(ui.albumFilter) && ui.albumGroup === "day" ? "month" : ui.albumGroup);

  // ---- 上の帯（ふだん） ----
  const search = h("input", { type: "search", class: "ps-search", id: "ps-album-search", placeholder: "公演名・アルバム・年月（2019・9月）・タグ", value: ui.albumQuery, "aria-label": "写真・動画を探す（公演名・アルバムの名前・年や月・メモ・タグ）" });
  const searchRow = h("div", { class: "ps-album-searchrow", id: "ps-album-searchrow", hidden: !ui.albumQuery && !args.focusSearch }, search);
  const addInput = h("input", { type: "file", accept: api.videoEnabled ? "image/*,video/*" : "image/*", multiple: true, class: "ps-file-input", id: "ps-album-add-files", "aria-label": "写真・動画をまとめて追加する" });
  const addButton = h("label", { class: "ps-button ps-button--small ps-file-button ps-album-add", id: "ps-album-add" }, h("span", { class: "ps-album-add-plus", "aria-hidden": "true", text: "＋" }), "追加", addInput);
  const kindSeg = h("div", { class: "ps-album-kinds", role: "radiogroup", "aria-label": "見るもの", id: "ps-album-kinds" });
  const playToggle = h("button", { type: "button", class: "ps-tool-button ps-tool-button--play", id: "ps-album-play-open", "aria-expanded": "false", "aria-haspopup": "true" }, lineIcon(PLAY_PATH), h("span", { text: "再生" }));
  const selectToggle = h("button", { type: "button", class: "ps-tool-button", id: "ps-album-select-toggle", "aria-pressed": "false" }, lineIcon(CHECK_PATH), h("span", { text: "選ぶ" }));
  const searchToggle = h("button", { type: "button", class: "ps-tool-button ps-tool-button--icon", id: "ps-album-search-toggle", "aria-label": "探す", "aria-expanded": searchRow.hidden ? "false" : "true" }, lineIcon(ICONS.search));
  const viewToggle = h("button", { type: "button", class: "ps-tool-button ps-tool-button--icon", id: "ps-album-view-open", "aria-label": "表示（並べ方・列の数）", "aria-expanded": "false" }, lineIcon(ICONS.sliders));
  const groupSelect = h("select", { class: "pfe-select ps-album-group ps-round-select", id: "ps-album-group", "aria-label": "並べ方" }, ALBUM_GROUPS.map((group) => h("option", { value: group.id, text: group.label, selected: ui.albumGroup === group.id })));
  const colsButton = h("button", { type: "button", class: "ps-icon-chip", id: "ps-album-cols", "aria-label": "列の数を変える" });
  const viewPanel = h(
    "div",
    { class: "ps-album-viewpanel", id: "ps-album-viewpanel", hidden: true },
    h("label", { class: "ps-album-viewfield" }, h("span", { text: "並べ方" }), groupSelect),
    h("div", { class: "ps-album-viewfield" }, h("span", { text: "列の数" }), colsButton),
  );
  const playMenu = h("div", { class: "ps-album-playmenu", id: "ps-album-play", role: "menu", hidden: true });
  const albumHead = h("div", { class: "ps-album-head", id: "ps-album-head", hidden: true });
  const albumsView = h("div", { class: "ps-album-albums", id: "ps-album-albums", hidden: true });
  const tools = h(
    "div",
    { class: "ps-album-tools", id: "ps-album-tools" },
    h("div", { class: "ps-album-toprow" }, kindSeg, albumHead, picking ? null : addButton),
    h("div", { class: "ps-album-viewrow", id: "ps-album-viewrow" }, picking ? null : playToggle, picking ? null : selectToggle, h("span", { class: "ps-album-viewrow-space" }), searchToggle, viewToggle),
    playMenu,
    viewPanel,
    searchRow,
  );
  const grid = h("div", { class: "ps-album-sections", id: "ps-album-grid", dataset: { cols: String(cols) } });
  const summary = h("p", { class: "ps-note ps-album-summary", id: "ps-album-summary" });
  // 【v441 fix-photo V-10】日ごとの一覧の上に、年の見出しへ飛ぶ小さなボタン（撮影日の分からない写真がたくさんあっても、古い年へすぐ行ける）
  const yearJump = h("div", { class: "ps-year-jump", id: "ps-album-year-jump", role: "group", "aria-label": "年へ移動", hidden: true });
  const importSlot = h("div", { class: "ps-panel-slot", id: "ps-album-import" });
  const selectHead = h("div", { class: "ps-select-head", id: "ps-select-head", hidden: true });
  const selectBar = h("div", { class: "ps-select-bar", id: "ps-select-bar", hidden: true, role: "toolbar", "aria-label": "選んだ写真・動画の操作" });
  const sheetSlot = h("div", { class: "ps-panel-slot", id: "ps-select-sheet-slot" });
  const movieSlot = h("div", { class: "ps-panel-slot", id: "ps-album-movie-slot" });
  const message = h("div", { class: "ps-message-slot", id: "ps-album-message", role: "status", "aria-live": "polite" });
  const clearMessage = () => message.replaceChildren();
  const showMessage = (text, kind, ...extra) => setChildren(message, h("p", { class: `ps-status ${kind === "ok" ? "is-ok" : "is-error"}`, text }), ...extra);
  // 【v441 fix-photo V-02】まとめて追加の結果のカード（一部が保存できなかったとき）は、一覧を切り替えたら1行のお知らせにたたむ
  // （前：［写真］［動画］・アルバムに切り替えても、ボタン4つのカードが上に残り、画面の半分を使った）。［くわしく］で元のカードに戻す
  const foldImportResult = () => {
    const panel = importSlot.querySelector("#ps-import-panel[data-done]");
    if (!panel) return;
    importSlot.replaceChildren(
      h(
        "div",
        { class: "ps-import-folded", id: "ps-import-folded", role: "status" },
        h("span", { class: "ps-import-folded-text", id: "ps-import-folded-text", text: panel.dataset.summary || "追加の結果" }),
        h("button", { type: "button", class: "ps-text-button", id: "ps-import-unfold", text: "くわしく", onclick: () => importSlot.replaceChildren(panel) }),
        h("button", { type: "button", class: "ps-import-folded-close", id: "ps-import-folded-close", "aria-label": "追加の結果のお知らせを閉じる", text: "×", onclick: () => importSlot.replaceChildren() }),
      ),
    );
  };

  const setFilter = (filter, { kind = null, from = undefined } = {}) => {
    if (ui.albumFilter !== filter || (kind && kind !== ui.albumKind)) clearMessage();
    foldImportResult();
    if (from !== undefined) ui.albumReturn = from;
    ui.albumFilter = filterValid(filter) ? filter : "all";
    if (kind) ui.albumKind = kind;
    else if (ui.albumKind === "albums") ui.albumKind = "all";
    closePanels();
    drawChips();
    drawGrid();
    tools.scrollIntoView?.({ block: "nearest" });
  };
  const closePanels = () => {
    playMenu.hidden = true;
    playToggle.setAttribute("aria-expanded", "false");
    viewPanel.hidden = true;
    viewToggle.setAttribute("aria-expanded", "false");
  };

  const inAlbumNow = () => ui.albumFilter !== "all" && ui.albumKind !== "albums";
  // 【v442 V-01】アルバム（今回追加・お気に入り・年・この公演も）は「一段下の画面」にする（スマホの写真アプリと同じ）。
  // 前（v441）：上の［すべて・写真・動画・アルバム］が出たまま「アルバム」に色が付き、取り込み直後（今回追加）もアルバムに色が付いた。
  //   アルバムの中で［動画］を押すとアルバムを出て全部の動画へ移り、アルバムの中の動画だけを見られなかった。
  //   ［‹ アルバム］［すべてを見る］と画面の［戻る］（＝Android の戻る）の3つがあり、［戻る］はアルバムの一覧ではなくホームまで出た。
  // 後：アルバムの中では上の切り替えを隠し、同じ場所に［‹ 戻り先］名前・件数。写真と動画の両方があるときだけ、
  //   その下にアルバムの中の［すべて・写真・動画］。画面の［戻る］・端末の戻るも、まず1つ上（アルバムの一覧／すべて）へ。
  // 戻り先：albums（アルバムの一覧）／all（すべて）／focus（ライブ履歴・聖地から開いた「この公演・この場所」）／null（開いた画面へ）
  const backTarget = () => (ui.albumFilter === "focus" ? null : ["albums", "all"].includes(ui.albumReturn) ? ui.albumReturn : ui.albumReturn === "focus" && focus ? "focus" : ui.albumFilter === "just-added" ? "all" : null);
  const leaveAlbum = () => {
    const target = backTarget() ?? "albums";
    ui.albumFilter = target === "focus" ? "focus" : "all";
    ui.albumKind = target === "albums" ? "albums" : "all";
    ui.albumReturn = null;
    clearMessage();
    foldImportResult();
    closePanels();
    drawChips();
    drawGrid();
    tools.scrollIntoView?.({ block: "nearest" });
  };
  // 画面の［戻る］（端末の戻るも同じボタンを押す）：選んでいる途中ならやめる → アルバムの中なら1つ上へ。どちらでもなければ false（画面を出る）
  ui.albumInnerBack = () => {
    if (!grid.isConnected) return false;
    if (selecting) {
      setSelecting(false);
      return true;
    }
    if (inAlbumNow() && backTarget()) {
      leaveAlbum();
      return true;
    }
    return false;
  };
  const inKinds = h("div", { class: "ps-album-inkinds", id: "ps-album-inkinds", role: "radiogroup", "aria-label": "このアルバムの中で見るもの", hidden: true });
  tools.querySelector(".ps-album-toprow").after(inKinds);
  const drawChips = () => {
    grid.dataset.filter = ui.albumFilter; // いま開いている絞り込み（すべて・アルバムの id・今回追加・この公演 など）
    const inAlbum = inAlbumNow();
    kindSeg.hidden = inAlbum;
    kindSeg.replaceChildren(
      ...ALBUM_KINDS.filter((kind) => (api.videoEnabled || kind.id !== "video") && !(picking && kind.id !== "photo" && kind.id !== "albums")).map((kind) =>
        h("button", {
          type: "button",
          class: "ps-kind-button",
          role: "radio",
          "aria-checked": ui.albumKind === kind.id ? "true" : "false",
          dataset: { kind: kind.id },
          text: kind.label,
          onclick: () => {
            if (ui.albumKind === kind.id && kind.id !== "albums") return;
            closePanels();
            if (ui.albumKind !== kind.id) clearMessage();
            foldImportResult();
            ui.albumKind = kind.id;
            drawChips();
            drawGrid();
          },
        }),
      ),
    );
    // アルバムを開いているとき：［‹ アルバム一覧／‹ すべて］名前（件数）。上の切り替えと同じ行（高さが変わらない）
    albumHead.hidden = !inAlbum;
    inKinds.hidden = true;
    if (inAlbum) {
      const inside = works.filter(filterTest(ui.albumFilter));
      const target = backTarget();
      setChildren(
        albumHead,
        h("button", { type: "button", class: "ps-album-back", id: "ps-album-back", "aria-label": target === "all" ? "すべての写真・動画へ戻る" : target === "focus" ? "開いていた公演・場所の写真へ戻る" : "アルバムの一覧へ戻る", onclick: () => leaveAlbum() }, target === "all" ? "‹ すべて" : target === "focus" ? `‹ ${focus?.type === "spot" ? "この場所" : "この公演"}` : "‹ アルバム一覧"),
        h("b", { class: "ps-album-head-name", id: "ps-album-head-name", text: filterName(ui.albumFilter) }),
        h("small", { id: "ps-album-head-count", text: `${inside.length}件` }),
      );
      const insidePhotos = inside.filter((work) => work.kind !== "video").length;
      if (!picking && insidePhotos > 0 && insidePhotos < inside.length) {
        if (!["all", "photo", "video"].includes(ui.albumKind)) ui.albumKind = "all";
        inKinds.hidden = false;
        setChildren(
          inKinds,
          [
            { id: "all", label: "すべて", n: inside.length },
            { id: "photo", label: "写真", n: insidePhotos },
            { id: "video", label: "動画", n: inside.length - insidePhotos },
          ].map((kind) =>
            h("button", {
              type: "button",
              class: "ps-chip ps-inkind",
              role: "radio",
              "aria-checked": ui.albumKind === kind.id ? "true" : "false",
              dataset: { inkind: kind.id },
              text: `${kind.label} ${kind.n}`,
              onclick: () => {
                if (ui.albumKind === kind.id) return;
                closePanels();
                ui.albumKind = kind.id;
                drawChips();
                drawGrid();
              },
            }),
          ),
        );
      } else if (ui.albumKind !== "all" && !picking && inside.length > 0 && (insidePhotos === 0 || insidePhotos === inside.length)) {
        ui.albumKind = "all"; // 写真だけ・動画だけのアルバムでは、種類の絞り込みは要らない
      }
    }
    const listMode = ui.albumKind === "albums";
    playToggle.hidden = listMode || memoryPlayInCard();
    selectToggle.hidden = listMode;
    searchToggle.hidden = listMode;
    viewToggle.hidden = listMode;
    colsButton.textContent = cols === 3 ? "3列（たくさん）" : "2列（大きく）";
    colsButton.setAttribute("aria-label", cols === 3 ? "2列にする（大きく見る）" : "3列にする（たくさん見る）");
  };

  // ---- 「アルバム」：表紙つきの一覧・ふり返り ----
  const coverOf = (list, album) => (album?.coverWorkId ? list.find((work) => work.workId === album.coverWorkId) : null) ?? list[0] ?? null;
  const albumCard = ({ id, name, list, note = "", album = null }) => {
    const cover = coverOf([...list].sort((a, b) => b.createdAt - a.createdAt), album);
    const img = cover?.thumb ? h("img", { alt: "", decoding: "async" }) : null;
    if (img) {
      img.__work = cover;
      if (thumbObserver) thumbObserver.observe(img);
      else loadTile(img);
    }
    return h(
      "button",
      { type: "button", class: "ps-album-card", dataset: { album: id }, "aria-label": `${name}（${list.length}件）`, onclick: () => setFilter(id, { from: "albums" }) },
      h("span", { class: `ps-album-card-cover${img ? "" : " is-empty"}` }, img ?? lineIcon(id === "fav" ? ICONS.heart : ICONS.album)),
      h("b", { class: "ps-album-card-name", text: name }),
      h("small", { text: note ? `${list.length}件・${note}` : `${list.length}件` }),
    );
  };
  const manageSlot = h("div", { class: "ps-panel-slot", id: "ps-album-manage" });
  const drawAlbums = () => {
    const smart = smartFilters().map((item) => ({ id: item.id, name: item.name, note: item.note ?? "", list: works.filter(item.test) })).filter((item) => item.list.length > 0 || item.id === "fav");
    const own = albums.map((album) => ({ id: album.albumId, name: album.name, album, note: album.albumId === "other" ? "アルバムに分けていない分" : "", list: works.filter((work) => workInAlbumView(work, album.albumId)) })).filter((item) => item.list.length > 0 || !item.album.builtIn);
    const emptyBuiltIn = albums.filter((album) => album.builtIn && album.albumId !== "other" && !works.some((work) => workInAlbumView(work, album.albumId)));
    const years = [...new Set(works.map((work) => workDay(work).slice(0, 4)))].sort().reverse();
    setChildren(
      albumsView,
      // 【v441】［＋ 新しいアルバム］は一覧の上。作る欄はそのすぐ下に開く（前：一覧の下＝画面の外に開き、押しても何も起きないように見えた）
      picking ? null : h("button", { type: "button", class: "ps-album-new-row", id: "ps-album-new-open", "aria-expanded": manageSlot.childElementCount ? "true" : "false", "aria-controls": "ps-album-manage", onclick: () => toggleManager() }, h("span", { class: "ps-album-add-plus", "aria-hidden": "true", text: "＋" }), h("b", { text: "新しいアルバム" }), h("small", { text: "作る・名前を変える・並べ替え" })),
      manageSlot,
      h("div", { class: "ps-album-cards", id: "ps-album-cards" }, smart.map(albumCard), own.map(albumCard)),
      emptyBuiltIn.length > 0 ? h("p", { class: "ps-note", id: "ps-album-empty-builtins", text: `まだ空のアルバム：${emptyBuiltIn.map((album) => album.name).join("・")}（写真を［選ぶ］→［アルバムに追加］で入れると出ます）` }) : null,
      years.length > 0 ? h("p", { class: "pfe-step-label", text: "年・月でふり返る" }) : null,
      years.length > 0
        ? h(
            "div",
            { class: "ps-recap", id: "ps-album-recap", role: "group", "aria-label": "年・月でふり返る" },
            years.map((year) => h("button", { type: "button", class: "ps-recap-item", dataset: { recap: `y:${year}` }, onclick: () => { ui.albumGroup = "month"; groupSelect.value = "month"; setFilter(`y:${year}`, { from: "albums" }); } }, `${year}年（${works.filter((work) => workDay(work).startsWith(year)).length}）`)),
            ...recapExtras(),
          )
        : null,
    );
  };
  const memories = summarizeMemories(works, { seichiVisits: readSeichiVisits() });
  const recapExtras = () => [
    memories.lives > 0 ? h("button", { type: "button", class: "ps-recap-item", dataset: { recap: "lives" }, onclick: () => { ui.albumGroup = "event"; groupSelect.value = "event"; setFilter("all"); } }, `公演ごと（${memories.lives}公演）`) : null,
    memories.oshiWorks > 0 ? h("button", { type: "button", class: "ps-recap-item", dataset: { recap: "oshi" }, onclick: () => { ui.albumGroup = "member"; groupSelect.value = "member"; setFilter("all"); } }, `推しメンごと（${memories.oshiWorks}）`) : null,
  ];

  // ---- 一覧（見える所の近くだけ縮小画像を読む・下へ進んだ分だけ足す） ----
  const loaded = new Map();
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
      ? new IntersectionObserver((entries) => entries.forEach((entry) => (entry.isIntersecting ? loadTile(entry.target) : releaseTile(entry.target))), { rootMargin: "900px 0px" })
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
    document.body.classList.remove("ps-selecting");
  };
  content.__albumCleanup?.();
  content.__albumCleanup = cleanupObservers;

  const tile = (work, list, index) => {
    const label = `${work.virtual === "seichi" ? "聖地巡礼の写真" : work.kind === "video" ? "動画" : "写真"}${work.title || work.eventName || (work.virtual && work.placeName) ? `「${work.title || work.eventName || work.placeName}」` : ""}・${formatFrameDate(workDay(work))}${workDaySource(work) === "saved" ? "（追加した日）" : ""}`;
    const img = h("img", { alt: "", decoding: "async", width: String(work.thumbWidth || 300), height: String(work.thumbHeight || 300) });
    img.__work = work;
    const button = h(
      "button",
      {
        type: "button",
        class: `ps-work-tile${work.kind === "plain" ? " is-plain" : ""}${args.highlight === work.workId ? " is-new" : ""}`,
        dataset: { workId: work.workId, kind: work.kind },
        "aria-pressed": selecting ? (selection.has(work.workId) ? "true" : "false") : null,
        "aria-label": label,
        onclick: () => {
          if (selecting) {
            if (selection.has(work.workId)) selection.delete(work.workId);
            else selection.add(work.workId);
            button.setAttribute("aria-pressed", selection.has(work.workId) ? "true" : "false");
            drawSelectBar();
            return;
          }
          if (picking) {
            pickToDecorate(work);
            return;
          }
          openViewer(list, index);
        },
      },
      img,
      work.favorite ? h("span", { class: "ps-work-fav", "aria-hidden": "true" }, lineIcon(ICONS.heart)) : null,
      work.kind === "video" ? h("span", { class: "ps-video-badge", "aria-hidden": "true" }, lineIcon(PLAY_PATH, "ps-icon ps-video-badge-icon"), work.duration > 0 ? formatClock(work.duration) : "動画") : null,
      work.kind === "collage" ? h("span", { class: "ps-kind-badge", "aria-hidden": "true", text: `${work.photoIds.length}枚` }) : work.kind === "frame" ? h("span", { class: "ps-kind-badge ps-kind-badge--frame", "aria-hidden": "true", text: "飾り" }) : work.virtual === "seichi" ? h("span", { class: "ps-kind-badge ps-kind-badge--seichi", "aria-hidden": "true", text: "聖地" }) : null,
      selecting ? h("span", { class: "ps-select-mark", "aria-hidden": "true" }) : null,
      args.highlight === work.workId ? h("span", { class: "ps-new-badge", text: "いま保存" }) : null,
    );
    if (thumbObserver) thumbObserver.observe(img);
    else loadTile(img);
    return button;
  };

  let flat = [];
  let flatIndex = 0;
  const appendMore = () => {
    let budget = ALBUM_PAGE;
    while (budget > 0 && pending.length > 0) {
      const group = pending[0];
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
  const dayColumns = () => {
    const wide = globalThis.matchMedia?.("(min-width: 1024px)")?.matches ? 2 : globalThis.matchMedia?.("(min-width: 600px)")?.matches ? 1 : 0;
    return cols === 2 ? [2, 3, 3][wide] : [3, 5, 7][wide];
  };

  const drawGrid = () => {
    thumbObserver?.disconnect();
    [...loaded.keys()].forEach(releaseTile);
    moreObserver?.disconnect();
    const listMode = ui.albumKind === "albums";
    albumsView.hidden = !listMode;
    grid.hidden = listMode;
    summary.hidden = listMode;
    if (listMode) {
      grid.replaceChildren();
      drawAlbums();
      return;
    }
    albumsView.replaceChildren();
    yearJump.hidden = true;
    yearJump.replaceChildren();
    const shown = visibleWorks();
    const photos = shown.filter((work) => work.kind !== "video").length;
    summary.textContent = works.length === 0 ? "" : `写真 ${photos}・動画 ${shown.length - photos}${shown.length !== works.length ? `（全部で ${works.length}件）` : ""}`;
    // 【v442 V-01】アルバムの中では、件数は見出し・内訳は［すべて・写真・動画］に出ているので、この行は出さない
    if (inAlbumNow()) summary.hidden = true;
    grid.dataset.cols = String(cols);
    playToggle.disabled = shown.length === 0;
    playToggle.hidden = memoryPlayInCard() || ui.albumKind === "albums" || !playerModule;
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
      // 【v441 fix-photo V-02】0件のときは「写真 0・動画 0」の行を出さず、何が無いのかを1文で言う
      summary.hidden = true;
      const kindNow = kindForList();
      grid.replaceChildren(h("p", { class: "ps-empty", text: ui.albumQuery.trim() ? "見つかりませんでした。言葉を変えるか、「すべて」を選んでください。" : ui.albumFilter === "fav" ? "お気に入りはまだありません。写真を大きく見て ♡ を押すと、ここに集まります。" : ui.albumFilter === "all" && kindNow === "video" ? "動画はまだありません。［＋ 追加］で、写真と同じように動画も入れられます。" : ui.albumFilter === "all" && kindNow === "photo" ? "写真はまだありません。［＋ 追加］で入れられます。" : "ここにはまだ写真・動画がありません。［選ぶ］→［アルバムに追加］で入れるか、［＋ 追加］で足せます。" }));
      return;
    }
    // 【v448 photo4】思い出のページ（ライブ・日）で1日分だけを見ているときは、年・日の見出しを出さない
    // （日付は上のカードに出ている。見出しの分だけ写真が下がり、SE で最初の画面に写真が入らなかった）
    grid.classList.toggle("is-one-day", ui.albumFilter === "focus" && (focus?.type === "live" || focus?.type === "day") && groupFor() === "day" && new Set(shown.map(workDay)).size === 1);
    const groups = groupWorks(shown, groupFor(), { memberName: (id) => memberNames.get(id) ?? "メンバー" });
    flat = groups.flatMap((group) => group.works);
    flatIndex = 0;
    pending = groupFor() === "day" ? dayBlocks(groups) : groups.map((group) => ({ ...group, works: [...group.works] }));
    if (groupFor() === "day") drawYearJump(yearHeads(pending));
    grid.replaceChildren(sentinel);
    appendMore();
    if (moreObserver) moreObserver.observe(sentinel);
    else while (pending.length > 0) appendMore();
  };
  const drawYearJump = (heads) => {
    // 見出しが2つ以上（年が違う・撮影日の分からない写真がある）のときだけ
    if (heads.length < 2) return;
    const savedYears = heads.filter((head) => head.saved).length;
    yearJump.replaceChildren(
      h("span", { class: "ps-year-jump-label", "aria-hidden": "true", text: "年へ" }),
      ...heads.map((head) =>
        h("button", {
          type: "button",
          class: "ps-year-jump-item",
          dataset: { jump: head.key },
          "aria-label": `${head.saved ? `撮影日が分からない写真・動画（${head.year}年に保存）` : `${head.year}年`}・${head.count}件へ移動`,
          text: head.saved ? (savedYears > 1 ? `撮影日不明 ${head.year}` : "撮影日不明") : `${head.year}`,
          onclick: () => jumpToSection(head.key),
        }),
      ),
    );
    yearJump.hidden = false;
  };
  const jumpToSection = (key) => {
    let guard = 0;
    const find = () => grid.querySelector(`section[data-group="${CSS.escape(key)}"]`);
    while (!find() && pending.length > 0 && guard < 200) {
      appendMore();
      guard += 1;
    }
    find()?.scrollIntoView?.({ block: "start", behavior: "smooth" });
  };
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
  // 【v449 photo5】思い出のページ（ライブ・日）では、再生の入口は上のカードの［▶ 再生］1つ（写真と動画があれば、そこで種類を選ぶ）。
  // 帯の［再生］は同じ写真・動画を流すだけ（ちがいはオープニングの有無）で、同じ画面に［再生］が2つ並んでいた。
  // 写真・動画で絞ったとき・探したとき・別のアルバムを開いたとき（＝見えている一覧がカードと違うとき）は、帯の［再生］を出す（見えているものを流す）
  let memoryHeadShown = false;
  // 【v450 decide・本人の判断】［写真］［動画］で絞った・探したときも、帯の［再生］は出さない（前はここで［再生］が2つになった）。
  // 再生の入口は：カードの［▶ すべて再生］（この公演・この日の全部。写真と動画があれば種類を選ぶ）と、［選ぶ］→［選んだ分を再生］の2つだけ
  const memoryPlayInCard = () => memoryHeadShown && ui.albumFilter === "focus";
  const playTitle = () => (ui.albumFilter === "focus" ? focus?.title || "思い出" : ui.albumFilter === "all" ? "思い出アルバム" : filterName(ui.albumFilter) || "思い出アルバム");
  const openPlayer = (list, mode, startIndex = 0) => {
    if (!playerModule || list.length === 0) return;
    playerModule.openMemoryPlayer({ items: playerItemsFromWorks(list, api), mode, startIndex, title: playTitle() });
  };
  const ordered = () => groupWorks(visibleWorks(), groupFor()).flatMap((group) => group.works);
  // ［▶ 再生］：今見ている写真・動画で、使える再生だけを出す（写真だけならスライドショーだけ）
  const drawPlayMenu = () => {
    const list = ordered();
    const photos = list.filter((work) => work.kind !== "video");
    const videos = list.filter((work) => work.kind === "video");
    const item = (id, text, sub, run) => h("button", { type: "button", class: "ps-playmenu-item", id, role: "menuitem", onclick: () => { closePanels(); run(); } }, lineIcon(PLAY_PATH), h("span", {}, h("b", { text }), h("small", { text: sub })));
    setChildren(
      playMenu,
      photos.length > 0 ? item("ps-album-slideshow", "スライドショー", `写真 ${photos.length}枚`, () => openPlayer(photos, "slideshow")) : null,
      videos.length > 0 ? item("ps-album-play-videos", "動画を続けて再生", `動画 ${videos.length}本`, () => openPlayer(videos, "videos")) : null,
      photos.length > 0 && videos.length > 0 ? item("ps-album-play-mixed", "写真と動画をまぜて再生", `${list.length}件・撮った順`, () => openPlayer([...list].reverse(), "mixed")) : null,
      h("p", { class: "ps-note", text: "再生中の［設定］で、時間・ランダム・くり返し・順番を変えられます。選んだものだけなら［選ぶ］→［選んだ分を再生］。" }),
    );
  };
  playToggle.addEventListener("click", () => {
    const open = playMenu.hidden;
    closePanels();
    if (!open) return;
    drawPlayMenu();
    playMenu.hidden = false;
    playToggle.setAttribute("aria-expanded", "true");
  });
  playToggle.hidden = true;
  probeMemoryPlayer().then((module) => {
    if (!module || !api.isCurrent()) return;
    playerModule = module;
    drawChips();
    drawSelectBar();
  });

  // ---- 選ぶ（選んだときだけ、下に操作の帯） ----
  // 【v441】作ったばかりのアルバム（選んだら、そのまま入れる）。選ぶのをやめたら忘れる
  let fillTarget = null;
  let moveChoice = null; // 移す先で自分で選んだアルバム
  let moveOpen = false; // ［移す］の欄を開いている（選び足して描き直しても開いたまま）
  const setSelecting = (on, { keepTarget = false } = {}) => {
    if (on) foldImportResult();
    selecting = on;
    moveChoice = null;
    moveOpen = false;
    if (!keepTarget) fillTarget = null;
    selection.clear();
    sheet = "";
    selectToggle.setAttribute("aria-pressed", on ? "true" : "false");
    content.classList.toggle("is-selecting", on);
    document.body.classList.toggle("ps-selecting", on);
    tools.hidden = on;
    closePanels();
    sheetSlot.replaceChildren();
    drawGrid();
    drawSelectBar();
    if (on) selectHead.scrollIntoView?.({ block: "nearest" });
  };
  selectToggle.addEventListener("click", () => setSelecting(true));
  let sheet = "";
  const selectable = () => visibleWorks();
  const flatOrder = () => [...new Set(ordered().map((work) => work.workId))];
  const selectedWorks = () => flatOrder().filter((id) => selection.has(id)).map((id) => works.find((work) => work.workId === id)).filter(Boolean);
  const split = (list) => ({ real: list.filter((work) => !work.virtual), seichi: list.filter((work) => work.virtual === "seichi") });
  const actionButton = (id, text, icon, onclick, { disabled = false, danger = false } = {}) => h("button", { type: "button", class: `ps-select-action${danger ? " is-danger" : ""}`, id, disabled, onclick }, lineIcon(icon), h("span", {}, ...String(text).split("|").flatMap((part, index) => (index === 0 ? [part] : [h("wbr"), part]))));
  // ↑ 文字の「|」は、狭い画面で折り返してよい所（「アルバム｜に追加」。1文字ずつ崩れて折り返さない）
  const drawSelectBar = () => {
    selectHead.hidden = !selecting;
    selectBar.hidden = !selecting;
    if (!selecting) {
      selectBar.replaceChildren();
      selectHead.replaceChildren();
      return;
    }
    const count = selection.size;
    const all = count > 0 && count === selectable().length;
    setChildren(
      selectHead,
      h("button", { type: "button", class: "ps-select-done", id: "ps-select-cancel", text: "やめる", onclick: () => setSelecting(false) }),
      h("p", { class: "ps-select-count", id: "ps-select-count", text: count > 0 ? `${count}件を選んでいます` : fillTarget ? `「${fillTarget.name}」に入れたい写真・動画を押してください` : "写真・動画を押して選んでください" }),
      h("button", { type: "button", class: "ps-text-button", id: "ps-select-all", text: all ? "全部はずす" : "全部を選ぶ", onclick: () => { if (all) selection.clear(); else selectable().forEach((work) => selection.add(work.workId)); redrawSelection(); } }),
    );
    const none = count === 0;
    const allFav = !none && selectedWorks().every((work) => work.favorite);
    if (fillTarget) {
      setChildren(
        selectBar,
        h("button", { type: "button", class: "ps-button ps-select-fill", id: "ps-select-fill", disabled: none, onclick: () => addToAlbum(fillTarget.albumId, fillTarget.name) }, none ? `「${fillTarget.name}」に入れる` : `${count}件を「${fillTarget.name}」に入れる`),
      );
      return;
    }
    setChildren(
      selectBar,
      actionButton("ps-select-add-album", "アルバム|に追加", ICONS.album, () => openSheet("album"), { disabled: none }),
      actionButton("ps-select-fav", allFav ? "♡を|はずす" : "お気に|入り", ICONS.heart, () => setFavorite(!allFav), { disabled: none }),
      // 【v450 decide】「全部」ではなく選んだものだけを流すことが分かる名前に
      playerModule ? actionButton("ps-select-play", "選んだ分|を再生", PLAY_PATH, () => playSelected(), { disabled: none }) : null,
      actionButton("ps-select-share", "共有", ICONS.share, () => openSheet("share"), { disabled: none }),
      actionButton("ps-select-delete", "消す", ICONS.trash, () => confirmDelete(), { disabled: none, danger: true }),
      actionButton("ps-select-more-open", "その他", MORE_PATH, () => openSheet("more"), { disabled: none }),
    );
    if (sheet) drawSheet();
  };
  const redrawSelection = () => {
    grid.querySelectorAll(".ps-work-tile").forEach((button) => button.setAttribute("aria-pressed", selection.has(button.dataset.workId) ? "true" : "false"));
    drawSelectBar();
  };
  const playSelected = () => {
    const list = selectedWorks();
    const mode = list.every((work) => work.kind === "video") ? "videos" : list.every((work) => work.kind !== "video") ? "slideshow" : "mixed";
    openPlayer(mode === "mixed" ? [...list].reverse() : list, mode);
  };
  const setFavorite = (value) => {
    const { real, seichi } = split(selectedWorks());
    const count = selection.size;
    runBatch(async () => {
      if (real.length) await api.store.updateWorks(real.map((work) => work.workId), { favorite: value });
      if (seichi.length) api.updateSeichiRefs?.(seichi.map((work) => work.seichiPhoto.photoId), { favorite: value });
    }, value ? `${count}件をお気に入りにしました。` : `${count}件のお気に入りをはずしました。`);
  };
  // 下から出る欄（アルバムに追加・共有・その他）
  const openSheet = (name) => {
    sheet = sheet === name ? "" : name;
    moveOpen = false;
    drawSheet();
  };
  const closeSheet = () => {
    sheet = "";
    moveOpen = false;
    sheetSlot.replaceChildren();
  };
  let shareFiles = null;
  const drawSheet = () => {
    if (!sheet || selection.size === 0) {
      sheetSlot.replaceChildren();
      return;
    }
    const count = selection.size;
    const here = currentAlbumId();
    const head = (title) => h("div", { class: "ps-sheet-head" }, h("p", { class: "px-title", text: title }), h("button", { type: "button", class: "ps-sheet-close", id: "ps-sheet-close", "aria-label": "閉じる", text: "×", onclick: () => closeSheet() }));
    let body;
    if (sheet === "album") {
      // 【v441 fix-photo V-15】例の文字は短く（前：「新しいアルバムの名前（例」で切れた）。何の欄かは上の小さな見出しで言う
      const nameInput = h("input", { type: "text", id: "ps-sheet-new-name", class: "ps-search", placeholder: "例：ツアーファイナル", "aria-label": "新しいアルバムの名前" });
      const nameCount = h("small", { class: "ps-name-count", id: "ps-sheet-new-count" });
      const make = h("button", { type: "button", class: "ps-button ps-button--small", id: "ps-sheet-new-add", text: "作って入れる", disabled: true });
      const updateName = () => {
        const length = nameInput.value.trim().length;
        nameCount.textContent = length > ALBUM_NAME_LIMIT ? `${length - ALBUM_NAME_LIMIT}字多すぎます（${ALBUM_NAME_LIMIT}字まで）` : length > 0 ? `あと${ALBUM_NAME_LIMIT - length}字` : "";
        make.disabled = length === 0 || length > ALBUM_NAME_LIMIT;
      };
      nameInput.addEventListener("input", updateName);
      make.addEventListener("click", async () => {
        try {
          const album = await api.store.addAlbum(nameInput.value);
          addToAlbum(album.albumId, album.name);
        } catch (error) {
          showMessage(studioStoreErrorText(error), "error");
        }
      });
      body = h(
        "div",
        { class: "ps-sheet", id: "ps-select-album-sheet" },
        head(`${count}件をアルバムに追加`),
        h("p", { class: "ps-note", text: "同じ写真・動画のまま、選んだアルバムにも出します（コピーは作りません。容量は増えません）。" }),
        h(
          "div",
          { class: "ps-sheet-albums", id: "ps-sheet-albums" },
          (() => {
            const first = defaultMoveTarget(albums, here, selectedWorks());
            // 【v441 fix-photo V-03】「その他」は「アルバムに分けていない分」なので、入れる先には出さない
            const list = albums.filter((album) => album.albumId !== here && album.albumId !== "other");
            return [...list.filter((album) => album.albumId === first), ...list.filter((album) => album.albumId !== first)];
          })().map((album) => h("button", { type: "button", class: "ps-sheet-album", dataset: { album: album.albumId }, onclick: () => addToAlbum(album.albumId, album.name) }, h("b", { text: album.name }), h("small", { text: `${works.filter((work) => workInAlbumView(work, album.albumId)).length}件` }))),
        ),
        h("p", { class: "ps-sheet-new-label", id: "ps-sheet-new-label", text: "新しいアルバムを作って入れる" }),
        h("div", { class: "ps-sheet-new" }, nameInput, make),
        nameCount,
      );
    } else if (sheet === "share") {
      const status = h("p", { class: "ps-status", id: "ps-share-status", role: "status", text: "準備しています…" });
      const go = h("button", { type: "button", class: "ps-button ps-button--small", id: "ps-share-go", text: `${count}件を共有する`, disabled: true });
      body = h("div", { class: "ps-sheet", id: "ps-select-share-sheet" }, head(`${count}件を共有`), status, go, h("p", { class: "ps-note", text: "スマホの共有の画面が開きます（写真アプリへの保存・AirDrop など）。このアプリが外へ送ることはありません。" }));
      prepareShare(selectedWorks()).then((files) => {
        if (!go.isConnected) return;
        shareFiles = files;
        const supported = files.length > 0 && typeof navigator.share === "function" && (!navigator.canShare || navigator.canShare({ files }));
        status.textContent = supported ? `${files.length}件の準備ができました。` : files.length === 0 ? "共有できる写真・動画がありませんでした。" : "この端末のブラウザでは、まとめて共有できません。写真を大きく見て、1枚ずつ［共有］してください。";
        go.disabled = !supported;
      });
      go.addEventListener("click", async () => {
        try {
          await navigator.share({ files: shareFiles });
          status.textContent = "共有の画面での操作が終わりました。";
        } catch (error) {
          status.textContent = error?.name === "AbortError" ? "共有をやめました。" : "共有できませんでした。";
        }
      });
    } else {
      const chosen = selectedWorks();
      const { real } = split(chosen);
      const photos = real.filter((work) => work.kind !== "video");
      body = h(
        "div",
        { class: "ps-sheet", id: "ps-select-more-sheet" },
        head(`${count}件をほかの操作で`),
        h(
          "div",
          { class: "ps-sheet-list" },
          real.length > 0 && api.store?.updateWorks ? h("button", { type: "button", class: "ps-sheet-item", id: "ps-select-live", text: "公演を選ぶ（選んだ写真・動画だけ）", onclick: () => pickLiveForSelected(real) }) : null,
          real.length > 0 ? h("button", { type: "button", class: "ps-sheet-item", id: "ps-select-info", text: "公演名・場所・タグをまとめて入れる", onclick: () => openBatchInfo(real.map((work) => work.workId)) }) : null,
          chosen.length === 1 && chosen[0].kind !== "video" ? h("button", { type: "button", class: "ps-sheet-item", id: "ps-select-decorate", text: "この写真を飾る", onclick: () => pickToDecorate(chosen[0]) }) : null,
          here ? h("button", { type: "button", class: "ps-sheet-item", id: "ps-select-remove", text: `「${albumName.get(here)}」から外す（写真は消えません）`, onclick: () => removeFromAlbum(here) }) : null,
          real.length > 0 ? h("button", { type: "button", class: "ps-sheet-item", id: "ps-select-move-open", text: here ? `「${albumName.get(here)}」から別のアルバムへ移す` : "主なアルバムを替える（移す）", onclick: () => openMove() }) : null,
          photos.length >= 2 && photos.length <= 4 ? h("button", { type: "button", class: "ps-sheet-item", id: "ps-select-matome", text: "まとめカードを作る（2〜4枚）", onclick: () => makeMatome() }) : null,
          api.storyEnabled && real.length > 0 ? h("button", { type: "button", class: "ps-sheet-item", id: "ps-select-story", text: "推し活ストーリーにする", onclick: () => api.push("storyEdit", { workIds: flatOrder().filter((id) => selection.has(id) && !id.startsWith("seichi-photo:")) }) }) : null,
          api.movieLab && real.length > 0 ? h("button", { type: "button", class: "ps-sheet-item", id: "ps-select-movie", text: "思い出動画を作る（試験中）", onclick: () => openMovie(real) }) : null,
        ),
        h("div", { class: "ps-panel-slot", id: "ps-select-move-slot" }),
        chosen.some((work) => work.virtual) ? h("p", { class: "ps-note", id: "ps-select-seichi-note", text: "「聖地」の印の写真は、聖地巡礼の画面で保存した写真です。ここでは写さずに並べているので、情報を入れる・移す・消すは聖地巡礼の画面で。" }) : null,
      );
    }
    // 欄は下の帯のすぐ上に浮かべる（css：#ps-select-sheet-slot）。一覧の位置はそのまま
    sheetSlot.replaceChildren(body);
    if (sheet === "more" && moveOpen) openMove();
  };
  const addToAlbum = (albumId, name) => {
    const { real, seichi } = split(selectedWorks());
    const count = selection.size;
    runBatch(async () => {
      if (real.length) await api.store.updateWorks(real.map((work) => work.workId), { addAlbum: albumId });
      if (seichi.length) api.updateSeichiRefs?.(seichi.map((work) => work.seichiPhoto.photoId), { addAlbum: albumId });
    }, `${count}件を「${name}」に入れました（写真・動画は複製していません）。`, { open: albumId });
  };
  const removeFromAlbum = (albumId) => {
    const { real, seichi } = split(selectedWorks());
    const count = selection.size;
    runBatch(async () => {
      if (real.length) await api.store.updateWorks(real.map((work) => work.workId), { removeAlbum: albumId });
      if (seichi.length) api.updateSeichiRefs?.(seichi.map((work) => work.seichiPhoto.photoId), { removeAlbum: albumId });
    }, `${count}件を「${albumName.get(albumId)}」から外しました（写真・動画は消していません）。`);
  };
  const openMove = () => {
    const slot = sheetSlot.querySelector("#ps-select-move-slot");
    if (!slot) return;
    moveOpen = true;
    const here = currentAlbumId();
    const choices = albums.filter((album) => album.albumId !== here);
    // 自分で選んだ入れ先は、選び足しても変わらない（はじめは最後に作ったアルバムなど：defaultMoveTarget）
    const target = choices.some((album) => album.albumId === moveChoice) ? moveChoice : defaultMoveTarget(albums, here, selectedWorks());
    const moveSelect = h("select", { class: "pfe-select ps-round-select", id: "ps-select-album", "aria-label": "移す先のアルバム" }, choices.map((album) => h("option", { value: album.albumId, text: album.name, selected: album.albumId === target })));
    const real = split(selectedWorks()).real.map((work) => work.workId);
    const moveButton = h("button", { type: "button", class: "ps-button ps-button--small", id: "ps-select-move", onclick: () => { const name = albumName.get(moveSelect.value) ?? "アルバム"; runBatch(() => api.store.updateWorks(real, here ? { moveAlbum: { from: here, to: moveSelect.value } } : { albumId: moveSelect.value }), `${real.length}件を「${name}」へ移しました。`); } });
    const label = () => (moveButton.textContent = `「${albumName.get(moveSelect.value) ?? "アルバム"}」へ移す`);
    moveSelect.addEventListener("change", () => {
      moveChoice = moveSelect.value;
      label();
    });
    label();
    setChildren(slot, h("label", { class: "ps-select-move" }, h("span", { text: "移す先" }), moveSelect), moveButton);
  };
  // 共有するファイル（写真＝保存した写真・飾った作品＝フレームを付けて描いたもの・動画＝そのまま）。押してすぐ共有できるよう、先に作る
  const prepareShare = async (list) => {
    const files = [];
    const items = playerItemsFromWorks(list.slice(0, SHARE_MAX), api);
    for (const [index, item] of items.entries()) {
      const blob = await item.loadBlob().catch(() => null);
      if (!blob) continue;
      const ext = blob.type.includes("png") ? "png" : blob.type.startsWith("video/") ? (blob.type.includes("webm") ? "webm" : blob.type.includes("quicktime") ? "mov" : "mp4") : "jpg";
      files.push(new File([blob], `equal-love-${String(index + 1).padStart(2, "0")}.${ext}`, { type: blob.type || "image/jpeg" }));
    }
    return files;
  };
  const pickToDecorate = (work) => {
    if (work.virtual === "seichi") {
      api.seichiDecorate?.(work);
      return;
    }
    if (work.kind === "plain") api.push("decorate", { photoId: work.photoIds[0], fields: { date: work.date || work.takenAt?.slice(0, 10) || "" } });
    else api.push("work", { workId: work.workId });
  };
  const makeMatome = async () => {
    const chosen = split(selectedWorks()).real.filter((work) => work.kind !== "video");
    const files = [];
    for (const work of chosen.slice(0, 4)) {
      const photo = await api.store.getPhoto(work.photoIds?.[0]);
      if (photo?.blob) files.push(new File([photo.blob], `${work.workId}.jpg`, { type: "image/jpeg" }));
    }
    if (files.length < 2) {
      showMessage("まとめカードには、写真を2〜4枚選んでください（動画は使えません）。", "error");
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
  // 【v447 photo3】選んだ写真・動画だけに公演を付ける・変える・外す（同じ日の一部の写真だけを別の公演に、もできる）。
  // 選んだ作品が同じ公演なら「今の公演」として［外す］も出す。撮影日から「行った」とは決めない
  const pickLiveForSelected = (list) => {
    const days = [...new Set(list.map(memoryDay))];
    const keys = new Set(list.map((work) => work.liveId || (work.eventName || "").trim()));
    const first = list.find((work) => work.liveId || (work.eventName || "").trim());
    const current = keys.size === 1 && first ? { title: (first.eventName || "").trim(), liveId: first.liveId || "", venue: first.placeName || "" } : null;
    import("./photoLivePicker.js")
      .then((module) =>
        module.openLivePicker({
          workIds: list.map((work) => work.workId),
          works: list,
          day: days.length === 1 ? days[0] : "",
          current,
          updateWorks: (ids, fields) => api.store.updateWorks(ids, fields),
          onDone: ({ choice }) => runBatch(async () => {}, choice ? `${list.length}件に「${String(choice.title).slice(0, 30)}」を付けました。` : `${list.length}件から公演を外しました（写真・動画はそのままです）。`),
        }),
      )
      .catch(() => showMessage("公演を選ぶ画面を開けませんでした。", "error"));
  };
  const runBatch = async (work, okText, { open = null } = {}) => {
    try {
      await work();
      await reload();
      setSelecting(false);
      if (open && filterValid(open)) {
        ui.albumFilter = open;
        if (ui.albumKind === "albums") ui.albumKind = "all";
      }
      drawChips();
      drawGrid();
      showMessage(okText, "ok");
    } catch (error) {
      showMessage(studioStoreErrorText(error), "error");
    }
  };
  const confirmDelete = () => {
    const { real, seichi } = split(selectedWorks());
    document.getElementById("ps-select-delete-confirm")?.remove();
    if (real.length === 0) {
      showMessage("「聖地」の印の写真は、聖地巡礼の画面で保存した写真です。消すときは聖地巡礼の「この場所のアルバム」から消してください。", "error");
      return;
    }
    const count = real.length;
    const layer = h(
      "div",
      { class: "ps-confirm-layer", role: "dialog", "aria-modal": "true", id: "ps-select-delete-confirm", "aria-labelledby": "ps-select-delete-title" },
      h(
        "div",
        { class: "ps-confirm" },
        h("p", { class: "ps-confirm-title", id: "ps-select-delete-title", text: `${count}件を消しますか？` }),
        h("p", { class: "ps-confirm-text", text: `アプリの中の写真・動画（コピーと飾り）が、入っているすべてのアルバムから消えます。元に戻せません。アルバムから外すだけなら［その他］→［から外す］。端末の写真アプリの元の写真・動画は消えません。${seichi.length ? `聖地巡礼の写真 ${seichi.length}件は消しません（聖地巡礼の画面で消せます）。` : ""}` }),
        h(
          "div",
          { class: "ps-confirm-buttons" },
          h("button", { type: "button", class: "ps-button ps-button--danger", id: "ps-select-delete-yes", text: `${count}件を消す`, onclick: () => { layer.remove(); runBatch(() => api.store.removeWorks(real.map((work) => work.workId)), `${count}件を消しました。`); } }),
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
    closeSheet();
    const eventName = h("input", { type: "text", id: "ps-batch-event", maxlength: String(WORK_EVENT_MAX), placeholder: "例：ツアーファイナル（空なら変えない）" });
    const place = h("input", { type: "text", id: "ps-batch-place", maxlength: "60", placeholder: "例：国立代々木競技場（空なら変えない）" });
    const tags = h("input", { type: "text", id: "ps-batch-tags", placeholder: "例：遠征 グッズ（足すだけ）" });
    const memberBox = h("div", { class: "ps-batch-members", id: "ps-batch-members" });
    const makeAlbum = h("label", { class: "ps-check", id: "ps-batch-album-label" }, h("input", { type: "checkbox", id: "ps-batch-album" }), h("span", { text: "公演名と同じ名前のアルバムにも入れる" }));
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
        const withAlbum = makeAlbum.querySelector("input").checked && eventName.value.trim();
        importSlot.replaceChildren();
        let albumId = null;
        runBatch(
          async () => {
            if (withAlbum) albumId = (await api.store.addAlbum(eventName.value.trim().slice(0, ALBUM_NAME_LIMIT))).albumId;
            await api.store.updateWorks(ids, { eventName: eventName.value, placeName: place.value, addTags: tags.value, ...(memberIds.length ? { addMemberIds: memberIds } : {}), ...(albumId ? { addAlbum: albumId } : {}) });
          },
          `${ids.length}件に情報を入れました。${withAlbum ? `アルバム「${eventName.value.trim().slice(0, ALBUM_NAME_LIMIT)}」にも入れました。` : ""}`,
        );
      },
    });
    importSlot.replaceChildren(
      h(
        "div",
        { class: "ps-save-panel ps-batch-panel", id: "ps-batch-panel" },
        h("p", { class: "px-title", text: `${ids.length}件にまとめて入れる（どれも任意）` }),
        h("label", { class: "pfe-field" }, h("span", { text: "公演・イベント" }), eventName),
        makeAlbum,
        h("label", { class: "pfe-field" }, h("span", { text: "場所" }), place),
        h("label", { class: "pfe-field" }, h("span", { text: "タグ" }), tags),
        memberBox,
        h("div", { class: "px-buttons" }, apply, h("button", { type: "button", class: "ps-text-button", id: "ps-batch-cancel", text: "やめる", onclick: () => importSlot.replaceChildren() })),
      ),
    );
    if (selecting) setSelecting(false);
    importSlot.scrollIntoView?.({ block: "nearest" });
    eventName.focus?.({ preventScroll: true });
  };

  // ---- 【v440 試験中】選んだ写真・動画で思い出動画（通常の機能にはしない） ----
  const openMovie = async (list) => {
    closeSheet();
    const movie = await import("./photoStudioMovieExport.js");
    const videoModule = list.some((work) => work.kind === "video") ? await import("./photoStudioVideo.js") : null;
    const entries = [...list].reverse().map((work) => ({ work, seconds: 4 }));
    await movie.openMovieExportPanel(movieSlot, {
      kind: "story",
      title: `選んだ ${list.length}件で思い出動画を作る`,
      idPrefix: "ps-album-movie",
      size: movie.STORY_MOVIE_SIZE,
      hasVideo: Boolean(videoModule),
      // 【v447 movie2】書き出しが使えない端末：選んだものを、そのまま再生する（書き出しの部品を使わない）
      alternatives: playerModule ? [{ label: "▶ 選んだものを再生する", onClick: () => (movieSlot.replaceChildren(), openPlayer([...list].reverse(), list.some((work) => work.kind === "video") ? (list.every((work) => work.kind === "video") ? "videos" : "mixed") : "slideshow")) }] : [],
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
      coverAlbum: currentAlbumId() ? { albumId: currentAlbumId(), name: albumName.get(currentAlbumId()) } : null,
      onFavorite: (work) => {
        works = works.map((item) => (item.workId === work.workId ? work : item));
        const button = grid.querySelector(`[data-work-id="${CSS.escape(work.workId)}"]`);
        if (button) {
          button.querySelector(".ps-work-fav")?.remove();
          if (work.favorite) button.querySelector("img")?.after(h("span", { class: "ps-work-fav", "aria-hidden": "true" }, lineIcon(ICONS.heart)));
        }
      },
      onCover: async () => {
        albums = await api.store.listAlbums();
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
    // 【v447 photo3】撮影日が分からない写真・動画は、その公演の日にする（公演のページは日付でしぼるため、入れたのに見えない、を防ぐ）
    if (focus?.type === "live") return { albumId: here ?? "live", eventName: focus.title, liveId: focus.id, placeName: focus.venue, fallbackDate: focus.date || "" };
    if (focus?.type === "spot") return { albumId: here ?? "seichi", placeName: focus.title, seichiSpotId: focus.id };
    return { albumId: here ?? "other" };
  };
  const startImport = async (files, { retry = false } = {}) => {
    if (importing) return;
    const module = await import("./photoStudioImport.js");
    const quality = module.loadImportQuality();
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
  // 【v441】保存が終わったあとの次の一歩（すぐ見る・スライドショー・アルバムに入れる・公演名）。今回追加した分が下にすぐ並ぶ
  const afterImportActions = (savedIds) => {
    if (savedIds.length === 0) return null;
    const savedWorks = () => works.filter((work) => savedIds.includes(work.workId));
    const photos = savedWorks().filter((work) => work.kind !== "video");
    return h(
      "div",
      { class: "ps-after-import", id: "ps-after-import" },
      playerModule && photos.length > 0 ? h("button", { type: "button", class: "pfe-chip ps-play-chip", id: "ps-after-import-play", onclick: () => openPlayer(groupWorks(savedWorks(), "recent")[0].works.filter((work) => work.kind !== "video"), "slideshow") }, lineIcon(PLAY_PATH), "スライドショーで見る") : null,
      h("button", { type: "button", class: "pfe-chip", id: "ps-after-import-album", onclick: () => { setSelecting(true); savedIds.forEach((id) => selection.add(id)); redrawSelection(); openSheet("album"); } }, lineIcon(ICONS.album), "アルバムに入れる"),
      h("button", { type: "button", class: "pfe-chip", id: "ps-import-info", onclick: () => openBatchInfo(savedIds) }, `公演名を入れる（任意）`),
    );
  };
  const runImport = async (files, module, quality, { retry = false } = {}) => {
    importing = true;
    clearMessage();
    const photos = files.filter((file) => !module.isVideoFile(file)).length;
    const videos = files.length - photos;
    const total = Math.min(files.length, module.IMPORT_MAX_FILES);
    const bar = h("i");
    const progress = h("div", { class: "ps-progress", id: "ps-import-progress", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": String(total), "aria-valuenow": "0" }, bar);
    const status = h("p", { class: "ps-status", id: "ps-import-status", role: "status", "aria-live": "polite", text: "準備しています…" });
    const heading = h("p", { class: "px-title", text: `${[photos ? `写真 ${photos}枚` : "", videos ? `動画 ${videos}本` : ""].filter(Boolean).join("・")}をアルバムに追加しています` });
    const keepNote = h("p", { class: "ps-note", text: `1件ずつ保存します。保存できた分は、途中で止めても・アプリを閉じても残ります。写真は「${module.PHOTO_QUALITY[quality]?.label ?? "ふつう"}」の画質に描き直して保存します（元の写真と完全に同じ品質とは限りません。元の写真は写真アプリにそのまま）。` });
    let stop = false;
    const cancel = h("button", { type: "button", class: "ps-text-button", id: "ps-import-cancel", text: "途中で止める", onclick: () => { stop = true; cancel.disabled = true; cancel.textContent = "止めています…"; } });
    const panel = h("div", { class: "ps-save-panel ps-import-panel", id: "ps-import-panel" }, heading, progress, status, keepNote, h("div", { class: "px-buttons" }, cancel));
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
          status.textContent = done < all ? `${done + 1}／${all}件目を保存しています（保存済み ${saved}・残り ${all - done}${skipped ? `・同じもの ${skipped}` : ""}${failed ? `・できなかった ${failed}` : ""}）` : "";
        },
      });
    } catch (error) {
      console.warn("[フォトスタジオ] まとめて保存できませんでした", error);
      result = { total: files.length, saved: [], skipped: [], over: 0, stopped: false, unavailable: false, failed: files.map((file, index) => ({ index, name: String(file?.name || `${index + 1}件目`), reason: "保存できませんでした。もう一度試してください。", file })) };
    }
    importing = false;
    if (!api.isCurrent()) return;
    await reload().catch(() => {});
    if (result.saved.length > 0) {
      ui.albumJustAdded = [...new Set([...(retry && Array.isArray(ui.albumJustAdded) ? ui.albumJustAdded : []), ...result.saved])];
      ui.albumFilter = "just-added";
      ui.albumKind = "all";
      ui.albumReturn = focus ? "focus" : "all"; // 【v442 V-01】今回追加の［‹ すべて］・［戻る］は全部の一覧へ（「この公演・この場所」で追加したときは、そこへ）
      ui.albumQuery = "";
      search.value = "";
    }
    unfinished?.remove();
    drawChips();
    drawGrid();
    const text = module.importResultText(result);
    const next = afterImportActions(result.saved);
    const retryFiles = result.unavailable ? [] : module.importRetryFiles(result);
    if (result.unavailable || (result.failed.length === 0 && retryFiles.length === 0)) {
      importSlot.replaceChildren();
      // 【v444 photo】保存のあとの知らせは短く1行＋小さなボタンの1列（前：文2行＋大きなボタン3つで、写真が画面の下半分に押し出された）
      showMessage(text, result.unavailable ? "error" : "ok", next, liveSuggestAfterImport(result.saved));
      message.querySelector(".ps-status").id = "ps-import-status";
      message.scrollIntoView?.({ block: "nearest" });
      return;
    }
    const rest = (result.notTried?.length ?? 0) + (result.overFiles?.length ?? 0);
    heading.textContent = result.quotaStopped ? "端末の空きが足りなくなったので止めました" : result.stopped ? "途中で止めました" : rest > 0 && result.failed.length === 0 ? "続きがあります" : result.saved.length > 0 ? "追加が終わりました（一部は保存できませんでした）" : "保存できませんでした";
    keepNote.remove();
    status.className = result.failed.length > 0 || result.quotaStopped ? "ps-status is-error" : "ps-status";
    status.textContent = text;
    progress.remove();
    cancel.textContent = "閉じる";
    cancel.disabled = false;
    cancel.onclick = () => importSlot.replaceChildren();
    panel.dataset.done = "1";
    panel.dataset.summary = `追加の結果：${result.saved.length}件を保存${result.failed.length > 0 ? `・${result.failed.length}件は保存できませんでした` : ""}${rest > 0 ? `・まだ入っていない ${retryFiles.length}件` : ""}`;
    putAfter(status,
      result.failed.length > 0 ? h("ul", { class: "ps-import-failed", id: "ps-import-failed" }, result.failed.slice(0, 10).map((item) => h("li", { text: `${item.name}：${item.reason}` })), result.failed.length > 10 ? h("li", { text: `ほか ${result.failed.length - 10}件` }) : null) : null,
      rest > 0 ? h("p", { class: "ps-note", id: "ps-import-rest", text: `まだ入っていない ${retryFiles.length}件（${retryFiles.length > rest ? `保存できなかった ${retryFiles.length - rest}件・` : ""}まだ試していない ${rest}件）。${result.quotaStopped ? "空きを作ってから押すと、" : ""}残りだけを追加します（保存できた分は二重に入りません）。` }) : null,
      retryFiles.length > 0 ? h("button", { type: "button", class: "ps-button ps-button--small", id: "ps-import-retry", text: rest > 0 ? (result.failed.length > 0 ? `残りの ${retryFiles.length}件をもう一度` : `残りの ${retryFiles.length}件を追加する`) : `保存できなかった ${retryFiles.length}件をもう一度`, onclick: () => startImport(retryFiles, { retry: true }) }) : null,
      next,
    );
  };

  // ---- 前回のまとめて追加が途中で終わっていたら知らせる ----
  let unfinished = null;
  import("./photoStudioImport.js")
    // 【v452 photo2】保存した数は保存先の作品で確かめ直す（途中で閉じたとき、記録が1件少ないことがあった）
    .then(async (module) => [module, await module.readUnfinishedImportChecked(api.store)])
    .then(([module, info]) => {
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

  // ---- アルバムの整理（作る・名前・並び・消す）。欄はアルバムのカードのすぐ下（manageSlot は上で作った） ----
  const toggleManager = () => {
    if (manageSlot.childElementCount) {
      manageSlot.replaceChildren();
      return;
    }
    api.renderAlbumManager(manageSlot, {
      onChange: async (change) => {
        await reload();
        if (change?.deleted && ui.albumFilter === change.deleted) ui.albumFilter = "all";
        if (change?.added || change?.deleted) clearMessage();
        if (change?.added) {
          // 【v441】作った直後は「すべて」の一覧で選ぶ状態から：「入れたい写真を押してください」→［「名前」に入れる］
          manageSlot.replaceChildren();
          ui.albumFilter = "all";
          ui.albumKind = "all";
          ui.albumQuery = "";
          search.value = "";
          fillTarget = { albumId: change.added, name: albumName.get(change.added) ?? "新しいアルバム" };
          drawChips();
          setSelecting(true, { keepTarget: true });
          return;
        }
        drawChips();
        drawGrid();
      },
    });
    manageSlot.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
    manageSlot.querySelector("input")?.focus?.({ preventScroll: true });
  };

  // ---- 【v444 photo】思い出のページ（ライブの思い出・日ごとの思い出）：公演名・日付・会場・再生・曲を流して再生・記念カード・セトリ・感想 ----
  const memoryHead = h("div", { class: "ps-panel-slot", id: "ps-memory-head" });
  if (focus && (focus.type === "live" || focus.type === "day") && !picking) {
    import("./photoMemoryPage.js")
      .then((module) => {
        if (!api.isCurrent()) return;
        module.renderMemoryHead(memoryHead, {
          focus,
          works: () => works.filter(inFocus),
          api,
          openPlayer: (list, mode) => (playerModule ? (playerModule.openMemoryPlayer({ items: playerItemsFromWorks(list, api), mode, startIndex: 0, title: focus.title }), true) : false),
          playerItems: (list) => playerItemsFromWorks(list, api),
          loadPlayer: () => probeMemoryPlayer(),
          suggestCard: (need, memoriesModule) => liveSuggestCard(need, { api: { updateWorks: (ids, fields) => api.store.updateWorks(ids, fields) }, memoriesModule, id: "ps-memory-suggest", after: (candidate) => api.push("album", { live: { liveId: candidate.liveId, title: memoriesModule.workLiveTitle(candidate), date: candidate.lateNight ? candidate.date : focus.id, venue: candidate.venue }, memory: true }) }),
          showFavorites: () => setFilter("fav"),
          orderedWorks: () => groupWorks(works.filter(inFocus), groupFor()).flatMap((group) => group.works),
        });
        memoryHeadShown = Boolean(memoryHead.querySelector("#ps-memory-play"));
        if (memoryPlayInCard()) {
          closePanels();
          playToggle.hidden = true;
        }
      })
      .catch(() => {});
  }
  // 保存したあと：今回入れた日に公演がある（まだ公演が入っていない）なら、まとめるかを1つだけ聞く
  const liveSuggestAfterImport = (savedIds) => {
    if (!savedIds?.length || focus) return null;
    const slot = h("div", { class: "ps-after-import-suggest", id: "ps-after-import-suggest" });
    // 【v445】カレンダーの小さなイベント（公式の予定）も候補に（photoMemories.js firstLiveSuggestion）
    import("./photoMemories.js")
      .then(async (memoriesModule) => {
        const saved = works.filter((work) => savedIds.includes(work.workId));
        const need = await memoriesModule.firstLiveSuggestion(memoriesModule.memoryGroups(saved));
        if (!need || !api.isCurrent()) return;
        const card = liveSuggestCard(need, { api: { updateWorks: (ids, fields) => api.store.updateWorks(ids, fields) }, memoriesModule, id: "ps-import-suggest", after: (candidate) => api.push("album", { live: { liveId: candidate.liveId, title: memoriesModule.workLiveTitle(candidate), date: candidate.lateNight ? candidate.date : need.group.day, venue: candidate.venue }, memory: true }) });
        if (card) slot.append(card); // 【v451 photo】付けられる作品が0件なら出さない
      })
      .catch(() => {});
    return slot;
  };

  // ---- 保存の容量と画質（開いたときだけ数える） ----
  const storageBox = h("details", { class: "ps-about ps-album-storage", id: "ps-album-storage" }, h("summary", { text: "保存の容量と画質" }));
  storageBox.addEventListener("toggle", () => {
    if (storageBox.open && !storageBox.dataset.ready) renderStorageInfo(storageBox, api).catch(() => {});
  });

  // 【v455 photo4】作品が多いとき（SEARCH_WAIT_FROM 件以上）は、打ち終わるまで少し待ってから一覧を描き直す。日本語の変換中は描かず、決まったときに描く。
  // 測った結果（C:\EqualLove-ai-lab\v455\photo4\NOTES.md）：1回の描き直しは 10,000件で Chromium 約40〜130ms・WebKit 約100〜400ms。1文字ごとだと入力が引っかかる。
  // 少ないときは今までどおり、1文字ごとにすぐ描く
  let searchTimer = 0;
  const applySearch = () => {
    clearTimeout(searchTimer);
    searchTimer = 0;
    if (!search.isConnected || ui.albumQuery === search.value) return;
    ui.albumQuery = search.value;
    drawGrid();
  };
  search.addEventListener("input", (event) => {
    if (works.length < SEARCH_WAIT_FROM) {
      ui.albumQuery = search.value;
      drawGrid();
      return;
    }
    clearTimeout(searchTimer);
    if (event.isComposing) return;
    searchTimer = setTimeout(applySearch, SEARCH_WAIT_MS);
  });
  search.addEventListener("compositionend", () => {
    if (works.length >= SEARCH_WAIT_FROM) applySearch();
  });
  searchToggle.addEventListener("click", () => {
    closePanels();
    searchRow.hidden = !searchRow.hidden;
    searchToggle.setAttribute("aria-expanded", searchRow.hidden ? "false" : "true");
    if (!searchRow.hidden) search.focus();
    else if (search.value) {
      search.value = "";
      ui.albumQuery = "";
      drawGrid();
    }
  });
  viewToggle.addEventListener("click", () => {
    const open = viewPanel.hidden;
    closePanels();
    viewPanel.hidden = !open;
    viewToggle.setAttribute("aria-expanded", open ? "true" : "false");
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
    if (groupFor() === "day") drawGrid();
  });
  drawChips();
  drawGrid();
  put(
    content,
    memoryHead,
    focus && focus.type !== "day" && !(args.memory && focus.type === "live") ? h("p", { class: "ps-lead ps-album-focus", id: "ps-album-focus", text: focus.type === "live" ? `［＋ 追加］で入れると、公演名が入ります。` : `「${focus.title}」の写真・動画。［＋ 追加］で入れると、場所の名前が入ります。` }) : null,
    picking ? h("p", { class: "ps-lead ps-album-focus", id: "ps-album-pick-lead", text: "飾る写真を押してください（アルバムの写真はそのまま。飾った作品は別に保存します）。" }) : null,
    tools,
    selectHead,
    importSlot,
    message,
    summary,
    yearJump,
    grid,
    albumsView,
    movieSlot,
    picking ? null : storageBox,
    api.store.persistent ? null : h("p", { class: "ps-notice ps-notice--warn", text: "この端末のブラウザでは、アプリを閉じると作品が消えます（プライベートブラウズなど）。" }),
    picking ? null : h("p", { class: "ps-note ps-album-keepnote", text: "写真・動画はこの端末のこのアプリの中だけにあります（外へ送りません）。機種変更・ブラウザのデータ削除・アプリの削除で消えるので、残したい写真・動画はホームの「バックアップ」でファイルにしてください。" }),
    sheetSlot,
    selectBar,
  );
  if (args.focusSearch) search.focus();
  if (args.highlight) ensureShown(args.highlight)?.scrollIntoView?.({ block: "center" });
  // 【v471 back・本人の依頼 §8 D】作品の画面などから［戻る］で帰ったとき：進む前に画面の上に見えていたタイルまで足して、
  // そのタイルを同じ高さに置く（タイルが無くなっていれば、控えた数値の位置へ）。条件（アルバム・種類・言葉）は args.shown で前のまま
  if (args.returnScroll) {
    const saved = args.returnScroll;
    args.returnScroll = null;
    const tile = saved.anchorId ? ensureShown(saved.anchorId) : null;
    const apply = () => {
      const target = tile?.isConnected && Number.isFinite(saved.anchorTop) ? tile.getBoundingClientRect().top + window.scrollY - saved.anchorTop : saved.y;
      window.scrollTo?.(0, Math.max(0, Math.round(target)));
    };
    apply();
    globalThis.requestAnimationFrame?.(apply);
  }
  if (args.openAdd && Array.isArray(args.files) && args.files.length > 0) {
    const files = args.files;
    args.files = null;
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
      // 【v453 backup2】作品の数の上限（写真・動画・飾った作品の合計。この端末のアプリ全体で。聖地巡礼の写真は別）。上限の手前（9割）から先に知らせる
      usage && Number.isFinite(usage.works)
        ? h("p", { id: "ps-storage-limit", class: usage.works >= WORKS_MAX * 0.9 ? "ps-notice ps-notice--warn" : "ps-note", text: `アルバムに入れられるのは、写真・動画・飾った作品を合わせて ${WORKS_MAX.toLocaleString("ja-JP")}件まで（今 ${usage.works.toLocaleString("ja-JP")}件${usage.works >= WORKS_MAX ? "。上限なので、いらないものを消すと追加できます" : usage.works >= WORKS_MAX * 0.9 ? `。あと ${(WORKS_MAX - usage.works).toLocaleString("ja-JP")}件` : ""}）。聖地巡礼の写真は別に数えます。` })
        : null,
      h("p", { id: "ps-storage-free", text: free !== null ? `このアプリがまだ使える量の目安：約${module.formatBytes(free)}（ブラウザの見積もりです。端末の空き容量とは違うことがあります）` : "このブラウザでは、まだ使える量の目安が分かりませんでした。入りきらないときは、保存のときにそう知らせます。" }),
      h("p", { class: "ps-note", text: "このアプリの中の写真・動画は、端末の設定でサイトのデータを消したとき・アプリ（ホーム画面のアイコン）を消したとき・長く使わずにブラウザが整理したときに消えることがあります。大切な写真・動画は、ホームの「バックアップ」でファイルにしてください。スマホの写真アプリの元の写真は、このアプリが変えたり消したりしません。" }),
      h("p", { class: "pfe-step-label", text: "これから追加する写真の画質" }),
      h("div", { class: "ps-quality", role: "radiogroup", id: "ps-quality" }, radios),
      qualityNote,
      h("p", { class: "ps-notice", id: "ps-quality-same-note", text: module.QUALITY_NOTE }),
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
  // 【v441】1件を端末の共有で（写真アプリへの保存など）・今のアルバムの表紙にする
  const share = h("button", { type: "button", class: "ps-button ps-button--small ps-button--ghost", id: "ps-viewer-share", hidden: typeof navigator === "undefined" || typeof navigator.share !== "function" }, lineIcon(ICONS.share), "共有");
  const cover = api.coverAlbum ? h("button", { type: "button", class: "ps-text-button ps-viewer-cover", id: "ps-viewer-cover", text: `「${api.coverAlbum.name}」の表紙にする` }) : null;
  const overlay = h(
    "div",
    { class: "modal-overlay ps-viewer", id: "ps-viewer", role: "dialog", "aria-modal": "true", "aria-label": "写真を大きく見る" },
    h("div", { class: "ps-viewer-top" }, h("button", { type: "button", class: "ps-viewer-close", id: "ps-viewer-close", "aria-label": "閉じる", text: "×" }), counter, fav),
    media,
    prev,
    next,
    h("div", { class: "ps-viewer-bottom" }, info, h("div", { class: "ps-viewer-actions" }, decorate, fullscreen, share, open), cover),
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
    prepareShareBlob(work);
    counter.textContent = `${index + 1} / ${list.length}`;
    prev.disabled = index === 0;
    next.disabled = index === list.length - 1;
    fav.hidden = Boolean(work.virtual) && typeof api.updateSeichiRefs !== "function";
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
  // iPhone の共有は「押した直後」でないと開かないことがあるので、写真・動画は見せたときに先に読んでおく（飾った作品は押したときに描く）
  let shareReady = null;
  const prepareShareBlob = (work) => {
    shareReady = !share.hidden && (work.kind === "plain" || work.kind === "video") ? playerItemsFromWorks([work], api)[0].loadBlob().catch(() => null) : null;
  };
  share.addEventListener("click", async () => {
    const blob = await (shareReady ?? playerItemsFromWorks([list[index]], api)[0].loadBlob().catch(() => null));
    if (!blob) return;
    const ext = blob.type.startsWith("video/") ? (blob.type.includes("webm") ? "webm" : "mp4") : blob.type.includes("png") ? "png" : "jpg";
    const file = new File([blob], `equal-love.${ext}`, { type: blob.type || "image/jpeg" });
    try {
      if (navigator.canShare && !navigator.canShare({ files: [file] })) throw new Error("cannot");
      await navigator.share({ files: [file] });
    } catch {
      // やめた・共有できない：そのまま
    }
  });
  cover?.addEventListener("click", async () => {
    const work = list[index];
    try {
      await api.store.setAlbumCover?.(api.coverAlbum.albumId, work.workId);
      cover.textContent = "表紙にしました ✓";
      api.onCover?.();
    } catch {
      cover.textContent = "表紙にできませんでした";
    }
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
    try {
      // 聖地巡礼の写真：写さずに「お気に入り」の印だけを覚える
      const work = list[index].virtual
        ? (api.updateSeichiRefs(list[index].seichiPhoto.photoId ? [list[index].seichiPhoto.photoId] : [], { favorite: !list[index].favorite }), { ...list[index], favorite: !list[index].favorite })
        : await api.store.updateWork(list[index].workId, { favorite: !list[index].favorite });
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
  // 【v473 back 本人の依頼 §8】後ろの画面の固定（js/scrollLock.js）を、ここですぐ外す。
  //   前は固定を外すのが「body の子の変化を見る仕組み（MutationObserver）」の番＝このあとだった。［くわしく・編集］［この写真を飾る］では、
  //   閉じた直後に次の画面へ進んで一番上へ動かす（push の scrollTo(0, 0)）が、そのあとで固定が外れて、アルバムで見ていた位置（例 1400）へ
  //   動かし直していた。作品のページは短いので一番下（iPhone 15・Pixel 7 の試験で 64）から開いた（Chromium・WebKit の両方。アプリの作りの問題）。
  //   すぐ外せば、アルバムの位置へ一度戻してから次の画面へ進むので、次の画面は一番上から開き、［戻る］の控え（アルバムの位置）も同じ。
  //   ほかの重ね表示がまだ開いていれば固定したまま（syncScrollLockState は今の画面の状態から決める）
  syncScrollLockState();
  return true;
}
