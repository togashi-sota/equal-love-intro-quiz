// 「自動取得の情報の索引」（data/auto-feed.json）の中心（2026-12-04 v437 新設・自動更新の担当）。DOM・ネットには触れない。
// GitHub Actions（scripts/candidates/find-candidates.mjs）・アプリ（js/autoFeedData.js）・テスト（tests/autoFeed.test.js）から使う。
//
// 【何のためか】
// 毎日の自動取得（公式サイトの NEWS・DISCOGRAPHY・SCHEDULE、公式 YouTube）で見つけた「アプリの図鑑にまだ無いもの」を、
// 1つの形（1件ごとに 印・種類・状態・確かさ・出典・取得日時・関係する画面）にまとめる。
// これを、質問AI・「アプリに最近追加された情報」・推しフォトスタジオの公演の選択・毎日の Issue（確認待ち）が同じように読む。
// 同じ情報を何か所にも手で書かなくてよいように、人が書く固定データ（js/data/*.js）は読むだけで、書き換えない。
//
// 【確かさ（review）と状態（state）を分ける】
// - review：その情報をどこまで確かめたか
//     auto（公式の発表を機械で読んだ。表記は公式のまま・人の確認前）／pending（確認待ち：分類や人・作品の対応など人の判断が要る）／
//     inferred（推定。確定として出さない）／verified（人が公式で確かめた）／registered（人が図鑑に登録した）／on-hold（保留）。
//     却下（rejected）は索引から外し、rejectedKeys にだけ残す
// - state：出来事の状態（unannounced 詳細未発表／announced 公式で発表・発売前／upcoming 開催予定／past-unconfirmed 開催日を過ぎた〈記録の確認待ち〉／
//     released 発売日を過ぎた／published 公開済み／cancelled 中止／postponed 延期／needs-update 固定データの更新漏れの疑い）
// - 「開催済み」は人が確かめた固定データ（liveHistory.js の held）だけ。自動では「開催日を過ぎた」までしか言わない
// - 曲：情報の自動取得と、音源・歌詞・コールの準備は別。自動で見つけた曲は playable: false（クイズ・再生の対象にしない）
//
// 【守ること】
// - YouTube API のデータ（動画の題など）は30日を超えて持たない：MV の項目は expiresAt を持ち、期限を過ぎたら出さない・引き継がない。
//   長く残す台帳（ledger）には、印と日時だけを入れる（題を入れない）
// - 1つの情報源が読めなかった日は、その情報源の項目だけ前の索引から引き継ぐ（carriedOver）。ほかの情報源の項目は今日のもの
// - ありえない日付（結成より前・3年より先）は入れない
import { releaseTitleKey } from "./officialNewsCore.js";
import { buildAutoLiveGroups, findNewMvVideos, knownMvVideoIds } from "./autoLiveMv.js";
import { autoCheckKey, autoLiveKey, autoMvKey, autoNewsKey, autoReleaseKey, autoSongKey, isAutoFeedKey, shortKey } from "./autoFeedKeys.js";
import { fromStoredCalendarData, validateCalendarData } from "./calendarCore.js";
import { validateOfficialNewsData } from "./officialNewsData.js";
import { validateYoutubePublishedData, youtubeDataExpiry, isYoutubeDataReusable, youtubeDataAgeDays, YOUTUBE_DATA_MAX_AGE_DAYS, YOUTUBE_DATA_REUSE_DAYS } from "./youtubeAppearanceData.js";
import { hasBeforePhrase } from "./releaseStatus.js";
// 【v463 queue11】確認待ちの分け方（主要／その他／グッズ）。実行の記録の Summary の件数と並びに使う
import { describeCategoryCounts, sortByReviewCategory } from "./reviewCategory.js";

export const AUTO_FEED_SCHEMA = 1;
export const AUTO_FEED_DATA_PATH = "data/auto-feed.json"; // 公開のたびに作る（git に入れない）
export const REVIEW_DECISIONS_PATH = "data/review/decisions.json"; // 人が書く（git に入れる・公開される）
const DAY_MS = 24 * 60 * 60 * 1000;
const EARLIEST_DATE = "2017-01-01";
// 台帳（印と日時だけ）を残す日数。この日数のあいだ見かけなかった印は消す
export const LEDGER_KEEP_DAYS = 180;
// 索引の古さ：この日数を過ぎたら「更新が止まっています」（アプリ）
export const AUTO_FEED_STALE_DAYS = 8;
// 情報源ごとに、最後の成功からこの日数を過ぎたら Issue で知らせる（毎日動くので、2〜3回続けて失敗したら気づけるように）
export const SOURCE_ALERT_DAYS = Object.freeze({ news: 3, discography: 7, calendar: 3, youtube: 7 });
// 続けて失敗した回数がこれ以上なら知らせる
export const SOURCE_ALERT_FAILURES = 3;
// 前の実行からこの時間より空いたら「定期実行の遅れ・止まり」として知らせる
export const RUN_GAP_ALERT_HOURS = 50;

export const REVIEW = Object.freeze({
  AUTO: "auto",
  PENDING: "pending",
  INFERRED: "inferred",
  VERIFIED: "verified",
  REGISTERED: "registered",
  ON_HOLD: "on-hold",
  REJECTED: "rejected",
});
const REVIEW_VALUES = new Set(Object.values(REVIEW));
// 人が decisions.json に書ける判断
export const DECISION_STATES = Object.freeze([REVIEW.REGISTERED, REVIEW.VERIFIED, REVIEW.ON_HOLD, REVIEW.REJECTED]);
export const REVIEW_LABELS = Object.freeze({
  auto: "公式の発表（自動取得・確認前）",
  pending: "確認待ち",
  inferred: "推定",
  verified: "公式で確認済み",
  registered: "図鑑に登録済み",
  "on-hold": "保留",
  rejected: "却下",
});

export const ITEM_STATE = Object.freeze({
  UNANNOUNCED: "unannounced",
  ANNOUNCED: "announced",
  UPCOMING: "upcoming",
  PAST_UNCONFIRMED: "past-unconfirmed",
  RELEASED: "released",
  PUBLISHED: "published",
  CANCELLED: "cancelled",
  POSTPONED: "postponed",
  NEEDS_UPDATE: "needs-update",
});
const STATE_VALUES = new Set(Object.values(ITEM_STATE));

// 【2026-12-05 v438】確認待ちの管理の6つの状態（人の判断の進み具合。review〈確かさ〉とは別の項目 queue に持つ）。
// 未確認（判断なし）／訂正が必要（公式の内容が変わった・図鑑を直す）／保留／確認済み／登録済み／却下。
// 却下は索引の items に入らない（rejectedKeys にだけ残る）。
// queue は v438 の毎日の手順（scripts/candidates/reviewQueueCore.mjs）が書く。無い索引（v437 の形）は、判断（decision）から言い直す（deriveQueueState）
export const QUEUE_STATE = Object.freeze({
  UNREVIEWED: "unreviewed",
  NEEDS_FIX: "needs-fix",
  ON_HOLD: "on-hold",
  VERIFIED: "verified",
  REGISTERED: "registered",
  REJECTED: "rejected",
});
export const QUEUE_LABELS = Object.freeze({
  unreviewed: "未確認",
  "needs-fix": "訂正が必要",
  "on-hold": "保留",
  verified: "確認済み",
  registered: "登録済み",
  rejected: "却下",
});
const QUEUE_VALUES_IN_ITEMS = new Set([QUEUE_STATE.UNREVIEWED, QUEUE_STATE.NEEDS_FIX, QUEUE_STATE.ON_HOLD, QUEUE_STATE.VERIFIED, QUEUE_STATE.REGISTERED]);

