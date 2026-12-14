// オンライン対戦（音源を使うモード：イントロ・ランダム再生・アウトロ・一瞬バトル・一瞬協力）で、
// 参加者全員の端末が「同じ問題・同じ選択肢・同じ再生位置」を作れるかを、対戦の開始前に確かめるための
// 純粋関数のファイル（2026-12-15 v450 games係 新設）。
//
// 【何を防ぐか】これらのモードは、Firebase へ seed と設定だけを送り、各端末が自分のアプリの
// 曲の一覧（js/data/songs.js）と音源の長さの表（js/data/audioMetadata.js）から問題を組み立てる。
// アプリの版が違って、次のどれかが違うと、同じ seed でも端末ごとに問題がずれる：
//   ・クイズに出せる曲の一覧・並び順・カテゴリ（新曲の音源が届いた版とまだの版など）
//     → 共通の曲だけに絞ったあとでも、不正解の選択肢（ダミー）の母集団が変わり、選択肢がずれる。
//       ホストの方が古い版だと、出題される曲そのものがずれる（node で 2,000 seed 中 2,000 件ずれた。NOTES 参照）。
//   ・ランダム再生・アウトロの再生位置の元になる長さ（durationSec・outroStartSec）
//   ・乱数の作り方（js/seededRandom.js の RNG_VERSION）・問題の組み立て方
// 歌詞クイズ対戦は、歌詞データまで含めた別の仕組み（js/lyricsQuizBattleCompatibility.js）で確かめている。
//
// 【仕組み（今の本番データベースルールのままで動く）】
//   ・各端末が、曲の一覧の「署名」（短いハッシュ）を players/{uid}/quizCatalog に書く
//     （ロビーに入ったとき。所持曲の報告 availableAudioSongIds と同じ場所・同じルール。players/{uid} 配下の
//     未知の子要素はルールで拒否されない＝歌詞クイズ対戦の lyricsCoverage と同じ）。
//   ・ホストは対戦を始める直前に、全員の署名を自分のものと比べ、違う人がいれば開始しない（理由を画面に出す）。
//   ・署名を書かない古いアプリ（v448 以前）は、曲の一覧が 2026-09-01 から変わっていない
//     （84曲・並び順・カテゴリ・音源の長さとも同じ。git の履歴で確認）ので、その署名
//     LEGACY_QUIZ_CATALOG_SIGNATURE を持っているものとして扱う。今のアプリと同じなら止めない
//     （更新前の友達とも今までどおり遊べる）。将来、曲の一覧が変わったら、古いアプリとは開始しない。
//
// 【送る情報】署名（8桁の16進数）と形式の版だけ。音源・歌詞・個人の情報は含まない。

import { SONGS } from "./data/songs.js";
import { AUDIO_METADATA } from "./data/audioMetadata.js";
import { RNG_VERSION } from "./seededRandom.js";
import { isQuizReadySong } from "./songReadiness.js";

