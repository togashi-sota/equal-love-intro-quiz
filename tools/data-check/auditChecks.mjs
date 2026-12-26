// 公開前の点検のために足した、データの点検（2026-12-24 v463 audit11 新設・本人の依頼【2】「公開前のデータ自動点検」）。
// checks.mjs（ファイルどうしの食い違い）・propagationChecks.mjs（反映漏れ）に無いものだけを足す：
//   1. video     公式動画図鑑（officialVideos.js）と songs.js の動画：動画 ID の形・重なり・曲／メンバー／公演の参照・
//                Topic（配信の公式音源）と公式 MV の食い違い・ライブ映像の公演の日
//   2. milestone MV メモリアル（mvMilestones.js）：曲・節目・発表の日・重なり・公式 MV・出典
//   3. otd       今日はイコラブの何の日：出来事が作れるか・行き先と関係する曲／ライブ／作品があるか
//   4. media     雑誌・テレビ（音楽番組・バラエティ・ラジオ）・CM：同じ回の重なり・同じ出典の重なり
//   5. id        js/data 全体：id の重なり（同じ並びの中）
//   6. ref       js/data 全体：曲・メンバー・ライブの参照（checks.mjs が見ていないデータ）
//   7. date      js/data 全体：あり得ない日付・形の崩れた日付・開始より前の終了
//   8. link      js/data 全体：URL の形・http・同じ項目の中の重複・空のリンク・あるはずの出典
//   9. fake      【v466 wf13】架空のデータが本番に混ざらない（tools/data-check/fakeDataChecks.mjs）：MV メモリアルの架空の再生記念（出典の種類 test・
//                example.com・「テスト用」「架空」など）・js/data の架空の宛先の URL・js/data の再生回数（viewCount など）→ 重大。
//                options.files（今あるファイルと git に入っているファイル）を渡したときだけ、撮影用のファイル・API のデータのファイルも見る
//
// 【決まり】checks.mjs と同じ：データは読むだけ。DOM・通信・端末の保存場所に触れない（node と tests.html の両方から import できる）。
// ・結果は1件ずつ { level, area, id, message, file }。
//     level "error" … 公開前の点検で公開を止める重大な食い違い（アプリが壊れる・はっきり間違った情報を出す）
//     level "warn"  … 人の目で確かめる所（書き方の揺れ・確かめる候補）。公開は止めない
//     level "info"  … 参考（直さなくてよいことが多いもの）
// ・日がたつだけで error が増える点検は作らない（「今日より後の日付の、過去の発表」は日がたてば消える向きなので error でよい）。
// ・外のサイトへは行かない（リンクの生き死には見ない）。
// ・テストのために、データは options.sources で差し替えられる（本番のファイルは変えない）。
//   全体を見る点検（5〜8）は options.modules（{ "songs.js": そのファイルの export, … }）を見る。渡さなければ飛ばす。
import { SONGS } from "../../js/data/songs.js";
import { MEMBERS } from "../../js/data/members.js";
import { LIVE_EVENTS } from "../../js/data/liveHistory.js";
import { DISCOGRAPHY } from "../../js/data/discography.js";
import { GROUP_INFO } from "../../js/data/groupInfo.js";
import { OFFICIAL_VIDEOS, OFFICIAL_VIDEO_CHANNELS, OFFICIAL_VIDEO_SHOWS, OFFICIAL_VIDEO_VARIANTS } from "../../js/data/officialVideos.js";
import { MV_MILESTONES, MV_MILESTONE_STEPS } from "../../js/data/mvMilestones.js";
import { MAGAZINE_RECORDS } from "../../js/data/magazines.js";
import { TV_VARIETY_RECORDS } from "../../js/data/tvVariety.js";
import { TV_APPEARANCE_RECORDS } from "../../js/data/tvAppearances.js";
import { COMMERCIALS } from "../../js/data/commercials.js";
import { MEMBER_ACTIVITIES } from "../../js/data/memberActivities.js";
import { ANNIVERSARY_EVENTS } from "../../js/data/anniversaryHistory.js";
import { HISTORY_EVENTS } from "../../js/data/historyEvents.js";
import { SEICHI_MV_LEDGER } from "../../js/data/seichiMvLedger.js";
import { CD_BONUS_OTHER_RELEASES } from "../../js/data/cdBonus.js";
import { SETLIST_PERFORMANCES } from "../../js/data/setlists.js";
import { OFFICIAL_VIDEO_KINDS, OFFICIAL_VIDEO_SCOPES, youtubeVideoIdFromUrl } from "../../js/officialVideos.js";
import { collectOtdEvents } from "../../js/onThisDayData.js";
import { isExactDate } from "../../js/onThisDay.js";
import { runFakeDataChecks } from "./fakeDataChecks.mjs";

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
// songs.js の youtubeKind（js/officialVideos.js の videoFromSongLink と同じ値。省略＝公式 MV の本編）
const SONG_LINK_KINDS = ["choreography", "live", "audio"];
// checks.mjs の checkOtherReferences がすでに見ているデータ（同じ食い違いを2回出さない）。TV_APPEARANCES は TV_APPEARANCE_RECORDS の一部
export const REFS_CHECKED_BY_DATA_CHECK = Object.freeze([
  "TV_APPEARANCE_RECORDS", "TV_APPEARANCES", "TV_VARIETY_RECORDS", "MEMBER_ACTIVITIES", "COMMERCIALS", "SEICHI_APPEARANCES", "SEICHI_MV_LEDGER", "CD_BONUS_WORKS",
]);
// https で開けると分かっているサイト（http で書いてあれば https に直す候補＝warn）。ほかのサイトの http は参考（info）にとどめる
// （古い出版社・番組のページには https の無いものがあり、直せないことがあるため）
export const HTTPS_HOSTS = Object.freeze([
  "equal-love.jp", "x.com", "twitter.com", "youtube.com", "youtu.be", "instagram.com", "tiktok.com", "wikipedia.org", "prtimes.jp", "natalie.mu",
]);
// MV メモリアルの出典として決めたサイト（tests/officialVideos.test.js の「出典は公式 X かレーベルのお知らせ」と同じ考え方）
const MILESTONE_SOURCE_HOSTS = ["x.com", "prtimes.jp", "equal-love.jp", "sonymusic.co.jp"];
// URL を持つ項目の名前（url・sourceUrls・officialUrls・programUrls・publisherUrls・website など）
const URL_KEY = /^(?:url|urls|href|website|link)$|Url$|Urls$/;
// 日付を持つ項目の名前（date・startDate・releaseDate・announcedOn・publishedAt など）
const DATE_KEY = /^(?:date|dates|d)$|Date$|On$|At$/;

