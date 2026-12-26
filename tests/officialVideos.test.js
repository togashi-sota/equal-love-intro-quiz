// 【v460 mv9】MV・公式動画図鑑のテスト（データの形・曲とのつながり・並び・再生回数の扱い・自動の取得の決まり・入口・画面）。
// 再生回数は、テストのために作った数字だけを使う（本物の数字は git・テストに入れない：YouTube API の30日の決まり）。
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { SEICHI_MV_LEDGER } from "../js/data/seichiMvLedger.js";
import { OFFICIAL_VIDEOS, OFFICIAL_VIDEO_CHANNELS, OFFICIAL_VIDEO_SHOWS } from "../js/data/officialVideos.js";
import { MV_MILESTONES, MV_MILESTONE_STEPS } from "../js/data/mvMilestones.js";
import {
  OFFICIAL_VIDEO_KINDS,
  OFFICIAL_VIDEO_SCOPES,
  listAllOfficialVideos,
  officialVideosForSong,
  officialVideosForLive,
  officialVideosForMember,
  listSongsWithOfficialVideos,
  listShowsWithOfficialVideos,
  listMilestoneSongs,
  mainMvVideoId,
  mvViewCount,
  videoViewCount,
  videoPublishedOn,
  setOfficialVideoStats,
  resetOfficialVideoStats,
  loadOfficialVideoStats,
  getOfficialVideoStatsState,
  isVideoReportedUnavailable,
  describeStatsState,
  formatMilestoneViews,
  youtubeVideoIdFromUrl,
  youtubeEmbedUrl,
  describeOfficialVideo,
} from "../js/officialVideos.js";
import { buildVideoStats, checkVideoStatsOutput, usablePreviousEntries, isRecentEnough, isAllowedVideoStatsOutput, estimateUnits } from "../scripts/youtube/videoStatsCore.mjs";
import { initOfficialVideosEntry, openOfficialVideos } from "../js/officialVideosEntry.js";
import { assertEqual } from "./test-utils.js";

const SONG_IDS = new Set(SONGS.map((song) => song.id));
const MEMBER_IDS = new Set(MEMBERS.map((member) => member.id));
const LIVE_IDS = new Set(LIVE_EVENTS.map((live) => live.id));
const NOW = new Date("2026-12-23T03:00:00Z");
const DAY = 24 * 60 * 60 * 1000;

function testData() {
  const ids = OFFICIAL_VIDEOS.map((video) => video.id);
  assertEqual(ids.every((id) => /^[A-Za-z0-9_-]{11}$/.test(id)), true, "図鑑：動画 ID の形（11文字）");
  assertEqual(new Set(ids).size, ids.length, "図鑑：同じ動画を2回書かない");
  const songsMvIds = new Set(SONGS.filter((song) => !song.youtubeKind).map((song) => youtubeVideoIdFromUrl(song.youtubeUrl)).filter(Boolean));
  assertEqual(ids.filter((id) => songsMvIds.has(id)), [], "図鑑：公式 MV（本編）は図鑑のデータに書かない（持ち主は songs.js）");
  assertEqual(OFFICIAL_VIDEOS.every((video) => Object.hasOwn(OFFICIAL_VIDEO_CHANNELS, video.channel)), true, "図鑑：チャンネルは決めた公式のものだけ");
  assertEqual(OFFICIAL_VIDEOS.every((video) => Object.hasOwn(OFFICIAL_VIDEO_KINDS, video.kind)), true, "図鑑：種類は決めたものだけ");
  assertEqual(OFFICIAL_VIDEOS.every((video) => OFFICIAL_VIDEO_SCOPES.includes(video.scope)), true, "図鑑：範囲は決めたものだけ");
  assertEqual(OFFICIAL_VIDEOS.every((video) => video.songIds.every((id) => SONG_IDS.has(id))), true, "図鑑：曲 ID は songs.js にあるものだけ");
  assertEqual(OFFICIAL_VIDEOS.every((video) => (video.memberIds ?? []).every((id) => MEMBER_IDS.has(id))), true, "図鑑：メンバー ID は members.js にあるものだけ");
  assertEqual(OFFICIAL_VIDEOS.every((video) => !video.show || Object.hasOwn(OFFICIAL_VIDEO_SHOWS, video.show)), true, "図鑑：公演は決めたものだけ");
  assertEqual(Object.values(OFFICIAL_VIDEO_SHOWS).every((show) => !show.liveId || LIVE_IDS.has(show.liveId)), true, "図鑑：公演の liveId はライブ履歴にあるものだけ");
  assertEqual(OFFICIAL_VIDEOS.filter((video) => video.scope === "digest").every((video) => video.songIds.length === 0), true, "図鑑：公演のダイジェストは、どの曲にもつながない");
  assertEqual(OFFICIAL_VIDEOS.filter((video) => video.scope === "song").every((video) => video.songIds.length === 1), true, "図鑑：1曲の映像は曲が1つ");
  assertEqual(OFFICIAL_VIDEOS.filter((video) => ["multi", "medley"].includes(video.scope)).every((video) => video.songIds.length >= 2), true, "図鑑：数曲の映像は曲が2つ以上");
  assertEqual(OFFICIAL_VIDEOS.filter((video) => video.kind === "live").every((video) => Boolean(video.show)), true, "図鑑：ライブ映像には公演名がある");
  assertEqual(OFFICIAL_VIDEOS.every((video) => typeof video.label === "string" && video.label.length > 0 && video.label.length <= 40), true, "図鑑：短い名前がある");
  // API から取った題名・公開日・再生回数を git のデータに入れない
  const text = JSON.stringify(OFFICIAL_VIDEOS);
  assertEqual(/viewCount|publishedAt|"title"|description/.test(text), false, "図鑑：API のデータ（題名・公開日・再生回数）はデータに写さない");
}

