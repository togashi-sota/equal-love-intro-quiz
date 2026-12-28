// 「アプリのお知らせ」の小さなページ（2026-12-04新設「アプリに最近追加された情報」。2026-12-07 v441 で一般の利用者向けに作り直し）。
//
// ホームの小さな入口（#app-updates-home-link）から開くダイアログ。中身（上から）：
//   0. はじめての方へ（js/data/appNews.js の APP_NEWS_WELCOME。このアプリでできることを短く）
//   1. お知らせ（js/data/appNews.js の APP_NEWS）：「新しく何ができるようになったか」を機能の単位で。
//      短い見出し・小さなアイコン・1行の説明。タップで詳しい説明と［その機能を開く］ボタン・登場した日。
//      新しい4件だけを見せ、残りは［前のお知らせも見る］。まだ見ていない新しいお知らせには「NEW」の印。
//   2. 詳しい更新の履歴（閉じた欄）：今までの「アプリに追加したもの」（js/data/appUpdates.js。版・日付・細かい追加や変更）。
//      消さずにここに残す（聖地が数か所増えた・メンバーの活動を足した、などはこちら）
//   3. 公式サイトで見つかった新しい情報（data/auto-feed.json。自動取得・人の確認前。閉じた欄）
//   4. ＝LOVE 公式の最新情報（NEWS）へのボタンと、情報の確認日
// 既読：ダイアログを開いたら、そのとき並んでいるお知らせを「見た」にする（localStorage に id だけ。写真・履歴などには触らない）。
//   ホームの入口には、まだ見ていない新しいお知らせ（登場から30日以内）の数を小さく出す。ポップアップで勝手に開くことはしない。
// 各ボタンを押すと、ダイアログを閉じてから元の画面へ移る（画面の移動は main.js の openSearchTarget に任せる。
//   推しフォトスタジオ・思い出アルバムは入口の単位で js/photoStudioEntry.js の openPhotoStudio を使う）。
// ＝LOVE 公式の NEWS とははっきり分ける（見出しの下に「公式の NEWS ではありません」と書く）。
// 【v461 otd10・本人の依頼 8「久しぶりに戻った利用者」】新しいポップアップ・通知は足さない。このダイアログの中だけで知らせる：
//   ・お知らせの一覧に見出し「新しく追加された主な機能」。
//   ・しばらく（RETURN_GAP_DAYS 日以上）使っていなかった人には、その上に小さな欄「前回の利用（〇月〇日）から増えた機能」
//     （まだ見ていないお知らせのうち、前回の利用の日より後のものの見出しだけ。押すと下のそのお知らせが開く）。
//   ・ホームのベルの「新着」の数も、登場から30日以内に加えて「前回の利用より後」のまだ見ていないお知らせを数える（今ある印を使うだけ）。
//   前回の利用の日は端末の中（localStorage の APP_VISIT_KEY。日本時間の日付だけ）に持ち、外へは送らない。
//   この記録が無い人（この版を初めて開いた人）は、既読の記録（APP_NEWS_SEEN_KEY）のいちばん新しいお知らせの日を手がかりにし、
//   言い方を「前にお知らせを見たあとに増えた機能」に変える（利用した日とは言わない）。どちらも無ければ何も出さない（初めての人）。

import { APP_UPDATES } from "./data/appUpdates.js";
import { APP_NEWS, APP_NEWS_WELCOME } from "./data/appNews.js";
import { MEMBERS } from "./data/members.js";
import { SONGS } from "./data/songs.js";
import { AUTO_FEED_KINDS, stateLabelOf } from "./autoFeedCore.js";
// 【v466 pp13】YouTube の機能の同意の印（同意の前は、新しい MV の項目〈YouTube から取った題・公開日〉を出さない）
import { hasYoutubeConsent, requestYoutubeConsent } from "./youtubeConsentState.js";
import { YOUTUBE_CONSENT_HINT_BUTTON_LABEL } from "./youtubeConsentHint.js";
import { AUTO_FEED_STATE, getAutoFeedSnapshot, getRecentAutoItems, getSourceFreshness, loadAutoFeedData } from "./autoFeedData.js";

