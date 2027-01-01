// 【2027-01-01 v474 data 新設】年末の音楽番組（2026-12-25〜12-31）を音楽番組の記録に足した回の回帰テスト。
//   ・「発表されていた予定」と「実際に放送された内容」を分ける：放送後の報道・番組公式で確かめた曲だけを songs に入れ、
//     予定だけの曲（CDTV 年越しのタイムテーブル）は unverifiedSongs（要確認）に置く
//   ・同じ出演を二重に登録しない：12/29 の Venue101 の再放送は別の記録にせず、12/12 の記録に書く。紅白は年表と音楽番組の節目を「今日は何の日」で1件に
//   ・テレビの収録・生放送だけの会場（ホール・劇場）を「一般に訪問できます」にしない（聖地の検証の見張り）
import { TV_APPEARANCE_RECORDS, TV_APPEARANCES } from "../js/data/tvAppearances.js";
import { HISTORY_EVENTS } from "../js/data/historyEvents.js";
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { collectOtdEvents } from "../js/onThisDayData.js";
import { buildOtdIndex, eventsOnDayFromIndex } from "../js/onThisDay.js";
import { assertEqual } from "./test-utils.js";

const record = (date, programPart) => TV_APPEARANCE_RECORDS.find((entry) => entry.date === date && entry.program.includes(programPart)) ?? null;
const songIds = (entry) => (entry?.songs ?? []).map((song) => song.songId);

