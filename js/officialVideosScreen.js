// 「MV・公式動画図鑑」の画面（2026-12-23 v460 mv9 新設）。図鑑を開いたときに初めて読み込む（js/officialVideosEntry.js の import()）。
//
// 【形】画面全体を覆うシート（.modal-overlay）。背景のページは js/scrollLock.js が止める（.modal-overlay を見ている）。
//   上の帯（題名・［‹ 一覧へ］・［×］）は position: sticky で、下まで動かしても見える。時計・ホームバーの分は安全領域の余白をとる。
//   端末の「戻る」は js/appHistory.js が「-close」で終わる ID のボタンを押す：曲のページでは［‹ 一覧へ］、一覧では［×］。
// 【見せ方】3つのタブ：曲から探す（発売順）／公演から探す（年の順）／MV メモリアル（公式が発表した節目）。
//   曲のページ：公式 MV（再生回数と取得の日時）→ 種類ごとの動画。どれも YouTube へのリンクと、押したときだけ読み込む埋め込み（youtube-nocookie）。
// 【しないこと】再生回数の順の並び・順位・人気の札・点数。動画や音のダウンロード。
import { SONGS } from "./data/songs.js";
import { OFFICIAL_VIDEOS_VERIFIED_ON } from "./data/officialVideos.js";
import { MV_MILESTONES_CHECKED_ON } from "./data/mvMilestones.js";
import {
  OFFICIAL_VIDEO_KINDS,
  officialVideosForSong,
  groupVideosByKind,
  describeOfficialVideo,
  officialVideoChannel,
  listSongsWithOfficialVideos,
  listShowsWithOfficialVideos,
  listMilestoneSongs,
  milestonesForSong,
  formatMilestoneViews,
  loadOfficialVideoStats,
  getOfficialVideoStatsState,
  describeStatsState,
  videoViewCount,
  videoPublishedOn,
  mainMvVideoId,
  isVideoReportedUnavailable,
  describeVideoViewCount,
  formatFetchedAtJst,
  youtubeWatchUrl,
  youtubeEmbedUrl,
  countOfficialVideos,
} from "./officialVideos.js";
import { registerPlaybackStopper, notifyPlaybackStarting } from "./playbackCoordinator.js";

const STYLE_ID = "official-videos-style";
// 見た目の CSS を待つ長さの上限（電波が悪くても、これを過ぎたら開く。ふだんは数十ミリ秒で届く）
export const OFFICIAL_VIDEOS_STYLE_WAIT_MS = 1500;
const PLAYBACK_KEY = "officialVideos";
const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
const FILTER_KINDS = ["mv", "dance-practice", "dance", "live", "singing", "making", "other"];

let overlay = null;
let state = { tab: "songs", kind: null, query: "", songId: null, listScroll: 0 };
let options = {};
let lastFocus = null;
let stopperRegistered = false;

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

function stopEmbeds() {
  overlay?.querySelectorAll(".ovd-embed iframe").forEach((frame) => {
    const holder = frame.closest(".ovd-embed");
    frame.remove();
    holder?.classList.remove("is-playing");
  });
}

// ---- 開く・閉じる ----

// opts：{ songId（その曲のページを開く）, tab（"songs"｜"shows"｜"memorial"）, playClickSound, playBackSound }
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
  if (!overlay) buildOverlay();
  lastFocus = document.activeElement;
  state = { tab: opts.tab ?? "songs", kind: null, query: "", songId: opts.songId && SONG_BY_ID.has(opts.songId) ? opts.songId : null, listScroll: 0 };
  render();
  const token = ++openToken;
  const show = () => {
    if (token !== openToken || !overlay) return null; // 待っている間に閉じられた・開き直された
    overlay.hidden = false;
    overlay.querySelector(".ovd-body").scrollTop = 0;
    overlay.querySelector("#ovd-close-button").focus({ preventScroll: true });
    // 再生回数（自動の取得）を読む（前に読めなかったときは、開くたびに読み直す）。読めたら今の表示を描き直す
    loadOfficialVideoStats({ baseUrl: opts.baseUrl ?? "" }).then(() => {
      if (overlay && !overlay.hidden) render({ keepScroll: true });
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
    state.songId = null;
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
  const body = el("div", "ovd-body");
  sheet.append(head, body);
  overlay.append(sheet);
  overlay.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      if (state.songId) back.click();
      else close.click();
    }
  });
  document.body.append(overlay);
}

// ---- 描画 ----

function render({ keepScroll = false } = {}) {
  const body = overlay.querySelector(".ovd-body");
  const scroll = body.scrollTop;
  overlay.querySelector(".ovd-back").hidden = !state.songId;
  overlay.querySelector(".ovd-title").textContent = state.songId ? SONG_BY_ID.get(state.songId).title : "MV・公式動画図鑑";
  body.replaceChildren(state.songId ? renderSongPage(state.songId) : renderTop());
  if (keepScroll) body.scrollTop = scroll;
}

function renderTop() {
  const wrap = el("div", "ovd-top");
  const counts = countOfficialVideos();
  wrap.append(el("p", "ovd-lead", `＝LOVE の公式チャンネルなどにある MV・ライブ映像・ダンス映像を、曲ごとにまとめました（${counts.songs}曲・${counts.total}本）。動画は YouTube で開きます。`));
  const tabs = el("div", "ovd-tabs");
  tabs.setAttribute("role", "tablist");
  [
    ["songs", "曲から探す"],
    ["shows", "公演から探す"],
    ["memorial", "MVメモリアル"],
  ].forEach(([tab, label]) => {
    const button = el("button", "ovd-tab", label);
    button.type = "button";
    button.setAttribute("role", "tab");
    button.setAttribute("aria-selected", String(state.tab === tab));
    button.dataset.tab = tab;
    button.addEventListener("click", () => {
      options.playClickSound?.();
      state.tab = tab;
      render();
    });
    tabs.append(button);
  });
  wrap.append(tabs);
  if (state.tab === "shows") wrap.append(renderShows());
  else if (state.tab === "memorial") wrap.append(renderMemorial());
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
      card.append(el("h3", "ovd-show-title", show.name));
      const list = el("ul", "ovd-video-list");
      videos.forEach((video) => list.append(buildVideoItem(video, { forSongId: null, showSongTitle: true })));
      card.append(list);
      box.append(card);
    });
  return box;
}

