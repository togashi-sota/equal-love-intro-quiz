// 【2027-01-02 v475b data 新設】12月の音楽番組の「披露予定」と「実際の披露」の区別・紅白の公式の外部リンク・
// レコード大賞の優秀作品賞・12/5 以降のバラエティ番組の回帰テスト。
//   ・12/12 より前の4回（10/19 CDTV・11/11 ベストヒット歌謡祭・11/27 Mステ・12/02 FNS）は、放送後の根拠を探し直した：
//     見つかった3回は出典に足し、見つからない 10/19 は曲を「予定（放送前の告知）」として unverifiedSongs に移した（確定にしない）
//   ・予定だけの曲は、画面で「放送前の披露予定」と出し、ファンの記録だけの曲（要確認）と分ける
//   ・紅白の NHK 公式の YouTube の動画は、出典ではなく officialLinks（外部リンク）。図鑑には入れない（埋め込みできない動画）
import { TV_APPEARANCE_RECORDS, TV_APPEARANCES } from "../js/data/tvAppearances.js";
import { ANNIVERSARY_EVENTS } from "../js/data/anniversaryHistory.js";
import { OFFICIAL_VIDEOS } from "../js/data/officialVideos.js";
import { TV_VARIETY_RECORDS, TV_VARIETY_REGULARS, TV_VARIETY_CHECKED_DATE } from "../js/data/tvVariety.js";
import { isPlannedOnlySong, plannedSongsOf } from "../js/tvAppearanceModel.js";
import { initTvAppearancesScreen, openTvAppearancesScreen } from "../js/tvAppearancesScreen.js";
import { assertEqual } from "./test-utils.js";

const record = (date, programPart) => TV_APPEARANCE_RECORDS.find((entry) => entry.date === date && entry.program.includes(programPart)) ?? null;
const songIds = (entry) => (entry?.songs ?? []).map((song) => song.songId);
const urls = (entry) => (entry?.sources ?? []).map((source) => source.url);
const labelRelease = (id) => `https://prtimes.jp/main/html/rd/p/00000${id}.000013546.html`;

