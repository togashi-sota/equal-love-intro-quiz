// 【v461 mvdata10】公式動画のデータの数え方・項目（variant・公演の日・投稿元）・v461 の直し・MV メモリアルの項目・確認候補の判定のテスト。
// 本物の YouTube の題・数字は使わない（候補の判定は、公式の題の付け方をまねて作った題で確かめる）。
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { SEICHI_MV_LEDGER } from "../js/data/seichiMvLedger.js";
import { OFFICIAL_VIDEOS, OFFICIAL_VIDEO_SHOWS, OFFICIAL_VIDEO_VARIANTS, OFFICIAL_VIDEO_CHANNELS } from "../js/data/officialVideos.js";
import { MV_MILESTONES } from "../js/data/mvMilestones.js";
import { listAllOfficialVideos, officialVideosForSong, officialVideoChannel, youtubeVideoIdFromUrl, OFFICIAL_VIDEO_KINDS } from "../js/officialVideos.js";
import { countOfficialVideoCatalog, officialVideoShowDates, formatShowDates, officialVideoVariantDataLabel, isMemberCenteredVideo } from "../js/officialVideoCounts.js";
import {
  classifyOfficialVideoTitle,
  findOfficialVideoCandidates,
  findMilestoneAnnouncementCandidates,
  readAnnouncedViews,
  isMvViewAnnouncement,
  describeOfficialVideoCandidates,
} from "../scripts/candidates/officialVideoCandidates.mjs";
import { assertEqual } from "./test-utils.js";

const LIVE_BY_ID = new Map(LIVE_EVENTS.map((live) => [live.id, live]));
const YMD = /^\d{4}-\d{2}-\d{2}$/;

function testCounting() {
  const count = countOfficialVideoCatalog();
  // 異なる動画の本数 ＝ 図鑑の登録（重なり無し）＋ songs.js の動画 − 両方にある動画。MV 台帳の動画は songs.js の本編の MV と同じ
  assertEqual(count.catalogDistinct, count.catalogEntries, "数え方：図鑑のデータに同じ動画 ID が2回ない");
  assertEqual(count.distinctVideos, count.catalogDistinct + count.songsDataLinks - count.overlapCatalogSongs, "数え方：異なる動画＝図鑑＋songs.js−重なり");
  assertEqual(count.ledgerNotInSongs, 0, "数え方：MV 台帳の公式 MV は、どれも songs.js の本編の MV と同じ動画（本数は増えない）");
  assertEqual(count.ledgerOfficialMvs, count.mainMvs, "数え方：MV 台帳の公式 MV の本数＝songs.js の本編の MV の本数");
  assertEqual(count.listed, count.distinctVideos, "数え方：図鑑に並ぶ本数＝異なる動画の本数（二重に並ばない）");
  const songLinkIds = SONGS.map((song) => youtubeVideoIdFromUrl(song.youtubeUrl)).filter(Boolean);
  assertEqual(new Set(songLinkIds).size, songLinkIds.length, "数え方：songs.js の動画に重なりが無い");
  // 関連付け件数は「ダイジェストを除く動画の曲の延べ数」。数曲の動画の分だけ動画の本数より多い
  const nonDigest = listAllOfficialVideos().filter((video) => video.scope !== "digest");
  assertEqual(count.songLinks, nonDigest.length + nonDigest.reduce((sum, video) => sum + Math.max(0, video.songIds.length - 1), 0), "数え方：関連付け件数＝動画＋数曲の動画の追加分");
  assertEqual(count.songLinks, SONGS.reduce((sum, song) => sum + officialVideosForSong(song.id).length, 0), "数え方：関連付け件数＝曲ごとの一覧の本数の合計");
  assertEqual(count.songsWithVideos, SONGS.length, "数え方：84曲すべてに1本以上");
  assertEqual(Object.values(count.byKind).reduce((a, b) => a + b, 0), count.distinctVideos, "数え方：種類ごとの本数の合計＝異なる動画の本数");
  // v460 の 265 本の内訳（その時のデータでの関係）：182＋84−1＝265。今の数は v461 の追加の分だけ多い
  assertEqual(count.distinctVideos >= 265, true, "数え方：v460 の 265 本より減っていない");
  // 作った小さなデータでも同じ式になる
  const songs = [{ id: "a", youtubeUrl: "https://www.youtube.com/watch?v=AAAAAAAAAAA" }, { id: "b", youtubeUrl: "https://www.youtube.com/watch?v=BBBBBBBBBBB", youtubeKind: "live" }];
  const catalog = [{ id: "BBBBBBBBBBB", songIds: ["b"], scope: "song" }, { id: "CCCCCCCCCCC", songIds: ["a", "b"], scope: "multi" }, { id: "DDDDDDDDDDD", songIds: [], scope: "digest" }];
  const all = [{ id: "AAAAAAAAAAA", songIds: ["a"], scope: "song", kind: "mv" }, ...catalog.map((video) => ({ ...video, kind: "live" }))];
  const small = countOfficialVideoCatalog({ songs, catalog, ledger: [{ mv: "official", videoUrl: "https://www.youtube.com/watch?v=AAAAAAAAAAA" }], all });
  assertEqual([small.distinctVideos, small.catalogEntries, small.songsDataLinks, small.overlapCatalogSongs, small.songLinks, small.digestVideos], [4, 3, 2, 1, 4, 1], "数え方：作ったデータ（重なり1本・数曲の動画1本・ダイジェスト1本）");
}

