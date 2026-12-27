// ＝LOVEについて／年表／作品一覧の3タブ画面と、作品詳細画面を担当するファイル。
// 作品名・発売日・収録曲・センターは、workIdをキーにsongs.jsから都度組み立てる
// （discography.jsには公式リンク・補足説明だけを持たせ、二重管理を避ける。5-1章の設計方針を踏襲）。
//
// 年表は3種類のイベントを日付順にマージして表示する：
//   ①リリース：songs.js/discography.jsから自動生成
//   ②卒業：members.jsのgraduationDateから自動生成（historyEvents.jsには持たせない）
//   ③それ以外（結成発表・ライブ・周年等）：historyEvents.jsに手作業で登録したもの
// このマージ方式により、卒業日・発売日をhistoryEvents.js側に二重入力せずに済む。

import { describeDateStatus, describeScheduledTitle, OVERDUE_BADGE_TEXT } from "./releaseStatus.js";
import { CATEGORY } from "./data/songs.js";
import { MEMBER_STATUS, MEMBERS } from "./data/members.js";
import { getActiveMemberCount } from "./memberUtils.js";
import { buildActivityCard, sortActivitiesByDateDesc, getTodayInJapan } from "./membersScreen.js";
import { HISTORY_EVENT_STATUS } from "./data/historyEvents.js";
import { hiatusTimelineEntries } from "./songParticipation.js";
// 【2026-12-05 v438・CONTRACTS F】作品の詳細の曲の行にも、準備の状態の札（音源の準備がない新曲など）
import { getSongReadiness, buildSongReadinessLine, todayInJapanForSongs } from "./songReadiness.js";
import { LIVE_STATUS } from "./data/liveHistory.js";
import { buildMvThumbnailElement } from "./youtubeThumbnail.js";
import { onYoutubeConsentGranted } from "./youtubeConsentState.js";
import { SFX_EVENTS, playSfx } from "./soundManager.js";
import { buildGroupStageSection } from "./memberStageVoiceSection.js";
// 【v452 research】雑誌の掲載（＝LOVE名義。js/data/magazines.js）
import { buildGroupMagazinesSection } from "./magazinesSection.js";
import { buildGroupCommercialsSection } from "./commercialsSection.js";
// 【2026-10-31追加】作品詳細の「売上・チャート」欄（数値は js/data/cdSales.js。ページは js/cdSalesScreen.js）
import { CD_SALES_SINGLES, CD_SALES_ALBUMS } from "./data/cdSales.js";
import { sortSongsByTrackList, findTrackEntry } from "./data/discography.js";
// 【2026-12-04追加】公式サイトで発表された作品（自動取得・確認待ち）の欄
import { buildAutoReleaseSection } from "./autoReleaseSection.js";
import { getOfficialNewsSnapshot, onOfficialNewsDataChange } from "./officialNewsData.js";
import { formatCenterLine, createCenterEstimateBadge } from "./centerChart.js"; // 【v448 center】単独／W の書き分け・【v449 center2】［推定］

// workIdから種別が判定できない場合だけ使う、最後のフォールバック表示。
const WORK_TYPE_LABELS_FALLBACK = {
  single: "シングル",
  album: "アルバム",
  digital: "配信限定",
  special: "特別作品",
};

// 数字を英語の序数（1st/2nd/3rd/4th…）に変換する。
// 11・12・13だけは一の位に関わらず必ず"th"になる例外に対応している（21st/22nd/23rdは正しく変換される）。
function toOrdinal(number) {
  const remainder100 = number % 100;
  if (remainder100 >= 11 && remainder100 <= 13) return `${number}th`;
  const remainder10 = number % 10;
  if (remainder10 === 1) return `${number}st`;
  if (remainder10 === 2) return `${number}nd`;
  if (remainder10 === 3) return `${number}rd`;
  return `${number}th`;
}

// workId（例:"single-06"）から「6thシングル」「1stアルバム」「配信限定」「特別作品」のような
// 表示ラベルを組み立てる。番号はworkId自体から取り出すため、songs.js側に番号を
// 二重に持たせる必要がない（本人希望、年表・作品一覧・作品詳細のすべてでこの関数を使う）。
export function buildWorkTypeLabel(workId, type) {
  const numberMatch = workId.match(/-(\d+)$/);
  const number = numberMatch ? Number(numberMatch[1]) : null;

  if (type === "single" && number !== null) return `${toOrdinal(number)}シングル`;
  if (type === "album" && number !== null) return `${toOrdinal(number)}アルバム`;
  if (type === "digital") return "配信限定";
  if (type === "special") return "特別作品";
  return WORK_TYPE_LABELS_FALLBACK[type] ?? type;
}

// この画面が使うDOM要素一式。initDiscographyScreen()で受け取って保持する。
let elements = null;

// "YYYY-MM-DD" を "YYYY.MM.DD" のような表示用の文字列に変換する。
function formatDate(dateString) {
  if (!dateString) return "日付未確認";
  return dateString.replaceAll("-", ".");
}

// songs（SONGS配列）とdiscographyEntries（DISCOGRAPHY配列）を突き合わせ、
// 作品詳細画面の「センター」欄に何を表示するかを、曲データから自動判定する（2026-08-03）。
// songs.jsのcenterType（"single"/"double"/"none"、73行目付近のコメント参照）を優先的に使い、
// 曲IDを個別にハードコードしない。
//   - centerTypeが"none"（センターという概念がないと確認済み）：行自体を非表示にする
//     （vocalLabelをnullにして合図。renderWorkDetail側で非表示にする）
//   - centerがある：通常通り「センター」
//   - centerは無いがmembersが1人（ソロ曲）：「ソロ歌唱」
//   - centerは無いがmembersが複数：「歌唱メンバー」
//   - どれにも当てはまらない（本当に未調査）：「センター」ラベルのまま「未確認」表示
function resolveVocalInfo(titleSong) {
  if (titleSong?.centerType === "none") {
    return { vocalLabel: null, vocalNames: [] };
  }
  if (Array.isArray(titleSong?.center) && titleSong.center.length > 0) {
    // 【v448 center】センターが2人なら「Wセンター」、3人以上なら「N人センター」（「全員」は「センター」のまま）
    const names = titleSong.center.filter((name) => name !== "全員");
    const vocalLabel = names.length === 2 ? "Wセンター" : names.length >= 3 ? `${names.length}人センター` : "センター";
    return { vocalLabel, vocalNames: titleSong.center, vocalSong: titleSong };
  }
  if (Array.isArray(titleSong?.members) && titleSong.members.length === 1) {
    return { vocalLabel: "ソロ歌唱", vocalNames: titleSong.members };
  }
  if (Array.isArray(titleSong?.members) && titleSong.members.length > 1) {
    return { vocalLabel: "歌唱メンバー", vocalNames: titleSong.members };
  }
  return { vocalLabel: "センター", vocalNames: [] };
}

// 作品ごとに「代表曲（表題曲）のタイトル・発売日」と「収録曲一覧」を1つにまとめる。
// discography.js側にタイトル・発売日を持たせないための橋渡し役。
export function buildWorkSummaries(songs, discographyEntries) {
  const songsByWorkId = new Map();
  songs.forEach((song) => {
    if (!song.workId) return;
    if (!songsByWorkId.has(song.workId)) songsByWorkId.set(song.workId, []);
    songsByWorkId.get(song.workId).push(song);
  });

  return discographyEntries.map((entry) => {
    // 【2026-11-01 nx-nav】アルバムは公式の収録順に並べる（js/data/discography.js の ALBUM_TRACK_LISTS。無い作品は今までどおり）
    const workSongs = sortSongsByTrackList(songsByWorkId.get(entry.workId) ?? [], entry.trackList);
    // 表題曲があればそれを代表曲にする。配信限定シングル等、表題曲扱いの曲が
    // 無い作品では、収録曲の1曲目を代わりに使う。
    const titleSong = workSongs.find((song) => song.category === CATEGORY.TITLE_TRACK) ?? workSongs[0] ?? null;

    return {
      ...entry,
      title: titleSong ? titleSong.title : "（曲情報なし）",
      releaseDate: titleSong ? titleSong.releaseDate : null,
      ...resolveVocalInfo(titleSong),
      songs: workSongs,
    };
  });
}

// ---- ＝LOVEについてタブ ----

