// 【2026-12-16 v453 lyrics4】手作業の一覧の照合値（12bit）の弱点への手当てのテスト（㉑）。
//   ・行がずれた先に「偶然同じ照合値」の別の行が来ても、本当にずれた行を見逃さない
//   ・繰り返しの行の片方だけ文が直されたとき、直された行も外す
//   ・ずれも直しも無い歌詞では、今まで（版4）と同じ行だけを外す
//   ・入力の順番・歌詞が一部しかない端末・古い保存（版4）の扱い
//
// 【重要・著作権】このテストの歌詞はすべてテストのために作ったダミーの文（実在の楽曲の歌詞ではない）。
// 照合値が一致するダミー文は、意味の無い文に番号を付けて総当たりで作る（12bit なので数千回で見つかる）。

import {
  buildUniquenessCorpus,
  computeAmbiguousLinesForSong,
  computeManualLineFingerprint,
  resolveManualExclusionLines,
  AMBIGUITY_REASON,
} from "../js/lyricsQuestionUniqueness.js";
import { LYRICS_QUESTION_ENGINE_VERSION } from "../js/lyricsQuizBattleCompatibility.js";
import { computePoolExclusionsCacheKey } from "../js/lyricsBattleDerivedCache.js";
import { assertEqual } from "./test-utils.js";

function makeLines(texts) {
  return texts.map((text, i) => ({ line: i + 1, text, start: i * 3, end: i * 3 + 2.5 }));
}
const KANA = "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん";
function ownLine(songIndex, n) {
  return `ためしの${KANA[songIndex % KANA.length]}${KANA[(songIndex * 7 + 3) % KANA.length]}きょくの${KANA[n % KANA.length]}${KANA[(n * 5 + 1) % KANA.length]}ばんめのぎょう`;
}
function findDummyTextWithFingerprint(songId, expected, prefix = "ぐうぜんいっちするだみー") {
  for (let k = 0; k < 200000; k += 1) {
    const text = `${prefix}${k}`;
    if (computeManualLineFingerprint(songId, text) === expected) return text;
  }
  return null;
}
// 外す行番号の集合（重複を除いて小さい順）
function excluded(songId, lines, numbers, fingerprints) {
  return [...new Set(resolveManualExclusionLines(songId, lines, numbers, fingerprints).map((item) => item.lineNumber))].sort((a, b) => a - b).join(",");
}
// v452（版4）の決め方（比較用にテストの中に写したもの）：①で止める
function excludedV452(songId, lines, numbers, fingerprints) {
  const out = new Set();
  for (const n of numbers) {
    const expected = fingerprints?.[n];
    const current = lines.find((line) => line.line === n);
    if (!expected || (current && computeManualLineFingerprint(songId, current.text) === expected)) {
      out.add(n);
      continue;
    }
    const moved = lines.filter((line) => computeManualLineFingerprint(songId, line.text) === expected).map((line) => line.line);
    if (moved.length > 0) moved.forEach((m) => out.add(m));
    else out.add(n);
  }
  return [...out].sort((a, b) => a - b).join(",");
}

