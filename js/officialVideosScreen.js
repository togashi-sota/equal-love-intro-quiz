// 「MV・公式動画図鑑」の画面（2026-12-23 v460 mv9 新設）。図鑑を開いたときに初めて読み込む（js/officialVideosEntry.js の import()）。
//
// 【形】画面全体を覆うシート（.modal-overlay）。背景のページは js/scrollLock.js が止める（.modal-overlay を見ている）。
//   上の帯（題名・［‹ 一覧へ］・［×］）は position: sticky で、下まで動かしても見える。時計・ホームバーの分は安全領域の余白をとる。
//   端末の「戻る」は js/appHistory.js が「-close」で終わる ID のボタンを押す：曲のページでは［‹ 一覧へ］、一覧では［×］。
// 【見せ方】3つのタブ：曲から探す（発売順）／公演から探す（年の順）／MV ギャラリー（【v463 mvg11】前の「MV メモリアル」を置きかえた。
//   中身は js/mvGalleryScreen.js・js/mvGalleryModel.js・css/mvGallery.css で、ギャラリーを初めて開いたときに import() で読む。tab "memorial" は別名）。
//   曲のページ：公式 MV（再生回数と取得の日時）→ 種類ごとの動画。どれも YouTube へのリンクと、押したときだけ読み込む埋め込み（youtube-nocookie）。
// 【しないこと】再生回数の順の並び・順位・人気の札・点数。動画や音のダウンロード。
// 【v461 mvui10】動画のカードを作り直した（本人：「黒い再生ボタンが並んでいて、どの動画か分かりにくい」）。
//   サムネイルは YouTube の公式の画像を出すだけ（読めないときは種類と曲名の札）、種類の札・公演の日・メンバー・投稿元・公開日、
//   電波が無いときの案内、再生回数の読み込みのあとに画面ごと描き直さない（始めた再生が消えていた）。決まりの出どころは v461\mvui10\NOTES.md。
// 【v463 mvui11】再生できない動画の案内（埋め込みが止められている・日本から見られない・削除や非公開。毎日の自動の確認から）、
//   Topic の音源の「音源」の札、画面が切り替わったら閉じて再生を止める、押せる所を 44px に。調べた結果は v463\mvui11\NOTES.md。
import { SONGS } from "./data/songs.js";
import { OFFICIAL_VIDEOS_VERIFIED_ON } from "./data/officialVideos.js";
import { MV_MILESTONES_CHECKED_ON } from "./data/mvMilestones.js";
import {
  OFFICIAL_VIDEO_KINDS,
  officialVideosForSong,
  groupVideosByKind,
  officialVideoChannel,
  officialVideoShow,
  officialVideoBadges,
  officialVideoShowDateText,
  officialVideoPublishedOn,
  officialVideoFallbackTitle,
  memberNames,
  listSongsWithOfficialVideos,
  listShowsWithOfficialVideos,
  milestonesForSong,
  formatMilestoneViews,
  loadOfficialVideoStats,
  getOfficialVideoStatsState,
  describeStatsState,
  videoViewCount,
  mainMvVideoId,
  videoPlaybackLimit,
  describeVideoPlaybackLimit,
  officialVideoIsTopicAudio,
  describeVideoViewCount,
  formatFetchedAtJst,
  youtubeWatchUrl,
  youtubeEmbedUrl,
  officialVideoThumbnailUrl,
  countOfficialVideos,
  listAllOfficialVideos,
} from "./officialVideos.js";
import { registerPlaybackStopper, notifyPlaybackStarting } from "./playbackCoordinator.js";
// 【v467 mvx14】動画ごとのお気に入り（端末の中に動画 ID だけ。曲のお気に入りとは別）
import { isFavoriteVideo, toggleFavoriteVideo } from "./favoriteVideos.js";
// 【v463 pp11】注記の下に、このアプリのプライバシーポリシー（privacy.html の YouTube の段落）への入口を置く
import { buildPrivacyPolicyLink, PRIVACY_POLICY_YOUTUBE_URL } from "./privacyPolicyLink.js";

const STYLE_ID = "official-videos-style";
// 見た目の CSS を待つ長さの上限（電波が悪くても、これを過ぎたら開く。ふだんは数十ミリ秒で届く）
export const OFFICIAL_VIDEOS_STYLE_WAIT_MS = 1500;
const PLAYBACK_KEY = "officialVideos";
const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
// 【v465 info12】「トーク」（talk。「それでは聴いてください」など）を足した。前は「そのほか」に入っていた
const FILTER_KINDS = ["mv", "dance-practice", "dance", "live", "singing", "making", "talk", "other"];

let overlay = null;
let state = { tab: "songs", kind: null, query: "", songId: null, listScroll: 0, gallery: null, galleryRequest: null };
let options = {};
let lastFocus = null;
let stopperRegistered = false;
let networkListenersAdded = false;