// 1件の確認待ちの状態（queue があればそれ。無ければ人の判断〈decision〉・確かさ〈review〉から）
export function deriveQueueState(item) {
  if (QUEUE_VALUES_IN_ITEMS.has(item?.queue)) return item.queue;
  const decided = item?.decision?.state ?? item?.review;
  if (decided === REVIEW.REGISTERED) return QUEUE_STATE.REGISTERED;
  if (decided === REVIEW.VERIFIED) return QUEUE_STATE.VERIFIED;
  if (decided === REVIEW.ON_HOLD) return QUEUE_STATE.ON_HOLD;
  return QUEUE_STATE.UNREVIEWED;
}

export const AUTO_FEED_KINDS = Object.freeze({
  release: "CD・配信（公式の作品）",
  song: "新しい曲",
  live: "ライブ・公演",
  mv: "MV",
  news: "公式のお知らせ",
  check: "図鑑の更新漏れの点検",
});
const KIND_VALUES = new Set(Object.keys(AUTO_FEED_KINDS));

// 質問AI・画面の移動の行き先（v437 の約束 C の screen と同じ名前）
const SCREENS = new Set(["song", "call", "mvBook", "seichiSpot", "seichiSearch", "member", "memberActivities", "photoStudio", "liveHistory", "cd", "calendar"]);

// ---------------- 小さな道具 ----------------
function isIsoDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(text ?? ""))) return false;
  const time = Date.parse(`${text}T00:00:00Z`);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === text;
}