function buildTextBlock(label, data) {
  const wrapper = document.createElement("div");
  wrapper.className = "about-text-block";
  const heading = document.createElement("p");
  heading.className = "section-heading";
  heading.textContent = label;
  wrapper.appendChild(heading);
  const text = document.createElement("p");
  text.className = "about-text-body";
  text.textContent = data.text;
  wrapper.appendChild(text);
  return wrapper;
}

function buildMemberCountCard(members) {
  const card = document.createElement("div");
  card.className = "member-count-card";

  const founding = document.createElement("p");
  founding.className = "member-count-founding";
  founding.textContent = "結成時は12人体制でスタートしました";
  card.appendChild(founding);

  const current = document.createElement("div");
  current.className = "member-count-current";
  const badge = document.createElement("span");
  badge.className = "member-count-badge";
  badge.textContent = "現在";
  current.appendChild(badge);
  const text = document.createElement("span");
  text.textContent = `${getActiveMemberCount(members)}人体制で活動中`;
  current.appendChild(text);
  card.appendChild(current);

  return card;
}

function buildProducerCard(producer) {
  const card = document.createElement("div");
  card.className = "producer-card";

  const heading = document.createElement("p");
  heading.className = "section-heading";
  heading.textContent = "プロデューサー";
  card.appendChild(heading);

  const name = document.createElement("p");
  name.className = "producer-name";
  name.textContent = `${producer.name}（${producer.role}）`;
  card.appendChild(name);

  if (producer.facts?.length > 0) {
    const list = document.createElement("ul");
    list.className = "producer-facts";
    producer.facts.forEach((fact) => {
      const item = document.createElement("li");
      item.textContent = fact;
      list.appendChild(item);
    });
    card.appendChild(list);
  }

  const linkDefs = [
    { key: "x", label: "公式X" },
    { key: "instagram", label: "公式Instagram" },
    { key: "youtube", label: "公式YouTube" },
  ];
  linkDefs.forEach(({ key, label }) => {
    const url = producer.officialLinks?.[key];
    if (!url) return;
    const link = document.createElement("a");
    link.className = "official-link-button";
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = label;
    card.appendChild(link);
  });

  return card;
}

// ＝LOVE公式YouTubeチャンネル・イコノイジョイチャンネルの紹介と、主な再生リストの一覧
// （本人指示・2026-08-24追加）。再生リストがかなり多いため、チャンネルごとにアコーディオンで
// 開閉できるようにし、既定では閉じた状態にしておく（収録曲一覧の.single-groupと同じ考え方。
// URLの文字列そのものは画面に出さず、必ず「再生リスト名＋短い説明＋ボタン」の形にする）。
function buildYoutubePlaylistRow(playlist) {
  const row = document.createElement("div");
  row.className = "youtube-playlist-row";

  const info = document.createElement("div");
  info.className = "youtube-playlist-info";

  const name = document.createElement("p");
  name.className = "youtube-playlist-name";
  name.textContent = playlist.name;
  info.appendChild(name);

  const description = document.createElement("p");
  description.className = "youtube-playlist-description";
  description.textContent = playlist.description;
  info.appendChild(description);

  row.appendChild(info);

  const link = document.createElement("a");
  link.className = "youtube-playlist-link";
  link.href = playlist.url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.innerHTML = `
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7Z"/></svg>
    再生リストを見る
  `;
  row.appendChild(link);

  return row;
}

function buildYoutubeChannelGroup(channel) {
  const wrapper = document.createElement("div");
  wrapper.className = "youtube-channel-group";

  const header = document.createElement("button");
  header.type = "button";
  header.className = "youtube-channel-header";
  header.innerHTML = `
    <svg class="chevron" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M9 5l7 7-7 7" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
    <span class="youtube-channel-name">${channel.name}</span>
    <span class="youtube-channel-count-chip">${channel.playlists.length}件の再生リスト</span>
  `;
  header.addEventListener("click", () => {
    playSfx(SFX_EVENTS.UI_CLICK);
    wrapper.classList.toggle("is-open");
  });
  wrapper.appendChild(header);

  const body = document.createElement("div");
  body.className = "youtube-channel-body";

  const description = document.createElement("p");
  description.className = "youtube-channel-description";
  description.textContent = channel.description;
  body.appendChild(description);

  const channelLink = document.createElement("a");
  channelLink.className = "official-link-button";
  channelLink.href = channel.url;
  channelLink.target = "_blank";
  channelLink.rel = "noopener noreferrer";
  channelLink.textContent = "チャンネルを見る";
  body.appendChild(channelLink);

  const playlistHeading = document.createElement("p");
  playlistHeading.className = "youtube-playlist-heading";
  playlistHeading.textContent = "主な再生リスト";
  body.appendChild(playlistHeading);

  const list = document.createElement("div");
  list.className = "youtube-playlist-list";
  channel.playlists.forEach((playlist) => list.appendChild(buildYoutubePlaylistRow(playlist)));
  body.appendChild(list);

  wrapper.appendChild(body);
  return wrapper;
}

function buildYoutubeChannelsSection(youtubeChannels) {
  const wrapper = document.createElement("div");
  if (!youtubeChannels || youtubeChannels.length === 0) return wrapper;

  const heading = document.createElement("p");
  heading.className = "section-heading";
  heading.textContent = "＝LOVEの公式YouTube";
  wrapper.appendChild(heading);

  const list = document.createElement("div");
  list.className = "youtube-channels-list";
  youtubeChannels.forEach((channel) => list.appendChild(buildYoutubeChannelGroup(channel)));
  wrapper.appendChild(list);

  return wrapper;
}

// グループ冠番組・レギュラー番組のセクション（メンバー個人ではなく、グループ全体としての
// 活動）。カードの組み立てはメンバー個人活動と共通のbuildActivityCard()をそのまま使う
// （見た目・情報の持たせ方を個人・グループで揃えるため）。
function buildGroupActivitiesSection(groupActivities) {
  const wrapper = document.createElement("div");

  if (!groupActivities || groupActivities.length === 0) {
    return wrapper;
  }

  const heading = document.createElement("p");
  heading.className = "section-heading";
  heading.textContent = "グループ活動・レギュラー番組";
  wrapper.appendChild(heading);

  const list = document.createElement("div");
  list.className = "activity-list";
  sortActivitiesByDateDesc(groupActivities).forEach((activity) => list.appendChild(buildActivityCard(activity)));
  wrapper.appendChild(list);

  return wrapper;
}

const GROUP_LINK_LABELS = {
  website: "公式サイト",
  x: "公式X",
  instagram: "公式Instagram",
  tiktok: "公式TikTok",
  youtube: "公式YouTube",
  showroom: "公式SHOWROOM",
  store: "公式ストア",
};

function buildGroupLinksSection(officialLinks) {
  const wrapper = document.createElement("div");
  const availableLinks = Object.entries(officialLinks ?? {}).filter(([, url]) => url);

  if (availableLinks.length === 0) {
    const notice = document.createElement("p");
    notice.className = "empty-state-note";
    notice.textContent = "公式リンクは準備中です";
    wrapper.appendChild(notice);
    return wrapper;
  }

  availableLinks.forEach(([key, url]) => {
    const link = document.createElement("a");
    link.className = "official-link-button";
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = GROUP_LINK_LABELS[key] ?? key;
    wrapper.appendChild(link);
  });

  return wrapper;
}

// 姉妹グループ（＝LOVE以外の、指原莉乃プロデュースグループ）を紹介する小さなカード列。
// プロデューサー欄のすぐ近くに置く（本人指示）。メンバー一覧・楽曲一覧などは対象外で、
// グループ名・一言紹介・公式リンクだけを持つ最小限の紹介にとどめる。
function buildSisterGroupCard(group) {
  const card = document.createElement("div");
  card.className = "sister-group-card";

  const nameRow = document.createElement("p");
  nameRow.className = "sister-group-name";
  nameRow.textContent = group.name;
  const reading = document.createElement("span");
  reading.className = "sister-group-reading";
  reading.textContent = group.reading;
  nameRow.appendChild(reading);
  card.appendChild(nameRow);

  const description = document.createElement("p");
  description.className = "sister-group-description";
  description.textContent = group.description;
  card.appendChild(description);

  // 【2026-08-23追加】以前は＝LOVEについてページ内に「リーダー：山本杏奈」という単独表示が
  // あったが、姉妹グループカードのすぐ下にあって紛らわしい（＝LOVE自身のリーダー表記なのに
  // 姉妹グループのリーダーのように見えてしまう）ため削除し、代わりに各姉妹グループ自身の
  // リーダーをこのカード内に小さく表示する形にした（本人指示）。
  if (group.leader) {
    const leaderLine = document.createElement("p");
    leaderLine.className = "sister-group-leader";
    leaderLine.textContent = `リーダー：${group.leader}`;
    card.appendChild(leaderLine);
  }

  const linkDefs = [
    { key: "website", label: "公式サイト" },
    { key: "youtube", label: "公式YouTube" },
  ];
  const linkRow = document.createElement("div");
  linkRow.className = "sister-group-links";
  linkDefs.forEach(({ key, label }) => {
    const url = group.officialLinks?.[key];
    if (!url) return;
    const link = document.createElement("a");
    link.className = "official-link-button";
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = label;
    linkRow.appendChild(link);
  });
  card.appendChild(linkRow);

  return card;
}

