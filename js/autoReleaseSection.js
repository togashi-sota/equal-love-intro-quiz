// CD 図鑑（作品一覧）の「公式サイトで発表された作品（自動取得）」の欄（2026-12-04新設・楽曲・CD 図鑑の自動更新 第1段）。
//
// ・中身は毎日の自動取得（scripts/news/refresh-news.mjs が公式の DISCOGRAPHY 一覧から作る data/official-news.json の candidates）。
//   アプリの CD・特典映像図鑑・songs.js・upcomingRelease.js にまだ無い作品だけが入っている。
// ・人が確かめた作品（固定データ）とは見分けがつくように、札「公式サイトで発表（詳細未発表）」と、取得した日付を出す。
// ・「図鑑に載る」ことと「アプリで音源が使える」ことは別、と一言書く。
// ・データが無い・古い（8日以上更新されていない）・形が正しくないときは、欄ごと出さない。
// ・見た目は発売予定のカード（css/style.css の upcoming-release-*）を使い回す。

import { OFFICIAL_NEWS_STATE, japanDateOf } from "./officialNewsData.js";
// 【2026-12-04 v437】人の判断（data/review/decisions.json）で「図鑑に登録した」「却下（誤検出）」にした作品は出さない
import { autoReleaseKey, isAutoFeedKeyHidden } from "./autoFeedKeys.js";

export const AUTO_RELEASE_BADGE = "公式サイトで発表（詳細未発表）";
export const AUTO_RELEASE_NOTE = "公式サイトの DISCOGRAPHY から自動で見つけた、図鑑にまだ無い作品です。収録曲・TYPE・特典は、公式で確かめてから図鑑に足します。図鑑に載ることと、アプリで音源が使えることは別です。";

// 楽曲・CD の図鑑なので、ライブ映像（公式の種類が DVD/BD 等）はここには出さない（＝LOVE 最新情報の「確認待ち」には残る）
export function isVideoWorkKind(workKind) {
  return /DVD|BD|BLU-?RAY|映像/i.test(String(workKind ?? ""));
}

// 表示してよい自動取得の作品（新しい発売日の順・発売日の無いものは最後）
export function getAutoReleaseWorks(snapshot) {
  if (!snapshot || snapshot.state !== OFFICIAL_NEWS_STATE.READY) return [];
  return (snapshot.candidates ?? [])
    .filter((candidate) => candidate && typeof candidate.title === "string" && (candidate.review ?? "auto") === "auto" && !isVideoWorkKind(candidate.workKind))
    .filter((candidate) => !isAutoFeedKeyHidden(autoReleaseKey(candidate.sourceId)))
    .sort((a, b) => (b.releaseOn ?? "").localeCompare(a.releaseOn ?? ""));
}

function el(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function formatDate(isoDate) {
  const [year, month, day] = String(isoDate).split("-").map(Number);
  return `${year}年${month}月${day}日`;
}

// 欄の DOM（出すものが無ければ null）
export function buildAutoReleaseSection(snapshot) {
  const works = getAutoReleaseWorks(snapshot);
  if (works.length === 0) return null;
  const section = el("section", "auto-release-section");
  section.dataset.autoRelease = "true";
  section.append(el("h3", "auto-release-heading", "公式サイトで発表された作品（自動取得）"));
  section.append(el("p", "auto-release-note", AUTO_RELEASE_NOTE));
  const fetchedOn = snapshot.fetchedAt ? japanDateOf(new Date(snapshot.fetchedAt)) : null;
  if (fetchedOn) section.append(el("p", "auto-release-updated", `公式サイトから自動取得：${formatDate(fetchedOn)}`));
  works.forEach((work) => {
    const card = el("div", "upcoming-release-card auto-release-card");
    card.dataset.sourceId = String(work.sourceId ?? "");
    card.append(el("span", "upcoming-release-badge", AUTO_RELEASE_BADGE));
    if (work.workKind) card.append(el("p", "upcoming-release-label", work.workKind));
    card.append(el("p", "upcoming-release-title", work.title));
    card.append(el("p", "auto-release-date", work.releaseOn ? `発売日：${formatDate(work.releaseOn)}（公式サイトの表示）` : "発売日：詳細未発表"));
    // 【2026-12-04 第2段】公式の作品ページに収録曲がはっきり書かれていれば、公式の表記のまま出す（曲名から songId は作らない）
    const discs = Array.isArray(work.contents?.discs) ? work.contents.discs.filter((disc) => Array.isArray(disc?.tracks) && disc.tracks.length > 0) : [];
    if (discs.length > 0) {
      if (work.contents.typeLabel) card.append(el("p", "auto-release-details", `TYPE：${work.contents.typeLabel}（公式の表記）`));
      discs.forEach((disc) => {
        const tracks = disc.tracks.map((track) => `${track.no}. ${track.title}`).join("／");
        card.append(el("p", "auto-release-details", `収録曲${disc.disc ? `（${disc.disc}）` : ""}：${tracks}`));
      });
      card.append(el("p", "auto-release-details", "特典：詳細未発表（公式の作品ページで確かめてから図鑑に足します）"));
    } else {
      card.append(el("p", "auto-release-details", `収録曲・TYPE・特典：${work.details ?? "詳細未発表"}`));
    }
    if (work.url) {
      const link = el("a", "auto-release-link", "公式ページを見る");
      link.href = work.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      card.append(link);
    }
    section.append(card);
  });
  return section;
}