function testSongLinks() {
  const all = listAllOfficialVideos();
  assertEqual(all.filter((video) => video.isMainMv).length, SONGS.filter((song) => song.youtubeUrl && !song.youtubeKind).length, "曲：公式 MV（本編）は songs.js の MV の数と同じ");
  assertEqual(SONGS.every((song) => officialVideosForSong(song.id).length > 0), true, "曲：どの曲にも1本以上（songs.js の動画）");
  const mvLedgerOfficial = new Set(SEICHI_MV_LEDGER.filter((entry) => entry.mv === "official").map((entry) => entry.songId));
  assertEqual(SONGS.filter((song) => mainMvVideoId(song.id)).every((song) => mvLedgerOfficial.has(song.id)), true, "曲：公式 MV のある曲は、聖地の MV の台帳でも official");
  const toku = officialVideosForSong("tokubechu-shite");
  assertEqual(toku[0].isMainMv, true, "曲：最初は公式 MV（本編）");
  assertEqual(toku[0].id, "F3P8vcZkIh4", "曲：とくべチュ、して の MV");
  const kinds = toku.map((video) => OFFICIAL_VIDEO_KINDS[video.kind].order);
  assertEqual(kinds.every((order, index) => index === 0 || order >= kinds[index - 1]), true, "曲：種類の順（MV → Dance Practice → ダンス → ライブ → 歌唱 → メイキング）");
  assertEqual(toku.some((video) => video.kind === "dance-practice"), true, "曲：とくべチュ、して の Dance Practice");
  assertEqual(toku.filter((video) => video.kind === "live").length >= 2, true, "曲：とくべチュ、して のライブ映像（代々木・さいたま）");
  const dance = toku.filter((video) => video.kind === "dance");
  const firstFocus = dance.findIndex((video) => video.memberIds?.length === 1);
  assertEqual(dance.slice(firstFocus).every((video) => video.memberIds?.length === 1), true, "曲：全員の映像を先に、1人に寄った映像は後に");
  // 866 の songs.js の動画（ライブ映像）は図鑑のデータと同じ。1本だけ
  assertEqual(officialVideosForSong("866").map((video) => video.id), ["8hsjYIlJbQE"], "曲：同じ動画は1本にまとめる（866）");
  assertEqual(officialVideosForSong("866")[0].kind, "live", "曲：866 はライブ映像");
  assertEqual(mainMvVideoId("866"), null, "曲：866 には公式 MV が無い");
  assertEqual(officialVideosForSong("no-such-song"), [], "曲：無い曲は空");
  // ダイジェストは曲の一覧に出ない
  const digestIds = new Set(OFFICIAL_VIDEOS.filter((video) => video.scope === "digest").map((video) => video.id));
  assertEqual(SONGS.some((song) => officialVideosForSong(song.id).some((video) => digestIds.has(video.id))), false, "曲：公演のダイジェストは「この曲の動画」に出さない");
  // 数曲の映像は、ほかの曲の名前を添える
  const making = officialVideosForSong("cinema").find((video) => video.scope === "multi");
  assertEqual(describeOfficialVideo(making, { forSongId: "cinema" }).includes("祝祭") && describeOfficialVideo(making, { forSongId: "cinema" }).includes("BPM170の君へ"), true, "曲：数曲の映像は、ほかの曲を添える");
  assertEqual(describeOfficialVideo(making, { forSongId: "cinema" }).includes("cinema"), false, "曲：自分の曲の名前は繰り返さない");
}

