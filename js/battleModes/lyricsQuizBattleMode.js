// オンライン対戦の「歌詞クイズ」モード用アダプター。
//
// 【設計方針】既存のtimeAttackBattleMode.js・randomPlaybackBattleMode.jsと同じ形の
// battleModes契約（gameMode・label・defaultSettings・validateSettings・buildQuestions・
// createResult・compareResults・getRuleDescription）を満たしつつ、実際の採点・終了条件・
// 結果生成はすべてjs/battleRules/（クラシック/奪い取り/コンボ）へ委譲する。
// このファイル自身は「どのルールが選ばれているか（settings.battleRuleId）」を見て
// battleRules側の関数を呼ぶだけの薄い窓口で、採点ロジックそのものは一切持たない。
//
// これにより、js/onlineBattle.js・js/onlineBattleScreen.jsは今までどおり
// js/battleModes/index.js経由でしかこのファイルを呼ばず、js/battleRules/の存在すら
// 意識しない設計になる（battleRules/index.jsを直接importするのはこのファイルだけ）。
//
// 【フェーズ2時点の注意（継続）】まだjs/battleModes/index.jsのREGISTRYには登録していない
// （本人の指示により、既存battleModeの変更＝レジストリへの登録もこのフェーズでは行わない）。
// このファイル単体で読み込み・テストできる状態まで。オンライン対戦画面との結線は次フェーズ以降。
//
// 【設計⑩①：settingsとruntimeContextの分離】settingsはFirebaseのroom.settingsへ
// そのまま保存・同期される想定のデータで、歌詞本文・歌詞行データを絶対に含めない。
// 歌詞データ（loadSongsWithLyrics()の戻り値）は各端末のIndexedDBから読み込む
// 「実行時にしか存在しない、この端末専用のデータ」として明確に区別し、runtimeContextという
// 別の引数に分離した（settings.songsWithLyricsのような紛らわしい持たせ方はしない）。
// runtimeContextはJSON化してFirebaseへ送ってはいけない値、という契約をここに明記する。
//
// 【設計⑩②：非同期の事前準備フック（案B採用）】歌詢クイズの実際の問題生成
// （buildLyricsQuizQuestions）はIndexedDBから歌詞データを読み込む非同期処理を必要とする。
// 既存のbuildQuestions({ seed, settings })は同期関数のままにしつつ、
// prepareRuntimeContext({ settings }) という「モードが任意で持てる非同期の事前準備フック」を
// 新設した。既存のtimeAttack/randomPlaybackにはこのフックが無く、呼び出し元（将来の
// オンライン対戦画面）は「そのモードにprepareRuntimeContextがあれば呼ぶ」という判定だけで
// 済む設計にしている（gameMode名で分岐しない、既存方針の踏襲）。
// 今回はjs/battleModes/index.jsの登録簿・ディスパッチ関数にはまだ手を入れず、
// このファイル単体にメソッドとして生やすところまでに留めた（既存ファイルは無改造のまま）。

import {
  buildLyricsQuizQuestions,
  loadSongsWithLyrics,
  validateLyricsQuizAvailability,
  resolveLyricsQuizSongPool,
} from "../lyricsQuizQuestionBuilder.js";
import { validateSongPoolForQuestionCount, QUESTION_SOURCE_TYPE } from "../questionSource.js";
import {
  createDefaultBattleRuleSettings,
  validateBattleRule,
  getBattleRuleVersion,
  isSupportedBattleRuleVersion,
  resolveQuestionAnswers as resolveBattleRuleQuestionAnswers,
  shouldEndQuestion as shouldEndBattleRuleQuestion,
  aggregateResult as aggregateBattleRuleResult,
  compareBattleRuleResults,
  getBattleRuleDescription,
  listAvailableBattleRules,
  getAnswerSubmissionPlan as getBattleRuleAnswerSubmissionPlan,
  getComboMultiplierForCount as getBattleRuleComboMultiplierForCount,
} from "../battleRules/index.js";
import { SKIP_SELECTION, MAX_HINT_LEVEL, IDLE_RESCUE_THRESHOLD_MS } from "../battleRules/sharedDefaults.js";
import { LYRICS_UNIQUENESS_RULES_VERSION } from "../lyricsQuestionUniqueness.js";
import {
  evaluateLyricsBattleCompatibility,
  describeCompatStartBlockMessage,
  waitForLyricsBattleCompatibility,
} from "../lyricsQuizBattleCompatibility.js";
import { defaultLyricsBattleDerivedCache, annotateEntriesWithPoolExclusions } from "../lyricsBattleDerivedCache.js";

