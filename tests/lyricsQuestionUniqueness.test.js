// js/lyricsQuestionUniqueness.js（答えが1曲に決まらない歌詞の行を出題しない共通フィルター）と、
// それを使う問題生成（js/lyricsQuizQuestionBuilder.js・js/battleModes/lyricsQuizBattleMode.js）のテスト。
//
// 【重要・著作権】このテストで使う歌詞テキストはすべて、テストのためだけに作ったダミーの文
// （実在の楽曲の歌詞ではない）。曲IDは、問題生成が回答候補を作るためにjs/data/songs.jsの実在IDを
// 必要とする箇所だけ実在の曲IDを使う（歌詞本文ではなく公開情報なので問題ない）。
//
// 本人が挙げた12のケース（①完全一致 ②部分重複 ③よくある言い回し ④句読点・空白 ⑤全角半角
// ⑥ひらがなカタカナ ⑦大文字小文字 ⑧同じ曲内の繰り返し ⑨別バージョン ⑩短すぎる
// ⑪他の曲の歌詞の一部 ⑫意味的に紛らわしい行＝手作業の一覧）に加えて、1人用とオンライン対戦で
// 同じ候補になること・seedによる決定論性・候補切れ・端末に一部の曲の歌詞が無い場合を確認する。

import {
  normalizeForLyricsUniqueness,
  buildUniquenessCorpus,
  computeAmbiguousLinesForSong,
  computeLyricsUniquenessExclusions,
  AMBIGUITY_REASON,
  LYRICS_UNIQUENESS_RULES_VERSION,
  MIN_UNIQUE_FRAGMENT_LENGTH,
  buildNearMatchCores,
  NEAR_MATCH_MIN_CORE_LENGTH,
  removeLongVowelMarks,
} from "../js/lyricsQuestionUniqueness.js";
import { LYRICS_QUESTION_ENGINE_VERSION } from "../js/lyricsQuizBattleCompatibility.js";
import { computePoolExclusionsCacheKey, createLyricsBattleDerivedCache, createMemoryDerivedStore, LYRICS_DERIVED_STORE_TIMEOUT_MS } from "../js/lyricsBattleDerivedCache.js";
import { generateAnchorLineCandidates } from "../js/lyricsSegmentEngine.js";
import {
  buildLyricsQuizQuestions,
  filterQuizzableSongs,
  validateLyricsQuizAvailability,
  annotateLyricsUniqueness,
  annotatePoolWithDeviceWideExclusions,
  generateAnswerPoolPreferringDeviceLyrics,
  MIN_DEVICE_LYRICS_CHOICES,
  countSongsExcludedByUniqueness,
} from "../js/lyricsQuizQuestionBuilder.js";
import * as uniquenessModule from "../js/lyricsQuestionUniqueness.js";
import * as lyricsQuizBattleMode from "../js/battleModes/lyricsQuizBattleMode.js";
import { LYRICS_UNIQUENESS_MANUAL_EXCLUSIONS } from "../js/data/lyricsUniquenessManualList.js";
import { SONGS } from "../js/data/songs.js";
import { generateAnswerPool } from "../js/lyricsQuizEngine.js";
import { createSeededRandom } from "../js/seededRandom.js";
import { assertEqual } from "./test-utils.js";

// ---------- テスト用の道具 ----------

// テキストの配列から、歌詞データ（{ line, text, start, end }[]）を作る（行番号は1始まり）。
function makeLines(texts) {
  return texts.map((text, i) => ({ line: i + 1, text, start: i * 3, end: i * 3 + 2.5 }));
}
function dummySong(id) {
  return { id, title: `ダミー曲${id}`, searchAliases: [] };
}
// 空の手作業一覧（フィルターそのものだけを確かめるため）。
const NO_LISTS = { manualExclusions: {} };

// Map<songId, Set> を比べやすい文字列にする。
function serializeSets(map) {
  return JSON.stringify([...map].map(([songId, set]) => [songId, [...set].sort((x, y) => x - y)]));
}

// 1曲分の「出題しない行番号→理由」を、比較相手の曲と一緒に求める。
function reasonsFor(target, others, options = NO_LISTS) {
  const corpus = buildUniquenessCorpus([target, ...others]);
  return computeAmbiguousLinesForSong(target, corpus, options);
}

// 問題生成で回答候補を作るため、実在の曲IDを使う（タイトルがダミー歌詞に含まれないものを選ぶ）。
// 【2026-12-15 v451】手作業の一覧（js/data/lyricsUniquenessManualList.js）に載っている曲は使わない
// （ダミー歌詞の行番号と一覧の行番号がたまたま重なると、テストの意図と関係なく行が除外されるため）。
const REAL = SONGS.filter((song) => !LYRICS_UNIQUENESS_MANUAL_EXCLUSIONS[song.id]).slice(0, 6);

// 各曲固有のダミー歌詞（曲ごとに必ず違う文にする）。sharedLinesを渡すと、その行を差し込む。
function uniqueLinesFor(index, sharedLines = []) {
  const own = [
    `みなとのあかりがゆれていた${index}ばんめ`,
    `しろいくもをおいかけていく${index}ばんめ`,
    `ちいさなまどにあめがふる${index}ばんめ`,
    `とけいのはりがまわりだす${index}ばんめ`,
    `ゆうやけいろのみちをかえる${index}ばんめ`,
  ];
  return makeLines([...own.slice(0, 2), ...sharedLines, ...own.slice(2)]);
}

