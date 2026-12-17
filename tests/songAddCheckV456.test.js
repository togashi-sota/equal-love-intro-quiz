// 【v456 song5 新設】新曲の反映漏れの点検（tools/song-add/songAddCheck.mjs）のテスト（本人の依頼 8。2026-12-17）。
//   1. 今の全曲：どの曲にも漏れが無い（点検の決まりが今のデータと合っている）
//   2. 点検の決まりが、アプリの本物の決まり（カテゴリの絞り込み・歌詞クイズの対象・分かっている例外）と同じ
//   3. 合成の新曲（このテストの中だけの曲。本番の songs.js には足さない）で、追加の流れを1段ずつ試す：
//      漏れを正しく見つけ、全部そろうと OK になる
//   4. 本番のデータを変えていない
// データは読むだけ。Firebase・端末の保存場所・DOM には触れない。歌詞・コールの中身は使わない。
import {
  loadAppSongContext, buildSongContext, checkSongAddition, checkReleaseLevel, categoryFiltersOf,
  LYRICS_QUIZ_INELIGIBLE_IDS, SONG_ID_PATTERN, HARDCODED_COUNT_TESTS, formatSongCheck,
} from "../tools/song-add/songAddCheck.mjs";
import { SONGS, CATEGORY, SONGS_DATA_VERSION } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { AUDIO_METADATA } from "../js/data/audioMetadata.js";
import { buildDiscographyEntries } from "../js/data/discography.js";
import { filterSongsByCategory } from "../js/quiz.js";
import { isLyricsQuizEligibleSong } from "../js/lyricsQuizQuestionBuilder.js";
import { KNOWN_EXCEPTIONS } from "../tools/data-check/checks.mjs";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-17";
// テストの中だけの曲 ID（本番の曲 ID と重ならない名前）
const TEST_ID = "zz-song5-test-shinkyoku";
const missingKeys = (report) => report.missing.map((entry) => entry.key).sort();

// ctx を写して、一部だけ差し替える（元の ctx・本番のデータは変えない）
function withParts(ctx, parts) {
  return buildSongContext({
    songs: ctx.songs, CATEGORY: ctx.CATEGORY, songsDataVersion: ctx.songsDataVersion, members: ctx.members,
    buildDiscographyEntries, cdBonusWorks: ctx.cdBonusWorks, cdSalesRows: ctx.cdSalesRows, centerSources: ctx.centerSources,
    audioMetadata: ctx.audioMetadata, mvLedger: ctx.mvLedger, setlistPerformances: ctx.setlistPerformances, memberSoloSetlists: ctx.memberSoloSetlists,
    local: ctx.local, base: ctx.base,
    ...parts,
  });
}

