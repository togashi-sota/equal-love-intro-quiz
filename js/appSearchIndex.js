// 全体検索（アプリ内検索）の「検索用データの組み立て」と「検索・並べ替え」を担当するファイル（2026-10-23新設）。
// DOMに一切触れない（tests.html から直接テストできるようにするため）。
//
// 【設計方針（本人資料「検索機能 実装資料」より）】
// ・検索用の文章を別に持たず、既存のデータファイル（曲・メンバー・CM・ライブ・出演作品・活動・ガイド）から
//   毎回組み立てる。新しいCMや曲をデータに足せば、検索側を触らなくても自動で検索対象になる。
// ・公開情報だけを対象にする。プレイ履歴・苦手曲・フレンド・管理者情報・内部ID・歌詞本文は含めない。
// ・表記揺れ（ひらがな／カタカナ・全角／半角・空白・記号）は js/searchNormalize.js で吸収し、
//   愛称・略称は既存の searchAliases（曲）・nicknames（メンバー）をそのまま使う。
import { SONGS } from "./data/songs.js";
import { MEMBERS, MEMBER_STATUS } from "./data/members.js";
import { MEMBER_PROFILES } from "./data/memberProfiles.js";
import { MEMBER_ACTIVITIES, ACTIVITY_TYPE } from "./data/memberActivities.js";
import { GROUP_ACTIVITIES } from "./data/groupActivities.js";
import { STAGE_PRODUCTIONS, VOICE_APPEARANCES } from "./data/memberStageVoice.js";
import { COMMERCIALS } from "./data/commercials.js";
import { LIVE_EVENTS, LIVE_STATUS } from "./data/liveHistory.js";
import { TV_APPEARANCES } from "./data/tvAppearances.js";
import { ANNIVERSARY_PERIODS, ANNIVERSARY_EVENTS } from "./data/anniversaryHistory.js";
import { buildAnniversaryModel, formatPeriodRange } from "./anniversaryHistoryModel.js";
import { seriesOf, TV_SERIES_ALIASES } from "./tvAppearanceModel.js";
// 【2026-10-27追加】公演カードのセットリスト（曲名でも公演が見つかるようにする）
import { SETLIST_PERFORMANCES, LIVE_VIDEO_PRODUCTS } from "./data/setlists.js";
import { describeLiveEventStatus, describeLiveVideoStatus, describeVideoReleaseStatus, describeScheduledLabel, pastScheduleText, todayInJapan } from "./releaseStatus.js";
import { describeVideoEditions, describeVideoStreaming, findVideosForSong, buildOfficialProductLinks } from "./liveSetlistStats.js";
import { DISCOGRAPHY } from "./data/discography.js";
import { GUIDE_SECTIONS } from "./data/guideContent.js";
import { APP_SEARCH_FEATURES } from "./data/appSearchFeatures.js";
import { SPECIAL_MODES } from "./specialModesScreen.js";
import { ACTIVITY_TYPE_LABELS, activityTypeLabel, getTodayInJapan } from "./membersScreen.js";
import { buildWorkSummaries, buildWorkTypeLabel } from "./discographyScreen.js";
import { formatCastRole } from "./memberStageVoiceSection.js";
import { describeGroupParticipation, formatCommercialPeriod, getMemberCommercials } from "./commercialsSection.js";
import { COMMERCIAL_KIND } from "./data/commercials.js";
import { normalizeSearchText, editDistanceWithin, allowedTypoCount } from "./searchNormalize.js";
// 【2026-10-31追加】CD売上・チャート記録
import { CD_SALES_SINGLES, CD_SALES_ALBUMS } from "./data/cdSales.js";
import { buildCdSalesModel, formatCopies, formatManCopies, latestCertificationLevel } from "./cdSalesModel.js";
// 【2026-11-01追加】テレビ出演（バラエティ・情報番組）
import { TV_VARIETY_RECORDS } from "./data/tvVariety.js";
import { countTvVarietyByMember, groupTvVarietyByProgram } from "./tvVarietyModel.js";
// 【2026-11-02追加】YouTube 出演図鑑
// 【2026-11-03】動画のデータは公開のたびに作るファイル（読めて期限内のときだけ。期限切れ・未読み込みなら空）
import { getYoutubeAppearanceSnapshot } from "./youtubeAppearanceData.js";
import { YOUTUBE_KIND_LABELS, countYoutubeByMember, describeYoutubeStatusMark, formatYoutubeDate, isConfirmedAppearance, youtubeWatchUrl } from "./youtubeAppearancesModel.js";
// 【2026-11-02追加】CD・特典映像図鑑
import { CD_BONUS_WORKS } from "./data/cdBonus.js";
import {
  buildCdBonusVideoIndex,
  cdBonusCategoryLabel,
  cdBonusCategoryWords,
  cdBonusMemberNames,
  cdBonusWorkLabel,
  describeCdBonusType,
  describeCdBonusVideoHomes,
  summarizeCdBonusWork,
  isBonusVideo,
} from "./cdBonusModel.js";
// 【2026-12-03 UX v2】聖地巡礼：場所の名前・都道府県・関係する曲・メンバーで見つける（小さな索引だけ。聖地のデータ本体は開いたときに読む）
import { SEICHI_SEARCH_SPOTS } from "./data/seichiSearchSummary.js";
// 【2026-12-15 v450 data】動画の種類（MV・振り付け動画など）の名前は js/songVideo.js にそろえる
import { songVideoLinkLabel } from "./songVideo.js";

// 絞り込みのカテゴリ（表示順もこの順）。一般のファンが分かる言葉にしている。
export const APP_SEARCH_CATEGORIES = [
  { id: "all", label: "すべて" },
  { id: "member", label: "メンバー" },
  { id: "song", label: "楽曲" },
  { id: "cdBonus", label: "CD・特典映像" },
  { id: "cm", label: "CM・広告" },
  { id: "live", label: "ライブ" },
  { id: "work", label: "出演作品" },
  { id: "program", label: "番組・活動" },
  { id: "youtube", label: "YouTube 出演" }, // 【2026-11-02追加】公式チャンネルの動画（YouTube 出演図鑑）
  { id: "seichi", label: "聖地巡礼" }, // 【2026-12-03 UX v2】MV の撮影地・ライブ会場・ゆかりの場所
  { id: "guide", label: "ガイド" },
  { id: "feature", label: "機能" },
  { id: "setting", label: "設定" },
];

const CATEGORY_LABELS = Object.fromEntries(APP_SEARCH_CATEGORIES.map((category) => [category.id, category.label]));
const CATEGORY_ORDER = Object.fromEntries(APP_SEARCH_CATEGORIES.map((category, index) => [category.id, index]));