// ＝LOVE公式の個人ファンクラブアプリ「＝LOVE LINK」を紹介するカード。
// sister-group-cardと同じ見た目のクラスを流用し、他の公式サービス紹介と統一感を持たせる
// （本人指示：既存デザインを崩さず、他の公式サービスと統一感のあるカードにする。2026-08-23新設）。
// メンバー個別の＝LOVE LINKページはmembers.jsのofficialLinks.others側（メンバー詳細画面）に
// 別途追加しており、このカードはサービス自体の紹介・公式サイト/ストアへの導線に専念する。
// ＝LOVE Official Fan Club（従来型の有料会員制ファンクラブ）を紹介するカード。
// ＝LOVE LINK（buildFanClubAppCard、個人メッセージアプリ）とは別サービスなので、
// 混同されないよう見出し・説明文を分けて掲載する。料金は「新規入会」と「継続会員」の
// 2本立てで必ず説明し、価格改定前の440円だけを表示しないよう注意する
// （本人指示。2026-08-23新設）。
function buildOfficialFanClubCard(officialFanClub) {
  const wrapper = document.createElement("div");
  if (!officialFanClub) return wrapper;

  const heading = document.createElement("p");
  heading.className = "section-heading";
  heading.textContent = officialFanClub.name;
  wrapper.appendChild(heading);

  const card = document.createElement("div");
  card.className = "sister-group-card";

  if (officialFanClub.description) {
    const description = document.createElement("p");
    description.className = "sister-group-description";
    description.textContent = officialFanClub.description.text;
    card.appendChild(description);
  }

  if (officialFanClub.pricingNote) {
    const pricing = document.createElement("p");
    pricing.className = "sister-group-leader";
    pricing.textContent = officialFanClub.pricingNote.text;
    card.appendChild(pricing);
  }

  if (officialFanClub.benefits?.length > 0) {
    const benefitsList = document.createElement("ul");
    benefitsList.className = "producer-facts";
    officialFanClub.benefits.forEach((benefit) => {
      const item = document.createElement("li");
      item.textContent = benefit;
      benefitsList.appendChild(item);
    });
    card.appendChild(benefitsList);
  }

  const linkDefs = [
    { key: "join", label: "入会・詳細はこちら" },
    { key: "website", label: "ファンクラブを見る" },
  ];
  const linkRow = document.createElement("div");
  linkRow.className = "sister-group-links";
  linkDefs.forEach(({ key, label }) => {
    const url = officialFanClub.officialLinks?.[key];
    if (!url) return;
    const link = document.createElement("a");
    link.className = "official-link-button";
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = label;
    linkRow.appendChild(link);
  });
  card.appendChild(linkRow);

  wrapper.appendChild(card);
  return wrapper;
}

// 公式グッズショップへの導線。officialLinks.storeと同じURLだが、ファンクラブ紹介の近くに
// 説明文付きで改めて紹介する（本人指示。具体的な商品は書かず、導線のみでよい）。
function buildOfficialShopCard(officialShop) {
  const wrapper = document.createElement("div");
  if (!officialShop) return wrapper;

  const card = document.createElement("div");
  card.className = "sister-group-card";

  const nameRow = document.createElement("p");
  nameRow.className = "sister-group-name";
  nameRow.textContent = "＝LOVE OFFICIAL SHOP";
  card.appendChild(nameRow);

  const description = document.createElement("p");
  description.className = "sister-group-description";
  description.textContent = officialShop.description;
  card.appendChild(description);

  const linkRow = document.createElement("div");
  linkRow.className = "sister-group-links";
  const link = document.createElement("a");
  link.className = "official-link-button";
  link.href = officialShop.url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = "公式グッズを見る";
  linkRow.appendChild(link);
  card.appendChild(linkRow);

  wrapper.appendChild(card);
  return wrapper;
}

function buildFanClubAppCard(fanClubApp) {
  const wrapper = document.createElement("div");
  if (!fanClubApp) return wrapper;

  const heading = document.createElement("p");
  heading.className = "section-heading";
  heading.textContent = "＝LOVE LINK（公式個人ファンクラブアプリ）";
  wrapper.appendChild(heading);

  const card = document.createElement("div");
  card.className = "sister-group-card";

  const nameRow = document.createElement("p");
  nameRow.className = "sister-group-name";
  nameRow.textContent = fanClubApp.name;
  card.appendChild(nameRow);

  if (fanClubApp.description) {
    const description = document.createElement("p");
    description.className = "sister-group-description";
    description.textContent = fanClubApp.description.text;
    card.appendChild(description);
  }

  const linkDefs = [
    { key: "website", label: "公式サイト" },
    { key: "appStore", label: "App Store" },
    { key: "googlePlay", label: "Google Play" },
  ];
  const linkRow = document.createElement("div");
  linkRow.className = "sister-group-links";
  linkDefs.forEach(({ key, label }) => {
    const url = fanClubApp.officialLinks?.[key];
    if (!url) return;
    const link = document.createElement("a");
    link.className = "official-link-button";
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = label;
    linkRow.appendChild(link);
  });
  card.appendChild(linkRow);

  wrapper.appendChild(card);
  return wrapper;
}

// ＝LOVEのライブ衣装・MV衣装を数多く手がけるクリエイティブディレクターを紹介するカード。
// プロデューサーカードと同じ見た目（.producer-card）を流用し、「指原莉乃と並ぶ重要な
// 裏方の一人」という位置づけを表現する（本人指示。2026-08-23新設）。
function buildCostumeDirectorCard(costumeCreativeDirector) {
  const wrapper = document.createElement("div");
  if (!costumeCreativeDirector) return wrapper;

  const heading = document.createElement("p");
  heading.className = "section-heading";
  heading.textContent = "衣装を支える人";
  wrapper.appendChild(heading);

  const card = document.createElement("div");
  card.className = "producer-card";

  const name = document.createElement("p");
  name.className = "producer-name";
  name.textContent = `${costumeCreativeDirector.name}（${costumeCreativeDirector.role}）`;
  card.appendChild(name);

  if (costumeCreativeDirector.introduction) {
    const description = document.createElement("p");
    description.className = "sister-group-description";
    description.textContent = costumeCreativeDirector.introduction.text;
    card.appendChild(description);
  }

  const linkDefs = [
    { key: "x", label: "公式X" },
    { key: "website", label: "オサレカンパニー公式サイト" },
  ];
  linkDefs.forEach(({ key, label }) => {
    const url = costumeCreativeDirector.officialLinks?.[key];
    if (!url) return;
    const link = document.createElement("a");
    link.className = "official-link-button";
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = label;
    card.appendChild(link);
  });

  wrapper.appendChild(card);
  return wrapper;
}