function testLists() {
  const rows = listSongsWithOfficialVideos();
  const order = rows.map((row) => row.song.releaseDate);
  assertEqual(order.every((date, index) => index === 0 || date >= order[index - 1]), true, "一覧：曲は発売の順（再生回数の順にしない）");
  assertEqual(rows.length, SONGS.length, "一覧：全曲");
  const liveOnly = listSongsWithOfficialVideos({ kind: "live" });
  assertEqual(liveOnly.length > 30 && liveOnly.every((row) => row.videos.every((video) => video.kind === "live")), true, "一覧：ライブ映像で絞り込める");
  const shows = listShowsWithOfficialVideos();
  const years = shows.map((entry) => entry.show.year);
  assertEqual(years.every((year, index) => index === 0 || year >= years[index - 1]), true, "公演：年の順");
  assertEqual(officialVideosForLive("live-6th-anniversary").length >= 8, true, "公演：6th ANNIVERSARY のライブ映像（ライブ履歴の公演から）");
  assertEqual(officialVideosForLive("live-tif2017-first-stage"), [], "公演：映像の無い公演は空");
  assertEqual(officialVideosForMember("yamamoto-anna").some((video) => video.label.includes("山本杏奈")), true, "メンバー：1人に寄った映像");
}

function testMilestones() {
  // 【v461 mvdata10】本人の依頼で、公式が実際に発表した 1,500万・4,500万・5,000万回を足した（v460 は5つ）
  assertEqual(MV_MILESTONE_STEPS, [1_000_000, 5_000_000, 10_000_000, 15_000_000, 20_000_000, 30_000_000, 45_000_000, 50_000_000], "メモリアル：節目は公式が発表した8つ");
  assertEqual(MV_MILESTONES.every((entry) => MV_MILESTONE_STEPS.includes(entry.views)), true, "メモリアル：決めた節目だけ");
  assertEqual(MV_MILESTONES.every((entry) => SONG_IDS.has(entry.songId)), true, "メモリアル：曲 ID");
  assertEqual(MV_MILESTONES.every((entry) => /^\d{4}-\d{2}-\d{2}$/.test(entry.announcedOn) && entry.announcedOn <= "2026-12-23"), true, "メモリアル：発表の日（未来の日は無い）");
  assertEqual(MV_MILESTONES.every((entry) => /^https:\/\/(x\.com\/Equal_LOVE_12\/status\/\d+|prtimes\.jp\/main\/html\/rd\/p\/[\d.]+\.html)$/.test(entry.source.url)), true, "メモリアル：出典は公式 X かレーベルのお知らせ");
  assertEqual(MV_MILESTONES.filter((entry) => entry.kind === "mv").every((entry) => entry.videoId === mainMvVideoId(entry.songId)), true, "メモリアル：MV の節目は、その曲の公式 MV");
  const keys = MV_MILESTONES.map((entry) => `${entry.videoId}:${entry.views}`);
  assertEqual(new Set(keys).size, keys.length, "メモリアル：同じ節目を2回書かない");
  const songs = listMilestoneSongs();
  const dates = songs.map((entry) => entry.song.releaseDate);
  assertEqual(dates.every((date, index) => index === 0 || date >= dates[index - 1]), true, "メモリアル：曲の発売の順（節目の大きさ・数の順にしない）");
  assertEqual(formatMilestoneViews(10_000_000), "1,000万回", "メモリアル：数の書き方");
  assertEqual(formatMilestoneViews(1_000_000), "100万回", "メモリアル：100万回");
}