const japanToday = () => new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
const hostOf = (url) => {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
};
const hostMatches = (host, list) => Boolean(host) && list.some((entry) => host === entry || host.endsWith(`.${entry}`));
const sortedKey = (list) => [...(list ?? [])].sort().join(",");

// 今のデータ（差し替えのないとき）
export function defaultAuditSources() {
  return {
    songs: SONGS, members: MEMBERS, lives: LIVE_EVENTS, discography: DISCOGRAPHY, collaborationSongs: GROUP_INFO.collaborationSongs ?? [],
    officialVideos: OFFICIAL_VIDEOS, videoChannels: OFFICIAL_VIDEO_CHANNELS, videoShows: OFFICIAL_VIDEO_SHOWS, videoVariants: OFFICIAL_VIDEO_VARIANTS,
    videoKinds: OFFICIAL_VIDEO_KINDS, videoScopes: OFFICIAL_VIDEO_SCOPES,
    milestones: MV_MILESTONES, milestoneSteps: MV_MILESTONE_STEPS,
    magazines: MAGAZINE_RECORDS, tvVariety: TV_VARIETY_RECORDS, tvMusic: TV_APPEARANCE_RECORDS, commercials: COMMERCIALS, activities: MEMBER_ACTIVITIES,
    anniversary: ANNIVERSARY_EVENTS, history: HISTORY_EVENTS, mvLedger: SEICHI_MV_LEDGER, otherReleases: CD_BONUS_OTHER_RELEASES, performances: SETLIST_PERFORMANCES,
  };
}