// 一致の強さ。名前・曲名などの「見出しの言葉（primary）」に一致したものを、説明文の中の一致より上に出す。
const SCORE = {
  PRIMARY_EXACT: 100,
  PRIMARY_PREFIX: 80,
  PRIMARY_INCLUDES: 60,
  ALIAS_EXACT: 95,
  ALIAS_PREFIX: 50,
  SECONDARY_EXACT: 55,
  SECONDARY_PREFIX: 45,
  SECONDARY_INCLUDES: 35,
  BODY_INCLUDES: 15,
  // 関連の言葉（keywords）に「ぴったり」一致（2026-11-02追加。CD・特典映像図鑑の地名・企画名）
  KEYWORD_EXACT: 70,
};

// 誤字の候補（「もしかして」）は最大この件数まで（不自然な候補を乱発しないため）
export const APP_SEARCH_SUGGESTION_LIMIT = 5;

function formatJapaneseDate(dateText) {
  if (typeof dateText !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dateText)) return null;
  const [year, month, day] = dateText.split("-").map(Number);
  return `${year}年${month}月${day}日`;
}

function formatDateRange(startDate, endDate) {
  const start = formatJapaneseDate(startDate);
  const end = formatJapaneseDate(endDate);
  if (!start) return null;
  if (!end || endDate === startDate) return start;
  return `${start}〜${end}`;
}

function aliasTexts(aliases) {
  return (aliases ?? []).flatMap((alias) => (typeof alias === "string" ? [alias] : [alias.text, alias.reading].filter(Boolean)));
}

// 検索語との照合用に、各欄を正規化して持っておく（入力のたびに正規化し直さないため）
// keywords（2026-11-02追加）：「言葉ぴったり」でだけ当たる関連の言葉（CD・特典映像図鑑の地名・企画名など）。
//   前方一致・部分一致・誤字の候補（もしかして）には使わない（「富士山」で「富士急」の映像を出さないため）
function buildTerms({ primary = [], aliases = [], secondary = [], body = [], keywords = [] }) {
  const normalize = (list) => list.filter((text) => typeof text === "string" && text !== "").map(normalizeSearchText).filter(Boolean);
  return { primary: normalize(primary), aliases: normalize(aliases), secondary: normalize(secondary), body: normalize(body), keywords: normalize(keywords) };
}

function createEntry({ key, category, title, subtitle = "", lines = [], links = [], action = null, terms }) {
  return {
    key,
    category,
    categoryLabel: CATEGORY_LABELS[category],
    title,
    subtitle,
    lines: lines.filter(Boolean),
    links: (links ?? []).filter((link) => link && link.url),
    action,
    terms: buildTerms(terms),
  };
}

// 検索結果から開く先のメンバーページ。現役メンバーを優先し、卒業メンバーしかいない場合は
// メンバー紹介の卒業メンバー欄へ（卒業メンバーは個人ページを持たない仕様のため。レビュー指摘）
function memberPageTarget(members, memberIds, focusSelector) {
  const isActive = (memberId) => members.find((member) => member.id === memberId)?.status !== MEMBER_STATUS.GRADUATED;
  const activeId = memberIds.find(isActive);
  if (activeId) return { kind: "member", memberId: activeId, focusSelector };
  return { kind: "membersList", memberId: memberIds[0] };
}

function memberNameById(members) {
  const map = new Map(members.map((member) => [member.id, member.name]));
  return (memberId) => map.get(memberId) ?? null;
}

// 出演者の名前を読み仮名でも探せるようにする（「ささき」で佐々木舞香のCM・活動も見つかるように）
function memberReadingsByIds(members, memberIds) {
  return memberIds.map((memberId) => members.find((member) => member.id === memberId)?.reading).filter(Boolean);
}

function memberReadingsByNames(members, names) {
  return names.map((name) => members.find((member) => member.name === name)?.reading).filter(Boolean);
}

function describeTargetLabel(target, nameOf) {
  return target.kind === "member" ? `${nameOf(target.memberId)}のページで詳しく見る` : "メンバー紹介で見る";
}

// ---- メンバー ----
function buildMemberEntries({ members, profiles, memberActivities, commercials, stageProductions, voiceAppearances }) {
  return members.map((member) => {
    const profile = profiles.find((entry) => entry.memberId === member.id) ?? null;
    const nicknames = (profile?.nicknames ?? []).map((nickname) => nickname.text);
    const isGraduated = member.status === MEMBER_STATUS.GRADUATED;
    const activityCount = memberActivities.filter((activity) => activity.memberId === member.id).length;
    // 個人ページの「CM・広告・企業コラボ」欄と同じ数え方（グループ案件で本人が担当したものも含む）
    const cmCount = getMemberCommercials(member.id, commercials).length;
    const stageVoiceCount = [...stageProductions, ...voiceAppearances].filter((work) => work.casts.some((cast) => cast.memberId === member.id)).length;
    const highlights = [
      activityCount > 0 ? `個人活動 ${activityCount}件` : null,
      stageVoiceCount > 0 ? `舞台・声優 ${stageVoiceCount}件` : null,
      cmCount > 0 ? `CM・広告・コラボ ${cmCount}件` : null,
    ].filter(Boolean);
    return createEntry({
      key: `member:${member.id}`,
      category: "member",
      title: member.name,
      subtitle: isGraduated ? "卒業メンバー" : nicknames.length > 0 ? `愛称：${nicknames.join("・")}` : "メンバー",
      lines: [
        profile?.introduction?.text ?? null,
        member.memberColor?.name ? `メンバーカラー：${member.memberColor.name}` : null,
        (member.penlightColors ?? []).length > 0 ? `ペンライトカラー：${member.penlightColors.map((color) => color.name ?? color).join("・")}` : null,
        highlights.length > 0 ? highlights.join("／") : null,
      ],
      links: member.officialLinks?.profile ? [{ label: "公式プロフィール", url: member.officialLinks.profile }] : [],
      action: isGraduated
        ? { label: "メンバー紹介で見る", target: { kind: "membersList", memberId: member.id } }
        : { label: "メンバーページで詳しく見る", target: { kind: "member", memberId: member.id } },
      terms: {
        primary: [member.name],
        aliases: [member.reading, ...nicknames, profile?.fanName?.text],
        secondary: [member.memberColor?.name],
        body: [profile?.introduction?.text],
      },
    });
  });
}

// ---- 楽曲・作品 ----
// 曲が収録されているライブ映像の数（公式の収録内容で確認できたものだけ。2026-10-28追加）
function liveVideoLine(songId) {
  if (songId === "overture") return null;
  const count = findVideosForSong(songId).included.length;
  return count > 0 ? `ライブ映像：${count}作品で収録を確認（［ライブ履歴・セトリ］で映像名を表示）` : null;
}