function testStats() {
  resetOfficialVideoStats();
  assertEqual(mvViewCount("tokubechu-shite"), null, "再生回数：読む前は null（0 にしない）");
  assertEqual(describeStatsState().includes("準備中"), true, "再生回数：読む前は「準備中」");
  const fetchedAt = new Date(NOW.getTime() - 2 * DAY).toISOString();
  const data = { schema: 1, source: "youtube-data-api-v3", fetchedAt, expiresAt: new Date(Date.parse(fetchedAt) + 30 * DAY).toISOString(), videos: { F3P8vcZkIh4: { viewCount: "1234", fetchedAt, publishedOn: "2025-02-02" } }, unavailable: [{ id: "ZGVXDsrSMRs", since: fetchedAt }] };
  assertEqual(setOfficialVideoStats(data, { now: NOW }).state, "ready", "再生回数：形が正しく期限内なら使う");
  assertEqual(mvViewCount("tokubechu-shite", { now: NOW }), { count: 1234, fetchedAt }, "再生回数：MV の数字と取得の日時");
  assertEqual(videoPublishedOn("F3P8vcZkIh4", { now: NOW }), "2025-02-02", "再生回数：公開日（自動の取得の分）");
  assertEqual(mvViewCount("shukipi", { now: NOW }), null, "再生回数：数字の無い曲は null");
  assertEqual(mvViewCount("866", { now: NOW }), null, "再生回数：MV の無い曲は null");
  assertEqual(isVideoReportedUnavailable("ZGVXDsrSMRs"), true, "再生回数：返ってこなかった動画が分かる");
  assertEqual(describeStatsState().includes("最後の取得"), true, "再生回数：最後の取得の日時を出す");
  assertEqual(videoViewCount("F3P8vcZkIh4", { now: new Date(Date.parse(fetchedAt) + 30 * DAY) }), null, "再生回数：動画ごとに30日を過ぎたら出さない");
  assertEqual(setOfficialVideoStats(data, { now: new Date(Date.parse(fetchedAt) + 31 * DAY) }).state, "expired", "再生回数：ファイルが期限切れなら中身を出さない");
  assertEqual(mvViewCount("tokubechu-shite"), null, "再生回数：期限切れは null");
  assertEqual(setOfficialVideoStats({ ...data, videos: { F3P8vcZkIh4: { viewCount: "x", fetchedAt } } }, { now: NOW }).state, "invalid", "再生回数：数字でないものは使わない");
  assertEqual(setOfficialVideoStats({ ...data, videos: { F3P8vcZkIh4: { viewCount: "1", fetchedAt, apiKey: "a" } } }, { now: NOW }).state, "invalid", "再生回数：鍵のような項目があれば使わない");
  assertEqual(setOfficialVideoStats({ ...data, fetchedAt: new Date(NOW.getTime() + 3 * DAY).toISOString() }, { now: NOW }).state, "invalid", "再生回数：未来の取得は使わない");
  assertEqual(setOfficialVideoStats(null).state, "missing", "再生回数：無いときは missing");
  resetOfficialVideoStats();
}

