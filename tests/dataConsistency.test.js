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
import { assertEqual } from "./test-utils.js";

const videoIdOf = (url) => /(?:v=|youtu\.be\/)([\w-]{11})/.exec(String(url ?? ""))?.[1] ?? null;
const newsNumbers = (value) => [...JSON.stringify(value).matchAll(/news\/detail\/(\d+)/g)].map((match) => match[1]);

// 分かっている例外（2026-12-05 の点検で見つけた。データの担当・本人が直すか決める）：
// ライブ履歴のツアーの1件が「ファイナル（または初日）だけ」の日付で、ツアーのほかの公演のセットリストがその範囲の外にある
export const KNOWN_SETLIST_DATE_EXCEPTIONS = Object.freeze([
  "perf-nationwide-tour-2022", // ライブ履歴は初日 2022-04-03 だけ（終わりの日が無い）。セットリストは 4/30 の東京公演
  "perf-arena-tour-2025-saitama-night", // ライブ履歴はファイナル 5/5〜6 だけ。セットリストは 2/2 のさいたま公演
  "perf-arena-tour-2025-ariake-day2", // 同じツアーの追加公演 7/13（有明）
]);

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
}
