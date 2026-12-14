// js/onlineBattleQuizCatalog.js（音源を使うオンライン対戦で、全員が同じ曲の一覧＝アプリの版で問題を作れるかの確認）のテスト。
// 2026-12-15 v450 games係 新設。

import {
  computeQuizCatalogSignature,
  buildQuizCatalogPayload,
  evaluateQuizCatalogCompatibility,
  describeQuizCatalogStartBlockMessage,
  validateAudioBattleParticipantCompatibility,
  LEGACY_QUIZ_CATALOG_SIGNATURE,
  QUIZ_CATALOG_FORMAT_VERSION,
  QUIZ_CATALOG_PROBLEM,
} from "../js/onlineBattleQuizCatalog.js";
import { validateParticipantCompatibilityForMode } from "../js/battleModes/index.js";
import { buildQuizQuestions, filterSongsByCategory, resolveQuestionCount } from "../js/quiz.js";
import { createSeededRandom } from "../js/seededRandom.js";
import { inspectPlayerSubfieldRule } from "../js/lyricsQuizBattleSecurityRules.js";
import { SONGS, CATEGORY, SONGS_DATA_VERSION } from "../js/data/songs.js";
import { AUDIO_METADATA } from "../js/data/audioMetadata.js";
import { assertEqual } from "./test-utils.js";

const HOST = "host-uid";
const AUDIO_MODES = ["timeAttack", "randomPlayback", "outroQuiz", "instantBattle", "instantCoop"];

// 新しい表題曲の音源が届いた版と、まだの版（その曲がクイズに出ない版）を作る
function newestTitleTrack() {
  return [...SONGS].filter((song) => song.category === CATEGORY.TITLE_TRACK).sort((a, b) => String(b.releaseDate).localeCompare(String(a.releaseDate)))[0];
}