// ＝LOVE・≠MEメンバーが出演したドラマ・映像作品を紹介するカード。
// sister-group-cardと同じ見た目を流用しつつ、W主題歌の一覧だけは専用の小さなリストで表示する。
// ＝LOVE本編の主題歌（好きって、言えなかった）には、収録曲一覧へ直接移動できるボタンを付ける
// （本人指示：ドラマ紹介⇔楽曲ページを相互リンクさせたい。js/main.jsのapp-navigateイベント経由。
// 2026-08-23新設）。
function buildDramaCard(drama) {
  const card = document.createElement("div");
  card.className = "sister-group-card";

  const nameRow = document.createElement("p");
  nameRow.className = "sister-group-name";
  nameRow.textContent = `『${drama.title}』`;
  card.appendChild(nameRow);

  const broadcastRow = document.createElement("p");
  broadcastRow.className = "sister-group-reading";
  broadcastRow.textContent = `${drama.broadcastYear} ／ ${drama.broadcastDetail}`;
  card.appendChild(broadcastRow);

  const description = document.createElement("p");
  description.className = "sister-group-description";
  description.textContent = drama.summary;
  card.appendChild(description);

  if (drama.castNote) {
    const castNote = document.createElement("p");
    castNote.className = "sister-group-description";
    castNote.textContent = drama.castNote.text;
    card.appendChild(castNote);
  }

  if (drama.themeSongs?.length > 0) {
    const themeSongsHeading = document.createElement("p");
    themeSongsHeading.className = "sister-group-description";
    themeSongsHeading.textContent = "W主題歌：";
    card.appendChild(themeSongsHeading);

    const themeSongsList = document.createElement("ul");
    themeSongsList.className = "producer-facts";
    drama.themeSongs.forEach((themeSong) => {
      const item = document.createElement("li");
      const label = [themeSong.group, themeSong.title, themeSong.note].filter(Boolean).join(" ／ ");
      if (themeSong.group === "＝LOVE") {
        const navButton = document.createElement("button");
        navButton.type = "button";
        navButton.className = "track-credit-link";
        navButton.textContent = `${label}（楽曲一覧へ）`;
        navButton.addEventListener("click", () => {
          playSfx(SFX_EVENTS.UI_CLICK);
          window.dispatchEvent(new CustomEvent("app-navigate", { detail: { screen: "songlist" } }));
        });
        item.appendChild(navButton);
      } else {
        item.textContent = label;
      }
      themeSongsList.appendChild(item);
    });
    card.appendChild(themeSongsList);
  }

  const linkDefs = [
    { key: "website", label: "ドラマ公式サイト" },
    { key: "news", label: "出演情報を見る" },
  ];
  const linkRow = document.createElement("div");
  linkRow.className = "sister-group-links";
  linkDefs.forEach(({ key, label }) => {
    const url = drama.officialLinks?.[key];
    if (!url) return;
    const link = document.createElement("a");
    link.className = "official-link-button";
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = label;
    linkRow.appendChild(link);
  });
  card.appendChild(linkRow);

  return card;
}

// 【2026-10-01新設】＝LOVEがアニメの主題歌（OP/ED）を担当した作品のカード（「ANIME SONG」欄）。
// データは groupInfo.animeSongs。見た目はドラマ・舞台カードと同じ .sister-group-card を流用し、
// ボタンは「アニメ公式／作品情報」「＝LOVE公式情報」の2つに絞って、補助リンク（MV・シングル情報など）は
// カード下部の小さな文字リンクにしている（スマホでボタンが増えすぎないようにするため）。
function buildAnimeSongCard(song) {
  const card = document.createElement("div");
  card.className = "sister-group-card anime-song-card";
  card.dataset.songId = song.id;

  const name = document.createElement("p");
  name.className = "sister-group-name";
  name.textContent = `『${song.title}』`;
  card.appendChild(name);

  const relation = document.createElement("p");
  relation.className = "sister-group-reading";
  relation.textContent = `${song.year} ／ アニメ『${song.animeTitle}』`;
  card.appendChild(relation);

  const themeRow = document.createElement("p");
  themeRow.className = "sister-group-reading";
  const themeTag = document.createElement("span");
  themeTag.className = `anime-song-theme-tag is-${song.themeType.toLowerCase()}`;
  themeTag.textContent = song.themeType === "OP" ? "オープニングテーマ（OP）" : "エンディングテーマ（ED）";
  themeRow.appendChild(themeTag);
  if (song.broadcast) {
    themeRow.appendChild(document.createTextNode(` ${song.broadcast}`));
  }
  card.appendChild(themeRow);

  const description = document.createElement("p");
  description.className = "sister-group-description";
  description.textContent = song.description;
  card.appendChild(description);

  // 作詞・作曲・編曲が全部同じ人なら「作詞・作曲・編曲：○○」にまとめる
  const credits = document.createElement("p");
  credits.className = "sister-group-description anime-song-credits";
  if (song.lyrics && song.lyrics === song.composer && song.composer === song.arranger) {
    credits.textContent = `作詞・作曲・編曲：${song.lyrics}`;
  } else {
    credits.textContent = [
      song.lyrics && `作詞：${song.lyrics}`,
      song.composer && `作曲：${song.composer}`,
      song.arranger && `編曲：${song.arranger}`,
    ].filter(Boolean).join(" ／ ");
  }
  card.appendChild(credits);

  if (song.voiceCast?.length > 0) {
    const castHeading = document.createElement("p");
    castHeading.className = "sister-group-description";
    castHeading.textContent = "＝LOVEメンバーも声優として出演：";
    card.appendChild(castHeading);
    const castList = document.createElement("ul");
    castList.className = "producer-facts anime-song-cast";
    song.voiceCast.forEach((entry) => {
      const memberName = MEMBERS.find((member) => member.id === entry.memberId)?.name ?? entry.memberId;
      const item = document.createElement("li");
      item.textContent = `${memberName} ／ ${entry.role} 役`;
      castList.appendChild(item);
    });
    card.appendChild(castList);
  }

  const appendLink = (parent, className, label, url) => {
    const link = document.createElement("a");
    link.className = className;
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = label;
    parent.appendChild(link);
  };

  const buttonRow = document.createElement("div");
  buttonRow.className = "sister-group-links";
  if (song.animeUrl) appendLink(buttonRow, "official-link-button", song.animeUrlLabel ?? "アニメ公式サイト", song.animeUrl);
  if (song.equalLoveUrl) appendLink(buttonRow, "official-link-button", "＝LOVE公式情報", song.equalLoveUrl);
  card.appendChild(buttonRow);

  const subLinks = [...(song.mvUrl ? [{ label: "MVを見る", url: song.mvUrl }] : []), ...(song.subLinks ?? [])];
  if (subLinks.length > 0) {
    const subRow = document.createElement("p");
    subRow.className = "anime-song-sub-links";
    subLinks.forEach((entry) => appendLink(subRow, "anime-song-sub-link", entry.label, entry.url));
    card.appendChild(subRow);
  }
  return card;
}

// 該当データが無ければ空のdivを返す（呼び出し側は無条件にappendしてよい）。
export function buildAnimeSongSection(animeSongs) {
  const wrapper = document.createElement("div");
  if (!animeSongs || animeSongs.length === 0) return wrapper;

  const heading = document.createElement("p");
  heading.className = "section-heading";
  heading.textContent = "ANIME SONG";
  const sub = document.createElement("span");
  sub.className = "stage-voice-heading-sub";
  sub.textContent = "　アニメ主題歌（＝LOVEが担当した作品）";
  heading.appendChild(sub);
  wrapper.appendChild(heading);

  const list = document.createElement("div");
  list.className = "sister-group-list";
  animeSongs.forEach((song) => list.appendChild(buildAnimeSongCard(song)));
  wrapper.appendChild(list);
  return wrapper;
}

function buildDramaSection(dramaAppearances) {
  const wrapper = document.createElement("div");
  if (!dramaAppearances || dramaAppearances.length === 0) return wrapper;

  const heading = document.createElement("p");
  heading.className = "section-heading";
  heading.textContent = "ドラマ・映像作品";
  wrapper.appendChild(heading);

  const list = document.createElement("div");
  list.className = "sister-group-list";
  dramaAppearances.forEach((drama) => list.appendChild(buildDramaCard(drama)));
  wrapper.appendChild(list);

  return wrapper;
}

// ＝LOVE・≠ME・≒JOYの3グループ合同で展開している公式ゲーム等を紹介するカード。
// ＝LOVE LINK（buildFanClubAppCard）と同じsister-group-cardを流用し、他の公式サービス
// 紹介と統一感を持たせる（本人指示。2026-08-23新設）。
function buildRelatedGameCard(game) {
  const card = document.createElement("div");
  card.className = "sister-group-card";

  const nameRow = document.createElement("p");
  nameRow.className = "sister-group-name";
  nameRow.textContent = game.name;
  card.appendChild(nameRow);

  if (game.description) {
    const description = document.createElement("p");
    description.className = "sister-group-description";
    description.textContent = game.description.text;
    card.appendChild(description);
  }

  const linkDefs = [
    { key: "website", label: "公式サイト" },
    { key: "x", label: "公式X" },
    { key: "appStore", label: "App Store" },
    { key: "googlePlay", label: "Google Play" },
  ];
  const linkRow = document.createElement("div");
  linkRow.className = "sister-group-links";
  linkDefs.forEach(({ key, label }) => {
    const url = game.officialLinks?.[key];
    if (!url) return;
    const link = document.createElement("a");
    link.className = "official-link-button";
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = label;
    linkRow.appendChild(link);
  });
  card.appendChild(linkRow);

  return card;
}