export function runLyricsQuestionUniquenessTests() {
  // ===== 正規化 =====
  assertEqual(normalizeForLyricsUniqueness("ＡＢＣ１２３"), "abc123", "正規化：全角英数字→半角");
  assertEqual(normalizeForLyricsUniqueness("ｷﾗｷﾗ"), "きらきら", "正規化：半角カナ→全角→ひらがな（NFKC＋かな統一）");
  assertEqual(normalizeForLyricsUniqueness("キラキラ"), "きらきら", "正規化：カタカナ→ひらがな");
  assertEqual(normalizeForLyricsUniqueness("Hello MY Friend"), "hellomyfriend", "正規化：大文字小文字・空白");
  assertEqual(normalizeForLyricsUniqueness("あい、たい！？「いま」…♡"), "あいたいいま", "正規化：句読点・記号・絵文字を除去");
  assertEqual(normalizeForLyricsUniqueness("ラーメン"), "らーめん", "正規化：長音「ー」は残す");
  assertEqual(normalizeForLyricsUniqueness(null), "", "正規化：null → 空文字（例外を投げない）");

  // ===== ① 完全一致（別の曲に全く同じ行がある） =====
  {
    const a = { song: dummySong("a"), lines: makeLines(["みずいろのかさをさしてあるく", "あさのでんしゃにゆられている"]) };
    const b = { song: dummySong("b"), lines: makeLines(["みずいろのかさをさしてあるく", "よるのこうえんでまっている"]) };
    assertEqual(reasonsFor(a, [b]).get(1), AMBIGUITY_REASON.CROSS_SONG_EXACT, "①完全一致：別の曲にある行は除外（理由：完全一致）");
    assertEqual(reasonsFor(b, [a]).get(1), AMBIGUITY_REASON.CROSS_SONG_EXACT, "①完全一致：相手の曲側でも同じ行が除外される");
    assertEqual(reasonsFor(a, [b]).has(2), false, "①完全一致：重複していない行は残る");
  }

  // ===== ② 部分重複（短い行が、別の曲の長い行の一部）→ 短い方だけ除外、長い方は残る =====
  {
    const a = { song: dummySong("a"), lines: makeLines(["ほしぞらのしたでまっている", "べつのことばをならべてみる"]) };
    const b = { song: dummySong("b"), lines: makeLines(["ほしぞらのしたでまっているよきみを", "ぜんぜんちがうぎょうがある"]) };
    assertEqual(reasonsFor(a, [b]).get(1), AMBIGUITY_REASON.CROSS_SONG_SUBSTRING, "②部分重複：短い行（別の曲の行の一部）は除外");
    assertEqual(reasonsFor(b, [a]).has(1), false, "②部分重複：より長い行は一意なので残る（長い方を優先して使える）");
  }

  // ===== ③ よくある言い回し（3曲に出てくる） =====
  {
    const phrase = "ずっとそばにいてほしい";
    const songs = ["a", "b", "c"].map((id, i) => ({
      song: dummySong(id),
      lines: makeLines([phrase, `それぞれのきょく${"いろは"[i]}のぎょう`]),
    }));
    const exclusions = computeLyricsUniquenessExclusions(songs, NO_LISTS);
    assertEqual(
      songs.map((entry) => exclusions.get(entry.song.id).has(1)),
      [true, true, true],
      "③よくある言い回し：3曲すべてで除外される"
    );
  }

  // ===== ④ 句読点・空白の違い =====
  {
    const a = { song: dummySong("a"), lines: makeLines(["あいたい、 いますぐ！きみに"]) };
    const b = { song: dummySong("b"), lines: makeLines(["あいたい いますぐ きみに"]) };
    assertEqual(reasonsFor(a, [b]).get(1), AMBIGUITY_REASON.CROSS_SONG_EXACT, "④句読点・空白だけの違いは同じ行とみなす");
  }

  // ===== ⑤ 全角・半角の違い =====
  {
    const a = { song: dummySong("a"), lines: makeLines(["ＡＢＣのうたをうたう", "ﾐﾗｲﾍﾄﾂﾂﾞｸﾐﾁ"]) };
    const b = { song: dummySong("b"), lines: makeLines(["abcのうたをうたう", "ミライヘトツヅクミチ"]) };
    const reasons = reasonsFor(a, [b]);
    assertEqual(reasons.get(1), AMBIGUITY_REASON.CROSS_SONG_EXACT, "⑤全角英字と半角英字は同じ行とみなす");
    assertEqual(reasons.get(2), AMBIGUITY_REASON.CROSS_SONG_EXACT, "⑤半角カナ（濁点つき）と全角カナは同じ行とみなす");
  }

  // ===== ⑥ ひらがな・カタカナの違い =====
  {
    const a = { song: dummySong("a"), lines: makeLines(["キラキラひかるよぞら"]) };
    const b = { song: dummySong("b"), lines: makeLines(["きらきらひかるよぞら"]) };
    assertEqual(reasonsFor(a, [b]).get(1), AMBIGUITY_REASON.CROSS_SONG_EXACT, "⑥ひらがなとカタカナの違いは同じ行とみなす");
  }

  // ===== ⑦ 大文字・小文字の違い =====
  {
    const a = { song: dummySong("a"), lines: makeLines(["Hello MY friend"]) };
    const b = { song: dummySong("b"), lines: makeLines(["hello my FRIEND"]) };
    assertEqual(reasonsFor(a, [b]).get(1), AMBIGUITY_REASON.CROSS_SONG_EXACT, "⑦大文字・小文字の違いは同じ行とみなす");
  }

  // ===== ⑧ 同じ曲の中での繰り返し（サビ等）は除外しない =====
  {
    const a = {
      song: dummySong("a"),
      lines: makeLines(["くりかえすさびのぎょうです", "まんなかのちがうぎょう", "くりかえすさびのぎょうです"]),
    };
    const b = { song: dummySong("b"), lines: makeLines(["まったくかんけいのないきょく"]) };
    const reasons = reasonsFor(a, [b]);
    assertEqual([reasons.has(1), reasons.has(3)], [false, false], "⑧同じ曲内の繰り返しは除外しない（答えは変わらないため）");
    const candidates = generateAnchorLineCandidates(a.lines, { excludedLineNumbers: reasons.keys() });
    assertEqual(candidates[2].isRepeat, true, "⑧繰り返しの行は従来どおりisRepeat（減点のみ）として扱われる");
  }

  // ===== ⑨ 別バージョン（同じ歌詞の曲が2つ）→ どちらも出題しない =====
  {
    const sameLyrics = ["べつばーじょんのおなじかし", "にばんめのおなじかしです", "さいごのおなじかしのぎょう"];
    const songsWithLyrics = [
      { song: REAL[0], lines: makeLines(sameLyrics) },
      { song: REAL[1], lines: makeLines(sameLyrics) },
      { song: REAL[2], lines: uniqueLinesFor(3) },
    ];
    const quizzable = filterQuizzableSongs(songsWithLyrics).map((entry) => entry.song.id);
    assertEqual(quizzable, [REAL[2].id], "⑨別バージョン（全行が同じ）の2曲はどちらも出題対象から外れる");
    assertEqual(countSongsExcludedByUniqueness(songsWithLyrics), 2, "⑨重複が原因で出題できない曲数を数えられる");
    const availability = validateLyricsQuizAvailability(songsWithLyrics, "3");
    assertEqual(availability.ok, false, "⑨3曲必要なのに1曲しか出題できない → ok:false");
    assertEqual(availability.reason.includes("2曲は、歌詞が他の曲と重複"), true, "⑨理由の文に、重複で出題できない曲数が添えられる");
  }

  // ===== ⑩ 短すぎる行 =====
  {
    const a = { song: dummySong("a"), lines: makeLines(["ねえ", "らら！", "あいうえ", "！？…"]) };
    const reasons = reasonsFor(a, []);
    assertEqual(reasons.get(1), AMBIGUITY_REASON.TOO_SHORT, `⑩正規化後${MIN_UNIQUE_FRAGMENT_LENGTH}文字未満の行は除外（2文字）`);
    assertEqual(reasons.get(2), AMBIGUITY_REASON.TOO_SHORT, "⑩記号を除くと短すぎる行も除外");
    assertEqual(reasons.has(3), false, `⑩ちょうど${MIN_UNIQUE_FRAGMENT_LENGTH}文字で、他の曲に無ければ残す`);
    assertEqual(reasons.get(4), AMBIGUITY_REASON.EMPTY, "⑩記号だけの行（正規化すると空）は除外");
  }

  // ===== ⑪ 他の曲の歌詞の一部（2行にまたがって出てくる場合も） =====
  {
    const a = { song: dummySong("a"), lines: makeLines(["かぜのなかでうたうよ", "ほかとはちがうぎょう"]) };
    const b = { song: dummySong("b"), lines: makeLines(["とおくへいこうかぜのなか", "でうたうよふたりで"]) };
    assertEqual(
      reasonsFor(a, [b]).get(1),
      AMBIGUITY_REASON.CROSS_SONG_SUBSTRING,
      "⑪別の曲で2行にまたがって歌われているフレーズも、部分一致として除外"
    );
    assertEqual(reasonsFor(a, [b]).has(2), false, "⑪一致しない行は残る");
  }

  // ===== ⑫ 意味的に紛らわしい行（機械的には一意）→ 手作業の一覧で除外 =====
  {
    const a = { song: dummySong("a"), lines: makeLines(["きかいてきにはいちいのぎょう", "べつのふつうのぎょうです"]) };
    const reasons = reasonsFor(a, [], { manualExclusions: { a: [1] } });
    assertEqual(reasons.get(1), AMBIGUITY_REASON.MANUAL, "⑫手作業の一覧に載せた行は除外（理由：手作業）");
    assertEqual(reasons.has(2), false, "⑫一覧に無い行は残る");
  }

  // ===== 配布するデータに歌詞本文が入っていないこと =====
  {
    const manualOk = Object.values(LYRICS_UNIQUENESS_MANUAL_EXCLUSIONS).every(
      (value) => Array.isArray(value) && value.every((n) => Number.isInteger(n))
    );
    assertEqual(manualOk, true, "手作業の一覧は「曲ID→行番号（整数）の配列」だけで、歌詞の文字列を含まない");
    // 【2026-12-15 v451】歌詞から作った値（内容ハッシュ・除外行の一覧）をリポジトリに置かない
    assertEqual(typeof uniquenessModule.resolveIndexedAmbiguousLines, "undefined", "事前計算の一覧を使う関数は無い（一覧をやめた）");
    assertEqual(Object.values(AMBIGUITY_REASON).includes("index"), false, "除外の理由に「事前計算の一覧」は無い");
  }

  // ===== 【2026-12-15 v451】判定は端末にある歌詞だけで決まる（リポジトリの一覧は使わない） =====
  {
    const lines = makeLines(["いちぎょうめのだみー", "にぎょうめのだみーです"]);
    const reasons = computeAmbiguousLinesForSong({ song: dummySong("a"), lines }, buildUniquenessCorpus([]), {
      ambiguityIndex: { songs: { a: { contentHash: "x", lineCount: 2, ambiguousLines: [2] } } }, // 古い呼び方で渡しても使わない
      manualExclusions: {},
    });
    assertEqual(reasons.has(2), false, "比べる相手の歌詞が端末に無ければ、その行は除外されない（古い一覧の形の値を渡しても無視）");
  }

  // ===== 問題生成：除外した行は、どのseedでもヒントに出ない =====
  const SHARED = "ふたつのきょくにあるぎょうです";
  const songsWithShared = REAL.map((song, index) => ({
    song,
    lines: uniqueLinesFor(index + 1, index < 2 ? [SHARED] : []),
  }));
  const songPool = REAL.map((song) => song.id);
  {
    let leaked = 0;
    let built = 0;
    for (let seed = 1; seed <= 150; seed += 1) {
      const questions = buildLyricsQuizQuestions({
        songsWithLyrics: songsWithShared,
        songPool,
        questionCountValue: "all",
        answerPoolSizeValue: "4",
        seed,
      });
      built += questions.length;
      questions.forEach((question) => {
        if (question.hints.some((hint) => normalizeForLyricsUniqueness(hint.segment.text) === normalizeForLyricsUniqueness(SHARED))) {
          leaked += 1;
        }
      });
    }
    assertEqual(built, 150 * REAL.length, "共有行があっても、各曲に一意な行があれば全曲出題できる（150seed×6曲）");
    assertEqual(leaked, 0, "2曲に共通する行は、150通りのseedのどの問題のヒントにも出ない");
  }

  // ===== 決定論性：同じseed・同じ入力なら同じ問題 =====
  {
    const build = (seed) =>
      buildLyricsQuizQuestions({ songsWithLyrics: songsWithShared, songPool, questionCountValue: "4", answerPoolSizeValue: "4", seed }).map(
        (q) => ({ id: q.song.id, lines: q.hints.map((h) => h.startLine), pool: q.answerPool.map((s) => s.id) })
      );
    assertEqual(build(777), build(777), "同じseedなら、出題曲・ヒントの行・回答候補が完全に同じ");
  }

  // ===== 1人用（端末の全曲と比較）とオンライン（出題範囲＋事前一覧）が同じ候補になる =====
  // 端末に全曲の歌詞があり、出題範囲も全曲という（いちばん普通の）状況。
  {
    const seed = 4242;
    const offlineEntries = annotateLyricsUniqueness(songsWithShared, songsWithShared);
    const offline = buildLyricsQuizQuestions({
      songsWithLyrics: offlineEntries,
      songPool,
      questionCountValue: "all",
      answerPoolSizeValue: "4",
      seed,
    });
    const settings = { ...lyricsQuizBattleMode.defaultSettings(), questionCountValue: "all", answerPoolSizeValue: "4" };
    const online = lyricsQuizBattleMode.buildQuestions({
      seed,
      settings,
      runtimeContext: { ok: true, songsWithLyrics: songsWithShared, songPool },
    });
    const shape = (questions) => questions.map((q) => ({ id: q.song.id, lines: q.hints.map((h) => h.startLine) }));
    assertEqual(shape(online), shape(offline), "1人用とオンライン対戦で、同じ入力なら出題曲・ヒントの行が完全に一致する");

    // 候補集合そのもの（出題しない行番号）も一致する。
    const offlineSets = offlineEntries.map((e) => [e.song.id, [...e.uniqueExcludedLineNumbers].sort((x, y) => x - y)]);
    const onlineExclusions = computeLyricsUniquenessExclusions(songsWithShared);
    const onlineSets = songsWithShared.map((e) => [e.song.id, [...onlineExclusions.get(e.song.id)].sort((x, y) => x - y)]);
    assertEqual(onlineSets, offlineSets, "1人用とオンラインで「出題しない行」の集合が一致する");
  }

  // ===== 端末に一部の曲の歌詞が無い場合（オンライン：端末ごとの差が問題に影響しない） =====
  {
    // 出題範囲は最初の3曲。範囲外の曲（REAL[5]）が1曲目と同じ行を持っているが、
    // その曲の歌詞は端末Aにはあり、端末Bには無い。
    const poolEntries = songsWithShared.slice(0, 3);
    const outside = { song: REAL[5], lines: makeLines(["はんいがいのきょくのぎょう", poolEntries[2].lines[0].text]) };
    const poolIds = poolEntries.map((e) => e.song.id);
    const sharedLineNumber = poolEntries[2].lines[0].line;
    // オンラインのruntimeContextには、出題範囲の曲しか入らない（prepareRuntimeContextの仕様）。
    // そのため判定は「出題範囲の曲どうし＋事前一覧」だけで決まり、範囲外の曲を端末に
    // 持っているかどうか（端末ごとに違う）には左右されない。
    const onlineOnly = computeLyricsUniquenessExclusions(poolEntries, NO_LISTS);
    assertEqual(onlineOnly.get(poolEntries[2].song.id).has(sharedLineNumber), false, "オンライン：範囲外の曲は比較に使わない（端末差で問題がずれない）");
    // 【2026-12-15 v451】範囲外の曲との重複を補っていた事前一覧はやめた。範囲外の曲とだけ重なる行は
    // 出題されうるが、回答候補は出題範囲の曲から選ぶので、選択肢の中では答えが1曲に決まる。
    const deviceA = computeLyricsUniquenessExclusions(poolEntries); // 範囲外の曲を持つ端末も、持たない端末も同じ入力
    assertEqual(serializeSets(deviceA), serializeSets(onlineOnly), "オンライン：本番の呼び方でも、範囲外の曲の有無で結果が変わらない");
    const settings = { ...lyricsQuizBattleMode.defaultSettings(), questionCountValue: "all", answerPoolSizeValue: "4" };
    const twice = [1, 2].map(() =>
      lyricsQuizBattleMode
        .buildQuestions({ seed: 99, settings, runtimeContext: { ok: true, songsWithLyrics: poolEntries.map((e) => ({ ...e })), songPool: poolIds } })
        .map((q) => ({ id: q.song.id, lines: q.hints.map((h) => h.startLine) }))
    );
    assertEqual(twice[0], twice[1], "オンライン：同じseed・同じ出題範囲なら、どの端末でも同じ問題");
    const poolOnlyChoices = lyricsQuizBattleMode
      .buildQuestions({ seed: 99, settings, runtimeContext: { ok: true, songsWithLyrics: poolEntries, songPool: poolIds } })
      .every((q) => q.answerPool.every((candidate) => poolIds.includes(candidate.id)));
    assertEqual(poolOnlyChoices, true, "オンライン：回答候補は出題範囲の曲だけ（範囲外の曲と重なる行でも、選択肢の中では1曲に決まる）");

    // 1人用：端末にある範囲外の曲とも比べるので、その行は出題しない（より安全側）。
    const offline = annotateLyricsUniqueness(poolEntries, [...poolEntries, outside]);
    assertEqual(offline[2].uniqueExcludedLineNumbers.includes(poolEntries[2].lines[0].line), true, "1人用：範囲外の曲と同じ行も除外する");
    // 1曲だけ渡して問題を作る（パーティーの差し替え問題と同じ形）ときも、付けた除外結果が使われる。
    let leaked = false;
    for (let seed = 1; seed <= 60; seed += 1) {
      const [question] = buildLyricsQuizQuestions({
        songsWithLyrics: [offline[2]],
        songPool: [offline[2].song.id],
        distractorSongPool: poolIds,
        questionCountValue: "1",
        answerPoolSizeValue: "4",
        seed,
      });
      if (question.hints.some((h) => h.startLine === poolEntries[2].lines[0].line)) leaked = true;
    }
    assertEqual(leaked, false, "1曲だけで問題を作るとき（パーティーの差し替え）も、全曲と比べた除外が効く");
  }

  // ===== 候補切れ：無限ループせず、出題できる分だけ作る =====
  {
    const same = ["ぜんぶおなじかしのいちぎょうめ", "ぜんぶおなじかしのにぎょうめ"];
    const allSame = REAL.map((song) => ({ song, lines: makeLines(same) }));
    const questions = buildLyricsQuizQuestions({ songsWithLyrics: allSame, songPool, questionCountValue: "all", answerPoolSizeValue: "4", seed: 1 });
    assertEqual(questions.length, 0, "全曲の歌詞が同じ → 出題できる問題0件（例外・無限ループにならない）");
    const availability = validateLyricsQuizAvailability(allSame, "all");
    assertEqual(availability.ok, false, "全曲の歌詞が同じ → 開始前チェックでok:false");
    assertEqual(availability.reason.includes("答えが1曲に決まらない"), true, "開始前チェックの理由で、重複が原因だと分かる");

    const mixed = [
      { song: REAL[0], lines: makeLines(same) },
      { song: REAL[1], lines: makeLines(same) },
      { song: REAL[2], lines: uniqueLinesFor(3) },
    ];
    const fewer = buildLyricsQuizQuestions({ songsWithLyrics: mixed, songPool: mixed.map((e) => e.song.id), questionCountValue: "3", answerPoolSizeValue: "4", seed: 5 });
    assertEqual(fewer.map((q) => q.song.id), [REAL[2].id], "3問要求でも、答えが1曲に決まる曲だけで出題（1問）。重複した2曲を無理に出さない");

    // 一意な行が1行しかない曲：ヒントは1段階で打ち切り（stopReasonつき）。
    const oneUnique = [
      { song: REAL[0], lines: makeLines([...same, "このきょくだけのゆいいつのぎょう"]) },
      { song: REAL[1], lines: makeLines(same) },
    ];
    const [single] = buildLyricsQuizQuestions({ songsWithLyrics: oneUnique, songPool: [REAL[0].id, REAL[1].id], questionCountValue: "1", answerPoolSizeValue: "4", seed: 3 });
    assertEqual([single.song.id, single.hints.length, single.hints[0].stopReason], [REAL[0].id, 1, "insufficient-candidates"], "一意な行が1行だけ → ヒント1つで打ち切り（重複行で水増ししない）");
  }

  // ===== オンライン対戦：ルームの版と、古いアプリとの互換 =====
  {
    const settings = lyricsQuizBattleMode.defaultSettings();
    assertEqual(settings.lyricsUniquenessRulesVersion, LYRICS_UNIQUENESS_RULES_VERSION, "新しく作るルームの設定には、出題ルールの版が入る");
    assertEqual(typeof settings.lyricsUniquenessRulesVersion, "number", "版は数値（Firebaseへそのまま保存できる値。歌詞は含まない）");

    const legacySettings = { ...settings, questionCountValue: "all", answerPoolSizeValue: "4" };
    delete legacySettings.lyricsUniquenessRulesVersion;
    assertEqual(
      lyricsQuizBattleMode.resolveLyricsUniquenessForSettings(legacySettings),
      { supported: true, lyricsUniqueness: { enabled: false } },
      "版が無いルーム（古いアプリのホストが作成）→ 除外しない（ホストと同じ問題にするため）"
    );
    const legacyQuestions = lyricsQuizBattleMode.buildQuestions({ seed: 11, settings: legacySettings, runtimeContext: { ok: true, songsWithLyrics: songsWithShared, songPool } });
    const oldBehavior = buildLyricsQuizQuestions({ songsWithLyrics: songsWithShared, songPool, questionCountValue: "all", answerPoolSizeValue: "4", seed: 11, lyricsUniqueness: { enabled: false } });
    const shape = (questions) => questions.map((q) => ({ id: q.song.id, lines: q.hints.map((h) => h.startLine) }));
    assertEqual(shape(legacyQuestions), shape(oldBehavior), "版が無いルームでは、従来（除外なし）と完全に同じ問題になる");

    const futureSettings = { ...settings, questionSource: { type: "allSongs" }, lyricsUniquenessRulesVersion: LYRICS_UNIQUENESS_RULES_VERSION + 1 };
    assertEqual(
      lyricsQuizBattleMode.validateSettings(futureSettings),
      "歌詞クイズの出題ルールのバージョンが一致しません。アプリを更新してください。",
      "自分より新しい版のルーム → 設定検証でアプリ更新を案内"
    );
    assertEqual(
      lyricsQuizBattleMode.buildQuestions({ seed: 1, settings: futureSettings, runtimeContext: { ok: true, songsWithLyrics: songsWithShared, songPool } }),
      [],
      "自分より新しい版のルーム → 問題を作らない（ずれた問題で対戦しない）"
    );
    assertEqual(
      lyricsQuizBattleMode.checkRuntimeAvailability({ runtimeContext: { ok: true, songsWithLyrics: songsWithShared }, settings: futureSettings }).ok,
      false,
      "自分より新しい版のルーム → 開始前チェックもok:false"
    );
  }

  // ===== ⑬【2026-12-15 v450】ほぼ同じ行（別の曲の行と、端の1〜2文字しか違わない） =====
  // 本物の歌詞の監査で残っていた形（助詞1文字・かけ声が付いただけ）を、ダミーの文で再現する。
  {
    const base = "ほしのふるおかでまつ"; // 10文字
    const near = (lines, otherLines) =>
      reasonsFor({ song: dummySong("a"), lines: makeLines(lines) }, [{ song: dummySong("b"), lines: makeLines(otherLines) }]);
    assertEqual(near([`${base}ね`], [base]).get(1), AMBIGUITY_REASON.CROSS_SONG_NEAR, "⑬末尾に1文字（ひらがな）足しただけの行は除外（理由：ほぼ同じ）");
    assertEqual(near([`${base}時`], [base]).get(1), AMBIGUITY_REASON.CROSS_SONG_NEAR, "⑬1文字なら漢字でも除外（「〜した時」等）");
    assertEqual(near([`ah${base}`], [base]).get(1), AMBIGUITY_REASON.CROSS_SONG_NEAR, "⑬先頭に英字2文字（かけ声）だけ足した行は除外");
    assertEqual(near([`${base}し`], [`${base}よね`]).get(1), AMBIGUITY_REASON.CROSS_SONG_NEAR, "⑬両方の行の端が違う（〜し／〜よね）だけでも除外");
    assertEqual(near([`${base}よね`], [`${base}し`]).get(1), AMBIGUITY_REASON.CROSS_SONG_NEAR, "⑬相手の曲側でも同じく除外される");
    assertEqual(near([`夜空${base}`], [base]).has(1), false, "⑬漢字の言葉（2文字）が付いた行は残す（意味のある言葉なので、知っていれば区別できる）");
    assertEqual(near([`${base}ばかり`], [base]).has(1), false, "⑬3文字以上違う行は残す（除外しすぎない）");
    assertEqual(near(["あいたいね"], ["あいたい"]).has(1), false, `⑬芯が${NEAR_MATCH_MIN_CORE_LENGTH}文字未満の短い行は、ほぼ同じ判定をしない（短い決まり文句で除外しすぎない）`);
    assertEqual(near([`もう${base}`, "まったくべつのことば"], [`${base}`]).has(2), false, "⑬関係ない行は残る");
    // 同じ曲の中の「ほぼ同じ行」（サビの言い換え）は、答えが変わらないので除外しない
    assertEqual(near([`${base}ね`, `${base}よ`], ["まったくべつのことば"]).size, 0, "⑬同じ曲の中だけの、ほぼ同じ行は除外しない");
    // 行全体どうしで比べる（別の曲の長い行の途中に芯があるだけなら、ほぼ同じとはみなさない）
    assertEqual(near([`${base}ね`], [`ずっと${base}つづけている`]).has(1), false, "⑬別の曲の長い行の途中にあるだけなら、ほぼ同じとはみなさない（除外しすぎない）");
    assertEqual([...buildNearMatchCores("あいうえおかき")].includes("あいうえおか"), true, "⑬芯：末尾1文字を削った形を含む");
    assertEqual([...buildNearMatchCores("漢字あいうえお")].includes("あいうえお"), false, "⑬芯：漢字2文字は削らない");

    // 全モード共通：1人用（端末の全曲と比較）とオンライン対戦（出題範囲どうし）の両方で、
    // ほぼ同じ行がヒントに出ない
    const songsWithNear = REAL.slice(0, 4).map((song, i) => ({
      song,
      lines: makeLines([
        `ほしのふるおかでまつ${i === 0 ? "ね" : i === 1 ? "" : `${i}ばんのうた`}`,
        ...uniqueLinesFor(i).map((line) => line.text),
      ]),
    }));
    const songPool = songsWithNear.map((entry) => entry.song.id);
    for (const [label, lyricsUniqueness] of [["1人用", {}], ["オンライン対戦", { enabled: true }]]) {
      let nearUsed = 0;
      for (let seed = 1; seed <= 40; seed += 1) {
        const questions = buildLyricsQuizQuestions({ songsWithLyrics: [...songsWithNear], songPool, questionCountValue: "all", answerPoolSizeValue: "4", seed, lyricsUniqueness });
        for (const q of questions) {
          // REAL[0] の1行目が「ほぼ同じ行」（REAL[1] の1行目は、REAL[0] の1行目の一部なので部分一致で除外）
          if (q.song.id === REAL[0].id && q.hints.some((h) => h.startLine === 1)) nearUsed += 1;
        }
      }
      assertEqual(nearUsed, 0, `⑬${label}：ほぼ同じ行は、40通りのseedで一度もヒントに出ない`);
    }

    // 判定方法を変えたので、問題の作り方の版を上げ、保存した計算結果のキーにも版を入れる
    assertEqual(LYRICS_QUESTION_ENGINE_VERSION >= 2, true, "⑬問題の作り方の版を上げた（古いアプリとは同じ部屋で開始しない）");
    assertEqual(LYRICS_QUESTION_ENGINE_VERSION >= 3, true, "⑬【v451】事前一覧をやめ・手作業の一覧を足したので版3以上（v449＝版2とは同じ部屋で開始しない）");
    assertEqual(LYRICS_QUESTION_ENGINE_VERSION, 4, "⑬【v452】手作業の一覧に3行・照合値を足したので版4（v450・v451＝版3とは同じ部屋で開始しない）");
    assertEqual(
      computePoolExclusionsCacheKey(songsWithNear).source.includes(`|e${LYRICS_QUESTION_ENGINE_VERSION}|`),
      true,
      "⑬保存した除外行のキーに、問題の作り方の版が入る（前の判定方法の結果を使わない）"
    );
  }

  // ===== ⑭【2026-12-15 v450 レビューの境界例A】長音「ー」だけが違う短い行 =====
  {
    const near = (lines, otherLines) =>
      reasonsFor({ song: dummySong("a"), lines: makeLines(lines) }, [{ song: dummySong("b"), lines: makeLines(otherLines) }]);
    assertEqual(removeLongVowelMarks("ぴよーぴよ"), "ぴよぴよ", "⑭長音を除く");
    assertEqual(near(["ぴよーぴよ"], ["ぴよぴよ"]).get(1), AMBIGUITY_REASON.CROSS_SONG_LONG_VOWEL, "⑭「ー」の有無だけ違う短い行は除外（理由：長音だけ違う）");
    assertEqual(near(["ぴよぴよ"], ["ぴよーぴよー"]).get(1), AMBIGUITY_REASON.CROSS_SONG_LONG_VOWEL, "⑭逆向き（相手の曲だけに「ー」がある）でも除外");
    assertEqual(near(["ぴよーーぴよ"], ["きょうもぴよーぴよとなく"]).get(1), AMBIGUITY_REASON.CROSS_SONG_LONG_VOWEL, "⑭「ー」の数が違い、相手の長い行の一部でも除外");
    assertEqual(near(["ぽーーーん"], ["ぽんぽこ"]).has(1), false, "⑭「ー」を除くと3文字未満の行は比べない（除外しすぎない）");
    assertEqual(near(["ぴよーぴよ"], ["ぴよぴぴよ"]).has(1), false, "⑭「ー」以外の文字が違えば残す");
    assertEqual(near(["あさからーめんをたべたい"], ["あさからめんをたべたい"]).get(1), AMBIGUITY_REASON.CROSS_SONG_LONG_VOWEL, "⑭長い行でも「ー」だけの違いは除外");
  }

  // ===== ⑯【2026-12-15 v451 境目B】手作業の一覧は、歌詞クイズの全モードで同じように効く =====
  {
    const MANUAL_SONG_ID = "oh-darling";
    const MANUAL_LINE = 7;
    assertEqual(LYRICS_UNIQUENESS_MANUAL_EXCLUSIONS[MANUAL_SONG_ID]?.includes(MANUAL_LINE), true, "⑯前提：一覧にこの曲・行がある");
    const manualSong = SONGS.find((song) => song.id === MANUAL_SONG_ID);
    // ダミーの歌詞（8行とも、ほかの曲に無い文）。7行目が一覧で除外される行にあたる。
    const manualEntry = {
      song: manualSong,
      lines: makeLines([1, 2, 3, 4, 5, 6, 7, 8].map((n) => `てすとだけのぶん${"あいうえおかきく"[n - 1]}ぎょうめのうた`)),
    };
    const others = REAL.slice(0, 4).map((song, i) => ({ song, lines: uniqueLinesFor(i + 20) }));
    const entries = [manualEntry, ...others];
    const pool = entries.map((entry) => entry.song.id);
    const usesManualLine = (questions) =>
      questions.some((q) => q.song.id === MANUAL_SONG_ID && q.hints.some((h) => h.startLine === MANUAL_LINE));
    const countOver = (build) => {
      let used = 0;
      for (let seed = 1; seed <= 60; seed += 1) if (usesManualLine(build(seed))) used += 1;
      return used;
    };
    // 1人用・苦手曲・オリジナル問題（端末の全曲と比べた除外を付けて渡す）
    const soloEntries = annotateLyricsUniqueness(entries, entries);
    assertEqual(soloEntries[0].uniqueExcludedLineNumbers.includes(MANUAL_LINE), true, "⑯1人用：除外行に一覧の行が入る");
    assertEqual(
      countOver((seed) => buildLyricsQuizQuestions({ songsWithLyrics: soloEntries, songPool: pool, questionCountValue: "all", answerPoolSizeValue: "4", seed })),
      0,
      "⑯1人用：60通りのseedで一覧の行はヒントに出ない"
    );
    // オンライン対戦（出題範囲どうし、部屋の版あり）
    const settings = { ...lyricsQuizBattleMode.defaultSettings(), questionCountValue: "all", answerPoolSizeValue: "4" };
    assertEqual(
      countOver((seed) => lyricsQuizBattleMode.buildQuestions({ seed, settings, runtimeContext: { ok: true, songsWithLyrics: entries.map((e) => ({ ...e })), songPool: pool } })),
      0,
      "⑯オンライン対戦：60通りのseedで一覧の行はヒントに出ない"
    );
    // 1台で対戦（パーティー）：出題できる曲に絞り、1曲ずつ問題を作る（差し替え問題と同じ形）
    const partyEntries = filterQuizzableSongs(annotateLyricsUniqueness(entries, entries));
    assertEqual(
      countOver((seed) =>
        buildLyricsQuizQuestions({ songsWithLyrics: [partyEntries[0]], songPool: [MANUAL_SONG_ID], distractorSongPool: pool, questionCountValue: "1", answerPoolSizeValue: "4", seed })
      ),
      0,
      "⑯1台で対戦：1曲ずつ作る問題でも一覧の行はヒントに出ない"
    );
    // 比較：除外ルールの無い古い部屋（版なし）では出ることがある（＝上のテストが意味を持つ）
    const legacySettings = { ...settings };
    delete legacySettings.lyricsUniquenessRulesVersion;
    assertEqual(
      countOver((seed) => lyricsQuizBattleMode.buildQuestions({ seed, settings: legacySettings, runtimeContext: { ok: true, songsWithLyrics: entries.map((e) => ({ ...e })), songPool: pool } })) > 0,
      true,
      "⑯比較：除外ルールの無い古い部屋では、その行もヒントに出ることがある"
    );
    // 一覧の形：曲ID → 1以上の整数の昇順・重複なし（歌詞の文字列やハッシュを含まない）
    const wellFormed = Object.values(LYRICS_UNIQUENESS_MANUAL_EXCLUSIONS).every(
      (numbers) => numbers.every((n, i) => Number.isInteger(n) && n >= 1 && (i === 0 || numbers[i - 1] < n))
    );
    assertEqual(wellFormed, true, "⑯手作業の一覧は、曲IDごとに行番号（整数・昇順・重複なし）だけ");
  }
}