function buildSongEntries({ songs, members }) {
  return songs.map((song) =>
    createEntry({
      key: `song:${song.id}`,
      category: "song",
      title: song.title,
      subtitle: song.single ?? "",
      lines: [
        song.single ? `収録：${song.single}` : null,
        formatJapaneseDate(song.releaseDate) ? `発売日：${formatJapaneseDate(song.releaseDate)}` : null,
        song.category ? `種類：${song.category}` : null,
        (song.center ?? []).length > 0 ? `センター：${song.center.join("・")}` : null,
        liveVideoLine(song.id),
      ],
      links: song.youtubeUrl ? [{ label: `${songVideoLinkLabel(song)}（YouTube）`, url: song.youtubeUrl }] : [],
      action: { label: "楽曲一覧で見る", target: { kind: "song", songId: song.id } },
      terms: {
        primary: [song.title],
        aliases: [song.searchReading, ...aliasTexts(song.searchAliases)],
        secondary: [song.single, ...(song.center ?? []), ...memberReadingsByNames(members, song.center ?? [])],
        body: [song.description],
      },
    })
  );
}

// 【2026-11-01 r7-home-fix】作品の番号の言い方（「21枚目」で検索して0件だった）。workId の番号から自動で作る。
//   シングル：「21枚目」「21枚目のシングル」「21枚目シングル」「21作目」「シングル21」「21st」
//   アルバム：「1枚目のアルバム」「1枚目アルバム」「アルバム1」「1st」（「1枚目」だけはシングルの 1st を指すので付けない）
//   配信限定・特別作品：番号はデータ上の通し番号なので付けない
export function buildWorkNumberAliases(workId, type) {
  const number = Number(/-(\d+)$/.exec(workId ?? "")?.[1]);
  if (!Number.isInteger(number) || number <= 0) return [];
  const ordinal = buildWorkTypeLabel(workId, type).replace(/(シングル|アルバム)$/, "");
  if (type === "single") return [`${number}枚目`, `${number}枚目のシングル`, `${number}枚目シングル`, `${number}作目`, `シングル${number}`, ordinal];
  if (type === "album") return [`${number}枚目のアルバム`, `${number}枚目アルバム`, `アルバム${number}`, ordinal];
  return [];
}

function buildWorkEntries({ songs, discographyEntries }) {
  return buildWorkSummaries(songs, discographyEntries)
    .filter((work) => work.songs.length > 0)
    .map((work) => {
      const typeLabel = buildWorkTypeLabel(work.workId, work.type);
      return createEntry({
        key: `work:${work.workId}`,
        category: "song",
        title: `${typeLabel}「${work.title}」`,
        subtitle: "作品（シングル・アルバム等）",
        lines: [
          formatJapaneseDate(work.releaseDate) ? `発売日：${formatJapaneseDate(work.releaseDate)}` : null,
          `収録曲：${work.songs.map((song) => song.title).join("、")}`,
        ],
        links: [],
        action: { label: "作品ページで詳しく見る", target: { kind: "work", workId: work.workId } },
        terms: { primary: [work.title, typeLabel], aliases: buildWorkNumberAliases(work.workId, work.type), secondary: work.songs.map((song) => song.title), body: [work.description] },
      });
    });
}

// ---- CM・広告 ----
const COLLAB_KINDS = new Set([
  COMMERCIAL_KIND.COLLAB,
  COMMERCIAL_KIND.COLLAB_PRODUCT,
  COMMERCIAL_KIND.COLLAB_CAMPAIGN,
  COMMERCIAL_KIND.PRODUCT_DEVELOPMENT,
  COMMERCIAL_KIND.TIE_UP,
]);
function buildCommercialEntries({ commercials, members, today }) {
  const nameOf = memberNameById(members);
  return commercials.map((cm) => {
    // グループ案件は「＝LOVE全員（当時10人）」「＝LOVE名義（当時12人体制）」のように参加範囲を出し、今の10人全員とは扱わない
    const featuredIds = (cm.featuredMembers ?? []).map((entry) => entry.memberId);
    const performerNames = (cm.isGroup ? featuredIds : cm.memberIds ?? []).map(nameOf).filter(Boolean);
    const performerLabel = cm.isGroup ? describeGroupParticipation(cm, members) : performerNames.join("・");
    const focusSelector = `[data-commercial-id="${cm.id}"]`;
    const target = cm.isGroup ? { kind: "discography", tab: "about", focusSelector } : memberPageTarget(members, cm.memberIds, focusSelector);
    return createEntry({
      key: `cm:${cm.id}`,
      category: "cm",
      title: cm.brand,
      subtitle: `${cm.kind}／${performerLabel}`,
      lines: [
        cm.title,
        `${cm.isGroup ? "参加" : "出演"}：${performerLabel}${cm.coStars ? `（共演：${cm.coStars}）` : ""}`,
        ...(cm.featuredMembers ?? []).map((entry) => `${nameOf(entry.memberId)}：${entry.role}`),
        `時期：${formatCommercialPeriod(cm, today)}`,
        cm.description,
      ],
      links: cm.links,
      action: { label: cm.isGroup ? "＝LOVEについてで詳しく見る" : describeTargetLabel(target, nameOf), target },
      terms: {
        primary: [cm.brand, cm.title],
        secondary: [
          cm.kind,
          ...performerNames,
          ...memberReadingsByIds(members, cm.isGroup ? featuredIds : cm.memberIds ?? []),
          cm.coStars,
          cm.isGroup ? "＝LOVE" : null,
          // 「CM」「コラボ」で探したときに、CMでないもの・コラボでないものが混ざらないよう種別に応じて付ける
          cm.kind.includes("CM") ? "CM" : null,
          COLLAB_KINDS.has(cm.kind) ? "コラボ" : null,
          "広告",
        ],
        body: [cm.description],
      },
    });
  });
}

// ---- ライブ・映像商品 ----
// 【v460 auto9】日付の判定は共通の部品（js/releaseStatus.js）。「開催済み」は人が確かめた held のときだけ
export function describeLiveStatus(event, today) {
  if (event.status === LIVE_STATUS.HELD) return "開催済み";
  const status = describeLiveEventStatus(event, today);
  if (status.phase === "postponed" || status.phase === "cancelled" || status.isToday) return status.label;
  return status.isPast ? pastScheduleText("event") : "開催予定";
}

export function describeLiveVideo(event, today) {
  if (event.blurayReleased) return "映像作品あり（Blu-ray／DVD）";
  const status = describeLiveVideoStatus(event, today);
  if (!status) return null;
  if (status.isUpcoming) return `映像化決定（${status.dateText}発売予定）`;
  if (status.isToday) return `映像化決定（本日発売：${status.dateText}）`;
  return `映像化決定（発売日：${status.dateText}）`;
}