function testFields() {
  assertEqual(OFFICIAL_VIDEOS.every((video) => !video.variant || Object.hasOwn(OFFICIAL_VIDEO_VARIANTS, video.variant)), true, "項目：variant は表にあるものだけ");
  // 1人に寄った映像（FAN CAM・Dance Focus・ソロ Ver.）は、対象のメンバーが1人
  assertEqual(OFFICIAL_VIDEOS.filter((video) => ["fancam", "dance-focus", "solo"].includes(video.variant)).every((video) => video.memberIds?.length === 1), true, "項目：FAN CAM・Dance Focus・ソロ Ver. は対象のメンバーが1人");
  assertEqual(OFFICIAL_VIDEOS.filter((video) => /^(FAN CAM|Dance Focus|ソロ Ver)/.test(video.label)).every((video) => ["fancam", "dance-focus", "solo"].includes(video.variant)), true, "項目：名前が FAN CAM などの動画には variant がある");
  assertEqual(OFFICIAL_VIDEOS.filter((video) => video.variant === "fancam").length, 10, "項目：FAN CAM は10本（10人）");
  assertEqual(officialVideoVariantDataLabel(OFFICIAL_VIDEOS.find((video) => video.variant === "fancam")), "FAN CAM", "項目：variant の日本語名");
  assertEqual(officialVideoVariantDataLabel({}), null, "項目：variant が無ければ null");
  assertEqual(OFFICIAL_VIDEOS.filter((video) => video.memberIds?.length).every(isMemberCenteredVideo), true, "項目：メンバーが中心の映像");
  assertEqual(OFFICIAL_VIDEOS.every((video) => !video.performedOn || YMD.test(video.performedOn)), true, "項目：performedOn の形");
  // 公演の日が分かる公演では、映像の日はその期間の中（ツアーの公演は年だけ見る）
  OFFICIAL_VIDEOS.filter((video) => video.performedOn && video.show).forEach((video) => {
    const dates = officialVideoShowDates(video.show);
    if (dates && !/ツアー|TOUR/i.test(OFFICIAL_VIDEO_SHOWS[video.show].name)) assertEqual(video.performedOn >= dates.startDate && video.performedOn <= dates.endDate, true, `項目：${video.id} の日は公演の期間の中`);
    assertEqual(Number(video.performedOn.slice(0, 4)), OFFICIAL_VIDEO_SHOWS[video.show].year, `項目：${video.id} の日の年＝公演の年`);
  });
  // 公演の日は2か所に書かない：liveId のある公演は日を持たない（ライブ履歴が持ち主）
  assertEqual(Object.values(OFFICIAL_VIDEO_SHOWS).every((show) => !show.liveId || (!show.startDate && !show.endDate)), true, "公演：liveId のある公演は日を書かない（ライブ履歴を読む）");
  assertEqual(Object.values(OFFICIAL_VIDEO_SHOWS).every((show) => !show.startDate || (YMD.test(show.startDate) && YMD.test(show.endDate) && show.startDate <= show.endDate)), true, "公演：日の形と順");
  const a6 = officialVideoShowDates("a6");
  assertEqual([a6.startDate, a6.endDate, a6.source], [LIVE_BY_ID.get("live-6th-anniversary").startDate, LIVE_BY_ID.get("live-6th-anniversary").endDate, "liveHistory"], "公演：liveId のある公演はライブ履歴の日");
  assertEqual(officialVideoShowDates("a8fuji")?.source, "shows", "公演：liveId の無い公演は図鑑の日");
  assertEqual(officialVideoShowDates("no-such-show"), null, "公演：無い公演は null");
  assertEqual(formatShowDates({ startDate: "2025-09-27", endDate: "2025-09-28" }), "2025年9月27日〜28日", "公演：日の書き方（同じ月）");
  assertEqual(formatShowDates({ startDate: "2019-12-25", endDate: "2020-01-17" }), "2019年12月25日〜2020年1月17日", "公演：日の書き方（年をまたぐ）");
  assertEqual(formatShowDates({ startDate: "2020-10-24", endDate: "2020-10-24" }), "2020年10月24日", "公演：1日だけ");
  assertEqual(formatShowDates(null), null, "公演：日が無ければ null");
  assertEqual(Object.values(OFFICIAL_VIDEO_CHANNELS).every((channel) => ["group", "agency", "label", "show"].includes(channel.owner)), true, "投稿元：owner の種類");
  // どの動画にも投稿元がある（v460 は songs.js の音源2本が null だった）
  assertEqual(listAllOfficialVideos().every((video) => officialVideoChannel(video)), true, "投稿元：すべての動画に投稿元がある");
  assertEqual(listAllOfficialVideos().filter((video) => video.variant === "official-audio").every((video) => video.channel === "topic"), true, "投稿元：公式の音源は ＝LOVE - Topic");
}