export const APP_UPDATES_TITLE = "アプリのお知らせ";
export const APP_UPDATES_NOTE = "このアプリの新しい機能のお知らせです。＝LOVE 公式の NEWS ではありません。";
// 【v441】細かい更新（版ごとの追加・変更）は、お知らせの下の閉じた欄「詳しい更新の履歴」に残す
export const APP_UPDATES_ADDED_HEADING = "詳しい更新の履歴";
export const APP_UPDATES_HISTORY_NOTE = "図鑑の情報を足したり直したりした細かい記録です（新しい順）。";
// 【v441】お知らせ：最初に見せる数・「NEW」の印を付ける期間・既読の記録
export const APP_NEWS_INITIAL_COUNT = 4;
export const APP_NEWS_NEW_DAYS = 30;
export const APP_NEWS_SEEN_KEY = "equalLoveIntroQuiz.appNewsSeen.v1";
const APP_NEWS_SEEN_MAX = 200;
// 【v461 otd10】前回の利用の記録（日本時間の日付だけ）。{ v: 1, firstDay, lastUseDay, returnBaseDay, returnedOn }
//   firstDay：この記録を初めて書いた日（この版を初めて開いた日）
//   lastUseDay：最後にアプリを開いた日（起動・画面へ戻ったとき。1日に1回だけ書く）
//   returnBaseDay：RETURN_GAP_DAYS 日以上あいて戻ってきたときの、その前の利用の日（「前回の利用から」の基準）。returnedOn：戻ってきた日
//   「前回から」の欄・新着の数は、戻ってきた日から RETURN_SHOW_DAYS 日まで（見たお知らせは、その前でも出さない）
export const APP_VISIT_KEY = "equalLoveIntroQuiz.appVisit.v1";
export const RETURN_GAP_DAYS = 14;
export const RETURN_SHOW_DAYS = 30;
export const RETURNING_HEADING_PREFIX = "前回の利用";
export const APP_NEWS_HEADING = "新しく追加された主な機能";
export const AUTO_UPDATES_HEADING = "公式サイトで見つかった新しい情報";
export const AUTO_UPDATES_NOTE = "公式サイト・公式 YouTube から自動で見つけた、図鑑にまだ無いものです。人が確かめる前の情報です（曲は音源の準備とは別です）。";
// 【v466 pp13】同意の前に、新しい MV の項目を出さなかったときの一言（件数は書かない。件数も YouTube から取った情報から作るため）
export const AUTO_UPDATES_YOUTUBE_HIDDEN_NOTE = "公式 YouTube の新しい動画は、YouTube の機能に同意すると、ここにも出ます（MV・公式動画図鑑などを開くと、同意の確認が出ます）。";

// 【v466 pp13】同意の前は、自動の欄から MV の項目（kind "mv"：YouTube API サービスから取った題・公開日を持つ）を外す。
//   戻り値：{ items（出すもの）, youtubeHidden（外したものがあったか） }。同意していれば、そのまま
export function filterAutoItemsForConsent(items, consented) {
  const list = Array.isArray(items) ? items : [];
  if (consented) return { items: list, youtubeHidden: false };
  const shown = list.filter((item) => item?.kind !== "mv");
  return { items: shown, youtubeHidden: shown.length < list.length };
}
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

// ---- 【v441】お知らせ（機能の単位） ----
// 新しい順（同じ日はデータの順）
export function sortAppNews(news = APP_NEWS) {
  return news
    .map((item, index) => ({ item, index }))
    .sort((a, b) => b.item.date.localeCompare(a.item.date) || a.index - b.index)
    .map(({ item }) => item);
}

// 「2026年12月7日」／月までのとき「2026年11月」
export function formatNewsDate(item) {
  const [year, month] = String(item.date).split("-").map(Number);
  return item.datePrecision === "month" ? `${year}年${month}月` : formatUpdateDate(item.date);
}

// 日本時間の今日（YYYY-MM-DD）
function jstDay(now) {
  return new Date(now.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

// 登場から APP_NEWS_NEW_DAYS 日以内か（「NEW」の印を付けてよい新しさ）
export function isRecentNews(item, now = new Date(), days = APP_NEWS_NEW_DAYS) {
  const today = Date.parse(`${jstDay(now)}T00:00:00Z`);
  const date = Date.parse(`${item.date}T00:00:00Z`);
  if (!Number.isFinite(today) || !Number.isFinite(date)) return false;
  return date <= today && today - date <= days * 24 * 60 * 60 * 1000;
}

function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null; // 使えない設定のブラウザでも、お知らせは見られる（印が付かないだけ）
  }
}