// ---- 本体 ----
// options.today   : "YYYY-MM-DD"（日本の今日。省略時は今）
// options.sources : defaultAuditSources() の一部を差し替える（テスト用）
// options.modules : { ファイル名: export の入れ物 }（js/data 全体を見る点検に使う。省略時は 5〜8 と 9 の js/data 全体の分を飛ばす）
// options.files   : 【v466 wf13】{ present, tracked, contents }（9 のファイルの点検。fakeDataChecks.mjs の checkDataFilesForFakeData。省略時は飛ばす）
export function runAuditDataChecks(options = {}) {
  const today = options.today ?? japanToday();
  const src = { ...defaultAuditSources(), ...(options.sources ?? {}) };
  const findings = [];
  const add = (level, area, file, id, message) => findings.push({ level, area, id: String(id), message, file });
  const error = (area, file, id, message) => add("error", area, file, id, message);
  const warn = (area, file, id, message) => add("warn", area, file, id, message);
  const info = (area, file, id, message) => add("info", area, file, id, message);

  const songIds = new Set(src.songs.map((song) => song.id));
  const memberIds = new Set(src.members.map((member) => member.id));
  const liveById = new Map(src.lives.map((live) => [live.id, live]));
  const collabIds = new Set(src.collaborationSongs.map((song) => song.id));
  const workIds = new Set(src.discography.map((work) => work.workId));

  checkVideos();
  checkMilestones();
  checkOnThisDay();
  checkMedia();
  if (options.modules) {
    const modules = Object.entries(options.modules);
    checkIdsEverywhere(modules);
    checkRefsEverywhere(modules);
    checkDatesEverywhere(modules);
    checkLinksEverywhere(modules);
  }
  // 9. 【v466 wf13】架空のデータ（重さは fakeDataChecks.mjs の中で決める：架空の印は error・決めていない出典の種類などは warn）
  findings.push(...runFakeDataChecks({ milestones: src.milestones, modules: options.modules ?? null, files: options.files ?? null }));

  return {
    today,
    findings,
    errors: findings.filter((finding) => finding.level === "error"),
    warnings: findings.filter((finding) => finding.level === "warn"),
    infos: findings.filter((finding) => finding.level === "info"),
  };

  // 1. 公式動画図鑑と songs.js の動画
  function checkVideos() {
    const file = "js/data/officialVideos.js";
    const byId = new Map();
    src.officialVideos.forEach((video, index) => {
      const at = `OFFICIAL_VIDEOS[${index}]（${video.id}）`;
      if (!YOUTUBE_ID.test(String(video.id ?? ""))) error("video", file, at, `動画 ID「${video.id}」が YouTube の形（11文字）ではない（サムネイルも再生も出ない）`);
      if (byId.has(video.id)) {
        error("video", file, at, `同じ動画 ID が ${byId.get(video.id).index + 1}件目にもある（画面では1本にまとめられ、片方の曲・種類・名前が消える）`);
        return;
      }
      byId.set(video.id, { video, index });
      if (!src.videoChannels[video.channel]) error("video", file, at, `チャンネル「${video.channel}」が OFFICIAL_VIDEO_CHANNELS に無い（投稿元が出ない）`);
      if (!src.videoKinds[video.kind]) error("video", file, at, `種類「${video.kind}」が決めた種類（js/officialVideos.js の OFFICIAL_VIDEO_KINDS）ではない（どの絞り込みにも出ない）`);
      if (!src.videoScopes.includes(video.scope)) error("video", file, at, `範囲（scope）「${video.scope}」が決めた値ではない`);
      if (video.variant && !src.videoVariants[video.variant]) error("video", file, at, `細かい形（variant）「${video.variant}」が OFFICIAL_VIDEO_VARIANTS に無い`);
      const songs = Array.isArray(video.songIds) ? video.songIds : null;
      if (!songs) error("video", file, at, "songIds が配列ではない（曲のページに出せない）");
      (songs ?? []).forEach((songId) => {
        if (!songIds.has(songId)) error("video", file, at, `曲 ID ${songId} が songs.js に無い（曲のページから開けない）`);
      });
      (video.memberIds ?? []).forEach((memberId) => {
        if (!memberIds.has(memberId)) error("video", file, at, `メンバー ID ${memberId} が members.js に無い`);
      });
      if (songs) {
        if (video.scope === "digest" && songs.length > 0) error("video", file, at, "公演のダイジェスト（digest）に曲がつながっている（どの曲の動画としても出さない決まり）");
        if (video.scope === "song" && songs.length !== 1) error("video", file, at, `1曲の映像（song）なのに曲が ${songs.length} つ`);
        if ((video.scope === "multi" || video.scope === "medley") && songs.length < 2) error("video", file, at, `数曲の映像（${video.scope}）なのに曲が ${songs.length} つ`);
      }
      // Topic（配信から YouTube が作る公式音源）と、公式 MV・映像の食い違い
      if (video.channel === "topic" && video.kind === "mv") error("video", file, at, "Topic のチャンネル（配信の公式音源）の動画が「MV」になっている（公式 MV と音源を取り違えて出す）");
      if (video.channel === "topic" && video.variant !== "official-audio") error("video", file, at, "Topic のチャンネルの動画なのに variant が official-audio（公式の音源）ではない");
      if (video.variant === "official-audio" && video.channel !== "topic") error("video", file, at, "公式の音源（official-audio）なのに、投稿元が Topic のチャンネルではない");
      // 公演（show）の参照と、その映像の公演の日
      const show = video.show ? src.videoShows[video.show] : null;
      if (video.show && !show) error("video", file, at, `公演「${video.show}」が OFFICIAL_VIDEO_SHOWS に無い（公演の名前が出ない）`);
      if (!video.show && (video.kind === "live" || video.kind === "concert")) warn("video", file, at, `${video.kind === "live" ? "ライブ映像" : "公演の映像"}に公演（show）が無い（どの公演の映像か画面に出ない）`);
      if (video.performedOn !== undefined) {
        if (!isExactDate(video.performedOn)) error("video", file, at, `公演の日（performedOn）「${video.performedOn}」があり得ない日付・形が違う`);
        else if (show) {
          const live = show.liveId ? liveById.get(show.liveId) : null;
          const from = live?.startDate ?? show.startDate ?? null;
          const to = live?.endDate ?? show.endDate ?? from;
          if (from && (video.performedOn < from || video.performedOn > to)) error("video", file, at, `公演の日 ${video.performedOn} が、公演「${show.name}」の日（${from}〜${to}）の外`);
        }
      }
    });
    Object.entries(src.videoShows).forEach(([key, show]) => {
      if (show.liveId && !liveById.has(show.liveId)) error("video", file, `OFFICIAL_VIDEO_SHOWS.${key}`, `公演の liveId ${show.liveId} がライブ履歴（liveHistory.js）に無い（ライブ履歴から映像へ進めない）`);
      if (show.liveId && (show.startDate || show.endDate)) warn("video", file, `OFFICIAL_VIDEO_SHOWS.${key}`, "liveId のある公演に startDate／endDate も書いてある（日付の持ち主はライブ履歴。2か所に書かない決まり）");
    });
    // songs.js の youtubeUrl（公式 MV の本編・振り付け・ライブ映像・公式の音源）
    const songFile = "js/data/songs.js";
    const songByVideo = new Map();
    src.songs.forEach((song) => {
      if (!song.youtubeUrl) return;
      const at = `${song.id}.youtubeUrl`;
      const id = youtubeVideoIdFromUrl(song.youtubeUrl);
      if (!id) {
        error("video", songFile, at, `youtubeUrl「${song.youtubeUrl}」から動画 ID が読めない（MV のボタン・図鑑に出ない）`);
        return;
      }
      if (song.youtubeKind !== undefined && !SONG_LINK_KINDS.includes(song.youtubeKind)) error("video", songFile, at, `youtubeKind「${song.youtubeKind}」が決めた値（省略＝公式 MV・${SONG_LINK_KINDS.join("・")}）ではない`);
      if (songByVideo.has(id)) error("video", songFile, at, `曲 ${songByVideo.get(id)} と同じ動画（${id}）を指している（図鑑で片方の曲の動画が消え、再生回数も別の曲の数になる）`);
      else songByVideo.set(id, song.id);
      const inCatalog = byId.get(id)?.video ?? null;
      if (!inCatalog) return;
      if (!(inCatalog.songIds ?? []).includes(song.id)) error("video", songFile, at, `同じ動画 ${id} が公式動画図鑑では別の曲（${(inCatalog.songIds ?? []).join("・") || "曲なし"}）の動画になっている`);
      if (!song.youtubeKind && inCatalog.channel === "topic") error("video", songFile, at, `公式 MV（本編）の動画 ${id} が、図鑑では Topic の公式音源になっている（MV と音源の取り違え）`);
      if (song.youtubeKind === "audio" && inCatalog.channel !== "topic") error("video", songFile, at, `公式の音源（youtubeKind: audio）の動画 ${id} が、図鑑では Topic 以外のチャンネルになっている`);
      if (!song.youtubeKind) warn("video", file, `${id}`, `曲 ${song.id} の公式 MV（本編）を図鑑にも書いている（本編は songs.js の youtubeUrl だけに書く決まり。画面は1本にまとめる）`);
    });
  }

  // 2. MV メモリアル
  function checkMilestones() {
    const file = "js/data/mvMilestones.js";
    const mainMv = new Map(src.songs.filter((song) => song.youtubeUrl && !song.youtubeKind).map((song) => [song.id, youtubeVideoIdFromUrl(song.youtubeUrl)]));
    const seen = new Set();
    src.milestones.forEach((entry, index) => {
      const at = `MV_MILESTONES[${index}]（${entry.songId}・${entry.views}）`;
      if (!songIds.has(entry.songId)) error("milestone", file, at, `曲 ID ${entry.songId} が songs.js に無い`);
      if (!src.milestoneSteps.includes(entry.views)) error("milestone", file, at, `節目 ${entry.views} が MV_MILESTONE_STEPS（公式が発表した値）に無い`);
      if (entry.kind !== "mv" && entry.kind !== "live") error("milestone", file, at, `種類「${entry.kind}」が mv・live ではない`);
      if (!YOUTUBE_ID.test(String(entry.videoId ?? ""))) error("milestone", file, at, `動画 ID「${entry.videoId}」が YouTube の形ではない`);
      if (!isExactDate(entry.announcedOn)) error("milestone", file, at, `発表の日「${entry.announcedOn}」があり得ない日付・形が違う`);
      else if (entry.announcedOn > today) error("milestone", file, at, `発表の日 ${entry.announcedOn} が今日（${today}）より後（公式の発表の記録なので、未来の日は無い）`);
      if (entry.achievedOn !== undefined) {
        if (!isExactDate(entry.achievedOn)) error("milestone", file, at, `達成の日「${entry.achievedOn}」があり得ない日付・形が違う`);
        else if (isExactDate(entry.announcedOn) && entry.achievedOn > entry.announcedOn) error("milestone", file, at, `達成の日 ${entry.achievedOn} が発表の日 ${entry.announcedOn} より後`);
      }
      // MV の節目は、その曲の公式 MV（本編）。ライブ映像の節目は propagationChecks.mjs の milestone-live が見る
      if (entry.kind === "mv" && songIds.has(entry.songId)) {
        const mv = mainMv.get(entry.songId) ?? null;
        if (!mv) error("milestone", file, at, `曲 ${entry.songId} に公式 MV（songs.js の youtubeUrl）が無いのに MV の節目がある`);
        else if (mv !== entry.videoId) error("milestone", file, at, `MV の節目の動画 ${entry.videoId} が、曲の公式 MV（${mv}）と違う（別の動画のお祝いを出す）`);
      }
      const key = `${entry.songId}|${entry.videoId}|${entry.kind}|${entry.views}`;
      if (seen.has(key)) error("milestone", file, at, "同じ曲・同じ動画・同じ節目を2回書いている（お祝いが2回出る）");
      seen.add(key);
      const url = entry.source?.url ?? "";
      if (!url) warn("milestone", file, at, "出典（source.url）が無い（公式の発表の記録なので、出典を書く）");
      else if (!hostMatches(hostOf(url), MILESTONE_SOURCE_HOSTS)) warn("milestone", file, at, `出典 ${url} が公式 X・レーベル・公式サイトではない`);
    });
  }

  // 3. 今日はイコラブの何の日（アプリと同じ関数で、今のデータから出来事を作る）
  function checkOnThisDay() {
    const file = "js/onThisDayData.js（元のデータ）";
    let events = [];
    try {
      events = collectOtdEvents({
        songs: src.songs, members: src.members, lives: src.lives, anniversary: src.anniversary, history: src.history, mvLedger: src.mvLedger,
        otherReleases: src.otherReleases, activities: src.activities, milestones: src.milestones, tvRecords: src.tvMusic, performances: src.performances,
        todayIso: today,
      });
    } catch (problem) {
      error("otd", file, "collectOtdEvents", `今日は何の日の出来事を作る途中で止まった（ホームの「今日は何の日」と質問AI が出せない）：${problem?.message ?? problem}`);
      return;
    }
    events.forEach((event) => {
      const at = event.id;
      (event.refs?.songIds ?? []).forEach((songId) => { if (!songIds.has(songId)) error("otd", file, at, `関係する曲 ${songId} が songs.js に無い（出来事から曲へ進めない）`); });
      (event.refs?.liveIds ?? []).forEach((liveId) => { if (!liveById.has(liveId)) error("otd", file, at, `関係するライブ ${liveId} がライブ履歴に無い`); });
      const target = event.target ?? null;
      if (!target) return;
      if (target.songId && !songIds.has(target.songId)) error("otd", file, at, `行き先の曲 ${target.songId} が songs.js に無い（押しても開けない）`);
      if (target.kind === "work" && !workIds.has(target.workId)) error("otd", file, at, `行き先の作品 ${target.workId} が discography.js に無い（押しても開けない）`);
      if (target.liveId && !liveById.has(target.liveId)) error("otd", file, at, `行き先のライブ ${target.liveId} がライブ履歴に無い（押しても開けない）`);
      if (target.memberId && !memberIds.has(target.memberId)) error("otd", file, at, `行き先のメンバー ${target.memberId} が members.js に無い（押しても開けない）`);
    });
  }

  // 4. 雑誌・テレビ・ラジオ・CM：同じ回の重なり（全部の項目が同じ＝数が2重になる）と、同じ公式の出典を2件が使っている所
  function checkMedia() {
    const lists = [
      { file: "js/data/magazines.js", name: "MAGAZINE_RECORDS", rows: src.magazines, label: "雑誌", key: (row) => [row.date, row.magazine, row.issue ?? "", row.form ?? "", sortedKey(row.memberIds)].join("|"), urls: (row) => row.officialUrls ?? [] },
      { file: "js/data/tvVariety.js", name: "TV_VARIETY_RECORDS", rows: src.tvVariety, label: "バラエティ・ラジオ", key: (row) => [row.date, row.program, row.time ?? "", row.station ?? "", sortedKey(row.memberIds)].join("|"), urls: (row) => row.officialUrls ?? [] },
      { file: "js/data/commercials.js", name: "COMMERCIALS", rows: src.commercials, label: "CM", key: (row) => [row.brand ?? "", row.title ?? "", row.date ?? "", sortedKey(row.memberIds ?? (row.memberId ? [row.memberId] : []))].join("|"), urls: () => [] },
    ];
    lists.forEach(({ file, name, rows, label, key, urls }) => {
      const byKey = new Map();
      const byUrl = new Map();
      rows.forEach((row, index) => {
        const at = `${name}[${index}]（${row.id ?? row.date}）`;
        const rowKey = key(row);
        const sameRow = byKey.get(rowKey);
        if (sameRow !== undefined) {
          // 出典まで同じ（または両方とも出典が無い）なら、同じ回を2回書いたもの。出典が違えば、同じ号の別の記事などがありうるので確かめる候補
          const sameSource = sortedKey(urls(rows[sameRow])) === sortedKey(urls(row));
          if (sameSource) error("media", file, at, `${label}の同じ回（${rowKey.split("|").filter(Boolean).slice(0, 3).join("・")}）を ${sameRow + 1}件目と2回書いている（出演の数が2重に数えられる）`);
          else warn("media", file, at, `${label}の ${sameRow + 1}件目と、日付・名前・メンバーが同じ（出典は違う。同じ号の別の記事なら、そのままでよい）`);
        } else byKey.set(rowKey, index);
        urls(row).forEach((url) => {
          if (byUrl.has(url) && byUrl.get(url) !== index) warn("media", file, at, `公式の出典 ${url} を ${byUrl.get(url) + 1}件目も使っている（同じ回の重なりでないか確かめる）`);
          else byUrl.set(url, index);
        });
      });
    });
    // 音楽番組（tvAppearances.js）には id が無いので、日付・番組・局・放送の種類で比べる（再放送・別の地域の放送がありうるので warn）
    const seen = new Map();
    src.tvMusic.forEach((row, index) => {
      const rowKey = [row.date, row.program, row.station ?? "", row.broadcastType ?? ""].join("|");
      if (seen.has(rowKey)) warn("media", "js/data/tvAppearances.js", `TV_APPEARANCE_RECORDS[${index}]（${row.date}）`, `音楽番組の ${seen.get(rowKey) + 1}件目と、日付・番組・局・放送の種類が同じ（同じ放送を2回書いていないか確かめる）`);
      else seen.set(rowKey, index);
    });
  }

  // 5. id の重なり（並びの中のすべてが id を持つ並び。どの深さでも）
  function checkIdsEverywhere(modules) {
    modules.forEach(([fileName, exports]) => {
      Object.entries(exports).forEach(([exportName, value]) => walkArrays(value, `${exportName}`, (list, at) => {
        if (list.length < 2 || !list.every((item) => item && typeof item === "object" && !Array.isArray(item) && typeof item.id === "string")) return;
        const seen = new Map();
        list.forEach((item, index) => {
          if (seen.has(item.id)) error("id", `js/data/${fileName}`, `${at}[${index}]`, `id「${item.id}」が同じ並びの ${seen.get(item.id) + 1}件目と重なっている（画面・質問AI で片方しか出ない・別のものを開く）`);
          else seen.set(item.id, index);
        });
      }));
    });
  }

  // 6. 曲・メンバー・ライブの参照（checks.mjs の checkOtherReferences が見ていないデータ）
  function checkRefsEverywhere(modules) {
    const kinds = {
      songId: "song", songIds: "song", memberId: "member", memberIds: "member", relatedMemberIds: "member", footageMemberIds: "member", liveId: "live", liveIds: "live",
    };
    modules.forEach(([fileName, exports]) => {
      Object.entries(exports).forEach(([exportName, value]) => {
        if (REFS_CHECKED_BY_DATA_CHECK.includes(exportName)) return;
        walkKeys(value, exportName, (key, val, at) => {
          const kind = kinds[key];
          if (!kind) return;
          [].concat(val ?? []).forEach((id) => {
            if (typeof id !== "string" || !id) return;
            if (kind === "song" && !songIds.has(id) && !collabIds.has(id)) error("ref", `js/data/${fileName}`, at, `曲 ID ${id} が songs.js に無い（姉妹グループとの合同曲でもない）`);
            if (kind === "member" && !memberIds.has(id)) error("ref", `js/data/${fileName}`, at, `メンバー ID ${id} が members.js に無い`);
            if (kind === "live" && !liveById.has(id)) error("ref", `js/data/${fileName}`, at, `ライブ ID ${id} がライブ履歴（liveHistory.js）に無い`);
          });
        });
      });
    });
  }

  // 7. 日付：YYYY-MM-DD の形なのに暦に無い日・崩れた形（2026-12-1・2026/12/01）・開始より前の終了
  //    年だけ・年月だけ（例 "2019"・"2019-04"）は、わざと日を書いていないデータがあるので見ない
  function checkDatesEverywhere(modules) {
    const fullShape = /^\d{4}-\d{2}-\d{2}$/;
    const looseShape = /^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}$/;
    modules.forEach(([fileName, exports]) => {
      Object.entries(exports).forEach(([exportName, value]) => {
        walkKeys(value, exportName, (key, val, at, parent) => {
          if (typeof val === "string" && DATE_KEY.test(key)) {
            if (fullShape.test(val) && !isExactDate(val)) error("date", `js/data/${fileName}`, `${at}.${key}`, `あり得ない日付「${val}」（暦に無い日。今日は何の日・カレンダー・並びから黙って消える）`);
            else if (!fullShape.test(val) && looseShape.test(val)) error("date", `js/data/${fileName}`, `${at}.${key}`, `日付「${val}」の形が YYYY-MM-DD ではない（0 を付けて YYYY-MM-DD で書く）`);
          }
          if (key === "endDate" && typeof val === "string" && typeof parent?.startDate === "string" && isExactDate(val) && isExactDate(parent.startDate) && val < parent.startDate) {
            error("date", `js/data/${fileName}`, at, `終了日 ${val} が開始日 ${parent.startDate} より前`);
          }
        });
      });
    });
  }

  // 8. リンク
  function checkLinksEverywhere(modules) {
    const httpByFile = new Map();
    modules.forEach(([fileName, exports]) => {
      const file = `js/data/${fileName}`;
      Object.entries(exports).forEach(([exportName, value]) => {
        walkKeys(value, exportName, (key, val, at) => {
          if (!URL_KEY.test(key)) return;
          const urls = typeof val === "string" ? [val] : Array.isArray(val) && val.every((item) => typeof item === "string") ? val : null;
          if (!urls) return;
          urls.forEach((url) => checkUrl(file, `${at}.${key}`, url));
          if (Array.isArray(val)) {
            const dup = val.find((url, index) => val.indexOf(url) !== index);
            if (dup) warn("link", file, `${at}.${key}`, `同じリンク ${dup} が同じ項目に2回ある（1つでよい。画面に出す項目なら同じリンクが2つ並ぶ）`);
          }
        });
        // { url, label } の並び（links・sources）の中の重複。ほかの並び（例：映像作品の版 editions）は、同じ公式ページを指してよい
        walkArrays(value, exportName, (list, at) => {
          if (!/\.(?:links|sources)$/.test(at)) return;
          const urls = list.map((item) => (item && typeof item === "object" && typeof item.url === "string" ? item.url : null)).filter(Boolean);
          const dup = urls.find((url, index) => urls.indexOf(url) !== index);
          if (dup && urls.length === list.length) warn("link", file, at, `同じリンク ${dup} が同じ並びに2回ある（1つでよい）`);
        });
      });
    });
    httpByFile.forEach((list, file) => info("link", file, "http", `http の URL が ${list.length}件（例 ${[...new Set(list)].slice(0, 2).join("・")}）。https が無い古いサイトはそのままでよい`));
    checkExpectedLinks();

    function checkUrl(file, at, url) {
      if (url === "") return warn("link", file, at, "リンクが空の文字（押しても何も開かない）");
      if (/^\s|\s$/.test(url)) warn("link", file, at, `リンクの前後に空白がある「${url}」`);
      const trimmed = url.trim();
      if (/^https?:\/\//i.test(trimmed)) {
        let parsed = null;
        try {
          parsed = new URL(trimmed);
        } catch {
          parsed = null;
        }
        if (!parsed || !parsed.hostname.includes(".")) return error("link", file, at, `リンク「${url}」が URL として読めない（押しても開けない）`);
        if (/\s/.test(trimmed)) warn("link", file, at, `リンクの途中に空白がある「${url}」`);
        if (parsed.protocol === "http:") {
          if (hostMatches(parsed.hostname, HTTPS_HOSTS)) warn("link", file, at, `${parsed.hostname} は https で開けるのに http で書いてある：${url}`);
          else httpByFile.set(file, [...(httpByFile.get(file) ?? []), trimmed]);
        }
        return undefined;
      }
      // http(s) 以外の決まった形（javascript: など）や、https:// の抜けたドメインは開けない（危ない）。アプリの中のページ（guide-data-pack.html など）はよい
      if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) return error("link", file, at, `リンク「${url}」が http・https ではない（開けない・危ない形）`);
      if (/^www\.|^[\w-]+\.(?:jp|com|net|org|co\.jp|me)(?:\/|$)/i.test(trimmed)) return error("link", file, at, `リンク「${url}」に https:// が無い（アプリの中のページとして開いてしまう）`);
      return undefined;
    }
  }

  // あるはずの出典が空（公式の記録・出演の記録には、出典の URL を書く決まり）
  function checkExpectedLinks() {
    src.magazines.forEach((row, index) => {
      if (!(row.officialUrls?.length > 0) && !(row.publisherUrls?.length > 0)) warn("link", "js/data/magazines.js", `MAGAZINE_RECORDS[${index}]（${row.id}）`, "雑誌の記録に出典（officialUrls・publisherUrls）が1つも無い");
    });
    src.tvVariety.forEach((row, index) => {
      if (!(row.officialUrls?.length > 0) && !(row.programUrls?.length > 0)) warn("link", "js/data/tvVariety.js", `TV_VARIETY_RECORDS[${index}]（${row.id}）`, "出演の記録に出典（officialUrls・programUrls）が1つも無い");
    });
    src.tvMusic.forEach((row, index) => {
      if (row.publish && !(row.sources?.length > 0)) warn("link", "js/data/tvAppearances.js", `TV_APPEARANCE_RECORDS[${index}]（${row.date}）`, "公開する音楽番組の記録に出典（sources）が無い");
    });
    src.commercials.forEach((row, index) => {
      if (!(row.sourceUrls?.length > 0) && !(row.links?.length > 0)) warn("link", "js/data/commercials.js", `COMMERCIALS[${index}]（${row.id}）`, "CM の記録に出典（sourceUrls・links）が1つも無い");
    });
  }
}

// 値の木をたどって、配列を1つずつ渡す（at は「名前[番号].項目」の形の場所）
function walkArrays(value, at, visit) {
  if (Array.isArray(value)) {
    visit(value, at);
    value.forEach((item, index) => walkArrays(item, `${at}[${index}]`, visit));
  } else if (value && typeof value === "object") {
    Object.entries(value).forEach(([key, item]) => walkArrays(item, `${at}.${key}`, visit));
  }
}

// 値の木をたどって、キーと値（と持ち主のオブジェクト）を1つずつ渡す
function walkKeys(value, at, visit) {
  if (Array.isArray(value)) value.forEach((item, index) => walkKeys(item, `${at}[${index}]`, visit));
  else if (value && typeof value === "object") {
    Object.entries(value).forEach(([key, item]) => {
      visit(key, item, at, value);
      if (item && typeof item === "object") walkKeys(item, `${at}.${key}`, visit);
    });
  }
}