// js/lyricsQuizMatchProgress.js（対戦進行エンジン）が、期限切れで未回答のまま終わった
// プレイヤーをスキップ扱いにするために使う定数。battleRules/を直接importするのは
// このファイルだけ、という設計方針を保つため、ここで再エクスポートする。
// 【2026-09-06追加】IDLE_RESCUE_THRESHOLD_MSも同じ理由で再エクスポートする
// （js/onlineLyricsQuizBattleScreen.jsの3分無操作通知が使う）。
export { SKIP_SELECTION, MAX_HINT_LEVEL, IDLE_RESCUE_THRESHOLD_MS };

export const gameMode = "lyricsQuiz";
// 【2026-11-XX修正・本人指示：二重確認レビューで発見】ロビーのモード選択（index.html）は
// 「歌詞クイズ対戦」と表示しているため、getModeLabel()経由の表示もそれに合わせる
// （timeAttackBattleMode.jsの同じ修正と同じ理由）。
export const label = "歌詞クイズ対戦";
export const description = "歌詞のヒントから曲を当てます";
// 音源再生を伴わないモードのため、既存の"intro"/"randomPosition"とは別の識別子にする。
// js/main.jsのrenderQuestion()が将来この値を見て、歌詞クイズ専用画面へ振り分ける想定
// （既存の"intro"/"randomPosition"の分岐には一切手を加えない）。
export const playbackType = "lyricsQuiz";
// 【2026-08-27新設】オンライン対戦の共通曲判定（js/onlineBattleSongAvailability.js）が、
// このモードを「歌詞データの所持状況」で絞り込むべきと判断するための識別子
// （音源が無くても歌詞さえ揃っていれば歌詞クイズは成立するため、音源基準では絞り込まない）。
export const availabilityKind = "lyrics";
// 【2026-09-05新設・本人指示：モード切替時の設定残留バグ対応】歌詞クイズも独自の4択
// 「曲を選んで出題」UI（js/onlineLyricsQuizBattleScreen.js）でquestionSourceを管理している。
// なお、この画面自身の共同選曲の同期はjs/onlineBattleScreen.jsのsyncCollaborativeSongPoolIfHost()
// とは別の専用処理（refreshAndSubmitLyricsCoverage()等）で行っており、この定数は主に
// js/onlineBattle.jsのupdateRoomGameMode()（モード変更時に「曲を選んで出題」の選択を
// 引き継いでよいかの判定）で使われる。
export const supportsManualSongSelection = true;

const DEFAULT_BATTLE_RULE_ID = "classic";

// ロビー画面のホスト用設定フォームが最初に表示する既定値。
//
// 【Firebaseへそのまま保存・同期される想定のフィールドのみ】battleRuleId・
// battleRuleVersion・ルール固有設定（hintIntervalSec等、本人が自由に選んでよい項目のみ）・
// questionCountValue・answerPoolSizeValueは、すべてJSON化できるプリミティブな値のみで、
// 歌詞本文・歌詞行データを一切含まない。
//
// 【Phase6.5・questionSourceへ統一】曲プールは、他の対戦モード（タイムアタック・
// ランダム再生対戦）と同じくjs/questionSource.jsのquestionSource記述子として持つ。
// Phase6では確定済みのsongPool配列を直接持たせていたが、既存基盤を無視した
// 別設計になっていた（本人指摘）。今回選べるUI自体は「全曲」のみのままだが、
// 内部的にはall/category/manualSelection/favoritesSnapshot/playlistSnapshot/
// collaborativeSelectionのいずれもそのまま受け取れる形にしてある。
//
// 【設計⑪②：配点テーブルはここに含めない】pointTable・comboMultiplierTableは、
// battleRuleId・battleRuleVersionさえ一致していれば全端末が同じ値をコード
// （js/battleRules/各ルールモジュール内の定数）から取得できるため、あえて
// settingsへ含めない。ホストが不正な配点を送る・端末ごとに配点が食い違う、
// といった事故を構造的に防ぐための設計判断。
//
// 【2026-09-16追加・本人指示：他モードとの機能差解消】categoryFilterValueは、
// js/battleModes/timeAttackBattleMode.js・instantBattleMode.js等の既存モードと全く同じ
// 既定値（"title-track"＝表題曲のみ）にしている。歌詞クイズだけこの設定が無く、
// 常に「全曲」から出題されてしまう（カテゴリを絞り込めない）ことがバグとして報告された。
export function defaultSettings() {
  return {
    battleRuleId: DEFAULT_BATTLE_RULE_ID,
    battleRuleVersion: getBattleRuleVersion(DEFAULT_BATTLE_RULE_ID),
    ...createDefaultBattleRuleSettings(DEFAULT_BATTLE_RULE_ID),
    questionSource: { type: QUESTION_SOURCE_TYPE.ALL_SONGS },
    categoryFilterValue: "title-track",
    questionCountValue: "10",
    answerPoolSizeValue: 4,
    // 【2026-10-28追加・本人指示：答えが1曲に決まらない問題の防止】このルームでは
    // 「別の曲にも出てくる歌詞の行を出題しない」ルール（js/lyricsQuestionUniqueness.js）の
    // この版を使う、という印。resolveLyricsUniquenessForSettings()参照。
    lyricsUniquenessRulesVersion: LYRICS_UNIQUENESS_RULES_VERSION,
  };
}