// 既読の記録（見たお知らせの id だけ）。壊れていたら「何も見ていない」として扱う（ほかのデータには触らない）
export function readSeenNewsIds(storage = defaultStorage()) {
  try {
    const parsed = JSON.parse(storage?.getItem(APP_NEWS_SEEN_KEY) ?? "null");
    const ids = Array.isArray(parsed?.seen) ? parsed.seen.filter((id) => typeof id === "string") : [];
    return new Set(ids);
  } catch {
    return new Set();
  }
}

export function markNewsSeen(ids, storage = defaultStorage()) {
  if (!storage) return;
  const seen = [...readSeenNewsIds(storage)];
  ids.forEach((id) => {
    if (!seen.includes(id)) seen.push(id);
  });
  try {
    storage.setItem(APP_NEWS_SEEN_KEY, JSON.stringify({ v: 1, seen: seen.slice(-APP_NEWS_SEEN_MAX) }));
  } catch {
    // 保存できない（容量・設定）ときは何もしない。次に開いたときも「NEW」が出るだけ
  }
}

// ---- 【v461 otd10】前回の利用（端末の中だけ） ----
const DAY_MS = 24 * 60 * 60 * 1000;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const daysBetween = (from, to) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);

// 記録を読む。壊れていたら「記録なし」（ほかのデータには触らない）
export function readAppVisit(storage = defaultStorage()) {
  try {
    const parsed = JSON.parse(storage?.getItem(APP_VISIT_KEY) ?? "null");
    if (!parsed || typeof parsed !== "object") return null;
    const day = (value) => (typeof value === "string" && ISO_DAY.test(value) ? value : null);
    const lastUseDay = day(parsed.lastUseDay);
    if (!lastUseDay) return null;
    return { firstDay: day(parsed.firstDay) ?? lastUseDay, lastUseDay, returnBaseDay: day(parsed.returnBaseDay), returnedOn: day(parsed.returnedOn) };
  } catch {
    return null;
  }
}

// 今日アプリを使ったことを書く（同じ日なら書かない）。RETURN_GAP_DAYS 日以上あいていたら、前の日を returnBaseDay に残す。
// 端末の時計が戻った（前回より前の日）ときは、記録を前へ戻さない（何もしない）。戻り値：書いたあとの記録
export function recordAppVisit({ now = new Date(), storage = defaultStorage() } = {}) {
  const today = jstDay(now);
  const current = readAppVisit(storage);
  if (current && current.lastUseDay >= today) return current;
  const next = current ? { ...current, lastUseDay: today } : { firstDay: today, lastUseDay: today, returnBaseDay: null, returnedOn: null };
  if (current && daysBetween(current.lastUseDay, today) >= RETURN_GAP_DAYS) {
    next.returnBaseDay = current.lastUseDay;
    next.returnedOn = today;
  }
  try {
    storage?.setItem(APP_VISIT_KEY, JSON.stringify({ v: 1, ...next }));
  } catch {
    // 保存できない設定のブラウザ：「前回から」の欄が出ないだけ
  }
  return next;
}

// 「前回から増えた機能」の基準の日と言い方。無ければ null。
//   source："visit"（前回の利用の日）｜"seen"（この版より前の利用の記録が無く、既読のお知らせの日を手がかりにしたとき）
export function returnBaseline(news = APP_NEWS, { now = new Date(), storage = defaultStorage() } = {}) {
  const today = jstDay(now);
  const visit = readAppVisit(storage);
  if (visit?.returnBaseDay && visit.returnedOn && daysBetween(visit.returnedOn, today) <= RETURN_SHOW_DAYS) return { day: visit.returnBaseDay, source: "visit" };
  // 利用の記録を書き始めてから RETURN_SHOW_DAYS 日を過ぎた人は、利用の記録だけで決める（あいだが短い＝久しぶりではない）
  if (visit && daysBetween(visit.firstDay, today) > RETURN_SHOW_DAYS) return null;
  // 利用の記録がまだ短い（この版より前の利用の日が分からない）人：既読のお知らせのいちばん新しい日を手がかりに。
  // 言い方は「前にお知らせを見たあとに」（利用した日とは言わない）。既読の記録も無ければ、初めての人として何も出さない
  const seen = readSeenNewsIds(storage);
  // 古い Safari（15.4 より前）には .at() が無いので、並べた最後を添字で取る（v461 統合：起動時に読むファイルのため）
  const seenDays = news
    .filter((item) => seen.has(item.id) && ISO_DAY.test(item.date ?? ""))
    .map((item) => item.date)
    .sort();
  const newestSeen = seenDays[seenDays.length - 1];
  if (!newestSeen || daysBetween(newestSeen, today) < RETURN_GAP_DAYS) return null;
  return { day: newestSeen, source: "seen" };
}