// 【v460 レビュー S4】CSS を足すだけだと、初めて開いたときに見た目の無い画面が一瞬出ることがあった。
// CSS の load（か error・時間切れ）を待つ Promise を返す。結果：「loaded」「error」「timeout」「present」（前からあった）
const stylePromises = new WeakMap();
export function ensureOfficialVideosStyles(doc = document, { timeoutMs = OFFICIAL_VIDEOS_STYLE_WAIT_MS } = {}) {
  if (stylePromises.has(doc)) return stylePromises.get(doc);
  if (doc.getElementById(STYLE_ID)) {
    const present = Promise.resolve("present");
    stylePromises.set(doc, present);
    return present;
  }
  const link = doc.createElement("link");
  link.id = STYLE_ID;
  link.rel = "stylesheet";
  link.href = new URL("../css/officialVideos.css", import.meta.url).href;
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


// 電波が無いときの案内（再生を押したとき・読み込みが電波の無いまま終わったとき）
const OFFLINE_PLAY_MESSAGE = "電波が無いため、ここでは再生できません。電波のよい所で、下の［YouTube で開く］を押してください。";
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

function formatDate(ymd) {
  const match = String(ymd ?? "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? `${Number(match[1])}年${Number(match[2])}月${Number(match[3])}日` : "";
}

// 再生を止める：埋め込み（iframe）を外す。外すと YouTube の再生も音も止まる（一時停止ではなく、読み込んだ物ごと捨てる）
function stopEmbeds() {
  clearEmbedTimer();
  overlay?.querySelectorAll(".ovd-embed.is-playing, .ovd-embed.is-problem").forEach((holder) => resetEmbed(holder));
}

// 【v463 mvui11・依頼【8】】図鑑を開いている間にアプリの画面が切り替わったら（js/screens.js の showScreen が body の data-screen を変える）、
//   図鑑を閉じて再生を止める。図鑑はほかの画面の上に重なるシートなので、そのままだと新しい画面の上で動画が鳴り続ける
//   （例：通知・招待などから別の画面へ移ったとき）。画面の部品（screens.js）を読み込まずに済むよう、body の印の変化だけを見る。
//   開いている間だけ見る（閉じたら止める）。同じ画面の名前のままの書き直しでは閉じない
let screenObserver = null;
function watchScreenChange() {
  unwatchScreenChange();
  const body = document.body;
  if (typeof MutationObserver !== "function" || !body) return;
  const openedOn = body.dataset.screen ?? "";
  screenObserver = new MutationObserver(() => {
    if ((document.body.dataset.screen ?? "") !== openedOn) closeOfficialVideosPanel();
  });
  screenObserver.observe(body, { attributes: true, attributeFilter: ["data-screen"] });
}
function unwatchScreenChange() {
  screenObserver?.disconnect();
  screenObserver = null;
}

// ---- 開く・閉じる ----

// opts：{ songId（その曲のページを開く）, tab（"songs"｜"shows"｜"gallery"｜"memorial"＝gallery の別名｜"gallery:recent" など）, section・minViews（ギャラリーの中の行き先）,
//   playClickSound, playBackSound }。ギャラリーの行き先の決まりは C:\EqualLove-ai-lab\v463\mvg11\INTERFACE.md
// 中身はすぐ作るが、見せるのは CSS が届いてから（waitOfficialVideosPanelShown() で待てる）
let openToken = 0;
let stylesReady = false;
let shownPromise = Promise.resolve(null);
export function waitOfficialVideosPanelShown() {
  return shownPromise;
}

export function openOfficialVideosPanel(opts = {}) {
  options = opts;
  const styles = ensureOfficialVideosStyles();
  if (!stopperRegistered) {
    stopperRegistered = true;
    registerPlaybackStopper(PLAYBACK_KEY, () => stopEmbeds());
  }
  if (!overlay || !overlay.isConnected) buildOverlay(); // 外から画面ごと消された（テストなど）ときは作り直す
  lastFocus = document.activeElement;
  // 【v463 mvg11】"memorial"（v460〜v462 のお知らせ・質問AI のリンク）と "gallery:…" は MV ギャラリーのタブ。中の行き先はギャラリーの部品が読む
  const galleryTab = isGalleryTab(opts.tab);
  state = { tab: galleryTab ? "gallery" : opts.tab ?? "songs", kind: null, query: "", songId: opts.songId && SONG_BY_ID.has(opts.songId) ? opts.songId : null, listScroll: 0 };
  state.gallery = null; // ギャラリーの状態（表示の形・絞り込み・並び）。開くたびに作り直す（ギャラリーの部品を読んでから作る）
  state.galleryRequest = galleryTab ? { tab: opts.tab, section: opts.section ?? null, minViews: opts.minViews ?? null } : null;
  // 【v461 link10 の依頼】ライブ履歴・メンバーのページから開いたときの行き先（その動画・その公演）。ふちの色で示し、開いたときにそこへ送る。
  //   一覧へ戻る・タブを変えると消える（v461\link10\NOTES.md §3）
  state.focusVideoId = state.songId && opts.focusVideoId ? opts.focusVideoId : null;
  state.focusLiveId = state.tab === "shows" && opts.liveId ? opts.liveId : null;
  // 【v461 link10 の B-3】外（楽曲一覧・メンバーのページ・ライブ履歴）から曲のページを直接開いたときは、端末の「戻る」1回で図鑑を閉じて元の画面へ。
  //   画面の［‹ 一覧へ］はそのまま一覧へ戻る。一覧から選んで開いた曲のページは、今までどおり「戻る」で一覧へ
  state.directSongId = state.songId;
  // 【v463 統合・qa11 の指摘】開くたびの番号は、描く前に進める。描く中で控える番号（MV ギャラリーの後読みの待ち）と、
  //   見せるときの番号をそろえるため（前は描いた後に進めていたので、外から MV ギャラリーを直接開くと、その回の最初の1回だけ
  //   後読みが終わっても描かずに「読み込み中…」のまま止まっていた）
  const token = ++openToken;
  render();
  watchScreenChange();
  const show = () => {
    if (token !== openToken || !overlay) return null; // 待っている間に閉じられた・開き直された
    overlay.hidden = false;
    overlay.querySelector(".ovd-body").scrollTop = 0;
    overlay.querySelector("#ovd-close-button").focus({ preventScroll: true });
    overlay.querySelector(".ovd-body .is-focus")?.scrollIntoView({ block: "start" });
    // 再生回数（自動の取得）を読む（前に読めなかったときは、開くたびに読み直す）。
    // 【v461 mvui10】読めたら、再生回数・公開日・注意の行だけを入れ替える。前は画面ごと描き直していたため、
    //   読み込みの途中で再生を始めると埋め込みが消え、読みかけのサムネイルも読み直しになっていた
    loadOfficialVideoStats({ baseUrl: opts.baseUrl ?? "" }).then(() => {
      if (token === openToken && overlay && !overlay.hidden) refreshStatsLines();
    });
    return overlay;
  };
  if (stylesReady) shownPromise = Promise.resolve(show());
  else {
    shownPromise = styles.then(() => {
      stylesReady = true;
      return show();
    });
  }
  return overlay;
}

export function closeOfficialVideosPanel() {
  if (!overlay) return false;
  unwatchScreenChange();
  if (overlay.hidden) {
    // CSS を待っている間に閉じた：開くのをやめる
    const wasPending = openToken > 0 && !stylesReady;
    openToken += 1;
    return wasPending;
  }
  openToken += 1;
  stopEmbeds();
  overlay.hidden = true;
  lastFocus?.focus?.({ preventScroll: true });
  return true;
}

export function isOfficialVideosPanelOpen() {
  return Boolean(overlay && !overlay.hidden);
}

function buildOverlay() {
  overlay = el("div", "modal-overlay ovd-overlay");
  overlay.hidden = true;
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-labelledby", "ovd-title");
  const sheet = el("div", "ovd-sheet");
  const head = el("div", "ovd-head");
  // 端末の「戻る」で押されるよう、ID の終わりを -close にしている（js/appHistory.js）。曲のページでだけ見える
  const back = el("button", "ovd-back", "‹ 一覧へ");
  back.type = "button";
  back.id = "ovd-back-to-list-close";
  back.addEventListener("click", () => {
    options.playBackSound?.();
    stopEmbeds();
    // 【v463 mvg11】ギャラリーの中の画面（［すべて見る］・再生記念）からは、ギャラリーの最初へ
    if (isGallerySubView()) {
      state.gallery.view = "top";
      state.gallery.directView = false;
      render();
      overlay.querySelector(".ovd-body").scrollTop = state.gallery.topScroll ?? 0;
      return;
    }
    state.songId = null;
    state.focusVideoId = null;
    state.directSongId = null;
    render();
    overlay.querySelector(".ovd-body").scrollTop = state.listScroll;
  });
  const title = el("h2", "ovd-title", "MV・公式動画図鑑");
  title.id = "ovd-title";
  const close = el("button", "ovd-close", "×");
  close.type = "button";
  close.id = "ovd-close-button";
  close.setAttribute("aria-label", "MV・公式動画図鑑を閉じる");
  close.addEventListener("click", () => {
    options.playBackSound?.();
    closeOfficialVideosPanel();
  });
  head.append(back, title, close);
  // 電波が無いときの案内（上の帯のすぐ下。サムネイルと再生は出ないが、一覧・説明は端末の中のデータで見られる）
  const offline = el("p", "ovd-offline", "電波が無いため、サムネイルと動画の再生は出ません。曲・公演の一覧と説明は見られます。");
  offline.setAttribute("role", "status");
  offline.hidden = true;
  const body = el("div", "ovd-body");
  sheet.append(head, offline, body);
  // 電波の切り替わり（画面は1つを使い回すので、1回だけ付ける。開くたびに増やさない）
  if (!networkListenersAdded) {
    networkListenersAdded = true;
    globalThis.addEventListener?.("online", updateOfflineNotice);
    globalThis.addEventListener?.("offline", updateOfflineNotice);
  }
  overlay.append(sheet);
  overlay.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      if (!back.hidden) back.click(); // 曲のページ・ギャラリーの中の画面では［‹］と同じ
      else close.click();
    }
  });
  document.body.append(overlay);
}