// 【2026-10-28新設】ルームの設定から、「答えが1曲に決まらない行の除外」をどう扱うかを決める。
// オンライン対戦は、各端末が同じseed・同じsettingsから自分の端末で問題を作るため、
// 全員が同じルールで除外しないと、ヒントの行（場合によっては出題される曲の順番）がずれる。
//   ・設定に版が無い（この機能より前のアプリで作られたルーム）
//       → 除外しない（作成したホストの古いアプリと同じ問題になるよう、旧来どおりに作る）
//   ・自分のアプリと同じ版 → 除外する
//   ・知らない版（自分より新しいアプリのホスト） → 開始しない（アプリの更新を案内する）
// 戻り値: { supported: boolean, lyricsUniqueness: { enabled } }
export function resolveLyricsUniquenessForSettings(settings) {
  const version = settings?.lyricsUniquenessRulesVersion;
  if (version === undefined || version === null) {
    return { supported: true, lyricsUniqueness: { enabled: false } };
  }
  if (version === LYRICS_UNIQUENESS_RULES_VERSION) {
    return { supported: true, lyricsUniqueness: { enabled: true } };
  }
  return { supported: false, lyricsUniqueness: { enabled: false } };
}

const UNSUPPORTED_UNIQUENESS_VERSION_MESSAGE =
  "歌詞クイズの出題ルールのバージョンが一致しません。アプリを更新してください。";

// 【2026-11-XX改訂・本人指示：「曲を選んで出題」にカテゴリー条件を絶対に追加適用しない】
// settings.questionSource・categoryFilterValueから、実際に出題対象になりうる曲ID一覧を
// 解決する（歌詞クイズ対象外の曲＝Overture等は必ず除く）。js/battleModes/
// timeAttackBattleMode.jsのresolveQuestionSourceSongPool()と全く同じ考え方：
// ・共同選曲（collaborativeSelection）：以前はここで現在のcategoryFilterValueに合う曲
//   だけへ追加で絞り込んでいたが、これが「イントロ対戦で選んだ曲を歌詞クイズ対戦へ
//   引き継ぐと、選んだ曲のうち数曲しか有効曲として扱われない」実機バグの直接の原因
//   だった（categoryFilterValueの既定値"title-track"により、選んだ曲のうち表題曲以外が
//   すべて弾かれていた）。「曲を選んで出題」の有効曲は「参加者全員の選択曲の和集合 ∩
//   そのモードで本当に使用可能な曲」だけで決まるという本人指示に基づき、カテゴリー条件は
//   一切適用しない（選択状態＝questionSource.songIds自体は書き換えない）。
// ・「全曲から出題」（questionSourceが無い、またはALL_SONGS）：カテゴリ条件そのもので
//   曲を解決する。
// ・それ以外（manualSelection・favoritesSnapshot・playlistSnapshot）：既存の
//   js/battleModes/instantBattleMode.jsと同じく、カテゴリは適用しない
//   （オンライン対戦の実際のUIからは選ばれない組み合わせのための保険的な分岐）。
function resolveQuestionSourceSongPool(questionSource, categoryFilterValue) {
  if (questionSource?.type === QUESTION_SOURCE_TYPE.COLLABORATIVE_SELECTION) {
    return resolveLyricsQuizSongPool({
      type: QUESTION_SOURCE_TYPE.MANUAL_SELECTION,
      songIds: questionSource.songIds ?? [],
    });
  }
  if (!questionSource || questionSource.type === QUESTION_SOURCE_TYPE.ALL_SONGS) {
    return resolveLyricsQuizSongPool({ type: QUESTION_SOURCE_TYPE.CATEGORY, categoryFilterValue });
  }
  return resolveLyricsQuizSongPool(questionSource);
}