export function japanDate(now = new Date()) {
  return new Date(now.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function addDays(dateText, days) {
  return new Date(Date.parse(`${dateText}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

// 3年より先・結成より前の日付は取り違え
function isSaneDate(dateText, today) {
  return isIsoDate(dateText) && dateText >= EARLIEST_DATE && dateText <= addDays(today, 3 * 366);
}

const link = (screen, label, params = {}) => ({ type: "open", screen, params, label });

// ---------------- 人の判断（data/review/decisions.json） ----------------
// 形：{ schema: 1, decisions: [ { key, state, decidedOn?, note? } ] }。壊れた行は無視して、理由を errors に入れる（ほかの行は使う）
export function readReviewDecisions(json) {
  const map = new Map();
  const errors = [];
  if (!json || typeof json !== "object" || !Array.isArray(json.decisions)) return { map, errors: json == null ? [] : ["decisions が配列ではない（判断は使わない）"] };
  json.decisions.forEach((entry, index) => {
    const where = `decisions[${index}]`;
    if (!entry || typeof entry !== "object") return errors.push(`${where} がオブジェクトではない`);
    if (!isAutoFeedKey(entry.key)) return errors.push(`${where}.key の形（例 news:12508・release:123・live:1a2b3c4d）`);
    if (!DECISION_STATES.includes(entry.state)) return errors.push(`${where}.state は ${DECISION_STATES.join("／")} のどれか`);
    if (entry.decidedOn !== undefined && !isIsoDate(entry.decidedOn)) return errors.push(`${where}.decidedOn の形（YYYY-MM-DD）`);
    if (map.has(entry.key)) errors.push(`${where}.key が重なる（後の行を使う）`);
    map.set(entry.key, { state: entry.state, decidedOn: entry.decidedOn ?? null, note: typeof entry.note === "string" ? entry.note.slice(0, 200) : null });
  });
  return { map, errors };
}

// ---------------- 情報源ごとの項目 ----------------
// 作品と曲（公式の DISCOGRAPHY。data/official-news.json の candidates）
const NON_SONG_TRACK = /off\s*vocal|instrumental|inst\.|カラオケ|karaoke|without|映像|MUSIC\s*VIDEO|特典|メイキング|making/i;
const VIDEO_WORK_KIND = /DVD|BD|BLU-?RAY|映像/i;

function releaseState(releaseOn, today) {
  if (!releaseOn) return ITEM_STATE.UNANNOUNCED;
  return releaseOn > today ? ITEM_STATE.ANNOUNCED : ITEM_STATE.RELEASED;
}

export function buildReleaseItems({ newsData, songs = [], today }) {
  const fetchedAt = newsData?.fetchedAt ?? null;
  const knownSongKeys = new Set(songs.map((song) => releaseTitleKey(song.title)).filter(Boolean));
  const releases = [];
  const songsByKey = new Map();
  for (const candidate of newsData?.candidates ?? []) {
    if (!candidate || typeof candidate.title !== "string" || (candidate.review ?? "auto") !== "auto" || VIDEO_WORK_KIND.test(String(candidate.workKind ?? ""))) continue;
    const releaseOn = isIsoDate(candidate.releaseOn) ? candidate.releaseOn : null;
    const discs = Array.isArray(candidate.contents?.discs) ? candidate.contents.discs : [];
    const tracks = discs.flatMap((disc) => (Array.isArray(disc?.tracks) ? disc.tracks : [])).filter((track) => typeof track?.title === "string" && track.title.trim());
    const key = autoReleaseKey(candidate.sourceId);
    releases.push({
      key,
      kind: "release",
      title: candidate.title,
      date: releaseOn,
      state: releaseState(releaseOn, today),
      review: REVIEW.AUTO,
      memberIds: [],
      songIds: [],
      detail: { workKind: candidate.workKind ?? null, typeLabel: candidate.contents?.typeLabel ?? null, tracks: tracks.slice(0, 40).map((track) => ({ no: track.no, title: track.title })) },
      source: { label: "＝LOVE 公式サイト DISCOGRAPHY", url: candidate.url },
      fetchedAt: candidate.lastSeenAt ?? fetchedAt,
      todo: "CD 図鑑（cdBonus.js・discography.js）に足すか、公式の作品ページで確かめる",
      links: [link("cd", "CD 図鑑で見る")],
    });
    // 収録曲のうち、アプリの曲の一覧（songs.js）に無い曲。音源・歌詞・コールの準備とは別（playable: false）
    for (const track of tracks) {
      if (NON_SONG_TRACK.test(track.title)) continue;
      const titleKey = releaseTitleKey(track.title);
      if (!titleKey || knownSongKeys.has(titleKey)) continue;
      const songKey = autoSongKey(titleKey);
      const existing = songsByKey.get(songKey);
      if (existing) {
        if (!existing.detail.releaseKeys.includes(key)) existing.detail.releaseKeys.push(key);
        if (releaseOn && (!existing.date || releaseOn < existing.date)) {
          existing.date = releaseOn;
          existing.state = releaseState(releaseOn, today);
        }
        continue;
      }
      songsByKey.set(songKey, {
        key: songKey,
        kind: "song",
        title: track.title,
        date: releaseOn,
        state: releaseState(releaseOn, today),
        review: REVIEW.AUTO,
        memberIds: [],
        songIds: [],
        playable: false,
        readiness: { info: true, audio: false, lyrics: false, calls: false },
        detail: { releaseKeys: [key] },
        source: { label: "＝LOVE 公式サイト DISCOGRAPHY（作品ページの収録曲）", url: candidate.url },
        fetchedAt: candidate.contents?.fetchedAt ?? fetchedAt,
        todo: "曲の一覧（songs.js）に足すか決める。音源・歌詞・コールの準備は別（準備ができるまでクイズ・再生には出さない）",
        links: [link("cd", "CD 図鑑で見る")],
      });
    }
  }
  return [...releases, ...songsByKey.values()];
}

// ライブ（公式の SCHEDULE から、ライブ履歴〈liveHistory.js〉にまだ無い公演）
export function liveStateOf({ notice, lastDate }, today) {
  if (notice === "cancelled") return ITEM_STATE.CANCELLED;
  if (notice === "postponed") return ITEM_STATE.POSTPONED;
  return lastDate < today ? ITEM_STATE.PAST_UNCONFIRMED : ITEM_STATE.UPCOMING;
}

export function buildLiveItems({ calendarData, liveEvents = [], today }) {
  const events = Array.isArray(calendarData?.events) ? calendarData.events : [];
  return buildAutoLiveGroups({ events, liveEvents, today }).map((group) => {
    const lastDate = group.dates[group.dates.length - 1];
    return {
      key: autoLiveKey(group.key),
      kind: "live",
      title: group.title,
      date: group.dates[0],
      dates: group.dates,
      endDate: lastDate,
      state: liveStateOf({ notice: group.notice, lastDate }, today),
      review: REVIEW.AUTO,
      memberIds: [],
      songIds: [],
      detail: { venues: group.venues, performances: group.count, scheduleIds: group.sourceIds },
      source: { label: "＝LOVE 公式サイト SCHEDULE", url: group.url },
      fetchedAt: calendarData?.fetchedAt ?? null,
      // 【v466 info13】ほかの主催の番組・合同のイベントへの出演は、ライブ履歴に入れない決まりなので、確かめることを分ける
      todo: group.guest
        ? "ほかの主催の番組・合同のイベントへの出演。ライブ履歴（liveHistory.js）には入れない（カレンダーで出演を確かめる。放送があればテレビの記録に足すかを人が決める）"
        : "ライブ履歴（liveHistory.js）に足すか確かめる（ツアー名のまとめ・中止や延期の扱いは人が決める）",
      links: [link("liveHistory", "ライブ履歴で見る"), link("calendar", "カレンダーで見る", { date: group.dates[0] })],
    };
  });
}

// MV（公式 YouTube から、曲の MV・MV の台帳にまだ無い動画）。撮影地は作らない（調査中）
function songIdForMvTitle(title, songKeyMap) {
  const text = String(title ?? "").normalize("NFKC");
  const quoted = /[「『]([^」』]+)[」』]/.exec(text)?.[1];
  const head = text.replace(/[\s　]*[\[(（【]?\s*(?:MV|MUSIC\s*VIDEO|ミュージックビデオ)[\s\S]*$/i, "").replace(/^[=＝]LOVE\s*/i, "");
  for (const candidate of [quoted, head]) {
    const key = candidate ? releaseTitleKey(candidate) : "";
    if (key && songKeyMap.has(key)) return songKeyMap.get(key);
  }
  return null;
}

export function buildMvItems({ youtubeData, songs = [], mvLedger = [], now = new Date() }) {
  const expiry = youtubeDataExpiry(youtubeData);
  if (!expiry || now.getTime() >= expiry.getTime()) return []; // 30日の決まり：期限切れの YouTube のデータからは作らない
  // 【v463 ytp11】公開物で使い回してよいのは取得から27日未満まで（YOUTUBE_DATA_REUSE_DAYS）。それより古いデータからは MV の項目を作らない
  if (!isYoutubeDataReusable(youtubeData, now)) return [];
  const songKeyMap = new Map(songs.map((song) => [releaseTitleKey(song.title), song.id]));
  return findNewMvVideos({ videos: youtubeData.videos ?? [], knownIds: knownMvVideoIds(songs, mvLedger) }).map((video) => {
    const songId = songIdForMvTitle(video.title, songKeyMap);
    return {
      key: autoMvKey(video.id),
      kind: "mv",
      title: video.title,
      date: isIsoDate(String(video.publishedAt ?? "").slice(0, 10)) ? String(video.publishedAt).slice(0, 10) : null,
      state: ITEM_STATE.PUBLISHED,
      review: REVIEW.AUTO,
      memberIds: [],
      songIds: songId ? [songId] : [],
      detail: { videoId: video.id, location: { status: "調査中", review: REVIEW.INFERRED } },
      source: { label: "＝LOVE 公式 YouTube", url: video.url },
      fetchedAt: youtubeData.fetchedAt,
      expiresAt: expiry.toISOString(),
      todo: "曲の MV（songs.js の youtubeUrl・seichiMvLedger.js）に足し、撮影地を調べるか決める（撮影地は推定のまま出さない）",
      links: [link("mvBook", "MV 図鑑で見る"), ...(songId ? [link("song", "曲を見る", { songId })] : [])],
    };
  });
}

// 公式の NEWS の題から見つけた確認待ち（scripts/candidates/candidatesCore.mjs の buildReviewCandidates の結果を受け取る）
export function buildNewsItems({ newsCandidates = [], kindLabels = {}, suggestions = {} }) {
  return newsCandidates
    .filter((candidate) => candidate && typeof candidate.title === "string")
    .map((candidate) => {
      const number = /\/news\/detail\/(\d+)/.exec(String(candidate.url ?? ""))?.[1] ?? String(candidate.newsId ?? "").replace(/\D/g, "");
      const memberIds = Array.isArray(candidate.memberIds) ? candidate.memberIds : [];
      return {
        key: autoNewsKey(number),
        kind: "news",
        title: candidate.title,
        date: candidate.publishedOn ?? null,
        state: ITEM_STATE.ANNOUNCED,
        review: REVIEW.PENDING,
        memberIds,
        songIds: [],
        detail: { topics: candidate.kinds ?? [], topicLabels: (candidate.kinds ?? []).map((kind) => kindLabels[kind] ?? kind), suggestedFile: suggestions[candidate.id] ?? candidate.suggestedFile ?? null },
        source: { label: "＝LOVE 公式サイト NEWS", url: candidate.url },
        fetchedAt: candidate.fetchedAt ?? null,
        todo: candidate.suggestedFile ? `公式の記事で確かめて、${candidate.suggestedFile} に足すか決める` : "公式の記事で確かめて、どの図鑑に入れるか決める",
        links: memberIds.slice(0, 2).map((memberId) => link("member", "メンバーのページを見る", { memberId })),
      };
    });
}

// 点検の印に使える形（英数字と - _ . だけ・60文字まで）にそろえる
function safeCheckId(id) {
  return String(id ?? "").replace(/[^A-Za-z0-9_.-]/g, "-").slice(0, 60) || "unknown";
}
// 固定データの更新漏れの点検（外へはアクセスしない。今日の日付と固定データを比べるだけ）
// 【v460 auto9 追加】liveVideos（setlists.js の LIVE_VIDEO_PRODUCTS）・historyEvents（historyEvents.js）・anniversaryEvents（anniversaryHistory.js）も点検する。
//   画面の言い方は日付で自動に変わる（js/releaseStatus.js）ので、ここは「データの status を人が直す時期が来た」ことを知らせるだけ。
//   発売日・開催日を過ぎたことは発売・開催の証拠ではないので、固定データは書き換えない（人が公式で確かめてから直す）。
// 【v460 レビュー #4】seichiAppearances（聖地の登場）の題・場面の説明に残る「（開催予定）」「まだ開催前の…」「（…の予定）」も、日付を過ぎたら点検に出す
export function buildFreshnessChecks({ liveEvents = [], memberActivities = [], upcomingRelease = null, liveVideos = [], historyEvents = [], anniversaryEvents = [], seichiAppearances = [], today }) {
  const checks = [];
  liveEvents
    .filter((event) => event?.status === "announced" && isIsoDate(event.endDate ?? event.startDate) && (event.endDate ?? event.startDate) < today)
    .forEach((event) =>
      checks.push({
        key: autoCheckKey("live-past", event.id),
        kind: "check",
        title: `「${event.title}」の開催日を過ぎた（ライブ履歴はまだ「開催予定」）`,
        date: event.endDate ?? event.startDate,
        state: ITEM_STATE.NEEDS_UPDATE,
        review: REVIEW.PENDING,
        memberIds: [],
        songIds: [],
        detail: { file: "js/data/liveHistory.js", id: event.id },
        source: { label: "アプリのライブ履歴（liveHistory.js）", url: null },
        fetchedAt: null,
        todo: "公式の記録で開催を確かめて、liveHistory.js の status を held に直す（中止・延期ならその扱いに）",
        links: [link("liveHistory", "ライブ履歴で見る")],
      })
    );
  memberActivities
    .filter((activity) => activity?.status === "upcoming" && isIsoDate(activity.startDate) && activity.startDate <= today)
    .forEach((activity) =>
      checks.push({
        key: autoCheckKey("activity-started", activity.id),
        kind: "check",
        title: `「${activity.title}」の開始日を過ぎた（活動はまだ「開始予定」）`,
        date: activity.startDate,
        state: ITEM_STATE.NEEDS_UPDATE,
        review: REVIEW.PENDING,
        memberIds: [activity.memberId, ...(activity.relatedMemberIds ?? [])].filter(Boolean),
        songIds: [],
        detail: { file: "js/data/memberActivities.js", id: activity.id },
        source: { label: "アプリの個人活動（memberActivities.js）", url: null },
        fetchedAt: null,
        todo: "公式で始まったか確かめて、memberActivities.js の status を直す",
        links: activity.memberId ? [link("member", "メンバーのページを見る", { memberId: activity.memberId })] : [],
      })
    );
  // ライブ映像：status が upcoming のまま発売日を迎えた（当日から知らせる。発売日の当日に直せるように）
  liveVideos
    .filter((video) => video?.status === "upcoming" && isIsoDate(video.releaseDate) && video.releaseDate <= today)
    .forEach((video) =>
      checks.push({
        key: autoCheckKey("live-video-released", safeCheckId(video.id)),
        kind: "check",
        title: `「${video.title}」の発売日を迎えた（ライブ映像のデータはまだ「発売予定」）`,
        date: video.releaseDate,
        state: ITEM_STATE.NEEDS_UPDATE,
        review: REVIEW.PENDING,
        memberIds: [],
        songIds: [],
        detail: { file: "js/data/setlists.js", id: video.id },
        source: { label: "アプリのライブ映像（setlists.js の LIVE_VIDEO_PRODUCTS）", url: video.sourceUrl ?? null },
        fetchedAt: null,
        todo: "公式で発売を確かめて、setlists.js の status を released に直す（延期・中止なら postponed／cancelled と statusAnnouncement を書く）。公式配信（streaming）も見直す",
        links: [link("liveHistory", "ライブ履歴で見る")],
      })
    );
  // ライブ履歴：映像の発売日（videoReleaseDate）を迎えたのに、blurayReleased がまだ false
  liveEvents
    .filter((event) => event && !event.blurayReleased && isIsoDate(event.videoReleaseDate) && event.videoReleaseDate <= today)
    .forEach((event) =>
      checks.push({
        key: autoCheckKey("live-video-date", safeCheckId(event.id)),
        kind: "check",
        title: `「${event.title}」の映像の発売日を迎えた（ライブ履歴はまだ「映像化決定」）`,
        date: event.videoReleaseDate,
        state: ITEM_STATE.NEEDS_UPDATE,
        review: REVIEW.PENDING,
        memberIds: [],
        songIds: [],
        detail: { file: "js/data/liveHistory.js", id: event.id },
        source: { label: "アプリのライブ履歴（liveHistory.js）", url: null },
        fetchedAt: null,
        todo: "公式で発売を確かめて、liveHistory.js の blurayReleased を true にする（productLinks の題も見直す）",
        links: [link("liveHistory", "ライブ履歴で見る")],
      })
    );
  // 年表：「予定」の出来事の日付を過ぎた
  historyEvents
    .filter((event) => event?.status === "scheduled" && isIsoDate(event.date) && event.date < today)
    .forEach((event) =>
      checks.push({
        key: autoCheckKey("history-past", safeCheckId(`${event.date}-${shortKey(event.title)}`)),
        kind: "check",
        title: `年表の「${event.title}」の日付を過ぎた（まだ「予定」）`,
        date: event.date,
        state: ITEM_STATE.NEEDS_UPDATE,
        review: REVIEW.PENDING,
        memberIds: [],
        songIds: [],
        detail: { file: "js/data/historyEvents.js", id: null },
        source: { label: "アプリの年表（historyEvents.js）", url: null },
        fetchedAt: null,
        todo: "公式の記録で確かめて、status を外し、題の「（〜予定）」を直す",
        links: [],
      })
    );
  // 周年の歩み：announced の出来事の最後の日を過ぎた
  anniversaryEvents
    .filter((event) => event?.status === "announced" && isIsoDate(event.endDate ?? event.date) && (event.endDate ?? event.date) < today)
    .forEach((event) =>
      checks.push({
        key: autoCheckKey("anniversary-past", safeCheckId(event.id)),
        kind: "check",
        title: `周年の歩みの「${event.title}」の日付を過ぎた（まだ「開催予定」）`,
        date: event.endDate ?? event.date,
        state: ITEM_STATE.NEEDS_UPDATE,
        review: REVIEW.PENDING,
        memberIds: [],
        songIds: [],
        detail: { file: "js/data/anniversaryHistory.js", id: event.id },
        source: { label: "アプリの周年の歩み（anniversaryHistory.js）", url: null },
        fetchedAt: null,
        todo: "公式の記録で確かめて、status を held にし、題・説明の「（開催予定）」を直す",
        links: [],
      })
    );
  // 聖地の登場：日付を過ぎたのに、題・場面の説明が「予定」「まだ…前」のまま（画面は言い直すが、データは人が直す）
  const liveEndById = new Map(liveEvents.filter((event) => event?.id).map((event) => [event.id, event.endDate ?? event.startDate ?? null]));
  seichiAppearances
    .filter((item) => item && isIsoDate(item.date) && (/予定）$/.test(String(item.title ?? "")) || hasBeforePhrase(item.scene)))
    .filter((item) => (liveEndById.get(item.liveId) ?? (isIsoDate(item.endDate) ? item.endDate : null) ?? item.date) < today) // 【v460 統合】期間のある登場は最終日（endDate）を過ぎてから
    .forEach((item) =>
      checks.push({
        key: autoCheckKey("seichi-before-phrase", safeCheckId(item.appearanceId)),
        kind: "check",
        title: `聖地の「${item.title}」の日付を過ぎた（題・場面の説明が「予定」「まだ開催前」のまま）`,
        date: item.date,
        state: ITEM_STATE.NEEDS_UPDATE,
        review: REVIEW.PENDING,
        memberIds: [],
        songIds: [],
        detail: { file: "js/data/seichiAppearances.js", id: item.appearanceId },
        source: { label: "アプリの聖地の登場（seichiAppearances.js）", url: null },
        fetchedAt: null,
        todo: "公式の記録で開催を確かめて、題の「（開催予定）」と場面の説明の「まだ開催前の…」「の予定」を直す（聖地の係）",
        links: [],
      })
    );
  const releaseDate = upcomingRelease?.releaseDate ?? upcomingRelease?.date ?? null;
  if (upcomingRelease && isIsoDate(releaseDate) && releaseDate < today) {
    checks.push({
      key: autoCheckKey("upcoming-release-past", String(upcomingRelease.id ?? "current").replace(/[^A-Za-z0-9_.-]/g, "-").slice(0, 60) || "current"),
      kind: "check",
      title: `「${upcomingRelease.title ?? "発売予定の作品"}」の発売日を過ぎた（まだ「発売予定」の枠にある）`,
      date: releaseDate,
      state: ITEM_STATE.NEEDS_UPDATE,
      review: REVIEW.PENDING,
      memberIds: [],
      songIds: [],
      detail: { file: "js/data/upcomingRelease.js" },
      source: { label: "アプリの発売予定（upcomingRelease.js）", url: null },
      fetchedAt: null,
      todo: "songs.js・discography.js に移して、upcomingRelease.js を null に戻す",
      links: [link("cd", "CD 図鑑で見る")],
    });
  }
  return checks;
}

// ---------------- 情報源ごとの状況（最後の成功の時刻など） ----------------
// 2つの日時（ISO の文字列）のうち新しい方。読めない値は使わない。どちらも無ければ null
function latestIso(a, b) {
  const ta = Date.parse(a ?? "");
  const tb = Date.parse(b ?? "");
  if (!Number.isFinite(ta)) return Number.isFinite(tb) ? b : null;
  if (!Number.isFinite(tb)) return a;
  return tb > ta ? b : a;
}

function previousSource(previousFeed, name) {
  return previousFeed?.sources?.[name] ?? null;
}

function sourceFromData({ label, data, valid, previous, nowIso, okOverride = null, errorOverride = null }) {
  const lastAttempt = data?.lastAttempt && typeof data.lastAttempt === "object" ? data.lastAttempt : null;
  const ok = okOverride ?? Boolean(valid && lastAttempt?.ok !== false);
  const lastSuccessAt = valid && data?.fetchedAt ? data.fetchedAt : previous?.lastSuccessAt ?? null;
  const consecutiveFailures = ok ? 0 : Number(lastAttempt?.consecutiveFailures) || (Number(previous?.consecutiveFailures) || 0) + 1;
  return {
    label,
    ok,
    lastSuccessAt,
    lastAttemptAt: lastAttempt?.at ?? nowIso,
    consecutiveFailures,
    error: ok ? null : String(errorOverride ?? lastAttempt?.error ?? (valid ? "不明" : "データが無い・形が正しくない")).slice(0, 200),
  };
}

export function buildSourceStatus({ newsData, newsValid, calendarData, calendarValid, youtubeData, youtubeValid, youtubeAction = null, previousFeed = null, now = new Date() }) {
  const nowIso = now.toISOString();
  const news = sourceFromData({ label: "公式サイトの NEWS", data: newsData, valid: newsValid, previous: previousSource(previousFeed, "news"), nowIso });
  const discographyError = newsData?.lastAttempt?.discographyError ?? null;
  const discographyOk = Boolean(newsValid && news.ok && !discographyError);
  const discography = {
    label: "公式サイトの DISCOGRAPHY",
    ok: discographyOk,
    // 【v453 ops2・穴③】前の索引が読めない回は、最新情報のデータが持つ「DISCOGRAPHY を最後に読めた日時」を使う（「まだ無い」と出さない）
    lastSuccessAt: discographyOk ? newsData.fetchedAt : latestIso(previousSource(previousFeed, "discography")?.lastSuccessAt, newsData?.lastAttempt?.discographyOkAt),
    lastAttemptAt: newsData?.lastAttempt?.at ?? nowIso,
    consecutiveFailures: discographyOk ? 0 : (Number(previousSource(previousFeed, "discography")?.consecutiveFailures) || 0) + 1,
    error: discographyOk ? null : String(discographyError ?? news.error ?? "不明").slice(0, 200),
  };
  const calendar = sourceFromData({ label: "公式サイトの SCHEDULE", data: calendarData, valid: calendarValid, previous: previousSource(previousFeed, "calendar"), nowIso });
  // YouTube：公開の手順の判断（publish-fresh＝取り直せた）を使う。手元で動かすときは、取得日時が1日以内なら成功とみなす
  const fetchedTime = Date.parse(youtubeData?.fetchedAt ?? "");
  const youtubeOk = youtubeAction ? youtubeAction === "publish-fresh" : Boolean(youtubeValid && Number.isFinite(fetchedTime) && now.getTime() - fetchedTime < DAY_MS);
  const youtube = sourceFromData({
    label: "公式 YouTube",
    data: { fetchedAt: youtubeData?.fetchedAt, lastAttempt: { at: nowIso, ok: youtubeOk } },
    valid: youtubeValid,
    previous: previousSource(previousFeed, "youtube"),
    nowIso,
    okOverride: youtubeOk,
    errorOverride: youtubeAction && youtubeAction !== "publish-fresh" ? `取り直せなかった（${youtubeAction}）` : null,
  });
  if (!youtubeOk) youtube.consecutiveFailures = (Number(previousSource(previousFeed, "youtube")?.consecutiveFailures) || 0) + 1;
  return { news, discography, calendar, youtube };
}

// 知らせること（Issue）：最後の成功が古い・続けて失敗・前の実行から日が空いた
export function sourceAlerts({ sources, previousFeed = null, now = new Date() }) {
  const alerts = [];
  for (const [name, source] of Object.entries(sources ?? {})) {
    const limit = SOURCE_ALERT_DAYS[name];
    const last = Date.parse(source?.lastSuccessAt ?? "");
    const days = Number.isFinite(last) ? Math.floor((now.getTime() - last) / DAY_MS) : null;
    if (days === null) alerts.push(`${source?.label ?? name}：まだ一度も取得できていない`);
    else if (limit && days >= limit) alerts.push(`${source.label}：最後に取得できてから ${days} 日（${source.error ?? "失敗が続いている"}）`);
    else if ((source?.consecutiveFailures ?? 0) >= SOURCE_ALERT_FAILURES) alerts.push(`${source.label}：${source.consecutiveFailures} 回続けて取得できていない（${source.error ?? "不明"}）`);
  }
  const previousRun = Date.parse(previousFeed?.generatedAt ?? "");
  if (Number.isFinite(previousRun)) {
    const hours = Math.floor((now.getTime() - previousRun) / (60 * 60 * 1000));
    if (hours >= RUN_GAP_ALERT_HOURS) alerts.push(`前回の自動更新から ${hours} 時間あいた（GitHub の定期実行の遅れ・止まり、または公開しなかった日が続いた可能性）`);
  }
  return alerts;
}

// ---------------- 索引を組み立てる ----------------
// 人の判断の前の、種類ごとの確かさ（お知らせ・点検は人の判断が要る。ほかは公式の表示のまま）
function baseReviewOf(kind) {
  return kind === "news" || kind === "check" ? REVIEW.PENDING : REVIEW.AUTO;
}

// 前の索引から、その種類の項目を引き継ぐ（期限の切れた MV は引き継がない。前の判断は外し、今日の判断のファイルで当て直す）
// 【v463 ytp11】MV の項目は、取得から27日未満のものだけ引き継ぐ（公開物の使い回しの期限。isYoutubeItemReusable）
function itemsOfKinds(previousFeed, kinds, now) {
  return (previousFeed?.items ?? [])
    .filter((item) => kinds.includes(item?.kind))
    .filter((item) => !item.expiresAt || Date.parse(item.expiresAt) > now.getTime())
    .filter((item) => item.kind !== "mv" || isYoutubeItemReusable(item, now))
    .map(({ decision, ...item }) => ({ ...item, review: baseReviewOf(item.kind), carriedOver: true }));
}

// ---------------- 【v463 ytp11】YouTube API のデータの期限（MV の項目） ----------------
// MV の項目（kind "mv"）は YouTube API の題・公開日を持つ。期限は「expiresAt」と「fetchedAt＋30日」の早いほう。
// どちらも読めない項目は、期限が分からないので「切れている」とみなす（出さない・使い回さない）
export function youtubeItemLimitTime(item) {
  const declared = Date.parse(item?.expiresAt ?? "");
  const fetched = Date.parse(item?.fetchedAt ?? "");
  const byFetched = Number.isFinite(fetched) ? fetched + YOUTUBE_DATA_MAX_AGE_DAYS * DAY_MS : NaN;
  const times = [declared, byFetched].filter(Number.isFinite);
  return times.length ? Math.min(...times) : null;
}

// アプリ・端末で出してよいか（30日の前）
export function isYoutubeItemShowable(item, now = new Date()) {
  const limit = youtubeItemLimitTime(item);
  return limit !== null && now.getTime() < limit;
}

// 公開物で使い回してよいか（取得から27日未満）。取得の日時が無い古い形は、期限から逆に数える
export function isYoutubeItemReusable(item, now = new Date()) {
  if (!isYoutubeItemShowable(item, now)) return false;
  const age = youtubeDataAgeDays(item?.fetchedAt, now);
  if (age !== null) return age < YOUTUBE_DATA_REUSE_DAYS;
  const limit = youtubeItemLimitTime(item);
  return limit - now.getTime() > (YOUTUBE_DATA_MAX_AGE_DAYS - YOUTUBE_DATA_REUSE_DAYS) * DAY_MS;
}

// 入力：
//   newsData / calendarData（保存の形のままでよい）/ youtubeData：毎日の取得のデータ（無い・壊れているなら null）
//   youtubeAction：YouTube の手順の判断（publish-fresh 等。無ければ取得日時から決める）
//   newsCandidates：最新情報の題から見つけた確認待ち（candidatesCore.buildReviewCandidates の candidates）
//   fixed：{ songs, liveEvents, mvLedger, memberActivities, upcomingRelease }（固定データ。読むだけ）
//   decisionsJson：data/review/decisions.json の中身／previousFeed：前に公開した索引
// 戻り値：{ data（data/auto-feed.json の中身）, report: { newItems, undecided, warnings, alerts, baseline } }
export function buildAutoFeed({ newsData = null, calendarData = null, youtubeData = null, youtubeAction = null, newsCandidates = [], newsKindLabels = {}, fixed = {}, decisionsJson = null, previousFeed = null, now = new Date() }) {
  const nowIso = now.toISOString();
  const today = japanDate(now);
  const warnings = [];
  const previousValid = previousFeed && validateAutoFeed(previousFeed, { now }).ok ? previousFeed : null;
  if (previousFeed && !previousValid) warnings.push("前に公開した索引の形が正しくない（引き継がない・新しい候補は件数だけ知らせる）");

  const newsValid = Boolean(newsData && validateOfficialNewsData(newsData, { now }).ok);
  const calendar = calendarData ? fromStoredCalendarData(calendarData) : null;
  const calendarValid = Boolean(calendar && validateCalendarData(calendar).ok);
  const youtubeValid = Boolean(youtubeData && validateYoutubePublishedData(youtubeData, { now }).ok);

  const parts = [];
  if (newsValid) parts.push(...buildReleaseItems({ newsData, songs: fixed.songs ?? [], today }), ...buildNewsItems({ newsCandidates, kindLabels: newsKindLabels }));
  else {
    warnings.push("最新情報（NEWS・DISCOGRAPHY）のデータが無い・正しくない：作品・曲・お知らせの項目は前の索引から引き継ぐ");
    parts.push(...itemsOfKinds(previousValid, ["release", "song", "news"], now));
  }
  if (calendarValid) parts.push(...buildLiveItems({ calendarData: calendar, liveEvents: fixed.liveEvents ?? [], today }));
  else {
    warnings.push("カレンダー（SCHEDULE）のデータが無い・正しくない：ライブの項目は前の索引から引き継ぐ");
    parts.push(...itemsOfKinds(previousValid, ["live"], now));
  }
  if (youtubeValid) parts.push(...buildMvItems({ youtubeData, songs: fixed.songs ?? [], mvLedger: fixed.mvLedger ?? [], now }));
  else {
    warnings.push("YouTube のデータが無い・正しくない：MV の項目は期限（30日）内のものだけ前の索引から引き継ぐ");
    parts.push(...itemsOfKinds(previousValid, ["mv"], now));
  }
  parts.push(
    ...buildFreshnessChecks({
      liveEvents: fixed.liveEvents ?? [],
      memberActivities: fixed.memberActivities ?? [],
      upcomingRelease: fixed.upcomingRelease ?? null,
      liveVideos: fixed.liveVideos ?? [],
      historyEvents: fixed.historyEvents ?? [],
      anniversaryEvents: fixed.anniversaryEvents ?? [],
      seichiAppearances: fixed.seichiAppearances ?? [],
      today,
    })
  );

  // 重なり（同じ印）は1件に。ありえない日付は入れない
  const byKey = new Map();
  for (const item of parts) {
    if (!isAutoFeedKey(item.key)) {
      warnings.push(`印の形が正しくない項目を外した（${String(item.key).slice(0, 40)}）`);
      continue;
    }
    const dates = [item.date, ...(item.dates ?? [])].filter((date) => date !== null && date !== undefined);
    if (dates.some((date) => !isSaneDate(date, today))) {
      warnings.push(`ありえない日付の項目を外した（${item.key}：${dates.join(",")}）`);
      continue;
    }
    if (!byKey.has(item.key)) byKey.set(item.key, item);
  }

  // 人の判断を当てる：却下は外す。図鑑に登録済み・却下はアプリの自動の欄に出さない（hiddenKeys）
  const { map: decisions, errors: decisionErrors } = readReviewDecisions(decisionsJson);
  decisionErrors.forEach((error) => warnings.push(`判断のファイル（${REVIEW_DECISIONS_PATH}）：${error}`));
  const rejectedKeys = [];
  const hiddenKeys = [];
  const items = [];
  for (const item of byKey.values()) {
    const decision = decisions.get(item.key);
    if (decision?.state === REVIEW.REJECTED) {
      rejectedKeys.push(item.key);
      hiddenKeys.push(item.key);
      continue;
    }
    if (decision?.state === REVIEW.REGISTERED) hiddenKeys.push(item.key);
    items.push(decision ? { ...item, review: decision.state, decision: { state: decision.state, decidedOn: decision.decidedOn } } : item);
  }
  // 判断だけあって今日の項目に無いもの（図鑑に入れたので自動の項目が消えた、など）も隠す一覧には入れておく
  for (const [key, decision] of decisions) if ((decision.state === REVIEW.REJECTED || decision.state === REVIEW.REGISTERED) && !hiddenKeys.includes(key)) hiddenKeys.push(key);

  // 台帳（印と日時だけ。題は入れない）：初めて見つけた日時を引き継ぐ。前の台帳が読めない日は「新しい」と言わない（Issue があふれないように）
  const previousLedger = new Map((previousValid?.ledger ?? []).map((entry) => [entry.key, entry]));
  const baseline = !previousValid;
  const newItems = [];
  items.forEach((item) => {
    const old = previousLedger.get(item.key);
    item.firstSeenAt = old?.firstSeenAt ?? nowIso;
    item.lastSeenAt = nowIso;
    if (!old && !baseline) newItems.push(item);
  });
  const keepFrom = now.getTime() - LEDGER_KEEP_DAYS * DAY_MS;
  const ledgerMap = new Map();
  for (const entry of previousLedger.values()) if (Date.parse(entry.lastSeenAt ?? "") >= keepFrom) ledgerMap.set(entry.key, { key: entry.key, firstSeenAt: entry.firstSeenAt, lastSeenAt: entry.lastSeenAt });
  items.forEach((item) => ledgerMap.set(item.key, { key: item.key, firstSeenAt: item.firstSeenAt, lastSeenAt: nowIso }));

  items.sort((a, b) => String(b.date ?? "").localeCompare(String(a.date ?? "")) || a.key.localeCompare(b.key));
  const sources = buildSourceStatus({ newsData, newsValid, calendarData: calendar, calendarValid, youtubeData, youtubeValid, youtubeAction, previousFeed: previousValid, now });
  const data = {
    schema: AUTO_FEED_SCHEMA,
    note: "＝LOVE ファンアプリの自動取得の索引（公式サイト・公式 YouTube から自動で見つけた、アプリの図鑑にまだ無いもの）。人が確かめた図鑑のデータではありません。",
    generatedAt: nowIso,
    generatedOn: today,
    sources,
    items,
    hiddenKeys: [...new Set(hiddenKeys)].sort(),
    rejectedKeys: rejectedKeys.sort(),
    ledger: [...ledgerMap.values()].sort((a, b) => a.key.localeCompare(b.key)),
  };
  // 人の確認が要るもの：判断の無い項目（保留・確認済み・登録済みは除く）
  const undecided = items.filter((item) => !item.decision);
  const alerts = sourceAlerts({ sources, previousFeed: previousValid, now });
  return { data, report: { newItems: newItems.filter((item) => !item.decision), undecided, warnings, alerts, baseline } };
}

// ---------------- 形の検査（アプリの表示の前・公開の前・前の索引の引き継ぎの前） ----------------
export function validateAutoFeed(data, { now = new Date() } = {}) {
  const errors = [];
  if (!data || typeof data !== "object" || Array.isArray(data)) return { ok: false, errors: ["データが JSON のオブジェクトではない"] };
  if (data.schema !== AUTO_FEED_SCHEMA) errors.push("schema が違う");
  const generated = Date.parse(data.generatedAt ?? "");
  if (!Number.isFinite(generated)) errors.push("generatedAt が無い");
  else if (generated > now.getTime() + DAY_MS) errors.push("generatedAt が未来");
  if (!Array.isArray(data.items)) return { ok: false, errors: [...errors, "items が配列ではない"] };
  const keys = new Set();
  data.items.forEach((item, index) => {
    const where = `items[${index}]`;
    if (!item || typeof item !== "object") return errors.push(`${where} がオブジェクトではない`);
    if (!isAutoFeedKey(item.key)) errors.push(`${where}.key`);
    if (keys.has(item.key)) errors.push(`${where}.key が重なる`);
    keys.add(item.key);
    if (!KIND_VALUES.has(item.kind)) errors.push(`${where}.kind`);
    if (typeof item.title !== "string" || !item.title || item.title.length > 300) errors.push(`${where}.title`);
    if (item.date !== null && item.date !== undefined && !isIsoDate(item.date)) errors.push(`${where}.date`);
    if (item.dates !== undefined && (!Array.isArray(item.dates) || !item.dates.every(isIsoDate))) errors.push(`${where}.dates`);
    if (!STATE_VALUES.has(item.state)) errors.push(`${where}.state`);
    if (!REVIEW_VALUES.has(item.review) || item.review === REVIEW.REJECTED) errors.push(`${where}.review`);
    if (!Array.isArray(item.memberIds) || !Array.isArray(item.songIds)) errors.push(`${where} のメンバー・曲が配列ではない`);
    if (item.source?.url !== null && item.source?.url !== undefined && !/^https:\/\//.test(String(item.source.url))) errors.push(`${where}.source.url`);
    if (!Array.isArray(item.links) || item.links.length > 3 || item.links.some((entry) => entry?.type !== "open" || !SCREENS.has(entry.screen))) errors.push(`${where}.links`);
    if ((item.kind === "song" || item.kind === "release") && item.playable === true) errors.push(`${where} 自動の曲・作品を遊べるようにしない`);
    if ("description" in item || "image" in item) errors.push(`${where} に本文・画像がある（持たない約束）`);
    // 【v438】確認待ちの状態（省略可）。却下は items に入れない
    if (item.queue !== undefined && !QUEUE_VALUES_IN_ITEMS.has(item.queue)) errors.push(`${where}.queue`);
  });
  if (data.ledger !== undefined && (!Array.isArray(data.ledger) || data.ledger.some((entry) => !isAutoFeedKey(entry?.key) || "title" in entry))) errors.push("ledger の形（印と日時だけ）");
  if (data.hiddenKeys !== undefined && (!Array.isArray(data.hiddenKeys) || !data.hiddenKeys.every(isAutoFeedKey))) errors.push("hiddenKeys の形");
  return { ok: errors.length === 0, errors: errors.slice(0, 20) };
}

// アプリが読むとき：形を確かめ、期限の切れた MV（YouTube の30日）を外し、今日の日付で状態を言い直す
export function interpretAutoFeed(data, { now = new Date() } = {}) {
  const check = validateAutoFeed(data, { now });
  if (!check.ok) return { ok: false, error: check.errors.slice(0, 3).join("／"), items: [], hiddenKeys: [], sources: null, generatedAt: null, ageDays: null, rejectedKeys: [], health: null, run: null, resolved: [] };
  const today = japanDate(now);
  const items = data.items
    .filter((item) => !item.expiresAt || Date.parse(item.expiresAt) > now.getTime())
    // 【v463 ytp11】MV の項目は、期限（expiresAt・fetchedAt＋30日）が読めないものも出さない（YouTube の30日）
    .filter((item) => item.kind !== "mv" || isYoutubeItemShowable(item, now))
    .map((item) => {
      if (item.kind === "release" || item.kind === "song") return { ...item, state: releaseState(item.date ?? null, today) };
      if (item.kind === "live" && item.state !== ITEM_STATE.CANCELLED && item.state !== ITEM_STATE.POSTPONED) return { ...item, state: liveStateOf({ notice: null, lastDate: item.endDate ?? item.date }, today) };
      return { ...item };
    });
  const generated = Date.parse(data.generatedAt);
  return {
    ok: true,
    error: null,
    items,
    hiddenKeys: Array.isArray(data.hiddenKeys) ? [...data.hiddenKeys] : [],
    sources: data.sources && typeof data.sources === "object" ? data.sources : null,
    generatedAt: data.generatedAt,
    ageDays: Math.max(0, Math.floor((now.getTime() - generated) / DAY_MS)),
    // 【v438】管理者向けの表示（自動更新の状況・確認待ちの一覧）に使うもの。v437 の索引には無い項目もある（無ければ空・null）
    rejectedKeys: Array.isArray(data.rejectedKeys) ? data.rejectedKeys.filter(isAutoFeedKey) : [],
    health: plainHealth(data.health),
    run: data.run && typeof data.run === "object" && !Array.isArray(data.run) ? { trigger: typeof data.run.trigger === "string" ? data.run.trigger.slice(0, 20) : null } : null,
    resolved: Array.isArray(data.resolved) ? data.resolved.filter((entry) => isAutoFeedKey(entry?.key)).slice(0, 200).map((entry) => ({ key: entry.key, how: String(entry.how ?? "").slice(0, 40), at: typeof entry.at === "string" ? entry.at : null })) : [],
  };
}

// 状況（毎日の手順が知らせたこと）。文字だけ・数を制限して受け取る
function plainHealth(health) {
  if (!health || typeof health !== "object" || Array.isArray(health)) return null;
  const alerts = Array.isArray(health.alerts) ? health.alerts.filter((alert) => typeof alert === "string").slice(0, 20).map((alert) => alert.slice(0, 300)) : [];
  return { ok: health.ok === true && alerts.length === 0, alerts };
}

// 状態の短い言葉（画面・質問AIの答えに使う）
export function stateLabelOf(item) {
  switch (item?.state) {
    case ITEM_STATE.UNANNOUNCED:
      return "詳細未発表";
    case ITEM_STATE.ANNOUNCED:
      return item.kind === "release" || item.kind === "song" ? "発売予定（公式で発表）" : "公式で発表";
    case ITEM_STATE.RELEASED:
      return "公式の発売日を過ぎた";
    case ITEM_STATE.UPCOMING:
      return "開催予定（公式で発表）";
    case ITEM_STATE.PAST_UNCONFIRMED:
      return "開催日を過ぎた（記録の確認待ち）";
    case ITEM_STATE.PUBLISHED:
      return "公開済み（撮影地は調査中）";
    case ITEM_STATE.CANCELLED:
      return "中止（公式の発表）";
    case ITEM_STATE.POSTPONED:
      return "延期（公式の発表）";
    case ITEM_STATE.NEEDS_UPDATE:
      return "図鑑の更新待ち";
    default:
      return "";
  }
}

// ---------------- 毎日の Issue（人の確認待ち） ----------------
const ISSUE_MAX_LINES = 30;

// Issue・実行の記録に書く題。MV は YouTube API のデータ（題）を30日を超えて残さないため、動画の ID だけにする
export function issueTitleOf(item) {
  if (item?.kind === "mv") return `公式 YouTube の動画 ${item.detail?.videoId ?? item.key.replace(/^mv:/, "")}（題は YouTube の決まりで書かない）`;
  return item?.title ?? "";
}

// 【v463 ytp11】Issue・実行の記録に書く日付。MV の日付は YouTube API の公開日（snippet.publishedAt）なので書かない
// （Issue は消えずに残る。v462 までは「（2026-09-01）」のように公開日が出ていた）
export function issueWhenOf(item) {
  if (item?.kind === "mv") return "公開日は書かない";
  return item?.dates?.length > 1 ? `${item.dates[0]}〜${item.dates[item.dates.length - 1]}` : item?.date ?? "日付なし";
}

function shortHash(text) {
  let hash = 0x811c9dc5;
  for (const char of String(text)) {
    hash ^= char.codePointAt(0);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

// ＝LOVE 最新情報の Issue に足す文：新しく見つけた確認待ち（同じものは次の日から並べない）。無ければ空文字
export function describeAutoFeedForIssue(report, { runUrl = "" } = {}) {
  const lines = [];
  const fresh = report?.newItems ?? [];
  if (fresh.length) {
    lines.push("", `## 確認待ち：新しく見つけたもの ${fresh.length}件`, "公式サイト・公式 YouTube から自動で見つけた、アプリの図鑑にまだ無いものです（図鑑には自動で入れていません）。");
    lines.push("判断したら `data/review/decisions.json` に【 】の中の印と state（registered＝図鑑に登録した／verified＝確かめた／on-hold＝保留／rejected＝誤検出）を書くと、アプリの自動の欄・この知らせに反映されます。", "");
    fresh.slice(0, ISSUE_MAX_LINES).forEach((item) => {
      const when = issueWhenOf(item); // 【v463 ytp11】MV は公開日を書かない
      lines.push(`- 【${item.key}】［${AUTO_FEED_KINDS[item.kind] ?? item.kind}・${stateLabelOf(item)}］${issueTitleOf(item)}（${when}）`);
      lines.push(`  すること：${item.todo}${item.source?.url ? `\n  出典：${item.source.url}` : ""}`);
    });
    if (fresh.length > ISSUE_MAX_LINES) lines.push(`- ほか ${fresh.length - ISSUE_MAX_LINES}件（data/auto-feed.json）`);
    const olderUndecided = (report?.undecided?.length ?? 0) - fresh.length;
    if (olderUndecided > 0) lines.push("", `前から判断待ちのもの：${olderUndecided}件（同じものは毎日は並べません。一覧は公開中の data/auto-feed.json と、実行の記録の Summary）`);
  } else if (report?.baseline && (report?.undecided?.length ?? 0) > 0) {
    lines.push("", `## 確認待ち：${report.undecided.length}件（前の記録が読めなかったので、今回は件数だけ）`, "一覧は公開中の data/auto-feed.json と、実行の記録の Summary にあります。");
  }
  if (!lines.length) return "";
  if (runUrl) lines.push("", `実行の記録：${runUrl}`);
  // 同じ中身の知らせを重ねないための印（ワークフローが、前の知らせと同じ印なら書かない）
  lines.push("", `<!-- auto-feed-key:${autoFeedNoticeKey(report)} -->`);
  return `\n${lines.join("\n")}\n`;
}

export function autoFeedNoticeKey(report) {
  const fresh = report?.newItems ?? [];
  return shortHash(fresh.length ? fresh.map((item) => item.key).sort().join("|") : `baseline:${report?.undecided?.length ?? 0}`);
}

// 「自動更新の状況」の Issue の本文（止まっている情報源・前の実行から日が空いた）。知らせることが無ければ空文字
export function describeStatusAlertsForIssue({ alerts = [], sources = null, runUrl = "" } = {}) {
  if (!alerts.length) return "";
  const lines = ["## ＝LOVE 自動更新の状況", "", "毎日の自動更新で、止まっている・遅れている情報源があります。アプリは最後に取れたデータを出し続けています（古いデータで上書きはしていません）。", ""];
  alerts.forEach((alert) => lines.push(`- ${alert}`));
  if (sources) {
    lines.push("", "| 情報源 | 今回 | 最後に取得できた日時 |", "|---|---|---|");
    Object.values(sources).forEach((source) => lines.push(`| ${source.label} | ${source.ok ? "取得できた" : `失敗（${source.consecutiveFailures}回続けて）`} | ${source.lastSuccessAt ?? "まだ無い"} |`));
  }
  lines.push("", "手で動かすとき：［Actions］→［Deploy to GitHub Pages］→［Run workflow］（dry_run を on にすると公開せずに確かめられます）。", "対処のしかた：scripts/news/README.md・scripts/calendar/README.md・scripts/youtube/SETUP.md の「困ったとき」。");
  if (runUrl) lines.push("", `実行の記録：${runUrl}`);
  // 数字（日数・回数）が変わっただけでは、同じ知らせとみなす
  lines.push("", `<!-- status-key:${shortHash(alerts.map((alert) => alert.replace(/\d+/g, "#")).sort().join("|"))} -->`);
  return lines.join("\n");
}

// 実行の記録の Summary（$GITHUB_STEP_SUMMARY）に書く一覧：判断待ちの全部（題・印・出典）と、情報源の状況
export function describeAutoFeedSummary({ data, report }) {
  const lines = ["## ＝LOVE 自動取得の索引", "", "| 情報源 | 状況 | 最後に取得できた日時 |", "|---|---|---|"];
  for (const source of Object.values(data?.sources ?? {})) lines.push(`| ${source.label} | ${source.ok ? "取得できた" : `失敗（${source.consecutiveFailures}回続けて）`} | ${source.lastSuccessAt ?? "まだ無い"} |`);
  // 【v463 queue11】件数は主要を先に（合計も今まで通り出す）。並びも主要 → その他 → グッズ
  lines.push("", `判断待ち ${report?.undecided?.length ?? 0}件（${describeCategoryCounts(report?.undecided ?? [])}。新しく見つけたもの ${report?.newItems?.length ?? 0}件）`, "");
  sortByReviewCategory(report?.undecided ?? []).slice(0, 100).forEach((item) => lines.push(`- 【${item.key}】［${AUTO_FEED_KINDS[item.kind] ?? item.kind}］${issueTitleOf(item)}${item.source?.url ? ` ${item.source.url}` : ""}`));
  if (report?.alerts?.length) lines.push("", "### 自動更新の状況", ...report.alerts.map((alert) => `- ${alert}`));
  if (report?.warnings?.length) lines.push("", "### 注意", ...report.warnings.slice(0, 20).map((warning) => `- ${warning}`));
  return `${lines.join("\n")}\n`;
}
