// 「アプリに最近追加された情報」の小さなページ（2026-12-04新設。v437 で、自動で見つけた公式の新しい情報・確認日の欄を追加）。
//
// ホームの小さな入口（#app-updates-home-link）から開くダイアログ。中身は3つに分ける（技術のログは並べない）：
//   1. アプリに追加したもの（js/data/appUpdates.js。人が確かめて図鑑・機能に足したもの）
//      何が増えた・変わったか（追加／変更）・どのメンバーや曲のことか・いつ公式で確かめたか・関係するページへのボタン
//   2. 公式サイトで見つかった新しい情報（data/auto-feed.json。自動取得・人の確認前。最近見つけた作品・曲・ライブ・MV だけ）
//   3. ＝LOVE 公式の最新情報（NEWS）へのボタンと、情報の確認日（情報源ごとに最後に取得できた日。止まっていればそう書く）
// 各ボタンを押すと、ダイアログを閉じてから元の画面へ移る（画面の移動は main.js の openSearchTarget に任せる）。
// ＝LOVE 公式の NEWS とははっきり分ける（見出しの下に「公式の NEWS ではありません」と書く）。

import { APP_UPDATES } from "./data/appUpdates.js";
import { MEMBERS } from "./data/members.js";
import { SONGS } from "./data/songs.js";
import { AUTO_FEED_KINDS, stateLabelOf } from "./autoFeedCore.js";
import { AUTO_FEED_STATE, getAutoFeedSnapshot, getRecentAutoItems, getSourceFreshness, loadAutoFeedData } from "./autoFeedData.js";

export const APP_UPDATES_TITLE = "アプリに最近追加された情報";
export const APP_UPDATES_NOTE = "このアプリの図鑑・機能に増えたものです。＝LOVE 公式の NEWS ではありません。";
export const APP_UPDATES_ADDED_HEADING = "アプリに追加したもの";
export const AUTO_UPDATES_HEADING = "公式サイトで見つかった新しい情報";
export const AUTO_UPDATES_NOTE = "公式サイト・公式 YouTube から自動で見つけた、図鑑にまだ無いものです。人が確かめる前の情報です（曲は音源の準備とは別です）。";
// 【v437 仕上げ】ダイアログを開いたときに見せる「アプリに追加したもの」の数（新しい順。残りは［前の追加も見る］で出す）
export const APP_UPDATES_INITIAL_COUNT = 3;
const CHANGE_LABELS = { added: "追加", changed: "変更" };

// 新しい順（同じ日はデータの順）
export function sortAppUpdates(updates = APP_UPDATES) {
  return updates
    .map((update, index) => ({ update, index }))
    .sort((a, b) => b.update.date.localeCompare(a.update.date) || a.index - b.index)
    .map(({ update }) => update);
}

// 「2026年12月4日」
export function formatUpdateDate(dateText) {
  const [year, month, day] = String(dateText).split("-").map(Number);
  return `${year}年${month}月${day}日`;
}

// 「12月4日」（同じ年のとき短く）
function formatShortDate(dateText, now = new Date()) {
  const [year, month, day] = String(dateText).split("-").map(Number);
  const thisYear = Number(new Date(now.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 4));
  return year === thisYear ? `${month}月${day}日` : `${year}年${month}月${day}日`;
}