function buildLiveEntries({ liveEvents, today, setlistPerformances = SETLIST_PERFORMANCES, songs = [] }) {
  const songTitleById = new Map(songs.map((song) => [song.id, song.title]));
  return liveEvents.map((event) => {
    const venues = (event.venues ?? []).filter((venue) => venue.name || venue.city);
    const year = (event.startDate ?? "").slice(0, 4);
    const setlists = setlistPerformances.filter((performance) => performance.liveId === event.id);
    const setlistSongTitles = [
      ...new Set(setlists.flatMap((performance) => performance.items.map((item) => songTitleById.get(item.songId) ?? item.title))),
    ];
    return createEntry({
      key: `live:${event.id}`,
      category: "live",
      title: event.title,
      subtitle: `${describeLiveStatus(event, today)}${year ? `／${year}年` : ""}`,
      lines: [
        formatDateRange(event.startDate, event.endDate) ? `日程：${formatDateRange(event.startDate, event.endDate)}` : null,
        venues.length > 0 ? `会場：${venues.map((venue) => [venue.name, venue.city ? `（${venue.city}）` : ""].join("")).join("、")}` : null,
        `状態：${describeLiveStatus(event, today)}`,
        describeLiveVideo(event, today),
        event.episodeNote,
        setlists.length > 0 ? `セットリスト：${setlists.length}公演分を掲載（公式・報道で確認できたもの）` : null,
      ],
      links: event.productLinks,
      // 【2026-10-28】ライブ履歴は【ライブ】ページ（js/liveHubScreen.js）の「過去のライブ」へ移した
      action: { label: "ライブページで詳しく見る", target: { kind: "liveHub", view: "history", liveId: event.id } },
      terms: {
        primary: [event.title],
        secondary: [
          ...venues.map((venue) => venue.name),
          ...venues.map((venue) => venue.city),
          year ? `${year}年` : null,
          year,
          "ライブ",
          "公演",
          ...(setlists.length > 0 ? ["セットリスト", "セトリ"] : []),
        ],
        body: [event.episodeNote, describeLiveVideo(event, today), ...setlistSongTitles],
      },
    });
  });
}

// ---- ライブ映像商品（Blu-ray／DVD。2026-10-28追加） ----
// 曲名で検索すると、その曲が公式の収録内容で確認できる映像商品が「ライブ」に出る。
// リンクは公式の商品紹介ページ（購入ページとは書かない）
function buildLiveVideoEntries({ liveVideos = LIVE_VIDEO_PRODUCTS, songs = [], today }) {
  const songTitleById = new Map(songs.map((song) => [song.id, song.title]));
  return liveVideos.map((video) => {
    const songIds = [...new Set(video.coverage.flatMap((cover) => cover.songIds ?? []))].filter((id) => id !== "overture");
    const titles = songIds.map((id) => songTitleById.get(id)).filter(Boolean);
    // 【2026-10-28】【ライブ】ページの「ライブ映像を探す」の該当カードを開く。リンクは「公式商品ページ」（購入とは書かない）
    const target = { kind: "liveHub", view: "videos", videoId: video.id };
    const editionLinks = buildOfficialProductLinks(video).filter((link) => link.label.startsWith("公式商品ページ"));
    const streaming = describeVideoStreaming(video);
    // 【v460 auto9】発売日で言い方を変える（前「発売予定」／当日「本日発売」／後は「2026年12月23日発売」と日付だけ。「発売済み」とは言わない）
    const releaseStatus = describeVideoReleaseStatus(video, today ?? todayInJapan());
    const released = releaseStatus.label || releaseStatus.text;
    return createEntry({
      key: `video:${video.id}`,
      category: "live",
      title: video.title,
      subtitle: `ライブ映像（Blu-ray／DVD）／${released}`,
      lines: [
        formatJapaneseDate(video.releaseDate) ? `発売日：${formatJapaneseDate(video.releaseDate)}` : `発売：${video.releaseDate}`,
        describeVideoEditions(video).length > 0 ? `形態・品番：${describeVideoEditions(video).join("／")}` : null,
        titles.length > 0 ? `収録曲（公式の収録内容で確認）：${titles.join("、")}` : "収録曲：未発表",
        streaming.text,
      ],
      links: editionLinks.length > 0 ? editionLinks : video.sourceUrl ? [{ label: "公式の情報", url: video.sourceUrl }] : [],
      action: { label: "ライブ映像のカードを見る", target },
      terms: {
        primary: [video.title],
        secondary: ["ライブ映像", "Blu-ray", "ブルーレイ", "DVD", "映像", ...(video.editions ?? []).map((edition) => edition.productCode)],
        body: titles,
      },
    });
  });
}

// ---- 出演作品（舞台・声優）----
function buildStageVoiceEntries({ stageProductions, voiceAppearances, members }) {
  const nameOf = memberNameById(members);
  return [...stageProductions, ...voiceAppearances].map((work) => {
    const castLines = work.casts.map((cast) => `${nameOf(cast.memberId) ?? cast.memberId}（${formatCastRole(cast)}）`);
    const focusSelector = `[data-work-id="${work.id}"]`;
    const castIds = work.casts.map((cast) => cast.memberId);
    const target = work.groupStage || castIds.length === 0 ? { kind: "discography", tab: "about", focusSelector } : memberPageTarget(members, castIds, focusSelector);
    return createEntry({
      key: `stagevoice:${work.id}`,
      category: "work",
      title: work.title,
      subtitle: `${work.category}／${work.yearLabel ? describeScheduledLabel(work.yearLabel).text : ""}`, // 【v460 auto9】「〜放送予定」を日付で言い直す
      lines: [work.period, castLines.length > 0 ? `出演：${castLines.join("、")}` : null, work.description],
      links: work.links,
      action: { label: target.kind === "discography" ? "＝LOVEについてで詳しく見る" : describeTargetLabel(target, nameOf), target },
      terms: {
        primary: [work.title],
        secondary: [
          work.category,
          work.yearLabel,
          ...work.casts.map((cast) => nameOf(cast.memberId)),
          ...memberReadingsByIds(members, work.casts.map((cast) => cast.memberId)),
          ...work.casts.map((cast) => cast.role),
        ],
        body: [work.description, work.period],
      },
    });
  });
}

// ---- 番組・活動（個人活動・グループの番組）----
// 【v466 info13】ドラマ（ACTIVITY_TYPE.DRAMA）も出演作品に入れる（前は TV の種類で代用していたので「番組・活動」に入っていた）
// 【v467 info14】映画（ACTIVITY_TYPE.MOVIE）も出演作品に入れる（前は OTHER の種類で代用していたので「番組・活動」に入っていた）
const WORK_ACTIVITY_TYPES = new Set([ACTIVITY_TYPE.STAGE, ACTIVITY_TYPE.VOICE, ACTIVITY_TYPE.DRAMA, ACTIVITY_TYPE.MOVIE]);