function buildRelatedGamesSection(relatedGames) {
  const wrapper = document.createElement("div");
  if (!relatedGames || relatedGames.length === 0) return wrapper;

  const heading = document.createElement("p");
  heading.className = "section-heading";
  heading.textContent = "＝LOVE関連公式サービス・ゲーム";
  wrapper.appendChild(heading);

  const list = document.createElement("div");
  list.className = "sister-group-list";
  relatedGames.forEach((game) => list.appendChild(buildRelatedGameCard(game)));
  wrapper.appendChild(list);

  return wrapper;
}

// ＝LOVEと姉妹グループによる合同楽曲を紹介するカード。sister-group-cardと同じ見た目を流用し、
// 参加グループのバッジ・年・説明文・（あれば）クレジット・MVを見るボタンを表示する
// （本人指示：姉妹グループが増えるにつれ合同楽曲の規模も広がった流れが伝わる構成に。2026-08-23新設）。
function buildCollaborationSongCard(song) {
  const card = document.createElement("div");
  card.className = "sister-group-card";

  const nameRow = document.createElement("p");
  nameRow.className = "sister-group-name";
  nameRow.textContent = song.title;
  const yearSpan = document.createElement("span");
  yearSpan.className = "sister-group-reading";
  yearSpan.textContent = song.year;
  nameRow.appendChild(yearSpan);
  card.appendChild(nameRow);

  const groupsLine = document.createElement("p");
  groupsLine.className = "sister-group-leader";
  groupsLine.textContent = song.participatingGroups.join(" × ");
  card.appendChild(groupsLine);

  const description = document.createElement("p");
  description.className = "sister-group-description";
  description.textContent = song.description;
  card.appendChild(description);

  if (song.credits) {
    const credits = document.createElement("p");
    credits.className = "sister-group-leader";
    credits.textContent = song.credits;
    card.appendChild(credits);
  }

  if (song.mvUrl) {
    // MVサムネイル（2026-08-25追加、本人指示）：収録曲一覧と同じ考え方で、公式YouTubeの
    // サムネイル画像URLをそのまま参照するだけ（js/youtubeThumbnail.js、収録曲一覧と共通の
    // ヘルパー）。「MVを見る」ボタンは既存のまま残し、サムネイルはその上に追加する。
    const thumbLink = buildMvThumbnailElement(song.mvUrl, { ariaLabel: `${song.title}のMVを見る`, title: song.title, kindLabel: "MV", failMode: "hide" }); // 【v452 ux】読めないときは隠す（下に［MVを見る］）
    if (thumbLink) {
      card.appendChild(thumbLink);
    }

    const mvLink = document.createElement("a");
    mvLink.className = "mv-link-button";
    mvLink.href = song.mvUrl;
    mvLink.target = "_blank";
    mvLink.rel = "noopener noreferrer";
    mvLink.innerHTML = `
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7Z"/></svg>
      MVを見る
    `;
    card.appendChild(mvLink);
  }

  return card;
}

function buildCollaborationSongsSection(collaborationSongs) {
  const wrapper = document.createElement("div");
  if (!collaborationSongs || collaborationSongs.length === 0) return wrapper;

  const heading = document.createElement("p");
  heading.className = "section-heading";
  heading.textContent = "グループ合同楽曲";
  wrapper.appendChild(heading);

  const list = document.createElement("div");
  list.className = "sister-group-list";
  collaborationSongs.forEach((song) => list.appendChild(buildCollaborationSongCard(song)));
  wrapper.appendChild(list);

  return wrapper;
}

function buildSisterGroupsSection(sisterGroups) {
  const wrapper = document.createElement("div");
  if (!sisterGroups || sisterGroups.length === 0) return wrapper;

  const heading = document.createElement("p");
  heading.className = "section-heading";
  heading.textContent = "姉妹グループ";
  wrapper.appendChild(heading);

  const list = document.createElement("div");
  list.className = "sister-group-list";
  sisterGroups.forEach((group) => list.appendChild(buildSisterGroupCard(group)));
  wrapper.appendChild(list);

  return wrapper;
}

function renderAboutTab(members, groupInfo, groupActivities, sisterGroups) {
  elements.aboutContent.innerHTML = "";

  if (groupInfo.introduction) {
    elements.aboutContent.appendChild(buildTextBlock("＝LOVEについて", groupInfo.introduction));
  }
  if (groupInfo.nameOrigin) {
    elements.aboutContent.appendChild(buildTextBlock("グループ名の由来", groupInfo.nameOrigin));
  }
  if (groupInfo.formationSummary) {
    elements.aboutContent.appendChild(buildTextBlock("結成からデビューまで", groupInfo.formationSummary));
  }

  elements.aboutContent.appendChild(buildMemberCountCard(members));

  if (groupInfo.producer) {
    elements.aboutContent.appendChild(buildProducerCard(groupInfo.producer));
  }

  elements.aboutContent.appendChild(buildCostumeDirectorCard(groupInfo.costumeCreativeDirector));

  elements.aboutContent.appendChild(buildSisterGroupsSection(sisterGroups));

  elements.aboutContent.appendChild(buildCollaborationSongsSection(groupInfo.collaborationSongs));

  elements.aboutContent.appendChild(buildYoutubeChannelsSection(groupInfo.youtubeChannels));

  elements.aboutContent.appendChild(buildGroupActivitiesSection(groupActivities));

  elements.aboutContent.appendChild(buildDramaSection(groupInfo.dramaAppearances));

  // ドラマ・映像作品の直下：全員出演の舞台作品（個人ページと同じ memberStageVoice.js のデータを再利用）
  elements.aboutContent.appendChild(buildGroupStageSection());

  // STAGEの直下：＝LOVEが担当したアニメ主題歌（OP/ED）
  elements.aboutContent.appendChild(buildAnimeSongSection(groupInfo.animeSongs));

  // ANIME SONG の直下：＝LOVE全員のCM・広告・企業タイアップ（2026-10-23新設。js/data/commercials.js）
  elements.aboutContent.appendChild(buildGroupCommercialsSection());
  // CM・AD の直下：告知に個人名が無い、＝LOVE名義の雑誌の掲載（【v452 research】）
  elements.aboutContent.appendChild(buildGroupMagazinesSection());

  const linksHeading = document.createElement("p");
  linksHeading.className = "section-heading";
  linksHeading.textContent = "＝LOVE公式リンク";
  elements.aboutContent.appendChild(linksHeading);
  elements.aboutContent.appendChild(buildGroupLinksSection(groupInfo.officialLinks));

  elements.aboutContent.appendChild(buildOfficialFanClubCard(groupInfo.officialFanClub));
  elements.aboutContent.appendChild(buildOfficialShopCard(groupInfo.officialShop));

  elements.aboutContent.appendChild(buildFanClubAppCard(groupInfo.fanClubApp));

  elements.aboutContent.appendChild(buildRelatedGamesSection(groupInfo.relatedGames));
}

// ---- 年表タブ ----

// 【2026-12-05 v438】年表の出来事の「予定」の札（js/data/historyEvents.js の status: "scheduled"）。
// 題の終わりの「（開催予定）」「（出演予定）」は札に移して、題からは外して見せる（データの題はそのまま。質問AI などが読む）。
// 日付を過ぎても実績には変えず、「日程を過ぎました（〜の記録は確認待ち）」と出す（v460：文は releaseStatus.js の pastScheduleText）（公式の記録で確かめてからデータを直す）。
// 【v460 auto9】判定は共通の部品（js/releaseStatus.js の describeScheduledTitle）。当日は「本日開催」の札も出る
export function describeTimelineStatus(event, today) {
  if (event?.status !== HISTORY_EVENT_STATUS.SCHEDULED) return { title: event?.title ?? "", badge: null };
  const title = String(event.title ?? "");
  const scheduled = describeScheduledTitle(title, { date: event.date, endDate: event.endDate ?? null }, today ?? undefined);
  if (scheduled.hasSuffix && scheduled.badge) return { title: scheduled.title, badge: scheduled.badge };
  // 題に「（〜予定）」が無い予定：日付だけで札を決める（今までと同じ）
  const passed = typeof event.date === "string" && typeof today === "string" && event.date < today;
  if (passed) return { title, badge: { text: OVERDUE_BADGE_TEXT, className: "is-overdue" } };
  return { title, badge: { text: "予定", className: "is-scheduled" } };
}