function renderMemorial() {
  const box = el("div", "ovd-memorial");
  box.append(el("p", "ovd-note", "公式（＝LOVE 公式 X・レーベルのお知らせ）が発表した、MV の再生回数の節目です。日付は発表の日です（達成した日時ではありません）。発表が見つからない節目は載せていません。"));
  const list = el("ul", "ovd-memorial-list");
  listMilestoneSongs().forEach(({ song, milestones }) => {
    const item = el("li", "ovd-memorial-song");
    const head = el("button", "ovd-memorial-song-title", song.title);
    head.type = "button";
    head.addEventListener("click", () => {
      options.playClickSound?.();
      state.listScroll = overlay.querySelector(".ovd-body").scrollTop;
      state.songId = song.id;
      render();
      overlay.querySelector(".ovd-body").scrollTop = 0;
    });
    item.append(head, buildMilestoneList(milestones));
    list.append(item);
  });
  box.append(list);
  return box;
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
    memorial.append(el("h3", "ovd-kind-title", "MVメモリアル（公式の発表）"));
    memorial.append(buildMilestoneList(milestones));
    page.append(memorial);
  }
  if (!mainMvVideoId(songId)) page.append(el("p", "ovd-note", "この曲の公式 MV は、公式チャンネルにありません（確かめられた公式の動画だけを載せています）。"));
  page.append(renderFootnote());
  return page;
}

function buildVideoItem(video, { forSongId, showSongTitle = false }) {
  const item = el("li", "ovd-video");
  item.dataset.videoId = video.id;
  const embed = el("div", "ovd-embed");
  const thumb = el("button", "ovd-thumb");
  thumb.type = "button";
  thumb.setAttribute("aria-label", "ここで再生する（YouTube の埋め込み）");
  const img = el("img");
  img.src = `https://i.ytimg.com/vi/${video.id}/mqdefault.jpg`;
  img.alt = "";
  img.loading = "lazy";
  img.decoding = "async";
  img.addEventListener("error", () => thumb.classList.add("is-noimage"), { once: true });
  thumb.append(img, el("span", "ovd-play", "▶"));
  thumb.addEventListener("click", () => playInline(embed, video));
  embed.append(thumb);
  const text = el("div", "ovd-video-text");
  const songTitles = showSongTitle ? video.songIds.map((id) => SONG_BY_ID.get(id)?.title).filter(Boolean).join("・") : "";
  const titleLine = showSongTitle && songTitles ? `${songTitles}（${video.label}）` : video.label;
  text.append(el("b", "ovd-video-label", video.scope === "digest" ? `${video.label}（曲ごとの映像ではありません）` : titleLine));
  const description = describeOfficialVideo(video, { forSongId });
  if (description && !showSongTitle) text.append(el("span", "ovd-video-desc", description));
  else if (video.venue && showSongTitle) text.append(el("span", "ovd-video-desc", video.venue));
  const channel = officialVideoChannel(video);
  if (channel && video.channel !== "equallove") text.append(el("span", "ovd-video-channel", channel.name));
  const publishedOn = videoPublishedOn(video.id);
  if (publishedOn) text.append(el("span", "ovd-video-date", `公開：${formatDate(publishedOn)}`));
  if (video.isMainMv) text.append(buildViewCountLine(video.id));
  // 【v461 wf10】本編の MV は再生回数の行で「公開されていません」と出すので、ここは本編の MV 以外だけ（同じことを2回出さない）
  else if (isVideoReportedUnavailable(video.id)) text.append(el("span", "ovd-video-warn", "最後の自動の確認で、YouTube で公開されていませんでした（非公開・削除の可能性）"));
  const link = el("a", "ovd-open", "YouTube で見る");
  link.href = youtubeWatchUrl(video.id);
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.addEventListener("click", () => {
    stopEmbeds();
    notifyPlaybackStarting(PLAYBACK_KEY);
  });
  text.append(link);
  item.append(embed, text);
  return item;
}

// 【v461 wf10】言葉の決まりは officialVideos.js の describeVideoViewCount（0回と出さない・取得の日時・古い数字・見られない動画・オフライン）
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
function playInline(holder, video) {
  options.playClickSound?.();
  stopEmbeds();
  notifyPlaybackStarting(PLAYBACK_KEY);
  const frame = document.createElement("iframe");
  frame.src = youtubeEmbedUrl(video.id);
  frame.title = `${video.label}（YouTube）`;
  frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
  frame.allowFullscreen = true;
  frame.referrerPolicy = "strict-origin-when-cross-origin";
  holder.classList.add("is-playing");
  holder.append(frame);
}

function renderFootnote() {
  const foot = el("div", "ovd-foot");
  foot.append(el("p", null, describeStatsState(getOfficialVideoStatsState())));
  foot.append(
    el(
      "p",
      null,
      `載せているのは、公式のチャンネルが投稿したと確かめた動画だけです（${formatDate(OFFICIAL_VIDEOS_VERIFIED_ON)}に確認。MV メモリアルは${formatDate(MV_MILESTONES_CHECKED_ON)}に確認）。再生回数の順位や人気の比べはしていません。`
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
  return foot;
}
