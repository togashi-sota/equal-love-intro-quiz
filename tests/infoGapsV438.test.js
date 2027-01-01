// 【2026-12-05 v438新設】公式情報の更新漏れの直し（⑤：はなまる！・野口衣織の映画・諸橋沙夏 2nd Solo・紅白の初出場、
// 東京ドームの公演名ほか）の回帰テスト。年表の「予定」の札（まだ行われていない出来事を実績にしない）も確かめる。
import { HISTORY_EVENTS, HISTORY_EVENT_STATUS, HISTORY_EVENT_TYPE } from "../js/data/historyEvents.js";
import { LIVE_EVENTS, LIVE_STATUS } from "../js/data/liveHistory.js";
import { MEMBER_ACTIVITIES, ACTIVITY_STATUS } from "../js/data/memberActivities.js";
import { ANNIVERSARY_EVENTS } from "../js/data/anniversaryHistory.js";
import { describeTimelineStatus, buildTimelineEntries } from "../js/discographyScreen.js";
import { getActivityStatusLabel, isCurrentActivity } from "../js/membersScreen.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-05";
// 【v474 data】年表の「予定のまま日付を過ぎていないか」は、データを最後に確かめた日で見る（紅白 12-31 は放送後に実績へ直した）
const DATA_CHECKED_DAY = "2027-01-01";

function activity(id) {
  return MEMBER_ACTIVITIES.find((entry) => entry.id === id) ?? null;
}