async function testStatsLoading() {
  resetOfficialVideoStats();
  const calls = [];
  const fakeFetch = async (url, init) => {
    calls.push([url, init?.cache]);
    return { ok: false, status: 404, json: async () => ({}) };
  };
  const state = await loadOfficialVideoStats({ fetchImpl: fakeFetch });
  assertEqual(state.state, "missing", "読み込み：ファイルが無い（404）は missing（「準備中」）");
  // 【v461 wf10】no-cache → no-store（HTTP キャッシュにも統計の写しを残さない。YouTube API の30日の決まりを端末でも守る）
  assertEqual(calls, [["data/official-video-stats.json", "no-store"]], "読み込み：自分のサイトの JSON だけを読む（YouTube へは行かない）・HTTP キャッシュに残さない");
  await loadOfficialVideoStats({ fetchImpl: fakeFetch });
  assertEqual(calls.length, 2, "読み込み：まだ無い（missing）ときは、次に開いたときに読み直す（レビュー #6）");
  resetOfficialVideoStats();
  const failed = await loadOfficialVideoStats({ fetchImpl: async () => { throw new TypeError("offline"); } });
  assertEqual(failed.state, "error", "読み込み：通信できないときは error（数字は出さない）");
  assertEqual(mvViewCount("tokubechu-shite"), null, "読み込み：失敗しても 0 にしない");
  // 【レビュー #6】初めて開いたときに電波が無くても、次に開いたときに読み直して数字が出る
  const fetchedAt = new Date(Date.now() - 3600e3).toISOString();
  const good = { schema: 1, source: "youtube-data-api-v3", fetchedAt, expiresAt: new Date(Date.parse(fetchedAt) + 30 * DAY).toISOString(), videos: { F3P8vcZkIh4: { viewCount: "42", fetchedAt } }, unavailable: [] };
  let goodCalls = 0;
  const goodFetch = async () => { goodCalls += 1; return { ok: true, status: 200, json: async () => good }; };
  const retried = await loadOfficialVideoStats({ fetchImpl: goodFetch });
  assertEqual([retried.state, mvViewCount("tokubechu-shite")?.count], ["ready", 42], "読み込み：error の後に開き直すと読み直す（レビュー #6）");
  await loadOfficialVideoStats({ fetchImpl: goodFetch });
  assertEqual(goodCalls, 1, "読み込み：読めた後は、同じ画面の中で読み直さない");
  // 読んでいる途中に2回目が来ても、通信は1回
  resetOfficialVideoStats();
  let slowCalls = 0;
  const slowFetch = async () => { slowCalls += 1; await new Promise((resolve) => setTimeout(resolve, 5)); return { ok: true, status: 200, json: async () => good }; };
  await Promise.all([loadOfficialVideoStats({ fetchImpl: slowFetch }), loadOfficialVideoStats({ fetchImpl: slowFetch })]);
  assertEqual(slowCalls, 1, "読み込み：読んでいる途中の2回目は、同じ読み込みを待つ");
  resetOfficialVideoStats();
}

