// メンバーのソロ公演のセットリスト・＝LOVE×LIVE の扱い（js/data/setlists.js・js/liveHubScreen.js）のテスト（2026-12-07 v441 新設）
// ・ソロ公演の曲順は公式（ソニー・ミュージックレーベルズの発表）で確かめたものだけ。＝LOVE の公演の一覧・披露の記録には混ぜない
// ・＝LOVE×LIVE（2024-05-21・22）は全曲の曲順を公式・報道で確かめられないので「曲順を確定できなかった公演」に理由つきで置く
import { MEMBER_SOLO_SETLISTS, SETLIST_PERFORMANCES, UNVERIFIED_SETLIST_PERFORMANCES } from "../js/data/setlists.js";
import { MEMBER_ACTIVITIES } from "../js/data/memberActivities.js";
import { LIVE_EVENTS, LIVE_STATUS } from "../js/data/liveHistory.js";
import { SONGS } from "../js/data/songs.js";
import { buildMemberSoloSetlist } from "../js/liveHubScreen.js";
import { assertEqual } from "./test-utils.js";

export async function runMemberSoloSetlistTests() {
  console.log("--- v441：メンバーのソロ公演のセットリスト・＝LOVE×LIVE ---");
  const songIds = new Set(SONGS.map((song) => song.id));
  assertEqual(MEMBER_SOLO_SETLISTS.map((entry) => entry.activityId).sort(), ["morohashi-1st-solo-concert-2023", "morohashi-2nd-solo-concert-2026"], "ソロ公演：諸橋沙夏の2公演");
  MEMBER_SOLO_SETLISTS.forEach((entry) => {
    const activity = MEMBER_ACTIVITIES.find((item) => item.id === entry.activityId);
    assertEqual(
      [Boolean(activity?.soloConcert), activity?.memberId, activity?.startDate, activity?.soloConcert?.venue],
      [true, entry.memberId, entry.date, entry.venue],
      `ソロ公演：${entry.activityId} は個人の活動の同じ1件（メンバー・日付・会場が同じ）`
    );
    assertEqual(entry.items.map((item) => item.order), entry.items.map((_, index) => index + 1), `ソロ公演：${entry.activityId} の曲順は1から抜けなく続く`);
    assertEqual(entry.items.every((item) => item.songId === null || songIds.has(item.songId)), true, `ソロ公演：${entry.activityId} の曲は図鑑の曲（カバーは null）`);
    assertEqual(entry.items.filter((item) => item.songId === null).every((item) => /カバー/.test(item.note ?? "")), true, `ソロ公演：${entry.activityId} の図鑑に無い曲はカバーと書く`);
    assertEqual([entry.completeness, entry.verification, entry.sources.some((source) => source.kind === "official" && /prtimes\.jp/.test(source.url)), entry.sources.some((source) => source.kind === "press")], ["full", "official", true, true], `ソロ公演：${entry.activityId} は公式の発表で全曲を確かめ、報道でも照合した`);
    // ＝LOVE の公演の一覧には入れない（披露の記録・最後に披露・質問AI の公演の数に混ざらない）
    assertEqual(SETLIST_PERFORMANCES.some((performance) => performance.date === entry.date && /諸橋|ソロ/.test(performance.title)), false, `ソロ公演：${entry.activityId} は ＝LOVE の公演の一覧に入れない`);
  });
  const second = MEMBER_SOLO_SETLISTS.find((entry) => entry.activityId === "morohashi-2nd-solo-concert-2026");
  assertEqual([second.items.length, second.items.filter((item) => item.section === "encore").length, second.items[0].title, second.items.at(-1).title], [26, 4, "絶対アイドル辞めないで", "My Voice Is For You"], "2nd Solo：全26曲（本編22・アンコール4）");
  const first = MEMBER_SOLO_SETLISTS.find((entry) => entry.activityId === "morohashi-1st-solo-concert-2023");
  assertEqual([first.items.length, first.items.filter((item) => item.section === "encore").length, first.items.find((item) => item.songId === "takaramono-wa-green")?.order], [18, 3, 14], "1st ソロ：全18曲（アンコール3・宝物はグリーンは14曲目で初披露）");

  // 画面：カードの中の閉じた欄
  const box = buildMemberSoloSetlist(second);
  assertEqual(
    [box.tagName, box.open, box.querySelector("summary")?.textContent, box.querySelectorAll("li").length, box.querySelector(".live-solo-setlist-section")?.textContent, box.querySelectorAll("ol")[1]?.start],
    ["DETAILS", false, "セットリスト（全26曲）", 26, "アンコール", 23],
    "ソロ公演の画面：閉じた欄・押すと26曲・アンコールは23曲目から"
  );
  assertEqual(box.textContent.includes("＝LOVE の公演の披露の記録には数えていません"), true, "ソロ公演の画面：＝LOVE の公演とは別と書く");

  // ＝LOVE×LIVE：曲順を確定できなかった公演（理由つき）。確定した公演の一覧には入れない
  const crossLive = UNVERIFIED_SETLIST_PERFORMANCES.filter((entry) => entry.title === "＝LOVE×LIVE");
  assertEqual(
    [crossLive.map((entry) => `${entry.date} ${entry.dayLabel}`), crossLive.every((entry) => entry.reason), SETLIST_PERFORMANCES.some((performance) => /LOVE×LIVE/.test(performance.title))],
    [["2024-05-21 夜公演", "2024-05-22 昼公演", "2024-05-22 夜公演"], true, false],
    "＝LOVE×LIVE：3公演とも曲順は未確認として理由つきで置く（推測で確定しない）"
  );

  // 【v442】＝LOVE×LIVE はライブ履歴に入れる（開催は公式で確認）。開催とセットリストの確かさは分けて持つ
  const crossCard = LIVE_EVENTS.find((event) => event.id === "live-equal-love-x-live-2024");
  assertEqual(
    [crossCard?.status === LIVE_STATUS.HELD, crossCard?.type, crossCard?.startDate, crossCard?.endDate, crossCard?.venues.every((venue) => venue.name.startsWith("ぴあアリーナMM")), crossCard?.confirmation?.held, crossCard?.confirmation?.setlist, crossCard?.sourceUrls.some((url) => url.includes("equal-love.jp/schedule/detail/8401"))],
    [true, "crossover", "2024-05-21", "2024-05-22", true, "official", "unverified", true],
    "＝LOVE×LIVE：ライブ履歴に開催済み・ゲスト・対バン公演（単独公演と呼ばない）として入り、開催は公式・セットリストは未確認と分けて持つ"
  );
  assertEqual(
    [crossLive.every((entry) => entry.liveId === crossCard?.id), crossCard?.setlist, /セットリストは公式・報道で曲順を確かめられていない/.test(crossCard?.episodeNote ?? "")],
    [true, null, true],
    "＝LOVE×LIVE：未確定のセットリストは公演のカードと liveId で結び、カードにも「確かめられていない」と書く（曲を推測して載せない）"
  );
  // confirmation を持つ公演は、決まった言葉だけを使う
  const words = new Set(["official", "press", "unverified"]);
  assertEqual(
    LIVE_EVENTS.filter((event) => event.confirmation).every((event) => words.has(event.confirmation.held) && words.has(event.confirmation.setlist)),
    true,
    "ライブ履歴の confirmation は official／press／unverified だけ"
  );
}