export function runTvYearEndV475bTests() {
  console.log("--- 音楽番組の披露予定と実際の披露・紅白の外部リンク・レコード大賞・バラエティ（v475b data） ---");

  // ===== A. 12/12 より前の4回 =====
  const bestHit = record("2026-11-11", "ベストヒット歌謡祭");
  assertEqual([songIds(bestHit), urls(bestHit).includes(labelRelease(5062)), /出演後のソニー・ミュージックレーベルズの発表/.test(bestHit?.verificationNote ?? "")], [["koi-hajimemashita"], true, true], "A: 11/11 ベストヒット歌謡祭はレーベルの発表（出演後）で実際に歌った曲を確認");
  const mst = record("2026-11-27", "ミュージックステーション");
  assertEqual([songIds(mst), urls(mst).includes(labelRelease(5087)), (mst?.collabs ?? []).map((c) => c.title)], [["zettai-idol-yamenaide"], true, ["ヘビーローテーション（AKB48）"]], "A: 11/27 Mステはレーベルの発表（放送後 22:04）で曲と4組のSPコラボを確認");
  const fns = record("2026-12-02", "FNS歌謡祭");
  const fnsAfter = (fns?.sources ?? []).filter((source) => source.type === "press" && /放送後の記事/.test(source.title ?? ""));
  assertEqual([songIds(fns), fnsAfter.length], [["ohimesama-no-tsukurikata", "koi-hajimemashita"], 2], "A: 12/02 FNS 第1夜は放送後の記事2件で確認（レーベルの発表は見つからない）");
  const cdtv = record("2026-10-19", "CDTV");
  assertEqual(
    [songIds(cdtv), cdtv?.songsConfidence, (cdtv?.unverifiedSongs ?? []).map((song) => `${song.songId}|${song.confidence}|${isPlannedOnlySong(song)}`), /見つからない（予定のまま・要確認）/.test(cdtv?.verificationNote ?? "")],
    [[], "未確認", ["koi-hajimemashita|要確認|true"], true],
    "A: 10/19 CDTV は放送後の根拠が見つからない→曲は予定（要確認）に移した（確定にしない）"
  );
  assertEqual([cdtv?.publish, cdtv?.confidence], [true, "確認済み"], "A: 10/19 CDTV の出演そのものは確認済みのまま（番組公式の過去の放送に出演者として載っている）");

  // ===== B. 予定だけの曲の決まり：songs（確定）に「予定」の曲を置かない。予定の曲は note が「予定」で始まる =====
  assertEqual(TV_APPEARANCE_RECORDS.filter((entry) => (entry.songs ?? []).some((song) => /^予定/.test(song.note ?? ""))).map((entry) => entry.date), [], "B: 確定の曲（songs）に予定の曲が無い");
  assertEqual(TV_APPEARANCE_RECORDS.filter((entry) => plannedSongsOf(entry).length).map((entry) => entry.date).sort(), ["2026-10-19", "2026-12-31"], "B: 予定だけの曲がある回は 10/19 CDTV と 12/31 CDTV 年越しの2回");
  assertEqual([isPlannedOnlySong({ confidence: "要確認", note: "予定（x）" }), isPlannedOnlySong({ confidence: "要確認", note: "ファンの記録" }), isPlannedOnlySong({ confidence: "確認済み", note: "予定" })], [true, false, false], "B: 予定の曲の見分け方（要確認で note が「予定」で始まる）");
  // 12/12 より前（10/19〜12/02）の回で曲を確認済みにしているものは、どれも放送後の根拠（press）を持つ
  const early = TV_APPEARANCE_RECORDS.filter((entry) => entry.date >= "2026-10-19" && entry.date < "2026-12-12" && (entry.songs ?? []).some((song) => song.confidence === "確認済み"));
  assertEqual([early.length, early.filter((entry) => !(entry.sources ?? []).some((source) => source.type === "press")).map((entry) => entry.date)], [4, []], "B: 10/19〜12/11 で曲を確認済みにした4回（ベストヒット・Mステ・ベストアーティスト・FNS）は放送後の根拠を持つ");
  assertEqual([TV_APPEARANCE_RECORDS.length, TV_APPEARANCES.length], [154, 150], "B: 記録 154・公開 150 のまま（曲の扱いを変えただけ）");

  // ===== C. 紅白の公式の外部リンク =====
  const kouhaku = record("2026-12-31", "紅白歌合戦");
  const links = kouhaku?.officialLinks ?? [];
  assertEqual([links.length, links[0]?.url, links[0]?.kind, /NHK 公式/.test(links[0]?.label ?? ""), /アプリの中では再生せず/.test(links[0]?.note ?? "")], [1, "https://www.youtube.com/watch?v=oYOQVJEfbUU", "program-video", true, true], "C: 紅白に NHK 公式の動画の外部リンク（アプリの中では再生しない）");
  assertEqual([urls(kouhaku).some((url) => /youtube\.com|youtu\.be/.test(url)), OFFICIAL_VIDEOS.some((video) => video.id === "oYOQVJEfbUU")], [false, false], "C: 出典（sources）と公式動画図鑑には入れない");
  assertEqual(TV_APPEARANCE_RECORDS.filter((entry) => entry.officialLinks).length, 1, "C: 外部リンクを持つ回は紅白だけ");
  assertEqual(/viewCount|likeCount|statistics|thumbnail/.test(JSON.stringify(links)), false, "C: YouTube のデータ（再生回数・サムネイル）を保存しない");

  // ===== D. レコード大賞の優秀作品賞（周年ヒストリー） =====
  const award = ANNIVERSARY_EVENTS.find((event) => event.id === "anv-2026-record-award-excellent-work");
  assertEqual(
    [award?.date, award?.category, award?.related?.songId, award?.confidence, (award?.sources ?? []).some((source) => source.url === "https://www.jacompa.or.jp/record/68.php" && source.type === "official"), (award?.firstEvidence ?? []).length, /初/.test(award?.title ?? "")],
    ["2026-12-30", "award", "koi-hajimemashita", "確認済み", true, 0, false],
    "D: 優秀作品賞を主催（日本作曲家協会）の発表で確かめて足した・「初」は書かない"
  );
  const order = ANNIVERSARY_EVENTS.map((event) => event.date);
  assertEqual(order.every((date, index) => index === 0 || order[index - 1] <= date), true, "D: 周年ヒストリーは日付の順のまま");

  // ===== E. バラエティ・情報番組（12/5〜1/2） =====
  const added = TV_VARIETY_RECORDS.filter((r) => r.checkedDate === "2027-01-02");
  assertEqual([TV_VARIETY_CHECKED_DATE, added.length, added.every((r) => r.date >= "2026-12-05" && r.date <= "2027-01-02")], ["2027-01-02", 12, true], "E: 12/5〜1/2 の単発の出演12件（確認日 2027-01-02）");
  assertEqual(added.filter((r) => /マヂでラブ|元日午後|動物園|紅白歌合戦|CDTV|Venue101|レコード大賞|SUPER LIVE/.test(r.program)).map((r) => r.id), [], "E: 続きもの・番組宣伝の枠・放送前・音楽番組は入れていない");
  const kakuzuke = added.find((r) => /格付けチェック/.test(r.program));
  assertEqual([kakuzuke?.form, kakuzuke?.memberIds.length], ["multiple", 6], "E: 格付けチェックは告知の6人");
  const regular = (name) => TV_VARIETY_REGULARS.find((g) => g.program === name);
  assertEqual([regular("キミはもっと＝LOVEを愛せるか!!!")?.lastDate, regular("キミはもっと＝LOVEを愛せるか!!!")?.officialScheduleCount, regular("アイ＝ラブ！げーみんぐ")?.lastDate, regular("アイ＝ラブ！げーみんぐ")?.officialScheduleCount], ["2026-12-22", 12, "2026-12-26", 185], "E: レギュラーの回数を 1/2 まで数え直した");

  // ===== F. 画面：予定の曲は「放送前の披露予定」、紅白の外部リンクは「くわしく」の中 =====
  if (typeof document === "undefined") return;
  const host = document.createElement("div");
  document.body.appendChild(host);
  initTvAppearancesScreen({ container: host }, {});
  openTvAppearancesScreen({ query: "", focusDate: "2026-10-19" });
  const findItem = (date, text) => [...host.querySelectorAll(".tv-item")].find((item) => item.dataset.date === date && item.textContent.includes(text));
  const cdtvItem = findItem("2026-10-19", "CDTV");
  assertEqual([Boolean(cdtvItem), cdtvItem?.textContent.includes("披露曲：未確認（放送前の披露予定はあり）"), cdtvItem?.textContent.includes("恋、はじめました。")], [true, true, false], "F: 10/19 は「披露曲：未確認（放送前の披露予定はあり）」・曲名は普段は出さない");
  const toggle = host.querySelector(".tv-unverified-toggle input");
  toggle.checked = true;
  toggle.dispatchEvent(new Event("change"));
  openTvAppearancesScreen({ focusDate: "2026-10-19" });
  const planned = findItem("2026-10-19", "CDTV")?.querySelector(".tv-song.is-planned");
  assertEqual(planned?.textContent, "♪ 恋、はじめました。（放送前の披露予定・実際に歌ったかは未確認）", "F: 「要確認の記録も表示」のときは、予定の曲を実際の曲と分けて出す");
  toggle.checked = false;
  toggle.dispatchEvent(new Event("change"));
  openTvAppearancesScreen({ query: "", focusDate: "2026-12-31" });
  const kouhakuItem = findItem("2026-12-31", "紅白");
  const link = kouhakuItem?.querySelector(".tv-item-official-link a");
  assertEqual(
    [link?.href, link?.target, link?.rel, Boolean(kouhakuItem?.querySelector("iframe")), kouhakuItem?.querySelector(".tv-item-details")?.contains(link)],
    ["https://www.youtube.com/watch?v=oYOQVJEfbUU", "_blank", "noopener noreferrer", false, true],
    "F: 紅白の公式の動画は「くわしく」の中の外部リンク（別タブ・埋め込まない）"
  );
  assertEqual(host.textContent.includes("再調査（2026年10月30日）"), false, "F: 確かめ方のメモの見出しに古い日付を付けない");
  host.remove();
}