// ===== ⑮【2026-12-15 v451】1人用・パーティーの除外行は端末の中で計算し、端末の中にだけ保存して使い回す =====
export async function runLyricsQuestionUniquenessAsyncTests() {
  const shared = "ふたつのきょくにあるぎょうです";
  const all = REAL.map((song, index) => ({ song, lines: uniqueLinesFor(index + 1, index === 0 || index === 4 ? [shared] : []) }));
  const sortedLines = (annotated) => annotated.map((e) => [e.song.id, [...e.uniqueExcludedLineNumbers].sort((x, y) => x - y)]);
  const makeCache = (store = createMemoryDerivedStore()) => ({
    store,
    cache: createLyricsBattleDerivedCache({
      store,
      readRevision: () => ({ persistent: null, session: 0 }),
      listStoredSongIds: async () => [],
      loadRecords: async () => new Map(),
    }),
  });

  const poolA = [REAL[0].id, REAL[1].id, REAL[2].id];
  const poolB = [REAL[3].id, REAL[0].id];
  const { store, cache } = makeCache();
  const firstA = await annotatePoolWithDeviceWideExclusions(poolA, all, cache);
  assertEqual(sortedLines(firstA), sortedLines(annotateLyricsUniqueness(all.slice(0, 3), all)), "⑮保存を使っても、その場で全曲と比べた結果と同じ（範囲外の曲と同じ行も除外）");
  assertEqual(firstA[0].uniqueExcludedLineNumbers.includes(3), true, "⑮範囲外の曲（端末にある）と同じ行は除外される");
  const secondB = await annotatePoolWithDeviceWideExclusions(poolB, all, cache);
  assertEqual(sortedLines(secondB), sortedLines(annotateLyricsUniqueness([all[3], all[0]], all)), "⑮出題範囲を変えても同じ保存を使え、結果も同じ（並びは出題範囲の順）");
  assertEqual(cache.getStats().exclusions, { memory: 1, persistent: 0, computed: 1 }, "⑮全曲の計算は1回だけ（2回目は使い回し）");
  const reopened = makeCache(store).cache; // アプリを開き直した（ページのメモリは空、保存は残る）
  await annotatePoolWithDeviceWideExclusions(poolA, all, reopened);
  assertEqual(reopened.getStats().exclusions, { memory: 0, persistent: 1, computed: 0 }, "⑮開き直しても、端末に保存した結果を使う");
  const savedText = JSON.stringify(store.dump());
  assertEqual(all.some((e) => e.lines.some((l) => savedText.includes(l.text))), false, "⑮保存した値に歌詞本文は入らない（曲ID・ハッシュ・行番号だけ）");

  // 歌詞が1文字でも変われば、別の計算として扱う（古い結果を使わない）
  const edited = all.map((e, i) => (i === 4 ? { ...e, lines: e.lines.map((l) => (l.text === shared ? { ...l, text: "なおしたあとのべつのぎょう" } : l)) } : e));
  const afterEdit = await annotatePoolWithDeviceWideExclusions(poolA, edited, cache);
  assertEqual(afterEdit[0].uniqueExcludedLineNumbers.includes(3), false, "⑮相手の曲の歌詞が直ったら、計算し直して除外しなくなる");

  // 保存場所が壊れていても（読み書きが失敗）、その場で計算して同じ結果
  const broken = { async get() { throw new Error("x"); }, async put() { throw new Error("x"); }, async delete() {} };
  const fromBroken = await annotatePoolWithDeviceWideExclusions(poolA, all, makeCache(broken).cache);
  assertEqual(sortedLines(fromBroken), sortedLines(firstA), "⑮保存場所が使えなくても、結果は同じ");
  const noCache = await annotatePoolWithDeviceWideExclusions(poolA, all, null);
  assertEqual(sortedLines(noCache), sortedLines(firstA), "⑮保存を使わない呼び方でも同じ");
  // 【v451 レビュー】保存場所を開く処理が返ってこない端末：待ち切りのあと、その場で計算して始められる
  {
    const hanging = { get: () => new Promise(() => {}), put: () => new Promise(() => {}), delete: () => new Promise(() => {}) };
    const hangingCache = createLyricsBattleDerivedCache({
      store: hanging,
      readRevision: () => ({ persistent: null, session: 0 }),
      listStoredSongIds: async () => [],
      loadRecords: async () => new Map(),
      storeTimeoutMs: 30,
    });
    const startedAt = Date.now();
    const fromHanging = await annotatePoolWithDeviceWideExclusions(poolA, all, hangingCache);
    assertEqual(sortedLines(fromHanging), sortedLines(firstA), "⑮保存場所が返ってこなくても、待ち切りのあとその場で計算して同じ結果");
    const firstMs = Date.now() - startedAt;
    const secondStartedAt = Date.now();
    await annotatePoolWithDeviceWideExclusions(poolB, all, hangingCache);
    const secondMs = Date.now() - secondStartedAt;
    assertEqual(firstMs < 2000, true, `⑮待ち切りは1回分だけ（1回目 ${firstMs}ms）`);
    assertEqual(secondMs < firstMs + 50 && secondMs < 1000, true, `⑮一度時間切れになったら、そのページでは保存場所を待たない（2回目 ${secondMs}ms）`);
  }
  assertEqual(LYRICS_DERIVED_STORE_TIMEOUT_MS, 1500, "⑮アプリ本体の待ち切りは1.5秒");

  // 端末の歌詞の並び順が違っても、同じ結果（決定的）
  const reversed = await annotatePoolWithDeviceWideExclusions(poolA, [...all].reverse(), makeCache().cache);
  assertEqual(sortedLines(reversed), sortedLines(firstA), "⑮読み込みの順が違っても、同じ歌詞なら同じ結果");
}