// まだ見ていないお知らせのうち、基準の日より後に登場したもの（新しい順）
export function newsSinceBaseline(news = APP_NEWS, { now = new Date(), storage = defaultStorage() } = {}) {
  const baseline = returnBaseline(news, { now, storage });
  if (!baseline) return { baseline: null, items: [] };
  const seen = readSeenNewsIds(storage);
  const today = jstDay(now);
  const items = sortAppNews(news).filter((item) => !seen.has(item.id) && ISO_DAY.test(item.date ?? "") && item.date > baseline.day && item.date <= today);
  return { baseline, items };
}

// 欄の見出し（「前回の利用（2026年10月3日）から増えた機能」／「前にお知らせを見たあとに増えた機能」）
export function returningHeadingOf(baseline) {
  if (!baseline) return null;
  if (baseline.source === "visit") return `${RETURNING_HEADING_PREFIX}（${formatUpdateDate(baseline.day)}）から増えた機能`;
  return "前にお知らせを見たあとに増えた機能";
}

// まだ見ていない新しいお知らせの id（新しい順）。
// 【v461 otd10】登場から30日以内に加えて、久しぶりに戻った人には「前回の利用より後」のものも新しいとして数える
export function unseenNewsIds(news = APP_NEWS, { now = new Date(), storage = defaultStorage() } = {}) {
  const seen = readSeenNewsIds(storage);
  const sinceIds = new Set(newsSinceBaseline(news, { now, storage }).items.map((item) => item.id));
  return sortAppNews(news)
    .filter((item) => (isRecentNews(item, now) || sinceIds.has(item.id)) && !seen.has(item.id))
    .map((item) => item.id);
}

// 「前回から増えた機能」の小さな欄（出すものが無ければ null）。押すと、下のお知らせのその1件を開いてそこへ移る
export function buildReturningSection(baseline, items, { findNewsItem } = {}) {
  if (!baseline || !items?.length) return null;
  const section = el("section", "app-news-returning");
  section.dataset.returning = baseline.source;
  section.append(el("h3", "app-updates-section-heading app-news-returning-heading", `${returningHeadingOf(baseline)}（${items.length}件）`));
  const list = el("ul", "app-news-returning-list");
  items.forEach((item) => {
    const row = el("li", "app-news-returning-item");
    const button = el("button", "app-news-returning-link");
    button.type = "button";
    button.dataset.newsId = item.id;
    const icon = el("span", "app-news-returning-icon", item.icon ?? "✨");
    icon.setAttribute("aria-hidden", "true");
    button.append(icon, el("span", "app-news-returning-title", item.title), el("span", "app-news-returning-date", formatNewsDate(item)));
    button.addEventListener("click", () => {
      const details = findNewsItem?.(item.id);
      if (!details) return;
      details.hidden = false;
      details.open = true;
      details.scrollIntoView?.({ block: "nearest" });
      details.querySelector("summary")?.focus?.({ preventScroll: true });
    });
    row.append(button);
    list.append(row);
  });
  section.append(list, el("p", "app-updates-note app-news-returning-note", "この端末で前に使った日から数えています（記録は端末の中だけ）。"));
  return section;
}

// お知らせ1件（タップで開く）。isNew：「NEW」の印。onAction(target)：［その機能を開く］
export function buildNewsItem(item, { isNew = false, onAction, welcome = false } = {}) {
  const details = el("details", `app-news-item${welcome ? " app-news-item--welcome" : ""}`);
  details.dataset.newsId = item.id;
  const summary = el("summary", "app-news-summary");
  const icon = el("span", "app-news-icon", item.icon ?? "✨");
  icon.setAttribute("aria-hidden", "true");
  const text = el("span", "app-news-text");
  const title = el("span", "app-news-title", item.title);
  if (isNew) title.append(el("span", "app-news-new", "NEW"));
  text.append(title, el("span", "app-news-lead", item.lead));
  // WebKit（Safari）では summary 自体を flex にすると中の幅が縮むことがあるので、中の行を flex にする
  const row = el("span", "app-news-row");
  row.append(icon, text);
  summary.append(row);
  const body = el("div", "app-news-body");
  if (item.date) body.append(el("p", "app-news-date", `${formatNewsDate(item)}に登場`));
  (item.details ?? []).forEach((paragraph) => body.append(el("p", "app-news-detail", paragraph)));
  if (item.action) {
    const button = el("button", "app-update-link app-news-action", `${item.action.label} ›`);
    button.type = "button";
    button.addEventListener("click", () => onAction?.(item.action.target));
    body.append(button);
  }
  details.append(summary, body);
  return details;
}