// 設定が実際に出題できる内容か検証する。問題なければnull、問題があればエラー文言を返す。
//
// 【設計⑩③：ルールバージョンの不一致を拒否】settings.battleRuleVersionが、
// 自分の端末が知っている現在のバージョンと一致しない場合は開始を拒否する。
// 配点・コンボ倍率等を変更した新しいアプリと、更新前の古いアプリが混在した対戦を防ぐため。
//
// 【Phase6.5追加：曲数不足の事前ガード】questionSourceから解決したsongPoolの曲数が
// questionCountValueに満たない場合は、js/questionSource.jsのrandomPlaybackBattleMode等と
// 同じ考え方（validateSongPoolForQuestionCount）で開始自体を拒否する。ここではまだ
// 「歌詞データが実際に読み込まれているか」までは分からない（各端末のIndexedDB次第の
// 非同期情報のため）。その後段のチェックはcheckRuntimeAvailability()が担当する。
//
// 【歌詞データの充足チェックについて】ここでは行わない。「参加者の端末に実際に
// 歌詞データがあるか」（lyricsCoverage）は、改造クライアントの虚偽報告を防ぐものではなく
// 通常利用の事故防止のための仕組みであり（設計⑨④）、ルーム設定の妥当性とは別の関心事
// として、READY操作のタイミングで別途検証する設計にしている。
export function validateSettings(settings) {
  if (!settings || typeof settings !== "object") return "設定が不正です。";

  const ruleError = validateBattleRule(settings.battleRuleId, settings);
  if (ruleError) return ruleError;

  if (!isSupportedBattleRuleVersion(settings.battleRuleId, settings.battleRuleVersion)) {
    return "対戦ルールのバージョンが一致しません。アプリを更新してください。";
  }

  // 【2026-10-28追加】出題ルール（答えが1曲に決まらない行の除外）の版が自分のアプリより新しい
  // ルームでは、同じ問題を再現できないため開始しない。
  if (!resolveLyricsUniquenessForSettings(settings).supported) {
    return UNSUPPORTED_UNIQUENESS_VERSION_MESSAGE;
  }

  // 【2026-08-27追記・本人指示】共同選曲（collaborativeSelection）は、参加者全員が
  // まだ選んでいる最中（0曲）という状態を、ロビーでの設定保存自体はエラーにしない
  // （js/battleModes/timeAttackBattleMode.jsの同じ追記と同じ理由）。
  if (
    settings.questionSource?.type === QUESTION_SOURCE_TYPE.COLLABORATIVE_SELECTION &&
    (settings.questionSource.songIds ?? []).length === 0
  ) {
    return null;
  }

  // 【2026-08-08修正】resolveSongPool()ではなく、歌詞クイズ対象外の曲
  // （Overture等、ボーカルの無い曲）を除いたresolveLyricsQuizSongPool()を使う。
  // 【2026-09-16改訂・本人指示：他モードとの機能差解消】categoryFilterValueも考慮した
  // resolveQuestionSourceSongPool()を経由する（js/battleModes/timeAttackBattleMode.jsの
  // validateSettings()と同じ考え方：共同選曲で「今のカテゴリ条件では有効な曲が無い」場合の
  // 案内文言を、カテゴリを広げる・参加者に選んでもらう、と分かりやすくする）。
  const isCollaborative = settings.questionSource?.type === QUESTION_SOURCE_TYPE.COLLABORATIVE_SELECTION;
  const songPool = resolveQuestionSourceSongPool(settings.questionSource, settings.categoryFilterValue);
  if (songPool.length === 0) {
    return isCollaborative
      ? "現在のカテゴリ条件で有効な共有曲がありません。カテゴリを広げるか、参加者に曲を追加で選んでもらってください。"
      : "出題対象の曲が選ばれていません。";
  }
  const poolCheck = validateSongPoolForQuestionCount(songPool, settings.questionCountValue);
  if (!poolCheck.ok) {
    return isCollaborative
      ? `現在有効な共有曲は${poolCheck.currentCount}曲です。${poolCheck.requiredCount}問を出題するには${poolCheck.requiredCount}曲以上必要です。`
      : `出題対象の曲が足りません（${poolCheck.requiredCount}曲必要ですが、${poolCheck.currentCount}曲しかありません）。`;
  }
  return null;
}

