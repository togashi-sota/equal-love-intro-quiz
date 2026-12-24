// 公式情報の「反映漏れ」を見つける点検（2026-12-23 v461 auto10 新設）。tools/data-check/checks.mjs（ファイルどうしの食い違い）に無いものだけを足す。
//
// 【見つけるもの】
//   1. tv-music-missing   … カレンダー（公式 SCHEDULE）にある、放送日を過ぎた音楽番組の回が、音楽番組の記録（tvAppearances.js）に無い
//   2. news-not-counted   … 図鑑のデータに書いた公式 NEWS の番号のうち、毎日の候補探し（find-candidates.mjs）が「登録済み」と数えない番号
//                            （そのお知らせが候補に出ると、図鑑に入れたのに「未確認」のまま残り、人が判断をもう一度書くことになる）
//   3. decision-not-found … 人の判断（data/review/decisions.json）で registered（図鑑に登録した）にしたのに、図鑑のデータに見当たらない
//   4. show-not-linked    … 公式動画図鑑の公演（OFFICIAL_VIDEO_SHOWS）に liveId が無いのに、ライブ履歴に同じ名前の公演がある（入口がつながらない）
//   5. held-no-record     … 開催済み（held）の公演なのに、セトリにも公式動画図鑑にも1件も無い（反映の候補。急がない）
//   6. milestone-live     … MV メモリアルのライブ映像の節目が、公式動画図鑑のその曲のライブ映像を指していない
// 【決まり】
//   ・データは読むだけ。DOM・通信・端末の保存場所に触れない（node と tests.html の両方から import できる）。
//   ・level：error（直す。テストが落ちる）／warn（人が確かめる候補）／info（参考の数）。候補（warn・info）は勝手に直さない。
//   ・日付は日本時間の YYYY-MM-DD で比べる。
import { SONGS } from "../../js/data/songs.js";
import { LIVE_EVENTS } from "../../js/data/liveHistory.js";
import { SETLIST_PERFORMANCES, LIVE_VIDEO_PRODUCTS } from "../../js/data/setlists.js";
import { TV_APPEARANCE_RECORDS } from "../../js/data/tvAppearances.js";
import { TV_SERIES } from "../../js/tvAppearanceModel.js";
import { OFFICIAL_VIDEOS, OFFICIAL_VIDEO_SHOWS } from "../../js/data/officialVideos.js";
import { MV_MILESTONES } from "../../js/data/mvMilestones.js";
import { COMMERCIALS } from "../../js/data/commercials.js";
import { MEMBER_ACTIVITIES } from "../../js/data/memberActivities.js";
import { GROUP_ACTIVITIES } from "../../js/data/groupActivities.js";
import { GOODS_ITEMS } from "../../js/data/goods.js";
import { STAGE_PRODUCTIONS, VOICE_APPEARANCES } from "../../js/data/memberStageVoice.js";
import { HISTORY_EVENTS } from "../../js/data/historyEvents.js";
import { ANNIVERSARY_EVENTS } from "../../js/data/anniversaryHistory.js";
import { DISCOGRAPHY } from "../../js/data/discography.js";
import { MEMBERS } from "../../js/data/members.js";
import { MEMBER_PROFILES } from "../../js/data/memberProfiles.js";
import { GROUP_INFO } from "../../js/data/groupInfo.js";
import * as GROUP_HISTORY from "../../js/data/groupHistory.js";
import * as LIVE_GUIDE from "../../js/data/liveGuideContent.js";
import { SEICHI_SPOTS } from "../../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../../js/data/seichiAppearances.js";
import { fromStoredCalendarData } from "../../js/calendarCore.js";
import { collectRegisteredNewsNumbers } from "../../scripts/candidates/candidatesCore.mjs";
import { looseTitleKey } from "./checks.mjs";

// 毎日の候補探し（scripts/candidates/find-candidates.mjs）が「登録済み」と数えるデータ（同じ並び。変えたら両方を直す）
export const DAILY_REGISTERED_SOURCES = Object.freeze({
  COMMERCIALS, MEMBER_ACTIVITIES, GROUP_ACTIVITIES, GOODS_ITEMS,
  LIVE_EVENTS, SETLIST_PERFORMANCES, LIVE_VIDEO_PRODUCTS, STAGE_PRODUCTIONS, VOICE_APPEARANCES,
  TV_APPEARANCE_RECORDS, HISTORY_EVENTS, ANNIVERSARY_EVENTS, DISCOGRAPHY,
});
// 公式 NEWS の番号を書いているが、上に入っていないデータ（2026-12-23 に js/data を数えた結果）
export const OTHER_NEWS_SOURCES = Object.freeze({
  MEMBERS, MEMBER_PROFILES, GROUP_INFO, GROUP_HISTORY, LIVE_GUIDE, SEICHI_SPOTS, SEICHI_APPEARANCES,
});