// ---- 描画 ----

function isOnlineNow() {
  return options.isOnline ? options.isOnline() : globalThis.navigator?.onLine !== false;
}

function updateOfflineNotice() {
  const notice = overlay?.querySelector(".ovd-offline");
  if (notice) notice.hidden = isOnlineNow();
}

function render({ keepScroll = false } = {}) {
  // 描き直す前に再生を止める（タブの切り替えなどで中身を入れ替えると埋め込みは外れるが、読み込みの見張りも一緒に止める）
  stopEmbeds();
  updateOfflineNotice();
  const body = overlay.querySelector(".ovd-body");
  const scroll = body.scrollTop;
  body.replaceChildren(state.songId ? renderSongPage(state.songId) : renderTop());
  updateHead();
  if (keepScroll) body.scrollTop = scroll;
}

// 上の帯：［‹ 一覧へ］（曲のページ）・［‹ ギャラリーへ］（ギャラリーの中の画面）と題名
function updateHead() {
  const backButton = overlay.querySelector(".ovd-back");
  const gallerySub = isGallerySubView();
  backButton.hidden = !state.songId && !gallerySub;
  backButton.textContent = !state.songId && gallerySub ? "‹ ギャラリーへ" : "‹ 一覧へ";
  // 端末の「戻る」（js/appHistory.js）は ID が -close で終わるボタンを押す。直接開いた曲のページでは［‹ 一覧へ］をその対象から外し、［×］が押されるようにする
  //   【v463 mvg11】外（質問AI など）からギャラリーの中の画面を直接開いたときも同じ（戻る1回で閉じる）
  const direct = state.songId ? state.songId === state.directSongId : gallerySub && state.gallery.directView;
  backButton.id = direct ? "ovd-back-to-list" : "ovd-back-to-list-close";
  overlay.querySelector(".ovd-title").textContent = state.songId ? SONG_BY_ID.get(state.songId).title : "MV・公式動画図鑑";
}

function renderTop() {
  const wrap = el("div", "ovd-top");
  const counts = countOfficialVideos();
  // 【v469・本人の依頼【3】】いちばん上の説明を短く（本人の文のまま）。曲数・本数は今の登録データから数える（固定の数を書かない）。
  //   再生のしかた（押したときだけその場で再生）は見れば分かるので外した。規約の文・出典は下の注記（renderFootnote）にそのまま残す
  wrap.append(el("p", "ovd-lead", "＝LOVEの公式MV・ライブ・ダンス映像などを楽しめます。"));
  wrap.append(el("p", "ovd-lead-count", `${counts.songs}曲・${counts.total}本の公式動画`));
  const tabs = el("div", "ovd-tabs");
  tabs.setAttribute("role", "tablist");
  [
    ["songs", "曲から探す"],
    ["shows", "公演から探す"],
    ["gallery", "MVギャラリー"],
  ].forEach(([tab, label]) => {
    const button = el("button", "ovd-tab", label);
    button.type = "button";
    button.setAttribute("role", "tab");
    button.setAttribute("aria-selected", String(state.tab === tab));
    button.dataset.tab = tab;
    button.addEventListener("click", () => {
      options.playClickSound?.();
      state.tab = tab;
      state.focusLiveId = null;
      if (tab === "gallery" && state.gallery) {
        state.gallery.view = "top";
        state.gallery.directView = false;
      }
      render();
    });
    tabs.append(button);
  });
  wrap.append(tabs);
  if (state.tab === "shows") wrap.append(renderShows());
  else if (state.tab === "gallery") wrap.append(renderGalleryHost());
  else wrap.append(renderSongList());
  wrap.append(renderFootnote());
  return wrap;
}

