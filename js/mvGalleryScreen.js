// 「MV ギャラリー」の画面（2026-12-24 v463 mvg11 新設。前の「MV メモリアル」のタブを置きかえた）。
// MV・公式動画図鑑（js/officialVideosScreen.js）の3つ目のタブの中身だけを作る。ギャラリーを初めて開いたときに import() で読む（起動・図鑑の最初を重くしない）。
//
// 【何のための画面か（ほかの2つのタブとの違い）】
//   曲から探す＝決まった曲の動画を探す／公演から探す＝公演ごとの映像を探す／MV ギャラリー＝サムネイルを眺めて好きな MV に出会う・今の再生回数を見る・
//   最近公開された公式動画と最近の再生記念を楽しむ（開くたびに中身が変わる）。
// 【形】（案 B を採った。比べた表は C:\EqualLove-ai-lab\v463\mvg11\NOTES.md）
//   上：最近公開された公式動画（横に流れる1列・数件）／その下：再生記念（最近のお祝いのカード。無ければ1行）／
//   中心：すべての MV（サムネイルの一覧。1つの選ぶ欄で絞り込み、もう1つで並び）。
//   ［すべて見る］［過去の再生記念］は、ギャラリーの中の画面（上の帯の［‹ ギャラリーへ］・端末の戻るで戻る）。
// 【カードを押すと】既存の曲のページ（その動画の所）へ。詳しい数（正確な再生回数・取得の日時）・公開日・収録作品・過去の再生記念・
//   Dance Practice・ライブ映像・FAN CAM・歌唱映像・メイキングは、曲のページで見る（同じ詳しい画面を作らない）。
// 【サムネイル】YouTube の公式の画像（i.ytimg.com）を img で出すだけ。保存しない（Service Worker も素通し）。loading="lazy"。
//   読めないとき（電波が無い・止められた・動画が無いと返る灰色の小さな画像）は、種類と曲名の札（図鑑の今の札と同じ考え）。
// 【しないこと】再生回数の順位・人気順・不人気順・メンバーの比べ・報酬。再生回数の履歴・伸び。取れていない数を 0・未達成と出すこと。
// 【v465 gal12 の変更（本人の依頼 2026-12-25【1】【2】。記録：C:\EqualLove-ai-lab\v465\gal12\NOTES.md）】
//   - 上の列は「音楽の動画」だけ（トーク・Topic の音源は［すべて見る］の種類の選ぶ欄で見る）・公開から1年以内・同じ企画は2本まで。
//     期間内に無ければ、無いと分かる案内（古い動画を最近に見せない）。
//   - 再生記念：最近60日の公式の発表が無いときは1行（「再生記念　27件を見る ›」）。あるときは、サムネイルの大きいお祝いのカード（ピンクの地）。
// 【v466 mvx13 の変更（本人の依頼 2026-12-25b【1】【2】A・B。記録：C:\EqualLove-ai-lab\v466\mvx13\NOTES.md）】
//   - お祝いのカードの大きさを1か所で変えられるようにした（下の MV_GALLERY_CELE_CARD_SIZE。今の見た目は "large" のまま変えていない）。
//   - 「すべての MV」の上に小さな「今日の MV」：MV 公開記念日（過去の同じ日に公開された MV）と、今日のおすすめ MV（日付で決まる1本）。
//     どちらも押すと曲のページのその MV（再生はそこで本人が押したときだけ。ここでは音も動画も読まない）。
import { getFavoriteSongIds } from "./favoriteSongs.js";
import { getOfficialVideoStatsState, formatMilestoneViews } from "./officialVideos.js";
import {
  MV_GALLERY_RECENT_MILESTONE_DAYS,
  MV_GALLERY_RECENT_PER_SERIES,
  parseMvGalleryTab,
  listMvGalleryCards,
  sortMvGalleryCards,
  filterMvGalleryCards,
  listMvGalleryFilterOptions,
  parseMvGalleryFilterValue,
  listRecentOfficialVideos,
  listRecentMusicStrip,
  listRecentVideoTypeOptions,
  officialVideoDatesFromStats,
  listRecentMvMilestones,
  listPastMvMilestones,
  describeMvGalleryViewCounts,
  formatGalleryDate,
  describeTodayMvs,
  listFavoriteGalleryVideos,
} from "./mvGalleryModel.js";
// 【v467 mvx14】動画ごとのお気に入り（端末の中の動画 ID だけ）
import { getFavoriteVideoIds } from "./favoriteVideos.js";
// 【v467 mvx14】推しの公式動画（絞り込みの選ぶ欄の中だけ。データはメンバーのページと同じ部品から）
import { listGalleryOshiMemberIds, buildGalleryOshiGuide, parseOshiFilterValue } from "./mvGalleryOshi.js";

// 【v466 mvx13】お祝いのカード（最近60日の公式の発表）の大きさ。**実機で大きすぎたときは、ここを変える**（1か所）。
//   "large"   ＝今の形（v465。スマホではサムネイルを横いっぱい・大きい字）。既定。
//   "medium"  ＝サムネイルを少し小さく（カードの幅の 72%・真ん中）・字も少し小さく。スマホで縦の長さが約15%短い（iPhone 15 で 379 → 318px）。
//   "compact" ＝スマホでもサムネイルと字を横に並べる（サムネイルは左に 4割ほど）。スマホで縦の長さが約半分（iPhone 15 で 379 → 160px）。
//   （測りは C:\EqualLove-ai-lab\v466\mvx13\NOTES.md §3。エミュレーション。iPad・横向きの広いカードは large と medium でほぼ同じ形・字だけ小さい）
//   数をもっと細かく変えたいときは css/mvGallery.css の「お祝いのカードの大きさ」の段の変数（--mvg-cele-…）を変える。
export const MV_GALLERY_CELE_CARD_SIZES = Object.freeze(["large", "medium", "compact"]);
// 【v467 mvx14】本人が比べた画像を見て compact を採った（2026-12-27）。large・medium は戻すとき・見比べのために残す
export const MV_GALLERY_CELE_CARD_SIZE = "compact";

