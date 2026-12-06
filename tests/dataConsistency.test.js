// 同じ情報を複数の図鑑に持っている所の食い違いの点検（2026-12-05 v438 新設・自動更新の担当「情報の一元管理」の第1段）。
// データは書き換えない。食い違いが新しく増えたら落ちる（今ある分は理由つきで「分かっている例外」に書く。直したらここから消す）
import { SONGS } from "../js/data/songs.js";
import { SEICHI_MV_LEDGER } from "../js/data/seichiMvLedger.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { SETLIST_PERFORMANCES } from "../js/data/setlists.js";
import { HISTORY_EVENTS } from "../js/data/historyEvents.js";
import { ANNIVERSARY_EVENTS } from "../js/data/anniversaryHistory.js";
import { COMMERCIALS } from "../js/data/commercials.js";
import { MEMBER_ACTIVITIES } from "../js/data/memberActivities.js";
import { listMemberSoloConcerts } from "../js/liveSetlistStats.js";
import { assertEqual } from "./test-utils.js";

const videoIdOf = (url) => /(?:v=|youtu\.be\/)([\w-]{11})/.exec(String(url ?? ""))?.[1] ?? null;
const newsNumbers = (value) => [...JSON.stringify(value).matchAll(/news\/detail\/(\d+)/g)].map((match) => match[1]);

// 分かっている例外（2026-12-05 の点検で見つけた3件は、2026-12-06 v439 で公式の日程を確かめて直した）：
//  - perf-nationwide-tour-2022（4/30 東京）：ライブ履歴に最終日 5/21 を足した（公式 NEWS 4971）
//  - perf-arena-tour-2025-saitama-night（2/2）・perf-arena-tour-2025-ariake-day2（7/13）：
//    ライブ履歴を初日 2/2〜追加公演 7/13 にした（公式のツアー特設ページ specialsite_tour2025）
// 新しい例外が見つかったら、理由と一緒にここへ足す（直したら消す）。
export const KNOWN_SETLIST_DATE_EXCEPTIONS = Object.freeze([]);