function renderSongList() {
  const box = el("div", "ovd-songs");
  const tools = el("div", "ovd-tools");
  const search = el("input", "ovd-search");
  search.type = "search";
  search.placeholder = "曲名で絞り込む";
  search.setAttribute("aria-label", "曲名で絞り込む");
  search.value = state.query;
  const chips = el("div", "ovd-chips");
  chips.setAttribute("role", "group");
  chips.setAttribute("aria-label", "動画の種類で絞り込む");
  [null, ...FILTER_KINDS].forEach((kind) => {
    const chip = el("button", "ovd-chip", kind ? OFFICIAL_VIDEO_KINDS[kind].label : "すべて");
    chip.type = "button";
    chip.setAttribute("aria-pressed", String(state.kind === kind));
    chip.addEventListener("click", () => {
      options.playClickSound?.();
      state.kind = kind;
      list.replaceChildren(...buildSongRows());
      chips.querySelectorAll(".ovd-chip").forEach((other) => other.setAttribute("aria-pressed", String(other === chip)));
    });
    chips.append(chip);
  });
  tools.append(search, chips);
  const list = el("ul", "ovd-song-list");
  search.addEventListener("input", () => {
    state.query = search.value;
    list.replaceChildren(...buildSongRows());
  });
  list.append(...buildSongRows());
  box.append(tools, list);
  return box;
}