// ===== ⑰【2026-12-15 v451】1人用：歌詞が端末に無い曲を選択肢に入れない（足りないときだけ補う） =====
export function runLyricsQuizDeviceLyricsChoicesTests() {
  const source = SONGS.slice(0, 20);
  const ids = (pool) => pool.map((song) => song.id);
  const correct = source[0].id;
  const same = (a, b) => JSON.stringify(ids(a)) === JSON.stringify(ids(b));
  const valid = (pool) => pool.filter((song) => song.id === correct).length === 1 && new Set(ids(pool)).size === pool.length;
  // 今までと同じになる場合
  for (const size of ["4", "10", "all"]) {
    assertEqual(
      same(generateAnswerPoolPreferringDeviceLyrics(source, correct, size, createSeededRandom(5), null), generateAnswerPool(source, correct, size, createSeededRandom(5))),
      true,
      `⑰オンライン対戦（一覧を渡さない）は今までと全く同じ選択肢（${size}）`
    );
    assertEqual(
      same(generateAnswerPoolPreferringDeviceLyrics(source, correct, size, createSeededRandom(5), new Set(ids(source))), generateAnswerPool(source, correct, size, createSeededRandom(5))),
      true,
      `⑰端末に全曲の歌詞があれば、今までと全く同じ選択肢（${size}）`
    );
  }
  const half = new Set(ids(source.slice(0, 10)));
  let allLyrics = true;
  let allValid = true;
  for (let seed = 1; seed <= 50; seed += 1) {
    for (const size of ["4", "10", "all"]) {
      const pool = generateAnswerPoolPreferringDeviceLyrics(source, correct, size, createSeededRandom(seed), half);
      allLyrics = allLyrics && pool.every((song) => half.has(song.id));
      allValid = allValid && valid(pool);
    }
  }
  assertEqual(allLyrics, true, "⑰歌詞のある曲が足りていれば、選択肢は歌詞のある曲だけ（4・10・全曲検索、50 seed）");
  assertEqual(allValid, true, "⑰正解はちょうど1つ・重複なし");
  assertEqual(generateAnswerPoolPreferringDeviceLyrics(source, correct, "all", createSeededRandom(1), half).length, 10, "⑰全曲検索は、歌詞のある曲（10曲）の中から探す");
  // 足りないとき：始められなくしない
  const few = new Set(ids(source.slice(0, 6)));
  const ten = generateAnswerPoolPreferringDeviceLyrics(source, correct, "10", createSeededRandom(3), few);
  assertEqual([ten.length, [...few].every((id) => ids(ten).includes(id)), valid(ten)], [10, true, true], "⑰10択に歌詞のある曲が6曲しか無い → 6曲を全部入れ、歌詞の無い曲で10択に補う");
  const two = new Set(ids(source.slice(0, 2)));
  const allSearch = generateAnswerPoolPreferringDeviceLyrics(source, correct, "all", createSeededRandom(3), two);
  assertEqual([allSearch.length, valid(allSearch)], [MIN_DEVICE_LYRICS_CHOICES, true], "⑰全曲検索で歌詞のある曲が2曲だけ → 4択まで補う");
  const onlyCorrect = generateAnswerPoolPreferringDeviceLyrics(source.slice(0, 3), correct, "4", createSeededRandom(3), new Set([correct]));
  assertEqual([onlyCorrect.length, valid(onlyCorrect)], [3, true], "⑰母集団が3曲しか無ければ3つ（今までと同じ上限）");

  // 問題全体：歌詞が端末に無い曲（同じ文を持つ可能性がある曲）は選択肢に出ない
  const onDevice = REAL.slice(0, 4).map((song, i) => ({ song, lines: uniqueLinesFor(i + 40) }));
  const notOnDevice = REAL[5];
  const pool = ids(onDevice.map((e) => e.song));
  const distractors = [...pool, notOnDevice.id];
  let shownWith = 0;
  let shownWithout = 0;
  for (let seed = 1; seed <= 60; seed += 1) {
    const build = (deviceLyricsSongIds) =>
      buildLyricsQuizQuestions({ songsWithLyrics: onDevice, songPool: pool, distractorSongPool: distractors, questionCountValue: "all", answerPoolSizeValue: "4", seed, deviceLyricsSongIds });
    shownWith += build(pool).filter((q) => q.answerPool.some((song) => song.id === notOnDevice.id)).length;
    shownWithout += build(null).filter((q) => q.answerPool.some((song) => song.id === notOnDevice.id)).length;
  }
  assertEqual(shownWith, 0, "⑰1人用：歌詞が端末に無い曲は、60 seed で一度も選択肢に出ない");
  assertEqual(shownWithout > 0, true, "⑰比較：一覧を渡さない（オンライン対戦の形）と出ることがある＝テストが意味を持つ");
}