// 大きさの名前（ctx.celeCardSize は、画面の確かめ・テストで3つの形を見比べるためだけ。ふだんは渡さない）
function celeCardSize(ctx) {
  return MV_GALLERY_CELE_CARD_SIZES.includes(ctx?.celeCardSize) ? ctx.celeCardSize : MV_GALLERY_CELE_CARD_SIZE;
}

// 【v467 mvx14】今日の MV で、MV 公開記念日が2本以上の日の並べ方（1本以下の日は、どれも同じ形）。比べた数は C:\EqualLove-ai-lab\v467\mvx14\NOTES.md §3
//   "rows"    ＝全部を縦に1行ずつ（v466 の形）
//   "compact" ＝全部を縦に、行を低く（サムネイルを小さく・説明を1行）
//   "strip"   ＝記念日を横に流す1列（次の行の端が見える）＋おすすめの1行
//   "fold"    ＝いちばん新しい記念日とおすすめの2行＋［ほかの MV 公開記念日（N本）を見る］（その場で開く）
export const MV_GALLERY_TODAY_LAYOUTS = Object.freeze(["rows", "compact", "strip", "fold"]);
export const MV_GALLERY_TODAY_LAYOUT = "fold";

function todayLayout(ctx) {
  return MV_GALLERY_TODAY_LAYOUTS.includes(ctx?.todayLayout) ? ctx.todayLayout : MV_GALLERY_TODAY_LAYOUT;
}

const STYLE_ID = "mv-gallery-style";
const YT_PLACEHOLDER_MAX_WIDTH = 120; // 動画が無いときに i.ytimg.com が返す灰色の画像の幅（mqdefault の本物は 320）
const RECENT_PAGE_SIZE = 30; // ［すべて見る］の画面で一度に出す本数（多くの画像を一度に作らない）
const STYLE_WAIT_MS = 1500;

// ---- CSS（初めて開いたときに1回だけ足す。届くまで待つ：見た目の無い画面を一瞬出さない） ----
const stylePromises = new WeakMap();
export function ensureMvGalleryStyles(doc = document, { timeoutMs = STYLE_WAIT_MS } = {}) {
  if (stylePromises.has(doc)) return stylePromises.get(doc);
  if (doc.getElementById(STYLE_ID)) {
    const present = Promise.resolve("present");
    stylePromises.set(doc, present);
    return present;
  }
  const link = doc.createElement("link");
  link.id = STYLE_ID;
  link.rel = "stylesheet";
  link.href = new URL("../css/mvGallery.css", import.meta.url).href;
  const promise = new Promise((resolve) => {
    const timer = setTimeout(() => resolve("timeout"), timeoutMs);
    const done = (result) => {
      clearTimeout(timer);
      resolve(result);
    };
    link.addEventListener("load", () => done("loaded"), { once: true });
    link.addEventListener("error", () => done("error"), { once: true });
  });
  stylePromises.set(doc, promise);
  doc.head.append(link);
  return promise;
}

// 図鑑が開くたびに作るギャラリーの状態。request は入口の引数（tab・section・minViews）
export function createMvGalleryState({ tab = "gallery", section = null, minViews = null } = {}) {
  const request = parseMvGalleryTab(tab, { section, minViews });
  // recentType：［すべて見る］の種類（最初は最初の列と同じ「音楽の動画」。MV_GALLERY_RECENT_TYPES）
  const state = { view: "top", filter: "all", order: "newest", recentShown: RECENT_PAGE_SIZE, recentType: "music", scrollTo: null };
  if (request.section === "recent") state.view = "recent";
  else if (request.section === "milestones") state.view = "milestones";
  else if (request.section === "all") state.scrollTo = "all";
  if (request.minViews) state.filter = `views:${request.minViews}`;
  return state;
}