export async function runLyricsQuizV453FingerprintGuardTests() {
  const texts = Array.from({ length: 12 }, (_, i) => ownLine(9, i + 1));

  // ===== ㉑-1 ずれた先の番号に、偶然同じ照合値の別の行が来た =====
  {
    const fp5 = computeManualLineFingerprint("s", texts[4]);
    const collider = findDummyTextWithFingerprint("s", fp5);
    assertEqual(collider !== null && collider !== texts[4], true, "㉑同じ照合値の別のダミー文が作れる（12bit の偶然の一致の再現）");
    // 5行目の前に「偶然同じ照合値の行」が入り、本物の行は6行目へずれた
    const shifted = makeLines([...texts.slice(0, 4), collider, ...texts.slice(4)]);
    assertEqual(excludedV452("s", shifted, [5], { 5: fp5 }), "5", "㉑比較：v452 の決め方では、偶然の一致で止まり、ずれた本物の行（6行目）を見逃していた");
    assertEqual(excluded("s", shifted, [5], { 5: fp5 }), "5,6", "㉑偶然の一致があっても、ずれた本物の行（6行目）も外す（見逃さない）");
    const reasons = computeAmbiguousLinesForSong({ song: { id: "s", title: "ダミー", searchAliases: [] }, lines: shifted }, buildUniquenessCorpus([]), {
      manualExclusions: { s: [5] },
      manualFingerprints: { s: { 5: fp5 } },
    });
    assertEqual(reasons.get(6), AMBIGUITY_REASON.MANUAL_RELOCATED, "㉑ずれた本物の行は「manual-relocated」の理由で外す");
    assertEqual(reasons.get(5), AMBIGUITY_REASON.MANUAL, "㉑書いた番号の行（偶然の一致）も外す（出題できる行が1行減るだけの安全側）");
  }

  // ===== ㉑-2 繰り返しの行の、片方だけ文が直された =====
  {
    const repeated = [...texts];
    repeated[6] = texts[2]; // 3行目と7行目が同じ文
    const fpRep = computeManualLineFingerprint("s", texts[2]);
    const edited = makeLines(repeated.map((t, i) => (i === 2 ? `${t}なおした` : t)));
    assertEqual(excludedV452("s", edited, [3, 7], { 3: fpRep, 7: fpRep }), "7", "㉑比較：v452 では、直された3行目を「7行目へずれた」と読み違えて外さなかった");
    assertEqual(excluded("s", edited, [3, 7], { 3: fpRep, 7: fpRep }), "3,7", "㉑繰り返しの片方だけ直されたら、直された行（3行目）も外す");
    // 直していないときは今までどおり
    assertEqual(excluded("s", makeLines(repeated), [3, 7], { 3: fpRep, 7: fpRep }), "3,7", "㉑繰り返しの行がそのままなら、書いた2行だけを外す");
  }

  // ===== ㉑-3 繰り返しの行（となり合う）がずれた・片方が消えた =====
  {
    const adjacent = [...texts];
    adjacent[4] = texts[3]; // 4行目と5行目が同じ文
    const fpA = computeManualLineFingerprint("s", texts[3]);
    const fps = { 4: fpA, 5: fpA };
    assertEqual(excluded("s", makeLines(["ふえたぎょう", ...adjacent]), [4, 5], fps), "5,6", "㉑となり合う繰り返しの行が1行ずれても、ずれた2行を外し、4行目は外さない");
    assertEqual(excluded("s", makeLines(adjacent.filter((_, i) => i !== 1)), [4, 5], fps), "3,4", "㉑前の行が消えて1行前へずれても、2行とも見つける");
    // 片方が消えた：直されたのか消えたのかは区別できないので、書いた番号の行も外す（安全側。出題できる行が1行減るだけ）
    assertEqual(excluded("s", makeLines(adjacent.filter((_, i) => i !== 3)), [4, 5], fps), "4,5", "㉑繰り返しの片方が消えたときは、残った行と書いた番号の行を外す（安全側）");
  }

  // ===== ㉑-4 ずれも直しも無い歌詞では、版4と同じ =====
  {
    let same = 0;
    let checked = 0;
    for (let songIndex = 0; songIndex < 60; songIndex += 1) {
      const songId = `song-${songIndex}`;
      const lines = makeLines(Array.from({ length: 40 }, (_, i) => ownLine(songIndex, i + 1) + songIndex));
      const fingerprintsOf = (numbers) => Object.fromEntries(numbers.map((n) => [n, computeManualLineFingerprint(songId, lines[n - 1].text)]));
      const numbers = [3 + (songIndex % 7), 20 + (songIndex % 11)];
      const fps = fingerprintsOf(numbers);
      // 同じ曲の別の文と照合値が重なる曲は、版4と違う（余計に外す）のが正しいので比べない
      const collides = numbers.some((n) => lines.some((line) => line.line !== n && computeManualLineFingerprint(songId, line.text) === fps[n]));
      if (collides) continue;
      checked += 1;
      if (excluded(songId, lines, numbers, fps) === excludedV452(songId, lines, numbers, fps) && excluded(songId, lines, numbers, fps) === numbers.join(",")) same += 1;
    }
    assertEqual(checked > 40 && same === checked, true, `㉑ずれの無い歌詞では版4と同じ行だけを外す（${same}/${checked} 曲）`);
  }

  // ===== ㉑-5 入力の順番・歌詞が一部しかない端末 =====
  {
    const fps = { 2: computeManualLineFingerprint("s", texts[1]), 9: computeManualLineFingerprint("s", texts[8]) };
    const shifted = makeLines(["ふえたぎょう", ...texts]);
    assertEqual(excluded("s", shifted, [2, 9], fps), excluded("s", shifted, [9, 2], fps), "㉑一覧の書き順が違っても、外す行は同じ（オンライン対戦の決定性）");
    assertEqual(excluded("s", shifted, [2, 9], fps), "3,10", "㉑複数の行が同時にずれても、それぞれのずれた先を外す");
    // 後半が無い歌詞：9行目の文が無ければ、書いた番号（端末に無い行）を外すだけ。前半の行は見つける。
    const half = makeLines(texts.slice(0, 6));
    assertEqual(excluded("s", half, [2, 9], fps), "2,9", "㉑歌詞が一部しかなくても止まらず、ある行は見つける（無い行の番号は外しても影響なし）");
    assertEqual(excluded("s", [], [2, 9], fps), "2,9", "㉑歌詞が空でも止まらない");
    assertEqual(excluded("s", null, [2], fps), "2", "㉑歌詞が null でも止まらない");
  }

  // ===== ㉑-6 古い保存（版4で計算した除外の結果）は使わない =====
  {
    assertEqual(LYRICS_QUESTION_ENGINE_VERSION, 5, "㉑問題の作り方の版は5（照合値の決め方を変えたため）");
    const entries = [{ song: { id: "s" }, lines: makeLines(texts) }];
    const { source } = computePoolExclusionsCacheKey(entries);
    assertEqual(source.includes("|e5|") && !source.includes("|e4|"), true, "㉑保存のキーに版5が入るので、版4で計算した保存は使われず計算し直す");
  }
}