// 32ビットの FNV-1a ハッシュを8桁の16進数にする（js/lyricsQuizBattleCompatibility.js の hashStringToHex と同じ式。
// 歌詞まわりの重いファイルを読み込まないよう、ここに小さく持つ）。
function hashStringToHex(source) {
  const text = String(source ?? "");
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

// players/{uid}/quizCatalog の形の版。形を変えたら上げる。
export const QUIZ_CATALOG_FORMAT_VERSION = 1;

// 音源を使う対戦モードの「問題の組み立て方」の版。
// 【番号を上げるとき】同じ seed・同じ曲の一覧から作られる問題（出題曲・選択肢・並び・再生位置）が
// 1問でも変わる修正をしたとき（js/quiz.js の generateChoices、js/localBattle.js の buildBattleQuestions、
// js/questionSource.js の buildQuestionsFromPool、js/battleModes/instantBattleMode.js の buildQuestions、
// js/randomPlaybackEngine.js の再生位置の計算など）。上げると古いアプリとは対戦を始められなくなる。
export const AUDIO_BATTLE_QUESTION_ENGINE_VERSION = 1;

// 署名を書かない古いアプリ（v448 以前）の曲の一覧の署名。
// 【この値は変えない】2026-09-01〜v448 のアプリの曲の一覧から計算した値（tests/onlineBattleQuizCatalog.test.js で、
// その時点の一覧＝今の一覧から計算した値と一致することを確かめている）。曲の一覧を変えたときは、
// テストの「今の一覧の署名」の方だけが変わり、この値は古いアプリを表す値として残す。
export const LEGACY_QUIZ_CATALOG_SIGNATURE = "71b4e04d";

// 曲の一覧の署名。クイズに出せる曲を songs.js の並び順に、ID・カテゴリ・音源の長さの表の値を並べてハッシュにする。
// 曲名は入れない（曲名の表記だけ直した版どうしは、同じ問題を作れるので止めない）。
let defaultSignatureMemo = null;
export function computeQuizCatalogSignature(options) {
  if (options === undefined) {
    defaultSignatureMemo ??= computeQuizCatalogSignatureUncached({});
    return defaultSignatureMemo;
  }
  return computeQuizCatalogSignatureUncached(options);
}

function computeQuizCatalogSignatureUncached({
  songs = SONGS,
  audioMetadata = AUDIO_METADATA,
  rngVersion = RNG_VERSION,
  engineVersion = AUDIO_BATTLE_QUESTION_ENGINE_VERSION,
  isReady = isQuizReadySong,
} = {}) {
  const songParts = songs
    .filter(isReady)
    .map((song) => `${song.id}\u0001${song.category}\u0001${JSON.stringify(audioMetadata[song.id] ?? null)}`);
  return hashStringToHex(`${rngVersion}|${engineVersion}|${songParts.join("\u0003")}`);
}

// players/{uid}/quizCatalog へ書く内容。
export function buildQuizCatalogPayload() {
  return { v: QUIZ_CATALOG_FORMAT_VERSION, signature: computeQuizCatalogSignature() };
}

export const QUIZ_CATALOG_PROBLEM = {
  CHECKING: "checking", // まだ報告が届いていない（入室した直後）
  OUTDATED_APP: "outdated-app", // 署名を書かない古いアプリで、ホストと曲の一覧が違う
  VERSION_MISMATCH: "version-mismatch", // 両方とも署名を書いたが、ホストと違う
};

// 1人分の署名を読む。書いていない人は null（古いアプリか、まだ確認中）。
function readSignature(player) {
  const catalog = player?.quizCatalog;
  if (!catalog || typeof catalog !== "object" || typeof catalog.signature !== "string") return null;
  return catalog.signature;
}

// 参加者全員がホストと同じ曲の一覧で問題を作れるかを判定する。
// hostUid   : ホストの uid（ホスト自身の比較は hostSignature を使う）
// players   : room.players
// hostSignature : ホストの端末で computeQuizCatalogSignature() した値（省略時はこの端末の値）
// 戻り値: { ok, problems: [{ uid, kind }] }
export function evaluateQuizCatalogCompatibility({ hostUid, players, hostSignature = computeQuizCatalogSignature() }) {
  const problems = [];
  for (const [uid, player] of Object.entries(players ?? {})) {
    if (uid === hostUid) continue;
    const signature = readSignature(player);
    if (signature !== null) {
      if (signature !== hostSignature) problems.push({ uid, kind: QUIZ_CATALOG_PROBLEM.VERSION_MISMATCH });
      continue;
    }
    // 署名が無い：古いアプリなら LEGACY の一覧を持っている。ホストと同じなら止めない（今までどおり遊べる）。
    if (hostSignature === LEGACY_QUIZ_CATALOG_SIGNATURE) continue;
    // 所持曲の報告（同じ時に書く）は届いているのに署名が無い＝署名を知らない古いアプリ。どちらも無い＝確認中。
    const hasReportedAvailability = Array.isArray(player?.availableAudioSongIds);
    problems.push({ uid, kind: hasReportedAvailability ? QUIZ_CATALOG_PROBLEM.OUTDATED_APP : QUIZ_CATALOG_PROBLEM.CHECKING });
  }
  return { ok: problems.length === 0, problems };
}

// ホストの画面に出す、開始を止める理由の文（止めない場合は null）。
export function describeQuizCatalogStartBlockMessage(evaluation, { displayNameByUid = {} } = {}) {
  if (!evaluation || evaluation.ok) return null;
  return evaluation.problems
    .map((problem) => {
      const who = `${displayNameByUid[problem.uid] ?? "参加者"}さん`;
      switch (problem.kind) {
        case QUIZ_CATALOG_PROBLEM.CHECKING:
          return `${who}の曲の一覧を確認中です。数秒待ってから、もう一度お試しください（変わらないときは、${who}にルームへ入り直してもらってください）。`;
        case QUIZ_CATALOG_PROBLEM.OUTDATED_APP:
          return `${who}のアプリが古いため、全員に同じ問題を出せません。${who}にアプリを更新してもらってください。`;
        default:
          return `${who}とホストで、アプリの版が違います（全員に同じ問題を出せないため開始できません）。全員アプリを最新に更新してください。`;
      }
    })
    .join(" ");
}

// 音源を使う対戦モードの validateParticipantCompatibility（js/battleModes/index.js の窓口から呼ばれる）。
// 開始してよければ null、止めるならホストの画面に出す文言。
export function validateAudioBattleParticipantCompatibility({ players, hostUid }) {
  const evaluation = evaluateQuizCatalogCompatibility({ hostUid, players });
  const displayNameByUid = Object.fromEntries(Object.entries(players ?? {}).map(([uid, player]) => [uid, player?.name]));
  return describeQuizCatalogStartBlockMessage(evaluation, { displayNameByUid });
}

// 【2026-12-15 v451 battle §4 互換】参加者（ホストでない人）の側の確認。
// 上の evaluateQuizCatalogCompatibility はホストの端末だけが開始の直前に行う。ホストが署名を知らない古いアプリ
// （v448 以前）だと、その確認自体が行われず、曲の一覧が違っても無言で始まってしまう（v450 の記録 L2）。
// そこで参加者の端末でも、ホストの署名（書いていなければ古いアプリの一覧 LEGACY）と自分の署名を比べ、
// 違えば準備完了にできなくして、理由と更新の仕方をロビーに出す。
// ホストの報告がまだ届いていない（入った直後）は止めない（確認中。ホストの開始前の確認がいつもどおり働く）。
// 戻り値：{ canReady, message }（canReady が true なら message は null）
export function resolveQuizCatalogGuestGate({ hostUid, players, mySignature = computeQuizCatalogSignature(), hostDisplayName = null }) {
  const host = players?.[hostUid];
  const reportedSignature = readSignature(host);
  const hostIsLegacyApp = reportedSignature === null && Array.isArray(host?.availableAudioSongIds);
  const hostSignature = reportedSignature ?? (hostIsLegacyApp ? LEGACY_QUIZ_CATALOG_SIGNATURE : null);
  if (hostSignature === null || hostSignature === mySignature) return { canReady: true, message: null };
  const hostName = `${hostDisplayName ?? host?.name ?? "ホスト"}さん`;
  const message = hostIsLegacyApp
    ? `ホスト（${hostName}）のアプリが古い版のため、あなたと同じ問題を作れません。${hostName}にアプリを更新してもらってから、もう一度ルームに入ってください（それまで準備完了にできません）。`
    : `ホスト（${hostName}）とあなたで、アプリの版（出題する曲の一覧）が違うため、全員に同じ問題を出せません。古い方のアプリを最新に更新してから、もう一度ルームに入ってください（それまで準備完了にできません）。`;
  return { canReady: false, message };
}

// 【2026-12-15 v451 battle レビュー中-2】準備完了ボタンに付けた「止めている印」を外して、押せる状態へ戻す。
// 印は2種類：曲の一覧の確認（quizCatalogGate、音源を使う対戦）と、歌詞の確かめ方の確認（lyricsCompatGate、歌詞クイズ対戦）。
// 対戦の種類を切り替えると、前の種類の確認はもう呼ばれないため、印が残ったままボタンが押せなくなる。
// そこで参加者側の描画のたびに最初にこれを呼んで両方の印を外し、そのあと今の種類の確認だけがもう一度止める
// （同じ描画の中なので、画面がちらつくことはない）。ルームに入るとき・出るときも呼ぶ。
// 自分（どちらかの確認）が止めたボタンだけを戻す（ほかの理由で押せないボタンは触らない）。
// 戻り値：印を1つでも外したら true
export const LOBBY_READY_GATE_FLAGS = Object.freeze(["quizCatalogGate", "lyricsCompatGate"]);
export function releaseLobbyReadyGateFlags(readyButton) {
  if (!readyButton?.dataset) return false;
  let released = false;
  for (const flag of LOBBY_READY_GATE_FLAGS) {
    if (readyButton.dataset[flag] === "1") {
      delete readyButton.dataset[flag];
      released = true;
    }
  }
  if (released) readyButton.disabled = false;
  return released;
}