export function runInfoGapsV438Tests() {
  console.log("--- 公式情報の更新漏れの直し（v438） ---");

  // ===== A. 年表の状態（予定）の決まり =====
  assertEqual(Object.values(HISTORY_EVENT_STATUS), ["done", "scheduled"], "A: 年表の状態は「実際にあった」「予定」の2つ");
  assertEqual(HISTORY_EVENTS.every((event) => event.status === undefined || Object.values(HISTORY_EVENT_STATUS).includes(event.status)), true, "A: 年表の status は決まった値だけ（省略＝実際にあった）");
  // 開催・出演の日を過ぎたのに「予定」のままの出来事が無い（ライブ履歴の「開催予定のまま日程が過ぎた公演が無い」と同じ考え方。
  // このテストが落ちたら、公式の記録で確かめて status を外し、題の「（〜予定）」を直す）
  assertEqual(HISTORY_EVENTS.filter((event) => event.status === HISTORY_EVENT_STATUS.SCHEDULED && event.date < DATA_CHECKED_DAY).map((event) => event.title), [], "A: 予定のまま日付を過ぎた年表の出来事が無い（2027-01-01 時点）");
  assertEqual(HISTORY_EVENTS.filter((event) => event.date > DATA_CHECKED_DAY).every((event) => event.status === HISTORY_EVENT_STATUS.SCHEDULED), true, "A: これからの日付の出来事は、全部「予定」の印がある（実績として扱わない）");

  // ===== B. 紅白歌合戦：初出場決定（実績）と出演（予定）を分ける =====
  const decided = HISTORY_EVENTS.find((event) => event.date === "2026-11-13" && event.title.includes("紅白"));
  const performance = HISTORY_EVENTS.find((event) => event.date === "2026-12-31" && event.title.includes("紅白"));
  assertEqual([decided?.title, decided?.status, decided?.type, decided?.sourceUrls?.[0]], ["NHK紅白歌合戦 初出場決定", undefined, HISTORY_EVENT_TYPE.MILESTONE, "https://equal-love.jp/news/detail/12408"], "B: 2026-11-13「初出場決定」は実際にあった出来事（公式 NEWS 12408）");
  // 【v474 data】放送が終わり、放送当日の報道で出演を確かめたので、12-31 は実績（status なし）。出典に放送後の報道、音楽番組の記録と同じ出来事の印
  assertEqual([performance?.status, performance?.title, performance?.sourceUrls.includes("https://equal-love.jp/schedule/detail/12409"), performance?.sourceUrls.includes("https://mdpr.jp/music/detail/4903814"), performance?.tvAppearanceDate], [undefined, "NHK紅白歌合戦に初出場", true, true, "2026-12-31"], "B: 2026-12-31 の出演は放送後に実績へ直した（公式 SCHEDULE 12409・放送当日の報道）");
  assertEqual(HISTORY_EVENTS.filter((event) => event.title.includes("紅白") && event.status !== HISTORY_EVENT_STATUS.SCHEDULED).every((event) => !/予定/.test(event.title)), true, "B: 実績にした紅白の出来事の題に「予定」が残っていない");
  const anniversaryKouhaku = ANNIVERSARY_EVENTS.find((event) => event.id === "anv-2026-kouhaku-first-decided");
  assertEqual([anniversaryKouhaku?.date, anniversaryKouhaku?.status, anniversaryKouhaku?.title.includes("決定")], ["2026-11-13", "held", true], "B: 周年ヒストリーは「初出場決定」（11-13・決まったこと）だけ。12-31 の出演は入れていない");
  assertEqual(ANNIVERSARY_EVENTS.some((event) => event.date === "2026-12-31"), false, "B: 周年ヒストリーに 12-31 の紅白の出演は無い（年表と音楽番組の記録で持つ。「今日は何の日」は年表と音楽番組の節目を1件にまとめる）");

  // ===== C. 年表の画面：予定の札・凡例どおりの色 =====
  // 【v474 data】紅白は実績になったので、予定の札の決まりは放送前の形（見本）で確かめる
  const scheduledKouhaku = { ...performance, status: HISTORY_EVENT_STATUS.SCHEDULED, title: "NHK紅白歌合戦に初出場（出演予定）" };
  assertEqual(describeTimelineStatus(scheduledKouhaku, TODAY), { title: "NHK紅白歌合戦に初出場", badge: { text: "出演予定", className: "is-scheduled" } }, "C: 予定の出来事は題から「（出演予定）」を札に移す");
  assertEqual(describeTimelineStatus(performance, "2027-01-01"), { title: "NHK紅白歌合戦に初出場", badge: null }, "C: 放送後に実績へ直した紅白は札なし");
  assertEqual(describeTimelineStatus(scheduledKouhaku, "2027-01-01").badge, { text: "日程を過ぎました（出演の記録は確認待ち）", className: "is-overdue" }, "C: 日付を過ぎても実績にせず「記録は確認待ち」（v460 レビュー #5 で全画面の言い方を1つにした。文は js/releaseStatus.js の pastScheduleText）");
  assertEqual(describeTimelineStatus(decided, TODAY), { title: "NHK紅白歌合戦 初出場決定", badge: null }, "C: 実際にあった出来事は札なし");
  const dome = HISTORY_EVENTS.find((event) => event.date === "2027-01-19");
  assertEqual(describeTimelineStatus(dome, TODAY), { title: "初の東京ドーム公演", badge: { text: "開催予定", className: "is-scheduled" } }, "C: 東京ドームは「開催予定」の札");
  assertEqual(describeTimelineStatus({ date: "2027-03-01", title: "見本の出来事", status: HISTORY_EVENT_STATUS.SCHEDULED }, TODAY).badge.text, "予定", "C: 題に「（〜予定）」が無い予定の出来事は「予定」の札");
  const entries = buildTimelineEntries([], [], HISTORY_EVENTS, TODAY);
  assertEqual(entries.find((entry) => entry.date === "2027-01-19")?.badge?.text, "開催予定", "C: 年表のデータに札が付く（東京ドーム）");
  assertEqual(entries.find((entry) => entry.date === "2026-12-31")?.badge ?? null, null, "C: 実績にした紅白の行には札が付かない");
  assertEqual(entries.find((entry) => entry.date === "2017-08-05")?.typeClass, "type-live", "C: ライブの出来事は凡例どおり「初出演・初単独公演など」の色");
  assertEqual(entries.find((entry) => entry.date === "2022-09-25")?.typeClass, "type-anniversary", "C: 周年の出来事は凡例どおり「周年記念コンサート」の色");
  assertEqual(entries.find((entry) => entry.date === "2017-04-29")?.typeClass, "type-milestone", "C: 節目は今までどおり");

  // ===== D. 東京ドームの公式の公演名 =====
  const domeLive = LIVE_EVENTS.find((event) => event.id === "live-tokyo-dome-announced");
  assertEqual([domeLive.title, domeLive.status], ["＝LOVE in TOKYO DOME「全ては＝LOVE」", LIVE_STATUS.ANNOUNCED], "D: ライブ履歴の東京ドームは公式の公演名・開催予定のまま");
  assertEqual(domeLive.sourceUrls.includes("https://equal-love.jp/news/detail/12299"), true, "D: 公演名の出典（公式 NEWS 12299）");
  assertEqual(ANNIVERSARY_EVENTS.find((event) => event.id === "anv-2027-tokyo-dome")?.title.includes("全ては＝LOVE"), true, "D: 周年ヒストリーの東京ドームにも公演名");

  // ===== E. 個人の活動の状態（開始予定のまま日付を過ぎていた2件） =====
  const hanamaru = activity("oba-nack5-hanamaru");
  assertEqual([hanamaru.status, hanamaru.startDate, hanamaru.lastVerifiedDate], [ACTIVITY_STATUS.ONGOING, "2026-11-01", "2026-12-05"], "E: はなまる！は放送が始まった継続中の番組");
  assertEqual(["https://equal-love.jp/schedule/detail/12292", "https://equal-love.jp/schedule/detail/12309"].every((url) => hanamaru.sourceUrls.includes(url)), true, "E: はなまる！の出典に公式 SCHEDULE（初回・最新の放送）");
  assertEqual(getActivityStatusLabel(hanamaru, TODAY)?.text, "継続中", "E: はなまる！の札は「継続中」");
  const movie = activity("noguchi-movie-grotesqque");
  assertEqual([movie.status, movie.startDate, movie.endDate], [ACTIVITY_STATUS.PAST, "2026-11-06", "2026-11-06"], "E: 映画『GROTESQQQUE』は公開済み（過去の活動・終了日＝公開日）");
  assertEqual([getActivityStatusLabel(movie, TODAY)?.text, isCurrentActivity(movie, TODAY)], ["過去の活動", false], "E: 映画は「過去の活動」の札で、今の主な活動には出ない");
  assertEqual(MEMBER_ACTIVITIES.filter((entry) => entry.status === ACTIVITY_STATUS.UPCOMING && typeof entry.startDate === "string" && entry.startDate <= TODAY).map((entry) => entry.id), [], "E: 「開始予定」のまま開始日を過ぎた個人の活動が無い（2026-12-05 時点）");

  // ===== F. 諸橋沙夏 2nd Solo concert（個人の活動に1件。ライブ履歴には二重に入れない） =====
  const solo = activity("morohashi-2nd-solo-concert-2026");
  assertEqual([solo.status, solo.startDate, solo.lastVerifiedDate], [ACTIVITY_STATUS.SINGLE, "2026-11-14", "2026-12-05"], "F: 2nd Solo concert は単発（2026-11-14）");
  assertEqual(["開場16:00", "開演17:00", "約1,900人", "26曲"].every((text) => solo.description.includes(text)), true, "F: 開場・開演（公式 SCHEDULE）と開催の事実（ソニー・ミュージックレーベルズの発表）");
  assertEqual(solo.sourceUrls.includes("https://prtimes.jp/main/html/rd/p/000005068.000013546.html"), true, "F: 開催の出典（レーベルの発表）");
  assertEqual(MEMBER_ACTIVITIES.filter((entry) => entry.memberId === "morohashi-sana" && entry.startDate === "2026-11-14").length, 1, "F: 同じ公演を個人の活動に二重に登録していない");
  assertEqual(LIVE_EVENTS.some((event) => event.startDate <= "2026-11-14" && "2026-11-14" <= (event.endDate ?? event.startDate)), false, "F: ライブ履歴（＝LOVE の代表的な公演）には入れていない（範囲は本人が決めたまま）");
}