// 【v463 info11】初めて出る年末の大きな音楽番組（例：歌合戦・レコード大賞・年間ミュージックアワード）も、記録の漏れの点検に入れる言葉
const MUSIC_SPECIAL_WORDS = /歌謡祭|音楽祭|歌合戦|レコード大賞|ミュージックアワード|MUSIC AWARDS?|音楽の日|THE MUSIC DAY|ミュージックフェス/i;
const japanToday = () => new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
const youtubeIdOf = (url) => /[?&]v=([\w-]{11})/.exec(String(url ?? ""))?.[1] ?? null;

// options.today：YYYY-MM-DD（省略時は日本の今日）
// options.calendar：カレンダーのデータ（data/calendar/official-schedule-seed.json・公開中の data/official-schedule.json の JSON）
// options.decisions：data/review/decisions.json の JSON
export function runPropagationChecks(options = {}) {
  const today = options.today ?? japanToday();
  const findings = [];
  const add = (level, area, id, message) => findings.push({ level, area, id, message });

  if (options.calendar) checkTvMusic(options.calendar);
  checkNewsCounted();
  if (options.decisions) checkDecisions(options.decisions);
  checkShowLinks();
  checkHeldRecords();
  checkMilestoneLive();

  return {
    today,
    findings,
    errors: findings.filter((finding) => finding.level === "error"),
    warnings: findings.filter((finding) => finding.level === "warn"),
    infos: findings.filter((finding) => finding.level === "info"),
  };

  // 1. 放送日を過ぎた音楽番組の回（カレンダーにある）が、音楽番組の記録に無い
  //    対象：＝LOVE（グループ）の回・音楽番組の名前（TV_SERIES の決まった番組）に当たるもの・記録の最後の日より後〜昨日まで
  //    （記録の最後より前の回は、作り直しのときに確かめて入れなかった回＝本人の判断の可能性があるので出さない）
  function checkTvMusic(calendarJson) {
    let calendar = null;
    try {
      calendar = fromStoredCalendarData(calendarJson);
    } catch (error) {
      calendar = null;
    }
    if (!calendar?.events) return add("warn", "tv-music-missing", "calendar", "カレンダーのデータが読めないので、音楽番組の点検はしていない");
    const lastRecorded = TV_APPEARANCE_RECORDS.map((record) => record.date).sort().at(-1) ?? "0000-00-00";
    const recordedDates = new Set(TV_APPEARANCE_RECORDS.map((record) => record.date));
    // 【v463 info11】大きなシリーズ（TV_SERIES）だけだと、前にも出た音楽番組（例：Venue101・バズリズム02 以外の番組）の回を見落とした
    // （2026-12-12 の Venue101 が点検に出なかった）。記録にある番組の名前（5文字以上の部分）が題に入る回も音楽番組として見る
    const recordedPrograms = recordedMusicProgramNames();
    calendar.events.forEach((event) => {
      const date = event.dates?.[0];
      if (event.category !== "tv" || event.scope !== "group" || !date) return;
      if (!(date > lastRecorded && date < today)) return;
      const title = String(event.title ?? "").normalize("NFKC");
      const series = TV_SERIES.find((entry) => entry.pattern.test(event.title ?? "")) ?? recordedPrograms.find((name) => title.includes(name)) ?? (MUSIC_SPECIAL_WORDS.test(title) ? "special" : null);
      if (!series || recordedDates.has(date)) return;
      add("warn", "tv-music-missing", `schedule-${event.sourceId}`, `${date}「${String(event.title).slice(0, 60)}」が音楽番組の記録（tvAppearances.js）に無い。放送されたか・披露した曲を公式の告知で確かめ、build_tv.py の入力に足して作り直す`);
    });
  }

  // 記録にある音楽番組の名前（「第○回」を除き、括弧・回の番号・年より前の部分。短すぎる名前〈「STAR」「@JAM」など〉は、ほかの番組に当たりやすいので使わない）
  function recordedMusicProgramNames() {
    const names = TV_APPEARANCE_RECORDS.map((record) => String(record.program ?? "").normalize("NFKC").replace(/^第\d+回\s*/, "").split(/[（(「『]| #|\s?\d{4}/)[0].trim());
    return [...new Set(names)].filter((name) => name.length >= 5);
  }

  // 2. 図鑑に書いた NEWS の番号のうち、毎日の候補探しが「登録済み」と数えないもの
  function checkNewsCounted() {
    const counted = collectRegisteredNewsNumbers(Object.values(DAILY_REGISTERED_SOURCES));
    Object.entries(OTHER_NEWS_SOURCES).forEach(([name, value]) => {
      const numbers = [...collectRegisteredNewsNumbers([value])].filter((number) => !counted.has(number));
      if (numbers.length) add("info", "news-not-counted", name, `NEWS ${numbers.length}件（例 ${numbers.slice(0, 3).join("・")}）は、毎日の候補探しで「登録済み」と数えない。この番号のお知らせが候補に出ると、入れたのに未確認のまま残る`);
    });
  }

  // 3. registered と書いたのに、図鑑のデータに見当たらない（入れ忘れ・印の写し違い）
  function checkDecisions(decisionsJson) {
    const list = Array.isArray(decisionsJson?.decisions) ? decisionsJson.decisions : [];
    const allNumbers = collectRegisteredNewsNumbers([...Object.values(DAILY_REGISTERED_SOURCES), ...Object.values(OTHER_NEWS_SOURCES)]);
    const knownVideoIds = new Set([...SONGS.map((song) => youtubeIdOf(song.youtubeUrl)), ...OFFICIAL_VIDEOS.map((video) => video.id)].filter(Boolean));
    list.forEach((entry, index) => {
      if (entry?.state !== "registered" || typeof entry.key !== "string") return;
      const [type, value] = [entry.key.split(":")[0], entry.key.slice(entry.key.indexOf(":") + 1)];
      if (type === "news" && !allNumbers.has(value)) add("warn", "decision-not-found", entry.key, `${index + 1}件目：registered なのに、NEWS ${value} の URL がどの図鑑のデータにも無い（出典の URL を書き忘れたか、印の写し違い）`);
      if (type === "mv" && !knownVideoIds.has(value)) add("warn", "decision-not-found", entry.key, `${index + 1}件目：registered なのに、動画 ${value} が songs.js の youtubeUrl にも公式動画図鑑にも無い`);
    });
  }

  // 4. 公式動画図鑑の公演に liveId が無いのに、ライブ履歴に同じ名前（表記の差を除く）の公演がある
  function checkShowLinks() {
    const linked = new Set(Object.values(OFFICIAL_VIDEO_SHOWS).map((show) => show.liveId).filter(Boolean));
    Object.entries(OFFICIAL_VIDEO_SHOWS).forEach(([key, show]) => {
      if (show.liveId) return;
      const showKey = looseTitleKey(show.name);
      const same = LIVE_EVENTS.find((event) => !linked.has(event.id) && looseTitleKey(event.title) === showKey && String(event.startDate ?? "").startsWith(String(show.year)));
      if (same) add("warn", "show-not-linked", key, `公式動画図鑑の公演「${show.name}」に liveId が無い。ライブ履歴の ${same.id} と同じ公演なら liveId を書く（ライブ履歴からその公演の映像へ進めるようになる）`);
    });
  }

  // 5. 開催済みなのに、セトリにも公式動画図鑑にも無い公演（参考の数。セトリは確かめた公演だけの決まりなので error にしない）
  function checkHeldRecords() {
    const setlistLives = new Set(SETLIST_PERFORMANCES.map((performance) => performance.liveId).filter(Boolean));
    const videoLives = new Set(Object.values(OFFICIAL_VIDEO_SHOWS).map((show) => show.liveId).filter(Boolean));
    const lonely = LIVE_EVENTS.filter((event) => event.status === "held" && event.endDate < today && !setlistLives.has(event.id) && !videoLives.has(event.id));
    if (lonely.length) add("info", "held-no-record", "liveHistory", `開催済みでセトリも公式動画も無い公演 ${lonely.length}件：${lonely.map((event) => event.id).slice(0, 6).join("・")}${lonely.length > 6 ? " ほか" : ""}`);
  }

  // 6. ライブ映像の節目（kind: live）は、公式動画図鑑のその曲のライブ映像を指す
  function checkMilestoneLive() {
    MV_MILESTONES.filter((entry) => entry.kind === "live").forEach((entry) => {
      const video = OFFICIAL_VIDEOS.find((item) => item.id === entry.videoId);
      if (!video) add("error", "milestone-live", `${entry.songId}/${entry.views}`, `ライブ映像の節目の動画 ${entry.videoId} が公式動画図鑑（officialVideos.js）に無い（節目から動画を開けない）`);
      else if (!video.songIds.includes(entry.songId)) add("error", "milestone-live", `${entry.songId}/${entry.views}`, `ライブ映像の節目の動画 ${entry.videoId} が、図鑑では曲 ${entry.songId} の動画になっていない`);
    });
  }
}