// 【2026-08-27新設】settingsから「実際に出題対象になりうる曲ID一覧」を解決する。
// js/battleModes/timeAttackBattleMode.jsのresolveSettingsSongPool()と同じ役割で、
// これが無いとjs/battleModes/index.jsのresolveSongPoolForSettings()がnullを返し続け、
// オンライン対戦の共通曲（intersection）判定（js/onlineBattleSongAvailability.js）の
// 対象から歌詞クイズ対戦だけが外れたままになってしまう。
// 【歌詞データの充足チェックとの違い】ここで返すのは「設定上、出題対象になりうる曲」で
// あり、「その端末に歌詞データが実際にあるか」は見ない（そちらは従来どおり
// checkRuntimeAvailability()の役目）。参加者全員の歌詞所持状況での絞り込みは、
// js/onlineBattle.jsのstartBattle()がavailabilityKind="lyrics"を使って別途行う。
// 【2026-09-16改訂・本人指示：他モードとの機能差解消】categoryFilterValueも考慮した
// resolveQuestionSourceSongPool()を経由する。
export function resolveSettingsSongPool(settings) {
  return resolveQuestionSourceSongPool(settings.questionSource, settings.categoryFilterValue);
}

// 【2026-08-27新設】このモードで「そもそも出題対象になりうる全曲ID」を返す
// （歌詞クイズ対象外の曲＝Overture等を除いた全曲）。オンライン対戦のロビー画面が
// 「今の参加者全員に共通する曲は何曲か」を見積もる際の基準（basePool）として使う
// （js/battleModes/index.jsのresolveAllEligibleSongIdsForMode参照）。
export function resolveAllEligibleSongIds() {
  return resolveLyricsQuizSongPool({ type: QUESTION_SOURCE_TYPE.ALL_SONGS });
}

// 【2026-10-28新設・本人指示：全員に同じヒントを出す】対戦開始の直前（ホストの端末）に、
// js/onlineBattle.jsのresolveBattleStartValidation()・resolveRematchSettingsValidation()から
// js/battleModes/index.jsのvalidateParticipantCompatibilityForMode()経由で呼ばれる。
// 参加者全員がロビーで書いたcapability（players/{uid}/lyricsCoverage.capability）を、
// ホストのものと照合する（js/lyricsQuizBattleCompatibility.js参照）。
//   ・この仕組みを知らない古いアプリの参加者がいる → 開始しない（古いアプリは除外ルールを
//     知らず、ヒントの行がずれるため）。ただし古いホストの部屋（設定に版が無い＝全員除外なし）
//     では古いアプリも同じ問題を作れるので止めない。
//   ・除外ルールの版・一覧・問題の作り方・曲の一覧・出題する曲の歌詞データが1つでも違う → 開始しない。
// 戻り値: 開始してよければnull、止めるならホストの画面に出す文言。
export function validateParticipantCompatibility({ settings, players, hostUid }) {
  const evaluation = evaluateParticipantCompatibility({ settings, players, hostUid });
  return describeParticipantCompatibilityEvaluation(evaluation, { players, hostUid });
}

function evaluateParticipantCompatibility({ settings, players, hostUid }) {
  return evaluateLyricsBattleCompatibility({
    settings,
    songPool: resolveSettingsSongPool(settings),
    hostUid,
    players,
  });
}

function describeParticipantCompatibilityEvaluation(evaluation, { players, hostUid }) {
  if (evaluation.ok) return null;
  const displayNameByUid = Object.fromEntries(Object.entries(players ?? {}).map(([uid, player]) => [uid, player?.name]));
  return describeCompatStartBlockMessage(evaluation, { displayNameByUid, viewerUid: hostUid, hostUid });
}

