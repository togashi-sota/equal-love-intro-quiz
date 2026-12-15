// 【2026-12-15 v452 lyrics3】歌詞クイズの最終検証で足したテスト。
//   ⑱ 手作業の一覧の「行番号のずれ」への守り（行の照合値。js/lyricsQuestionUniqueness.js resolveManualExclusionLines）
//   ⑲ 保存場所の待ち切り（1.5秒）は「保存の読み書き」だけを打ち切り、除外の計算は打ち切らない
//      （未確認のヒントが出題されないこと）。古い保存・同時の開始・出題範囲による違いが無いこと。
//
// 【重要・著作権】このテストの歌詞はすべてテストのために作ったダミーの文（実在の楽曲の歌詞ではない）。
// 実在の曲IDは、回答候補を作るため・本番の一覧が効くことを確かめるためにだけ使う。
// 本番の一覧の照合値と一致するダミー文は、意味の無い文に番号を付けて総当たりで作る
// （照合値は 12bit なので数千回で見つかる。値から歌詞を逆算しているわけではない）。

import {
  buildUniquenessCorpus,
  computeAmbiguousLinesForSong,
  computeLyricsUniquenessExclusions,
  computeManualLineFingerprint,
  resolveManualExclusionLines,
  AMBIGUITY_REASON,
  MANUAL_LINE_FINGERPRINT_BITS,
} from "../js/lyricsQuestionUniqueness.js";
import { LYRICS_UNIQUENESS_MANUAL_EXCLUSIONS, LYRICS_UNIQUENESS_MANUAL_FINGERPRINTS } from "../js/data/lyricsUniquenessManualList.js";
import { computeLyricsTablesSignature, LYRICS_QUESTION_ENGINE_VERSION } from "../js/lyricsQuizBattleCompatibility.js";
import {
  createLyricsBattleDerivedCache,
  createMemoryDerivedStore,
  computePoolExclusionsCacheKey,
  LYRICS_DERIVED_STORE_TIMEOUT_MS,
} from "../js/lyricsBattleDerivedCache.js";
import {
  buildLyricsQuizQuestions,
  annotateLyricsUniqueness,
  annotatePoolWithDeviceWideExclusions,
  filterQuizzableSongs,
} from "../js/lyricsQuizQuestionBuilder.js";
import { computeLyricsUniquenessExclusionsAsync } from "../js/lyricsQuestionUniqueness.js";
import { buildHintSequence, generateAnchorLineCandidates } from "../js/lyricsSegmentEngine.js";
import { normalizeForLyricsUniqueness } from "../js/lyricsQuestionUniqueness.js";
import * as lyricsQuizBattleMode from "../js/battleModes/lyricsQuizBattleMode.js";
import { SONGS } from "../js/data/songs.js";
import { assertEqual } from "./test-utils.js";

// ---------- テスト用の道具 ----------

function makeLines(texts) {
  return texts.map((text, i) => ({ line: i + 1, text, start: i * 3, end: i * 3 + 2.5 }));
}
function dummySong(id) {
  return { id, title: `ダミー曲${id}`, searchAliases: [] };
}
const KANA = "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん";
// 曲ごとに必ず違う、ほかの曲と重ならないダミーの行（行番号ごとに違う文）。
function ownLine(songIndex, n) {
  return `ためしの${KANA[songIndex % KANA.length]}${KANA[(songIndex * 7 + 3) % KANA.length]}きょくの${KANA[n % KANA.length]}${KANA[(n * 5 + 1) % KANA.length]}ばんめのぎょう`;
}
// 照合値が expected になるダミーの文を作る（総当たり。見つからなければ null）。
function findDummyTextWithFingerprint(songId, expected) {
  for (let k = 0; k < 200000; k += 1) {
    const text = `ずれをためすだみーのぶん${k}`;
    if (computeManualLineFingerprint(songId, text) === expected) return text;
  }
  return null;
}
// 手作業の一覧に載っていない実在の曲（回答候補用）。
const PLAIN_REAL = SONGS.filter((song) => song.id !== "overture" && !LYRICS_UNIQUENESS_MANUAL_EXCLUSIONS[song.id]).slice(0, 5);