function testStatsCore() {
  const wanted = ["F3P8vcZkIh4", "17NBPoc78oM", "hTu7a1kRXYQ"];
  const t0 = new Date("2026-12-20T00:00:00Z");
  const first = buildVideoStats({
    wantedIds: wanted,
    items: [
      { id: "F3P8vcZkIh4", status: { privacyStatus: "public" }, snippet: { publishedAt: "2025-02-02T12:00:00Z" }, statistics: { viewCount: "500" } },
      { id: "17NBPoc78oM", status: { privacyStatus: "public" }, snippet: {}, statistics: { viewCount: "0" } },
    ],
    previous: null,
    now: t0,
  });
  assertEqual(Object.keys(first.data.videos), ["F3P8vcZkIh4"], "取得：0 の数字は書かない");
  assertEqual(first.data.videos.F3P8vcZkIh4, { viewCount: "500", fetchedAt: t0.toISOString(), publishedOn: "2025-02-02" }, "取得：数字・日時・公開日（日本時間）");
  assertEqual(first.data.unavailable.map((entry) => entry.id), ["hTu7a1kRXYQ"], "取得：返ってこない動画は数字を持たず unavailable に");
  assertEqual(checkVideoStatsOutput(first.data, { now: t0 }).ok, true, "取得：書き出す前の検査に通る");
  // 失敗したとき：前の数字を前の日時のまま残す
  const t1 = new Date("2026-12-21T00:00:00Z");
  const failed = buildVideoStats({ wantedIds: wanted, items: null, previous: first.data, now: t1, fetchError: "403" });
  assertEqual(failed.data.videos.F3P8vcZkIh4.fetchedAt, t0.toISOString(), "取得の失敗：前の数字を前の日時のまま残す（新しく見せない）");
  assertEqual(failed.data.fetchedAt, t0.toISOString(), "取得の失敗：ファイルの「最後の取得」も前のまま");
  assertEqual(failed.data.unavailable.map((entry) => entry.id), ["hTu7a1kRXYQ"], "取得の失敗：前の unavailable を残す");
  // 30日を過ぎた前の数字は捨てる
  const late = new Date(t0.getTime() + 30 * DAY);
  const expired = buildVideoStats({ wantedIds: wanted, items: null, previous: first.data, now: late, fetchError: "403" });
  assertEqual(expired.data, null, "取得の失敗が30日続いたら、数字は書かない（アプリは「準備中」）");
  // 大きく減った数字は使わない
  const t2 = new Date("2026-12-22T00:00:00Z");
  const drop = buildVideoStats({ wantedIds: ["F3P8vcZkIh4"], items: [{ id: "F3P8vcZkIh4", status: { privacyStatus: "public" }, statistics: { viewCount: "10" } }], previous: first.data, now: t2 });
  assertEqual([drop.data.videos.F3P8vcZkIh4.viewCount, drop.report.suspicious.length], ["500", 1], "取得：前より大きく減った数字は使わず、前のものを残して知らせる");
  // 非公開になった
  const priv = buildVideoStats({ wantedIds: ["F3P8vcZkIh4"], items: [{ id: "F3P8vcZkIh4", status: { privacyStatus: "private" }, statistics: { viewCount: "600" } }], previous: first.data, now: t2 });
  assertEqual([priv.data, priv.report.unavailable], [null, 1], "取得：非公開になった動画は数字を捨てる");
  // 【レビュー S1】限定公開の公式動画：数字は持たず、「非公開・削除の可能性」（unavailable）にも入れない
  const unlisted = buildVideoStats({ wantedIds: ["F3P8vcZkIh4", "17NBPoc78oM"], items: [
    { id: "F3P8vcZkIh4", status: { privacyStatus: "unlisted" }, statistics: { viewCount: "600" } },
    { id: "17NBPoc78oM", status: { privacyStatus: "public" }, statistics: { viewCount: "900" } },
  ], previous: first.data, now: t2 });
  assertEqual([Object.keys(unlisted.data.videos), unlisted.data.unavailable, unlisted.report.unlisted, unlisted.report.unavailable], [["17NBPoc78oM"], [], 1, 0], "取得：限定公開は数えず、見られない動画の印も付けない");
  // 毎日の履歴を持たない：1本に1つの数字だけ
  const next = buildVideoStats({ wantedIds: ["F3P8vcZkIh4"], items: [{ id: "F3P8vcZkIh4", status: { privacyStatus: "public" }, statistics: { viewCount: "700" } }], previous: first.data, now: t2 });
  assertEqual(next.data.videos.F3P8vcZkIh4, { viewCount: "700", fetchedAt: t2.toISOString() }, "取得：持つのは最後の1つの数字だけ（履歴を残さない）");
  assertEqual(Date.parse(next.data.expiresAt) - Date.parse(next.data.fetchedAt) <= 30 * DAY, true, "取得：期限は30日以内");
  assertEqual(checkVideoStatsOutput({ ...next.data, note: "AIzaSyDUMMYDUMMYDUMMYDUMMYDUMMY12" }, { now: t2 }).ok, false, "取得：鍵のような文字列があれば書き出さない");
  assertEqual(usablePreviousEntries({ schema: 1, videos: { F3P8vcZkIh4: { viewCount: "0", fetchedAt: t0.toISOString() } } }, t1), {}, "取得：前のデータの 0 も使わない");
  // 【v461 wf10】6時間 → 12時間（「1日2回まで」をコードで守る。6時間だと push の多い日は1日4回まで取りえた）
  assertEqual(isRecentEnough(next.data, new Date(t2.getTime() + 7 * 3600e3)), true, "取得：12時間以内なら API を呼ばない（v461：6時間から変更）");
  assertEqual(isRecentEnough(next.data, new Date(t2.getTime() + 13 * 3600e3)), false, "取得：12時間を過ぎたら取り直す");
  assertEqual(isAllowedVideoStatsOutput("data/official-video-stats.json") && !isAllowedVideoStatsOutput("js/data/officialVideos.js"), true, "取得：書き出してよいのは data/official-video-stats.json だけ");
  assertEqual(estimateUnits(listAllOfficialVideos().length) <= 10, true, "取得：1回の更新で使うユニットは10以下");
}