function testV461Fixes() {
  const medley = OFFICIAL_VIDEOS.find((video) => video.id === "BqZS1cN-60w");
  assertEqual(medley.show, "a8fuji", "直し：メドレーは 8th ANNIVERSARY（富士急）の映像（動画の説明による）");
  assertEqual(/授賞式/.test(medley.label), false, "直し：メドレーを「授賞式」と言わない");
  assertEqual(Object.hasOwn(OFFICIAL_VIDEO_SHOWS, "maj2026"), false, "直し：使わない公演（MUSIC AWARDS JAPAN 2026）を残さない");
  const added = ["iSguHKTrPyc", "fvVnvK12ZAE", "Khv9pZecBtU", "OnjlCa6JLN4"];
  assertEqual(added.every((id) => OFFICIAL_VIDEOS.some((video) => video.id === id)), true, "追加：v461 の4本");
  assertEqual(OFFICIAL_VIDEOS.find((video) => video.id === "iSguHKTrPyc").channel, "thefirsttake", "追加：CENTRAL26 は THE FIRST TAKE の投稿");
  assertEqual(officialVideosForSong("gekiyaku-chudoku").some((video) => video.id === "iSguHKTrPyc"), true, "追加：劇薬中毒のページに CENTRAL26 のライブ映像");
  // 曲の映像でない密着（ソロコンのメイキング）は曲のページに出さない
  assertEqual(SONGS.some((song) => officialVideosForSong(song.id).some((video) => video.id === "OnjlCa6JLN4")), false, "追加：ソロコンのメイキングは曲のページに出さない");
  assertEqual(OFFICIAL_VIDEOS.find((video) => video.id === "9YA8s463_l8").memberIds, ["sasaki-maika", "noguchi-iori", "morohashi-sana"], "直し：THE FIRST TAKE の裏側に出演の3人");
}