// 曲名を「」で囲む（「部活中に目が合うなって思ってたんだ」のように、もとから「」のある名前はそのまま）
function quoteTitle(title) {
  const text = String(title ?? "");
  return /^「.*」$/.test(text) ? text : `「${text}」`;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

// ---- 描画 ----
// ctx：{ state（createMvGalleryState）, openTarget(target), changeView(view), playClickSound, thumbnailUrl(videoId), now(), isOnline(),
//        milestoneEntries（【v465】テスト・画面の確かめ用の作った再生記念。ふだんは渡さない＝公式の発表の記録） }
export function renderMvGallery(host, ctx) {
  const now = ctx.now ? ctx.now() : new Date();
  const view = ctx.state.view;
  const root = el("div", "mvg");
  root.dataset.view = view;
  if (view === "recent") root.append(renderRecentPage(ctx, now));
  else if (view === "milestones") root.append(renderMilestonesPage(ctx, now));
  else root.append(...renderTopView(ctx, now));
  host.replaceChildren(root);
  return root;
}

function renderTopView(ctx, now) {
  const parts = [renderRecentStrip(ctx, now), renderMilestoneSummary(ctx, now)];
  const today = renderTodayMvs(ctx, now);
  if (today) parts.push(today);
  parts.push(renderAllMvs(ctx, now));
  return parts;
}

// ---- 最近公開された公式動画（上の1列。【v465】音楽の動画・公開から1年以内・同じ企画は2本まで） ----
function renderRecentStrip(ctx, now) {
  const section = el("section", "mvg-sec mvg-sec--recent");
  section.dataset.gallerySection = "recent";
  const strip = listRecentMusicStrip({ now });
  const datesFromStats = officialVideoDatesFromStats();
  const head = el("div", "mvg-sec-head");
  head.append(el("h3", "mvg-sec-title", "最近公開された公式動画"));
  const more = el("button", "mvg-more", "すべて見る ›");
  more.type = "button";
  more.addEventListener("click", () => {
    ctx.playClickSound?.();
    ctx.changeView("recent");
  });
  head.append(more);
  section.append(head);
  if (!strip.videos.length) {
    section.dataset.recentState = datesFromStats ? "none" : "nodates";
    // 公開日を読めていないときは、MV のほかの種類の日が分からないので「無い」と言い切らない
    if (!datesFromStats) {
      section.append(el("p", "mvg-note", "公開日を読み込めていません（電波のある所で開き直すと読み直します）。"));
      return section;
    }
    // 期間内に音楽の動画が無い：古い動画を並べず、無いことと、いちばん新しい動画の日を書く
    const box = el("div", "mvg-note mvg-note--box mvg-recent-none");
    box.append(el("b", null, `最近1年に公開された音楽の公式動画はありません。`));
    if (strip.latest) box.append(el("span", null, `いちばん新しいのは${quoteTitle(strip.latest.title)}の${strip.latest.badges[strip.latest.badges.length - 1]}（${formatGalleryDate(strip.latest.publishedOn)} 公開）です。［すべて見る］で、前の動画を見られます。`));
    section.append(box);
    return section;
  }
  section.dataset.recentState = "list";
  section.append(el("p", "mvg-sec-sub", "音楽の動画を新しい順に（公開から1年以内）"));
  const list = el("ul", "mvg-strip");
  list.setAttribute("aria-label", "最近公開された音楽の公式動画（横に動かせます）");
  strip.videos.forEach((video) => list.append(buildRecentCard(video, ctx)));
  section.append(list);
  if (!datesFromStats) section.append(el("p", "mvg-note", "いまは公開日を読み込めていないため、MV だけを出しています。"));
  return section;
}

// ---- 再生記念（【v465】最近60日の公式の発表があれば大きいお祝いのカード。無ければコンパクトな1行だけ） ----
function milestoneOptions(ctx, now) {
  return ctx.milestoneEntries ? { now, entries: ctx.milestoneEntries } : { now };
}

function renderMilestoneSummary(ctx, now) {
  const section = el("section", "mvg-sec mvg-sec--cele");
  section.dataset.gallerySection = "milestones";
  const recent = listRecentMvMilestones(milestoneOptions(ctx, now));
  const past = listPastMvMilestones(milestoneOptions(ctx, now));
  section.dataset.celeMode = recent.length ? "recent" : "compact";
  if (recent.length) {
    const head = el("div", "mvg-sec-head");
    head.append(el("h3", "mvg-sec-title mvg-sec-title--cele", "お祝い　最近の再生記念"));
    section.append(head);
    const list = el("ul", "mvg-cele-list mvg-cele-list--hero");
    list.dataset.celeSize = celeCardSize(ctx); // 【v466】大きさ（MV_GALLERY_CELE_CARD_SIZE）
    recent.forEach((milestone) => list.append(buildMilestoneCard(milestone, ctx, { hero: true })));
    section.append(list);
  }
  // 過去の再生記念への入口（最近が無いときは、この1行だけ＝枠を大きくしない）。
  // 言葉は「再生記念」（27件のうち2件はライブ映像のお祝いなので「MV 再生記念」とは書かない）
  const label = recent.length ? "過去の再生記念" : "再生記念";
  const row = el("button", "mvg-cele-row");
  row.type = "button";
  const text = el("span", "mvg-cele-row-text");
  text.append(el("b", null, label));
  row.append(text, el("span", "mvg-cele-row-count", past.length ? `${past.length}件を見る ›` : "記録はまだありません ›"));
  row.setAttribute("aria-label", `${label}（公式の発表 ${past.length}件）を見る`);
  row.addEventListener("click", () => {
    ctx.playClickSound?.();
    ctx.changeView("milestones");
  });
  section.append(row);
  return section;
}

// ---- 【v466 mvx13】今日の MV（MV 公開記念日と、今日のおすすめ MV。小さな行だけ。無いものは出さない） ----
// 並び：公開記念日（新しい年から）→ 今日のおすすめ。おすすめが記念日の MV と同じ日は、おすすめの行を出さない（同じ MV を2回並べない）
// 【v467 mvx14】記念日が2本以上の日に、行が縦に何本も並んで「すべての MV」が遠くならないように、並べ方を選べるようにした（MV_GALLERY_TODAY_LAYOUT）
function renderTodayMvs(ctx, now) {
  // ctx.mvLedger：テストで作った台帳（記念日が何本もある日）を渡すときだけ。ふだんは渡さない
  const today = describeTodayMvs(ctx.mvLedger ? { now, ledger: ctx.mvLedger } : { now });
  if (!today.anniversaries.length && !today.pick) return null;
  const layout = todayLayout(ctx);
  const section = el("section", "mvg-sec mvg-sec--today");
  section.dataset.gallerySection = "today";
  section.dataset.todayLayout = layout;
  section.dataset.anniversaryCount = String(today.anniversaries.length);
  const [, month, day] = today.date.split("-").map(Number);
  const head = el("div", "mvg-sec-head");
  const title = el("h3", "mvg-sec-title", "今日の MV");
  title.append(el("small", "mvg-count", `${month}月${day}日`));
  head.append(title);
  section.append(head);
  const anniversaryRows = today.anniversaries.map((row) =>
    buildTodayRow(ctx, {
      kind: "anniversary",
      videoId: row.videoId,
      title: row.title,
      badge: "MV 公開記念日",
      line: `${row.yearsAgoLabel}（${formatGalleryDate(row.publishedOn)}）に公開`,
      label: `MV 公開記念日：${row.title}の MV は${row.yearsAgoLabel}、${formatGalleryDate(row.publishedOn)}に公開。曲のページで見る`,
      target: row.target,
    })
  );
  let pickRow = null;
  if (today.pick) {
    const pick = today.pick;
    pickRow = buildTodayRow(ctx, {
      kind: "pick",
      videoId: pick.videoId,
      title: pick.title,
      badge: "今日のおすすめ",
      line: pick.unavailable ? "YouTube で公開されていない可能性" : pick.publishedOn ? `${formatGalleryDate(pick.publishedOn)} 公開` : "",
      label: `今日のおすすめ MV：${pick.title}。曲のページで見る`,
      target: pick.target,
    });
  }
  const list = el("ul", "mvg-today-list");
  list.dataset.todayLayout = layout;
  const many = anniversaryRows.length >= 2;
  if (many && layout === "strip") {
    // 横に流す：記念日の行を横に並べ（次の行の端が見える幅）、おすすめは下の1行
    const item = el("li", "mvg-item mvg-today-strip-item");
    const strip = el("ul", "mvg-today-strip");
    strip.setAttribute("aria-label", `MV 公開記念日 ${anniversaryRows.length}本（横に動かせます）`);
    strip.append(...anniversaryRows);
    item.append(strip);
    list.append(item);
    if (pickRow) list.append(pickRow);
  } else if (many && layout === "fold") {
    // 畳む：いちばん新しい記念日の1行とおすすめだけ。ほかの記念日は［すべて見る］で、その場に開く（画面は移らない）
    list.append(anniversaryRows[0]);
    const rest = anniversaryRows.slice(1);
    const moreItem = el("li", "mvg-item mvg-today-more-item");
    const more = el("button", "mvg-today-more");
    more.type = "button";
    const restList = el("ul", "mvg-today-list mvg-today-rest");
    restList.id = "mvg-today-rest";
    restList.hidden = true;
    restList.append(...rest);
    more.setAttribute("aria-controls", restList.id);
    more.setAttribute("aria-expanded", "false");
    const moreLabel = () => (restList.hidden ? `ほかの MV 公開記念日（${rest.length}本）を見る ›` : "ほかの MV 公開記念日を閉じる");
    more.textContent = moreLabel();
    more.addEventListener("click", () => {
      ctx.playClickSound?.();
      restList.hidden = !restList.hidden;
      more.setAttribute("aria-expanded", String(!restList.hidden));
      more.textContent = moreLabel();
    });
    moreItem.append(more, restList);
    list.append(moreItem);
    if (pickRow) list.append(pickRow);
  } else {
    // rows（v466 の形）・compact（行を低く）：全部を縦に
    list.append(...anniversaryRows);
    if (pickRow) list.append(pickRow);
  }
  section.append(list);
  // 何で選んだかを短く（再生回数の多い順と思われないように。「人気」「順位」の言葉はギャラリーに出さない決まり）
  section.append(el("p", "mvg-sec-sub mvg-today-note", "おすすめは日付で毎日かわります（再生回数では選びません）。"));
  return section;
}

// 今日の MV の1行：小さなサムネイル・札・曲名・1行の説明。押すと曲のページのその MV（再生はしない）
function buildTodayRow(ctx, { kind, videoId, title, badge, line, label, target }) {
  const item = el("li", "mvg-item");
  const button = targetNode(target, "mvg-today-row");
  button.dataset.todayKind = kind;
  button.dataset.songId = target.songId;
  button.dataset.videoId = videoId;
  button.setAttribute("aria-label", label);
  button.append(buildThumb(videoId, { kindLabel: "MV", title }, ctx));
  const text = el("span", "mvg-today-text");
  text.append(el("span", `mvg-today-badge mvg-today-badge--${kind}`, badge));
  text.append(el("span", "mvg-today-title", title));
  if (line) text.append(el("span", "mvg-today-line", line));
  button.append(text, el("span", "mvg-today-chevron", "›"));
  bindTarget(button, target, ctx);
  item.append(button);
  return item;
}

// ---- すべての MV（ギャラリーの中心） ----
function renderAllMvs(ctx, now) {
  const section = el("section", "mvg-sec mvg-sec--all");
  section.dataset.gallerySection = "all";
  const favoriteSongIds = safeFavorites();
  const allCards = listMvGalleryCards({ now });
  const head = el("div", "mvg-sec-head");
  const title = el("h3", "mvg-sec-title", "すべての MV");
  head.append(title);
  section.append(head);

  // 絞り込み（1つの選ぶ欄）と並び。ボタンを増やさない
  const tools = el("div", "mvg-tools");
  const filterSelect = el("select", "mvg-select mvg-filter");
  filterSelect.setAttribute("aria-label", "MV を絞り込む");
  const groups = { main: null, views: el("optgroup"), work: el("optgroup") };
  groups.views.label = "再生回数（取得できた今の数）";
  groups.work.label = "シングル・アルバム";
  listMvGalleryFilterOptions(allCards, { favoriteSongIds, now }).forEach((option) => {
    const node = el("option", null, `${option.label}（${option.count}）`);
    node.value = option.value;
    (groups[option.group] ?? filterSelect).append(node);
  });
  // 【v467】お気に入りの動画（動画ごと）：「お気に入り曲」の次に1行（選ぶ欄の中だけ。上に欄を足さない）
  const favoriteVideos = listFavoriteGalleryVideos(ctx.favoriteVideoIds ?? safeFavoriteVideoIds());
  const favoriteSongOption = [...filterSelect.options].find((node) => node.value === "favorite");
  const favoriteVideoOption = el("option", null, `お気に入りの動画（${favoriteVideos.length}）`);
  favoriteVideoOption.value = "favorite-videos";
  if (favoriteSongOption) favoriteSongOption.after(favoriteVideoOption);
  else filterSelect.append(favoriteVideoOption);
  // 【v467】推しの公式動画：推しメンごとに1行（最推しが先）。推しがいなければ、登録の場所だけを知らせる（選べない行）
  const oshiGuides = new Map();
  (ctx.oshiMemberIds ?? safeOshiIds()).forEach((memberId) => {
    const guide = buildGalleryOshiGuide(memberId);
    if (guide) oshiGuides.set(memberId, guide);
  });
  const oshiGroup = el("optgroup");
  oshiGroup.label = "推しの公式動画";
  oshiGuides.forEach((guide) => {
    const node = el("option", null, `${guide.memberName}（${guide.count}）`);
    node.value = `oshi:${guide.memberId}`;
    oshiGroup.append(node);
  });
  if (!oshiGuides.size) {
    const hint = el("option", null, "推しメンを登録すると選べます（メンバーのページ）");
    hint.value = "oshi-hint";
    hint.disabled = true;
    oshiGroup.append(hint);
  }
  filterSelect.append(oshiGroup, groups.views, groups.work);
  filterSelect.value = ctx.state.filter;
  if (filterSelect.value !== ctx.state.filter) {
    ctx.state.filter = "all";
    filterSelect.value = "all";
  }
  const orderSelect = el("select", "mvg-select mvg-order");
  orderSelect.setAttribute("aria-label", "並び");
  [
    ["newest", "新しい順"],
    ["oldest", "古い順"],
  ].forEach(([value, label]) => {
    const node = el("option", null, label);
    node.value = value;
    orderSelect.append(node);
  });
  orderSelect.value = ctx.state.order;
  tools.append(filterSelect, orderSelect);
  section.append(tools);

  const stats = el("p", "mvg-stats");
  const notes = el("p", "mvg-note mvg-filter-note");
  const grid = el("ul", "mvg-grid");
  // 【v467】推しの絞り込みのときだけ：その人が中心の公式動画（MV の一覧の下。ふだんは空で隠す）
  const focusBox = el("div", "mvg-oshi-focus");
  focusBox.hidden = true;
  section.append(stats, notes, grid, focusBox);

  const update = () => {
    const oshiId = parseOshiFilterValue(ctx.state.filter);
    const oshiGuide = oshiId ? oshiGuides.get(oshiId) : null;
    focusBox.hidden = !oshiGuide;
    focusBox.replaceChildren();
    if (oshiGuide) {
      renderOshiFilter(ctx, { allCards, guide: oshiGuide, title, stats, notes, grid, focusBox, now });
      return;
    }
    if (ctx.state.filter === "favorite-videos") {
      renderFavoriteVideos(ctx, { allCards, videos: favoriteVideos, title, stats, notes, grid, now });
      return;
    }
    const filter = parseMvGalleryFilterValue(ctx.state.filter);
    const { cards, excludedNoCount } = filterMvGalleryCards(allCards, filter, { favoriteSongIds, now });
    const sorted = sortMvGalleryCards(cards, ctx.state.order);
    title.textContent = `すべての MV`;
    title.append(el("small", "mvg-count", `${sorted.length}本`));
    const counts = describeMvGalleryViewCounts(allCards, { now });
    stats.textContent = counts.text;
    stats.dataset.viewStatus = counts.status;
    const noteParts = [];
    if (filter.type === "views") {
      if (excludedNoCount > 0) noteParts.push(`再生回数を取得できていない ${excludedNoCount}本は含めていません。`);
      noteParts.push("再生回数は自動で取得した今の数で絞り込んでいます（順位ではありません）。");
    }
    notes.textContent = noteParts.join("");
    notes.hidden = noteParts.length === 0;
    if (!sorted.length) {
      grid.replaceChildren(el("li", "mvg-empty", emptyMessage(filter)));
      return;
    }
    grid.replaceChildren(...sorted.map((card) => buildMvCard(card, ctx)));
  };
  filterSelect.addEventListener("change", () => {
    ctx.playClickSound?.();
    ctx.state.filter = filterSelect.value;
    update();
  });
  orderSelect.addEventListener("change", () => {
    ctx.playClickSound?.();
    ctx.state.order = orderSelect.value;
    update();
  });
  update();
  return section;
}

// 【v467】推しの絞り込み：センター・ユニット・ソロの MV（札つき）と、その人が中心の公式動画
function renderOshiFilter(ctx, { allCards, guide, title, stats, notes, grid, focusBox, now }) {
  const cards = sortMvGalleryCards(
    allCards.filter((card) => guide.mvRoles.has(card.songId)),
    ctx.state.order
  );
  title.textContent = "すべての MV";
  title.append(el("small", "mvg-count", `${cards.length}本`));
  const counts = describeMvGalleryViewCounts(allCards, { now });
  stats.textContent = counts.text;
  stats.dataset.viewStatus = counts.status;
  notes.textContent = `${guide.memberName}のセンター曲・ユニット曲・ソロ曲の MV と、${guide.memberName}が中心の公式動画です（全員が出る動画は、ここには入れていません）。`;
  notes.hidden = false;
  grid.replaceChildren(...(cards.length ? cards.map((card) => buildMvCard(card, ctx, { roleTag: guide.mvRoles.get(card.songId) })) : [el("li", "mvg-empty", `${guide.memberName}のセンター曲・ユニット曲・ソロ曲の MV はありません。`)]));
  if (!guide.focusVideos.length) return;
  const head = el("h4", "mvg-month", `${guide.memberName}が中心の公式動画`);
  head.append(el("small", "mvg-count", `${guide.focusVideos.length}本`));
  const list = el("ul", "mvg-grid mvg-grid--recent");
  guide.focusVideos.forEach((entry) => list.append(buildOshiFocusCard(entry, ctx)));
  focusBox.append(head, list);
}

// その人が中心の動画のカード：サムネイル・種類の札・曲名・一緒に中心の人（少人数の映像）。押すと曲のページのその動画
function buildOshiFocusCard(entry, ctx) {
  const item = el("li", "mvg-item");
  const target = { songId: entry.song.id, focusVideoId: entry.video.id };
  const button = targetNode(target, "mvg-card mvg-card--recent");
  button.dataset.videoId = entry.video.id;
  button.dataset.songId = entry.song.id;
  const withText = entry.otherMembers.length ? `（${entry.otherMembers.join("・")}と）` : "";
  button.setAttribute("aria-label", `${entry.song.title}の${entry.kindLabel}${withText}。曲のページで見る`);
  button.append(buildThumb(entry.video.id, { kindLabel: entry.kindLabel, title: entry.song.title }, ctx));
  const text = el("span", "mvg-card-text");
  text.append(el("span", "mvg-card-kind", entry.kindLabel));
  text.append(el("span", "mvg-card-title", entry.song.title));
  if (withText) text.append(el("span", "mvg-card-date", withText));
  button.append(text);
  bindTarget(button, target, ctx);
  item.append(button);
  return item;
}

// 【v467】お気に入りの動画：MV の本編は「すべての MV」と同じカード（再生回数つき）、ほかの動画は種類の札つきのカード。新しく登録した順
function renderFavoriteVideos(ctx, { allCards, videos, title, stats, notes, grid, now }) {
  const cardById = new Map(allCards.map((card) => [card.videoId, card]));
  title.textContent = "すべての MV";
  title.append(el("small", "mvg-count", `${videos.length}本`));
  const counts = describeMvGalleryViewCounts(allCards, { now });
  stats.textContent = counts.text;
  stats.dataset.viewStatus = counts.status;
  notes.textContent = "お気に入りに入れた動画（新しく入れた順）。MV のほか、ライブ映像・FAN CAM なども入れられます（曲のページの動画の［☆ お気に入り］）。";
  notes.hidden = false;
  if (!videos.length) {
    grid.replaceChildren(el("li", "mvg-empty", "お気に入りの動画はまだありません。曲のページで、動画の［☆ お気に入り］を押すと、ここに出ます。"));
    return;
  }
  grid.replaceChildren(
    ...videos.map((video) => {
      const card = video.isMainMv ? cardById.get(video.videoId) : null;
      return card ? buildMvCard(card, ctx) : buildKindVideoCard(video, ctx);
    })
  );
}

// 種類の札つきの動画のカード（お気に入りの動画のうち、MV の本編でないもの）
function buildKindVideoCard(video, ctx) {
  const item = el("li", "mvg-item");
  const node = targetNode(video.target, "mvg-card mvg-card--recent");
  node.dataset.videoId = video.videoId;
  node.setAttribute("aria-label", `${video.title}の${video.kindLabel}${video.target.url ? "。YouTube で開く" : "。曲のページで見る"}`);
  node.append(buildThumb(video.videoId, { kindLabel: video.kindLabel, title: video.title }, ctx));
  const text = el("span", "mvg-card-text");
  text.append(el("span", "mvg-card-kind", video.kindLabel));
  text.append(el("span", "mvg-card-title", video.title));
  node.append(text);
  bindTarget(node, video.target, ctx);
  item.append(node);
  return item;
}

function safeFavoriteVideoIds() {
  try {
    return getFavoriteVideoIds();
  } catch {
    return [];
  }
}

function safeOshiIds() {
  try {
    return listGalleryOshiMemberIds();
  } catch {
    return [];
  }
}

function emptyMessage(filter) {
  if (filter.type === "favorite") return "お気に入りの曲の MV がありません（お気に入りは楽曲一覧で登録できます）。";
  if (filter.type === "views") {
    const state = getOfficialVideoStatsState().state;
    if (state !== "ready") return "再生回数を読み込めていないため、この絞り込みでは出せません。";
    return "あてはまる MV がありません。";
  }
  return "あてはまる MV がありません。";
}

function safeFavorites() {
  try {
    return getFavoriteSongIds();
  } catch {
    return [];
  }
}

// ---- ［すべて見る］：公開された公式動画（新しい順・月ごと。【v465】種類で絞り込める。最初は音楽の動画） ----
function renderRecentPage(ctx, now) {
  const page = el("section", "mvg-page mvg-page--recent");
  page.dataset.gallerySection = "recent";
  const datesFromStats = officialVideoDatesFromStats();
  const options = listRecentVideoTypeOptions({ now });
  if (!options.some((option) => option.value === ctx.state.recentType)) ctx.state.recentType = "music";
  const type = ctx.state.recentType;
  const videos = listRecentOfficialVideos({ type, now });
  page.dataset.recentType = type;
  const title = el("h3", "mvg-page-title", "公開された公式動画（新しい順）");
  title.append(el("small", "mvg-count", `${videos.length}本`));
  page.append(title);
  // 種類の選ぶ欄（ボタンを増やさない。押せる高さ 44px・文字 16px）
  const typeSelect = el("select", "mvg-select mvg-recent-type");
  typeSelect.setAttribute("aria-label", "動画の種類を選ぶ");
  options.forEach((option) => {
    const node = el("option", null, `${option.label}（${option.count}）`);
    node.value = option.value;
    typeSelect.append(node);
  });
  typeSelect.value = type;
  typeSelect.addEventListener("change", () => {
    ctx.playClickSound?.();
    ctx.state.recentType = typeSelect.value;
    ctx.state.recentShown = RECENT_PAGE_SIZE;
    const body = typeSelect.closest(".ovd-body");
    const keep = body?.scrollTop ?? null;
    renderMvGallery(page.closest(".mvg")?.parentElement ?? page.parentElement, ctx);
    if (body && keep !== null) body.scrollTop = keep;
    // 描き直した選ぶ欄に、指（キーボード）の位置を戻す
    body?.querySelector(".mvg-recent-type")?.focus({ preventScroll: true });
  });
  if (datesFromStats) {
    const tools = el("div", "mvg-tools");
    tools.append(typeSelect);
    page.append(tools);
  }
  const hiddenCount = options.filter((option) => option.value === "other" || option.value === "audio").reduce((sum, option) => sum + option.count, 0);
  let note = "";
  if (!datesFromStats) note = "いまは公開日を読み込めていないため、MV だけを出しています（電波のある所で開き直すと、ほかの種類も出ます）。";
  else if (type === "music")
    note = `MV・ライブ映像・Dance Practice・ダンス映像・FAN CAM・歌唱映像・メイキングを、公開日の新しい順に並べています。${hiddenCount ? `トーク・MV 解説などの「そのほか」と Topic の音源（${hiddenCount}本）は、上の選ぶ欄の「すべての種類」で見られます。` : ""}ギャラリーの最初の列は、公開から1年以内の動画を、同じ曲・同じ公演は${MV_GALLERY_RECENT_PER_SERIES}本までにして出しています。`;
  else if (type === "all") note = "図鑑のすべての公式動画（トーク・Topic の音源を含む）を、公開日の新しい順に並べています。";
  else if (type === "audio") note = "Topic の音源は、配信の音源から YouTube が自動で作る動画です（公式 MV ではありません）。";
  if (note) page.append(el("p", "mvg-note", note));
  const shown = Math.min(videos.length, ctx.state.recentShown);
  const body = el("div", "mvg-months");
  let month = null;
  let list = null;
  videos.slice(0, shown).forEach((video) => {
    const key = video.publishedOn.slice(0, 7);
    if (key !== month) {
      month = key;
      body.append(el("h4", "mvg-month", `${Number(key.slice(0, 4))}年${Number(key.slice(5, 7))}月`));
      list = el("ul", "mvg-grid mvg-grid--recent");
      body.append(list);
    }
    list.append(buildRecentCard(video, ctx));
  });
  if (!videos.length) body.append(el("p", "mvg-empty", "この種類の動画は、公開日の分かるものがありません。"));
  page.append(body);
  if (shown < videos.length) {
    const more = el("button", "mvg-more mvg-more--page", `続きを見る（残り ${videos.length - shown}本）`);
    more.type = "button";
    more.addEventListener("click", () => {
      ctx.playClickSound?.();
      ctx.state.recentShown += RECENT_PAGE_SIZE;
      const keep = more.closest(".ovd-body")?.scrollTop ?? null;
      renderMvGallery(page.closest(".mvg")?.parentElement ?? page.parentElement, ctx);
      const body2 = document.querySelector(".ovd-body");
      if (body2 && keep !== null) body2.scrollTop = keep;
    });
    page.append(more);
  }
  return page;
}

// ---- 再生記念（最近＋過去。発表の新しい順・年ごと） ----
function renderMilestonesPage(ctx, now) {
  const page = el("section", "mvg-page mvg-page--cele");
  page.dataset.gallerySection = "milestones";
  const recent = listRecentMvMilestones(milestoneOptions(ctx, now));
  const past = listPastMvMilestones(milestoneOptions(ctx, now));
  page.append(el("h3", "mvg-page-title", "再生記念"));
  page.append(el("p", "mvg-note", "公式（＝LOVE 公式 X・レーベルのお知らせ）が発表した節目だけです。日付は発表の日です（達成した日時ではありません）。"));
  if (recent.length) {
    // 最近の発表は、ギャラリーの最初の画面と同じ大きいお祝いのカード
    page.append(el("h4", "mvg-month", `最近の再生記念（発表から${MV_GALLERY_RECENT_MILESTONE_DAYS}日まで）`));
    const list = el("ul", "mvg-cele-list mvg-cele-list--hero");
    list.dataset.celeSize = celeCardSize(ctx); // 【v466】大きさは最初の画面と同じ
    recent.forEach((milestone) => list.append(buildMilestoneCard(milestone, ctx, { hero: true })));
    page.append(list);
  } else {
    // 【v465】最初の画面を1行にしたので、「最近の発表が無いこと」と最後の発表の日はここに書く
    const latest = past[0];
    page.append(el("p", "mvg-note mvg-note--box", `最近${MV_GALLERY_RECENT_MILESTONE_DAYS}日の公式の発表はありません。${latest ? `（最後の発表：${formatGalleryDate(latest.announcedOn)}）` : ""}`));
  }
  let year = null;
  let list = null;
  past.forEach((milestone) => {
    const key = milestone.announcedOn.slice(0, 4);
    if (key !== year) {
      year = key;
      page.append(el("h4", "mvg-month", `過去の再生記念・${Number(key)}年`));
      list = el("ul", "mvg-cele-list mvg-cele-list--past");
      page.append(list);
    }
    list.append(buildMilestoneCard(milestone, ctx, { past: true }));
  });
  return page;
}

// ---- カード ----

// サムネイル（16:9）。下に「種類・曲名」の札を敷き、画像が読めたら画像で隠す
function buildThumb(videoId, { kindLabel, title }, ctx) {
  const box = el("span", "mvg-thumb");
  const fallback = el("span", "mvg-thumb-fallback");
  fallback.setAttribute("aria-hidden", "true");
  fallback.append(el("span", "mvg-thumb-fallback-kind", kindLabel), el("span", "mvg-thumb-fallback-title", title));
  const img = el("img", "mvg-thumb-img");
  img.alt = "";
  img.width = 320;
  img.height = 180;
  img.loading = "lazy";
  img.decoding = "async";
  img.referrerPolicy = "no-referrer";
  img.dataset.videoId = videoId;
  img.addEventListener("load", () => box.classList.add(img.naturalWidth > YT_PLACEHOLDER_MAX_WIDTH ? "is-loaded" : "is-noimage"), { once: true });
  img.addEventListener("error", () => box.classList.add("is-noimage"), { once: true });
  img.src = ctx.thumbnailUrl ? ctx.thumbnailUrl(videoId) : `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;
  box.append(fallback, img);
  return box;
}

// 押すと行き先へ（曲のページのその動画／公演から探すのその動画／YouTube）
function bindTarget(node, target, ctx) {
  node.addEventListener("click", (event) => {
    if (target.url) return; // a 要素の YouTube へのリンク（そのまま開く）
    event.preventDefault();
    ctx.playClickSound?.();
    ctx.openTarget(target);
  });
}

function targetNode(target, className) {
  if (target.url) {
    const link = el("a", className);
    link.href = target.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    return link;
  }
  const button = el("button", className);
  button.type = "button";
  return button;
}

// すべての MV のカード：サムネイル・曲名・今の再生回数（約○万回。取れていなければ出さない）・公開日
function buildMvCard(card, ctx, { roleTag = null } = {}) {
  const item = el("li", "mvg-item");
  const button = targetNode({ songId: card.songId }, "mvg-card");
  button.dataset.songId = card.songId;
  button.dataset.videoId = card.videoId;
  const viewsLabel = card.viewsText ? `、再生回数${card.viewsText}` : "";
  button.setAttribute("aria-label", `${roleTag ? `${roleTag}・` : ""}${card.title}の MV${viewsLabel}。曲のページを開く`);
  button.append(buildThumb(card.videoId, { kindLabel: "MV", title: card.title }, ctx));
  const text = el("span", "mvg-card-text");
  // 【v467】推しの絞り込みのときだけ、その人の立ち位置の札（センター・W センター・ユニット曲・ソロ曲）
  if (roleTag) text.append(el("span", "mvg-card-kind mvg-card-role", roleTag));
  text.append(el("span", "mvg-card-title", card.title));
  if (card.viewsText) {
    const views = el("span", "mvg-card-views", card.viewsText);
    views.dataset.videoId = card.videoId;
    if (card.views.stale) {
      views.classList.add("is-stale");
      views.append(el("small", null, `（${formatGalleryDate(card.views.fetchedAt.slice(0, 10))}ごろの数）`));
    }
    text.append(views);
  } else if (card.unavailable) {
    text.append(el("span", "mvg-card-warn", "YouTube で公開されていない可能性"));
  }
  if (card.publishedOn) text.append(el("span", "mvg-card-date", `${formatGalleryDate(card.publishedOn)} 公開`));
  button.append(text);
  bindTarget(button, { songId: card.songId, focusVideoId: card.videoId }, ctx);
  item.append(button);
  return item;
}

// 最近公開のカード：サムネイル・曲名・種類・公開日
function buildRecentCard(video, ctx) {
  const item = el("li", "mvg-item");
  const node = targetNode(video.target, "mvg-card mvg-card--recent");
  node.dataset.videoId = video.videoId;
  node.dataset.kind = video.isTopicAudio ? "audio" : video.kind; // テストと確かめ用（音楽の動画だけが最初の列に出ているか）
  node.dataset.series = video.seriesKey;
  node.setAttribute("aria-label", `${video.title}の${video.kindLabel}（${formatGalleryDate(video.publishedOn)} 公開）${video.target.url ? "。YouTube で開く" : ""}`);
  node.append(buildThumb(video.videoId, { kindLabel: video.badges[video.badges.length - 1], title: video.title }, ctx));
  const text = el("span", "mvg-card-text");
  // 種類は、いちばん細かい札1つ（例「FAN CAM」「それでは聴いてください」）。全部を並べると小さなカードで2行になるため（全部は aria-label に）
  text.append(el("span", "mvg-card-kind", video.badges[video.badges.length - 1]));
  text.append(el("span", "mvg-card-title", video.title));
  text.append(el("span", "mvg-card-date", `${formatGalleryDate(video.publishedOn)} 公開`));
  node.append(text);
  bindTarget(node, video.target, ctx);
  item.append(node);
  return item;
}

// 再生記念のカード：その動画のサムネイル・曲名・お祝い（○万回再生 突破）・発表の日・発表へのリンク・曲のページ（その動画）への入口
// 【v465】hero：最近60日の公式の発表のときの大きいお祝いのカード（サムネイルを上に大きく・ピンクの地・白い字）。ふだんの一覧とは見た目を変える
function buildMilestoneCard(milestone, ctx, { past = false, hero = false } = {}) {
  const item = el("li", hero ? "mvg-cele mvg-cele--hero" : past ? "mvg-cele mvg-cele--past" : "mvg-cele");
  item.dataset.videoId = milestone.videoId;
  const main = targetNode(milestone.target, "mvg-cele-main");
  main.dataset.songId = milestone.songId;
  main.dataset.videoId = milestone.videoId;
  const what = `${milestone.kind === "live" ? "ライブ映像" : "MV"} ${milestone.viewsLabel}再生 突破`;
  main.setAttribute("aria-label", `${milestone.title}の${what}（${formatGalleryDate(milestone.announcedOn)} 公式の発表）。曲のページで見る`);
  main.append(buildThumb(milestone.videoId, { kindLabel: milestone.kind === "live" ? "ライブ映像" : "MV", title: milestone.title }, ctx));
  const text = el("span", "mvg-cele-text");
  text.append(el("span", "mvg-cele-badge", hero ? "お祝い・公式の発表" : past ? "再生記念" : "最近の再生記念"));
  text.append(el("b", "mvg-cele-views", what));
  text.append(el("span", "mvg-cele-title", milestone.title));
  text.append(el("span", "mvg-cele-date", `${formatGalleryDate(milestone.announcedOn)} 公式の発表`));
  main.append(text);
  bindTarget(main, milestone.target, ctx);
  const source = el("a", "mvg-cele-source", `発表を見る（${milestone.source.label}）`);
  source.href = milestone.source.url;
  source.target = "_blank";
  source.rel = "noopener noreferrer";
  item.append(main, source);
  return item;
}

// 節目の言い方（質問AI と画面で同じ）
export function describeMilestoneShort(milestone) {
  return `${milestone.kind === "live" ? "ライブ映像" : "MV"} ${formatMilestoneViews(milestone.views)}再生 突破`;
}