function buildTimelineItem(date, title, typeClass, badge = null) {
  const item = document.createElement("div");
  item.className = `timeline-item ${typeClass}`;

  const dateElement = document.createElement("p");
  dateElement.className = "timeline-date";
  dateElement.textContent = formatDate(date);
  item.appendChild(dateElement);

  const titleElement = document.createElement("p");
  titleElement.className = "timeline-title";
  titleElement.textContent = title;
  if (badge) {
    item.classList.add("is-scheduled");
    const badgeElement = document.createElement("span");
    badgeElement.className = `timeline-status ${badge.className}`;
    badgeElement.textContent = badge.text;
    titleElement.append(" ", badgeElement);
  }
  item.appendChild(titleElement);

  return item;
}

// リリース・卒業・その他の手作業イベントを1本の年表データにマージする。
// dateが無いイベント（発売日未確認の作品等）は年表には出さない（並び替えができないため）。
// 【2026-12-05 v438】出来事の種類（type）を凡例どおりの色に（以前は全部「結成・グループの節目」の色だった）
const HISTORY_TYPE_CLASSES = { milestone: "type-milestone", live: "type-live", anniversary: "type-anniversary" };

export function buildTimelineEntries(members, workSummaries, historyEvents, today = getTodayInJapan()) {
  const releaseEntries = workSummaries
    .filter((work) => work.releaseDate)
    .map((work) => ({
      date: work.releaseDate,
      title: `${buildWorkTypeLabel(work.workId, work.type)}「${work.title}」発売`,
      typeClass: "type-release",
    }));

  const graduationEntries = members
    .filter((member) => member.status === MEMBER_STATUS.GRADUATED && member.graduationDate)
    .map((member) => ({
      date: member.graduationDate,
      title: `${member.name} 卒業`,
      typeClass: "type-graduation",
    }));

  const milestoneEntries = historyEvents.map((event) => {
    const { title, badge } = describeTimelineStatus(event, today);
    return { date: event.date, title, typeClass: HISTORY_TYPE_CLASSES[event.type] ?? "type-milestone", badge };
  });

  // 【v447 history】メンバーの活動休止・再開（js/data/groupHistory.js の記録から作る。卒業と同じく、年表のデータには写さない）
  const hiatusEntries = hiatusTimelineEntries().map((entry) => ({ date: entry.date, title: entry.title, typeClass: "type-milestone" }));

  return [...releaseEntries, ...graduationEntries, ...milestoneEntries, ...hiatusEntries];
}

// 年表の丸の色が何を表すかの凡例。type-release/type-graduation/type-milestoneの色分けは
// css/style.cssの.timeline-item系クラスと対応させている（初めて見る人にも分かるよう2026-08-03追加）。
const TIMELINE_LEGEND_ITEMS = [
  { typeClass: "type-release", label: "シングル・アルバム等のリリース" },
  { typeClass: "type-graduation", label: "メンバーの卒業" },
  { typeClass: "type-milestone", label: "結成・グループの節目" },
  { typeClass: "type-live", label: "初出演・初単独公演など" },
  { typeClass: "type-anniversary", label: "周年記念コンサート" },
];

function buildTimelineLegend() {
  const wrapper = document.createElement("div");
  wrapper.className = "timeline-legend";
  TIMELINE_LEGEND_ITEMS.forEach((item) => {
    const chip = document.createElement("span");
    chip.className = "timeline-legend-chip";
    const dot = document.createElement("span");
    dot.className = `timeline-legend-dot ${item.typeClass}`;
    chip.appendChild(dot);
    chip.appendChild(document.createTextNode(item.label));
    wrapper.appendChild(chip);
  });
  return wrapper;
}

function renderHistoryTab(members, workSummaries, historyEvents) {
  const entriesAscending = buildTimelineEntries(members, workSummaries, historyEvents).sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  elements.timeline.innerHTML = "";
  elements.timeline.appendChild(buildTimelineLegend());
  let currentYear = null;
  entriesAscending.forEach((entry) => {
    const year = entry.date.slice(0, 4);
    if (year !== currentYear) {
      currentYear = year;
      const yearHeading = document.createElement("p");
      yearHeading.className = "timeline-year";
      yearHeading.textContent = year;
      elements.timeline.appendChild(yearHeading);
    }
    elements.timeline.appendChild(buildTimelineItem(entry.date, entry.title, entry.typeClass, entry.badge ?? null));
  });
}

// ---- 作品一覧タブ ----

function buildWorkCard(work) {
  const card = document.createElement("button");
  card.type = "button";
  card.className = "work-card";
  card.addEventListener("click", () => {
    playSfx(SFX_EVENTS.UI_CLICK);
    elements.onSelectWork(work.workId);
  });

  const info = document.createElement("div");
  info.className = "work-card-info";

  const typeTag = document.createElement("span");
  typeTag.className = "work-card-type";
  typeTag.textContent = buildWorkTypeLabel(work.workId, work.type);
  info.appendChild(typeTag);

  const title = document.createElement("p");
  title.className = "work-card-title";
  title.textContent = work.title;
  info.appendChild(title);

  const date = document.createElement("p");
  date.className = "work-card-date";
  date.textContent = formatDate(work.releaseDate);
  info.appendChild(date);

  card.appendChild(info);
  card.appendChild(buildChevron());

  return card;
}

function buildChevron() {
  const chevron = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  chevron.setAttribute("class", "work-card-chevron");
  chevron.setAttribute("viewBox", "0 0 24 24");
  chevron.setAttribute("fill", "none");
  chevron.setAttribute("aria-hidden", "true");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", "M9 5 16 12 9 19");
  path.setAttribute("stroke", "currentColor");
  path.setAttribute("stroke-width", "2.4");
  path.setAttribute("stroke-linecap", "round");
  path.setAttribute("stroke-linejoin", "round");
  chevron.appendChild(path);
  return chevron;
}

// 発売前の作品（js/data/upcomingRelease.js）を知らせる小さなカード。
// 通常のwork-cardとは別枠で扱う（曲データがまだ無く、タップしても作品詳細を開けないため）。
function buildUpcomingReleaseCard(upcomingRelease) {
  const card = document.createElement("div");
  card.className = "upcoming-release-card";

  const badge = document.createElement("span");
  badge.className = "upcoming-release-badge";
  // 【v460 auto9】札は日付で決める（js/releaseStatus.js）：前「発売予定」／当日「本日発売」／後「発売日を過ぎました」
  // （発売日を過ぎたら upcomingRelease.js を null に戻して図鑑へ移す決まり。移すまでのあいだ「発売予定」と言い続けない）
  const releaseStatus = describeDateStatus({ date: upcomingRelease.releaseDate, kind: "release" });
  badge.textContent = releaseStatus.label || (releaseStatus.isPast ? "発売日を過ぎました" : "発売予定");
  card.appendChild(badge);

  const label = document.createElement("p");
  label.className = "upcoming-release-label";
  label.textContent = buildWorkTypeLabel(`single-${upcomingRelease.singleNumber}`, upcomingRelease.workType);
  card.appendChild(label);

  const title = document.createElement("p");
  title.className = "upcoming-release-title";
  title.textContent = upcomingRelease.title;
  card.appendChild(title);

  const date = document.createElement("p");
  date.className = "upcoming-release-date";
  date.textContent = `${formatDate(upcomingRelease.releaseDate)} 発売`;
  card.appendChild(date);

  const officialUrl = upcomingRelease.officialLinks?.official;
  if (officialUrl) {
    const link = document.createElement("a");
    link.className = "official-link-button";
    link.href = officialUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "公式サイトを見る";
    card.appendChild(link);
  }

  return card;
}

function renderWorksTab(workSummaries, upcomingRelease) {
  // 作品一覧も年表タブと同じ古い順（結成→現在）にする。同じ画面の複数タブで
  // 読む方向が逆にならないようにするための判断（本人と合意済み、詳細は14章参照）。
  const worksAscending = [...workSummaries].sort((a, b) =>
    (a.releaseDate ?? "").localeCompare(b.releaseDate ?? "")
  );

  elements.workList.innerHTML = "";
  if (upcomingRelease) {
    elements.workList.appendChild(buildUpcomingReleaseCard(upcomingRelease));
  }
  renderAutoReleaseSection();
  worksAscending.forEach((work) => {
    elements.workList.appendChild(buildWorkCard(work));
  });
}