// 【2026-10-28新設・本人指示：全員が新しいアプリなのに誤って止めない】validateParticipantCompatibility()の、
// 「確認中」の人がいるときは少し待ってから判定する版（js/onlineBattle.jsの開始・再戦の確認が使う）。
// reloadPlayers: 最新のroom.playersを読み直す関数（読めなければnull）
// 戻り値: 開始してよければnull、止めるならホストの画面に出す文言（待っても届かなければ「入り直し」の文言）。
export async function waitForParticipantCompatibility({ settings, players, hostUid, reloadPlayers, ...waitOptions }) {
  const { evaluation, players: latestPlayers } = await waitForLyricsBattleCompatibility({
    players,
    evaluate: (currentPlayers) => evaluateParticipantCompatibility({ settings, players: currentPlayers, hostUid }),
    reloadPlayers: reloadPlayers ?? (async () => null),
    ...waitOptions,
  });
  return describeParticipantCompatibilityEvaluation(evaluation, { players: latestPlayers, hostUid });
}

// 【設計⑩②：非同期の事前準備フック】questionSourceからsongPoolを解決し、
// IndexedDBから歌詞データを読み込んで、buildQuestions()が使うruntimeContextを
// 組み立てる。この関数の戻り値は「この端末だけのローカルなデータ」であり、
// Firebaseへ送信してはいけない。
//
// 【IndexedDB読込失敗の扱い】loadSongsWithLyrics()自体は例外を投げない設計だが
// （読み込めなかった曲は結果から除外されるだけ）、万一IndexedDBへのアクセス自体が
// 失敗した場合（ブラウザの制限等）に備えてtry/catchで確実に捕捉し、
// 呼び出し元が「準備に失敗した」と明示的に判断できるok:falseを返す
// （画面側は、okがfalseならbuildQuestions()を呼ばず、エラー表示に倒す想定）。
//
// 【2026-10-28改訂・本人指示：開始を速くする・画面を固めない】
//   ・歌詞データは出題範囲の順にそろえて返す（orderEntriesBySongPool()。buildQuestions()でも同じ順に
//     そろえるので、問題は以前と同じ）
//   ・除外ルールが有効な部屋では、「出題しない行番号」を保存場所（js/lyricsBattleDerivedCache.js）から
//     取り出して各曲に付ける。保存が無ければ、処理を区切りながら（画面を固めずに）計算して保存する。
//     付ける値は、buildQuestions()の中で計算した場合と全く同じ（tests/lyricsBattlePerfMatrix.test.jsで確認）。
//     以前は checkRuntimeAvailability() と buildQuestions() へ別々の配列が渡っていたため、
//     同じ重い計算を2回していた（その分もなくなる）。
// derivedCache・loadEntries（省略可）: テスト用に差し替えられる（derivedCache: null なら保存を使わない）。
export async function prepareRuntimeContext({ settings, derivedCache = defaultLyricsBattleDerivedCache, loadEntries = loadSongsWithLyrics }) {
  try {
    // 【2026-09-16改訂・本人指示：他モードとの機能差解消】categoryFilterValueも考慮した
    // resolveQuestionSourceSongPool()を経由する。
    const songPool = resolveQuestionSourceSongPool(settings.questionSource, settings.categoryFilterValue);
    const loadedEntries = orderEntriesBySongPool(await loadEntries(songPool), songPool);
    const uniqueness = resolveLyricsUniquenessForSettings(settings);
    if (!uniqueness.supported || !uniqueness.lyricsUniqueness.enabled || !derivedCache) {
      return { ok: true, songsWithLyrics: loadedEntries, songPool, exclusionsSource: null };
    }
    const annotated = await annotateEntriesWithPoolExclusions(loadedEntries, derivedCache);
    return { ok: true, songsWithLyrics: annotated.entries, songPool, exclusionsSource: annotated.source };
  } catch (error) {
    return { ok: false, songsWithLyrics: [], songPool: [], reason: "歌詞データの読み込みに失敗しました。" };
  }
}

// 【2026-10-28新設・本人指示：開始を速くする】ロビーにいる間（手が空いたとき）に、これから出題する
// 範囲の「出題しない行番号」を先に計算して保存しておく。対戦開始時のprepareRuntimeContext()は
// 保存した値を使うので、開始の瞬間に重い計算をしなくて済む。結果（問題）は変わらない。
// 戻り値: { ok, exclusionsSource }（"memory"|"persistent"|"computed"|null）
export async function prewarmRuntimeContext({ settings, derivedCache = defaultLyricsBattleDerivedCache, loadEntries = loadSongsWithLyrics }) {
  const context = await prepareRuntimeContext({ settings, derivedCache, loadEntries });
  return { ok: context.ok, exclusionsSource: context.exclusionsSource ?? null };
}