function buildActivityEntries({ memberActivities, groupActivities, members }) {
  const nameOf = memberNameById(members);
  const memberEntries = memberActivities.map((activity) => {
    const memberNames = [activity.memberId, ...(activity.relatedMemberIds ?? [])].map(nameOf).filter(Boolean);
    // 【v463 info11】ソロ公演・個人イベントは、カードの札と同じ「ソロ公演」「個人イベント」（検索の言葉にも入る）
    const typeLabel = activityTypeLabel(activity);
    return createEntry({
      key: `activity:${activity.id}`,
      category: WORK_ACTIVITY_TYPES.has(activity.type) ? "work" : "program",
      title: activity.title,
      subtitle: `${typeLabel}／${memberNames.join("・")}`,
      lines: [
        `出演：${memberNames.join("・")}`,
        formatDateRange(activity.startDate, activity.endDate) ? `時期：${formatDateRange(activity.startDate, activity.endDate)}` : null,
        activity.description,
      ],
      links: activity.url ? [{ label: "公式ページ", url: activity.url }] : [],
      action: (() => {
        // 活動カードは本人（memberId）のページにだけあるため、本人のページ（卒業メンバーなら卒業メンバー欄）へ
        const target = memberPageTarget(members, [activity.memberId], `[data-activity-id="${activity.id}"]`);
        return { label: describeTargetLabel(target, nameOf), target };
      })(),
      terms: {
        primary: [activity.title],
        secondary: [typeLabel, ...memberNames, ...memberReadingsByIds(members, [activity.memberId, ...(activity.relatedMemberIds ?? [])])],
        body: [activity.description],
      },
    });
  });
  const groupEntries = groupActivities.map((activity) => {
    const typeLabel = ACTIVITY_TYPE_LABELS[activity.type] ?? "活動";
    return createEntry({
      key: `groupactivity:${activity.id}`,
      category: WORK_ACTIVITY_TYPES.has(activity.type) ? "work" : "program",
      title: activity.title,
      subtitle: `${typeLabel}／＝LOVE`,
      lines: [
        formatDateRange(activity.startDate, activity.endDate) ? `時期：${formatDateRange(activity.startDate, activity.endDate)}` : null,
        activity.description,
      ],
      links: activity.url ? [{ label: "公式ページ", url: activity.url }] : [],
      action: {
        label: "＝LOVEについてで詳しく見る",
        target: { kind: "discography", tab: "about", focusSelector: `[data-activity-id="${activity.id}"]` },
      },
      terms: { primary: [activity.title], secondary: [typeLabel, "＝LOVE"], body: [activity.description] },
    });
  });
  return [...memberEntries, ...groupEntries];
}

// ---- ガイド・機能・設定 ----
function buildGuideEntries({ guideSections }) {
  return guideSections.map((section) =>
    createEntry({
      key: `guide:${section.id}`,
      category: "guide",
      title: section.title,
      subtitle: section.tagline ?? "",
      lines: [...(section.steps ?? []).slice(0, 3), section.point ?? null],
      action: { label: "ガイドで詳しく見る", target: { kind: "guide", sectionId: section.id } },
      terms: { primary: [section.title], secondary: [section.tagline], body: [...(section.steps ?? []), section.point] },
    })
  );
}

function buildFeatureEntries({ specialModes, features }) {
  const modeEntries = specialModes
    .filter((mode) => mode.available)
    .map((mode) =>
      createEntry({
        key: `mode:${mode.id}`,
        category: "feature",
        title: mode.title,
        subtitle: "特別モード",
        lines: [mode.description],
        action: { label: "この機能を開く", target: { kind: "feature", action: { type: "specialMode", modeId: mode.id } } },
        terms: { primary: [mode.title], aliases: mode.searchAliases ?? [], secondary: ["特別モード"], body: [mode.description] },
      })
    );
  const featureEntries = features.map((feature) =>
    createEntry({
      key: `feature:${feature.id}`,
      category: feature.category,
      title: feature.title,
      subtitle: feature.category === "setting" ? "設定" : "アプリの機能",
      lines: [feature.description],
      action: { label: feature.category === "setting" ? "設定を開く" : "この機能を開く", target: { kind: "feature", action: feature.action } },
      terms: { primary: [feature.title], aliases: feature.aliases, body: [feature.description] },
    })
  );
  return [...modeEntries, ...featureEntries];
}

// 検索対象の全項目を組み立てる。sources を省略すると、アプリの既存データをそのまま使う。
// ---- 音楽番組出演（2026-10-29追加）：1回の放送＝1件。番組名・曲名・年で見つかり、「音楽番組出演アーカイブ」のその回を開く ----
function buildTvAppearanceEntries({ tvAppearances = TV_APPEARANCES }) {
  return tvAppearances.map((entry) => {
    const year = String(entry.date).slice(0, 4);
    const songTitles = (entry.songs ?? []).map((song) => song.title);
    const collabTitles = (entry.collabs ?? []).map((collab) => `${collab.title ?? ""}${collab.with ? `（${collab.with}）` : ""}`);
    return createEntry({
      key: `tv:${entry.date}:${entry.program}`,
      category: "program",
      title: `${entry.program}`,
      subtitle: `音楽番組出演／${entry.date.replaceAll("-", "/")}${entry.station ? `・${entry.station}` : ""}`,
      lines: [
        songTitles.length ? `披露曲：${songTitles.join("、")}` : "披露曲：未確認",
        collabTitles.length ? `コラボ・カバー：${collabTitles.join("、")}` : null,
        entry.confidence !== "確認済み" ? `確度：${entry.confidence}` : null,
      ],
      action: { label: "音楽番組出演アーカイブで見る", target: { kind: "tvAppearances", focusDate: entry.date } },
      terms: {
        // 番組名は「見出し」より一段下げる（140件あるので、メンバー・曲・ライブの結果より上に並ばないように。
        // 「Mステ」「CDTV」などのシリーズ名は別名として強く一致させる）
        aliases: TV_SERIES_ALIASES[seriesOf(entry)] ?? [],
        secondary: [entry.program, entry.station, `${year}年`, year, "音楽番組", "歌番組", "テレビ出演", entry.milestone],
        body: [...songTitles, ...collabTitles, entry.notes],
      },
    });
  });
}

// ---- テレビ出演（バラエティ・情報番組。2026-11-01追加） ----
// 1回の放送ごとではなく「番組ごと」に1件（381件をそのまま入れると、メンバー名や局名の検索が番組の結果で埋まるため）。
// 番組名は「見出し」より一段下げる（secondary）。メンバー名では「○○のテレビ出演」の1件だけが、メンバー本人の結果の下に出る。
function buildTvVarietyEntries({ tvVarietyRecords = TV_VARIETY_RECORDS, members }) {
  const nameOf = memberNameById(members);
  const yearRange = (group) => {
    const first = group.firstDate.slice(0, 4);
    const last = group.lastDate.slice(0, 4);
    return first === last ? `${first}年` : `${first}〜${last}年`;
  };
  const programEntries = groupTvVarietyByProgram(tvVarietyRecords).map((group) => {
    const names = group.memberIds.map(nameOf).filter(Boolean);
    return createEntry({
      key: `tvVariety:${group.key}`,
      category: "program",
      title: group.program,
      subtitle: `テレビ出演（バラエティ・情報番組）／${group.count}回・${yearRange(group)}`,
      lines: [
        `いちばん新しい出演：${formatJapaneseDate(group.lastDate)}${group.stations[0] ? `（${group.stations[0]}）` : ""}`,
        names.length ? `出演：${names.slice(0, 4).join("・")}${names.length > 4 ? ` ほか${names.length - 4}人` : ""}` : "出演：＝LOVE 名義（告知に個人名なし）",
      ],
      action: { label: "テレビ出演の一覧で見る", target: { kind: "tvVariety", query: group.program } },
      terms: { secondary: [group.program], body: group.stations },
    });
  });
  const memberEntries = members
    .map((member) => ({ member, count: countTvVarietyByMember(tvVarietyRecords, member.id) }))
    .filter(({ count }) => count > 0)
    .map(({ member, count }) =>
      createEntry({
        key: `tvVarietyMember:${member.id}`,
        category: "program",
        title: `${member.name}のテレビ出演`,
        subtitle: `テレビ出演（バラエティ・情報番組）／${count}件`,
        lines: ["個人名が告知に出た、バラエティ・情報番組などへの単発の出演"],
        action: { label: "テレビ出演の一覧で見る", target: { kind: "tvVariety", memberId: member.id } },
        terms: { secondary: [member.name, member.reading, "テレビ出演", "バラエティ"] },
      })
    );
  return [...memberEntries, ...programEntries];
}