// 【2026-12-04追加】自動取得の作品の欄を、発売予定のカードのすぐ下に入れる（あれば入れ替える）。
// 公式の自動取得データはアプリの起動のあとに届くので、届いたときにも入れ直す
let autoReleaseListening = false;
function renderAutoReleaseSection() {
  if (!elements.workList) return;
  elements.workList.querySelector("[data-auto-release]")?.remove();
  const section = buildAutoReleaseSection(getOfficialNewsSnapshot());
  if (section) {
    const upcoming = elements.workList.querySelector(".upcoming-release-card:not(.auto-release-card)");
    if (upcoming) upcoming.after(section);
    else elements.workList.prepend(section);
  }
  if (!autoReleaseListening) {
    autoReleaseListening = true;
    onOfficialNewsDataChange(() => renderAutoReleaseSection());
  }
}

// タブ切替（＝LOVEについて／年表／作品一覧／ライブ）。画面遷移は伴わず、同じ画面内の表示だけを切り替える。
const TAB_NAMES = ["about", "history", "works", "live"];

// ---- ライブタブ ----
// 【2026-10-28変更・本人指示】ライブ履歴・セットリスト・ライブ映像は【ライブ】ページ（#live-hub-screen、
// js/liveHubScreen.js）へまとめた。同じ内容を2か所に置かない（情報の食い違い・更新漏れを防ぐ）ため、
// このタブは【ライブ】ページの各表示への短い案内だけにする。画面の移動は main.js の "app-navigate"
// （screen: "liveHub"）に任せ、【ライブ】ページの「戻る」でこのタブへ戻る。
const LIVE_TAB_LINKS = [
  { view: "history", label: "過去のライブを調べる", description: "公演・日程・会場・DAY1／DAY2" },
  { view: "setlists", label: "セットリストを見る", description: "公演を選んで曲順を見る" },
  { view: "videos", label: "ライブ映像を探す", description: "Blu-ray・DVD・公式配信" },
  { view: "home", label: "【ライブ履歴・セトリ】のトップへ", description: "曲からライブを探す・初心者ガイド・コールも" },
];

function renderLiveTab(liveEvents) {
  elements.liveList.innerHTML = "";
  const notice = document.createElement("p");
  notice.className = "live-list-notice";
  const heldCount = liveEvents.filter((event) => event.status === LIVE_STATUS.HELD).length;
  notice.textContent = `ライブの記録（${heldCount}公演）・セットリスト・ライブ映像は、【ライブ履歴・セトリ】のページにまとめました。`;
  elements.liveList.appendChild(notice);

  LIVE_TAB_LINKS.forEach((link) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "centers-entry-button live-tab-pointer-button";
    button.dataset.liveHubView = link.view;
    const text = document.createElement("span");
    text.className = "centers-entry-text";
    const label = document.createElement("span");
    label.className = "centers-entry-label";
    label.textContent = link.label;
    const description = document.createElement("span");
    description.className = "centers-entry-description";
    description.textContent = link.description;
    text.append(label, description);
    const arrow = document.createElement("span");
    arrow.className = "centers-entry-arrow";
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "→";
    button.append(text, arrow);
    button.addEventListener("click", () => {
      window.dispatchEvent(new CustomEvent("app-navigate", { detail: { screen: "liveHub", view: link.view } }));
    });
    elements.liveList.appendChild(button);
  });
}

function switchDiscographyTab(tabName) {
  playSfx(SFX_EVENTS.UI_CLICK);
  activateDiscographyTab(tabName);
}

// 【2026-10-23追加（レビュー指摘）】効果音なしでタブだけを切り替える。個人ページの「＝LOVE全員のCM・広告を見る」から
// 来たとき、前回開いていたタブ（年表・ライブ等）のままだと #group-cm-section が非表示でスクロールできないため。
export function activateDiscographyTab(tabName) {
  if (!elements?.tabButtons?.[tabName]) return;
  TAB_NAMES.forEach((name) => {
    const isActive = name === tabName;
    elements.tabButtons[name].classList.toggle("is-active", isActive);
    elements.tabButtons[name].setAttribute("aria-selected", String(isActive));
    elements.tabPanels[name].classList.toggle("is-active", isActive);
  });
}

// ---- 作品詳細画面 ----

function buildFactRow(label, value) {
  const row = document.createElement("div");
  row.className = "fact-row";
  const k = document.createElement("span");
  k.className = "fact-row-key";
  k.textContent = label;
  row.appendChild(k);
  const v = document.createElement("span");
  v.className = "fact-row-value";
  v.textContent = value;
  row.appendChild(v);
  return row;
}

// track：アルバムの収録順のデータの行（{ no, edition }。js/data/discography.js の ALBUM_TRACK_LISTS）。シングルでは null
function buildTrackRow(song, track = null) {
  const row = document.createElement("div");
  row.className = "discography-track-row";

  // 【2026-11-01 nx-nav】アルバムの曲は、左に収録順の番号（「1」＝1曲目）
  if (track) {
    row.classList.add("has-track-no");
    const number = document.createElement("span");
    number.className = "track-no";
    number.textContent = String(track.no);
    number.setAttribute("aria-label", `${track.no}曲目`);
    row.appendChild(number);
  }

  const tag = document.createElement("span");
  const isTitleTrack = song.category === CATEGORY.TITLE_TRACK;
  tag.className = `track-tag ${isTitleTrack ? "is-title" : "is-coupling"}`;
  // アルバムの曲は「カップリング（c/w）」ではないので「収録」と書く（シングルは今までどおり）
  tag.textContent = isTitleTrack ? "表題" : track ? "収録" : "c/w";
  row.appendChild(tag);

  const name = document.createElement("span");
  name.className = "track-name";
  name.textContent = song.title;
  row.appendChild(name);

  // 版だけの曲（「Type-A のみ」）・曲の短い説明（songs.js の shortNote。Overture の「ライブのオープニング曲・歌詞なし」）
  const notes = [track?.edition, song.shortNote].filter(Boolean);
  if (notes.length > 0) {
    const note = document.createElement("span");
    note.className = "track-note";
    note.textContent = notes.join("・");
    row.appendChild(note);
  }

  if (Array.isArray(song.center) && song.center.length > 0) {
    const center = document.createElement("span");
    center.className = "track-center";
    // 【v448 center】単独／W／複数を区別する（収録曲一覧・歴代センターと同じ書き方）
    center.textContent = song.centerType ? formatCenterLine(song.center, song.centerType, song) : `センター：${song.center.join("・")}`;
    // 【v449 center2】推定のセンターだけ小さく［推定］
    const estimateBadge = createCenterEstimateBadge(song);
    if (estimateBadge) center.appendChild(estimateBadge);
    row.appendChild(center);
  }

  const readinessLine = buildSongReadinessLine(getSongReadiness(song, { today: todayInJapanForSongs() }), { className: "track-note song-readiness-line" });
  if (readinessLine) row.appendChild(readinessLine);

  return row;
}

const WORK_LINK_LABELS = {
  official: "公式サイト",
  store: "公式ストア",
  mv: "公式MV / YouTube",
  streaming: "配信サービスで聴く",
};

function buildOfficialLinksSection(officialLinks) {
  const wrapper = document.createElement("div");
  const availableLinks = Object.entries(officialLinks ?? {}).filter(([, url]) => url);

  if (availableLinks.length === 0) {
    const notice = document.createElement("p");
    notice.className = "empty-state-note";
    notice.textContent = "公式リンクは準備中です";
    wrapper.appendChild(notice);
    return wrapper;
  }

  availableLinks.forEach(([key, url]) => {
    const link = document.createElement("a");
    link.className = "official-link-button";
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = WORK_LINK_LABELS[key] ?? key;
    wrapper.appendChild(link);
  });

  return wrapper;
}

// 【2026-10-31追加】作品詳細の「売上・チャート」欄：初週（Billboard）とオリコン最高位だけを短く出し、
// 詳しい記録は「CD売上・チャート記録」ページへ（同じ説明を2か所に持たない）。数値の無い作品では出さない。
export function findCdSalesEntry(workId) {
  return [...CD_SALES_SINGLES, ...CD_SALES_ALBUMS].find((entry) => entry.workId === workId) ?? null;
}

