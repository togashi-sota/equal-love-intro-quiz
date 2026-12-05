// 曲の一覧の「公式で発表された新曲（自動取得）」の欄（2026-12-05 v438 新設・CONTRACTS F）。
//
// 自動更新の索引（data/auto-feed.json）の kind: "song"（公式 DISCOGRAPHY の作品ページの収録曲のうち、
// まだ songs.js に無い曲。playable: false）を、確かめ済みの曲（songs.js）とは分けて見せる。
// - songs.js にもう入った曲（索引が作られた後に人が足した曲）は、曲名のかぎで外す（二重に並べない）
// - 人の判断で登録済み・却下・保留にしたものは、索引の時点で外れている（hiddenKeys）
// - 音源・歌詞・コールの準備はまだ・クイズには出ない、を札で出す（js/songReadiness.js）
// ファイルを読み込むだけでは DOM に触れない（tests.html から読めるように）。

import { SONGS } from "./data/songs.js";
import { releaseTitleKey } from "./officialNewsCore.js";
import { getSongReadiness, buildSongReadinessLine } from "./songReadiness.js";

// 索引の項目から、曲の一覧に出す自動の新曲を選ぶ（新しい順・同じ曲名は1つ）
export function listAutoAnnouncedSongs(items, { songs = SONGS, limit = 10 } = {}) {
  const knownKeys = new Set(songs.map((song) => releaseTitleKey(song.title)).filter(Boolean));
  const seen = new Set();
  return (items ?? [])
    .filter((item) => item?.kind === "song" && typeof item.title === "string" && item.playable !== true)
    .filter((item) => {
      const key = releaseTitleKey(item.title);
      if (!key || knownKeys.has(key) || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => String(b.date ?? "").localeCompare(String(a.date ?? "")))
    .slice(0, limit);
}

function formatDate(isoDate) {
  const [year, month, day] = String(isoDate).split("-").map(Number);
  return `${year}年${month}月${day}日`;
}

// 欄（DOM）。出す曲が無いときは null
export function buildAutoAnnouncedSongsSection(items, { today, songs = SONGS } = {}) {
  const list = listAutoAnnouncedSongs(items, { songs });
  if (list.length === 0) return null;
  const section = document.createElement("section");
  section.className = "announced-songs-section";
  section.dataset.announcedSongs = "auto";
  const heading = document.createElement("p");
  heading.className = "announced-songs-heading";
  heading.textContent = "公式で発表された新曲（自動取得）";
  section.appendChild(heading);
  const note = document.createElement("p");
  note.className = "announced-songs-note";
  note.textContent = "公式サイトから自動で見つけた、まだこの一覧に入っていない曲です（アプリでは確認前）。音源・歌詞・コールの準備ができるまで、クイズには出ません。";
  section.appendChild(note);
  list.forEach((item) => {
    const card = document.createElement("div");
    card.className = "announced-song-card";
    card.dataset.autoFeedKey = item.key ?? "";
    const title = document.createElement("p");
    title.className = "announced-song-title";
    title.textContent = item.title;
    card.appendChild(title);
    if (item.date) {
      const meta = document.createElement("p");
      meta.className = "announced-song-meta";
      meta.textContent = `発売日：${formatDate(item.date)}`;
      card.appendChild(meta);
    }
    const line = buildSongReadinessLine(getSongReadiness(item, { today }));
    if (line) card.appendChild(line);
    if (item.source?.url) {
      const link = document.createElement("a");
      link.className = "announced-song-link";
      link.href = item.source.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "公式の作品ページを見る";
      card.appendChild(link);
    }
    section.appendChild(card);
  });
  return section;
}