function testEmbedUrl() {
  assertEqual(youtubeEmbedUrl("F3P8vcZkIh4").startsWith("https://www.youtube-nocookie.com/embed/F3P8vcZkIh4?"), true, "埋め込み：Cookie を使わない youtube-nocookie.com");
  assertEqual(youtubeVideoIdFromUrl("https://youtu.be/F3P8vcZkIh4"), "F3P8vcZkIh4", "動画 ID：youtu.be の形も読む");
}

async function testEntry() {
  const log = [];
  const target = new EventTarget();
  // 【v465 pp12】入口は開く前に YouTube の機能の同意を確かめる。ここでは「同意済み」に差し替える（同意の画面の確かめは tests/privacyPolicyV465.test.js）
  initOfficialVideosEntry({
    target,
    playClickSound: () => log.push("click"),
    ensureConsent: async () => true,
    loadModule: async () => ({ openOfficialVideosPanel: (options) => log.push(["open", options.songId ?? null, typeof options.playBackSound]) }),
  });
  const event = new Event("app-navigate");
  event.detail = { screen: "officialVideos", songId: "shukipi" };
  target.dispatchEvent(event);
  await new Promise((resolve) => setTimeout(resolve, 0));
  assertEqual(log, [["open", "shukipi", "undefined"]], "入口：楽曲一覧から曲のページを開く（データは開いたときに読む）");
  const other = new Event("app-navigate");
  other.detail = { screen: "songlist" };
  target.dispatchEvent(other);
  await new Promise((resolve) => setTimeout(resolve, 0));
  assertEqual(log.length, 1, "入口：ほかの画面への移動では開かない");
  const messages = [];
  initOfficialVideosEntry({ target: new EventTarget(), alert: (text) => messages.push(text), ensureConsent: async () => true, loadModule: async () => { throw new Error("offline"); } });
  assertEqual(await openOfficialVideos(), null, "入口：読み込めないときは null");
  assertEqual(messages.length === 1 && messages[0].includes("読み込めませんでした"), true, "入口：読み込めないときは案内を出す");
}