// ---- 周年ヒストリー（2026-10-29追加）：周年ごとに1件。出来事の名前で見つかり、「＝LOVEの歩み」のその周年を開く ----
function buildAnniversaryEntries({ anniversaryPeriods = ANNIVERSARY_PERIODS, anniversaryEvents = ANNIVERSARY_EVENTS }) {
  return buildAnniversaryModel(anniversaryPeriods, anniversaryEvents).map((entry) =>
    createEntry({
      key: `anniversary:${entry.period}`,
      category: "live",
      title: `${entry.label}（＝LOVEの歩み）`,
      subtitle: `＝LOVEの歩み${formatPeriodRange(entry) ? `／${formatPeriodRange(entry)}` : ""}`,
      lines: entry.headlines.map((event) => `★ ${event.title}`),
      action: { label: "＝LOVEの歩みで見る", target: { kind: "anniversary", period: entry.period } },
      terms: {
        primary: [entry.label],
        secondary: ["周年", "周年ヒストリー", "歩み", "年表", entry.anniversaryVenue],
        body: entry.events.map((event) => event.title),
      },
    })
  );
}

// ---- CD売上・チャート記録（2026-10-31追加）：1作＝1件。曲名・作品名で、曲・作品の結果の下に出る（曲名は見出しより一段下げる）。
// 「劇薬中毒 売上」「初週」「オリコン」「プラチナ」などでも見つかり、「CD売上・チャート記録」のその作品を開く ----
function buildCdSalesEntries({ songs, discographyEntries, cdSalesSingles = CD_SALES_SINGLES, cdSalesAlbums = CD_SALES_ALBUMS }) {
  const { singles, albums } = buildCdSalesModel({ songs, discography: discographyEntries, singles: cdSalesSingles, albums: cdSalesAlbums });
  return [...singles, ...albums].map((row) => {
    const sales = row.sales;
    const level = latestCertificationLevel(sales.riajCertifications);
    return createEntry({
      key: `cdSales:${row.workId}`,
      category: "song",
      title: `${row.typeLabel}「${row.title}」の売上・チャート`,
      subtitle: "CD売上・チャート記録",
      lines: [
        `初週（Billboard JAPAN）：${formatCopies(sales.billboardFirstWeek?.copies) ?? "未確認"}${Number.isFinite(sales.billboardFirstWeek?.rankInWeek) ? `・週間${sales.billboardFirstWeek.rankInWeek}位` : ""}`,
        `初週（オリコン）：${sales.oriconFirstWeek ? formatManCopies(sales.oriconFirstWeek.manCopies) : "未確認"}`,
        sales.oriconPeak ? `オリコン最高${sales.oriconPeak.rank}位` : null,
        level ? `RIAJ の認定：${level}` : null,
      ],
      action: { label: "CD売上・チャート記録で見る", target: { kind: "cdSales", workId: row.workId } },
      terms: {
        // 番号の言い方は一段下げる（「21枚目」では作品が先、売上はその下。「21枚目 売上」なら売上が先頭）
        secondary: [row.title, ...row.titleTracks.map((track) => track.title), row.typeLabel, ...buildWorkNumberAliases(row.workId, row.workId.split("-")[0]), "売上", "CD売上", "初週", "チャート"],
        body: ["オリコン", "ビルボード", "Billboard", "認定", "ゴールドディスク", level, ...(sales.riajCertifications ?? []).map((cert) => cert.level)],
      },
    });
  });
}

// ---- YouTube 出演図鑑（2026-11-02追加）：動画1本＝1件（出演者未確認の動画は入れない）と、メンバーごとの「○○の YouTube 出演」。
// タイトル・企画（公式の再生リストの名前）・説明の冒頭・出演メンバーの名前で見つかり、YouTube 出演図鑑のその動画（タイトルで探した一覧）を開く ----
function buildYoutubeEntries({ members, youtubeVideos = getYoutubeAppearanceSnapshot().videos ?? [] }) {
  const nameOf = memberNameById(members);
  const videos = youtubeVideos.filter(isConfirmedAppearance);
  const memberEntries = members
    .map((member) => ({ member, count: countYoutubeByMember(videos, member.id) }))
    .filter(({ count }) => count > 0)
    .map(({ member, count }) =>
      createEntry({
        key: `youtubeMember:${member.id}`,
        category: "youtube",
        title: `${member.name}の YouTube 出演`,
        subtitle: `YouTube 出演／${count}本`,
        lines: ["公式チャンネル「イコラブ ノイミー ニアジョイ チャンネル」の、出演した動画"],
        action: { label: "YouTube 出演の一覧で見る", target: { kind: "youtubeAppearances", memberIds: [member.id] } },
        terms: { secondary: [member.name, member.reading, "YouTube", "ユーチューブ", "YouTube出演"] },
      })
    );
  const videoEntries = videos.map((video) => {
    const names = (video.memberIds ?? []).map(nameOf).filter(Boolean);
    const footageNames = (video.footageMemberIds ?? []).map(nameOf).filter(Boolean);
    const thumbnailNames = (video.thumbnailMemberIds ?? []).map(nameOf).filter(Boolean);
    return createEntry({
      key: `youtube:${video.id}`,
      category: "youtube",
      title: video.title,
      subtitle: `YouTube 出演／${formatYoutubeDate(video)}・${YOUTUBE_KIND_LABELS[video.kind] ?? "動画"}`,
      lines: [
        // 【R11】確認済みでないものは「推定」などと書く（一部しか分からない人を全員確認済みに見せない）
        names.length ? `出演${describeYoutubeStatusMark(video) ? `（${describeYoutubeStatusMark(video)}）` : ""}：${names.slice(0, 5).join("・")}${names.length > 5 ? ` ほか${names.length - 5}人` : ""}` : footageNames.length || thumbnailNames.length ? null : "出演：＝LOVE（出演者は未確認）",
        footageNames.length ? `映像で登場：${footageNames.slice(0, 5).join("・")}${footageNames.length > 5 ? ` ほか${footageNames.length - 5}人` : ""}` : null,
        thumbnailNames.length ? `サムネイルに登場${video.inferred ? "（推定）" : ""}：${thumbnailNames.slice(0, 5).join("・")}${thumbnailNames.length > 5 ? ` ほか${thumbnailNames.length - 5}人` : ""}` : null,
        video.series?.length ? `企画：${video.series.join("・")}` : null,
      ],
      links: [{ label: "YouTube で見る", url: youtubeWatchUrl(video) }],
      action: { label: "YouTube 出演の一覧で見る", target: { kind: "youtubeAppearances", query: video.title } },
      terms: {
        secondary: [video.title, ...(video.series ?? [])],
        body: [video.summary, ...names, ...footageNames, ...thumbnailNames, ...memberReadingsByIds(members, [...(video.memberIds ?? []), ...(video.footageMemberIds ?? []), ...(video.thumbnailMemberIds ?? [])]), "YouTube", "ユーチューブ"],
      },
    });
  });
  return [...memberEntries, ...videoEntries];
}