// お知らせの一覧。新しい count 件を見せ、残りは［前のお知らせも見る（N件）］
export function buildNewsList(news, { newIds = new Set(), onAction, count = APP_NEWS_INITIAL_COUNT } = {}) {
  const list = el("div", "app-news-list");
  const items = sortAppNews(news).map((item) => buildNewsItem(item, { isNew: newIds.has(item.id), onAction }));
  list.append(...items);
  const older = items.slice(count);
  if (older.length === 0) return { list, collapse: () => {} };
  const more = el("button", "app-update-link app-news-more", `前のお知らせも見る（${older.length}件）`);
  more.type = "button";
  more.setAttribute("aria-expanded", "false");
  const collapse = () => {
    older.forEach((item) => {
      item.hidden = true;
    });
    more.hidden = false;
    more.setAttribute("aria-expanded", "false");
  };
  more.addEventListener("click", () => {
    older.forEach((item) => {
      item.hidden = false;
    });
    more.hidden = true;
    more.setAttribute("aria-expanded", "true");
    older[0]?.querySelector("summary")?.focus({ preventScroll: true });
  });
  list.append(more);
  collapse();
  return { list, collapse };
}

// ホームの入口の「新着」の数（0 なら隠す）
export function renderEntryBadge(entryButton, count) {
  if (!entryButton) return;
  let badge = entryButton.querySelector(".app-news-badge");
  if (!badge) {
    badge = el("span", "app-news-badge");
    entryButton.append(badge);
  }
  badge.textContent = count > 0 ? `新着 ${count}` : "";
  badge.dataset.count = count > 0 ? String(count) : ""; // 【v442】ホームのベルでは数字だけを出す（css/homeInfo.css）
  badge.hidden = count <= 0;
  entryButton.setAttribute("aria-label", count > 0 ? `${APP_UPDATES_TITLE}（新着 ${count}件）` : APP_UPDATES_TITLE);
}