function el(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

const memberNameOf = (memberId) => MEMBERS.find((member) => member.id === memberId)?.name ?? null;
const songTitleOf = (songId) => SONGS.find((song) => song.id === songId)?.title ?? null;

// 一覧の DOM を作る。ボタンを押すと onOpenTarget(target) を呼ぶ
export function buildAppUpdatesList(updates, onOpenTarget) {
  const list = el("ol", "app-updates-list");
  sortAppUpdates(updates).forEach((update) => {
    const item = el("li", "app-update");
    item.dataset.updateId = update.id;
    const meta = el("p", "app-update-meta", `${formatUpdateDate(update.date)}・${update.version}`);
    const title = el("h3", "app-update-title");
    // 【v437】何が増えた・変わったか（無いときは出さない）
    if (CHANGE_LABELS[update.change]) title.append(el("span", `app-update-change app-update-change--${update.change}`, CHANGE_LABELS[update.change]));
    title.append(update.title);
    const description = el("p", "app-update-description", update.description);
    item.append(meta, title, description);
    // 【v437】どのメンバー・曲のことか・いつ公式で確かめたか
    // ボタンの文字に名前が全部出ているときは、同じ名前を2回並べない（iPhone で縦に長くしない）
    const linkText = (update.links ?? []).map((link) => link.label).join(" ");
    const members = (update.memberIds ?? []).map(memberNameOf).filter(Boolean).filter((name, _, names) => !names.every((each) => linkText.includes(each)));
    const songs = (update.songIds ?? []).map(songTitleOf).filter(Boolean);
    const facts = [];
    if (members.length) facts.push(`メンバー：${members.join("・")}`);
    if (songs.length) facts.push(`曲：${songs.join("・")}`);
    if (update.checkedOn) facts.push(`公式で確認：${formatUpdateDate(update.checkedOn)}`);
    if (facts.length) item.append(el("p", "app-update-facts", facts.join("／")));
    const links = el("div", "app-update-links");
    (update.links ?? []).forEach((link) => {
      const button = el("button", "app-update-link", `${link.label} ›`);
      button.type = "button";
      button.addEventListener("click", () => onOpenTarget(link.target));
      links.appendChild(button);
    });
    item.append(links);
    list.appendChild(item);
  });
  return list;
}

// ---- 自動で見つけた公式の新しい情報 ----
// 索引の行き先（v437 の約束 C の screen）→ 全体検索の行き先（main.js の openSearchTarget の形）
export function targetForFeedLink(link) {
  const params = link?.params ?? {};
  switch (link?.screen) {
    case "cd":
      return { kind: "discography", tab: "works", focusSelector: '[data-auto-release="true"]' };
    case "liveHistory":
      return { kind: "liveHub", view: "history" };
    case "calendar":
      return { kind: "calendar", date: params.date ?? null };
    case "member":
      return params.memberId ? { kind: "member", memberId: params.memberId } : null;
    case "song":
      return params.songId ? { kind: "song", songId: params.songId } : null;
    case "mvBook":
      return { kind: "feature", action: { type: "click", selector: "#seichi-home-mv" } };
    default:
      return null;
  }
}

// 【v437 仕上げ】一覧のうち、新しい count 件だけを見せ、残りは［前の追加も見る（N件）］で出す（ダイアログを長くしない）。
// 残りが無ければ何もしない（null）。戻り値：{ button, collapse }（collapse で、また最初の形に戻す）
export function collapseOlderUpdates(list, count = APP_UPDATES_INITIAL_COUNT) {
  const items = [...list.querySelectorAll(":scope > .app-update")];
  const older = items.slice(count);
  if (older.length === 0) return null;
  const button = el("button", "app-update-link app-updates-more", `前の追加も見る（${older.length}件）`);
  button.type = "button";
  button.id = "app-updates-more";
  button.setAttribute("aria-expanded", "false");
  const collapse = () => {
    older.forEach((item) => {
      item.hidden = true;
    });
    button.hidden = false;
    button.setAttribute("aria-expanded", "false");
  };
  button.addEventListener("click", () => {
    older.forEach((item) => {
      item.hidden = false;
    });
    button.hidden = true;
    button.setAttribute("aria-expanded", "true");
    older[0]?.querySelector("button")?.focus({ preventScroll: true });
  });
  collapse();
  return { button, collapse };
}

// 自動の欄（出すものが無ければ null）。items は getRecentAutoItems の結果
// 【v437 仕上げ】欄は閉じた形（見出しと件数だけ）。押すと中身（確認前の説明・一覧）が開く
export function buildAutoUpdatesSection(items, onOpenTarget, now = new Date()) {
  if (!items?.length) return null;
  const section = el("details", "app-updates-auto");
  section.dataset.autoUpdates = "true";
  const summary = el("summary", "app-updates-auto-summary");
  summary.append(el("h3", "app-updates-section-heading", AUTO_UPDATES_HEADING), el("span", "app-updates-auto-count", `確認前・${items.length}件`));
  section.append(summary, el("p", "app-updates-note", AUTO_UPDATES_NOTE));
  const list = el("ol", "app-updates-list");
  items.forEach((item) => {
    const row = el("li", "app-update app-update--auto");
    row.dataset.feedKey = item.key;
    row.append(el("p", "app-update-meta", `${AUTO_FEED_KINDS[item.kind] ?? ""}・${stateLabelOf(item)}`));
    row.append(el("h3", "app-update-title", item.title));
    const facts = [];
    const dates = item.dates?.length > 1 ? `${formatShortDate(item.dates[0], now)}〜${formatShortDate(item.dates[item.dates.length - 1], now)}` : item.date ? formatShortDate(item.date, now) : null;
    if (dates) facts.push(item.kind === "mv" ? `公開：${dates}` : item.kind === "live" ? `日付：${dates}` : `発売日：${dates}`);
    // 自動で見つけた曲は、音源の準備とは別（遊べるようにはしない）
    if (item.kind === "song" && item.playable !== true) facts.push("音源の準備はまだ（クイズには出ません）");
    const members = (item.memberIds ?? []).map(memberNameOf).filter(Boolean);
    if (members.length) facts.push(`メンバー：${members.join("・")}`);
    const songs = (item.songIds ?? []).map(songTitleOf).filter(Boolean);
    if (songs.length) facts.push(`曲：${songs.join("・")}`);
    if (item.firstSeenAt) facts.push(`自動で見つけた日：${formatShortDate(new Date(Date.parse(item.firstSeenAt) + 9 * 60 * 60 * 1000).toISOString().slice(0, 10), now)}`);
    row.append(el("p", "app-update-facts", facts.join("／")));
    const links = el("div", "app-update-links");
    (item.links ?? []).slice(0, 2).forEach((link) => {
      const target = targetForFeedLink(link);
      if (!target) return;
      const button = el("button", "app-update-link", `${link.label} ›`);
      button.type = "button";
      button.addEventListener("click", () => onOpenTarget(target));
      links.appendChild(button);
    });
    if (links.childElementCount) row.append(links);
    list.appendChild(row);
  });
  section.append(list);
  return section;
}

// 情報の確認日（情報源ごとの最後に取得できた日。止まっている情報源があれば、そう書く）。無ければ null
export function buildFreshnessLine(freshness, now = new Date()) {
  if (!freshness?.length) return null;
  const byLabel = new Map();
  // 公式サイト（NEWS・DISCOGRAPHY・SCHEDULE）は1つにまとめ、いちばん古い日を出す
  freshness.forEach((source) => {
    const label = source.name === "youtube" ? "公式 YouTube" : "公式サイト";
    const current = byLabel.get(label);
    if (!current || (source.lastSuccessOn ?? "") < (current.lastSuccessOn ?? "")) byLabel.set(label, source);
  });
  const parts = [...byLabel.entries()].map(([label, source]) => `${label} ${source.lastSuccessOn ? formatShortDate(source.lastSuccessOn, now) : "まだ"}`);
  const line = el("p", "app-updates-freshness", `情報の確認：${parts.join("・")}`);
  const stale = freshness.filter((source) => source.stale);
  if (stale.length) line.append(el("span", "app-updates-freshness-warn", `（${stale.map((source) => source.label).join("・")}の自動の確認が止まっています。最後に取れた情報を出しています）`));
  return line;
}

function openDialog(dialog) {
  if (typeof dialog.showModal === "function") dialog.showModal();
  else dialog.setAttribute("open", ""); // 古い端末（dialog の無いブラウザ）でも中身は見えるようにする
}

function closeDialog(dialog) {
  if (typeof dialog.close === "function") dialog.close();
  else dialog.removeAttribute("open");
}

// entryButton：ホームの入口。dialog：<dialog id="app-updates-dialog">。openTarget：画面の移動（main.js の openSearchTarget）
// 自動の欄は開くたびに作り直す（索引は起動のあとで読み終わるため）。feed はテストで差し替える
export function initAppUpdatesPanel({
  entryButton,
  dialog,
  openTarget,
  playClickSound = null,
  updates = APP_UPDATES,
  feed = { getSnapshot: getAutoFeedSnapshot, load: loadAutoFeedData, recent: getRecentAutoItems, freshness: getSourceFreshness },
  now = () => new Date(),
}) {
  if (!entryButton || !dialog) return;
  const head = el("div", "app-updates-head");
  const title = el("h2", null, APP_UPDATES_TITLE);
  title.id = "app-updates-title";
  const close = el("button", "app-updates-close", "×");
  close.type = "button";
  close.setAttribute("aria-label", "閉じる");
  close.addEventListener("click", () => closeDialog(dialog));
  head.append(title, close);
  const note = el("p", "app-updates-note", APP_UPDATES_NOTE);
  const go = (target) => {
    closeDialog(dialog);
    openTarget(target);
  };
  const addedHeading = el("h3", "app-updates-section-heading", APP_UPDATES_ADDED_HEADING);
  const list = buildAppUpdatesList(updates, go);
  // 【v437 仕上げ】最初は新しい3件だけ（残りは［前の追加も見る］）
  const older = collapseOlderUpdates(list);
  const autoBox = el("div", "app-updates-auto-box");
  const footer = el("div", "app-updates-footer");
  const newsButton = el("button", "app-update-link app-updates-news-link", "＝LOVE 公式の最新情報（NEWS）を見る ›");
  newsButton.type = "button";
  newsButton.addEventListener("click", () => go({ kind: "feature", action: { type: "click", selector: "#official-news-home-link" } }));
  const freshnessBox = el("div", "app-updates-freshness-box");
  footer.append(newsButton, freshnessBox);
  dialog.replaceChildren(head, note, addedHeading, list, ...(older ? [older.button] : []), autoBox, footer);

  const renderAuto = () => {
    const current = now();
    const section = buildAutoUpdatesSection(feed.recent({ now: current }), go, current);
    autoBox.replaceChildren(...(section ? [section] : []));
    const line = buildFreshnessLine(feed.freshness({ now: current }), current);
    freshnessBox.replaceChildren(...(line ? [line] : []));
  };
  renderAuto();
  entryButton.addEventListener("click", () => {
    playClickSound?.();
    older?.collapse(); // 開くたびに、新しい3件だけの短い形から
    renderAuto();
    openDialog(dialog);
    // まだ読んでいなければ読み、読めたら欄を作り直す（読めなくても、ほかの欄はそのまま）
    if (feed.getSnapshot().state === AUTO_FEED_STATE.IDLE) Promise.resolve(feed.load()).then(renderAuto, () => {});
  });
}