// ---- CD・特典映像図鑑（2026-11-02追加）：作品1つ＝1件と、映像1本＝1件。カテゴリ「CD・特典映像」 ----
// 映像は、題名（見出しの下の曲名だけの映像は「見出し＋曲名」）・分類・関連の言葉（ぴったり）で見つかり、
// 作品 → TYPE → その映像へ直接開く。
function buildCdBonusEntries({ cdBonusWorks = CD_BONUS_WORKS }) {
  const workEntries = cdBonusWorks.map((work) => {
    const summary = summarizeCdBonusWork(work);
    const label = cdBonusWorkLabel(work);
    return createEntry({
      key: `cdBonus:${work.workId}`,
      category: "cdBonus",
      title: `${label}「${work.title}」の TYPE と特典映像`,
      subtitle: "CD・特典映像図鑑",
      lines: [
        `TYPE ${summary.typeCount}種（${work.types.map((type) => `${type.id}：${type.videos.length ? type.disc : "CD のみ"}`).join("・")}）`,
        summary.bonusVideoCount ? `特典映像 ${summary.bonusVideoCount}本` : summary.videoCount ? "映像は MV・メイキング" : "映像特典なし",
      ],
      action: { label: "CD・特典映像図鑑で見る", target: { kind: "cdBonus", workId: work.workId } },
      terms: {
        // 作品名は見出しの言葉にする（作品名で探したとき、その作品の映像1本ずつより先に、作品の項目を出す）
        primary: [work.title],
        secondary: [label, "特典映像", "TYPE", "初回限定盤", "封入特典"],
        body: work.types.flatMap((type) => [type.catalog, type.name, type.edition]),
      },
    });
  });
  const videoEntries = buildCdBonusVideoIndex(cdBonusWorks).map(({ video, type, work }) => {
    // 見出しの下の、曲名だけの映像（MV 集・富士急のライブ）は、見出しと合わせて題名にする（曲名だけの項目が曲の結果と並ばないように）
    const songOnly = Boolean(video.group) && !/映像|ダイジェスト/.test(video.title);
    const title = songOnly ? `${video.title}（${video.group}）` : video.title;
    const others = describeCdBonusVideoHomes(video.id).filter((home) => home.match === "stated" || home.match === "sameTitle");
    return createEntry({
      key: `cdBonusVideo:${video.id}`,
      category: "cdBonus",
      title,
      subtitle: `${cdBonusWorkLabel(work)}「${work.title}」${type.name}（${describeCdBonusType(type)}）`,
      lines: [
        `分類：${video.categories.map(cdBonusCategoryLabel).join("・")}${video.artist ? `（${video.artist} の映像）` : ""}`,
        others.length ? `ほかにも収録：${others.map((home) => (home.kind === "release" ? home.release.title : "同じ映像の別の TYPE")).join("・")}` : null,
      ],
      action: { label: "この映像の TYPE を開く", target: { kind: "cdBonus", workId: work.workId, typeId: type.id, videoId: video.id } },
      terms: {
        primary: songOnly ? [] : [video.title],
        secondary: [...(songOnly ? [video.title] : []), video.group, ...cdBonusMemberNames(video)],
        keywords: [...(video.keywords ?? []), ...video.categories.flatMap(cdBonusCategoryWords), ...(isBonusVideo(video) ? ["特典映像"] : [])],
        body: [work.title, type.name],
      },
    });
  });
  return [...workEntries, ...videoEntries];
}

export function buildAppSearchEntries(sources = {}) {
  const resolved = {
    songs: SONGS,
    members: MEMBERS,
    profiles: MEMBER_PROFILES,
    memberActivities: MEMBER_ACTIVITIES,
    groupActivities: GROUP_ACTIVITIES,
    stageProductions: STAGE_PRODUCTIONS,
    voiceAppearances: VOICE_APPEARANCES,
    commercials: COMMERCIALS,
    liveEvents: LIVE_EVENTS,
    discographyEntries: DISCOGRAPHY,
    guideSections: GUIDE_SECTIONS,
    specialModes: SPECIAL_MODES,
    features: APP_SEARCH_FEATURES,
    seichiSpots: SEICHI_SEARCH_SPOTS,
    today: getTodayInJapan(),
    ...sources,
  };
  return [
    ...buildMemberEntries(resolved),
    ...buildSongEntries(resolved),
    ...buildWorkEntries(resolved),
    ...buildCdSalesEntries(resolved),
    ...buildCdBonusEntries(resolved),
    ...buildCommercialEntries(resolved),
    ...buildLiveEntries(resolved),
    ...buildLiveVideoEntries(resolved),
    ...buildAnniversaryEntries(resolved),
    ...buildTvAppearanceEntries(resolved),
    ...buildTvVarietyEntries(resolved),
    ...buildYoutubeEntries(resolved),
    ...buildStageVoiceEntries(resolved),
    ...buildActivityEntries(resolved),
    ...buildSeichiEntries(resolved),
    ...buildGuideEntries(resolved),
    ...buildFeatureEntries(resolved),
  ];
}