// 推しフォトスタジオ・思い出アルバムを入口の単位で開く（フォトスタジオの中の画面の作りには頼らない）
export const PHOTO_STUDIO_NEWS_MODES = Object.freeze(["top", "album"]);
function openPhotoStudioMode(mode) {
  return import("./photoStudioEntry.js").then((module) => {
    const albumReady = module.PHOTO_STUDIO_ALBUM_LINK_READY === true;
    const safeMode = PHOTO_STUDIO_NEWS_MODES.includes(mode) && (mode !== "album" || albumReady) ? mode : "top";
    return module.openPhotoStudio(safeMode);
  });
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
// options.youtubeHidden：同意の前に MV の項目を外した（一言を添える。ほかに出すものが無ければ欄は出さない）
// options.onRequestConsent：【v467 pp14】一言の下に［YouTube の機能を使う］を出し、押したら呼ぶ（同意の画面へ。無ければボタンを出さない）
export function buildAutoUpdatesSection(items, onOpenTarget, now = new Date(), { youtubeHidden = false, onRequestConsent = null } = {}) {
  if (!items?.length) return null;
  const section = el("details", "app-updates-auto");
  section.dataset.autoUpdates = "true";
  const summary = el("summary", "app-updates-auto-summary");
  summary.append(el("h3", "app-updates-section-heading", AUTO_UPDATES_HEADING), el("span", "app-updates-auto-count", `確認前・${items.length}件`));
  section.append(summary, el("p", "app-updates-note", AUTO_UPDATES_NOTE));
  if (youtubeHidden) {
    const hiddenNote = el("p", "app-updates-note app-updates-note--youtube-consent", AUTO_UPDATES_YOUTUBE_HIDDEN_NOTE);
    hiddenNote.dataset.youtubeConsentHidden = "true";
    section.append(hiddenNote);
    if (typeof onRequestConsent === "function") {
      const hint = el("div", "yt-consent-hint app-updates-yt-consent-hint");
      const button = el("button", "secondary-button yt-consent-hint-button", YOUTUBE_CONSENT_HINT_BUTTON_LABEL);
      button.type = "button";
      button.addEventListener("click", () => onRequestConsent());
      hint.append(button);
      section.append(hint);
    }
  }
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
// 自動の欄は開くたびに作り直す（索引は起動のあとで読み終わるため）。feed・news・storage・openPhotoMode はテストで差し替える
export function initAppUpdatesPanel({
  entryButton,
  dialog,
  openTarget,
  playClickSound = null,
  updates = APP_UPDATES,
  news = APP_NEWS,
  welcome = APP_NEWS_WELCOME,
  storage = defaultStorage(),
  openPhotoMode = openPhotoStudioMode,
  feed = { getSnapshot: getAutoFeedSnapshot, load: loadAutoFeedData, recent: getRecentAutoItems, freshness: getSourceFreshness },
  now = () => new Date(),
  hasConsent = () => hasYoutubeConsent(), // 【v466 pp13】YouTube の機能の同意（テストで差し替える）
  requestConsent = () => requestYoutubeConsent(), // 【v467 pp14】同意の画面を開く（テストで差し替える）
}) {
  if (!entryButton || !dialog) return;
  // 【v461 otd10】今日アプリを使ったことを端末の中に書く（1日1回。外へは送らない）
  recordAppVisit({ now: now(), storage });
  const head = el("div", "app-updates-head");
  const title = el("h2", null, APP_UPDATES_TITLE);
  title.id = "app-updates-title";
  const close = el("button", "app-updates-close", "×");
  close.type = "button";
  close.setAttribute("aria-label", "閉じる");
  close.addEventListener("click", () => closeDialog(dialog));
  head.append(title, close);
  const note = el("p", "app-updates-note", APP_UPDATES_NOTE);
  // 【v471 back】行き先から［戻る］で帰ったら、お知らせを同じ位置で開き直せるように、閉じる前の位置も渡す
  // （本人の依頼 §8。main.js の originSheet の控え役が受け、reopen() で開き直す。開いていた欄は中身を作り直さないので残る）
  const go = (target) => {
    const sheet = { scrollTop: Math.round(dialog.scrollTop || 0) };
    closeDialog(dialog);
    if (target?.kind === "photoStudioMode") {
      Promise.resolve(openPhotoMode(target.mode)).catch(() => {});
      return;
    }
    openTarget(target, { sheet });
  };
  // 【v441】お知らせ（開くたびに作り直す：「NEW」の印は開いたときの既読で決まる）
  const newsBox = el("div", "app-news-box");
  const welcomeItem = welcome ? buildNewsItem(welcome, { onAction: go, welcome: true }) : null;
  // 【v441】詳しい更新の履歴（今までの「アプリに追加したもの」をそのまま閉じた欄に）
  const history = el("details", "app-updates-history");
  const historySummary = el("summary", "app-updates-history-summary");
  // 【v461 otd10】久しぶりに戻った人には、前回の利用より後の細かい更新の数も添える（「24件・前回から 3件」）
  const baselineAtOpen = returnBaseline(news, { now: now(), storage });
  const sinceCount = baselineAtOpen ? updates.filter((update) => update.date > baselineAtOpen.day && update.date <= jstDay(now())).length : 0;
  historySummary.append(el("h3", "app-updates-section-heading", APP_UPDATES_ADDED_HEADING), el("span", "app-updates-history-count", sinceCount ? `${updates.length}件・前回から ${sinceCount}件` : `${updates.length}件`));
  const list = buildAppUpdatesList(updates, go);
  // 【v437 仕上げ】最初は新しい3件だけ（残りは［前の追加も見る］）
  const older = collapseOlderUpdates(list);
  history.append(historySummary, el("p", "app-updates-note", APP_UPDATES_HISTORY_NOTE), list, ...(older ? [older.button] : []));
  const autoBox = el("div", "app-updates-auto-box");
  const footer = el("div", "app-updates-footer");
  const newsButton = el("button", "app-update-link app-updates-news-link", "＝LOVE 公式の最新情報（NEWS）を見る ›");
  newsButton.type = "button";
  newsButton.addEventListener("click", () => go({ kind: "feature", action: { type: "click", selector: "#official-news-home-link" } }));
  const freshnessBox = el("div", "app-updates-freshness-box");
  footer.append(newsButton, freshnessBox);
  // 【v461 otd10】久しぶりの人への小さな欄は、いちばん上（「はじめての方へ」より上）。中身は開くたびに作る
  const returningBox = el("div", "app-news-returning-box");
  dialog.replaceChildren(head, note, returningBox, ...(welcomeItem ? [welcomeItem] : []), newsBox, history, autoBox, footer);

  const renderNews = () => {
    const current = now();
    const newIds = new Set(unseenNewsIds(news, { now: current, storage }));
    const { list: newsList } = buildNewsList(news, { newIds, onAction: go });
    // 【v461 otd10】「前回の利用から増えた機能」（久しぶりの人だけ）と、見出し「新しく追加された主な機能」
    const since = newsSinceBaseline(news, { now: current, storage });
    const returning = buildReturningSection(since.baseline, since.items, { findNewsItem: (id) => newsList.querySelector(`[data-news-id="${id}"]`) });
    returningBox.replaceChildren(...(returning ? [returning] : []));
    newsBox.replaceChildren(el("h3", "app-updates-section-heading app-news-heading", APP_NEWS_HEADING), newsList);
    return newIds;
  };
  const renderAuto = () => {
    const current = now();
    // 【v466 pp13】同意の前は MV の項目を外す（開くたびに確かめる：同意したら、次に開いたときから出る）
    const { items, youtubeHidden } = filterAutoItemsForConsent(feed.recent({ now: current }), hasConsent());
    // 【v467 pp14】［YouTube の機能を使う］：お知らせのダイアログ（最前面）を閉じてから同意の画面を出し、答えのあとで開き直す
    //   （同意したら MV の項目も出る）。ダイアログの上に重ねると、同意の画面が押せないため
    const onRequestConsent = async () => {
      closeDialog(dialog);
      await requestConsent();
      renderAuto();
      openDialog(dialog);
      autoBox.querySelector("details")?.setAttribute("open", "");
    };
    const section = buildAutoUpdatesSection(items, go, current, { youtubeHidden, onRequestConsent });
    autoBox.replaceChildren(...(section ? [section] : []));
    const line = buildFreshnessLine(feed.freshness({ now: current }), current);
    freshnessBox.replaceChildren(...(line ? [line] : []));
  };
  renderNews();
  renderAuto();
  renderEntryBadge(entryButton, unseenNewsIds(news, { now: now(), storage }).length);
  // 【v461 otd10】開いたまま日をまたいだ・何日も裏にあったアプリへ戻ったときも、利用の日を書いて新着の数を数え直す
  globalThis.document?.addEventListener?.("visibilitychange", () => {
    if (globalThis.document.visibilityState !== "visible" || dialog.open) return;
    recordAppVisit({ now: now(), storage });
    renderEntryBadge(entryButton, unseenNewsIds(news, { now: now(), storage }).length);
  });
  entryButton.addEventListener("click", () => {
    playClickSound?.();
    // 開くたびに短い形から（お知らせは新しい4件・履歴は閉じて新しい3件・はじめての方へは閉じる）
    const newIds = renderNews();
    if (welcomeItem) welcomeItem.open = false;
    history.open = false;
    older?.collapse();
    renderAuto();
    openDialog(dialog);
    dialog.scrollTop = 0;
    // 開いたら、いま並んでいるお知らせを「見た」にする（「NEW」の印は、この1回の表示では残す）
    if (newIds.size) markNewsSeen([...newIds], storage);
    renderEntryBadge(entryButton, 0);
    // まだ読んでいなければ読み、読めたら欄を作り直す（読めなくても、ほかの欄はそのまま）
    if (feed.getSnapshot().state === AUTO_FEED_STATE.IDLE) Promise.resolve(feed.load()).then(renderAuto, () => {});
  });
  // 【v471 back】開き直す（入口のボタンと違い、短い形に戻さない・既読も付け直さない）。中身はそのまま、位置だけ合わせる
  return {
    reopen: ({ scrollTop = 0 } = {}) => {
      if (dialog.open) return false;
      openDialog(dialog);
      dialog.scrollTop = Number.isFinite(scrollTop) ? scrollTop : 0;
      return true;
    },
  };
}