function normalizeForSearch(text) {
  return String(text ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
    .replace(/[\s・、。！!？?「」『』"”“]/g, "");
}

function buildSongRows() {
  const query = normalizeForSearch(state.query);
  const rows = listSongsWithOfficialVideos({ kind: state.kind })
    .filter(({ song }) => !query || normalizeForSearch(song.title).includes(query) || normalizeForSearch(song.searchReading).includes(query))
    .map(({ song, videos }) => {
      const item = el("li", "ovd-song-row");
      const button = el("button", "ovd-song-button");
      button.type = "button";
      button.dataset.songId = song.id;
      const text = el("span", "ovd-song-text");
      text.append(el("b", "ovd-song-title", song.title));
      const byKind = groupVideosByKind(videos).map((group) => `${group.label} ${group.videos.length}`);
      text.append(el("small", "ovd-song-sub", `${song.single ?? ""}${song.single ? "・" : ""}${byKind.join("・")}`));
      button.append(text, el("span", "ovd-arrow", "›"));
      button.setAttribute("aria-label", `${song.title}の公式動画（${videos.length}本）`);
      button.addEventListener("click", () => {
        options.playClickSound?.();
        state.listScroll = overlay.querySelector(".ovd-body").scrollTop;
        state.songId = song.id;
        render();
        overlay.querySelector(".ovd-body").scrollTop = 0;
      });
      item.append(button);
      return item;
    });
  if (rows.length === 0) {
    const empty = el("li", "ovd-empty", "あてはまる曲がありません");
    return [empty];
  }
  return rows;
}

function renderShows() {
  const box = el("div", "ovd-shows");
  box.append(el("p", "ovd-note", "公演ごとの公式のライブ映像です。「公演のダイジェスト」は公演全体の紹介で、1曲だけの映像ではありません。"));
  listShowsWithOfficialVideos()
    .slice()
    .reverse() // 新しい公演から
    .forEach(({ show, videos }) => {
      const card = el("section", "ovd-show");
      if (state.focusLiveId && show.liveId === state.focusLiveId) card.classList.add("is-focus");
      card.append(el("h3", "ovd-show-title", show.name));
      const list = el("ul", "ovd-video-list");
      videos.forEach((video) => list.append(buildVideoItem(video, { forSongId: null, showSongTitle: true })));
      card.append(list);
      box.append(card);
    });
  return box;
}

// ---- MV ギャラリー（【v463 mvg11】前の MV メモリアルのタブ） ----
// 中身は js/mvGalleryScreen.js（画面）と js/mvGalleryModel.js（データの計算）。初めてタブを開いたときに import() で読む。
// ここは「読む・置く・行き先へ送る」だけ（再生の枠・案内には触らない）
let galleryModule = null;
let galleryPromise = null;

function isGalleryTab(tab) {
  return tab === "memorial" || /^gallery(:|$)/.test(String(tab ?? ""));
}

function isGallerySubView() {
  return !state.songId && state.tab === "gallery" && Boolean(state.gallery) && state.gallery.view !== "top";
}

// テスト用：ギャラリーの部品を読み終えるのを待つ（読んでいなければ null）
export function waitOfficialVideosGallery() {
  return galleryPromise ?? Promise.resolve(null);
}

function loadGalleryModule() {
  if (!galleryPromise) {
    galleryPromise = (options.loadGallery ?? (() => import("./mvGalleryScreen.js")))()
      .then(async (module) => {
        await module.ensureMvGalleryStyles();
        galleryModule = module;
        return module;
      })
      .catch((error) => {
        galleryPromise = null; // 次に開いたとき、もう一度読む
        throw error;
      });
  }
  return galleryPromise;
}

function renderGalleryHost() {
  const host = el("div", "ovd-gallery-host");
  if (galleryModule) {
    drawGallery(host);
    return host;
  }
  host.append(el("p", "ovd-note", "MV ギャラリーを読み込み中…"));
  const token = openToken;
  loadGalleryModule()
    .then(() => {
      if (!host.isConnected || token !== openToken) return;
      drawGallery(host);
      updateHead();
    })
    .catch(() => {
      if (host.isConnected) host.replaceChildren(el("p", "ovd-note", "MV ギャラリーを読み込めませんでした。電波のよい所で、もう一度開いてください。"));
    });
  return host;
}

function drawGallery(host) {
  if (!state.gallery) {
    state.gallery = galleryModule.createMvGalleryState(state.galleryRequest ?? {});
    state.gallery.directView = state.gallery.view !== "top"; // 外から中の画面を直接開いた（端末の戻る1回で閉じる）
  }
  galleryModule.renderMvGallery(host, {
    state: state.gallery,
    openTarget: openGalleryTarget,
    changeView: changeGalleryView,
    playClickSound: options.playClickSound,
    thumbnailUrl: options.thumbnailUrl ?? null,
    isOnline: isOnlineNow,
  });
  // 入口で「すべての MV」を頼まれたときは、そこまで送る（図鑑が見えてから）
  if (state.gallery.scrollTo) {
    const section = state.gallery.scrollTo;
    state.gallery.scrollTo = null;
    shownPromise.then(() => host.querySelector(`[data-gallery-section="${section}"]`)?.scrollIntoView({ block: "start" }));
  }
}

// ギャラリーの中の画面へ（［すべて見る］・再生記念）。戻ったときのために、最初の画面の位置を覚える
function changeGalleryView(view) {
  const body = overlay.querySelector(".ovd-body");
  if (state.gallery.view === "top") state.gallery.topScroll = body.scrollTop;
  state.gallery.view = view;
  state.gallery.directView = false;
  render();
  body.scrollTop = 0;
}

// ギャラリーのカードの行き先：曲のページのその動画／公演から探すのその動画（曲につながない公演の映像）
function openGalleryTarget(target) {
  const body = overlay.querySelector(".ovd-body");
  if (target?.songId && SONG_BY_ID.has(target.songId)) {
    state.listScroll = body.scrollTop;
    state.songId = target.songId;
    state.focusVideoId = target.focusVideoId ?? null;
    render();
    body.scrollTop = 0;
    // いちばん上の動画（公式 MV）なら送らない（上の「収録作品・発売日」の行が隠れないように）
    const focus = overlay.querySelector(".ovd-body .ovd-video.is-focus");
    if (focus && focus !== overlay.querySelector(".ovd-body .ovd-video")) focus.scrollIntoView({ block: "start" });
    return;
  }
  if (target?.tab === "shows") {
    state.tab = "shows";
    state.focusLiveId = null;
    render();
    body.scrollTop = 0;
    const item = [...overlay.querySelectorAll(".ovd-show .ovd-video")].find((node) => node.dataset.videoId === target.focusVideoId);
    item?.classList.add("is-focus");
    item?.scrollIntoView({ block: "start" });
  }
}

// 再生回数を読み終えたら、ギャラリーの数・公開日を入れ替える（ギャラリーに再生の枠は無いので、位置を保って描き直す）
function refreshGallery() {
  const host = overlay.querySelector(".ovd-gallery-host");
  if (!host || !galleryModule || !state.gallery) return;
  const body = overlay.querySelector(".ovd-body");
  const scroll = body.scrollTop;
  drawGallery(host);
  body.scrollTop = scroll;
}

function buildMilestoneList(milestones) {
  const list = el("ul", "ovd-milestones");
  milestones.forEach((entry) => {
    const row = el("li", "ovd-milestone");
    row.append(el("b", "ovd-milestone-views", `${formatMilestoneViews(entry.views)}再生${entry.kind === "live" ? "（ライブ映像）" : ""}`));
    row.append(el("span", "ovd-milestone-date", `${formatDate(entry.announcedOn)} 発表`));
    const source = el("a", "ovd-milestone-source", entry.source.label);
    source.href = entry.source.url;
    source.target = "_blank";
    source.rel = "noopener noreferrer";
    row.append(source);
    list.append(row);
  });
  return list;
}

function renderSongPage(songId) {
  const song = SONG_BY_ID.get(songId);
  const page = el("div", "ovd-song-page");
  const meta = [song.single, song.releaseDate ? `${formatDate(song.releaseDate)}発売` : null].filter(Boolean).join("・");
  if (meta) page.append(el("p", "ovd-song-meta", meta));
  const videos = officialVideosForSong(songId);
  const groups = groupVideosByKind(videos);
  // 種類の目次（押すとその見出しへ）
  if (groups.length > 1) {
    const toc = el("div", "ovd-toc");
    groups.forEach((group) => {
      const jump = el("button", "ovd-chip", `${group.label} ${group.videos.length}`);
      jump.type = "button";
      jump.addEventListener("click", () => page.querySelector(`[data-kind-section="${group.kind}"]`)?.scrollIntoView({ block: "start", behavior: "smooth" }));
      toc.append(jump);
    });
    page.append(toc);
  }
  groups.forEach((group) => {
    const section = el("section", "ovd-kind");
    section.dataset.kindSection = group.kind;
    section.append(el("h3", "ovd-kind-title", group.label));
    const list = el("ul", "ovd-video-list");
    group.videos.forEach((video) => list.append(buildVideoItem(video, { forSongId: songId })));
    section.append(list);
    page.append(section);
  });
  const milestones = milestonesForSong(songId);
  if (milestones.length) {
    const memorial = el("section", "ovd-kind ovd-kind--memorial");
    // 【v463 mvg11】前の「MVメモリアル」。最近の再生記念は MV ギャラリーに出し、曲のページでは全部の記録を「過去の再生記念」として見られる
    memorial.append(el("h3", "ovd-kind-title", "過去の再生記念（公式の発表）"));
    memorial.append(buildMilestoneList(milestones));
    page.append(memorial);
  }
  if (!mainMvVideoId(songId)) page.append(el("p", "ovd-note", "この曲の公式 MV は、公式チャンネルにありません（確かめられた公式の動画だけを載せています）。"));
  page.append(renderFootnote());
  return page;
}

// 動画1本のカード（v461 mvui10 で作り直し）
// 【サムネイル】YouTube の公式のサムネイル（i.ytimg.com）を img で出すだけ。保存・加工・再配布はしない（Service Worker も i.ytimg.com を入れない：sw.js は自分のサイトの物だけを保存する）。
//   幅と高さを決めて置く（読み込みの前後で画面が動かない）。loading="lazy" で、見える所に来たものだけ読む。
//   読めない（電波が無い・止められた・動画が無いと YouTube の小さな灰色の画像が返る）ときは、種類と曲名の文字の札に切り替える。
// 【再生】サムネイルを押したときだけ youtube-nocookie の埋め込みを作る。再生の枠は 200px 以上（YouTube API の決まり）。
//   電波が無いときは埋め込みを作らず案内を出す。どんなときも［YouTube で開く］が下にある（埋め込みできない動画・読み込みの失敗の逃げ道）。
// 【札】種類（MV／Dance Practice／ダンス映像／…）＋細かい形（FAN CAM など）。ライブ映像は公演名と開催日、メンバー中心の映像はメンバー名。
//   投稿元のチャンネル名と「YouTube」をいつも出す（YouTube が出どころだと分かるように：YouTube API の開発者ポリシー III.F.2）。
const YT_PLACEHOLDER_MAX_WIDTH = 120; // 動画が無いときに i.ytimg.com が返す灰色の画像の幅（mqdefault の本物は 320）
export const OFFICIAL_VIDEOS_EMBED_TIMEOUT_MS = 15000;
const GENERIC_LIVE_LABEL = /^ライブ映像（この曲）$/;

function buildVideoItem(video, { forSongId, showSongTitle = false }) {
  const item = el("li", "ovd-video");
  item.dataset.videoId = video.id;
  if (forSongId && state.focusVideoId === video.id) item.classList.add("is-focus");
  const badges = officialVideoBadges(video);
  const embed = el("div", "ovd-embed");
  const thumb = el("button", "ovd-thumb");
  thumb.type = "button";
  thumb.setAttribute("aria-label", `${officialVideoFallbackTitle(video)}の${video.label}を、ここで再生する（YouTube）`);
  // 読めなかったときの札（はじめから下に敷いておき、画像が読めたら画像で隠れる）。種類はいちばん細かい札（例「FAN CAM」）1つだけ（小さな枠で1行に収める）
  const fallback = el("span", "ovd-thumb-fallback");
  fallback.setAttribute("aria-hidden", "true");
  fallback.append(el("span", "ovd-thumb-fallback-kind", badges[badges.length - 1]), el("span", "ovd-thumb-fallback-title", officialVideoFallbackTitle(video)));
  const img = el("img", "ovd-thumb-img");
  img.alt = "";
  img.width = 320;
  img.height = 180;
  img.loading = "lazy";
  img.decoding = "async";
  img.referrerPolicy = "no-referrer";
  img.addEventListener("load", () => thumb.classList.add(img.naturalWidth > YT_PLACEHOLDER_MAX_WIDTH ? "is-loaded" : "is-noimage"), { once: true });
  img.addEventListener("error", () => thumb.classList.add("is-noimage"), { once: true });
  img.src = thumbnailUrl(video.id);
  thumb.append(fallback, img, el("span", "ovd-play", "▶ 再生"));
  thumb.addEventListener("click", () => playInline(embed, video));
  embed.append(thumb);

  const text = el("div", "ovd-video-text");
  const badgeRow = el("span", "ovd-badges");
  // 【v463 mvui11】Topic の音源は「音源」の札（色も MV と変える）
  const audioClass = officialVideoIsTopicAudio(video) ? " ovd-badge--audio" : "";
  badges.forEach((label, index) => badgeRow.append(el("span", index === 0 ? `ovd-badge${audioClass}` : "ovd-badge ovd-badge--sub", label)));
  text.append(badgeRow);
  // 題名の行。ライブ映像の短い名前が「ライブ映像（この曲）」だけのときは、札と同じ言葉を繰り返さず、
  //   曲のページでは公演名を、公演から探すでは曲名を題名にする（データの名前は変えない。見せ方だけ）
  const show = officialVideoShow(video);
  const genericLabel = GENERIC_LIVE_LABEL.test(video.label);
  const songTitles = showSongTitle ? video.songIds.map((id) => SONG_BY_ID.get(id)?.title).filter(Boolean).join("・") : "";
  let titleLine = video.label;
  if (showSongTitle && songTitles) titleLine = genericLabel ? songTitles : `${songTitles}（${video.label}）`;
  else if (genericLabel && show) titleLine = show.name;
  text.append(el("b", "ovd-video-label", video.scope === "digest" ? `${video.label}（曲ごとの映像ではありません）` : titleLine));
  // 公演（ライブ映像・公演の映像）：公演名・会場・開催日
  if (show && !showSongTitle && titleLine !== show.name) text.append(el("span", "ovd-video-desc ovd-video-show", show.name));
  if (video.venue) text.append(el("span", "ovd-video-desc", video.venue));
  const dateText = ["live", "concert"].includes(video.kind) ? officialVideoShowDateText(video) : "";
  if (dateText) text.append(el("span", "ovd-video-desc ovd-video-showdate", dateText));
  // 数曲の映像：ほかの曲
  const others = describeOtherSongs(video, forSongId);
  if (others && !showSongTitle) text.append(el("span", "ovd-video-desc", others));
  // メンバーが中心の映像（FAN CAM・Dance Focus・ソロ Ver. など）
  const members = memberNames(video.memberIds);
  if (members.length) text.append(el("span", "ovd-video-members", `メンバー：${members.join("・")}`));
  // 投稿元・公開日
  const channel = officialVideoChannel(video);
  text.append(el("span", "ovd-video-channel", `投稿：${channel ? channel.name : "公式の音源（YouTube）"}${channel ? "（YouTube）" : ""}`));
  const published = officialVideoPublishedOn(video);
  if (published) text.append(el("span", "ovd-video-date", `公開：${formatDate(published.date)}`));
  // 再生回数の行の置き場所（中身の決まりは wf10 の係：取得の日時・失敗で 0 と出さない など。この係は中身を変えない）
  if (video.isMainMv) {
    const slot = el("span", "ovd-views-slot");
    slot.append(buildViewCountLine(video.id));
    text.append(slot);
  }
  // 【v463 mvui11】ここで再生できない理由（埋め込みが止められている・日本から見られない・公開されていない）。毎日の自動の確認から
  const limitNote = cardLimitNote(video);
  if (limitNote) text.append(el("span", "ovd-video-warn", limitNote));
  const link = el("a", "ovd-open", "YouTube で開く");
  link.href = youtubeWatchUrl(video.id);
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.addEventListener("click", () => {
    stopEmbeds();
    notifyPlaybackStarting(PLAYBACK_KEY);
  });
  // 【v467 mvx14】［☆ お気に入り］：この動画だけを覚える（ギャラリーの「お気に入りの動画」で見られる）。YouTube へは何も送らない
  const actions = el("span", "ovd-video-actions");
  actions.append(link, buildFavoriteVideoButton(video));
  text.append(actions);
  item.append(embed, text);
  return item;
}

// 動画のお気に入りの切り替え（押した状態を aria-pressed で伝える）
function buildFavoriteVideoButton(video) {
  const button = el("button", "ovd-fav");
  button.type = "button";
  button.dataset.videoId = video.id;
  const name = `${officialVideoFallbackTitle(video)}の${video.label}`;
  const paint = (on) => {
    button.textContent = on ? "★ お気に入り" : "☆ お気に入り";
    button.setAttribute("aria-pressed", String(on));
    button.setAttribute("aria-label", on ? `${name}をお気に入りの動画から外す` : `${name}をお気に入りの動画に入れる`);
  };
  paint(isFavoriteVideo(video.id));
  button.addEventListener("click", () => {
    options.playClickSound?.();
    paint(toggleFavoriteVideo(video.id));
  });
  return button;
}

// カードに添える「ここで再生できない理由」の1行（無ければ null）
// 【v461 wf10】本編の MV の「公開されていません」は再生回数の行で言うので、ここでは出さない（同じことを2回出さない）
function cardLimitNote(video) {
  const limit = videoPlaybackLimit(video.id);
  if (!limit || (limit.reason === "unavailable" && video.isMainMv)) return null;
  return describeVideoPlaybackLimit(limit)?.card ?? null;
}

// 【v461 wf10】言葉の決まりは officialVideos.js の describeVideoViewCount（0回と出さない・取得の日時・古い数字・見られない動画・オフライン）
// 数曲・メドレーの映像の「ほかの曲：…」（公演名・会場は別の行に出すので、ここでは曲だけ）
function describeOtherSongs(video, forSongId) {
  if (video.scope !== "multi" && video.scope !== "medley") return "";
  const others = video.songIds.filter((id) => id !== forSongId).map((id) => SONG_BY_ID.get(id)?.title).filter(Boolean);
  return others.length ? `${video.scope === "medley" ? "メドレー" : "ほかの曲"}：${others.join("・")}` : "";
}

function thumbnailUrl(videoId) {
  return options.thumbnailUrl ? options.thumbnailUrl(videoId) : officialVideoThumbnailUrl(videoId);
}

function buildViewCountLine(videoId) {
  const line = el("span", "ovd-views");
  const view = describeVideoViewCount(videoId);
  line.dataset.viewStatus = view.status;
  if (view.status === "fresh" || view.status === "stale") {
    line.append(el("b", null, view.text));
    line.append(el("small", null, view.note));
    if (view.status === "stale") line.classList.add("is-stale");
  } else {
    line.classList.add("is-pending");
    line.append(document.createTextNode(view.text));
    if (view.note) line.append(el("small", null, view.note));
  }
  return line;
}

// 押したときだけ埋め込みを読み込む（Cookie を使わない youtube-nocookie.com）。ほかの音は止める
// 電波が無いときは埋め込みを作らない（真っ白な枠を出さない）。読み込みが終わらないときは案内を重ねる
let embedTimer = null;
function playInline(holder, video) {
  options.playClickSound?.();
  stopEmbeds();
  notifyPlaybackStarting(PLAYBACK_KEY);
  if (!isOnlineNow()) {
    showEmbedProblem(holder, OFFLINE_PLAY_MESSAGE);
    return;
  }
  // 【v463 mvui11】毎日の自動の確認で「ここでは再生できない」と分かっている動画は、埋め込みを作らずに理由を出す
  //   （YouTube のプレーヤーの中の「再生できません」より先に、理由と［YouTube で開く］を案内する。外への通信も増えない）
  const limit = videoPlaybackLimit(video.id);
  if (limit) {
    showEmbedProblem(holder, describeVideoPlaybackLimit(limit).message);
    return;
  }
  const frame = document.createElement("iframe");
  frame.src = options.embedUrl ? options.embedUrl(video.id) : youtubeEmbedUrl(video.id);
  frame.title = `${video.label}（YouTube）`;
  frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
  frame.allowFullscreen = true;
  frame.referrerPolicy = "strict-origin-when-cross-origin";
  frame.addEventListener(
    "load",
    () => {
      clearEmbedTimer();
      // 【v463 mvui11】読み込みが電波の無いまま終わった（ブラウザの「つながりません」の画面になる）ときは、案内に切り替える
      if (frame.isConnected && !isOnlineNow()) showEmbedProblem(holder, OFFLINE_PLAY_MESSAGE);
    },
    { once: true }
  );
  holder.classList.add("is-playing");
  // 【v463 mvui11】再生中のカードは横いっぱい（CSS の :has を使えない古い端末でも 200px 以上の枠にする）
  holder.closest(".ovd-video")?.classList.add("is-embed-open");
  holder.append(frame);
  clearEmbedTimer();
  embedTimer = setTimeout(() => {
    embedTimer = null;
    if (frame.isConnected) showEmbedProblem(holder, "読み込めませんでした。下の［YouTube で開く］で見られます。", { keepFrame: true });
  }, options.embedTimeoutMs ?? OFFICIAL_VIDEOS_EMBED_TIMEOUT_MS);
}

function clearEmbedTimer() {
  if (embedTimer) clearTimeout(embedTimer);
  embedTimer = null;
}

// 再生できないときの案内（埋め込みの枠の中に出す）。［×］で閉じるとサムネイルに戻る
function showEmbedProblem(holder, message, { keepFrame = false } = {}) {
  if (!keepFrame) holder.querySelector("iframe")?.remove();
  holder.querySelector(".ovd-embed-problem")?.remove();
  holder.classList.add("is-problem");
  // 【v463 mvui11】案内も横いっぱいの枠に出す（前は SE などで 128px の細い列に長い案内が詰まっていた）
  holder.closest(".ovd-video")?.classList.add("is-embed-open");
  const box = el("div", "ovd-embed-problem");
  box.setAttribute("role", "status");
  box.append(el("p", null, message));
  const back = el("button", "ovd-embed-problem-close", "サムネイルに戻る");
  back.type = "button";
  back.addEventListener("click", () => resetEmbed(holder));
  box.append(back);
  holder.append(box);
}

function resetEmbed(holder) {
  holder.querySelector("iframe")?.remove();
  holder.querySelector(".ovd-embed-problem")?.remove();
  holder.classList.remove("is-playing", "is-problem");
  holder.closest(".ovd-video")?.classList.remove("is-embed-open");
}

// 自動の取得の分（再生回数・公開日・見られない動画の注意・下の説明）だけを入れ替える。カード・再生中の埋め込みはそのまま
// 【v467 mvx14】カードの下の行（［YouTube で開く］［☆ お気に入り］の並び）。字の行はこの前に入れる（.ovd-open は並びの中にあるので、text の直接の子ではない）
function actionsOf(item) {
  return item.querySelector(".ovd-video-text > .ovd-video-actions") ?? item.querySelector(".ovd-video-text > .ovd-open");
}

function refreshStatsLines() {
  overlay.querySelectorAll(".ovd-video").forEach((item) => {
    const video = videoById().get(item.dataset.videoId);
    if (!video) return;
    const slot = item.querySelector(".ovd-views-slot");
    slot?.replaceChildren(buildViewCountLine(video.id));
    const published = officialVideoPublishedOn(video);
    const text = item.querySelector(".ovd-video-text");
    let dateLine = item.querySelector(".ovd-video-date");
    if (published) {
      if (!dateLine) {
        dateLine = el("span", "ovd-video-date");
        text.insertBefore(dateLine, slot ?? actionsOf(item));
      }
      dateLine.textContent = `公開：${formatDate(published.date)}`;
    } else dateLine?.remove();
    let warn = item.querySelector(".ovd-video-warn");
    // 本編の MV の「公開されていません」は再生回数の行で言うので、ここでは出さない（v461 統合のレビュー R2：統計を読んだあとに2回出ていた）
    // 【v463 mvui11】埋め込みが止められている・日本から見られない動画の1行も、ここで入れ替える
    const note = cardLimitNote(video);
    if (note) {
      if (!warn) {
        warn = el("span", "ovd-video-warn");
        text.insertBefore(warn, actionsOf(item));
      }
      warn.textContent = note;
    } else warn?.remove();
  });
  overlay.querySelectorAll(".ovd-foot-stats").forEach((line) => (line.textContent = describeStatsState(getOfficialVideoStatsState())));
  if (state.tab === "gallery" && !state.songId) refreshGallery();
}

let videoByIdCache = null;
function videoById() {
  if (!videoByIdCache) videoByIdCache = new Map(listAllOfficialVideos().map((video) => [video.id, video]));
  return videoByIdCache;
}

function renderFootnote() {
  const foot = el("div", "ovd-foot");
  foot.append(el("p", "ovd-foot-stats", describeStatsState(getOfficialVideoStatsState())));
  foot.append(
    el(
      "p",
      null,
      `載せているのは、公式のチャンネルが投稿したと確かめた動画だけです（${formatDate(OFFICIAL_VIDEOS_VERIFIED_ON)}に確認。再生記念は${formatDate(MV_MILESTONES_CHECKED_ON)}に確認）。`
    )
  );
  const terms = el("p");
  const termsLink = el("a", null, "YouTube 利用規約");
  termsLink.href = "https://www.youtube.com/t/terms";
  termsLink.target = "_blank";
  termsLink.rel = "noopener noreferrer";
  const privacyLink = el("a", null, "Google プライバシー ポリシー");
  privacyLink.href = "https://policies.google.com/privacy";
  privacyLink.target = "_blank";
  privacyLink.rel = "noopener noreferrer";
  terms.append("再生回数・公開日は、YouTube API Services を使って自動で取得したものだけを出します（", termsLink, "・", privacyLink, "）。");
  foot.append(terms);
  // 【v463 pp11】YouTube API サービスの決まり III.A.1（使うと YouTube の利用規約に同意したことになる一文）と
  // III.A.2（このアプリのプライバシーポリシーをいつでも開ける所に置く）。入口は1行に分けて、押せる高さを取る（css/officialVideos.css の .ovd-foot-policy-link）
  foot.append(
    el("p", "ovd-foot-policy", "この図鑑の YouTube の機能（動画の再生・サムネイル・再生回数）を使うことで、YouTube の利用規約に同意したものとみなされます。集める情報と外への通信は、このアプリのプライバシーポリシーに書いています。")
  );
  foot.append(buildPrivacyPolicyLink({ className: "ovd-foot-policy-link", href: PRIVACY_POLICY_YOUTUBE_URL }));
  return foot;
}