// seed・settings・runtimeContextから、全端末で完全に一致する問題セットを組み立てる。
//
// runtimeContext.songsWithLyrics・songPoolは、呼び出し元が事前にprepareRuntimeContext()
// で読み込んだものを渡す想定。settings自体には歌詞データを一切含めない（設計⑩①）。
// runtimeContextの準備に失敗していた場合（prepareRuntimeContext()がok:falseを返した場合）は、
// 空の問題配列を返す安全側の挙動にする。
//
// 【2026-10-28追加・答えが1曲に決まらない行の除外】比較相手は「出題範囲の曲の歌詞」
// （＝参加者全員が持っていることを開始前に確認している範囲）だけにする。端末ごとに
// 持っている曲が違っても、全員が同じ行を除外して同じ問題になるようにするため。
// 【2026-12-15 v451】範囲外の曲との重複を補っていた事前計算の一覧（js/data/lyricsAmbiguityIndex.js）は、
// 歌詞に由来する値をリポジトリに置かない方針でやめた。回答候補は出題範囲の曲から選ぶので、
// 選択肢の中では答えが1曲に決まる（範囲外の曲とだけ重なる行は、範囲を絞った対戦では出題されうる）。
// Firebaseへ送る内容（seed・settings）は増えない（版の番号がsettingsに1つ増えるだけで、
// 歌詞本文・除外した行番号・正解の曲は送らない）。
export function buildQuestions({ seed, settings, runtimeContext }) {
  if (!runtimeContext?.ok) return [];
  const uniqueness = resolveLyricsUniquenessForSettings(settings);
  if (!uniqueness.supported) return [];
  const songPool = runtimeContext.songPool ?? resolveQuestionSourceSongPool(settings.questionSource, settings.categoryFilterValue);
  return buildLyricsQuizQuestions({
    seed,
    songsWithLyrics: orderEntriesBySongPool(runtimeContext.songsWithLyrics ?? [], songPool),
    songPool,
    questionCountValue: settings.questionCountValue,
    answerPoolSizeValue: settings.answerPoolSizeValue,
    lyricsUniqueness: uniqueness.lyricsUniqueness,
  });
}

// 【2026-10-28新設・本人指示：全員に同じヒントを出す】歌詞データの並び順を、出題範囲（songPool）の
// 並び順にそろえる。問題の曲はこの並び順の配列をseedでシャッフルして選ぶため、端末によって
// 並び順が違うと（同じ歌詞でも）出題される曲がずれる（テストで確認済み）。prepareRuntimeContext()は
// もともとsongPoolの順で読み込むので、今までの端末の動作は変わらない（古いアプリとも一致したまま）。
// 念のため、呼び出し側の読み込み方が将来変わっても全員が同じ順になるよう、ここで必ずそろえる。
// 出題範囲に無い曲が混ざっていた場合は、元の順のまま後ろへ置く。
function orderEntriesBySongPool(songsWithLyrics, songPool) {
  const orderById = new Map((songPool ?? []).map((songId, index) => [songId, index]));
  return songsWithLyrics
    .map((entry, originalIndex) => ({ entry, originalIndex }))
    .sort((a, b) => {
      const orderA = orderById.get(a.entry.song.id) ?? Number.MAX_SAFE_INTEGER;
      const orderB = orderById.get(b.entry.song.id) ?? Number.MAX_SAFE_INTEGER;
      return orderA - orderB || a.originalIndex - b.originalIndex;
    })
    .map(({ entry }) => entry);
}

// 【Phase6.5新設】出題可能な曲（実際に歌詞データが読み込まれている曲）が
// questionCountValueぶん揃っているかを検証する。validateSettings()の曲数チェックは
// 「曲プール自体の大きさ」しか見ておらず、「その端末に歌詞データが読み込まれているか」は
// 非同期情報のため分からない。prepareRuntimeContext()の後にこちらも必ず確認し、
// 足りなければ対戦を開始しない（本人の明確な指示）。
export function checkRuntimeAvailability({ runtimeContext, settings }) {
  if (!runtimeContext?.ok) {
    return { ok: false, quizzableCount: 0, requiredCount: null, reason: runtimeContext?.reason ?? "歌詞データの読み込みに失敗しました。" };
  }
  const uniqueness = resolveLyricsUniquenessForSettings(settings);
  if (!uniqueness.supported) {
    return { ok: false, quizzableCount: 0, requiredCount: null, reason: UNSUPPORTED_UNIQUENESS_VERSION_MESSAGE };
  }
  return validateLyricsQuizAvailability(
    runtimeContext.songsWithLyrics ?? [],
    settings.questionCountValue,
    uniqueness.lyricsUniqueness
  );
}

