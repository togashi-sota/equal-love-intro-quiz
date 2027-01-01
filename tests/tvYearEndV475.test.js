// 【2027-01-02 v475 data 新設】年末年始の音楽番組の記録の「確認の段階」の回帰テスト。
//   ・放送前の「披露します」（予定）と、放送後に実際に歌ったことの根拠を分ける：
//     2026-12-12〜12-31 の回で曲を「確認済み」にしている記録は、放送後の根拠（レーベルの発表・報道）を出典に持つ
//   ・放送後の根拠が見つからない曲（CDTV 年越し）は、要確認のまま（実際に歌った曲として数えない）
//   ・紅白の NHK の YouTube の動画は、今の公式動画図鑑の決まり（運営・公式の番組チャンネルだけ）に入らないので足していない
//     （本人の判断で足すときは、このテストの G も直す）
import { TV_APPEARANCE_RECORDS } from "../js/data/tvAppearances.js";
import { ANNIVERSARY_EVENTS } from "../js/data/anniversaryHistory.js";
import { OFFICIAL_VIDEOS, OFFICIAL_VIDEO_CHANNELS } from "../js/data/officialVideos.js";
import { assertEqual } from "./test-utils.js";

const record = (date, programPart) => TV_APPEARANCE_RECORDS.find((entry) => entry.date === date && entry.program.includes(programPart)) ?? null;
const songIds = (entry) => (entry?.songs ?? []).map((song) => song.songId);
const urls = (entry) => (entry?.sources ?? []).map((source) => source.url);
// ソニー・ミュージックレーベルズ（＝LOVE のレーベル）の PR TIMES の発表。番号の後ろの 000013546 が会社の番号
const labelRelease = (id) => `https://prtimes.jp/main/html/rd/p/00000${id}.000013546.html`;

export function runTvYearEndV475Tests() {
  console.log("--- 年末年始の音楽番組の確認の段階（v475 data） ---");

  // ===== A. 放送後のレーベルの発表を出典に足した5回 =====
  const withLabel = [
    ["2026-11-28", "ベストアーティスト", 5089],
    ["2026-12-12", "Venue101", 5103],
    ["2026-12-14", "LOVE SONG Fes.", 5107],
    ["2026-12-21", "年間ランキングFes.", 5111],
    ["2026-12-25", "SUPER LIVE", 5118],
  ];
  withLabel.forEach(([date, part, id]) => {
    const entry = record(date, part);
    const source = (entry?.sources ?? []).find((item) => item.url === labelRelease(id));
    assertEqual([Boolean(entry), source?.type, /放送後/.test(source?.title ?? ""), /放送後のソニー・ミュージックレーベルズの発表/.test(entry?.verificationNote ?? "")], [true, "press", true, true], `A: ${date} ${part} に放送後のレーベルの発表（出典・確かめ方の文）`);
  });
  // 曲そのものは変えていない（予定と同じ曲を、実際に歌ったと確かめただけ）
  assertEqual([songIds(record("2026-12-12", "Venue101")), songIds(record("2026-12-14", "LOVE SONG Fes.")), songIds(record("2026-12-21", "年間ランキングFes.")), songIds(record("2026-12-25", "SUPER LIVE"))], [["last-note-shika-shiranai"], ["tokubechu-shite", "love-song-ni-osowareru"], ["koi-hajimemashita", "gekiyaku-chudoku"], ["gekiyaku-chudoku", "koi-hajimemashita"]], "A: 曲の並びは前と同じ");
  assertEqual((record("2026-12-21", "年間ランキングFes.")?.collabs ?? []).map((collab) => `${collab.title}|${collab.kind}|${/佐々木舞香・髙松瞳・野口衣織・諸橋沙夏/.test(collab.note)}`), ["恋人がサンタクロース|cover|true"], "A: 12/21 の4人のカバーは collabs（持ち歌の songs に混ぜない）");

  // ===== B. 確認の段階の決まり：12/12〜12/31 の「確認済み」の曲には放送後の根拠がある =====
  const lateConfirmed = TV_APPEARANCE_RECORDS.filter((entry) => entry.date >= "2026-12-12" && entry.date <= "2026-12-31" && (entry.songs ?? []).some((song) => song.confidence === "確認済み"));
  const withoutAfter = lateConfirmed.filter((entry) => !(entry.sources ?? []).some((source) => source.type === "press")).map((entry) => `${entry.date}|${entry.program}`);
  assertEqual([lateConfirmed.length, withoutAfter], [6, []], "B: 12/12〜12/31 で曲を確認済みにした6回（Venue101・CDTV 2回・Mステ SUPER LIVE・レコード大賞・紅白）は、どれも放送後の根拠（レーベルの発表・報道）を持つ");

  // ===== C. 予定のままの曲・準確認の曲は、実際に歌った確定の曲として数えない =====
  const cdtv = record("2026-12-31", "年越しカウントダウン");
  assertEqual([songIds(cdtv), cdtv?.songsConfidence, (cdtv?.unverifiedSongs ?? []).every((song) => song.confidence === "要確認" && /予定/.test(song.note ?? "")), /2027-01-02 に探し直しても/.test(cdtv?.verificationNote ?? "")], [[], "未確認", true, true], "C: CDTV 年越しの曲は予定（タイムテーブル）だけ→要確認のまま（1/2 に探し直した）");
  const award = record("2026-12-28", "年間ミュージックアワード");
  assertEqual([award?.songsConfidence, (award?.songs ?? []).some((song) => song.confidence === "確認済み")], ["準確認", false], "C: 年間ミュージックアワードは報道1件だけ→準確認（確認済みにしない）");
  const gift = record("2026-12-25", "GIFT");
  assertEqual([songIds(gift), gift?.songsConfidence, gift?.broadcastType], [[], "未確認", "digest"], "C: GIFT のダイジェストは曲が未確認のまま");
  // 準確認の回は、放送の前か後かを言い過ぎない（記事の最終更新日と書き方だけを書く）
  assertEqual((award?.sources ?? []).some((source) => /最終更新 2026-12-28/.test(source.title ?? "") && !/放送後の更新/.test(source.title ?? "")), true, "C: 年間ミュージックアワードの報道の題に、確かめていない「放送後」を書かない");

  // ===== D. 記録の数は変えていない（出典を足しただけ） =====
  assertEqual([TV_APPEARANCE_RECORDS.length, TV_APPEARANCE_RECORDS.filter((entry) => entry.publish).length], [154, 150], "D: 記録 154・公開 150 のまま");
  assertEqual(urls(record("2026-12-31", "紅白")).some((url) => /youtube\.com|youtu\.be/.test(url)), false, "D: 紅白の記録の出典に YouTube の動画を足していない");

  // ===== E. 周年ヒストリーの根拠の文に「まだ予定」を残さない =====
  const decided = ANNIVERSARY_EVENTS.find((event) => event.id === "anv-2026-kouhaku-first-decided");
  assertEqual([Boolean(decided), (decided?.firstEvidence ?? []).some((item) => /まだ予定/.test(item.evidence ?? ""))], [true, false], "E: 紅白の初出場決定の根拠の文は、放送が終わった後の言い方");

  // ===== G. 紅白の NHK の YouTube の動画（oYOQVJEfbUU）は足していない =====
  assertEqual([OFFICIAL_VIDEOS.some((video) => video.id === "oYOQVJEfbUU"), Object.values(OFFICIAL_VIDEO_CHANNELS).some((channel) => /nhk/i.test(channel.url))], [false, false], "G: 放送局のチャンネルは今の図鑑の決まりの外（本人の判断待ち）");
}