export async function runSongAddCheckV456Tests() {
  console.log("--- v456 song5：新曲の反映漏れの点検 ---");
  const real = await loadAppSongContext();
  const songCountBefore = SONGS.length;

  // ---- 1. 今の全曲 ----
  const reports = SONGS.map((song) => checkSongAddition(song.id, real, { today: TODAY }));
  assertEqual(reports.filter((report) => !report.ok).map((report) => `${report.songId}：${report.missing.map((entry) => entry.message).join("／")}`), [], "S1-1 今の全曲（84曲）で漏れが無い");
  assertEqual(reports.length, SONGS.length, "S1-2 全曲を1曲ずつ点検した");
  assertEqual(SONGS.every((song) => SONG_ID_PATTERN.test(song.id)), true, "S1-3 今の曲 ID はすべて決まり（英小文字・数字・ハイフン）どおり");
  assertEqual(checkReleaseLevel(real).filter((entry) => entry.status === "missing"), [], "S1-4 アプリ全体の点検（曲 ID の重なり）に漏れが無い");

  // ---- 2. アプリの本物の決まりと同じか ----
  const filterKeys = ["title-track", "title-and-group", "all"];
  filterKeys.forEach((key) => {
    const app = filterSongsByCategory(SONGS, key).map((song) => song.id).sort();
    const mine = SONGS.filter((song) => AUDIO_METADATA[song.id] && categoryFiltersOf(song, CATEGORY).includes(key)).map((song) => song.id).sort();
    assertEqual(mine, app, `S2-1 カテゴリ「${key}」に入る曲が js/quiz.js の filterSongsByCategory と同じ（${app.length}曲）`);
  });
  assertEqual(SONGS.filter((song) => !isLyricsQuizEligibleSong(song)).map((song) => song.id), [...LYRICS_QUIZ_INELIGIBLE_IDS], "S2-2 歌詞クイズの対象外の曲が js/lyricsQuizQuestionBuilder.js と同じ");
  assertEqual(real.knownExceptions.releasedAfterGraduation, [...KNOWN_EXCEPTIONS.releasedAfterGraduation], "S2-3 卒業後の曲の例外が tools/data-check と同じ");
  assertEqual(real.discography.map((work) => work.workId), buildDiscographyEntries(SONGS).map((work) => work.workId), "S2-4 作品の枠は songs.js から作る（アプリと同じ）");

  // ---- 3. 合成の新曲で、追加の流れを試す ----
  // 0) まだ songs.js に無い
  const step0 = checkSongAddition(TEST_ID, real, { today: TODAY });
  assertEqual([step0.ok, missingKeys(step0)], [false, ["songs"]], "S3-0 songs.js に無い曲は「楽曲一覧に無い」だけを出す");
  assertEqual(missingKeys(checkSongAddition("Song_5", real)), ["id-format", "songs"], "S3-0b 決まりに合わない曲 ID（大文字・下線）を見つける");

  // 1) songs.js に表題曲を足しただけ（22nd シングル・発売前・音源まだ）
  const testSong = {
    id: TEST_ID, workId: "single-22", title: "テストの新曲", category: CATEGORY.TITLE_TRACK,
    releaseDate: "2027-02-03", single: "22ndシングル「テストの新曲」", difficulty: "ふつう", introLeadInSec: 0,
  };
  let ctx = withParts(real, { songs: [...real.songs, testSong] });
  let report = checkSongAddition(TEST_ID, ctx, { today: TODAY });
  assertEqual(missingKeys(report), ["audio-metadata", "cd-bonus", "center", "mv-ledger", "reading"].sort(), "S3-1 songs.js だけ：音源の情報・CD 図鑑・センター・MV の台帳・読みの漏れを見つける");
  assertEqual(report.results.find((entry) => entry.key === "work")?.status, "ok", "S3-1b 作品の枠（single-22）は songs.js から自動でできる");
  assertEqual(report.results.some((entry) => entry.key === "pre-release"), true, "S3-1c 発売前を知らせる");
  assertEqual(report.results.find((entry) => entry.key === "cd-sales")?.status, "warn", "S3-1d 売上の記録は発売後に足す（確認）");
  assertEqual(report.results.some((entry) => entry.key === "quiz-modes"), false, "S3-1e 音源の情報が無いうちは、クイズに出るとは言わない");

  // 2) 読み・音源の情報（合成の値）・MV の台帳・センターと根拠を足す
  ctx = withParts(ctx, {
    songs: [...real.songs, { ...testSong, searchReading: "てすとのしんきょく", center: ["全員"], centerType: "all" }],
    audioMetadata: { ...real.audioMetadata, [TEST_ID]: { durationSec: 240.5, outroStartSec: 232.1 } },
    mvLedger: [...real.mvLedger, { songId: TEST_ID, mv: "none", videoUrl: null }],
    centerSources: { ...real.centerSources, [TEST_ID]: { kind: "official", url: null, note: "テスト" } },
  });
  report = checkSongAddition(TEST_ID, ctx, { today: TODAY });
  assertEqual(missingKeys(report), ["cd-bonus"], "S3-2 残りは CD 図鑑だけ");
  assertEqual(report.results.find((entry) => entry.key === "quiz-modes")?.message.includes("表題曲／表題曲＋全員曲／全曲"), true, "S3-2b 音源の情報を足すと、全モード・3つのカテゴリに出ると示す");

  // 3) CD 図鑑に作品を足す（一部の TYPE だけに入れると、songs.js の single の「（Type-〇）」の書き漏れを見つける）
  const cdWork = (typesWithSong) => ({
    workId: "single-22", releaseDate: "2027-02-03",
    types: ["A", "B"].map((typeId) => ({ id: typeId, tracks: typesWithSong.includes(typeId) ? [{ title: "テストの新曲", songId: TEST_ID }] : [{ title: "別の曲" }] })),
  });
  report = checkSongAddition(TEST_ID, withParts(ctx, { cdBonusWorks: [...real.cdBonusWorks, cdWork(["A"])] }), { today: TODAY });
  assertEqual(missingKeys(report), ["cd-type-label"], "S3-3 一部の TYPE だけなのに「（Type-A）」が無いのを見つける");
  ctx = withParts(ctx, { cdBonusWorks: [...real.cdBonusWorks, cdWork(["A", "B"])] });
  report = checkSongAddition(TEST_ID, ctx, { today: TODAY });
  assertEqual([report.ok, missingKeys(report)], [true, []], "S3-4 全部そろうと OK");
  assertEqual(formatSongCheck(report).startsWith(`■ ${TEST_ID}（テストの新曲）：OK`), true, "S3-4b 人が読む文の1行目に OK と出る");

  // 4) 個人アーカイブ・配布用データ（ファイルの有無は合成の一覧で渡す）
  const realIds = real.songs.map((song) => song.id);
  const localWithout = { audioIds: new Set(realIds), lyricsIds: new Set(realIds), packs: [{ name: "data-packs/full", packKind: "full", songIds: realIds }] };
  report = checkSongAddition(TEST_ID, withParts(ctx, { local: localWithout }), { today: TODAY });
  assertEqual(missingKeys(report), ["audio-file", "lyrics", "pack-full"], "S3-5 音源のファイル・歌詞のタイミング・全曲パックの漏れを見つける");
  const localWith = {
    audioIds: new Set([...realIds, TEST_ID]), lyricsIds: new Set([...realIds, TEST_ID]),
    packs: [{ name: "data-packs/full", packKind: "full", songIds: [...realIds, TEST_ID] }, { name: "data-packs/22nd", packKind: "incremental", songIds: [TEST_ID] }],
  };
  report = checkSongAddition(TEST_ID, withParts(ctx, { local: localWith }), { today: TODAY });
  assertEqual([report.ok, report.warns.map((entry) => entry.key)], [true, ["youtube", "cd-sales"]], "S3-6 音源・歌詞・全曲パック・差分パックがそろうと OK（残る確認は、MV 公開後の動画のリンクと発売後の売上の記録だけ）");
  const noIncremental = { ...localWith, packs: [localWith.packs[0]] };
  report = checkSongAddition(TEST_ID, withParts(ctx, { local: noIncremental, base: { ref: "master", songIds: realIds, songsDataVersion: SONGS_DATA_VERSION } }), { today: TODAY });
  assertEqual(report.warns.map((entry) => entry.key).includes("pack-incremental"), true, "S3-6b 前の版に無い新曲が差分パックに無いと知らせる");

  // 5) アプリ全体：SONGS_DATA_VERSION の上げ忘れ・パックの知らない曲 ID
  const base = { ref: "master", songIds: realIds, songsDataVersion: SONGS_DATA_VERSION };
  const releaseMissing = (parts) => checkReleaseLevel(withParts(ctx, parts)).filter((entry) => entry.status === "missing").map((entry) => entry.key);
  assertEqual(releaseMissing({ base }), ["songs-version"], "S3-7 曲が増えたのに SONGS_DATA_VERSION が同じなら漏れ");
  assertEqual(releaseMissing({ base, songsDataVersion: SONGS_DATA_VERSION + 1 }), [], "S3-8 1つ上げれば OK");
  assertEqual(releaseMissing({ local: { packs: [{ name: "data-packs/23rd", packKind: "incremental", songIds: ["zz-not-in-app"] }] } }), ["pack-data-packs/23rd"], "S3-9 songs.js に無い曲 ID を持つパックを見つける（アプリが読み込みを断る）");
  assertEqual(releaseMissing({ songs: [...ctx.songs, { ...testSong }] }), ["dup"], "S3-10 曲 ID の重なりを見つける");

  // 6) ユニット曲（カップリング）
  const active = MEMBERS.filter((member) => member.status === "active").map((member) => member.name);
  const unit = (members, extra = {}) => ({ id: "zz-song5-test-unit", workId: "single-22", title: "てすとゆにっと", category: CATEGORY.UNIT_SONG, releaseDate: "2027-02-03", single: "22ndシングル「テストの新曲」収録", difficulty: "ふつう", introLeadInSec: 0, members, ...extra });
  const unitCtx = (song) => withParts(ctx, {
    songs: [...ctx.songs, song],
    audioMetadata: { ...ctx.audioMetadata, [song.id]: { durationSec: 200, outroStartSec: 190 } },
    mvLedger: [...ctx.mvLedger, { songId: song.id, mv: "none" }],
    cdBonusWorks: [...real.cdBonusWorks, { workId: "single-22", releaseDate: "2027-02-03", types: [{ id: "A", tracks: [{ title: "テストの新曲", songId: TEST_ID }, { title: "てすとゆにっと", songId: song.id }] }] }],
  });
  const unitMissing = (song) => missingKeys(checkSongAddition(song.id, unitCtx(song), { today: TODAY }));
  assertEqual(unitMissing(unit([])), ["center", "unit-members"], "S3-11 ユニット曲なのに歌唱メンバーが無いのを見つける（人数が分からないのでセンターも要る扱い）");
  assertEqual(unitMissing(unit(["存在しない人", active[0]])), ["unit-members"], "S3-12 members.js に無い名前を見つける");
  assertEqual(unitMissing(unit(active.slice(0, 2))), [], "S3-13 2人の曲はセンターが要らない");
  assertEqual(unitMissing(unit(active.slice(0, 3))), ["center"], "S3-14 3人以上の曲はセンター（または根拠の状態）が要る");
  assertEqual(unitMissing(unit(active.slice(0, 3), { center: [active[5]], centerType: "single" })), ["center-singer", "center-source"], "S3-15 歌っていない人のセンター・根拠の無いセンターを見つける");

  // 7) セトリ：曲名の行があるのに曲 ID が無い
  const perf = { id: "zz-test-perf", items: [{ order: 1, title: "テストの新曲" }] };
  assertEqual(missingKeys(checkSongAddition(TEST_ID, withParts(ctx, { setlistPerformances: [...real.setlistPerformances, perf] }), { today: TODAY })), ["setlist-unlinked"], "S3-16 セトリに曲名だけの行があるのを見つける");
  const perfLinked = { id: "zz-test-perf", items: [{ order: 1, title: "テストの新曲", songId: TEST_ID }] };
  assertEqual(checkSongAddition(TEST_ID, withParts(ctx, { setlistPerformances: [...real.setlistPerformances, perfLinked] }), { today: TODAY }).results.find((entry) => entry.area === "セトリ")?.status, "ok", "S3-17 曲 ID つきのセトリは OK");

  // ---- 4. 本番のデータを変えていない ----
  assertEqual([SONGS.length, SONGS.some((song) => song.id.startsWith("zz-song5")), TEST_ID in AUDIO_METADATA], [songCountBefore, false, false], "S4-1 本番の songs.js・audioMetadata.js に合成の曲は入っていない");
  assertEqual(real.songs, SONGS, "S4-2 点検の ctx は本番の SONGS をそのまま読むだけ");

  // ---- 5. 数の決め打ちのあるテストの一覧が実在する（tests.html で流すときだけ） ----
  if (typeof fetch === "function" && typeof location !== "undefined") {
    const exists = await Promise.all(HARDCODED_COUNT_TESTS.map((entry) => fetch(`./${entry.file}`, { method: "HEAD" }).then((response) => response.ok).catch(() => false)));
    assertEqual(exists.every(Boolean), true, "S5-1 チェックリストに書いたテストのファイルがある");
  }
}