export function runTvYearEndV474Tests() {
  console.log("--- 年末の音楽番組の記録（v474 data） ---");

  // ===== A. 足した6回（2026-12-25〜12-31） =====
  const added = TV_APPEARANCE_RECORDS.filter((entry) => entry.date >= "2026-12-22" && entry.date <= "2026-12-31").map((entry) => `${entry.date}|${entry.program}`);
  assertEqual(added, [
    "2026-12-25|MUSIC STATION SUPER LIVE 2026",
    "2026-12-25|とっておきのクリスマスプレゼント！GIFT ～Girls Idol Festival Tokyo～ ダイジェスト",
    "2026-12-28|発表！今年イチバン聴いた歌〜年間ミュージックアワード2026〜",
    "2026-12-30|第68回 輝く！日本レコード大賞",
    "2026-12-31|CDTVライブ！ライブ！年越しカウントダウン Fes.2026→2027",
    "2026-12-31|第77回NHK紅白歌合戦",
  ], "A: 2026-12-22〜12-31 の音楽番組の記録は6回（Venue101 の再放送は別の記録にしない）");
  assertEqual(added.every((key) => TV_APPEARANCES.some((entry) => `${entry.date}|${entry.program}` === key)), true, "A: 6回とも出演は公式で確かめた（公開する記録）");

  // ===== B. 紅白：実際に歌った曲・初出場の節目・オープニングのメドレー =====
  const kouhaku = record("2026-12-31", "紅白");
  assertEqual([songIds(kouhaku), kouhaku?.songsConfidence, kouhaku?.milestone, kouhaku?.milestoneConfidence], [["tokubechu-shite"], "確認済み", "紅白歌合戦 初出場", "確認済み"], "B: 紅白は『とくべチュ、して』（確認済み）・初出場の節目");
  assertEqual((kouhaku?.sources ?? []).some((source) => source.url === "https://mdpr.jp/music/detail/4903814") && (kouhaku?.sources ?? []).some((source) => source.url === "https://equal-love.jp/news/detail/12572"), true, "B: 出典に公式の披露曲の発表と、放送後の報道の両方");
  assertEqual((kouhaku?.collabs ?? []).map((collab) => `${collab.title}|${collab.kind}`), ["青い珊瑚礁（松田聖子）|collab"], "B: オープニングのメドレーはコラボ（持ち歌の songs に混ぜない）");

  // ===== C. 予定と実際：CDTV 年越しの曲は予定だけなので要確認 =====
  const cdtv = record("2026-12-31", "年越しカウントダウン");
  assertEqual([songIds(cdtv).length, cdtv?.songsConfidence, (cdtv?.unverifiedSongs ?? []).map((song) => `${song.songId}|${song.confidence}`)], [0, "未確認", ["yume-no-tsuzuki|要確認", "koi-hajimemashita|要確認"]], "C: CDTV 年越しの曲はタイムテーブル（予定）だけ→実際に歌った曲として数えない");
  const award = record("2026-12-28", "年間ミュージックアワード");
  assertEqual([award?.songsConfidence, (award?.songs ?? []).every((song) => song.confidence === "準確認")], ["準確認", true], "C: 年間ミュージックアワードの曲は放送後の報道1件だけ→準確認");
  const mste = record("2026-12-25", "MUSIC STATION SUPER LIVE");
  assertEqual([songIds(mste), mste?.songsConfidence], [["gekiyaku-chudoku", "koi-hajimemashita"], "確認済み"], "C: Mステ SUPER LIVE は公式の告知と放送後の報道で2曲");
  const gift = record("2026-12-25", "GIFT");
  assertEqual([gift?.broadcastType, songIds(gift).length, gift?.songsConfidence], ["digest", 0, "未確認"], "C: GIFT のダイジェストは再編集（曲は未確認）");

  // ===== D. 二重の登録をしない =====
  assertEqual(TV_APPEARANCE_RECORDS.filter((entry) => entry.program.startsWith("Venue101") && entry.date >= "2026-12-01").map((entry) => entry.date), ["2026-12-12"], "D: 12/29 の Venue101 の再放送は記録を分けない");
  assertEqual(/12月29日.*再放送/.test(record("2026-12-12", "Venue101")?.notes ?? ""), true, "D: 再放送の日は 12/12 の記録に書いてある");
  assertEqual(new Set(TV_APPEARANCE_RECORDS.map((entry) => `${entry.date}|${entry.program}`)).size, TV_APPEARANCE_RECORDS.length, "D: 同じ日・同じ番組の記録は1件だけ");
  // 紅白の聖地の登場（NHKホール）は既存の1件のまま
  assertEqual(SEICHI_APPEARANCES.filter((appearance) => appearance.date === "2026-12-31" && /紅白/.test(appearance.title)).map((appearance) => appearance.appearanceId), ["nhk-hall--kouhaku-77-2026"], "D: 紅白の聖地の登場は既存の1件（足していない）");

  // ===== E. 年表・「今日はイコラブの何の日？」 =====
  const history = HISTORY_EVENTS.find((event) => event.date === "2026-12-31" && /紅白/.test(event.title));
  assertEqual([history?.status, history?.title, history?.tvAppearanceDate], [undefined, "NHK紅白歌合戦に初出場", "2026-12-31"], "E: 年表の紅白は放送後に実績へ（予定の印なし）");
  const index = buildOtdIndex(collectOtdEvents({ todayIso: "2027-01-01" }));
  const onDay = eventsOnDayFromIndex(index, 12, 31, { year: 2027, todayMd: "01-01", todayYear: 2027 });
  const kouhakuRows = [...(onDay.today ?? []), ...(onDay.past ?? []), ...(onDay.later ?? [])].filter((event) => /紅白/.test(`${event.title} ${event.note ?? ""}`));
  assertEqual([kouhakuRows.length, kouhakuRows[0]?.status, [...(kouhakuRows[0]?.sources ?? [])].sort()], [1, "done", ["historyEvents", "tvMilestones"]], "E: 「今日は何の日」の 12/31 の紅白は、年表と音楽番組の節目を1件にまとめる（行われた）");

  // ===== F. 聖地：テレビの収録・生放送だけの会場を「一般に訪問できます」にしない =====
  const kindsBySpot = new Map();
  SEICHI_APPEARANCES.forEach((appearance) => kindsBySpot.set(appearance.spotId, new Set([...(kindsBySpot.get(appearance.spotId) ?? []), appearance.kind])));
  const broadcastOnlyOpen = SEICHI_SPOTS.filter((spot) => ["event-venue", "live-venue"].includes(spot.category) && kindsBySpot.get(spot.spotId)?.size === 1 && kindsBySpot.get(spot.spotId).has("tv") && spot.visit === "ok" && !spot.visitCondition).map((spot) => spot.spotId);
  assertEqual(broadcastOnlyOpen, [], "F: テレビの収録・生放送だけの会場は outside-only（または no-visit）。tools/seichi/validate.mjs も同じ見張り");
  assertEqual(["nhk-osaka-hall", "new-national-theatre-tokyo"].map((id) => SEICHI_SPOTS.find((spot) => spot.spotId === id)?.visit), ["outside-only", "outside-only"], "F: 年末の音楽番組の会場（NHK大阪ホール・新国立劇場）は外から見るだけ");
}