function buildWorkSalesSection(workId) {
  const sales = findCdSalesEntry(workId);
  if (!sales) return null;
  const wrapper = document.createElement("div");
  wrapper.className = "work-detail-sales";
  const heading = document.createElement("p");
  heading.className = "section-heading";
  heading.textContent = "売上・チャート";
  wrapper.appendChild(heading);
  const figures = document.createElement("p");
  figures.className = "work-detail-sales-figures";
  const copies = sales.billboardFirstWeek?.copies;
  [
    Number.isFinite(copies) ? `初週 ${copies.toLocaleString("ja-JP")}枚（Billboard JAPAN・週間${sales.billboardFirstWeek.rankInWeek}位）` : "初週：未確認",
    sales.oriconPeak ? `オリコン最高${sales.oriconPeak.rank}位` : null,
  ]
    .filter(Boolean)
    .forEach((text) => {
      const line = document.createElement("span");
      line.textContent = text;
      figures.appendChild(line);
    });
  wrapper.appendChild(figures);
  const link = document.createElement("button");
  link.type = "button";
  link.className = "centers-entry-button work-detail-sales-link";
  link.innerHTML = '<span class="centers-entry-text"><span class="centers-entry-label">CD売上・チャート記録で見る</span><span class="centers-entry-description">初週・最高順位・累計・認定・出典</span></span><span class="centers-entry-arrow" aria-hidden="true">→</span>';
  link.addEventListener("click", () => {
    window.dispatchEvent(new CustomEvent("app-navigate", { detail: { screen: "cdSales", workId } }));
  });
  wrapper.appendChild(link);
  return wrapper;
}

function renderWorkDetail(work) {
  elements.workDetailTitle.textContent = work.title;

  elements.workDetailContent.innerHTML = "";

  const hero = document.createElement("div");
  hero.className = "detail-hero";
  const typeBadge = document.createElement("span");
  typeBadge.className = "type-badge";
  typeBadge.textContent = buildWorkTypeLabel(work.workId, work.type);
  hero.appendChild(typeBadge);
  const factList = document.createElement("div");
  factList.className = "fact-list";
  factList.appendChild(buildFactRow("発売日", formatDate(work.releaseDate)));
  // センターという概念がない作品（songs.jsのcenterType:"none"）ではvocalLabelがnullになり、
  // 行自体を出さない（「未確認」に見せて情報収集漏れと誤解されないようにするため）。
  if (work.vocalLabel) {
    const vocalRow = buildFactRow(work.vocalLabel, work.vocalNames.length > 0 ? work.vocalNames.join("・") : "未確認");
    // 【v449 center2】推定のセンターだけ小さく［推定］
    const vocalEstimate = createCenterEstimateBadge(work.vocalSong);
    if (vocalEstimate) vocalRow.querySelector(".fact-row-value")?.appendChild(vocalEstimate);
    // 【2026-10-31追加】センターの注記（discography.js の centerNote。21st の「全員」はアプリ内の決まり 等）
    if (work.centerNote) {
      const note = document.createElement("small");
      note.className = "work-detail-center-note";
      note.textContent = work.centerNote;
      vocalRow.querySelector(".fact-row-value").appendChild(note);
    }
    factList.appendChild(vocalRow);
  }
  hero.appendChild(factList);
  elements.workDetailContent.appendChild(hero);

  const salesSection = buildWorkSalesSection(work.workId);
  if (salesSection) elements.workDetailContent.appendChild(salesSection);

  // 公式リンクが1件も無い作品では、「準備中」を出さずセクションごと非表示にする
  // （全26作品が「準備中」に見えて未完成感が出るのを避けるため、2026-08-03変更）。
  const hasOfficialLinks = Object.values(work.officialLinks ?? {}).some(Boolean);
  if (hasOfficialLinks) {
    const linksHeading = document.createElement("p");
    linksHeading.className = "section-heading";
    linksHeading.textContent = "公式リンク";
    elements.workDetailContent.appendChild(linksHeading);
    elements.workDetailContent.appendChild(buildOfficialLinksSection(work.officialLinks));
  }

  const tracksHeading = document.createElement("p");
  tracksHeading.className = "section-heading";
  tracksHeading.textContent = "収録曲";
  elements.workDetailContent.appendChild(tracksHeading);
  const trackList = document.createElement("div");
  trackList.className = "track-list";
  work.songs.forEach((song) => trackList.appendChild(buildTrackRow(song, findTrackEntry(work.trackList, song.id))));
  elements.workDetailContent.appendChild(trackList);
  if (work.trackList?.numberingNote) {
    const numberingNote = document.createElement("p");
    numberingNote.className = "track-list-note";
    numberingNote.textContent = work.trackList.numberingNote;
    elements.workDetailContent.appendChild(numberingNote);
  }

  if (work.description) {
    const descHeading = document.createElement("p");
    descHeading.className = "section-heading";
    descHeading.textContent = "その他情報";
    elements.workDetailContent.appendChild(descHeading);
    const desc = document.createElement("p");
    desc.className = "work-description";
    desc.textContent = work.description;
    elements.workDetailContent.appendChild(desc);
  }
}

// ディスコグラフィー画面全体（3タブ）を描画する。渡すデータが変わることは実質無い
// （曲・メンバー・年表イベントの追加はあっても頻繁ではない）ため、開くたびの再描画で十分。
export function renderDiscographyScreen({
  songs,
  members,
  discographyEntries,
  historyEvents,
  groupInfo,
  groupActivities,
  liveEvents,
  sisterGroups,
  upcomingRelease,
}) {
  const workSummaries = buildWorkSummaries(songs, discographyEntries);
  lastAboutTabArgs = [members, groupInfo, groupActivities, sisterGroups];
  renderAboutTab(members, groupInfo, groupActivities, sisterGroups);
  renderHistoryTab(members, workSummaries, historyEvents);
  renderWorksTab(workSummaries, upcomingRelease);
  renderLiveTab(liveEvents);
}

// 【v467 pp14】YouTube の機能に同意したら、「＝LOVEについて」の合同楽曲の MV の画像を出すため、そのタブだけ描き直す
//   （同意の前は画像を作らない：js/youtubeThumbnail.js）。取り消したときは、js/youtubeConsentRevoke.js が画面の画像を外す
let lastAboutTabArgs = null;
onYoutubeConsentGranted(() => {
  if (lastAboutTabArgs) renderAboutTab(...lastAboutTabArgs);
});

// 【v470 係G2】作品のページで今出している作品（「戻る」で元の作品へ戻すため。js/backVisitStack.js）
let lastOpenedWorkId = null;

// 作品一覧・年表のカードがタップされたときに、作品詳細画面へ渡すデータを組み立てる。
export function openWorkDetail(songs, discographyEntries, workId) {
  const workSummaries = buildWorkSummaries(songs, discographyEntries);
  const work = workSummaries.find((candidate) => candidate.workId === workId);
  if (!work) return;
  lastOpenedWorkId = workId;
  renderWorkDetail(work);
}

export function getOpenedWorkId() {
  return lastOpenedWorkId;
}

// 【v470 係G2】いま開いているタブ（about・history・works・live）
export function getActiveDiscographyTab() {
  return TAB_NAMES.find((name) => elements?.tabButtons?.[name]?.classList.contains("is-active")) ?? null;
}

// ディスコグラフィー画面・作品詳細画面を使えるようにする。main.jsの初期化処理から1回だけ呼ぶ想定。
//
// elements: {
//   tabButtons: { about, history, works, live } のタブボタン,
//   tabPanels: { about, history, works, live } のタブの中身,
//   aboutContent: ＝LOVEについてタブの中身,
//   timeline: 年表タブの中身,
//   workList: 作品一覧タブの中身,
//   liveList: ライブタブの中身,
//   workDetailTitle, workDetailContent: 作品詳細画面の中身,
//   onSelectWork: 作品カードがタップされたときに呼ばれるコールバック（workIdを受け取る）,
//   onOpenSong: セットリストの曲名がタップされたときに呼ばれるコールバック（songIdを受け取る。2026-10-27追加）,
// }
export function initDiscographyScreen(newElements) {
  elements = newElements;

  TAB_NAMES.forEach((name) => {
    elements.tabButtons[name].addEventListener("click", () => switchDiscographyTab(name));
  });
}