// 画面（ブラウザのときだけ）：開く・曲のページ・閉じる・背景の固定・［×］が見える
async function testScreen() {
  if (typeof document === "undefined") return;
  const screen = await import("../js/officialVideosScreen.js");
  const { hasVisibleOverlay } = await import("../js/scrollLock.js");
  resetOfficialVideoStats();
  // 【レビュー S4】CSS が届くまで待つ：時間切れでも開く（届かない CSS の偽物の document で確かめる）
  const fakeLink = { addEventListener() {} };
  const fakeDoc = { getElementById: () => null, createElement: () => fakeLink, head: { append() {} } };
  assertEqual(await screen.ensureOfficialVideosStyles(fakeDoc, { timeoutMs: 10 }), "timeout", "画面：CSS が届かなくても、時間切れで開く");
  let loadHandler = null;
  const fakeDoc2 = { getElementById: () => null, createElement: () => ({ addEventListener: (type, fn) => { if (type === "load") loadHandler = fn; } }), head: { append() {} } };
  const waiting = screen.ensureOfficialVideosStyles(fakeDoc2, { timeoutMs: 5000 });
  loadHandler();
  assertEqual(await waiting, "loaded", "画面：CSS の load を待つ");
  const overlay = screen.openOfficialVideosPanel({ baseUrl: "./__no_such_dir__/" });
  const firstOpen = !document.getElementById("official-videos-style")?.sheet;
  if (firstOpen) assertEqual(overlay.hidden, true, "画面：CSS が届くまでは見せない（見た目の無い画面を一瞬出さない）");
  await screen.waitOfficialVideosPanelShown();
  assertEqual(overlay.classList.contains("modal-overlay") && !overlay.hidden, true, "画面：.modal-overlay として開く（背景の固定の対象）");
  assertEqual(getComputedStyle(overlay).zIndex, "60", "画面：見せたときには css/officialVideos.css が当たっている");
  assertEqual(overlay.querySelectorAll(".ovd-song-button").length, SONGS.length, "画面：曲から探す＝全曲");
  assertEqual(overlay.querySelector(".ovd-back").hidden, true, "画面：一覧では［‹ 一覧へ］を出さない");
  overlay.querySelector('.ovd-song-button[data-song-id="tokubechu-shite"]').click();
  assertEqual(overlay.querySelector(".ovd-title").textContent, "とくべチュ、して", "画面：曲のページの題名");
  assertEqual(overlay.querySelector(".ovd-back").hidden, false, "画面：曲のページでは［‹ 一覧へ］");
  assertEqual(overlay.querySelectorAll(".ovd-video").length, officialVideosForSong("tokubechu-shite").length, "画面：曲の動画の数");
  assertEqual(overlay.querySelector(".ovd-views")?.textContent.includes("準備中") || overlay.querySelector(".ovd-views")?.textContent.includes("読み込み中"), true, "画面：数字が無いときは「再生回数は準備中」");
  assertEqual(overlay.querySelector(".ovd-kind--memorial") !== null, true, "画面：節目のある曲はメモリアルの欄");
  assertEqual(overlay.querySelector("iframe"), null, "画面：埋め込みは押すまで読まない");
  overlay.querySelector(".ovd-back").click();
  assertEqual(overlay.querySelector(".ovd-back").hidden, true, "画面：［‹ 一覧へ］で一覧に戻る");
  // 【v463 mvg11】3つ目のタブ「MVメモリアル」は「MVギャラリー」になった（本人の依頼）。前は節目のある曲の数（.ovd-memorial-song）を見ていた。
  //   今は、ギャラリーの再生記念に節目の記録が全部（曲の数ではなく記念の数）出ることを確かめる（確認を弱めない）
  overlay.querySelector('.ovd-tab[data-tab="gallery"]').click();
  await screen.waitOfficialVideosGallery();
  overlay.querySelector(".mvg-cele-row").click();
  assertEqual(overlay.querySelectorAll(".mvg-page--cele .mvg-cele").length, MV_MILESTONES.length, "画面：MVギャラリーのタブ（前の MV メモリアル）の再生記念に、記録が全部");
  assertEqual(new Set([...overlay.querySelectorAll(".mvg-page--cele .mvg-cele-main")].map((node) => node.dataset.songId)).size, listMilestoneSongs().length, "画面：再生記念の曲の数は、前の MV メモリアルの曲の数と同じ");
  overlay.querySelector(".ovd-back").click();
  overlay.querySelector('.ovd-tab[data-tab="shows"]').click();
  assertEqual(overlay.querySelectorAll(".ovd-show").length, listShowsWithOfficialVideos().length, "画面：公演から探すのタブ");
  assertEqual(overlay.textContent.includes("曲ごとの映像ではありません"), true, "画面：ダイジェストは1曲の映像ではないと書く");
  // 【v468 g15】図鑑の下の「再生回数の順位や人気の比べはしていません。」は、MV再生回数 TOP30 と食い違うので消した（例外の一文が無くなったので、全文で確かめる）
  assertEqual(/ランキング|人気|\d+位/.test(overlay.textContent), false, "画面：順位・人気の言葉を出さない（公演から探すのタブ）");
  assertEqual(hasVisibleOverlay(document), true, "画面：開いている間は、背景を止める対象（js/scrollLock.js の .modal-overlay）");
  assertEqual(overlay.querySelector("#ovd-close-button") !== null && overlay.querySelector("[id$='-close']") !== null, true, "画面：戻る操作で押される［×］の id（js/appHistory.js）");
  assertEqual(screen.closeOfficialVideosPanel(), true, "画面：［×］で閉じる");
  assertEqual(hasVisibleOverlay(document), false, "画面：閉じたら背景を止める対象から外れる");
  overlay.remove();
  resetOfficialVideoStats();
}

export async function runOfficialVideosTests() {
  console.log("--- MV・公式動画図鑑（v460 mv9） ---");
  testData();
  testSongLinks();
  testLists();
  testMilestones();
  testStats();
  await testStatsLoading();
  testStatsCore();
  testEmbedUrl();
  await testEntry();
  await testScreen();
}