export async function runDataConsistencyTests() {
  // 1. MV：曲（songs.js の youtubeUrl）と MV の台帳（seichiMvLedger.js の videoUrl）で、同じ曲の動画が違わない
  const mvMismatch = SEICHI_MV_LEDGER.filter((row) => {
    const song = SONGS.find((entry) => entry.id === row.songId);
    const a = videoIdOf(song?.youtubeUrl);
    const b = videoIdOf(row.videoUrl);
    return a && b && a !== b;
  }).map((row) => row.songId);
  assertEqual(mvMismatch, [], "一元管理の点検：同じ曲の MV の動画が、曲の一覧と MV の台帳で違わない");

  // 2. セットリスト：つながっているライブ（liveId）があり、日付がそのライブの範囲（開始〜終了・会場の日）に入る
  const lives = new Map(LIVE_EVENTS.map((event) => [event.id, event]));
  const missingLive = SETLIST_PERFORMANCES.filter((performance) => performance.liveId && !lives.has(performance.liveId)).map((performance) => performance.id);
  const outOfRange = SETLIST_PERFORMANCES.filter((performance) => {
    const live = lives.get(performance.liveId);
    if (!live || !performance.date) return false;
    const venueDates = new Set((live.venues ?? []).map((venue) => venue.date));
    return !(performance.date >= live.startDate && performance.date <= (live.endDate ?? live.startDate)) && !venueDates.has(performance.date);
  }).map((performance) => performance.id);
  assertEqual([missingLive, outOfRange.filter((id) => !KNOWN_SETLIST_DATE_EXCEPTIONS.includes(id))], [[], []], "一元管理の点検：セットリストのライブがライブ履歴にあり、日付が範囲に入る（分かっている例外を除く）");
  assertEqual(KNOWN_SETLIST_DATE_EXCEPTIONS.filter((id) => !outOfRange.includes(id)), [], "一元管理の点検：直った例外は、例外の一覧から消す");

  // 3. 年表・周年・ライブ履歴：同じ公式 NEWS を出典にしている出来事の日付が違わない
  //    【v438 統合】1つのお知らせが2つの出来事の出典になることがある（例：紅白の「初出場決定」11-13 と「出演」12-31 は同じ NEWS 12408）。
  //    そのため、お知らせごとに日付の集まりで比べ、1つも共通の日付が無いときだけ食い違いとする
  const datesByNews = (list, dateOf) => {
    const map = new Map();
    list.forEach((entry) =>
      newsNumbers(entry).forEach((number) => {
        if (!map.has(number)) map.set(number, []);
        map.get(number).push({ id: entry.id ?? entry.title, date: dateOf(entry) });
      }),
    );
    return map;
  };
  const anniversary = datesByNews(ANNIVERSARY_EVENTS, (entry) => entry.date);
  const conflicts = [];
  for (const [label, map] of [["年表", datesByNews(HISTORY_EVENTS, (entry) => entry.date)], ["ライブ履歴", datesByNews(LIVE_EVENTS, (entry) => entry.startDate)]]) {
    for (const [number, entries] of map) {
      const others = anniversary.get(number);
      if (!others) continue;
      const otherDates = new Set(others.map((other) => other.date));
      if (!entries.some((entry) => otherDates.has(entry.date))) {
        conflicts.push(`${label} ${entries.map((entry) => `${entry.id}（${entry.date}）`).join("・")}と周年 ${others.map((other) => `${other.id}（${other.date}）`).join("・")}：news ${number}`);
      }
    }
  }
  assertEqual(conflicts, [], "一元管理の点検：年表・ライブ履歴と周年で、同じ公式のお知らせの出来事の日付が違わない");

  // 4. CM・広告（commercials.js）と個人の活動（memberActivities.js）：同じ公式のお知らせを2か所に登録しない（CM は commercials.js の1件を個人ページが参照する）
  const cmNumbers = new Set(COMMERCIALS.flatMap((entry) => newsNumbers(entry)));
  const doubled = MEMBER_ACTIVITIES.filter((activity) => newsNumbers(activity).some((number) => cmNumbers.has(number))).map((activity) => activity.id);
  assertEqual(doubled, [], "一元管理の点検：CM・広告と個人の活動に、同じ公式のお知らせを二重に登録しない");

  // 5. 【2026-12-06 v439】メンバーのソロ公演：個人の活動（soloConcert）の1か所だけに書き、ライブ履歴（＝LOVE の公演）には書かない。
  //    1回きりの公演（SINGLE）で、公式（equal-love.jp）の出典と会場がある
  const soloActivities = MEMBER_ACTIVITIES.filter((activity) => activity.soloConcert);
  assertEqual(soloActivities.map((activity) => activity.id).sort(), ["morohashi-1st-solo-concert-2023", "morohashi-2nd-solo-concert-2026"], "ソロ公演：公式で確かめた2件（諸橋沙夏 1st・2nd）");
  assertEqual(
    soloActivities.filter((activity) => activity.status !== "single" || activity.startDate !== activity.endDate || !activity.soloConcert.venue || !(activity.sourceUrls ?? []).some((url) => url.startsWith("https://equal-love.jp/"))).map((activity) => activity.id),
    [],
    "ソロ公演：1回きり（single）・会場あり・公式の出典あり",
  );
  const soloDates = new Set(soloActivities.map((activity) => activity.startDate));
  const soloInLiveHistory = LIVE_EVENTS.filter((event) => soloDates.has(event.startDate) || /ソロ|Solo/i.test(event.title)).map((event) => event.id);
  assertEqual(soloInLiveHistory, [], "ソロ公演：ライブ履歴（＝LOVE の公演）に二重に登録しない");
  const listed = listMemberSoloConcerts({ today: "2026-12-06" });
  assertEqual(listed.map((concert) => [concert.date, concert.memberName, concert.venue, concert.upcoming]), [["2026-11-14", "諸橋沙夏", "さいたま市文化センター 大ホール", false], ["2023-09-14", "諸橋沙夏", "品川プリンスホテル ステラボール", false]], "ソロ公演：ライブのページ用の一覧（新しい順・メンバー名・会場）");
  assertEqual(listMemberSoloConcerts({ today: "2026-11-01" })[0].upcoming, true, "ソロ公演：開催日より前は「開催予定」");

  // 6. 【2026-12-06 v439】セットリストの例外3件を直したツアー：ライブ履歴の範囲が公式の日程（初日〜最終日）と同じ
  const tourRange = (id) => { const live = LIVE_EVENTS.find((event) => event.id === id); return [live.startDate, live.endDate]; };
  assertEqual([tourRange("live-nationwide-tour-2022"), tourRange("live-arena-tour-2025")], [["2022-04-03", "2022-05-21"], ["2025-02-02", "2025-07-13"]], "ライブ履歴：全国ツアー2022（公式 NEWS 4971）・ARENA TOUR 2025（公式の特設ページ）の初日〜最終日");
  const anniversaryRange = (id) => { const entry = ANNIVERSARY_EVENTS.find((event) => event.id === id); return [entry.date, entry.endDate]; };
  assertEqual([anniversaryRange("anv-2022-nationwide-tour"), anniversaryRange("anv-2025-timeless-tales")], [tourRange("live-nationwide-tour-2022"), tourRange("live-arena-tour-2025")], "周年ヒストリーとライブ履歴のツアーの期間が同じ");

  // 7. 【2026-12-06 v439】周年ヒストリーの公演（category: concert）は、ライブ履歴の公演とつながる（つながる先がある）。
  //    つながらないのは、ライブ履歴の範囲（代表的な単独ライブ・ツアー）の外のものだけ（理由つき）
  const NOT_IN_LIVE_HISTORY = ["anv-2018-1st-anniv-event", "anv-2019-shanghai"]; // 1周年記念イベント（コンサートではない）・海外のイベント出演
  const liveIds = new Set(LIVE_EVENTS.map((event) => event.id));
  const unlinkedConcerts = ANNIVERSARY_EVENTS.filter((entry) => entry.category === "concert" && !NOT_IN_LIVE_HISTORY.includes(entry.id) && !liveIds.has(entry.related?.liveHistoryId)).map((entry) => entry.id);
  assertEqual(unlinkedConcerts, [], "一元管理の点検：周年ヒストリーの公演はライブ履歴にある（初期の3公演を足した）");
  // 8周年ツアーは、ライブ履歴は本人の指示で会場ごとのカード（IGアリーナ・横浜スタジアム）だけ。ツアーの開幕（9/6 広島）は IGアリーナのカードへつないでいる
  const PART_OF_TOUR = ["anv-2025-8th-tour-start"];
  const linkedDates = ANNIVERSARY_EVENTS.filter((entry) => !PART_OF_TOUR.includes(entry.id) && liveIds.has(entry.related?.liveHistoryId) && entry.category === "concert").filter((entry) => {
    const live = LIVE_EVENTS.find((event) => event.id === entry.related.liveHistoryId);
    return !(entry.date >= live.startDate && entry.date <= (live.endDate ?? live.startDate));
  }).map((entry) => entry.id);
  assertEqual(linkedDates, [], "一元管理の点検：周年ヒストリーの公演の日付が、つながるライブ履歴の期間に入る");
}