export async function runLyricsQuizV452GuardTests() {
  // ===== ⑱-1 照合値そのもの =====
  {
    const fp = computeManualLineFingerprint("song-a", "テストの　文です！");
    assertEqual(/^[0-9a-f]{3}$/.test(fp), true, "⑱照合値は16進3桁（12bit）");
    assertEqual(MANUAL_LINE_FINGERPRINT_BITS, 12, "⑱照合値の大きさは12bit");
    assertEqual(computeManualLineFingerprint("song-a", "てすとの文です"), fp, "⑱空白・記号・カタカナ/ひらがなの違いでは変わらない（判定と同じ正規化）");
    assertEqual(computeManualLineFingerprint("song-a", "テストの文です"), computeManualLineFingerprint("song-a", "テストの文です"), "⑱同じ入力なら同じ値（決定的）");
    // 曲IDを混ぜている：同じ文でも曲が違えば、多くの場合ちがう値になる
    const values = new Set(Array.from({ length: 40 }, (_, i) => computeManualLineFingerprint(`song-${i}`, "おなじぶん")));
    assertEqual(values.size >= 30, true, `⑱同じ文でも曲IDが違えば値が散らばる（40曲で ${values.size} 種類）`);
    // 値の分布：ダミー文 8,192 個で、4,096 通りのうち多くが使われる（偏りが大きくない）
    const spread = new Set(Array.from({ length: 8192 }, (_, i) => computeManualLineFingerprint("song-a", `ぶん${i}`)));
    assertEqual(spread.size > 3000, true, `⑱値が偏らない（8,192文で ${spread.size}/4096 種類）`);
  }

  // ===== ⑱-2 resolveManualExclusionLines：①一致 ②ずれ ③どこにも無い ④照合値なし =====
  {
    const texts = Array.from({ length: 10 }, (_, i) => ownLine(1, i + 1));
    const lines = makeLines(texts);
    const fp5 = computeManualLineFingerprint("s", texts[4]);
    const sorted = (items) => items.map((item) => `${item.lineNumber}${item.relocated ? "R" : ""}`).join(",");
    assertEqual(sorted(resolveManualExclusionLines("s", lines, [5], { 5: fp5 })), "5", "⑱①照合値が一致すれば、書いた行番号の行を外す");
    const shifted = makeLines(["あたらしくふえたぎょう", "もうひとつふえたぎょう", ...texts]); // 2行ずれた
    assertEqual(sorted(resolveManualExclusionLines("s", shifted, [5], { 5: fp5 })), "7R", "⑱②行がずれたら、照合値の一致する行（2行あと）を外し、元の番号の行は外さない");
    const removed = makeLines(texts.filter((_, i) => i !== 1)); // 前の行が1行消えた
    assertEqual(sorted(resolveManualExclusionLines("s", removed, [5], { 5: fp5 })), "4R", "⑱②前の行が消えて1行前へずれても見つける");
    const edited = makeLines(texts.map((t, i) => (i === 4 ? "まったくちがうぶんになおしたぎょう" : t)));
    assertEqual(sorted(resolveManualExclusionLines("s", edited, [5], { 5: fp5 })), "5", "⑱③文が直されてどこにも一致しなければ、今までどおり書いた番号の行を外す（安全側）");
    assertEqual(sorted(resolveManualExclusionLines("s", lines, [5], null)), "5", "⑱④照合値が無い行は、今までどおり行番号だけで外す");
    assertEqual(sorted(resolveManualExclusionLines("s", makeLines(texts.slice(0, 3)), [5], { 5: fp5 })), "5", "⑱③曲が短くなりその行が無いときも、書いた番号のまま（何も壊さない）");
    // 同じ文が曲の中に2回ある（サビの繰り返し）：ずれても両方を外す
    const repeated = [...texts.slice(0, 8), texts[4], texts[9]];
    const fpRep = computeManualLineFingerprint("s", texts[4]);
    assertEqual(sorted(resolveManualExclusionLines("s", makeLines(["ふえたぎょう", ...repeated]), [5, 9], { 5: fpRep, 9: fpRep })), "6R,10R,6R,10R", "⑱②繰り返しの行がずれても、両方の行を外す");
  }

  // ===== ⑱-3 判定全体（computeAmbiguousLinesForSong）での理由と、比べる相手に依らないこと =====
  {
    const texts = Array.from({ length: 12 }, (_, i) => ownLine(2, i + 1));
    const target = { song: dummySong("t"), lines: makeLines(["ふえたいちぎょうめ", ...texts]) }; // 1行ずれた
    const others = [3, 4, 5].map((k) => ({ song: dummySong(`o${k}`), lines: makeLines(Array.from({ length: 12 }, (_, i) => ownLine(k, i + 1))) }));
    const options = { manualExclusions: { t: [4] }, manualFingerprints: { t: { 4: computeManualLineFingerprint("t", texts[3]) } } };
    const reasons = computeAmbiguousLinesForSong(target, buildUniquenessCorpus([target, ...others]), options);
    assertEqual(reasons.get(5), AMBIGUITY_REASON.MANUAL_RELOCATED, "⑱ずれた先の行は「manual-relocated」の理由で外す");
    assertEqual(reasons.has(4), false, "⑱ずれたあと元の番号にある関係の無い行は外さない");
    const oldWay = computeAmbiguousLinesForSong(target, buildUniquenessCorpus([target, ...others]), { manualExclusions: { t: [4] }, manualFingerprints: null });
    assertEqual(oldWay.has(5) === false && oldWay.has(4) === true, true, "⑱比較：照合値が無い今までの形では、ずれた行を見逃し、関係の無い行を外していた");
    // 比べる相手（出題範囲）が違っても、手作業の一覧の分は同じ（オンライン対戦で全員が同じ問題になる性質）
    const onlyTarget = computeLyricsUniquenessExclusions([target], options).get("t");
    const withOthers = computeLyricsUniquenessExclusions([target], { ...options, corpusEntries: others }).get("t");
    assertEqual([...onlyTarget].sort().join(), [...withOthers].sort().join(), "⑱照合はその曲自身の歌詞だけで決まり、比べる相手の曲に依らない");
  }

  // ===== ⑱-4 本番の一覧の形と、版・署名 =====
  {
    const listed = Object.entries(LYRICS_UNIQUENESS_MANUAL_EXCLUSIONS).flatMap(([songId, numbers]) => numbers.map((n) => `${songId}#${n}`));
    const printed = Object.entries(LYRICS_UNIQUENESS_MANUAL_FINGERPRINTS).flatMap(([songId, byLine]) => Object.keys(byLine).map((n) => `${songId}#${n}`));
    assertEqual(listed.length, 43, "⑱本番の一覧は43行（v451 の40行＋v452 で判断した3行）");
    assertEqual([...listed].sort().join(), [...printed].sort().join(), "⑱一覧のすべての行に照合値があり、一覧に無い行の照合値は無い");
    const valuesOk = Object.values(LYRICS_UNIQUENESS_MANUAL_FINGERPRINTS).every((byLine) => Object.values(byLine).every((v) => /^[0-9a-f]{3}$/.test(v)));
    assertEqual(valuesOk, true, "⑱照合値はすべて16進3桁（歌詞の文字・長いハッシュは入っていない）");
    for (const [songId, line] of [["bukatsuchu-ni-megaau-natte-omotteta-nda", 19], ["natsumatsuri-koishitau", 34], ["ohimesama-ni-shiteyo", 33]]) {
      assertEqual(LYRICS_UNIQUENESS_MANUAL_EXCLUSIONS[songId]?.includes(line), true, `⑱v452 で判断した行が一覧にある（${songId}#${line}）`);
    }
    assertEqual(LYRICS_UNIQUENESS_MANUAL_EXCLUSIONS["koibito-ijou-suki-miman"]?.includes(38), false, "⑱「後ろの1語が違う」組の、正解がはっきり分かれる側（koibito-ijou-suki-miman#38）は残す");
    assertEqual(Object.keys(LYRICS_UNIQUENESS_MANUAL_EXCLUSIONS).every((id) => SONGS.some((song) => song.id === id)), true, "⑱一覧の曲IDはすべて songs.js にある");
    assertEqual(LYRICS_QUESTION_ENGINE_VERSION, 5, "⑱問題の作り方の版は5（v453 で照合値の決め方を変えた。版3・版4とは同じ部屋で開始しない）");
    const changedPrint = computeLyricsTablesSignature({ manualFingerprints: { ...LYRICS_UNIQUENESS_MANUAL_FINGERPRINTS, "x-song": { 1: "000" } } });
    assertEqual(changedPrint !== computeLyricsTablesSignature(), true, "⑱照合値が違う端末どうしは、署名が違うので開始しない");
  }

  // ===== ⑱-5 本番の一覧が、行のずれた歌詞でも全モードで効く（実在の曲ID・ダミー歌詞） =====
  {
    const SONG_ID = "oh-darling";
    const LISTED = 7;
    const expected = LYRICS_UNIQUENESS_MANUAL_FINGERPRINTS[SONG_ID]?.[LISTED];
    assertEqual(typeof expected, "string", "⑱前提：一覧にこの行の照合値がある");
    const matchText = findDummyTextWithFingerprint(SONG_ID, expected);
    assertEqual(matchText !== null, true, "⑱前提：照合値が一致するダミー文を作れた");
    // 12行のダミー歌詞。一覧の行にあたる文（照合値が一致するダミー文）が、2行ずれて9行目にある。
    const texts = Array.from({ length: 12 }, (_, i) => ownLine(30, i + 1));
    texts[LISTED + 2 - 1] = matchText;
    const manualEntry = { song: SONGS.find((song) => song.id === SONG_ID), lines: makeLines(texts) };
    const others = PLAIN_REAL.slice(0, 4).map((song, i) => ({ song, lines: makeLines(Array.from({ length: 12 }, (_, j) => ownLine(40 + i, j + 1))) }));
    const entries = [manualEntry, ...others];
    const pool = entries.map((entry) => entry.song.id);
    const countLine = (build, lineNumber) => {
      let used = 0;
      for (let seed = 1; seed <= 60; seed += 1) {
        if (build(seed).some((q) => q.song.id === SONG_ID && q.hints.some((h) => h.startLine === lineNumber))) used += 1;
      }
      return used;
    };
    const solo = annotateLyricsUniqueness(entries, entries);
    const buildSolo = (seed) => buildLyricsQuizQuestions({ songsWithLyrics: solo, songPool: pool, questionCountValue: "all", answerPoolSizeValue: "4", seed });
    assertEqual(countLine(buildSolo, LISTED + 2), 0, "⑱1人用：ずれた先（9行目）は60通りのseedで一度もヒントに出ない");
    assertEqual(countLine(buildSolo, LISTED) > 0, true, "⑱1人用：元の番号（7行目、関係の無い行）は出題できる（誤って外さない）");
    const settings = { ...lyricsQuizBattleMode.defaultSettings(), questionCountValue: "all", answerPoolSizeValue: "4" };
    const buildOnline = (seed) => lyricsQuizBattleMode.buildQuestions({ seed, settings, runtimeContext: { ok: true, songsWithLyrics: entries.map((e) => ({ ...e })), songPool: pool } });
    assertEqual(countLine(buildOnline, LISTED + 2), 0, "⑱オンライン対戦：ずれた先はヒントに出ない");
    const party = filterQuizzableSongs(annotateLyricsUniqueness(entries, entries));
    const buildParty = (seed) =>
      buildLyricsQuizQuestions({ songsWithLyrics: [party[0]], songPool: [SONG_ID], distractorSongPool: pool, questionCountValue: "1", answerPoolSizeValue: "4", seed });
    assertEqual(countLine(buildParty, LISTED + 2), 0, "⑱1台で対戦：1曲ずつ作る問題でも、ずれた先はヒントに出ない");
    // オンライン対戦の2台：歌詞の並び順が違っても同じ問題（決定性）
    const fingerprintOf = (questions) => JSON.stringify(questions.map((q) => [q.song.id, q.hints.map((h) => h.startLine)]));
    const reversed = (seed) => lyricsQuizBattleMode.buildQuestions({ seed, settings, runtimeContext: { ok: true, songsWithLyrics: [...entries].reverse().map((e) => ({ ...e })), songPool: pool } });
    let sameAll = true;
    for (let seed = 1; seed <= 20; seed += 1) sameAll = sameAll && fingerprintOf(buildOnline(seed)) === fingerprintOf(reversed(seed));
    assertEqual(sameAll, true, "⑱オンライン対戦：読み込み順の違う2台でも20通りのseedで同じ問題");
  }

  // ===== ⑲ 保存場所の待ち切りは「保存」だけを打ち切り、計算は最後まで行う =====
  {
    const all = PLAIN_REAL.slice(0, 4).map((song, i) => ({ song, lines: makeLines(Array.from({ length: 12 }, (_, j) => ownLine(50 + i, j + 1))) }));
    // 2曲に同じ行を入れる（必ず外れるべき行がある）
    const sharedLine = "ふたつのきょくにおなじようにあるぎょう";
    all[0] = { ...all[0], lines: makeLines([...all[0].lines.map((l) => l.text).slice(0, 11), sharedLine]) };
    all[2] = { ...all[2], lines: makeLines([...all[2].lines.map((l) => l.text).slice(0, 11), sharedLine]) };
    const reference = annotateLyricsUniqueness([all[0], all[1]], all);
    const sortedLines = (annotated) => JSON.stringify(annotated.map((e) => [e.song.id, [...e.uniqueExcludedLineNumbers].sort((x, y) => x - y)]));
    const hanging = { get: () => new Promise(() => {}), put: () => new Promise(() => {}), delete: () => new Promise(() => {}) };
    // 計算そのものが待ち切り（30ms）より長くかかる端末（遅い端末の模擬：計算の前に 150ms 待つ）
    let computeCalls = 0;
    const slowCompute = async (entries) => {
      computeCalls += 1;
      await new Promise((resolve) => setTimeout(resolve, 150));
      return computeLyricsUniquenessExclusionsAsync(entries);
    };
    const cache = createLyricsBattleDerivedCache({
      store: hanging,
      readRevision: () => ({ persistent: null, session: 0 }),
      listStoredSongIds: async () => [],
      loadRecords: async () => new Map(),
      computeExclusions: slowCompute,
      storeTimeoutMs: 30,
    });
    const startedAt = Date.now();
    const result = await annotatePoolWithDeviceWideExclusions([all[0].song.id, all[1].song.id], all, cache);
    const elapsed = Date.now() - startedAt;
    assertEqual(sortedLines(result), sortedLines(reference), "⑲計算が待ち切りより長くかかっても、最後まで計算した結果で始める（未確認のヒントを出さない）");
    assertEqual(result[0].uniqueExcludedLineNumbers.includes(12), true, "⑲ほかの曲と同じ行は、待ち切りのあとでも外れている");
    assertEqual(elapsed >= 150 && computeCalls === 1, true, `⑲計算は打ち切られず1回だけ行われた（${elapsed}ms）`);

    // 計算が例外で失敗しても、その場の同期の計算に切り替えて同じ結果（除外なしで始めない）
    const throwingCache = createLyricsBattleDerivedCache({
      store: createMemoryDerivedStore(),
      readRevision: () => ({ persistent: null, session: 0 }),
      listStoredSongIds: async () => [],
      loadRecords: async () => new Map(),
      computeExclusions: async () => {
        throw new Error("模擬の失敗");
      },
    });
    const fromThrow = await annotatePoolWithDeviceWideExclusions([all[0].song.id, all[1].song.id], all, throwingCache);
    assertEqual(sortedLines(fromThrow), sortedLines(reference), "⑲計算が失敗しても、その場で計算し直した結果で始める（除外なしにならない）");

    // 索引を作っている途中に、もう1回開始した（2回続けて開始ボタン）：両方とも同じ正しい結果
    const store = createMemoryDerivedStore();
    const concurrentCache = createLyricsBattleDerivedCache({
      store,
      readRevision: () => ({ persistent: null, session: 0 }),
      listStoredSongIds: async () => [],
      loadRecords: async () => new Map(),
      computeExclusions: slowCompute,
    });
    const [first, second] = await Promise.all([
      annotatePoolWithDeviceWideExclusions([all[0].song.id, all[1].song.id], all, concurrentCache),
      annotatePoolWithDeviceWideExclusions([all[1].song.id, all[0].song.id], all, concurrentCache),
    ]);
    assertEqual(sortedLines(first), sortedLines(reference), "⑲計算中にもう一度開始しても、1回目は正しい結果");
    assertEqual(sortedLines([second[1], second[0]]), sortedLines(reference), "⑲計算中にもう一度開始しても、2回目も正しい結果");

    // 古い版の保存（同じキーでも、中の source が違う＝前の版・前の歌詞）は使わない
    const staleStore = createMemoryDerivedStore();
    const { key, source } = computePoolExclusionsCacheKey(all);
    await staleStore.put({ key, version: 1, source: source.replace(`|e${LYRICS_QUESTION_ENGINE_VERSION}|`, "|e3|"), exclusions: {}, savedAt: 0 });
    const staleCache = createLyricsBattleDerivedCache({
      store: staleStore,
      readRevision: () => ({ persistent: null, session: 0 }),
      listStoredSongIds: async () => [],
      loadRecords: async () => new Map(),
    });
    const fromStale = await annotatePoolWithDeviceWideExclusions([all[0].song.id, all[1].song.id], all, staleCache);
    assertEqual(sortedLines(fromStale), sortedLines(reference), "⑲前の版（e3）の保存が残っていても使わず、計算し直す");
    assertEqual(staleCache.getStats().exclusions.computed, 1, "⑲前の版の保存は「計算し直し」として数えられる");
    assertEqual(source.includes(`|t${computeLyricsTablesSignature()}|`), true, "⑲保存のキーには手作業の一覧と照合値の署名が入る（一覧を変えたら古い保存は使わない）");

    // 歌詞を追加した直後：曲が増えれば別の計算になり、新しい曲との重なりも外す
    const added = [...all, { song: PLAIN_REAL[4], lines: makeLines([all[1].lines[3].text, ...Array.from({ length: 11 }, (_, j) => ownLine(60, j + 1))]) }];
    const afterAdd = await annotatePoolWithDeviceWideExclusions([all[0].song.id, all[1].song.id], added, staleCache);
    assertEqual(afterAdd[1].uniqueExcludedLineNumbers.includes(4), true, "⑲歌詞を追加した直後でも、追加した曲と同じ行を外す（古い保存を使わない）");
    assertEqual(LYRICS_DERIVED_STORE_TIMEOUT_MS, 1500, "⑲アプリ本体の待ち切りは1.5秒のまま（保存場所の読み書きだけに使う）");
  }
  // ===== ⑳ 同じ問題のヒントに「括弧・記号・カタカナの違いだけの同じ文」を2つ出さない =====
  {
    const texts = ["ためしのぶんがここにある", "（ためしのぶんがここにある）", "タメシノブンガココニアル！", ...Array.from({ length: 6 }, (_, i) => ownLine(70, i + 1))];
    const lines = makeLines(texts);
    let dupQuestions = 0;
    for (let seed = 1; seed <= 200; seed += 1) {
      const candidates = generateAnchorLineCandidates(lines, { title: "ダミー曲", titleAliases: [] });
      const hints = buildHintSequence(lines, candidates[3].index, { seed, songId: "dup-test", questionIndex: 0, maxHints: 4 });
      const keys = hints.map((h) => normalizeForLyricsUniqueness(h.segment.text));
      if (new Set(keys).size !== keys.length) dupQuestions += 1;
      if (hints.length !== 4) dupQuestions += 1000;
    }
    assertEqual(dupQuestions, 0, "⑳括弧・記号・カタカナだけ違う同じ文は、1つの問題のヒントに1回だけ（200通りのseed、どれも4段階）");
  }
  // ===== ⑳-2【レビュー R3】使える行が4以下の曲（全部を使う道）でも、同じ文を2回出さない =====
  {
    const lines = makeLines(["すくないぎょうのためしぶん", "（スクナイギョウノタメシブン）", ownLine(71, 1), ownLine(71, 2)]);
    let dup = 0, total = 0;
    for (let seed = 1; seed <= 100; seed += 1) {
      const candidates = generateAnchorLineCandidates(lines, { title: "ダミー曲", titleAliases: [] });
      const hints = buildHintSequence(lines, candidates[2].index, { seed, songId: "few-test", questionIndex: 0, maxHints: 4 });
      const keys = hints.map((h) => normalizeForLyricsUniqueness(h.segment.text));
      if (new Set(keys).size !== keys.length) dup += 1;
      total += hints.length;
    }
    assertEqual(dup, 0, "⑳-2使える行が4以下の曲でも、括弧・カタカナだけ違う同じ文は1つの問題に1回だけ（100 seed）");
    assertEqual(total, 300, "⑳-2その場合のヒントは、重複を除いた3つ（数が減るだけで、問題は作れる）");
  }
}