export function runOnlineBattleQuizCatalogTests() {
  const current = computeQuizCatalogSignature();

  // ===== 署名 =====
  assertEqual(/^[0-9a-f]{8}$/.test(current), true, "署名は8桁の16進数");
  assertEqual(computeQuizCatalogSignature(), current, "同じアプリなら何度計算しても同じ署名");
  assertEqual(
    current,
    LEGACY_QUIZ_CATALOG_SIGNATURE,
    "今の曲の一覧は、署名を書かない古いアプリ（2026-09-01〜v448）と同じ（曲の一覧を変えたら、この期待値だけ「違う」に変える。LEGACY の値は変えない）"
  );
  // ローカル対戦（対戦コード）は Firebase を通さないので、署名を比べる場所が無い。代わりに対戦コードに入っている
  // SONGS_DATA_VERSION で版違いを見分ける（js/localBattle.js）。曲の一覧を変えたのに SONGS_DATA_VERSION を上げ忘れると、
  // 同じコードでも端末ごとに出題曲がずれる（node で 2,000 seed 中 2,000 件）。下の対応表で上げ忘れを見つける。
  // 【曲の一覧を変えたとき】SONGS_DATA_VERSION を上げ、この表に「新しい番号: 新しい署名」を足す。
  const SIGNATURE_BY_SONGS_DATA_VERSION = { 2: "71b4e04d" };
  assertEqual(
    SIGNATURE_BY_SONGS_DATA_VERSION[SONGS_DATA_VERSION],
    current,
    "ローカル対戦：曲の一覧（署名）が変わったら SONGS_DATA_VERSION も上げてある（対戦コードで版違いを見分けるため）"
  );
  assertEqual(buildQuizCatalogPayload(), { v: QUIZ_CATALOG_FORMAT_VERSION, signature: current }, "Firebase へ書くのは形の版と署名だけ");
  const newest = newestTitleTrack();
  const withoutNewest = SONGS.filter((song) => song.id !== newest.id);
  assertEqual(computeQuizCatalogSignature({ songs: withoutNewest }) !== current, true, "クイズに出せる曲が1曲違えば署名が変わる");
  const renamed = SONGS.map((song) => (song.id === newest.id ? { ...song, title: `${song.title}（表記ちがい）` } : song));
  assertEqual(computeQuizCatalogSignature({ songs: renamed }), current, "曲名の表記だけの違いでは署名は変わらない（同じ問題を作れるので止めない）");
  const reordered = [SONGS[1], SONGS[0], ...SONGS.slice(2)];
  assertEqual(computeQuizCatalogSignature({ songs: reordered }) !== current, true, "曲の並び順が違えば署名が変わる（seed から作る並びが変わるため）");
  const shiftedMetadata = { ...AUDIO_METADATA, [newest.id]: { ...AUDIO_METADATA[newest.id], durationSec: AUDIO_METADATA[newest.id].durationSec + 1 } };
  assertEqual(computeQuizCatalogSignature({ audioMetadata: shiftedMetadata }) !== current, true, "ランダム再生の位置の元になる曲の長さが違えば署名が変わる");
  assertEqual(computeQuizCatalogSignature({ rngVersion: 999 }) !== current, true, "乱数の作り方の版が違えば署名が変わる");

  // ===== 版が違うと、実際に問題がずれる（このチェックが要る理由。node で 2,000 seed 数えた結果の縮小版） =====
  {
    const sig = (questions) => questions.map((q) => `${q.song.id}:${q.choices.map((c) => c.id).join("|")}`).join(",");
    let choiceMismatch = 0;
    let songMismatch = 0;
    for (let seed = 1; seed <= 50; seed++) {
      // 新しい版のホスト・古い版の参加者：共通の曲だけを出題（ダミーは各端末のカテゴリ全体）
      const poolNew = filterSongsByCategory(SONGS, "title-track");
      const poolOld = filterSongsByCategory(withoutNewest, "title-track");
      const common = poolNew.filter((song) => poolOld.some((other) => other.id === song.id));
      const count = resolveQuestionCount("5", common.length);
      const a = buildQuizQuestions(common, count, createSeededRandom(seed), poolNew);
      const b = buildQuizQuestions(common, count, createSeededRandom(seed), poolOld);
      if (sig(a) !== sig(b)) choiceMismatch++;
      // 古い版のホスト（絞り込みが起きない）：各端末が自分の一覧から出題
      const c = buildQuizQuestions(poolNew, resolveQuestionCount("5", poolNew.length), createSeededRandom(seed));
      const d = buildQuizQuestions(poolOld, resolveQuestionCount("5", poolOld.length), createSeededRandom(seed));
      if (c.map((q) => q.song.id).join() !== d.map((q) => q.song.id).join()) songMismatch++;
    }
    assertEqual(choiceMismatch, 50, "版違い（共通の曲に絞った後）：50 seed すべてで選択肢がずれる");
    assertEqual(songMismatch, 50, "版違い（古いホスト）：50 seed すべてで出題曲がずれる");
  }

  // ===== 照合 =====
  const fresh = (name, signature = current) => ({ name, quizCatalog: { v: 1, signature }, availableAudioSongIds: ["love"] });
  const legacy = (name) => ({ name, availableAudioSongIds: ["love"] });
  const joining = (name) => ({ name });
  {
    const players = { [HOST]: fresh("ホスト"), a: fresh("Aさん"), b: legacy("古いBさん"), c: joining("入ったばかりのCさん") };
    const evaluation = evaluateQuizCatalogCompatibility({ hostUid: HOST, players });
    assertEqual(evaluation, { ok: true, problems: [] }, "今の一覧＝古いアプリの一覧：新しい人・古い人・確認中の人がいても止めない（今までどおり遊べる）");
    for (const mode of AUDIO_MODES) {
      assertEqual(validateParticipantCompatibilityForMode(mode, { settings: {}, players, hostUid: HOST }), null, `${mode}：今の一覧なら開始を止めない`);
    }
  }
  {
    const players = { [HOST]: fresh("ホスト"), a: fresh("Aさん", "deadbeef") };
    const evaluation = evaluateQuizCatalogCompatibility({ hostUid: HOST, players });
    assertEqual(evaluation.problems, [{ uid: "a", kind: QUIZ_CATALOG_PROBLEM.VERSION_MISMATCH }], "署名がホストと違う参加者は止める");
    const message = validateAudioBattleParticipantCompatibility({ players, hostUid: HOST });
    assertEqual(typeof message === "string" && message.includes("Aさん") && message.includes("更新"), true, "ホストの画面に名前と「更新」の案内");
    for (const mode of AUDIO_MODES) {
      assertEqual(validateParticipantCompatibilityForMode(mode, { settings: {}, players, hostUid: HOST }), message, `${mode}：版の違う参加者がいれば開始しない`);
    }
    assertEqual(validateParticipantCompatibilityForMode("lyricsQuiz", { settings: {}, players: { [HOST]: { name: "ホスト" } }, hostUid: HOST }) === message, false, "歌詞クイズ対戦はこの確認ではなく、歌詞の確認を使う");
  }
  {
    // 将来、曲の一覧が変わった新しいホスト（＝LEGACY と違う）
    const hostSignature = "0badc0de";
    const players = { [HOST]: fresh("ホスト", hostSignature), a: fresh("Aさん", hostSignature), b: legacy("古いBさん"), c: joining("Cさん") };
    const evaluation = evaluateQuizCatalogCompatibility({ hostUid: HOST, players, hostSignature });
    assertEqual(
      evaluation.problems,
      [
        { uid: "b", kind: QUIZ_CATALOG_PROBLEM.OUTDATED_APP },
        { uid: "c", kind: QUIZ_CATALOG_PROBLEM.CHECKING },
      ],
      "一覧が変わった後：署名の無い古いアプリは止め、まだ報告の届かない人は確認中"
    );
    const text = describeQuizCatalogStartBlockMessage(evaluation, { displayNameByUid: { b: "古いBさん", c: "Cさん" } });
    assertEqual(text.includes("古いBさん") && text.includes("アプリが古い"), true, "古いアプリの人の名前と「アプリが古い」を出す");
    assertEqual(text.includes("確認中"), true, "確認中の人には待つ案内");
  }
  assertEqual(describeQuizCatalogStartBlockMessage({ ok: true, problems: [] }), null, "問題が無ければ文言なし");
  assertEqual(evaluateQuizCatalogCompatibility({ hostUid: HOST, players: null }).ok, true, "参加者の一覧が無くても落ちない");
  assertEqual(
    evaluateQuizCatalogCompatibility({ hostUid: HOST, players: { a: { quizCatalog: "壊れた値", availableAudioSongIds: [] } } }).ok,
    true,
    "壊れた値は署名なし（古いアプリ）と同じ扱い。今の一覧なら止めない"
  );
}

// 今の本番ルール（firebase/database.rules.json）のまま players/$uid/quizCatalog を書けることを、ルールファイルを読んで確かめる（変更はしない）。
export async function runOnlineBattleQuizCatalogRulesTests(rulesOverride = null) {
  const rules =
    rulesOverride ?? JSON.parse(await (await fetch("firebase/database.rules.json", { cache: "no-store" })).text()).rules;
  assertEqual(
    inspectPlayerSubfieldRule(rules, "quizCatalog"),
    { selfWritable: true, hasValidate: false, blockedByOther: false },
    "今のルール：players/$uid/quizCatalog は本人が書け、値の検証・$other拒否が無い（ルール変更なしで動く）"
  );
}