function testMilestoneFields() {
  assertEqual(MV_MILESTONES.every((entry) => !entry.achievedOn || (YMD.test(entry.achievedOn) && entry.achievedOn <= entry.announcedOn)), true, "メモリアル：達成の日は発表の日より後にならない");
  assertEqual(MV_MILESTONES.every((entry) => entry.source?.url && entry.source?.label), true, "メモリアル：出典が必ずある");
  assertEqual(MV_MILESTONES.every((entry) => !entry.achievedSource || /^https:\/\/prtimes\.jp\//.test(entry.achievedSource)), true, "メモリアル：達成の日の出典もレーベルのお知らせ");
  const allowed = new Set(["songId", "videoId", "kind", "views", "announcedOn", "achievedOn", "achievedSource", "officialTiming", "note", "source"]);
  assertEqual(MV_MILESTONES.every((entry) => Object.keys(entry).every((key) => allowed.has(key))), true, "メモリアル：決めた項目だけ（再生回数の統計・順位の項目を持たない）");
  assertEqual(MV_MILESTONES.filter((entry) => entry.kind === "live").every((entry) => OFFICIAL_VIDEOS.some((video) => video.id === entry.videoId)), true, "メモリアル：ライブ映像の節目は図鑑にある動画");
  assertEqual(MV_MILESTONES.some((entry) => entry.views === 1_000_000 && entry.songId === "ohimesama-ni-shiteyo"), true, "メモリアル：100万回の小さな節目も載せる");
  const zettai = MV_MILESTONES.find((entry) => entry.songId === "zettai-idol-yamenaide" && entry.views === 10_000_000);
  assertEqual([zettai.announcedOn, zettai.achievedOn], ["2024-11-13", "2024-11-12"], "メモリアル：発表の日と達成の日を分ける（公式の文に達成の日がある例）");
  assertEqual(SEICHI_MV_LEDGER.length > 0, true, "（台帳を読めた）");
}

function testCandidates() {
  const opts = { songs: SONGS, members: MEMBERS };
  const fancam = classifyOfficialVideoTitle("＝LOVE（イコールラブ）/ 18th Single『とくべチュ、して』FAN CAM 野口衣織", opts);
  assertEqual([fancam.kind, fancam.variant, fancam.songIds, fancam.memberIds], ["dance", "fancam", ["tokubechu-shite"], ["noguchi-iori"]], "候補：FAN CAM の題から種類・曲・メンバー");
  const live = classifyOfficialVideoTitle("＝LOVE（イコールラブ）/ 祝祭 - from 6th ANNIVERSARY PREMIUM CONCERT -【LIVE Ver. full】", opts);
  assertEqual([live.kind, live.songIds], ["live", ["shukusai"]], "候補：短い曲名も「/ 曲名 - from」の形なら決まる");
  const groupSong = classifyOfficialVideoTitle("＝LOVE（イコールラブ）/ ＝LOVE  - from 6th ANNIVERSARY PREMIUM CONCERT -【LIVE Ver. full】", opts);
  assertEqual(groupSong.songIds, ["love"], "候補：曲「＝LOVE」はグループ名と分けて決める");
  assertEqual(classifyOfficialVideoTitle("＝LOVE（イコールラブ）/ Dance Practice『ラブソングに襲われる』", opts).kind, "dance-practice", "候補：Dance Practice");
  assertEqual(Boolean(classifyOfficialVideoTitle("＝LOVE（イコールラブ）/ 21st Single『恋、はじめました。』【MV full】", opts).skip), true, "候補：本編の MV は新しい MV の仕組みに任せる（二重に出さない）");
  assertEqual(Boolean(classifyOfficialVideoTitle("MV公開中💘 #イコラブ #恋はじめました", opts).skip), true, "候補：ハッシュタグのショート・告知は出さない");
  assertEqual(classifyOfficialVideoTitle("＝LOVE（イコールラブ）/ それでは聴いてください #05 佐々木舞香×野口衣織『劇薬中毒』", opts).kind, "talk", "候補：「#05」は回の番号（ショートではない）。【v463 info11・v465 info12】種類は図鑑のデータに合わせて「トーク」（トークの回）");
  assertEqual(Boolean(classifyOfficialVideoTitle("【密着】一日警察署長のお仕事に密着！！", opts).skip), true, "候補：曲の決まらない密着は出さない");
  assertEqual(Boolean(classifyOfficialVideoTitle("≠ME『愛くださいませ』THE FIRST TAKE 収録の裏側", opts).skip), true, "候補：別のグループの動画は出さない");
  assertEqual(Boolean(classifyOfficialVideoTitle("【=LOVE】君と夏フェス 踊ってみた", opts).skip), true, "候補：ほかの歌手の曲の踊ってみたは出さない");
  assertEqual(classifyOfficialVideoTitle("【=LOVE】The 5th Special Movie【踊ってみた】", opts).songIds, ["the-5th"], "候補：＝LOVE の曲の踊ってみたは出す");
  assertEqual(Boolean(classifyOfficialVideoTitle("＝LOVE（イコールラブ）/ ＝LOVE in TOKYO DOME 開催決定！！！【告知動画】", opts).skip), true, "候補：告知は出さない");
  const unknownSong = classifyOfficialVideoTitle("＝LOVE（イコールラブ）/ まだ無い曲（from 全国ツアー2027）【LIVE ver. full】", opts);
  assertEqual([unknownSong.kind, unknownSong.songIds, unknownSong.confidence], ["live", [], "曲を人が確かめる"], "候補：曲が決まらないライブ映像は「人が確かめる」で出す");
  const known = new Set(["AAAAAAAAAAA"]);
  const list = findOfficialVideoCandidates({
    videos: [
      { id: "AAAAAAAAAAA", title: "＝LOVE（イコールラブ）/ 祝祭 - from 6th ANNIVERSARY PREMIUM CONCERT -【LIVE Ver. full】", publishedAt: "2026-12-01" },
      { id: "BBBBBBBBBBB", title: "＝LOVE（イコールラブ）/ 18th Single『とくべチュ、して』FAN CAM 大場花菜", publishedAt: "2026-12-02" },
      { id: "BBBBBBBBBBB", title: "＝LOVE（イコールラブ）/ 18th Single『とくべチュ、して』FAN CAM 大場花菜", publishedAt: "2026-12-02" },
      { id: "bad", title: "壊れた ID" },
    ],
    knownIds: known,
    ...opts,
  });
  assertEqual(list.map((entry) => [entry.id, entry.status]), [["BBBBBBBBBBB", "確認候補"]], "候補：登録済み・重なり・壊れた ID は出さない。確定しない（確認候補）");
  // 節目の発表
  assertEqual(readAnnouncedViews("MVが1,500万回再生突破🎬"), 15_000_000, "節目：1,500万回を読む");
  assertEqual(readAnnouncedViews("1.5億回再生"), 150_000_000, "節目：1.5億回を読む");
  assertEqual(readAnnouncedViews("1500万人"), null, "節目：再生の話でなければ読まない");
  assertEqual(isMvViewAnnouncement("『とくべチュ、して』がストリーミング累計2億回再生を突破"), false, "節目：ストリーミングの再生は MV の節目にしない");
  assertEqual(isMvViewAnnouncement("『劇薬中毒』Music Videoが2,000万回再生を突破しました"), true, "節目：MV の再生の発表");
  const ms = findMilestoneAnnouncementCandidates({
    newsItems: [
      { title: "『劇薬中毒』Music Videoが2,000万回再生を突破しました", publishedOn: "2026-12-20", url: "https://equal-love.jp/news/detail/1" },
      { title: "『とくべチュ、して』Music Videoが5,000万回再生を突破しました", publishedOn: "2026-10-01", url: "https://equal-love.jp/news/detail/2" },
      { title: "ライブのお知らせ", publishedOn: "2026-12-21", url: "https://equal-love.jp/news/detail/3" },
    ],
    milestones: MV_MILESTONES,
    songs: SONGS,
  });
  assertEqual(ms.map((entry) => [entry.songId, entry.views, entry.announcedOn, entry.achievedOn]), [["gekiyaku-chudoku", 20_000_000, "2026-12-20", null]], "節目：記録済みは出さない・達成の日は候補では決めない");
  const text = describeOfficialVideoCandidates({ videoCandidates: list, milestoneCandidates: ms, songs: SONGS, kindLabels: { dance: OFFICIAL_VIDEO_KINDS.dance.label } });
  assertEqual(/自動では登録しません/.test(text) && /劇薬中毒/.test(text) && /- \[ \]/.test(text), true, "候補：人が読む一覧（チェックの箱）");
  assertEqual(describeOfficialVideoCandidates({}), null, "候補：何も無ければ書かない");
}

export async function runOfficialVideoCatalogV461Tests() {
  testCounting();
  testFields();
  testV461Fixes();
  testMilestoneFields();
  testCandidates();
}