// 【2026-12-03 UX v2】聖地巡礼の場所（1か所＝1件）。場所の名前・都道府県・市区町村で見つかり、
// 関係する曲名・メンバーの名前（本文）でも見つかる（「仲直りシュークリーム」→ 那須ハイランドパーク）。押すとその場所のページ。
function buildSeichiEntries({ seichiSpots = [], songs, members }) {
  const songTitle = new Map(songs.map((song) => [song.id, song.title]));
  const memberName = new Map(members.map((member) => [member.id, member.name]));
  const memberReading = new Map(members.map((member) => [member.id, member.reading]));
  // 【v437 海外】海外の場所の行は、3つ目が国名・8つ目に { country, localName }（js/seichiSearchSummaryModel.js）
  return seichiSpots.map(([spotId, name, prefecture, city, categoryLabel, songIds, memberIds, overseas = null]) => {
    const titles = songIds.map((id) => songTitle.get(id)).filter(Boolean);
    const names = memberIds.map((id) => memberName.get(id)).filter(Boolean);
    return createEntry({
      key: `seichi:${spotId}`,
      category: "seichi",
      title: name,
      subtitle: `聖地巡礼・${overseas ? "海外・" : ""}${categoryLabel}`,
      lines: [overseas ? `${prefecture}${city ? `・${city}` : ""}${overseas.localName ? `（${overseas.localName}）` : ""}` : `${prefecture}${city}`, titles.length ? `関係する曲：${titles.slice(0, 3).join("・")}${titles.length > 3 ? " ほか" : ""}` : "", names.length ? `メンバー：${names.slice(0, 4).join("・")}${names.length > 4 ? " ほか" : ""}` : ""],
      action: { label: "聖地巡礼で見る", target: { kind: "seichi", spotId } },
      // 場所の名前は「関連の言葉（secondary）」：ライブの会場名など、ほかのページの見出しより上に出しすぎない（「東京ドーム」→ まずライブ）
      terms: {
        primary: [],
        secondary: [name, prefecture, city, categoryLabel, "聖地", "聖地巡礼", "ロケ地", ...(overseas ? ["海外", overseas.localName, ...(overseas.terms ?? [])].filter(Boolean) : [])],
        body: [...titles, ...names, ...memberIds.map((id) => memberReading.get(id)).filter(Boolean)],
      },
    });
  });
}

// 入力文字列を、空白で区切った検索語（正規化済み）の配列にする。「佐々木 マック」のような絞り込みに使う。
export function tokenizeAppSearchQuery(rawQuery) {
  return String(rawQuery ?? "")
    .split(/[\s　]+/)
    .map(normalizeSearchText)
    .filter((token) => token !== "");
}

function scoreToken(terms, token) {
  let best = 0;
  terms.primary.forEach((term) => {
    if (term === token) best = Math.max(best, SCORE.PRIMARY_EXACT);
    else if (term.startsWith(token)) best = Math.max(best, SCORE.PRIMARY_PREFIX);
    else if (term.includes(token)) best = Math.max(best, SCORE.PRIMARY_INCLUDES);
  });
  terms.aliases.forEach((term) => {
    if (term === token) best = Math.max(best, SCORE.ALIAS_EXACT);
    // 1文字の検索語で読み仮名・略称の先頭一致を拾うと、ほぼ全件が引っかかるため2文字以上に限る
    else if (token.length >= 2 && term.startsWith(token)) best = Math.max(best, SCORE.ALIAS_PREFIX);
  });
  // 関連の言葉は「ぴったり」だけ（前方一致・部分一致にしない）
  if (terms.keywords?.includes(token)) best = Math.max(best, SCORE.KEYWORD_EXACT);
  terms.secondary.forEach((term) => {
    if (term === token) best = Math.max(best, SCORE.SECONDARY_EXACT);
    else if (term.startsWith(token)) best = Math.max(best, SCORE.SECONDARY_PREFIX);
    else if (term.includes(token)) best = Math.max(best, SCORE.SECONDARY_INCLUDES);
  });
  if (best === 0 && terms.body.some((term) => term.includes(token))) best = SCORE.BODY_INCLUDES;
  return best;
}

function compareResults(a, b) {
  if (b.score !== a.score) return b.score - a.score;
  if (CATEGORY_ORDER[a.entry.category] !== CATEGORY_ORDER[b.entry.category]) {
    return CATEGORY_ORDER[a.entry.category] - CATEGORY_ORDER[b.entry.category];
  }
  return a.entry.title.localeCompare(b.entry.title, "ja");
}

// 検索する。戻り値：
//   results     … 選んだカテゴリの一致項目（関連度の高い順）
//   countsByCategory … カテゴリごとの一致件数（絞り込みボタンの件数表示用。"all" は合計）
//   suggestions … 1件も一致しなかったときだけ、軽微な誤字として近い候補（最大5件、一致とは別扱い）
export function searchAppEntries(entries, rawQuery, categoryId = "all") {
  const tokens = tokenizeAppSearchQuery(rawQuery);
  const countsByCategory = Object.fromEntries(APP_SEARCH_CATEGORIES.map((category) => [category.id, 0]));
  if (tokens.length === 0) return { tokens, results: [], countsByCategory, suggestions: [] };

  const matched = [];
  entries.forEach((entry) => {
    let total = 0;
    for (const token of tokens) {
      const score = scoreToken(entry.terms, token);
      if (score === 0) return;
      total += score;
    }
    matched.push({ entry, score: total });
  });
  matched.forEach(({ entry }) => {
    countsByCategory[entry.category] += 1;
    countsByCategory.all += 1;
  });
  const results = matched.filter(({ entry }) => categoryId === "all" || entry.category === categoryId).sort(compareResults);

  const suggestions = matched.length === 0 ? suggestSimilarEntries(entries, tokens.join("")) : [];
  return { tokens, results, countsByCategory, suggestions };
}

// 1件も一致しなかったときの「もしかして」候補。見出しの言葉（名前・曲名など）と、
// 全体または先頭部分が軽微な誤字（1〜2文字違い）で一致するものだけを出す。
function suggestTwoCharTypos(entries, normalizedQuery) {
  const isKanji = (char) => /\p{Script=Han}/u.test(char);
  if (![...normalizedQuery].every(isKanji)) return [];
  return entries
    .filter((entry) =>
      [...entry.terms.primary, ...entry.terms.aliases].some(
        (term) => term.length === 2 && term[0] === normalizedQuery[0] && term[1] !== normalizedQuery[1] && isKanji(term[1])
      )
    )
    .slice(0, APP_SEARCH_SUGGESTION_LIMIT);
}

export function suggestSimilarEntries(entries, normalizedQuery) {
  const maxDistance = allowedTypoCount(normalizedQuery.length);
  // 2文字の語は通常は誤字扱いしないが、「国家」→「国歌」のような漢字1文字違いの2文字の見出し語・愛称だけは拾う
  // （1文字目が同じで2文字目だけ違う漢字2文字の語に限る。一致が0件のときだけ呼ばれる。2026-10-23追加）
  if (maxDistance === 0) return normalizedQuery.length === 2 ? suggestTwoCharTypos(entries, normalizedQuery) : [];
  const candidates = [];
  entries.forEach((entry) => {
    let best = null;
    [...entry.terms.primary, ...entry.terms.aliases].forEach((term) => {
      const whole = editDistanceWithin(normalizedQuery, term, maxDistance);
      const head = term.length > normalizedQuery.length ? editDistanceWithin(normalizedQuery, term.slice(0, normalizedQuery.length), maxDistance) : null;
      [whole, head].forEach((distance) => {
        if (distance !== null && (best === null || distance < best)) best = distance;
      });
    });
    if (best !== null) candidates.push({ entry, distance: best });
  });
  return candidates
    .sort((a, b) => a.distance - b.distance || CATEGORY_ORDER[a.entry.category] - CATEGORY_ORDER[b.entry.category] || a.entry.title.localeCompare(b.entry.title, "ja"))
    .slice(0, APP_SEARCH_SUGGESTION_LIMIT)
    .map(({ entry }) => entry);
}