// 1人分の全問の結果（battleRules.resolveQuestionAnswers()の返り値を出題順に並べた配列）から、
// 最終結果を組み立てる。採点方法自体はsettings.battleRuleIdで選ばれたルールに完全に委譲する。
export function createResult(questionOutcomes, settings) {
  return aggregateBattleRuleResult(settings.battleRuleId, questionOutcomes, settings);
}

// 2人分の結果を比較する。戻り値がマイナスならresultAが上位。
export function compareResults(resultA, resultB, settings) {
  return compareBattleRuleResults(settings.battleRuleId, resultA, resultB, settings);
}

// ロビー画面・ルール確認等で表示する、勝敗条件の短い案内文。
export function getRuleDescription(settings) {
  return getBattleRuleDescription(settings.battleRuleId, settings);
}

// ===== 対戦中の進行に使う窓口（battleRulesへの委譲。js/lyricsQuizMatchProgress.jsが使う） =====
//
// js/onlineBattle.js・js/onlineBattleScreen.jsが将来これらを呼ぶことで、
// js/battleRules/index.jsを直接importせずに済むようにする
// （「battleRulesを直接importするのはこのファイルだけ」という設計方針を保つため）。

// 1問分・全員の回答から、参加者ごとの結果（得点・勝者・次のコンボ数等）を導出する。
//
// 【安全性の核心（設計⑧⑨④・削除禁止）】奪い取りルールのwinner候補は、
// battleRules/stealRule.js側で必ず「実際に正解していたか」を再照合してから
// wonQuestion判定に使う。winner claimは「サーバーで最初に確定した人物」の情報でしかなく、
// 「本当に正解していたこと」を保証しないため、この検算はFirebase結線後も
// 絶対に削除しないこと（stealRule.test.jsの「安全性の核心」テストで継続的に確認する）。
export function resolveQuestionAnswers(settings, context) {
  return resolveBattleRuleQuestionAnswers(settings.battleRuleId, context);
}

// その問題が終了条件を満たしたかどうかを判定する。
export function shouldEndQuestion(settings, context) {
  return shouldEndBattleRuleQuestion(settings.battleRuleId, context);
}

// ルーム作成画面の「対戦ルール選択」UIが、選べるルール一覧を表示するために使う
// （設計⑥1.5章：UIはルール名を知らず、この配列を描画するだけでよい）。
export function listAvailableBattleRulesForSettings() {
  return listAvailableBattleRules();
}

// 【Phase6新設】ロビー画面でホストが対戦ルールを切り替えたときに使う。新しいルールの
// battleRuleVersion・ルール固有設定（hintIntervalSec等）の既定値をまとめて組み立てる。
// songPool・questionCountValue・answerPoolSizeValueは呼び出し元がその場の値を引き継ぐため、
// ここには含めない（ルールを切り替えても、選んでいた曲や出題数まで勝手にリセットしないため）。
export function createDefaultSettingsForRule(ruleId) {
  return {
    battleRuleId: ruleId,
    battleRuleVersion: getBattleRuleVersion(ruleId),
    ...createDefaultBattleRuleSettings(ruleId),
  };
}

// 【Phase6.5新設】画面層が回答を送信する際、battleRuleIdの文字列分岐なしで
// 「回答ログだけでよいか、勝者claimも一緒に送るべきか」を決められるようにする窓口
// （js/battleRules/index.jsのgetAnswerSubmissionPlan()参照）。
export function getAnswerSubmissionPlan(settings, context) {
  return getBattleRuleAnswerSubmissionPlan(settings.battleRuleId, context);
}

// 【Phase6.5新設】対戦中HUDの「現在倍率」等、ルール固有のライブ計算を
// battleRuleIdの文字列分岐なしで呼べるようにする窓口。対応するルールが無ければnull。
export function getComboMultiplierForCount(settings, comboCount) {
  return getBattleRuleComboMultiplierForCount(settings.battleRuleId, comboCount);
}
