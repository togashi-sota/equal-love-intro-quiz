// アプリの起点となるファイル。
// 各モジュール（state.js, screens.js など）を import してつなぎ合わせていく。
// 【2026-12-08 v444 data-safety】localStorage への書き込みの安全な入口（空き不足を1か所で捕まえて知らせる）。いちばん先に読む
import { installStorageSafety } from "./storageSafety.js";

import { SONGS } from "./data/songs.js";
import { AUDIO_METADATA } from "./data/audioMetadata.js";
// 【v451 battle P4】続けて遊んだとき、前の回の曲を後回しにして選ぶ
import { buildQuizQuestionsAvoidingRecent } from "./questionRepeatAvoidance.js";
import { showScreen, onScreenChange, scrollToTop } from "./screens.js";
// 【2026-10-30新設・リニューアル第2段階】ホーム（案B）・ブラウザ／端末の「戻る」
import { getScreenElement, findScreenNameOfElement } from "./screens.js";
import { initAppHistory, resolveBackTarget, forcePushNextScreen, findBackControl, beginForwardLinkNavigation, endForwardLinkNavigation } from "./appHistory.js";
import { initFloatingBack } from "./floatingBack.js";
// 【2026-12-04 v437】アプリを裏から戻したときにも、新しい版が公開されていないかを確かめる（initServiceWorker 参照）
import {
  createServiceWorkerUpdateChecker,
  watchForegroundForServiceWorkerUpdate,
  sendSkipWaitingIfReady,
  watchInstallingWorker,
  reloadWhenWorkerActivated,
  createStorageWriteTracker,
  createUpdateBlockerLock,
  decideControllerChange,
  isMusicBusyStatus,
  askServiceWorkerVersion,
  describeAppVersionLine,
} from "./serviceWorkerUpdateCheck.js";
import { initHomeScreen, renderHomePlayerStats, setLiveCallEntryHandler, formatIntroBest, runHomeAction } from "./homeScreen.js";
// 【2026-10-30新設・リニューアル第3〜5段階】新しいライブコールと、データ管理の「完成版コールデータを読み込む」
import { initLiveCallScreen, openLiveCallScreen, goBackInLiveCall, refreshLiveCallAfterDataChange, openLiveCallSongMode, openLiveCallSongFromOutside } from "./liveCallScreen.js";
import { initCallReleaseImportUi, onReleasedCallsChanged, notifyReleasedCallsChanged, refreshCallReleaseStatus } from "./callReleaseImportUi.js";
// 【2026-10-30新設】データ管理の「最新版データを読み込む」（歌詞・完成版コールを1つの ZIP から）
import { initUnifiedPackImportUi } from "./unifiedPackImportUi.js";
import {
  getLyricsQuizRevealAudioEnabled,
  getInstantChallengeRevealAudioEnabled,
  syncRevealAudioToggle,
} from "./revealAudioPreference.js";
// 【2026-12-04 v437 操作の見直し】各モードの設定画面の「前回の設定」を覚える・［詳細設定］の見出しの今の設定・［おすすめの設定に戻す］
import { initQuizSetupMemory, refreshQuizSetupScreen } from "./quizSetupMemory.js";
import {
  initCenterCelebration,
  showCenterCelebrationIfEligible,
  applyCelebrationQueryOverride,
  isCelebrationSuppressed,
  setCelebrationSuppressed,
  showCelebrationFromArchive,
} from "./centerCelebration.js";
// 【2026-11-25新設】記念ポップアップの一覧
import { initCelebrationArchiveScreen, focusCelebrationArchiveItem } from "./celebrationArchiveScreen.js";
// 【2026-12-02追加】個人ページの年齢を、開いたまま日付が変わったときにも書き直す
import { startAgeAutoRefresh } from "./memberAge.js";
import {
  gameState,
  resetGameState,
  startQuiz,
  startReviewQuiz,
  startSpecialQuiz,
  startTimeAttackQuiz,
  startLocalBattleQuiz,
  startOnlineBattleQuiz,
  startRandomPlaybackQuiz,
  getCurrentQuestion,
  recordAnswer,
  advanceToNextQuestion,
  markPlaybackStarted,
  markAudiblePlaybackStarted,
  pauseAnswerTimer,
  resumeAnswerTimer,
  isAnswerTimerPaused,
  answerTimerPausesWithSettingsPanel,
  getElapsedMsSincePlaybackStart,
  getMissedSongs,
  setReviewSongs,
} from "./state.js";
import {
  filterSongsByCategory,
  resolveQuestionCount,
  validatePlayablePoolSize,
  buildQuizQuestions,
  buildReviewQuizQuestions,
  buildQuestionsFromSongIds,
  planCustomAudioQuiz,
  filterSongsByAvailableAudio,
  countQuizCatalogSongs,
  listQuizCatalogSongIds,
} from "./quiz.js";
import {
  playSongIntro,
  playSongFromRandomPosition,
  stopAudio,
  attemptSilentUnlock,
  reportPlaybackTrouble,
  pauseAudioForExternalUi,
  resumeAudioForExternalUi,
  setUnexpectedPauseListener,
  resumeAfterUnexpectedPause,
} from "./audio.js";
import {
  resolveQuizAudioErrorPolicy,
  describeQuizAudioErrorPanel,
  describeManualAudioTroublePanel,
  MANUAL_AUDIO_TROUBLE_MAX_REPLAYS_PER_QUESTION,
  describeQuizAudioStoppedNotice,
  resolveRunRecordEligibilityAfterAudioErrors,
} from "./quizAudioErrorPolicy.js";
import { bindPressReleaseAnswer } from "./answerButtonInteraction.js";
import { recordAudioDiagnostic } from "./audioDiagnosticLog.js";
import { initDebugAudioLogScreen, renderDebugAudioLog } from "./debugAudioLogScreen.js";
import { captureViewportSnapshot } from "./viewportDiagnosticLog.js";
import { isAudioTroubleTimeSevere } from "./audioTroubleClassification.js";
import {
  initInstantChallengeSetupScreen,
  initInstantChallengeQuestionScreen,
  initInstantChallengeResultScreen,
  startInstantChallengePlay,
  renderInstantChallengeResult,
  retryInstantChallengeRun,
  startInstantChallengeWeakSongsPractice,
  isInstantChallengeWeakSongsPractice,
  startInstantChallengeFromCustomPreset,
  isInstantChallengeFromCustomPreset,
} from "./instantChallengeScreen.js";
import { startTimer, stopTimer, resumeTimer } from "./timer.js";
import { calculateScore, calculateRank } from "./score.js";
import { getHighScore, saveHighScoreIfBetter } from "./highscore.js";
import {
  playClickSound,
  playCorrectSound,
  playWrongSound,
  playCountUpSound,
  isSfxEnabled,
  toggleSfxEnabled,
} from "./sfx.js";
import {
  SFX_EVENTS,
  playSfx,
  playOnlineResultSfx,
  getSfxOnlineResultEnabled,
  toggleSfxOnlineResultEnabled,
} from "./soundManager.js";
import { initSoundSettingsScreen, refreshSfxSettingsUI } from "./soundSettingsScreen.js";
import { initQuickSfxSettingsPanel, openQuickSfxSettingsPanel } from "./quickSfxSettingsPanel.js";
import { renderBackgroundSparkles } from "./decorations.js";
import {
  renderSongList,
  resetSongListToDefaultView,
  revealSongInList,
  stopSongListPreview,
  refreshAllFavoriteButtons,
  getActiveSonglistTab,
  captureSongListViewState,
  restoreSongListViewState,
} from "./songlist.js";
import { evaluateAndSaveAchievements, syncLegacyAchievements, syncInstantChallengeBackfill } from "./achievementProgress.js";
import { renderAchievementUnlockEvents, clearAchievementUnlockEvents } from "./achievementDisplay.js";
import { initAchievementListModal } from "./achievementList.js";
// 【v472 titles】各ゲームの設定画面の［称号 n/m］・［この称号に挑戦する］・挑戦中の帯
import { initTitleGuide, startTitleChallenge, showTitleChallengeResultNote } from "./titleGuide.js";
import { getAchievementById } from "./achievementDefinitions.js";
import { saveHistoryEntry } from "./history.js";
import { savePlayHistoryEntry, HISTORY_MODE_DISPLAY } from "./playHistory.js";
import { calculateAverageResponseMs, formatResponseSeconds } from "./responseTime.js";
import { describeSpeedProgressForPlay, buildSpeedProgressResultBlock } from "./speedAchievementProgress.js";
import { initHistoryScreen, renderHistoryScreen } from "./historyScreen.js";
import { initHistoryDetailScreen, renderHistoryDetail } from "./historyDetailScreen.js";
import { initMissedSongReview, renderMissedSongChips } from "./missedSongReview.js"; // 【v451 review】間違えた曲から復習
import { selectWeakSongsMode } from "./weakSongsScreen.js";
import { installSetupStartGates } from "./setupStartGate.js"; // 【v451 review】音源が無いときの［開始する］
import { installImageErrorGuard } from "./imageFallback.js"; // 【v451 review】壊れた画像の印を出さない
import { initSpecialModesScreen } from "./specialModesScreen.js";
import {
  initWeakSongsScreen,
  renderWeakSongsScreen,
  resolveWeakSongIds,
  resolveOutroWeakSongIds,
  resolveShuffleWeakSongIds,
} from "./weakSongsScreen.js";
import {
  initLiveCallModeScreen,
  renderLiveCallModeList,
  openLiveCallModePlayer,
  closeLiveCallModePlayer,
  getCurrentLiveCallSongId,
} from "./liveCallModeScreen.js";
import { setLiveCallTextModeEnabled } from "./liveCallTextModeFlag.js";
import { applyMovieLabUrlParam, initMovieLabToggle } from "./photoStudioLab.js";
import { renderCallGuideTab } from "./callGuidePanel.js";
import { initKaraokeSyncScreen, openKaraokeSyncScreen, closeKaraokeSyncScreen } from "./karaokeSyncScreen.js";
import { getTimeAttackBest } from "./timeAttackScore.js";
import {
  TIME_ATTACK_RULE,
  TIME_ATTACK_VARIANT,
  initTimeAttackScreen,
  initTimeAttackResultScreen,
  startTimeAttackRun,
  getCurrentTimeAttackRule,
  getCurrentTimeAttackVariant,
  getCurrentTimeAttackSeed,
  recordTimeAttackAnswer,
  recordTimeAttackSkip,
  registerTimeAttackMiss,
  registerTimeAttackSelection,
  markTimeAttackRunFailed,
  renderTimeAttackResult,
  buildTimeAttackQuestions,
  getLastTimeAttackSelection,
  getCurrentTimeAttackStats,
  restoreTimeAttackRunProgress,
  getCurrentTimeAttackQuestionProgress,
  discardTimeAttackQuestionProgress,
} from "./timeAttackScreen.js";
import {
  buildOnlineBattleResumeSnapshot,
  decideOnlineBattleResume,
  saveOnlineBattleResumeSnapshot,
  loadOnlineBattleResumeSnapshot,
} from "./onlineBattleResume.js";
import { initTimeAttackHistoryScreen, renderTimeAttackHistoryScreen } from "./timeAttackHistoryScreen.js";
import { submitTimeAttackScoreIfBetter, backfillTimeAttackLeaderboardIfNeeded } from "./timeAttackLeaderboardSync.js";
import { saveRankingCandidateIfBetter } from "./rankingCandidateStore.js";
import { initRankingCandidateAutoSync } from "./rankingCandidateAutoSync.js";
import { ensureIdentityBootstrap, resetIdentityBootstrap } from "./identityBootstrap.js";
import {
  initTimeAttackLeaderboardScreen,
  showTimeAttackLeaderboard,
} from "./timeAttackLeaderboardScreen.js";
import {
  initTimeAttackHistoryDetailScreen,
  renderTimeAttackHistoryDetail,
} from "./timeAttackHistoryDetailScreen.js";
import {
  computeRandomStartTimeSec,
  RANDOM_PLAYBACK_DEFAULTS,
  clampStartTimeToActualDuration,
  isDurationMismatchWithinTolerance,
  MAX_DURATION_MISMATCH_SEC,
} from "./randomPlaybackEngine.js";
import { getRandomPlaybackBest } from "./randomPlaybackScore.js";
import { getNormalQuizTimeBest, getNormalQuizCleanTimeBest, saveNormalQuizCleanTimeBestIfBetter } from "./normalQuizTimeScore.js";
import { getOutroQuizTimeBest, getOutroQuizCleanTimeBest, saveOutroQuizCleanTimeBestIfBetter } from "./outroQuizTimeScore.js";
// 【v452 games・§6】自己ベストに数えてよい回の決まり（合計タイムは全問正解の回だけ）
import { isCleanClearRun, describeTotalTimeBestLine, resolveTimeAttackBestRuleKey, describeTimeAttackBestChip } from "./selfBestRules.js";
// 【v453 games2・§11】問題をつくるの選択肢の範囲「選んだ曲だけ」
import { resolveCustomQuizDistractorPool, isSelectedSongsDistractorMode } from "./customQuizAnswerScope.js";
import {
  initRandomPlaybackScreen,
  initRandomPlaybackResultScreen,
  startRandomPlaybackRun,
  RANDOM_PLAYBACK_RULE,
  getCurrentRandomPlaybackSeed,
  generateNewRandomPlaybackSeed,
  renderRandomPlaybackResult,
} from "./randomPlaybackScreen.js";
import {
  initLyricsQuizSetupScreen,
  initLyricsQuizQuestionScreen,
  initLyricsQuizResultScreen,
  updateBestChip as updateLyricsQuizBestChip,
  startLyricsQuizPlay,
  retryLyricsQuizRun,
  renderLyricsQuizResult,
  startManualSelectionLyricsQuizRun,
  isLyricsQuizWeakSongsPractice,
  isLyricsQuizFromCustomPreset,
} from "./lyricsQuizScreen.js";
import { buildBattleQuestions } from "./localBattle.js";
import { initLocalBattleScreens, getCurrentBattleSession } from "./localBattleScreen.js";
import {
  initOnlineBattleScreens,
  finishOnlineBattleMatch,
  reportOnlineBattleProgress,
  quitOnlineBattleDuringQuiz,
  leaveOnlineBattleRoomView,
  leaveOnlineBattleRoomCompletely,
  // 【2026-09-16新設・本人指示：「音が出ない」救済ボタン第2段階（オンライン対戦・個人進行系）】
  abortOnlineBattleMatchDueToAudioTrouble,
  // 【2026-12-17 v457 battle6】申告できる立場かを、後始末の前に確かめる
  canReportOnlineBattleAudioTroubleNow,
  // 【2026-11-XX新設・本人指示：ルーム招待】
  getCurrentOnlineRoomId,
  // 【2026-11-XX新設・本人指示：既存ルーム追加招待をhost限定にする】
  isCurrentUserRoomHost,
  // 【2026-12-24 v463 perf11】オンライン対戦の画面は、［オンライン対戦］を押したときに読む（関数の名前は元の4つのファイルと同じ）
  openOnlineBattleWhenReady,
} from "./onlineBattleLazy.js";
import { initRoomInviteUi, openInvitePicker } from "./roomInviteUi.js";
import { initPlayInviteUi } from "./playInviteUi.js";
import { initOnlineLyricsQuizBattleScreens, recheckLyricsCoverageAfterImport } from "./onlineBattleLazy.js";
import { initOnlineInstantBattleScreens } from "./onlineBattleLazy.js";
import { initOnlineInstantCoopBattleScreens } from "./onlineBattleLazy.js";
import { initReturnToLobbyPrompt } from "./onlineBattleLobbyReturnPrompt.js";
import { initLeaveMatchPrompt } from "./onlineBattleLeaveMatchPrompt.js";
import { initResultLeavePrompt } from "./onlineBattleResultLeavePrompt.js";
import { initResultHomePrompt } from "./onlineBattleResultHomePrompt.js";
import { initAnswerConfirmPrompt } from "./answerConfirmPrompt.js";
import { initOnlineBattleSongPicker } from "./onlineBattleSongPicker.js";
import { initOnlineBattlePlaylistPicker } from "./onlineBattlePlaylistPicker.js";
import { initOnlineBattleSongListConfirmModal } from "./onlineBattleSongListConfirmModal.js";
import { calculateBattleResult, getPlaybackType, getModeLabel } from "./battleModes/index.js";
import { resolveQuizModeProgressPrefix } from "./quizModeLabel.js";
// 歌詞クイズ対戦の3ルール説明モーダル用。Firebase・画面のことを一切知らない純粋関数のみのため、
// js/firebaseClient.jsを経由せずここから直接importしてよい。
import {
  listAvailableBattleRules,
  getBattleRuleDescription,
  createDefaultBattleRuleSettings,
} from "./battleRules/index.js";
import { initLocalBattleResultScreens, startBattleResultCollection } from "./localBattleResultScreen.js";
// 【2026-09-15新設・本人指示】パーティー対戦（旧「1台対戦」の導線を置き換える新モード）。
// 【2026-12-24 v463 perf11】パーティー対戦の画面は、［パーティー対戦］を初めて押したときに読む（関数の名前は js/partyBattleScreen.js と同じ）
import { initPartyBattleScreens, openPartyBattleSetup, abortPartyBattle, openPartyBattleWhenReady } from "./partyBattleLazy.js";
import { initPartyPlayScreen } from "./partyBattlePlayScreen.js";
import {
  initCustomQuizScreen,
  openCustomQuizScreenForNewPreset,
  openCustomQuizScreenForPreset,
  getLastStartedCustomQuizSelection,
  setLastStartedCustomQuizSelection,
  setCustomQuizType,
  getCustomQuizType,
  stopCustomQuizPreview,
  showCustomQuizSaveError,
} from "./customQuizScreen.js";
import {
  CUSTOM_QUIZ_TYPE,
  getPresets,
  saveNewPreset,
  updatePreset,
  deletePreset,
  duplicatePreset,
} from "./customQuizPresets.js";
import {
  initCustomQuizPresetsScreen,
  renderCustomQuizPresetsScreen,
  setCustomQuizPresetsType,
  showPresetActionBanner,
} from "./customQuizPresetsScreen.js";
import { importAudioFiles, getImportedSongIds, filterSongsWithImportedAudio } from "./audioStorage.js";
import { STORAGE_FULL_TEXT } from "./storageProbe.js"; // 【v451 photo】容量不足の文
import { requestPersistentStorage } from "./storagePersistence.js";
import { analyzeLyricsFiles, saveLyricsData, getImportedLyricsSongIds } from "./lyricsStorage.js";
// 【v438 I-11】データが無い人に「データを入れる画面へ」のボタン（共通の部品）
import { DATA_IMPORT_EVENT, watchDataImportMessages, syncSetupDataPrompt } from "./dataImportPrompt.js";
import {
  analyzeCallDataBackupFile,
  importCallDataSongs,
  getSongIdsWithCallData,
  exportAllCallData,
} from "./callStorage.js";
import {
  analyzeCallGuideBackupFile,
  importCallGuideDataEntries,
  getAllCallGuideData,
  exportAllCallGuideData,
} from "./callGuideStorage.js";
// 【2026-08-26新設】追加データパック（新曲の音源・歌詞・コールデータをまとめて読み込む機能）。
// 実際の解析・保存処理はjs/dataPackImport.jsに集約されており、ここでは結果を見て
// 画面表示を更新するだけ（既存の音源・歌詞・コールの各インポートUIと同じ役割分担）。
import { analyzeDataPack, importAnalyzedDataPack, PACK_KIND } from "./dataPackImport.js";
import { isZipFile, looksLikeZipFile, extractZipToFiles } from "./zipPackImport.js";
import { collectDeviceDataStatus, summarizeDeviceDataStatus, describeDeviceDataStatus } from "./dataStatusCheck.js";
import { closeFullscreenLyrics } from "./lyricsFullscreen.js";
import { initScrollLock, hasVisibleOverlay } from "./scrollLock.js";
import { MEMBERS, MEMBER_STATUS } from "./data/members.js";
import { MEMBER_PROFILES } from "./data/memberProfiles.js";
import { MEMBER_ACTIVITIES } from "./data/memberActivities.js";
import { GROUP_ACTIVITIES } from "./data/groupActivities.js";
import { DISCOGRAPHY } from "./data/discography.js";
import { GROUP_INFO } from "./data/groupInfo.js";
import { SISTER_GROUPS } from "./data/sisterGroups.js";
import { UPCOMING_RELEASE } from "./data/upcomingRelease.js";
import { HISTORY_EVENTS } from "./data/historyEvents.js";
import { LIVE_EVENTS } from "./data/liveHistory.js";
import { initDiscographyScreen, renderDiscographyScreen, openWorkDetail, activateDiscographyTab, getOpenedWorkId, getActiveDiscographyTab } from "./discographyScreen.js";
import { initMembersScreen, renderMembersScreen, openMemberDetail, getOpenedMemberId } from "./membersScreen.js";
// 【2026-11-03 R10-3】ホームの「メンバーを知る」（現役メンバーのカード）
import { renderHomeMembers } from "./homeMembersSection.js";
import { initPlayerScreen, renderPlayerSummary } from "./playerScreen.js";
import { getPlayerKeyPrefix } from "./playerProfile.js";
import { initOnboardingScreen } from "./onboardingScreen.js";
import { initFirstRunGuideState, initFirstRunGuideCard, reopenFirstRunGuide, markFirstRunGuideDone } from "./firstRunGuide.js";
import { initGuideScreen, openGuideScreen, openGuideSection, getGuideReturnScreenId, setGuideReturnScreenId, revealGuideSection } from "./guideScreen.js";
// 【2026-10-31新設・本人の依頼 D】ゲームの遊び方・記録
import { initGameGuideScreen, openGameGuideScreen, getGameGuideReturnScreenId, revealGameGuideMode } from "./gameGuideScreen.js";
import { initAppSearchScreen, openAppSearchScreen, shouldFocusAppSearchInput, focusAppSearchInput, getAppSearchQuery } from "./appSearchScreen.js";
import { initLyricsSearchScreen, openLyricsSearchScreen, shouldFocusLyricsSearchInput, focusLyricsSearchInput, presetLyricsSearchQuery } from "./lyricsSearchScreen.js";
import { initLiveGuideScreen, openLiveGuideScreen } from "./liveGuideScreen.js";
import { initLiveHubScreen, openLiveHubScreen, goBackInLiveHub, captureLiveHubState, restoreLiveHubState } from "./liveHubScreen.js";
// 【v470 係G2】リンクで飛んだ先から［戻る］で帰ったとき、飛ぶ前の画面の状態へ戻す控え（js/backVisitStack.js）
import { backVisitStack } from "./backVisitStack.js";
import { initSetlistPractice, markCustomQuizOpenedFromSetlist, noteScreenForSetlistReturn, takeCustomQuizSetlistReturn, syncSetlistReturnButton } from "./setlistPractice.js";
import { isCustomQuizSpecialMode } from "./setlistPracticePlan.js";
// 【2026-10-27新設】歴代センター一覧
import { initCentersScreen, openCentersScreen } from "./centersScreen.js";
// 【2026-12-24 v463 perf11】周年ヒストリー・音楽番組・グッズ図鑑の画面は、初めて開いたときに読む（関数の名前は元の画面と同じ。js/lazyInfoScreens.js）
import { initAnniversaryScreen, openAnniversaryScreen } from "./lazyInfoScreens.js";
import { initTvAppearancesScreen, openTvAppearancesScreen, captureTvAppearancesViewState, restoreTvAppearancesViewState } from "./lazyInfoScreens.js";
// 【2026-10-31新設】CD売上・チャート記録
import { initCdSalesScreen, openCdSalesScreen, getCdSalesModel, captureCdSalesViewState, restoreCdSalesViewState } from "./cdSalesScreen.js";
// 【2026-11-01新設】テレビ出演（バラエティ・情報番組）
import { initTvVarietyScreen, openTvVarietyScreen, captureTvVarietyViewState, restoreTvVarietyViewState } from "./tvVarietyScreen.js";
import { TV_VARIETY_RECORDS } from "./data/tvVariety.js";
import { initGoodsScreen, openGoodsScreen, renderGoodsDetail } from "./lazyInfoScreens.js";
// グッズのデータ（js/data/goods.js）は、ホームの札の数を入れるときに import() で読む（下の「ホームの札：件数」）
// 【2026-11-02新設】YouTube 出演図鑑
// 【2026-12-25 v465 pp12】画面を開く関数は showYoutubeAppearances の名前で読む。このファイルの openYoutubeAppearances（下の
//   「YouTube 出演図鑑」のまとまり）が、初めてのときだけ YouTube の機能の同意を聞いてから開く
import { initYoutubeAppearancesScreen, openYoutubeAppearances as showYoutubeAppearances } from "./youtubeAppearancesScreen.js";
import { YOUTUBE_DATA_STATE, loadYoutubeAppearanceData, onYoutubeAppearanceDataChange } from "./youtubeAppearanceData.js";
// 【v466 pp13】YouTube の機能の同意の印だけを見る小さな部品（同意の画面そのものは、入口を押したときに読む）
import { hasYoutubeConsent, onYoutubeConsentGranted, onYoutubeConsentRevoked } from "./youtubeConsentState.js";
// 【2026-11-03追加・R11 D】＝LOVE 最新情報（配線は下の「＝LOVE 最新情報」のまとまり）
import { initOfficialNewsScreen, openOfficialNews } from "./officialNewsScreen.js";
import { OFFICIAL_NEWS_STATE, getOfficialNewsSnapshot, loadOfficialNewsData, onOfficialNewsDataChange } from "./officialNewsData.js";
// 【2026-11-24新設】＝LOVEカレンダー
import { initCalendarScreen, openCalendar, renderCalendar, captureCalendarViewState, restoreCalendarViewState } from "./calendarScreen.js";
import { initHomeCalendar, refreshHomeCalendar, takeHomeCalendarLayoutShift } from "./calendarHome.js"; // 【2026-12-07 v442】ホームの今日の予定の1行
import { initHomeOnThisDay, openOnThisDaySheet, reopenOnThisDaySheet, refreshHomeOnThisDay, takeHomeOnThisDayLayoutShift } from "./onThisDayHome.js"; // 【2026-12-23 v460 otd9】今日はイコラブの何の日？（出来事のデータは中で import() して後から読む）
import { describeNewsHome } from "./homeNewsSummary.js"; // 【2026-12-07 v442】ホームの「最新情報」の小さな1行
import { setHomeInfoMetaText } from "./homeInfoMeta.js"; // 【2026-12-19 v458 ui8】札の小さな説明を言葉の境目で折る
import { setScheduleOshiProvider } from "./qaScheduleLink.js"; // 【2026-12-07 v442】質問AI の「推しメンの予定」
import { getFavoriteMemberIds, getMostOshiMemberId } from "./oshiMembers.js";
// 【2026-11-02新設】CD・特典映像図鑑
// 【R11-qa】質問AI
// 【2026-12-05 v438 軽さ】質問AI の画面と答えの仕組み（約 550KB）は、押したときに読み込む（js/qaEntry.js）
import { initQaEntry, openQaFromEntry } from "./qaEntry.js";
import { initCdBonusScreen, openCdBonusList, renderCdBonusDetail, goBackInCdBonusDetail, setCdBonusNavigator } from "./cdBonusScreen.js";
import { CD_BONUS_WORKS } from "./data/cdBonus.js";
import { initFanProfilesScreen, renderFanProfilesScreen } from "./fanProfilesScreen.js";
import { initAdminBackupScreen, renderAdminBackupScreen } from "./adminBackupScreen.js";
import { initAdminUidRepairScreen, resetAdminUidRepairScreen } from "./adminUidRepairScreen.js";
// 【2026-12-14 v449 friends】書き込みを待つボタンの「時間がかかっています」
import { scheduleSlowNotice, SLOW_WRITE_NOTICE } from "./networkLoadState.js";
import {
  createRecoveryRequest,
  checkRecoveryRequestStatus,
  restoreFromBackup,
  createTransferCode,
  claimTransferCode,
  scheduleBackupSync,
  getBackupStatusForDisplay,
  getLocalTransferSummary,
} from "./backupSync.js";
// 【2026-12-16 v453 transfer】記録のある端末で引き継ぐ・復元する前の確認と、引き継いだあとの結果
import { showTransferConfirm, hideTransferConfirm, showTransferResult } from "./transferConfirmPanel.js";
import { renderTransferHoldViewer } from "./transferHoldViewer.js";
import { describeTransferResult, TRANSFER_MODE_REPLACE } from "./transferMerge.js";
// 【v442 photo-ux】バックアップを書き出した日時（種類ごと。日時だけを端末に覚える）
import { recordBackupExport, fillBackupTimes } from "./backupRecord.js";
import { syncPublicProfileIfEnabled, syncFriendPresenceToActivePlayer } from "./publicProfileSync.js";
// 【2026-10-29追加・本人の希望】公開プロフィールに載せる「データの状態の曲数」（曲名・本文は載せない）
import { refreshSharedDataStatus, setSharedDataStatusFromSummary } from "./dataStatusShare.js";
import { getFavoriteSongIds } from "./favoriteSongs.js";
import { getPlaylists } from "./playlists.js";
import { initPlaylistScreen, renderPlaylistList, renderPlaylistDetail } from "./playlistScreen.js";
import { initPlaylistAddSongsScreen, renderPlaylistAddSongsScreen } from "./playlistAddSongsScreen.js";
import { initContinuousPlayScreen, refreshContinuousPlayScreen, showPickedSourceSettings } from "./continuousPlayScreen.js";
import { initContinuousPlayQueueScreen, renderQueueScreen } from "./continuousPlayQueueScreen.js";
import { initMiniPlayer } from "./miniPlayer.js";
import { handlePlayerChanged as handleContinuousPlayerChanged, getPlaybackState as getContinuousPlaybackState, onPlaybackStateChange as onContinuousPlaybackStateChange } from "./continuousPlay.js";
// 【2026-11-01 r8-music・本人の依頼 R8-2】曲を選んで再生
import { initSongPickScreen, openSongPickScreen, setSongPickBarVisible } from "./songPickScreen.js";
import {
  initNewSingleAnnouncement,
  confirmAnnouncementDone,
  recheckNewSingleAnnouncementAfterImport,
  resetAnnouncementDoneAndRecheck,
} from "./newSingleAnnouncement.js";
import { quoteTitle } from "./titleQuote.js"; // 【v448】「」付きの曲名を二重に囲まない
// 【2026-12-03新設】聖地巡礼モード（地図・一覧・メンバー別・マイ巡礼・スポットの詳細・巡礼ルート・共有リンク・写真）。
// 起動時に読むのは小さな入口だけ。データ（約 440KB）と画面のプログラムは、［聖地巡礼］を押したとき・共有リンクで開いたときに読み込む
import { initOfficialVideosEntry } from "./officialVideosEntry.js"; // 【v460 mv9】MV・公式動画図鑑の入口（中身は開いたときに読む）
import { initSeichiEntry, loadSeichiModules, openSeichiSpotFromOutside, openSeichiMvFromOutside, openSeichiSearchFromOutside, openSeichiNearFromOutside, openSeichiPlannerFromOutside } from "./seichiEntry.js";
import { initPhotoStudioEntry } from "./photoStudioEntry.js";
// 【質問AI R24】フォトスタジオを「入力済み」で開けるかの印（PHOTO_STUDIO_CREATE_READY）を、無くても壊れない形で見るため、名前空間で読む
import * as photoStudioEntryModule from "./photoStudioEntry.js";
import { initAppUpdatesPanel } from "./appUpdatesPanel.js";
// 【2026-12-04 v437】自動取得の索引（data/auto-feed.json）：人の判断で隠すもの・質問AI・最近追加された情報・推しフォトスタジオの公演の選択が使う
import { loadAutoFeedData } from "./autoFeedData.js";
// 【2026-12-05 v438】試験版（PC の試験用の配信）の印。本番では null（js/previewBuild.js）
import { PREVIEW_BUILD } from "./previewBuild.js";
import { initPreviewBuildUi } from "./previewBuildUi.js";

// 【2026-12-15 v451 verify】ここまで来た＝import した部品（Firebase の部品を含む）がすべて読めた。
// 起動の見張り（js/bootWatchdog.js。読めない・返ってこないときに［もう一度読み込む］の案内を出す）に知らせる。
// 見張りが読めていなくても困らないよう、名前の決まった印とイベントだけを使う（見張りの関数は呼ばない）。
document.documentElement.dataset.appBoot = "ready";
document.dispatchEvent(new Event("equallove:app-boot-ready"));

// 【2026-12-05 v438】試験版のときだけ、「試験版」の札と、使えない機能（オンライン対戦など）の説明を出す。
// 本番では印が無いので、何もしない（画面を変えない）。import() で後から読む形は、WebKit（Windows 版）のエミュレーションで
// 読み込みが終わらないことがあったため、最初から読む形にした（小さなファイル。印が無ければ関数を呼んでも何もしない）。
initPreviewBuildUi(PREVIEW_BUILD);
// 【2026-12-05 v438 自動更新】管理者向け：自動更新の状況・確認待ちの一覧（バックアップ管理の画面の中の閉じた欄）
import { initAutoUpdateStatusPanel } from "./autoUpdateStatusPanel.js";
import { onCalendarFavoritesChange } from "./calendarFavorites.js";

// 【v444 data-safety】保存の空き不足を1か所で捕まえる（失敗は今までどおり呼んだ側へ。知らせは同じ種類1回だけ・クイズを止めない）
installStorageSafety();
// 【v444 data-safety】気になる予定（☆）もバックアップ・引き継ぎに入れる：変わったら自動のクラウド保存を予約する（ほかの記録と同じ）
onCalendarFavoritesChange(() => scheduleBackupSync());

// センターお祝いポップアップのDOM要素参照と、「見た！」ボタンのイベント登録。
// 下の「センターお祝いポップアップの表示判定」より前に用意しておく必要があるため、
// ファイルの早い位置に置いている（module scriptはHTML全体の解析後に実行されるため、
// この位置でもDOM要素は問題なく取得できる）。
const centerCelebrationElements = {
  overlay: document.getElementById("center-celebration-overlay"),
  bgImage: document.querySelector("#center-celebration-overlay .celebration-bg"),
  thumbLink: document.getElementById("center-celebration-thumb-link"),
  thumbImage: document.getElementById("center-celebration-thumb"),
  mvButton: document.getElementById("center-celebration-mv-button"),
  seenButton: document.getElementById("center-celebration-seen-button"),
};
initCenterCelebration(centerCelebrationElements, SONGS);
// 【2026-09-15 第1回実機QA修正】?celebration=off／on で「この端末だけ」お祝いポップアップの表示／非表示を
// 切り替える（ポートフォリオ撮影用）。指定が無ければ何もしない（他ユーザーの設定は変えない）。
applyCelebrationQueryOverride();

// 初めて開いた端末かどうかを、他のどの初期化よりも先に判定する（2026-08-15新設の考え方を引き継ぐ）。
// 例えばこの下のinitPlayerScreen()は、内部でgetActivePlayer()を通じて「equalLoveIntroQuiz.players」キーを
// 自動生成する副作用を持つため、判定を後回しにすると真の新規ユーザーまで「既存データがある」と誤検出してしまう。
// 【2026-12-15 v451 guide】初回登録（名前＋推しメン）の必須化は不採用（本人の判断）。登録画面へは送らず、
// 初めての端末にだけホームの小さな「はじめての方へ」を出す（js/firstRunGuide.js。［あとで］［スキップ］つき）。
// 前の判定（onboardingScreen.js の needsOnboarding）は、v428 から起動時に書かれる音楽の診断の記録のせいで
// 新しい端末も既存扱いにしていた。新しい判定は、起動しただけで自動で書かれるキーを数えない。
// 既存の人（前の初回登録の完了の印がある・使ったデータがある）には出さない。
initFirstRunGuideState();

// センターお祝いポップアップの表示判定（2026-08-24新設、本人指示）。
// 「更新するボタンを押したから」ではなく「対象の楽曲データが揃っていて、まだこのプレイヤーが
// 見ていない」ことだけを条件にする。新規ユーザー（初回セットアップ中）には、まだ推しメン等の
// 登録も済んでいないため対象外にする（body.dataset.screenが"onboarding"のときは呼ばない）。
// 【2026-10-30改訂・リニューアル第2段階】1回の起動で表示するのは1件だけ（js/centerCelebration.js の
// pickLaunchCelebration）。起動直後がホームでなければ（初回セットアップ・招待リンクの対戦画面など）、
// その起動中に初めてホームへ来たときに出す。ゲーム・対戦の画面の上には出さない。
function tryShowLaunchCelebration() {
  if (document.body.dataset.screen !== "start") return false;
  if (hasVisibleOverlay()) return false; // ほかの確認画面が出ているときは重ねない（次にホームへ来たとき）
  return showCenterCelebrationIfEligible(SONGS, getPlayerKeyPrefix(), centerCelebrationElements);
}
tryShowLaunchCelebration();
onScreenChange((screenName) => {
  if (screenName === "start") tryShowLaunchCelebration();
});

// 新曲追加のお知らせバナー（2026-08-27新設）。データ管理セクションの折りたたみを開いて
// スクロールする処理・確認モーダルの表示制御は、DOM構造の詳細（details要素であること等）を
// 知っているこちら側で担当し、js/newSingleAnnouncement.js自体はそれを知らなくてよいように
// している。
const newSingleAnnouncementElements = {
  banner: document.getElementById("new-single-announcement-banner"),
  titleText: document.getElementById("new-single-announcement-title-text"),
  bodyText: document.getElementById("new-single-announcement-body-text"),
  openButton: document.getElementById("new-single-announcement-open-button"),
  laterButton: document.getElementById("new-single-announcement-later-button"),
  doneButton: document.getElementById("new-single-announcement-done-button"),
};
const newSingleAnnouncementDoneConfirmModalElement = document.getElementById(
  "new-single-announcement-done-confirm-modal"
);
const newSingleAnnouncementDoneConfirmCancelButtonElement = document.getElementById(
  "new-single-announcement-done-confirm-cancel-button"
);
const newSingleAnnouncementDoneConfirmButtonElement = document.getElementById(
  "new-single-announcement-done-confirm-button"
);
const newSingleAnnouncementResetButtonElement = document.getElementById("new-single-announcement-reset-button");
const newSingleAnnouncementResetResultElement = document.getElementById("new-single-announcement-reset-result");

function openDataManagementSectionForAnnouncement() {
  const dataManagementSection = document.querySelector(".data-management-section");
  if (!dataManagementSection) return;
  // 【2026-10-30】データ管理はホームから「設定・データ管理」画面へ移したので、先にその画面へ移る
  if (document.body.dataset.screen !== "settings") navigateWithScrollMemory("settings");
  dataManagementSection.open = true;
  dataManagementSection.scrollIntoView({ behavior: "smooth", block: "start" });
}

// 「追加済み・今後表示しない」の誤操作防止（2026-08-27追加、本人指示：実際に誤操作で
// お知らせを消してしまったとの報告を受けて）。ボタンを押しても即座には確定させず、
// 確認モーダルを開くだけにする。実際にmarkDone()するのは、モーダルの確定ボタンが
// 押されたときだけ（confirmAnnouncementDone()）。
initNewSingleAnnouncement(newSingleAnnouncementElements, {
  onOpenDataManagement: openDataManagementSectionForAnnouncement,
  onRequestDoneConfirmation: () => {
    newSingleAnnouncementDoneConfirmModalElement.hidden = false;
  },
});

newSingleAnnouncementDoneConfirmCancelButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  newSingleAnnouncementDoneConfirmModalElement.hidden = true;
});

newSingleAnnouncementDoneConfirmButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_CONFIRM);
  confirmAnnouncementDone(newSingleAnnouncementElements);
  newSingleAnnouncementDoneConfirmModalElement.hidden = true;
});

// 「21枚目のお知らせを再表示」（データ管理画面の開発者・上級者向けセクション、2026-08-27新設）。
// 誤って「追加済み・今後表示しない」を押してしまった場合のリセット操作。
newSingleAnnouncementResetButtonElement.addEventListener("click", async () => {
  const { reappeared } = await resetAnnouncementDoneAndRecheck(newSingleAnnouncementElements);
  newSingleAnnouncementResetResultElement.hidden = false;
  newSingleAnnouncementResetResultElement.textContent = reappeared
    ? "解除しました。ホーム画面上部にお知らせが再表示されます"
    : "解除しましたが、この端末は21枚目の音源が既に揃っているため、お知らせは表示されません";
});

// 背景のキラキラ演出は、ゲームの状態と関係なく最初に1回だけ生成すればよい。
renderBackgroundSparkles();

// 収録曲一覧画面の中身も、ゲームの状態と関係なく最初に1回だけ組み立てればよい。
renderSongList(SONGS);

// 効果音ON/OFFボタン（スタート画面・クイズ画面の2箇所、どちらも同じ端末共通の設定を操作する。
// 2026-08-06追加）。ボタンを押した本人にもクリック音で切替が分かるよう、ONにした瞬間だけ
// 確認のクリック音を鳴らす（OFFにした瞬間に鳴らすと「消したのに鳴った」と紛らわしいため）。
const sfxToggleButtonQuizElement = document.getElementById("sfx-toggle-button-quiz");
const sfxToggleButtonQuizLabelElement = sfxToggleButtonQuizElement.querySelector(".quiz-header-sfx-toggle-label");
const sfxToggleButtonStartElement = document.getElementById("sfx-toggle-button-start");
const sfxToggleButtonStartLabelElement = document.getElementById("sfx-toggle-button-start-label");

// スタート画面の効果音ON/OFF（オフライン専用。js/soundManager.jsのsfxMasterEnabled等、
// クイック効果音設定・詳細設定と共通のオフライン用フラグを操作する）。
function syncSfxToggleUI() {
  const enabled = isSfxEnabled();
  sfxToggleButtonStartElement.classList.toggle("is-muted", !enabled);
  sfxToggleButtonStartElement.setAttribute("aria-label", enabled ? "効果音を消す" : "効果音を鳴らす");
  sfxToggleButtonStartLabelElement.textContent = enabled ? "ON" : "OFF";
  refreshSfxSettingsUI(); // 詳細設定モーダル側のマスタートグル表示も一致させる
}

function handleSfxToggleClick() {
  const enabledAfterToggle = toggleSfxEnabled();
  syncSfxToggleUI();
  if (enabledAfterToggle) playClickSound();
}

// 【2026-09-06新設・本人指示：オンライン正解音設定とオフライン効果音設定を完全分離】
// クイズ画面右上ボタンがオンライン対戦モード（#quiz-screenを使う従来のオンライン対戦：
// イントロ/ランダム再生/アウトロ対戦）のときだけ使う、「正解音 ON/OFF」専用の表示更新。
// スタート画面のsyncSfxToggleUI()とは完全に別のフラグ（sfxOnlineResultEnabled）を見る。
// 本人指示：「色だけでON/OFFを表現しない」ため、表示テキスト自体をON/OFFで出し分ける。
function syncOnlineResultSfxToggleUI() {
  const enabled = getSfxOnlineResultEnabled();
  sfxToggleButtonQuizElement.classList.toggle("is-muted", !enabled);
  sfxToggleButtonQuizElement.setAttribute("aria-label", enabled ? "正解音を消す" : "正解音を鳴らす");
  if (sfxToggleButtonQuizLabelElement) {
    sfxToggleButtonQuizLabelElement.textContent = enabled ? "正解音 ON" : "正解音 OFF";
  }
}

function handleOnlineResultSfxToggleClick() {
  const enabledAfterToggle = toggleSfxOnlineResultEnabled();
  syncOnlineResultSfxToggleUI();
  if (enabledAfterToggle) playClickSound();
}

// 【2026-09-05新設・本人指示：実機フィードバックによる改善】クイズ画面右上の
// 🔊ボタンは、オンライン対戦中は今までどおり単純なON/OFFトグル、オフライン中は
// 「効果音設定」（簡易パネルを開く）に役割を切り替える。この2つの画面は同じ
// #quiz-screen・同じボタン要素を共有しているため（js/main.jsのrenderQuestion()参照）、
// クリックハンドラ自体は1つのまま、その場のモードで分岐する形にする
// （オンライン対戦中の挙動は完全に変更していない）。
let isQuizHeaderSfxButtonInQuickSettingsMode = false;

function syncQuizHeaderSfxButtonMode(isOffline) {
  isQuizHeaderSfxButtonInQuickSettingsMode = isOffline;
  if (isOffline) {
    if (sfxToggleButtonQuizLabelElement) sfxToggleButtonQuizLabelElement.textContent = "効果音設定";
    sfxToggleButtonQuizElement.setAttribute("aria-label", "効果音設定を開く");
    sfxToggleButtonQuizElement.classList.remove("is-muted");
  } else {
    // 【2026-09-06改訂・本人指示6・7】オンライン対戦中はオフラインのsyncSfxToggleUI()
    // ではなく、オンライン専用フラグを見るsyncOnlineResultSfxToggleUI()を使う。
    syncOnlineResultSfxToggleUI();
  }
}

function handleQuizHeaderSfxButtonClick() {
  if (isQuizHeaderSfxButtonInQuickSettingsMode) {
    openQuickSfxSettingsPanel();
    return;
  }
  handleOnlineResultSfxToggleClick();
}

sfxToggleButtonQuizElement.addEventListener("click", handleQuizHeaderSfxButtonClick);
sfxToggleButtonStartElement.addEventListener("click", handleSfxToggleClick);
syncSfxToggleUI();

// 【2026-09-05新設・本人指示：実機フィードバックによる改善】オフラインのクイズ問題中に
// 開ける簡易効果音設定パネル。開いている間は問題の楽曲・経過時間タイマーを完全に
// 一時停止し、閉じた瞬間に停止していた位置からそのまま再開する（本人指示：
// 「設定画面を開いている裏側で進んでいた」という状態を避けるため）。
// 【v451 battle レビュー中-1】簡易効果音設定パネルが開いているか（開いている間に曲が鳴り始めたら止めるため）
let isQuickSfxSettingsPanelOpen = false;
initQuickSfxSettingsPanel(
  {
    overlay: document.getElementById("quick-sfx-settings-modal"),
    closeButton: document.getElementById("quick-sfx-settings-modal-close"),
    volumeList: document.getElementById("quick-sfx-settings-volume-list"),
    themeList: document.getElementById("quick-sfx-settings-theme-list"),
    hint: document.getElementById("quick-sfx-settings-hint"),
  },
  {
    onOpen: () => {
      isQuickSfxSettingsPanelOpen = true;
      pauseAudioForExternalUi();
      stopTimer();
      // 【v451 battle P3・レビュー中-1】点数が秒で決まるモードだけ、回答時間も止める。
      // タイムで順位・記録が決まるモード（タイムアタック等）は、開いている間も数える（state.js answerTimerPausesWithSettingsPanel）。
      if (answerTimerPausesWithSettingsPanel(gameState.playMode)) pauseAnswerTimer();
    },
    onClose: () => {
      isQuickSfxSettingsPanelOpen = false;
      // 【v455 audio4】音源エラーの案内中（まだ鳴っていない失敗）は、時間を止めたままにする（［もう一度再生］で出し直す）
      if (quizAudioState.status === "failed" && document.body.dataset.screen === "quiz") return;
      resumeAnswerTimer();
      resumeAudioForExternalUi();
      resumeTimer(updateTimerDisplay);
    },
  }
);

// 効果音の詳細設定モーダル（2026-08-10新設）。テーマ・音量・UI音/ゲーム音の分離設定。
initSoundSettingsScreen({
  overlay: document.getElementById("sfx-settings-modal"),
  closeButton: document.getElementById("sfx-settings-modal-close"),
  openTriggers: [document.getElementById("sfx-settings-open-button")],
  masterToggle: document.getElementById("sfx-settings-master-toggle"),
  uiToggle: document.getElementById("sfx-settings-ui-toggle"),
  gameToggle: document.getElementById("sfx-settings-game-toggle"),
  themeList: document.getElementById("sfx-settings-theme-list"),
  volumeRange: document.getElementById("sfx-settings-volume-range"),
  volumeValue: document.getElementById("sfx-settings-volume-value"),
  // 【2026-09-26追加・本人指示：サウンドシステム全面整備】詳細設定（音ごとの個別変更）と
  // 楽曲音量。試聴ボタンはテーマカード内・詳細設定の各行に移したため、単体のpreviewButtonは
  // 廃止した。
  advancedList: document.getElementById("sfx-settings-advanced-list"),
  advancedBadge: document.getElementById("sfx-settings-advanced-badge"),
  resetOverridesButton: document.getElementById("sfx-settings-reset-overrides-button"),
  musicVolumeRange: document.getElementById("sfx-settings-music-volume-range"),
  musicVolumeValue: document.getElementById("sfx-settings-music-volume-value"),
  // モーダル内のマスタートグルを操作したときも、スタート画面のクイックトグル表示を一致させる。
  onMasterToggle: () => syncSfxToggleUI(),
});

const startScreenElement = document.getElementById("start-screen");
const gameHubScreenElement = document.getElementById("game-hub-screen");
const quizScreenElement = document.getElementById("quiz-screen");
const startErrorElement = document.getElementById("start-error");
const questionCountNoticeElement = document.getElementById("question-count-notice");
const questionProgressElement = document.getElementById("question-progress");
const progressDotsElement = document.getElementById("progress-dots");
const choiceButtonElements = document.querySelectorAll(".choice-button");
const feedbackElement = document.getElementById("feedback");
const nextButtonElement = document.getElementById("next-button");
const skipButtonElement = document.getElementById("skip-button");
const revealButtonElement = document.getElementById("reveal-button");
const audioErrorElement = document.getElementById("audio-error");
// 【v455 audio4・依頼 A§2】音源エラーの案内（まだ鳴っていない失敗）と、鳴った後に止まったときの小さな案内
const quizAudioErrorPanelElement = document.getElementById("quiz-audio-error-panel");
const quizAudioErrorTitleElement = document.getElementById("quiz-audio-error-title");
const quizAudioErrorStatusElement = document.getElementById("quiz-audio-error-status");
const quizAudioErrorTipsElement = document.getElementById("quiz-audio-error-tips");
const quizAudioErrorRetryButtonElement = document.getElementById("quiz-audio-error-retry-button");
const quizAudioErrorSkipButtonElement = document.getElementById("quiz-audio-error-skip-button");
const quizAudioErrorSkipNoteElement = document.getElementById("quiz-audio-error-skip-note");
const quizAudioErrorCloseButtonElement = document.getElementById("quiz-audio-error-close-button");
const quizAudioStoppedNoticeElement = document.getElementById("quiz-audio-stopped-notice");
const quizAudioStoppedTextElement = document.getElementById("quiz-audio-stopped-text");
const quizAudioStoppedReplayButtonElement = document.getElementById("quiz-audio-stopped-replay-button");
const choiceButtonsContainerElement = document.getElementById("choice-buttons");
const audioTroubleButtonElement = document.getElementById("audio-trouble-button");
// 【2026-09-16新設・本人指示：「音が出ない」救済ボタン第2段階（オンライン対戦・個人進行系）】
const onlineBattleAudioTroubleButtonElement = document.getElementById("online-battle-audio-trouble-button");
const timerDisplayElement = document.getElementById("timer-display");
const totalScoreElement = document.getElementById("total-score-display");
const rankElement = document.getElementById("rank-display");
const rankLetterElement = document.getElementById("rank-letter");
const highScoreElement = document.getElementById("high-score-display");
const newRecordElement = document.getElementById("new-record-badge");
const averageResponseTimeDisplayElement = document.getElementById("average-response-time-display");
const speedProgressContainerElement = document.getElementById("speed-progress-container");
const resultLeaderboardStatusElement = document.getElementById("result-leaderboard-status");
// 【2026-08-29追加】合計タイム・平均回答時間（全問対象）・自己ベスト（追加1・追加4）と、
// ランキングへの入口（追加3）。
const resultTotalTimeBlockElement = document.getElementById("result-total-time-block");
const resultTotalTimeDisplayElement = document.getElementById("result-total-time-display");
const resultTotalTimeAverageDisplayElement = document.getElementById("result-total-time-average-display");
const resultTotalTimeBestDisplayElement = document.getElementById("result-total-time-best-display");
const resultLeaderboardLinkElement = document.getElementById("result-leaderboard-link");
const answerLogListElement = document.getElementById("answer-log-list");
const resultEyebrowLabelElement = document.getElementById("result-eyebrow-label");
const missedSongsSectionElement = document.getElementById("missed-songs-section");
const missedSongsChipRowElement = document.getElementById("missed-songs-chip-row");
const reviewMissedSongsButtonElement = document.getElementById("review-missed-songs-button");
const returnToNormalButtonElement = document.getElementById("return-to-normal-button");
const retryButtonElement = document.getElementById("retry-button");
const modeBestChipElement = document.getElementById("mode-best-chip");
const modeBestConditionElement = document.getElementById("mode-best-condition");
const modeBestValueElement = document.getElementById("mode-best-value");
const rulesLinkElement = document.getElementById("rules-link");
const rulesModalElement = document.getElementById("rules-modal");
const rulesModalCloseButtonElement = document.getElementById("rules-modal-close");
const songlistLinkElement = document.getElementById("songlist-link");
const songlistTileDescElement = document.getElementById("songlist-tile-desc");
const songlistFavoritesLinkElement = document.getElementById("songlist-favorites-link");
const listenTileFavoritesCountElement = document.getElementById("listen-tile-favorites-count");
const listenTilePlaylistCountElement = document.getElementById("listen-tile-playlist-count");
const songlistBackButtonElement = document.getElementById("songlist-back-button");
const addToPlaylistModalElement = document.getElementById("add-to-playlist-modal");
// オンライン対戦：「出題する曲」をプレイリストから選ぶモーダル（2026-08-27新設）。
const onlineBattlePlaylistPickerModalElement = document.getElementById("online-battle-playlist-picker-modal");
const onlineBattlePlaylistPickerCloseButtonElement = document.getElementById("online-battle-playlist-picker-close-button");
const onlineBattlePlaylistPickerListElement = document.getElementById("online-battle-playlist-picker-list");
const onlineBattlePlaylistPickerEmptyNoticeElement = document.getElementById("online-battle-playlist-picker-empty-notice");
// オンライン対戦：「お気に入り／プレイリストから選ぶ」の確認モーダル（2026-08-28新設）。
const onlineBattleSongListConfirmModalElement = document.getElementById("online-battle-song-list-confirm-modal");
const onlineBattleSongListConfirmCloseButtonElement = document.getElementById("online-battle-song-list-confirm-close-button");
const onlineBattleSongListConfirmTitleElement = document.getElementById("online-battle-song-list-confirm-title");
const onlineBattleSongListConfirmSubtitleElement = document.getElementById("online-battle-song-list-confirm-subtitle");
const onlineBattleSongListConfirmListElement = document.getElementById("online-battle-song-list-confirm-list");
const onlineBattleSongListConfirmEmptyNoticeElement = document.getElementById("online-battle-song-list-confirm-empty-notice");
const onlineBattleSongListConfirmAddMoreButtonElement = document.getElementById("online-battle-song-list-confirm-add-more-button");
const onlineBattleSongListConfirmConfirmButtonElement = document.getElementById("online-battle-song-list-confirm-confirm-button");
const playlistLinkElement = document.getElementById("playlist-link");
const playlistBackButtonElement = document.getElementById("playlist-back-button");
const playlistListElement = document.getElementById("playlist-list");
const playlistEmptyNoticeElement = document.getElementById("playlist-empty-notice");
const playlistCreateInputElement = document.getElementById("playlist-create-input");
const playlistCreateButtonElement = document.getElementById("playlist-create-button");
const playlistDeleteConfirmModalElement = document.getElementById("playlist-delete-confirm-modal");
const playlistDeleteCancelButtonElement = document.getElementById("playlist-delete-cancel-button");
const playlistDeleteConfirmButtonElement = document.getElementById("playlist-delete-confirm-button");
const playlistDetailBackButtonElement = document.getElementById("playlist-detail-back-button");
const playlistDetailNameElement = document.getElementById("playlist-detail-name");
const playlistDetailCountElement = document.getElementById("playlist-detail-count");
const playlistDetailListElement = document.getElementById("playlist-detail-list");
const playlistDetailEmptyStateElement = document.getElementById("playlist-detail-empty-state");
const playlistDetailAddSongsButtonElement = document.getElementById("playlist-detail-add-songs-button");
// プレイリストへの曲追加画面が、今どのプレイリストを対象にしているか（「戻る」で
// どの詳細画面に戻るかの判断にも使う。UI/UX再設計で追加）。
let playlistAddSongsTargetId = null;
const playlistAddSongsBackButtonElement = document.getElementById("playlist-add-songs-back-button");
const playlistAddSongsTitleElement = document.getElementById("playlist-add-songs-title");
const playlistAddSongsGroupsElement = document.getElementById("playlist-add-songs-groups");
const playlistAddSongsNoResultsNoticeElement = document.getElementById("playlist-add-songs-no-results-notice");
const playlistAddSongsSearchInputElement = document.getElementById("playlist-add-songs-search-input");
const playlistAddSongsSearchClearButtonElement = document.getElementById("playlist-add-songs-search-clear-button");
const playlistAddSongsSelectedCountElement = document.getElementById("playlist-add-songs-selected-count");
const playlistAddSongsSubmitButtonElement = document.getElementById("playlist-add-songs-submit-button");
const playlistAddSongsActionBannerElement = document.getElementById("playlist-add-songs-action-banner");
const continuousPlayLinkElement = document.getElementById("continuous-play-link");
const continuousPlayBackButtonElement = document.getElementById("continuous-play-back-button");
const continuousPlaySettingsIconButtonElement = document.getElementById("continuous-play-settings-icon-button");
const continuousPlaySettingsToggleElement = document.getElementById("continuous-play-settings-toggle");
const continuousPlaySettingsSummaryElement = document.getElementById("continuous-play-settings-summary");
const continuousPlaySettingsPanelElement = document.getElementById("continuous-play-settings-panel");
const continuousPlaySourceButtonElements = [
  ...document.querySelectorAll(".continuous-play-source-button"),
];
const continuousPlaySourceExplainElement = document.getElementById("continuous-play-source-explain");
const continuousPlayOrderButtonElements = [
  ...document.querySelectorAll(".continuous-play-order-button"),
];
const continuousPlayOrderExplainElement = document.getElementById("continuous-play-order-explain");
const continuousPlayRepeatButtonElement = document.getElementById("continuous-play-repeat-button");
const continuousPlayFavoritesBlockElement = document.getElementById("continuous-play-favorites-block");
const continuousPlayFavoritesOkElement = document.getElementById("continuous-play-favorites-ok");
const continuousPlayFavoritesEmptyElement = document.getElementById("continuous-play-favorites-empty");
const continuousPlayFavoritesExploreButtonElement = document.getElementById(
  "continuous-play-favorites-explore-button"
);
const continuousPlayPlaylistBlockElement = document.getElementById("continuous-play-playlist-block");
const continuousPlayPlaylistSummaryElement = document.getElementById("continuous-play-playlist-summary");
const continuousPlayPlaylistSummaryTextElement = document.getElementById(
  "continuous-play-playlist-summary-text"
);
const continuousPlayPlaylistPickerElement = document.getElementById("continuous-play-playlist-picker");
const continuousPlayPlaylistEmptyNoticeElement = document.getElementById(
  "continuous-play-playlist-empty-notice"
);
const continuousPlayApplyButtonElement = document.getElementById("continuous-play-apply-button");
const continuousPlayEmptyMessageElement = document.getElementById("continuous-play-empty-message");
const continuousPlayPositionElement = document.getElementById("continuous-play-position");
const continuousPlaySongTitleElement = document.getElementById("continuous-play-song-title");
const continuousPlaySongMetaElement = document.getElementById("continuous-play-song-meta");
const continuousPlayStatusTextElement = document.getElementById("continuous-play-status-text");
const continuousPlayNoticeElement = document.getElementById("continuous-play-notice");
const continuousPlaySeekRowElement = document.querySelector("#continuous-play-screen .continuous-play-seek-row");
const continuousPlaySeekRangeElement = document.getElementById("continuous-play-seek-range");
const continuousPlayCurrentTimeElement = document.getElementById("continuous-play-current-time");
const continuousPlayDurationElement = document.getElementById("continuous-play-duration");
const continuousPlayControlsElement = document.querySelector("#continuous-play-screen .continuous-play-controls");
const continuousPlayToggleButtonElement = document.getElementById("continuous-play-toggle-button");
const continuousPlayPrevButtonElement = document.getElementById("continuous-play-prev-button");
const continuousPlayNextButtonElement = document.getElementById("continuous-play-next-button");
const continuousPlayLyricsSectionElement = document.getElementById("continuous-play-lyrics-section");
const continuousPlayLyricsPanelElement = document.getElementById("continuous-play-lyrics-panel");
const continuousPlayLyricsFullscreenButtonElement = document.getElementById(
  "continuous-play-lyrics-fullscreen-button"
);
const continuousPlayNextCardElement = document.getElementById("continuous-play-next-card");
const continuousPlayNextTitleElement = document.getElementById("continuous-play-next-title");
const continuousPlayQueueLinkElement = document.getElementById("continuous-play-queue-link");
const continuousPlayQueueLinkCountElement = document.getElementById("continuous-play-queue-link-count");
const continuousPlayQueueBackButtonElement = document.getElementById("continuous-play-queue-back-button");
const continuousPlayQueueSourceChipElement = document.getElementById("continuous-play-queue-source-chip");
const continuousPlayQueueListElement = document.getElementById("continuous-play-queue-list");
const continuousPlayQueueActionBannerElement = document.getElementById(
  "continuous-play-queue-action-banner"
);
const songlistContinuousPlayLinkElement = document.getElementById("songlist-continuous-play-link");
// 【2026-11-01 r8-music】「曲を選んで再生」の入口（楽曲・歌詞の画面／収録曲一覧）と、その画面の［戻る］
const songPickLinkElement = document.getElementById("song-pick-link");
const songlistPickSongsLinkElement = document.getElementById("songlist-pick-songs-link");
const songPickBackButtonElement = document.getElementById("song-pick-back-button");
const miniPlayerRootElement = document.getElementById("mini-player");
const miniPlayerMainElement = document.getElementById("mini-player-main");
const miniPlayerTitleElement = document.getElementById("mini-player-title");
const miniPlayerStatusElement = document.getElementById("mini-player-status");
const miniPlayerTimeElement = document.getElementById("mini-player-time");
const miniPlayerToggleButtonElement = document.getElementById("mini-player-toggle-button");
const miniPlayerStopButtonElement = document.getElementById("mini-player-stop-button");
const playlistDetailContinuousPlayButtonElement = document.getElementById(
  "playlist-detail-continuous-play-button"
);
// 連続再生画面を開く直前の画面名。「戻る」でここへ戻る（10-33章、1画面化に伴い追加）。
let continuousPlayReturnScreen = "start";
// 「曲を選んで再生」の画面の［戻る］の行き先（開いた直前の画面。2026-11-01 r8-music）
let songPickReturnScreen = "start";

// 画面を離れるときのスクロール位置を覚えておき、戻ってきたときに同じ位置へ復元する仕組み。
// screens.js（showScreen自体）は変更せず、main.js側だけで完結する薄いラッパーとして実装する
// （「連続再生の戻り先を1つだけ覚えておく」continuousPlayReturnScreenと同じ考え方。
// UI/UX再設計：スタート画面下部の各機能を開いて戻ると一番上に戻ってしまうのがストレスという
// フィードバックを受けて追加。スタート⇄各機能画面、プレイリスト一覧⇄詳細、
// プレイリスト詳細⇄曲追加、連続再生⇄再生キュー、の行き来に使う）。
const screenScrollPositions = new Map();
function navigateWithScrollMemory(requestedScreen) {
  const fromScreen = document.body.dataset.screen;
  // 【2026-10-30追加】「ホームへ」戻る［戻る］でも、ゲーム・楽曲・ガイドのまとめ画面を通って来ていれば、
  // そのまとめ画面へ戻す（js/appNavigationStack.js の HUB_OF_SCREEN）
  const targetScreen = resolveBackTarget(fromScreen, requestedScreen);
  screenScrollPositions.set(fromScreen, window.scrollY);
  showScreen(targetScreen);
  let restoreY = screenScrollPositions.get(targetScreen) || 0;
  // 【v449 polish】ホームへ戻った瞬間に「今日の予定」の1行が出た／消えたときは、その高さのぶんだけ足す
  // （覚えていた位置が1行より下のときだけ。js/calendarHome.js の refreshHomeCalendar({ trackShift: true })）
  if (targetScreen === "start") {
    const shift = takeHomeCalendarLayoutShift();
    if (shift && restoreY > shift.top) restoreY = Math.max(0, restoreY + shift.delta);
    // 【v460 otd9】「今日は何の日」の1行（イントロクイズの下）も、ホームへ戻った瞬間に出た／消えたら同じように足す（js/onThisDayHome.js）
    const otdShift = takeHomeOnThisDayLayoutShift();
    if (otdShift && restoreY > otdShift.top) restoreY = Math.max(0, restoreY + otdShift.delta);
  }
  window.scrollTo(0, restoreY);
  settleScrollRestore(targetScreen, restoreY);
  if (targetScreen === "start" || targetScreen === "musicHub") {
    updateListenTileCounts();
  }
}

// 【v449 polish】画面の出だしの動き（css/style.css の screenEnter：480ms、少し小さい→元の大きさ）の間、WebKit（iPhone）は
// ページの下端を短く扱い、ページの下の方（ホームの設定・データの箱など）へ戻す位置が途中で止められる
// （iPhone SE・13 のエミュレーションで 4745 にしたのに 4674 に止まった）。動きが終わったころに、
// 利用者がその間に触っていなければ（タッチ・ホイール・キーが無ければ）もう一度合わせる。
// WebKit は scrollTo の直後は合わせた位置を返し、少しあとで止められるので、その場では判定しない。
const SCREEN_ENTER_SETTLE_MS = 520;
let settleScrollTimer = null;
// 【2026-12-15 v452 soak】前の回の見張り（window の4つのリスナー）を外す関数。
// 前は clearTimeout だけで、520ms 以内に次の画面へ移ると前の回のリスナーが外れずに残った
// （画面を素早く行き来する耐久試験で、window のリスナーが1周ごとに増え続けた）。
let settleScrollCleanup = null;
function settleScrollRestore(screenName, targetY) {
  clearTimeout(settleScrollTimer);
  settleScrollCleanup?.();
  settleScrollCleanup = null;
  if (targetY <= 0) return;
  let touched = false;
  const onUserInput = () => {
    touched = true;
  };
  const inputEvents = ["touchstart", "wheel", "keydown", "pointerdown"];
  inputEvents.forEach((type) => window.addEventListener(type, onUserInput, { passive: true, once: true }));
  settleScrollCleanup = () => inputEvents.forEach((type) => window.removeEventListener(type, onUserInput));
  settleScrollTimer = setTimeout(() => {
    settleScrollCleanup?.();
    settleScrollCleanup = null;
    if (touched || document.body.dataset.screen !== screenName) return;
    if (window.scrollY < targetY - 1) window.scrollTo(0, targetY);
  }, SCREEN_ENTER_SETTLE_MS);
}

// スタート画面「曲を聴く」タイルの、お気に入り・プレイリストの現在数を最新にする。
// お気に入り・プレイリストはプレイヤーごとのデータのため、スタート画面へ戻るたびに
// 描き直す（プレイヤー切替時はonPlayerChangedからも呼ぶ）。
function updateListenTileCounts() {
  listenTileFavoritesCountElement.textContent = `${getFavoriteSongIds().length}曲`;
  listenTilePlaylistCountElement.textContent = `${getPlaylists().length}個`;
}
const titleEventListElement = document.getElementById("title-event-list");
const resultTitleChallengeNoteElement = document.getElementById("result-title-challenge-note"); // 【v473 titles・§6】
const titleListLinkFromResultElement = document.getElementById("title-list-link-from-result");
const titleListLinkElement = document.getElementById("title-list-link");
const titleListModalElement = document.getElementById("title-list-modal");
const titleListModalCardElement = titleListModalElement.querySelector(".modal-card");
const titleListModalCloseButtonElement = document.getElementById("title-list-modal-close");
const titleListContainerElement = document.getElementById("title-list-container");
const historyLinkElement = document.getElementById("history-link");
const historyBackButtonElement = document.getElementById("history-back-button");
const historyClearConfirmModalElement = document.getElementById("history-clear-confirm-modal");
const historyDetailBackButtonElement = document.getElementById("history-detail-back-button");
// 詳細画面を開く直前の、履歴一覧のスクロール位置。「戻る」で一覧に戻ったときに復元する。
let historyListScrollY = 0;
// タイムアタック履歴一覧についても、通常プレイ履歴と同じ考え方でスクロール位置を覚えておく。
let timeAttackHistoryListScrollY = 0;
const specialModesBackButtonElement = document.getElementById("special-modes-back-button");
const guideLinkElement = document.getElementById("guide-link");
const homeLeaderboardLinkElement = document.getElementById("home-leaderboard-link");
const guideBackButtonElement = document.getElementById("guide-back-button");
const fanProfilesLinkElement = document.getElementById("fan-profiles-link");
const fanProfilesBackButtonElement = document.getElementById("fan-profiles-back-button");
const fanProfilesSharingToggleElement = document.getElementById("fan-profiles-sharing-toggle");
const fanProfilesSharingToggleLabelElement = document.getElementById("fan-profiles-sharing-toggle-label");
const fanProfilesRankingSyncStatusElement = document.getElementById("fan-profiles-ranking-sync-status");
const fanProfilesListElement = document.getElementById("fan-profiles-list");
const fanProfileDetailOverlayElement = document.getElementById("fan-profile-detail-modal");
const fanProfileDetailCloseButtonElement = document.getElementById("fan-profile-detail-close");
const fanProfileDetailSwatchElement = document.getElementById("fan-profile-detail-swatch");
const fanProfileDetailNameElement = document.getElementById("fan-profile-detail-name");
const fanProfileDetailOshiElement = document.getElementById("fan-profile-detail-oshi");
// 称号だけに特化した再設計（2026-08-29、本人指示：ランキング順位は載せない）で追加した要素。
const fanProfileDetailAchievementCountElement = document.getElementById("fan-profile-detail-achievement-count");
const fanProfileDetailSummaryElement = document.getElementById("fan-profile-detail-summary");
const fanProfileDetailAllToggleElement = document.getElementById("fan-profile-detail-all-toggle");
const fanProfileDetailAchievementsElement = document.getElementById("fan-profile-detail-achievements");
// フレンドページ自体のヘッダーにある「🏅称号一覧」（2026-08-29改訂・本人指示：
// フレンド1人ずつの詳細モーダルからこちらへ移動した）。既存の称号一覧モーダルを開く
// トリガーの1つとして、下のinitAchievementListModal(openTriggers)に加える。
const fanProfilesTitleListLinkElement = document.getElementById("fan-profiles-title-list-link");
// 個人プロフィールモーダル側にも重ねて置いた「🏅称号一覧」（2026-08-29追加・本人指示）。
// 役割は上と全く同じ（このプレイヤー個人のデータは使わず、ゲーム全体の称号一覧を開くだけ）
// なので、同じopenTriggers配列に加えるだけでよい。
const fanProfileDetailTitleListLinkElement = document.getElementById("fan-profile-detail-title-list-link");
const fanProfilesMyUidElement = document.getElementById("fan-profiles-my-uid");
const adminBackupLinkButtonElement = document.getElementById("admin-backup-link");
const fanProfilesUidMergeCardElement = document.getElementById("fan-profiles-uid-merge-card");
const fanProfilesUidMergePlanElement = document.getElementById("fan-profiles-uid-merge-plan");
const fanProfilesUidMergeStatusElement = document.getElementById("fan-profiles-uid-merge-status");
const fanProfilesUidMergePlanButtonElement = document.getElementById("fan-profiles-uid-merge-plan-button");
const fanProfilesUidMergeExecuteButtonElement = document.getElementById("fan-profiles-uid-merge-execute-button");
// 【2026-09-23新設・本人指示：新規プレイのたびに第1問だけ無音になる問題の再調査】
const debugAudioLogLinkButtonElement = document.getElementById("debug-audio-log-link");
const fanProfilesAdminDeleteOverlayElement = document.getElementById("fan-profiles-admin-delete-confirm-modal");
const fanProfilesAdminDeleteTargetNameElement = document.getElementById("fan-profiles-admin-delete-target-name");
const fanProfilesAdminDeleteCancelButtonElement = document.getElementById("fan-profiles-admin-delete-cancel-button");
const fanProfilesAdminDeleteConfirmButtonElement = document.getElementById("fan-profiles-admin-delete-confirm-button");

// 管理者専用「バックアップ管理」画面（2026-08-29新設）。
const adminBackupBackButtonElement = document.getElementById("admin-backup-back-button");
// 【2026-09-23新設・本人指示：新規プレイのたびに第1問だけ無音になる問題の再調査】
const debugAudioLogBackButtonElement = document.getElementById("debug-audio-log-back-button");
const debugAudioLogRefreshButtonElement = document.getElementById("debug-audio-log-refresh-button");
const debugAudioLogCopyButtonElement = document.getElementById("debug-audio-log-copy-button");
const debugAudioLogClearButtonElement = document.getElementById("debug-audio-log-clear-button");
const debugAudioLogStatusElement = document.getElementById("debug-audio-log-status");
const debugAudioLogCountElement = document.getElementById("debug-audio-log-count");
const debugAudioLogTextareaElement = document.getElementById("debug-audio-log-textarea");
const adminBackupRefreshButtonElement = document.getElementById("admin-backup-refresh-button");
// 【2026-09-15 第1回実機QA修正】お祝いポップアップの端末別スイッチ（ポートフォリオ撮影用）
const adminCelebrationToggleButtonElement = document.getElementById("admin-celebration-toggle-button");
function renderAdminCelebrationToggle() {
  if (!adminCelebrationToggleButtonElement) return;
  adminCelebrationToggleButtonElement.textContent = isCelebrationSuppressed()
    ? "🎉 お祝いポップアップ：この端末では非表示中 → タップで通常表示に戻す"
    : "🎉 お祝いポップアップ：通常表示中 → タップでこの端末だけ非表示にする（撮影用）";
}
adminCelebrationToggleButtonElement?.addEventListener("click", () => {
  playClickSound();
  setCelebrationSuppressed(!isCelebrationSuppressed());
  renderAdminCelebrationToggle();
});
renderAdminCelebrationToggle();
const adminBackupStatusElement = document.getElementById("admin-backup-status");
const adminRecoveryRequestsListElement = document.getElementById("admin-recovery-requests-list");
const adminBackupsListElement = document.getElementById("admin-backups-list");
const adminBackupsSearchInputElement = document.getElementById("admin-backups-search-input");
const adminBackupsUnnamedOnlyCheckboxElement = document.getElementById("admin-backups-unnamed-only-checkbox");
const adminBackupsSelectAllButtonElement = document.getElementById("admin-backups-select-all-button");
const adminBackupsClearSelectionButtonElement = document.getElementById("admin-backups-clear-selection-button");
const adminBackupsSelectionStatusElement = document.getElementById("admin-backups-selection-status");
const adminBackupsBulkDeleteButtonElement = document.getElementById("admin-backups-bulk-delete-button");
const adminBackupsBulkDeleteResultElement = document.getElementById("admin-backups-bulk-delete-result");
const adminCheckAtRiskButtonElement = document.getElementById("admin-check-at-risk-button");
const adminAtRiskStatusElement = document.getElementById("admin-at-risk-status");
const adminAtRiskListElement = document.getElementById("admin-at-risk-list");

// データ管理画面の「機種変更・データ引き継ぎ」（2026-08-29新設）。
const deviceTransferIssueButtonElement = document.getElementById("device-transfer-issue-button");
const deviceTransferCodePanelElement = document.getElementById("device-transfer-code-panel");
const deviceTransferCodeDisplayElement = document.getElementById("device-transfer-code-display");
const deviceTransferCodeExpiryElement = document.getElementById("device-transfer-code-expiry");
const deviceTransferCopyButtonElement = document.getElementById("device-transfer-copy-button");
const deviceTransferCopyFeedbackElement = document.getElementById("device-transfer-copy-feedback");
const deviceTransferIssueResultElement = document.getElementById("device-transfer-issue-result");
const deviceTransferCodeInputElement = document.getElementById("device-transfer-code-input");
const deviceTransferClaimButtonElement = document.getElementById("device-transfer-claim-button");
const deviceTransferClaimResultElement = document.getElementById("device-transfer-claim-result");
const deviceTransferConfirmElement = document.getElementById("device-transfer-confirm");
// 【v454 ui3】保留の控え（端末の中だけで読む。控えは引き継ぎのあとの再読み込みで増えるので、起動時に1回描けばよい）
const transferHoldViewerElement = document.getElementById("transfer-hold-viewer");
try {
  renderTransferHoldViewer(transferHoldViewerElement, {
    getStoragePrefix: () => `equalLoveIntroQuiz.${getPlayerKeyPrefix()}`,
    onChanged: () => scheduleBackupSync(),
    // 【v455 merge4】今の値と前の値を名前で出す（アプリの中のメンバー・曲の表から。表に無い id は出さない）
    memberNameOf: (id) => MEMBERS.find((member) => member.id === id)?.name ?? "",
    songTitleOf: (id) => SONGS.find((song) => song.id === id)?.title ?? "",
  });
} catch (error) {
  console.warn("保留の控えを表示できませんでした", error);
}

// データ管理画面の「データを復旧する」（2026-08-29新設）。
const dataRecoveryRequestButtonElement = document.getElementById("data-recovery-request-button");
const dataRecoveryCodePanelElement = document.getElementById("data-recovery-code-panel");
const dataRecoveryCodeDisplayElement = document.getElementById("data-recovery-code-display");
const dataRecoveryCheckButtonElement = document.getElementById("data-recovery-check-button");
const dataRecoveryResultElement = document.getElementById("data-recovery-result");
const dataRecoveryConfirmElement = document.getElementById("data-recovery-confirm");

const weakSongsBackButtonElement = document.getElementById("weak-songs-back-button");
const weakSongsCountNoticeElement = document.getElementById("weak-songs-count-notice");
const liveCallModeListBackButtonElement = document.getElementById("live-call-mode-list-back-button");
const liveCallModePlayerBackButtonElement = document.getElementById("live-call-mode-player-back-button");
const liveCallModeSongListElement = document.getElementById("live-call-mode-song-list");
const liveCallModeListEmptyStateElement = document.getElementById("live-call-mode-list-empty-state");
const liveCallModeSongTitleElement = document.getElementById("live-call-mode-song-title");
const liveCallModePlayButtonElement = document.getElementById("live-call-mode-play-button");
const liveCallModeSeekRangeElement = document.getElementById("live-call-mode-seek-range");
const liveCallModeCurrentTimeElement = document.getElementById("live-call-mode-current-time");
const liveCallModeDurationElement = document.getElementById("live-call-mode-duration");
const liveCallModeSeekBackButtonElement = document.getElementById("live-call-mode-seek-back-button");
const liveCallModeAudioElement = document.getElementById("live-call-mode-audio");
const liveCallModeLyricsPanelElement = document.getElementById("live-call-mode-lyrics-panel");
const liveCallModeFullscreenButtonElement = document.getElementById("live-call-mode-fullscreen-button");
const liveCallModeNoLyricsNoticeElement = document.getElementById("live-call-mode-no-lyrics-notice");
const liveCallModePlaybackErrorNoticeElement = document.getElementById("live-call-mode-playback-error-notice");
const liveCallModePlayerHelpLinkElement = document.getElementById("live-call-mode-player-help-link");
const liveCallModeGuideButtonElement = document.getElementById("live-call-mode-guide-button");
const liveCallModeListHelpLinkElement = document.getElementById("live-call-mode-list-help-link");
const liveCallModeListGuideButtonElement = document.getElementById("live-call-mode-list-guide-button");

// ライブコールモード：再生方法選択画面（2026-08-09新設）。
const liveCallPlayTypeBackButtonElement = document.getElementById("live-call-play-type-back-button");
const liveCallPlayTypeSongTitleElement = document.getElementById("live-call-play-type-song-title");
const liveCallPlayTypeNormalButtonElement = document.getElementById("live-call-play-type-normal-button");
const liveCallPlayTypeKaraokeButtonElement = document.getElementById("live-call-play-type-karaoke-button");

// ライブコールモード：カラオケ同期・初心者ナビ画面（2026-08-09新設、UI/UX第3版で
// 「カラオケ中専用HUD」へ全面再設計）。
const karaokeBackButtonElement = document.getElementById("karaoke-back-button");
const karaokeMoreMenuButtonElement = document.getElementById("karaoke-more-menu-button");
const karaokeHelpLinkElement = document.getElementById("karaoke-help-link");
const karaokeSongTitleElement = document.getElementById("karaoke-song-title");
const karaokeNoCallsNoticeElement = document.getElementById("karaoke-no-calls-notice");
const karaokeStartPanelElement = document.getElementById("karaoke-start-panel");
const karaokeStartButtonElement = document.getElementById("karaoke-start-button");
const karaokeDeviceAudioNoticeElement = document.getElementById("karaoke-device-audio-notice");
const karaokeSyncPanelElement = document.getElementById("karaoke-sync-panel");
const karaokeLyricsContextPanelElement = document.getElementById("karaoke-lyrics-context-panel");
const karaokeCallHudCardElement = document.getElementById("karaoke-call-hud-card");
const karaokeCallHudEyebrowElement = document.getElementById("karaoke-call-hud-eyebrow");
const karaokeCallHudTextElement = document.getElementById("karaoke-call-hud-text");
const karaokeCallHudCountdownElement = document.getElementById("karaoke-call-hud-countdown");
const karaokeCallHudPreviewRowElement = document.getElementById("karaoke-call-hud-preview-row");
const karaokeCallHudPreviewItem1Element = document.getElementById("karaoke-call-hud-preview-item-1");
const karaokeCallHudPreviewItem2Element = document.getElementById("karaoke-call-hud-preview-item-2");
const karaokeSongEndBannerElement = document.getElementById("karaoke-song-end-banner");
const karaokeSongEndRestartButtonElement = document.getElementById("karaoke-song-end-restart-button");
const karaokeSongEndChooseButtonElement = document.getElementById("karaoke-song-end-choose-button");
const karaokeDeviceAudioElement = document.getElementById("karaoke-device-audio");
const karaokeFooterZoneElement = document.getElementById("karaoke-footer-zone");
const karaokeToastElement = document.getElementById("karaoke-toast");
const karaokePauseResumeButtonElement = document.getElementById("karaoke-pause-resume-button");
const karaokePauseResumeLabelElement = document.getElementById("karaoke-pause-resume-label");
const karaokeOffsetMinus05ButtonElement = document.getElementById("karaoke-offset-minus-05-button");
const karaokeOffsetMinus01ButtonElement = document.getElementById("karaoke-offset-minus-01-button");
const karaokeOffsetResetButtonElement = document.getElementById("karaoke-offset-reset-button");
const karaokeOffsetPlus01ButtonElement = document.getElementById("karaoke-offset-plus-01-button");
const karaokeOffsetPlus05ButtonElement = document.getElementById("karaoke-offset-plus-05-button");
const karaokeOffsetLabelElement = document.getElementById("karaoke-offset-label");
const karaokeMoreMenuModalElement = document.getElementById("karaoke-more-menu-modal");
const karaokeMoreMenuCloseButtonElement = document.getElementById("karaoke-more-menu-close");
const karaokeNowButtonElement = document.getElementById("karaoke-now-button");
const karaokeSyncPointLabelElement = document.getElementById("karaoke-sync-point-label");
const karaokeBeginnerNavToggleButtonElement = document.getElementById("karaoke-beginner-nav-toggle-button");
const karaokeBeginnerNavToggleLabelElement = document.getElementById("karaoke-beginner-nav-toggle-label");
const karaokeRestartSongButtonElement = document.getElementById("karaoke-restart-song-button");
const timeAttackSetupBackButtonElement = document.getElementById("time-attack-setup-back-button");
const timeAttackStartButtonElement = document.getElementById("time-attack-start-button");
const timeAttackStartErrorElement = document.getElementById("time-attack-start-error");
const timeAttackBestChipElement = document.getElementById("time-attack-best-chip");
const timeAttackResultNewRecordElement = document.getElementById("time-attack-result-new-record");
const timeAttackResultFailStatusElement = document.getElementById("time-attack-result-fail-status");
const timeAttackResultTotalTimeElement = document.getElementById("time-attack-result-total-time");
const timeAttackResultCorrectCountElement = document.getElementById("time-attack-result-correct-count");
const timeAttackResultMissCountElement = document.getElementById("time-attack-result-miss-count");
const timeAttackResultRuleLabelElement = document.getElementById("time-attack-result-rule-label");
const timeAttackResultAverageTimeElement = document.getElementById("time-attack-result-average-time");
const timeAttackResultSpeedProgressElement = document.getElementById("time-attack-result-speed-progress");
const timeAttackResultBestTimeElement = document.getElementById("time-attack-result-best-time");
const timeAttackResultLeaderboardStatusElement = document.getElementById("time-attack-result-leaderboard-status");
const timeAttackResultAchievementListElement = document.getElementById("time-attack-result-achievement-list");
const timeAttackResultAchievementListLinkElement = document.getElementById("time-attack-result-achievement-list-link");
const timeAttackResultRetryButtonElement = document.getElementById("time-attack-result-retry-button");
const timeAttackResultSetupButtonElement = document.getElementById("time-attack-result-setup-button");
const timeAttackResultHomeLinkElement = document.getElementById("time-attack-result-home-link");
const timeAttackResultLeaderboardLinkElement = document.getElementById("time-attack-result-leaderboard-link");
const timeAttackHistoryLinkElement = document.getElementById("time-attack-history-link");
const timeAttackHistoryBackButtonElement = document.getElementById("time-attack-history-back-button");
const timeAttackHistoryEmptyStateElement = document.getElementById("time-attack-history-empty-state");
const timeAttackHistoryListElement = document.getElementById("time-attack-history-list");
const timeAttackHistoryDetailBackButtonElement = document.getElementById("time-attack-history-detail-back-button");
const timeAttackLeaderboardLinkElement = document.getElementById("time-attack-leaderboard-link");
const timeAttackLeaderboardBackButtonElement = document.getElementById("time-attack-leaderboard-back-button");
const timeAttackLeaderboardVariantTabsElement = document.getElementById("time-attack-leaderboard-variant-tabs");
const timeAttackLeaderboardQuestionCountTabsElement = document.getElementById(
  "time-attack-leaderboard-question-count-tabs"
);
const timeAttackLeaderboardCategoryTabsElement = document.getElementById("time-attack-leaderboard-category-tabs");
const timeAttackLeaderboardLoadingElement = document.getElementById("time-attack-leaderboard-loading");
const timeAttackLeaderboardOfflineElement = document.getElementById("time-attack-leaderboard-offline");
const timeAttackLeaderboardEmptyElement = document.getElementById("time-attack-leaderboard-empty");
const timeAttackLeaderboardListElement = document.getElementById("time-attack-leaderboard-list");
const timeAttackLeaderboardMyRecordElement = document.getElementById("time-attack-leaderboard-my-record");
const timeAttackLeaderboardMyRecordTextElement = document.getElementById("time-attack-leaderboard-my-record-text");
const timeAttackLeaderboardAdminDeleteOverlayElement = document.getElementById(
  "time-attack-leaderboard-admin-delete-confirm-modal"
);
const timeAttackLeaderboardAdminDeleteNameElement = document.getElementById("time-attack-leaderboard-admin-delete-name");
const timeAttackLeaderboardAdminDeleteTimeElement = document.getElementById("time-attack-leaderboard-admin-delete-time");
const timeAttackLeaderboardAdminDeleteVariantElement = document.getElementById(
  "time-attack-leaderboard-admin-delete-variant"
);
const timeAttackLeaderboardAdminDeleteQuestionCountElement = document.getElementById(
  "time-attack-leaderboard-admin-delete-question-count"
);
const timeAttackLeaderboardAdminDeleteCategoryElement = document.getElementById(
  "time-attack-leaderboard-admin-delete-category"
);
const timeAttackLeaderboardAdminDeleteCancelButtonElement = document.getElementById(
  "time-attack-leaderboard-admin-delete-cancel-button"
);
const timeAttackLeaderboardAdminDeleteConfirmButtonElement = document.getElementById(
  "time-attack-leaderboard-admin-delete-confirm-button"
);
const randomPlaybackSetupBackButtonElement = document.getElementById("random-playback-setup-back-button");
const randomPlaybackStartButtonElement = document.getElementById("random-playback-start-button");
const randomPlaybackStartErrorElement = document.getElementById("random-playback-start-error");
const randomPlaybackBestChipElement = document.getElementById("random-playback-best-chip");
const randomPlaybackResultNewRecordElement = document.getElementById("random-playback-result-new-record");
const randomPlaybackResultFailStatusElement = document.getElementById("random-playback-result-fail-status");
const randomPlaybackResultTotalTimeElement = document.getElementById("random-playback-result-total-time");
const randomPlaybackResultCorrectCountElement = document.getElementById("random-playback-result-correct-count");
const randomPlaybackResultMissCountElement = document.getElementById("random-playback-result-miss-count");
const randomPlaybackResultSkippedStatusElement = document.getElementById("random-playback-result-skipped-status");
const randomPlaybackResultRuleLabelElement = document.getElementById("random-playback-result-rule-label");
const randomPlaybackResultAverageTimeElement = document.getElementById("random-playback-result-average-time");
const randomPlaybackResultSpeedProgressElement = document.getElementById("random-playback-result-speed-progress");
const randomPlaybackResultBestTimeElement = document.getElementById("random-playback-result-best-time");
const randomPlaybackResultLeaderboardStatusElement = document.getElementById("random-playback-result-leaderboard-status");
const randomPlaybackResultAchievementListElement = document.getElementById("random-playback-result-achievement-list");
const randomPlaybackResultAchievementListLinkElement = document.getElementById(
  "random-playback-result-achievement-list-link"
);
const randomPlaybackResultRetryButtonElement = document.getElementById("random-playback-result-retry-button");
const randomPlaybackResultSetupButtonElement = document.getElementById("random-playback-result-setup-button");
const randomPlaybackResultHomeLinkElement = document.getElementById("random-playback-result-home-link");

// 歌詞クイズモード（1人用MVP）の画面要素一式（2026-08-09新設）。
const lyricsQuizSetupBackButtonElement = document.getElementById("lyrics-quiz-setup-back-button");
const lyricsQuizStartButtonElement = document.getElementById("lyrics-quiz-start-button");
const lyricsQuizStartErrorElement = document.getElementById("lyrics-quiz-start-error");
const lyricsQuizBestChipElement = document.getElementById("lyrics-quiz-best-chip");
const lyricsQuizProgressElement = document.getElementById("lyrics-quiz-progress");
const lyricsQuizElapsedTimeElement = document.getElementById("lyrics-quiz-elapsed-time");
const lyricsQuizHintLevelElement = document.getElementById("lyrics-quiz-hint-level");
const lyricsQuizHintLevelNavElement = document.getElementById("lyrics-quiz-hint-level-nav");
const lyricsQuizHintListElement = document.getElementById("lyrics-quiz-hint-list");
const lyricsQuizNextHintButtonElement = document.getElementById("lyrics-quiz-next-hint-button");
const lyricsQuizSkipButtonElement = document.getElementById("lyrics-quiz-skip-button");
const lyricsQuizAnswerSearchRowElement = document.getElementById("lyrics-quiz-answer-search-row");
const lyricsQuizAnswerSearchInputElement = document.getElementById("lyrics-quiz-answer-search-input");
const lyricsQuizAnswerCountElement = document.getElementById("lyrics-quiz-answer-count");
const lyricsQuizAnswerJumpBarElement = document.getElementById("lyrics-quiz-answer-jump-bar");
const lyricsQuizAnswerListElement = document.getElementById("lyrics-quiz-answer-list");
const lyricsQuizAnswerSectionElement = document.getElementById("lyrics-quiz-answer-section");
const lyricsQuizAnswerRevealElement = document.getElementById("lyrics-quiz-answer-reveal");
const lyricsQuizAnswerRevealStatusElement = document.getElementById("lyrics-quiz-answer-reveal-status");
const lyricsQuizAnswerRevealTitleElement = document.getElementById("lyrics-quiz-answer-reveal-title");
const lyricsQuizAnswerRevealMyAnswerElement = document.getElementById("lyrics-quiz-answer-reveal-my-answer");
const lyricsQuizAnswerRevealMetaElement = document.getElementById("lyrics-quiz-answer-reveal-meta");
const lyricsQuizAnswerRevealHintsElement = document.getElementById("lyrics-quiz-answer-reveal-hints");
const lyricsQuizAnswerRevealNextButtonElement = document.getElementById("lyrics-quiz-answer-reveal-next-button");
const lyricsQuizBackButtonElement = document.getElementById("lyrics-quiz-back-button");
const lyricsQuizBackButtonLabelElement = document.getElementById("lyrics-quiz-back-button-label");
const lyricsQuizQuitConfirmModalElement = document.getElementById("lyrics-quiz-quit-confirm-modal");
const lyricsQuizQuitCancelButtonElement = document.getElementById("lyrics-quiz-quit-cancel-button");
const lyricsQuizQuitRestartButtonElement = document.getElementById("lyrics-quiz-quit-restart-button");
const lyricsQuizQuitConfirmButtonElement = document.getElementById("lyrics-quiz-quit-confirm-button");
const lyricsQuizResultHomeLinkElement = document.getElementById("lyrics-quiz-result-home-link");
const lyricsQuizResultNewRecordElement = document.getElementById("lyrics-quiz-result-new-record");
const lyricsQuizResultCorrectCountElement = document.getElementById("lyrics-quiz-result-correct-count");
const lyricsQuizResultMissCountElement = document.getElementById("lyrics-quiz-result-miss-count");
const lyricsQuizResultTotalElapsedTimeElement = document.getElementById("lyrics-quiz-result-total-elapsed-time");
const lyricsQuizResultTotalHintsUsedElement = document.getElementById("lyrics-quiz-result-total-hints-used");
const lyricsQuizResultAverageHintsUsedElement = document.getElementById("lyrics-quiz-result-average-hints-used");
const lyricsQuizResultFirstHintCorrectCountElement = document.getElementById(
  "lyrics-quiz-result-first-hint-correct-count"
);
const lyricsQuizResultBreakdownListElement = document.getElementById("lyrics-quiz-result-breakdown-list");
const lyricsQuizResultAchievementListElement = document.getElementById("lyrics-quiz-result-achievement-list");
const lyricsQuizResultAchievementListLinkElement = document.getElementById(
  "lyrics-quiz-result-achievement-list-link"
);
const lyricsQuizResultRetryButtonElement = document.getElementById("lyrics-quiz-result-retry-button");
const lyricsQuizResultSetupButtonElement = document.getElementById("lyrics-quiz-result-setup-button");
const lyricsQuizResultSetupButtonLabelElement = document.getElementById("lyrics-quiz-result-setup-button-label");

// 対戦モード（ローカル対戦）の画面要素一式（2026-08-06新設）。
const battleModeSelectBackButtonElement = document.getElementById("battle-mode-select-back-button");
const battleMode1v1ButtonElement = document.getElementById("battle-mode-select-1v1");
const battleMode4pButtonElement = document.getElementById("battle-mode-select-4p");
const battleCreateOrJoinBackButtonElement = document.getElementById("battle-create-or-join-back-button");
const battleCreateOrJoinTitleElement = document.getElementById("battle-create-or-join-title");
const battleCreateButtonElement = document.getElementById("battle-create-button");
const battleJoinButtonElement = document.getElementById("battle-join-button");
const battleSetupBackButtonElement = document.getElementById("battle-setup-back-button");
const battleSetupCreateCodeButtonElement = document.getElementById("battle-setup-create-code-button");
const battleSetupErrorElement = document.getElementById("battle-setup-error");
const battleSetupRuleHintElement = document.getElementById("battle-setup-rule-hint");
const battleSetupPenaltyFieldsetElement = document.getElementById("battle-setup-penalty-fieldset");
const battleCodeShareBackButtonElement = document.getElementById("battle-code-share-back-button");
const battleCodeShareConfigSummaryElement = document.getElementById("battle-code-share-config-summary");
const battleCodeShareValueElement = document.getElementById("battle-code-share-value");
const battleCodeShareStartButtonElement = document.getElementById("battle-code-share-start-button");
const battleJoinBackButtonElement = document.getElementById("battle-join-back-button");
const battleJoinCodeInputElement = document.getElementById("battle-join-code-input");
const battleJoinErrorElement = document.getElementById("battle-join-error");
const battleJoinConfirmButtonElement = document.getElementById("battle-join-confirm-button");
const battleRuleConfirmBackButtonElement = document.getElementById("battle-rule-confirm-back-button");
const battleRuleConfirmConfigSummaryElement = document.getElementById("battle-rule-confirm-config-summary");
const battleRuleConfirmRuleHintElement = document.getElementById("battle-rule-confirm-rule-hint");
const battleRuleConfirmAudioCheckElement = document.getElementById("battle-rule-confirm-audio-check");
const battleRuleConfirmPlayerNameElement = document.getElementById("battle-rule-confirm-player-name");
const battleRuleConfirmStartButtonElement = document.getElementById("battle-rule-confirm-start-button");
const battleResultCollectHomeLinkElement = document.getElementById("battle-result-collect-home-link");
const battleResultCollectProgressElement = document.getElementById("battle-result-collect-progress");
const battleResultCollectListElement = document.getElementById("battle-result-collect-list");
const battleResultCollectAddSectionElement = document.getElementById("battle-result-collect-add-section");
const battleResultCollectNameInputElement = document.getElementById("battle-result-collect-name-input");
const battleResultCollectCodeInputElement = document.getElementById("battle-result-collect-code-input");
const battleResultCollectErrorElement = document.getElementById("battle-result-collect-error");
const battleResultCollectAddButtonElement = document.getElementById("battle-result-collect-add-button");
const battleResultCollectFinishButtonElement = document.getElementById("battle-result-collect-finish-button");
const battleResultCollectMyCodeElement = document.getElementById("battle-result-collect-my-code");
const battleResultRankingConfigSummaryElement = document.getElementById("battle-result-ranking-config-summary");
const battleResultRankingListElement = document.getElementById("battle-result-ranking-list");
const battleResultRankingRuleNoteElement = document.getElementById("battle-result-ranking-rule-note");
const battleResultRankingHomeButtonElement = document.getElementById("battle-result-ranking-home-button");

const onlineBattleEntryBackButtonElement = document.getElementById("online-battle-entry-back-button");
const onlineBattleEntryCreateButtonElement = document.getElementById("online-battle-entry-create-button");
const onlineBattleEntryJoinButtonElement = document.getElementById("online-battle-entry-join-button");
const onlineBattleEntryKickedNoticeElement = document.getElementById("online-battle-entry-kicked-notice");
const onlineBattleEntryLastRoomBannerElement = document.getElementById("online-battle-entry-last-room-banner");
const onlineBattleEntryLastRoomTextElement = document.getElementById("online-battle-entry-last-room-text");
const onlineBattleEntryLastRoomRejoinButtonElement = document.getElementById("online-battle-entry-last-room-rejoin-button");
const onlineBattleEntryLastRoomButtonLabelElement = document.getElementById("online-battle-entry-last-room-button-label");
const onlineBattleEntryLastRoomErrorElement = document.getElementById("online-battle-entry-last-room-error");
const onlineBattleCreateBackButtonElement = document.getElementById("online-battle-create-back-button");
const onlineBattleCreateNameInputElement = document.getElementById("online-battle-create-name-input");
const onlineBattleCreateSubmitButtonElement = document.getElementById("online-battle-create-submit-button");
const onlineBattleCreateErrorElement = document.getElementById("online-battle-create-error");
const onlineBattleJoinBackButtonElement = document.getElementById("online-battle-join-back-button");
const onlineBattleJoinRoomCodeInputElement = document.getElementById("online-battle-join-room-code-input");
const onlineBattleJoinNameInputElement = document.getElementById("online-battle-join-name-input");
const onlineBattleJoinSubmitButtonElement = document.getElementById("online-battle-join-submit-button");
const onlineBattleJoinErrorElement = document.getElementById("online-battle-join-error");
const onlineBattleLobbyLeaveButtonElement = document.getElementById("online-battle-lobby-leave-button");
const onlineBattleLobbyLeaveConfirmModalElement = document.getElementById("online-battle-lobby-leave-confirm-modal");
const onlineBattleLobbyLeaveCancelButtonElement = document.getElementById("online-battle-lobby-leave-cancel-button");
const onlineBattleLobbyLeaveConfirmButtonElement = document.getElementById("online-battle-lobby-leave-confirm-button");
// 【2026-09-05新設・本人指示：ホスト移譲・キックの確認モーダル】
const onlineBattleLobbyTransferHostConfirmModalElement = document.getElementById("online-battle-lobby-transfer-host-confirm-modal");
const onlineBattleLobbyTransferHostConfirmMessageElement = document.getElementById("online-battle-lobby-transfer-host-confirm-message");
const onlineBattleLobbyTransferHostCancelButtonElement = document.getElementById("online-battle-lobby-transfer-host-cancel-button");
const onlineBattleLobbyTransferHostConfirmButtonElement = document.getElementById("online-battle-lobby-transfer-host-confirm-button");
const onlineBattleLobbyKickConfirmModalElement = document.getElementById("online-battle-lobby-kick-confirm-modal");
const onlineBattleLobbyKickConfirmMessageElement = document.getElementById("online-battle-lobby-kick-confirm-message");
const onlineBattleLobbyKickCancelButtonElement = document.getElementById("online-battle-lobby-kick-cancel-button");
const onlineBattleLobbyKickConfirmButtonElement = document.getElementById("online-battle-lobby-kick-confirm-button");
const onlineBattleLobbyGoneNoticeElement = document.getElementById("online-battle-lobby-gone-notice");
const onlineBattleLobbyContentElement = document.getElementById("online-battle-lobby-content");
const onlineBattleLobbyRoomCodeElement = document.getElementById("online-battle-lobby-room-code");
const onlineBattleLobbyPlayerCountElement = document.getElementById("online-battle-lobby-player-count");
const onlineBattleLobbyMaxPlayersElement = document.getElementById("online-battle-lobby-max-players");
const onlineBattleLobbyGameModeElement = document.getElementById("online-battle-lobby-game-mode");
// 【2026-08-30新設→2026-10-01改訂・本人指示】待機中の対戦モード変更UI。折りたたみ式から
// 対戦設定の最上段への常時表示へ変更したため、開閉トグルボタンは廃止した。
const onlineBattleLobbyModeChangeElement = document.getElementById("online-battle-lobby-mode-change");
const onlineBattleLobbyPlayerListElement = document.getElementById("online-battle-lobby-player-list");
const onlineBattleLobbySettingsHostElement = document.getElementById("online-battle-lobby-settings-host");
const onlineBattleLobbySettingsParticipantElement = document.getElementById("online-battle-lobby-settings-participant");
const onlineBattleLobbySettingsSummaryElement = document.getElementById("online-battle-lobby-settings-summary");
const onlineBattleLobbySettingsPenaltyFieldsetElement = document.getElementById("online-battle-lobby-settings-penalty-fieldset");
// 共同選曲セクション（2026-08-27全面刷新：ホスト専用だった選曲UIを、ホスト・参加者
// 共通の「共同選曲」セクションへ置き換えた。js/onlineBattleScreen.js参照）。
const onlineBattleCollabSongSectionElement = document.getElementById("online-battle-collab-song-section");
const onlineBattleCollabChooseSongsButtonElement = document.getElementById("online-battle-collab-choose-songs-button");
const onlineBattleCollabChooseFavoritesButtonElement = document.getElementById("online-battle-collab-choose-favorites-button");
const onlineBattleCollabChoosePlaylistButtonElement = document.getElementById("online-battle-collab-choose-playlist-button");
const onlineBattleCollabMyCountElement = document.getElementById("online-battle-collab-my-count");
const onlineBattleCollabTotalCountElement = document.getElementById("online-battle-collab-total-count");
// 【2026-09-14新設・本人指示：誰がどの曲を選んだか／共有曲一覧を確認できるように】
const onlineBattleCollabDetailsToggleElement = document.getElementById("online-battle-collab-details-toggle");
const onlineBattleCollabDetailsPanelElement = document.getElementById("online-battle-collab-details-panel");
const onlineBattleCollabByPlayerListElement = document.getElementById("online-battle-collab-by-player-list");
const onlineBattleCollabUniqueSongListElement = document.getElementById("online-battle-collab-unique-song-list");
// 参加者全員が実際に利用できる共通曲の数（2026-08-27新設。ホスト・参加者・全gameModeで共有）。
const onlineBattleCommonSongNoticeElement = document.getElementById("online-battle-common-song-notice");
const onlineBattleLobbySettingsChangedNoticeElement = document.getElementById("online-battle-lobby-settings-changed-notice");
const onlineBattleLobbyRematchNoticeElement = document.getElementById("online-battle-lobby-rematch-notice");
// 【再戦準備フェーズ新設・本人指示】
const onlineBattleLobbyRematchCancelledNoticeElement = document.getElementById("online-battle-lobby-rematch-cancelled-notice");
// 【本人指示：「音が出ない」救済ボタン第2段階の再設計（試合全体無効化）】
const onlineBattleLobbyMatchInvalidatedNoticeElement = document.getElementById("online-battle-lobby-match-invalidated-notice");
const onlineBattleLobbyReadyButtonElement = document.getElementById("online-battle-lobby-ready-button");
const onlineBattleLobbyStartButtonElement = document.getElementById("online-battle-lobby-start-button");
const onlineBattleLobbyStartHintElement = document.getElementById("online-battle-lobby-start-hint");
const onlineBattleLobbyStartErrorElement = document.getElementById("online-battle-lobby-start-error");
const onlineBattleCountdownNumberElement = document.getElementById("online-battle-countdown-number");
// 【2026-09-13新設・本人指示：対戦開始前ルール確認画面】
const onlineBattleConfirmRuleExplanationElement = document.getElementById("online-battle-confirm-rule-explanation");
const onlineBattleConfirmPlayerListElement = document.getElementById("online-battle-confirm-player-list");
const onlineBattleConfirmAllDoneNoticeElement = document.getElementById("online-battle-confirm-all-done-notice");
const onlineBattleConfirmToggleButtonElement = document.getElementById("online-battle-confirm-toggle-button");
const onlineBattleConfirmCancelButtonElement = document.getElementById("online-battle-confirm-cancel-button");
// 【再戦準備フェーズ新設・本人指示】
const onlineBattleRematchReadyLeadElement = document.getElementById("online-battle-rematch-ready-lead");
const onlineBattleRematchReadySummaryElement = document.getElementById("online-battle-rematch-ready-summary");
const onlineBattleRematchReadyPlayerListElement = document.getElementById("online-battle-rematch-ready-player-list");
const onlineBattleRematchReadyAllDoneNoticeElement = document.getElementById("online-battle-rematch-ready-all-done-notice");
const onlineBattleRematchReadyToggleButtonElement = document.getElementById("online-battle-rematch-ready-toggle-button");
const onlineBattleQuizProgressStripElement = document.getElementById("online-battle-quiz-progress-strip");
const onlineBattleWaitingLeadTextElement = document.getElementById("online-battle-waiting-lead-text");
const onlineBattleWaitingHostDisconnectNoticeElement = document.getElementById("online-battle-waiting-host-disconnect-notice");
const onlineBattleWaitingSubmitErrorElement = document.getElementById("online-battle-waiting-submit-error");
const onlineBattleWaitingRetryButtonElement = document.getElementById("online-battle-waiting-retry-button");
const onlineBattleWaitingPlayerListElement = document.getElementById("online-battle-waiting-player-list");
const onlineBattleWaitingGameModeElement = document.getElementById("online-battle-waiting-game-mode");
const onlineBattleWaitingFinalizeButtonElement = document.getElementById("online-battle-waiting-finalize-button");
const onlineBattleWaitingFinalizeConfirmModalElement = document.getElementById("online-battle-waiting-finalize-confirm-modal");
const onlineBattleWaitingFinalizeCancelButtonElement = document.getElementById("online-battle-waiting-finalize-cancel-button");
const onlineBattleWaitingFinalizeConfirmButtonElement = document.getElementById("online-battle-waiting-finalize-confirm-button");
const onlineBattleResultConfigSummaryElement = document.getElementById("online-battle-result-config-summary");
const onlineBattleResultListElement = document.getElementById("online-battle-result-list");
const onlineBattleResultRuleNoteElement = document.getElementById("online-battle-result-rule-note");
// 【2026-09-12新設・本人指示：結果画面の問題別結果アコーディオンを完成させる】
const onlineBattleResultQuestionBreakdownSectionElement = document.getElementById("online-battle-result-question-breakdown-section");
const onlineBattleResultQuestionBreakdownElement = document.getElementById("online-battle-result-question-breakdown");
const onlineBattleResultHomeLinkElement = document.getElementById("online-battle-result-home-link");
const onlineBattleResultHostActionsElement = document.getElementById("online-battle-result-host-actions");
const onlineBattleResultRematchButtonElement = document.getElementById("online-battle-result-rematch-button");
// 【2026-09-30新設・本人指示：オンライン対戦総合改修 第2ラウンド23-29章】結果画面の
// 個別「ルーム設定に戻る」・「もう一度」提案への個別対応ボタン群。
// 【2026-10-01改訂・本人指示：結果画面/再戦フロー全面設計】再戦準備専用の別画面を廃止し、
// 結果画面下部に常駐するインライン再戦準備パネルへ置き換えた。
const onlineBattleResultRematchPanelElement = document.getElementById("online-battle-result-rematch-panel");
const onlineBattleResultRematchPanelLeadElement = document.getElementById("online-battle-result-rematch-panel-lead");
const onlineBattleResultRematchSummaryElement = document.getElementById("online-battle-result-rematch-summary");
const onlineBattleResultRematchPlayerListElement = document.getElementById("online-battle-result-rematch-player-list");
const onlineBattleResultRematchAllDoneNoticeElement = document.getElementById("online-battle-result-rematch-all-done-notice");
const onlineBattleResultRematchToggleButtonElement = document.getElementById("online-battle-result-rematch-toggle-button");
const onlineBattleResultReturnPanelElement = document.getElementById("online-battle-result-return-panel");
const onlineBattleResultReturnStatusListElement = document.getElementById("online-battle-result-return-status-list");
const onlineBattleResultReturnButtonElement = document.getElementById("online-battle-result-return-button");
// 【2026-09-07新設、本人指示：ゲスト結果画面】
const onlineBattleResultGuestActionsElement = document.getElementById("online-battle-result-guest-actions");
const onlineBattleResultLeaveButtonElement = document.getElementById("online-battle-result-leave-button");
// 【2026-09-07新設・本人指示：ルーム参加者プロフィール】ロビーで参加者名をタップして
// 見る簡易プロフィールモーダル（js/onlineBattleScreen.js制御。全モードのロビーで共有）。
// 【2026-09-09新設・本人指示：ロビー専用の詳細説明書】
const onlineBattleLobbyHelpButtonElement = document.getElementById("online-battle-lobby-help-button");
// 【2026-11-XX新設・本人指示：ルーム招待】
const onlineBattleLobbyInviteButtonElement = document.getElementById("online-battle-lobby-invite-button");
const roomInvitePickerModalElement = document.getElementById("room-invite-picker-modal");
const roomInvitePickerCloseButtonElement = document.getElementById("room-invite-picker-close-button");
const roomInvitePickerListElement = document.getElementById("room-invite-picker-list");
const roomInvitePickerLoadingElement = document.getElementById("room-invite-picker-loading");
const roomInvitePickerEmptyElement = document.getElementById("room-invite-picker-empty");
const roomInviteBannerElement = document.getElementById("room-invite-banner");
const roomInviteBannerTextElement = document.getElementById("room-invite-banner-text");
const roomInviteBannerMoreLabelElement = document.getElementById("room-invite-banner-more-label");
const roomInviteBannerErrorElement = document.getElementById("room-invite-banner-error");
const roomInviteBannerAcceptButtonElement = document.getElementById("room-invite-banner-accept-button");
const roomInviteBannerDeclineButtonElement = document.getElementById("room-invite-banner-decline-button");
const roomInviteBannerLaterButtonElement = document.getElementById("room-invite-banner-later-button");
const roomInviteBannerReminderElement = document.getElementById("room-invite-banner-reminder");
// 【2026-11-XX追加・本人の実機テスト指摘：招待通知の二段階UI】
const roomInviteCompactElement = document.getElementById("room-invite-compact");
const roomInviteCompactTextElement = document.getElementById("room-invite-compact-text");
const roomInviteCompactConfirmButtonElement = document.getElementById("room-invite-compact-confirm-button");
// 【2026-11-XX新設・本人指示：「一緒に遊ぶ」】受信バナー・送信者側の待機カード・
// 送信先切り替え確認モーダルの要素参照（js/playInviteUi.js参照）。
// 【2026-11-XX追加・本人の実機テスト指摘：招待通知の二段階UI】コンパクト通知・
// 後から参加希望の待機表示・相手からの通知トーストの要素参照。
const playInviteCompactElement = document.getElementById("play-invite-compact");
const playInviteCompactTextElement = document.getElementById("play-invite-compact-text");
const playInviteCompactConfirmButtonElement = document.getElementById("play-invite-compact-confirm-button");
const playInviteJoinRequestStatusElement = document.getElementById("play-invite-join-request-status");
const playInviteJoinRequestTextElement = document.getElementById("play-invite-join-request-text");
const playInviteJoinRequestCancelButtonElement = document.getElementById("play-invite-join-request-cancel-button");
const playInviteIncomingFlashElement = document.getElementById("play-invite-incoming-flash");
const playInviteBannerElement = document.getElementById("play-invite-banner");
const playInviteBannerTextElement = document.getElementById("play-invite-banner-text");
const playInviteBannerMoreLabelElement = document.getElementById("play-invite-banner-more-label");
const playInviteBannerErrorElement = document.getElementById("play-invite-banner-error");
const playInviteBannerWaitingElement = document.getElementById("play-invite-banner-waiting");
const playInviteBannerActionsElement = document.getElementById("play-invite-banner-actions");
const playInviteBannerAcceptButtonElement = document.getElementById("play-invite-banner-accept-button");
const playInviteBannerDeclineButtonElement = document.getElementById("play-invite-banner-decline-button");
const playInviteBannerLaterButtonElement = document.getElementById("play-invite-banner-later-button");
const playInviteBannerReminderElement = document.getElementById("play-invite-banner-reminder");
const playInviteOutgoingCardElement = document.getElementById("play-invite-outgoing-card");
const playInviteOutgoingTextElement = document.getElementById("play-invite-outgoing-text");
const playInviteOutgoingCancelButtonElement = document.getElementById("play-invite-outgoing-cancel-button");
// 【2026-11-XX追加・本人指示：あとで→後から参加フロー】送信者側の再承認プロンプト用。
const playInviteOutgoingDeclineRequestButtonElement = document.getElementById("play-invite-outgoing-decline-request-button");
const playInviteOutgoingApproveRequestButtonElement = document.getElementById("play-invite-outgoing-approve-request-button");
const playInviteSwitchConfirmModalElement = document.getElementById("play-invite-switch-confirm-modal");
const playInviteSwitchConfirmTextElement = document.getElementById("play-invite-switch-confirm-text");
const playInviteSwitchConfirmCancelButtonElement = document.getElementById("play-invite-switch-confirm-cancel-button");
const playInviteSwitchConfirmOkButtonElement = document.getElementById("play-invite-switch-confirm-ok-button");
const playInviteFlowErrorElement = document.getElementById("play-invite-flow-error");
const onlineBattleLobbyHelpModalElement = document.getElementById("online-battle-lobby-help-modal");
const onlineBattleLobbyHelpCloseElement = document.getElementById("online-battle-lobby-help-close");
const onlineBattleLobbyHelpCurrentSettingsElement = document.getElementById("online-battle-lobby-help-current-settings");
const onlineBattleLobbyHelpModeListElement = document.getElementById("online-battle-lobby-help-mode-list");
const onlineLobbyProfileModalElement = document.getElementById("online-lobby-profile-modal");
const onlineLobbyProfileCloseElement = document.getElementById("online-lobby-profile-close");
const onlineLobbyProfileSwatchElement = document.getElementById("online-lobby-profile-swatch");
const onlineLobbyProfileNameElement = document.getElementById("online-lobby-profile-name");
const onlineLobbyProfileOshiElement = document.getElementById("online-lobby-profile-oshi");
const onlineLobbyProfileLoadingElement = document.getElementById("online-lobby-profile-loading");
const onlineLobbyProfileUnavailableElement = document.getElementById("online-lobby-profile-unavailable");
const onlineLobbyProfileBodyElement = document.getElementById("online-lobby-profile-body");
const onlineLobbyProfileAchievementCountElement = document.getElementById("online-lobby-profile-achievement-count");
const onlineLobbyProfileSummaryElement = document.getElementById("online-lobby-profile-summary");
// 【2026-09-13新設・本人指示11：ロビー参加者プロフィールに獲得称号の詳細を追加】
const onlineLobbyProfileAllToggleElement = document.getElementById("online-lobby-profile-all-toggle");
const onlineLobbyProfileAchievementsElement = document.getElementById("online-lobby-profile-achievements");
// 【2026-09-05新設、本人指示：対戦中にルーム設定へ戻る機能】複数の対戦画面で共有する、
// 「ルーム設定へ戻る」の確認モーダル（js/onlineBattleLobbyReturnPrompt.js参照）。
const onlineBattleReturnToLobbyModalElement = document.getElementById("online-battle-return-to-lobby-confirm-modal");
const onlineBattleReturnToLobbyCancelButtonElement = document.getElementById("online-battle-return-to-lobby-cancel-button");
const onlineBattleReturnToLobbyConfirmButtonElement = document.getElementById("online-battle-return-to-lobby-confirm-button");
// 【2026-09-14新設、本人指示：対戦中のゲストが自分だけ途中離脱する】複数の対戦画面で
// 共有する、ゲスト専用「この試合から途中離脱してルーム設定へ戻る」の確認モーダル
// （js/onlineBattleLeaveMatchPrompt.js参照）。上のホスト専用モーダルとは意味・DOMともに別。
const onlineBattleLeaveMatchModalElement = document.getElementById("online-battle-leave-match-confirm-modal");
const onlineBattleLeaveMatchCancelButtonElement = document.getElementById("online-battle-leave-match-cancel-button");
const onlineBattleLeaveMatchConfirmButtonElement = document.getElementById("online-battle-leave-match-confirm-button");
// 【2026-09-15新設、本人指示：ゲスト側の退出操作にも必ず確認ダイアログ】結果画面の
// 「ルームから退出」用の確認モーダル（js/onlineBattleResultLeavePrompt.js参照）。
const onlineBattleResultLeaveModalElement = document.getElementById("online-battle-result-leave-confirm-modal");
const onlineBattleResultLeaveCancelButtonElement = document.getElementById("online-battle-result-leave-cancel-button");
const onlineBattleResultLeaveConfirmButtonElement = document.getElementById("online-battle-result-leave-confirm-button");
// 【2026-09-30新設・本人指示：オンライン対戦総合改修 第3ラウンド】結果画面の
// 「⌂ ホームへ戻る」用の確認モーダル（js/onlineBattleResultHomePrompt.js参照）。
const onlineBattleResultHomeConfirmModalElement = document.getElementById("online-battle-result-home-confirm-modal");
const onlineBattleResultHomeCancelButtonElement = document.getElementById("online-battle-result-home-cancel-button");
const onlineBattleResultHomeConfirmButtonElement = document.getElementById("online-battle-result-home-confirm-button");
// 【2026-09-06新設、本人指示：実機フィードバック②】回答確認モーダル。
const answerConfirmModalElement = document.getElementById("answer-confirm-modal");
const answerConfirmSongTitleElement = document.getElementById("answer-confirm-modal-song-title");
const answerConfirmConfirmButtonElement = document.getElementById("answer-confirm-confirm-button");
const answerConfirmCancelButtonElement = document.getElementById("answer-confirm-cancel-button");
const onlineBattleQuizBackToLobbyButtonElement = document.getElementById("online-battle-quiz-back-to-lobby-button");
// 【2026-09-14新設、本人指示】ゲスト専用「この試合だけ抜ける」（4画面分）。
const onlineBattleQuizLeaveMatchButtonElement = document.getElementById("online-battle-quiz-leave-match-button");
// 【2026-08-30新設、本人指示：観戦機能】
const onlineBattleSpectatorLeaveButtonElement = document.getElementById("online-battle-spectator-leave-button");
const onlineBattleSpectatorGameModeElement = document.getElementById("online-battle-spectator-game-mode");
const onlineBattleSpectatorPlayerCountElement = document.getElementById("online-battle-spectator-player-count");
const onlineBattleSpectatorPlayerListElement = document.getElementById("online-battle-spectator-player-list");

// オンライン対戦：一瞬バトル専用（2026-08-30新設、本人指示：19-3章）。
const onlineInstantBattleLobbySettingsHostElement = document.getElementById("online-battle-lobby-settings-host-instant");
const onlineInstantBattleLobbySettingsParticipantElement = document.getElementById("online-battle-lobby-settings-participant-instant");
const onlineInstantBattleSettingsSummaryElement = document.getElementById("online-instant-battle-settings-summary");
const onlineInstantBattleSettingsErrorElement = document.getElementById("online-instant-battle-settings-error");
const onlineInstantBattleQuitButtonElement = document.getElementById("online-instant-battle-quit-button");
const onlineInstantBattleBackToLobbyButtonElement = document.getElementById("online-instant-battle-back-to-lobby-button");
const onlineInstantBattleLeaveMatchButtonElement = document.getElementById("online-instant-battle-leave-match-button");
const onlineInstantBattleAudioTroubleButtonElement = document.getElementById("online-instant-battle-audio-trouble-button");
const onlineInstantBattleAudioTroubleNoticeElement = document.getElementById("online-instant-battle-audio-trouble-notice");
const onlineInstantBattleProgressElement = document.getElementById("online-instant-battle-progress");
const onlineInstantBattleErrorElement = document.getElementById("online-instant-battle-error");
const onlineInstantBattleCountdownElement = document.getElementById("online-instant-battle-countdown");
const onlineInstantBattleCountdownNumberElement = document.getElementById("online-instant-battle-countdown-number");
const onlineInstantBattleReplayButtonElement = document.getElementById("online-instant-battle-replay-button");
const onlineInstantBattleRankHintElement = document.getElementById("online-instant-battle-rank-hint");
const onlineInstantBattleAnswerSectionElement = document.getElementById("online-instant-battle-answer-section");
const onlineInstantBattleAnswerSearchRowElement = document.getElementById("online-instant-battle-answer-search-row");
const onlineInstantBattleAnswerSearchInputElement = document.getElementById("online-instant-battle-answer-search-input");
const onlineInstantBattleAnswerCountElement = document.getElementById("online-instant-battle-answer-count");
const onlineInstantBattleAnswerJumpBarElement = document.getElementById("online-instant-battle-answer-jump-bar");
const onlineInstantBattleAnswerListElement = document.getElementById("online-instant-battle-answer-list");
const onlineInstantBattleUnknownButtonElement = document.getElementById("online-instant-battle-unknown-button");
const onlineInstantBattleIdleNoticeElement = document.getElementById("online-instant-battle-idle-notice");
const onlineInstantBattleWaitingSectionElement = document.getElementById("online-instant-battle-waiting-section");
const onlineInstantBattleAnswerStatusListElement = document.getElementById("online-instant-battle-answer-status-list");
const onlineInstantBattleRevealSectionElement = document.getElementById("online-instant-battle-reveal-section");
const onlineInstantBattleRevealOutcomeBadgeElement = document.getElementById("online-instant-battle-reveal-outcome-badge");
const onlineInstantBattleRevealCorrectSongElement = document.getElementById("online-instant-battle-reveal-correct-song");
const onlineInstantBattleRevealAudioFailureNoticeElement = document.getElementById("online-instant-battle-reveal-audio-failure-notice");
const onlineInstantBattleRevealPlayerListElement = document.getElementById("online-instant-battle-reveal-player-list");
const onlineInstantBattleQuitConfirmModalElement = document.getElementById("online-instant-battle-quit-confirm-modal");
const onlineInstantBattleQuitCancelButtonElement = document.getElementById("online-instant-battle-quit-cancel-button");
const onlineInstantBattleQuitConfirmButtonElement = document.getElementById("online-instant-battle-quit-confirm-button");
const onlineInstantBattleResultHomeLinkElement = document.getElementById("online-instant-battle-result-home-link");
const onlineInstantBattleResultAudioFailureNoticeElement = document.getElementById("online-instant-battle-result-audio-failure-notice");
const onlineInstantBattleResultNormalElement = document.getElementById("online-instant-battle-result-normal");
const onlineInstantBattleResultListElement = document.getElementById("online-instant-battle-result-list");
const onlineInstantBattleResultRuleNoteElement = document.getElementById("online-instant-battle-result-rule-note");
const onlineInstantBattleResultQuestionBreakdownSectionElement = document.getElementById("online-instant-battle-result-question-breakdown-section");
const onlineInstantBattleResultQuestionBreakdownElement = document.getElementById("online-instant-battle-result-question-breakdown");
const onlineInstantBattleResultHostActionsElement = document.getElementById("online-instant-battle-result-host-actions");
const onlineInstantBattleResultGuestActionsElement = document.getElementById("online-instant-battle-result-guest-actions");
const onlineInstantBattleResultLeaveButtonElement = document.getElementById("online-instant-battle-result-leave-button");
const onlineInstantBattleResultRematchButtonElement = document.getElementById("online-instant-battle-result-rematch-button");
// 【2026-09-30新設・本人指示：オンライン対戦総合改修 第3ラウンド】旧back-to-lobby-buttonは
// index.html側で個別操作パネル（online-instant-battle-result-return-panel）へ置き換えた。
const onlineInstantBattleResultRematchPanelElement = document.getElementById("online-instant-battle-result-rematch-panel");
const onlineInstantBattleResultRematchPanelLeadElement = document.getElementById("online-instant-battle-result-rematch-panel-lead");
const onlineInstantBattleResultRematchPlayerListElement = document.getElementById("online-instant-battle-result-rematch-player-list");
const onlineInstantBattleResultRematchAllDoneNoticeElement = document.getElementById("online-instant-battle-result-rematch-all-done-notice");
const onlineInstantBattleResultRematchToggleButtonElement = document.getElementById("online-instant-battle-result-rematch-toggle-button");
const onlineInstantBattleResultReturnPanelElement = document.getElementById("online-instant-battle-result-return-panel");
const onlineInstantBattleResultReturnStatusListElement = document.getElementById("online-instant-battle-result-return-status-list");
const onlineInstantBattleResultReturnButtonElement = document.getElementById("online-instant-battle-result-return-button");

// オンライン対戦：一瞬協力専用（2026-08-31新設、本人指示：19-3章）。
const onlineInstantCoopLobbySettingsHostElement = document.getElementById("online-battle-lobby-settings-host-coop");
const onlineInstantCoopLobbySettingsParticipantElement = document.getElementById("online-battle-lobby-settings-participant-coop");
const onlineInstantCoopSettingsSummaryElement = document.getElementById("online-instant-coop-settings-summary");
const onlineInstantCoopSettingsErrorElement = document.getElementById("online-instant-coop-settings-error");
const onlineInstantCoopQuitButtonElement = document.getElementById("online-instant-coop-battle-quit-button");
const onlineInstantCoopBackToLobbyButtonElement = document.getElementById("online-instant-coop-battle-back-to-lobby-button");
const onlineInstantCoopLeaveMatchButtonElement = document.getElementById("online-instant-coop-battle-leave-match-button");
const onlineInstantCoopAudioTroubleButtonElement = document.getElementById("online-instant-coop-battle-audio-trouble-button");
const onlineInstantCoopAudioTroubleNoticeElement = document.getElementById("online-instant-coop-battle-audio-trouble-notice");
const onlineInstantCoopProgressElement = document.getElementById("online-instant-coop-battle-progress");
const onlineInstantCoopErrorElement = document.getElementById("online-instant-coop-battle-error");
// 【2026-11-XX追加・実機バグ調査：一瞬協力にカウントダウンが無かった不具合】
const onlineInstantCoopCountdownElement = document.getElementById("online-instant-coop-battle-countdown");
const onlineInstantCoopCountdownNumberElement = document.getElementById("online-instant-coop-battle-countdown-number");
const onlineInstantCoopReplayButtonElement = document.getElementById("online-instant-coop-battle-replay-button");
const onlineInstantCoopAnswerSectionElement = document.getElementById("online-instant-coop-battle-answer-section");
const onlineInstantCoopAnswerSearchRowElement = document.getElementById("online-instant-coop-battle-answer-search-row");
const onlineInstantCoopAnswerSearchInputElement = document.getElementById("online-instant-coop-battle-answer-search-input");
const onlineInstantCoopAnswerCountElement = document.getElementById("online-instant-coop-battle-answer-count");
const onlineInstantCoopAnswerJumpBarElement = document.getElementById("online-instant-coop-battle-answer-jump-bar");
const onlineInstantCoopAnswerListElement = document.getElementById("online-instant-coop-battle-answer-list");
const onlineInstantCoopUnknownButtonElement = document.getElementById("online-instant-coop-battle-unknown-button");
const onlineInstantCoopIdleNoticeElement = document.getElementById("online-instant-coop-battle-idle-notice");
const onlineInstantCoopWaitingNoticeElement = document.getElementById("online-instant-coop-battle-waiting-notice");
const onlineInstantCoopAnswerStatusListElement = document.getElementById("online-instant-coop-battle-answer-status-list");
const onlineInstantCoopRevealSectionElement = document.getElementById("online-instant-coop-battle-reveal-section");
const onlineInstantCoopRevealOutcomeBadgeElement = document.getElementById("online-instant-coop-battle-reveal-outcome-badge");
const onlineInstantCoopRevealCorrectSongElement = document.getElementById("online-instant-coop-battle-reveal-correct-song");
const onlineInstantCoopRevealTeamAnswerElement = document.getElementById("online-instant-coop-battle-reveal-team-answer");
const onlineInstantCoopRevealTieBreakNoticeElement = document.getElementById("online-instant-coop-battle-reveal-tiebreak-notice");
const onlineInstantCoopRevealDecisionReasonElement = document.getElementById("online-instant-coop-battle-reveal-decision-reason");
const onlineInstantCoopRevealVoteListElement = document.getElementById("online-instant-coop-battle-reveal-vote-list");
const onlineInstantCoopQuitConfirmModalElement = document.getElementById("online-instant-coop-battle-quit-confirm-modal");
const onlineInstantCoopQuitCancelButtonElement = document.getElementById("online-instant-coop-battle-quit-cancel-button");
const onlineInstantCoopQuitConfirmButtonElement = document.getElementById("online-instant-coop-battle-quit-confirm-button");
const onlineInstantCoopResultHomeLinkElement = document.getElementById("online-instant-coop-battle-result-home-link");
const onlineInstantCoopResultHostActionsElement = document.getElementById("online-instant-coop-battle-result-host-actions");
const onlineInstantCoopResultGuestActionsElement = document.getElementById("online-instant-coop-battle-result-guest-actions");
const onlineInstantCoopResultLeaveButtonElement = document.getElementById("online-instant-coop-battle-result-leave-button");
// 【2026-09-30新設・本人指示：オンライン対戦総合改修 第3ラウンド】旧back-to-lobby-buttonは
// index.html側で個別操作パネル（online-instant-coop-battle-result-return-panel）へ置き換えた。
const onlineInstantCoopResultRematchPanelElement = document.getElementById("online-instant-coop-battle-result-rematch-panel");
const onlineInstantCoopResultRematchPanelLeadElement = document.getElementById("online-instant-coop-battle-result-rematch-panel-lead");
const onlineInstantCoopResultRematchPlayerListElement = document.getElementById("online-instant-coop-battle-result-rematch-player-list");
const onlineInstantCoopResultRematchAllDoneNoticeElement = document.getElementById("online-instant-coop-battle-result-rematch-all-done-notice");
const onlineInstantCoopResultRematchToggleButtonElement = document.getElementById("online-instant-coop-battle-result-rematch-toggle-button");
const onlineInstantCoopResultReturnPanelElement = document.getElementById("online-instant-coop-battle-result-return-panel");
const onlineInstantCoopResultReturnStatusListElement = document.getElementById("online-instant-coop-battle-result-return-status-list");
const onlineInstantCoopResultReturnButtonElement = document.getElementById("online-instant-coop-battle-result-return-button");
const onlineInstantCoopResultCorrectCountElement = document.getElementById("online-instant-coop-battle-result-correct-count");
// 【2026-09-05新設・本人指示：実機フィードバックによる結果画面改善】今回のMVP（正解選択数が
// 最も多かったプレイヤー、同率は全員表示）の要素参照。
const onlineInstantCoopResultMvpNamesElement = document.getElementById("online-instant-coop-battle-result-mvp-names");
const onlineInstantCoopResultMvpDetailElement = document.getElementById("online-instant-coop-battle-result-mvp-detail");
const onlineInstantCoopResultAudioFailureNoticeElement = document.getElementById("online-instant-coop-battle-result-audio-failure-notice");
const onlineInstantCoopResultNormalElement = document.getElementById("online-instant-coop-battle-result-normal");
const onlineInstantCoopResultMemberListElement = document.getElementById("online-instant-coop-battle-result-member-list");
// 【2026-09-12新設・本人指示：結果画面の問題別結果アコーディオンを完成させる】
const onlineInstantCoopResultQuestionBreakdownSectionElement = document.getElementById("online-instant-coop-battle-result-question-breakdown-section");
const onlineInstantCoopResultQuestionBreakdownElement = document.getElementById("online-instant-coop-battle-result-question-breakdown");
const onlineInstantCoopResultRematchButtonElement = document.getElementById("online-instant-coop-battle-result-rematch-button");

// オンライン対戦：出題する曲を選ぶ画面（2026-08-08新設）。イントロ対戦・ランダム再生対戦・
// 歌詞クイズ対戦の3つで共通利用する。
const onlineBattleSongPickerBackButtonElement = document.getElementById("online-battle-song-picker-back-button");
const onlineBattleSongPickerSelectedCountValueElement = document.getElementById("online-battle-song-picker-selected-count-value");
// 【2026-09-15新設・本人指示：画面を開いたままリアルタイム同期】
const onlineBattleSongPickerLiveSummaryElement = document.getElementById("online-battle-song-picker-live-summary");
const onlineBattleSongPickerSelectAllButtonElement = document.getElementById("online-battle-song-picker-select-all-button");
const onlineBattleSongPickerDeselectAllButtonElement = document.getElementById("online-battle-song-picker-deselect-all-button");
const onlineBattleSongPickerSearchInputElement = document.getElementById("online-battle-song-picker-search-input");
const onlineBattleSongPickerSearchClearButtonElement = document.getElementById("online-battle-song-picker-search-clear-button");
const onlineBattleSongPickerSelectedOnlyCheckboxElement = document.getElementById("online-battle-song-picker-selected-only-checkbox");
const onlineBattleSongPickerGroupsElement = document.getElementById("online-battle-song-picker-groups");
const onlineBattleSongPickerNoResultsNoticeElement = document.getElementById("online-battle-song-picker-no-results-notice");
const onlineBattleSongPickerMinNoticeElement = document.getElementById("online-battle-song-picker-min-notice");
const onlineBattleSongPickerConfirmButtonElement = document.getElementById("online-battle-song-picker-confirm-button");
const onlineBattleSongPickerStickyBarElement = document.getElementById("online-battle-song-picker-sticky-bar");
const onlineBattleSongPickerReviewPanelElement = document.getElementById("online-battle-song-picker-review-panel");
const onlineBattleSongPickerReviewChipsElement = document.getElementById("online-battle-song-picker-review-chips");
const onlineBattleSongPickerStickyToggleElement = document.getElementById("online-battle-song-picker-sticky-toggle");
const onlineBattleSongPickerStickyCountValueElement = document.getElementById("online-battle-song-picker-sticky-count");
const onlineBattleSongPickerStickyConfirmButtonElement = document.getElementById("online-battle-song-picker-sticky-confirm-button");

// オンライン対戦：歌詞クイズ専用（Phase6新設）。
const onlineLyricsBattleLobbySettingsHostElement = document.getElementById("online-battle-lobby-settings-host-lyrics");
const onlineLyricsBattleLobbySettingsParticipantElement = document.getElementById("online-battle-lobby-settings-participant-lyrics");
const onlineLyricsBattleRuleOptionsElement = document.getElementById("online-lyrics-battle-rule-options");
const onlineLyricsBattlePoolSizeOptionsElement = document.getElementById("online-lyrics-battle-pool-size-options");
const onlineLyricsBattleSettingsFormElement = document.getElementById("online-lyrics-battle-settings-form");
const onlineLyricsBattleSettingsSummaryElement = document.getElementById("online-lyrics-battle-settings-summary");
const onlineLyricsBattleSettingsRuleDescriptionElement = document.getElementById("online-lyrics-battle-settings-rule-description");
// 共同選曲セクション（2026-08-27全面刷新、js/onlineLyricsQuizBattleScreen.js参照）。
const onlineLyricsBattleCollabSongSectionElement = document.getElementById("online-lyrics-battle-collab-song-section");
const onlineLyricsBattleCollabChooseSongsButtonElement = document.getElementById("online-lyrics-battle-collab-choose-songs-button");
const onlineLyricsBattleCollabChooseFavoritesButtonElement = document.getElementById("online-lyrics-battle-collab-choose-favorites-button");
const onlineLyricsBattleCollabChoosePlaylistButtonElement = document.getElementById("online-lyrics-battle-collab-choose-playlist-button");
const onlineLyricsBattleCollabMyCountElement = document.getElementById("online-lyrics-battle-collab-my-count");
const onlineLyricsBattleCollabTotalCountElement = document.getElementById("online-lyrics-battle-collab-total-count");
// 【2026-09-14新設・本人指示：誰がどの曲を選んだか／共有曲一覧を確認できるように】
const onlineLyricsBattleCollabDetailsToggleElement = document.getElementById("online-lyrics-battle-collab-details-toggle");
const onlineLyricsBattleCollabDetailsPanelElement = document.getElementById("online-lyrics-battle-collab-details-panel");
const onlineLyricsBattleCollabByPlayerListElement = document.getElementById("online-lyrics-battle-collab-by-player-list");
const onlineLyricsBattleCollabUniqueSongListElement = document.getElementById("online-lyrics-battle-collab-unique-song-list");
const onlineLyricsBattleSettingsErrorElement = document.getElementById("online-lyrics-battle-settings-error");
const onlineLyricsBattleReadinessStatusElement = document.getElementById("online-lyrics-battle-readiness-status");
const onlineLyricsBattleOwnMissingElement = document.getElementById("online-lyrics-battle-own-missing");
const onlineLyricsBattleQuitButtonElement = document.getElementById("online-lyrics-battle-quit-button");
const onlineLyricsBattleBackToLobbyButtonElement = document.getElementById("online-lyrics-battle-back-to-lobby-button");
const onlineLyricsBattleLeaveMatchButtonElement = document.getElementById("online-lyrics-battle-leave-match-button");
const onlineLyricsBattleProgressElement = document.getElementById("online-lyrics-battle-progress");
const onlineLyricsBattleRuleBadgeElement = document.getElementById("online-lyrics-battle-rule-badge");
// 【2026-09-01新設・本人指示：ライブスコアボード】
const onlineLyricsBattleScoreboardElement = document.getElementById("online-lyrics-battle-scoreboard");
const onlineLyricsBattleScoreboardSummaryHintElement = document.getElementById("online-lyrics-battle-scoreboard-summary-hint");
const onlineLyricsBattleMyRankElement = document.getElementById("online-lyrics-battle-my-rank");
const onlineLyricsBattleScoreboardListElement = document.getElementById("online-lyrics-battle-scoreboard-list");
const onlineLyricsBattleHudElement = document.getElementById("online-lyrics-battle-hud");
const onlineLyricsBattleHintLevelElement = document.getElementById("online-lyrics-battle-hint-level");
const onlineLyricsBattleHintLinesElement = document.getElementById("online-lyrics-battle-hint-lines");
// 【2026-08-31新設、本人指示：歌詞クイズ3ルール全面改修】手動ヒント開放・わからないボタン。
const onlineLyricsBattleHintActionsElement = document.getElementById("online-lyrics-battle-hint-actions");
// 【2026-08-31新設】30・50・全曲プールの検索欄・50音ジャンプバー。
const onlineLyricsBattleAnswerSearchRowElement = document.getElementById("online-lyrics-battle-answer-search-row");
const onlineLyricsBattleAnswerSearchInputElement = document.getElementById("online-lyrics-battle-answer-search-input");
const onlineLyricsBattleAnswerCountElement = document.getElementById("online-lyrics-battle-answer-count");
const onlineLyricsBattleAnswerJumpBarElement = document.getElementById("online-lyrics-battle-answer-jump-bar");
const onlineLyricsBattleAnswerChoicesElement = document.getElementById("online-lyrics-battle-answer-choices");
// 【2026-09-06新設、本人指示：3分無操作の放置救済】ホストにだけ見える通知。
const onlineLyricsBattleIdleNoticeElement = document.getElementById("online-lyrics-battle-idle-notice");
const onlineLyricsBattleStatusMessageElement = document.getElementById("online-lyrics-battle-status-message");
const onlineLyricsBattleErrorElement = document.getElementById("online-lyrics-battle-error");
// 【2026-09-03新設、本人指摘：正解発表の強化】
const onlineLyricsBattleAnswerRevealElement = document.getElementById("online-lyrics-battle-answer-reveal");
const onlineLyricsBattleAnswerRevealStatusElement = document.getElementById("online-lyrics-battle-answer-reveal-status");
const onlineLyricsBattleAnswerRevealTitleElement = document.getElementById("online-lyrics-battle-answer-reveal-title");
const onlineLyricsBattleAnswerRevealMyAnswerElement = document.getElementById("online-lyrics-battle-answer-reveal-my-answer");
const onlineLyricsBattleAnswerRevealMetaElement = document.getElementById("online-lyrics-battle-answer-reveal-meta");
const onlineLyricsBattleQuitConfirmModalElement = document.getElementById("online-lyrics-battle-quit-confirm-modal");
const onlineLyricsBattleQuitCancelButtonElement = document.getElementById("online-lyrics-battle-quit-cancel-button");
const onlineLyricsBattleQuitConfirmButtonElement = document.getElementById("online-lyrics-battle-quit-confirm-button");
const onlineLyricsBattleResultHomeLinkElement = document.getElementById("online-lyrics-battle-result-home-link");
const onlineLyricsBattleResultHostActionsElement = document.getElementById("online-lyrics-battle-result-host-actions");
const onlineLyricsBattleResultGuestActionsElement = document.getElementById("online-lyrics-battle-result-guest-actions");
const onlineLyricsBattleResultLeaveButtonElement = document.getElementById("online-lyrics-battle-result-leave-button");
const onlineLyricsBattleResultRuleNoteElement = document.getElementById("online-lyrics-battle-result-rule-note");
const onlineLyricsBattleResultTableElement = document.getElementById("online-lyrics-battle-result-table");
// 【2026-09-12新設・本人指示：結果画面の問題別結果アコーディオンを完成させる】
const onlineLyricsBattleResultQuestionBreakdownSectionElement = document.getElementById("online-lyrics-battle-result-question-breakdown-section");
const onlineLyricsBattleResultQuestionBreakdownElement = document.getElementById("online-lyrics-battle-result-question-breakdown");
const onlineLyricsBattleResultRematchButtonElement = document.getElementById("online-lyrics-battle-result-rematch-button");
// 【2026-09-30新設・本人指示：オンライン対戦総合改修 第3ラウンド】結果画面の個別
// 「ルーム設定に戻る」・「もう一度」提案への個別対応ボタン群。
// 【2026-10-01改訂・本人指示：結果画面/再戦フロー全面設計】結果画面下部に常駐する
// インライン再戦準備パネル（別画面への遷移は行わない）。
const onlineLyricsBattleResultRematchPanelElement = document.getElementById("online-lyrics-battle-result-rematch-panel");
const onlineLyricsBattleResultRematchPanelLeadElement = document.getElementById("online-lyrics-battle-result-rematch-panel-lead");
const onlineLyricsBattleResultRematchPlayerListElement = document.getElementById("online-lyrics-battle-result-rematch-player-list");
const onlineLyricsBattleResultRematchAllDoneNoticeElement = document.getElementById("online-lyrics-battle-result-rematch-all-done-notice");
const onlineLyricsBattleResultRematchToggleButtonElement = document.getElementById("online-lyrics-battle-result-rematch-toggle-button");
const onlineLyricsBattleResultReturnPanelElement = document.getElementById("online-lyrics-battle-result-return-panel");
const onlineLyricsBattleResultReturnStatusListElement = document.getElementById("online-lyrics-battle-result-return-status-list");
const onlineLyricsBattleResultReturnButtonElement = document.getElementById("online-lyrics-battle-result-return-button");

// 【2026-08-29追加、本人指示（⑭）】オリジナル問題作成モードの3種類選択画面。
const customQuizTypeSelectBackButtonElement = document.getElementById("custom-quiz-type-select-back-button");
const customQuizTypeSelectIntroButtonElement = document.getElementById("custom-quiz-type-select-intro");
const customQuizTypeSelectRandomPlaybackButtonElement = document.getElementById(
  "custom-quiz-type-select-random-playback"
);
const customQuizTypeSelectLyricsButtonElement = document.getElementById("custom-quiz-type-select-lyrics");
const customQuizTypeSelectOutroButtonElement = document.getElementById("custom-quiz-type-select-outro");
const customQuizTypeSelectInstantButtonElement = document.getElementById("custom-quiz-type-select-instant");
const customQuizPresetsEyebrowLabelElement = document.getElementById("custom-quiz-presets-eyebrow-label");
const customQuizDistractorModeFieldsetElement = document.getElementById("custom-quiz-distractor-mode-fieldset");
const customQuizAnswerPoolSizeFieldsetElement = document.getElementById("custom-quiz-answer-pool-size-fieldset");
const customQuizInstantDurationFieldsetElement = document.getElementById("custom-quiz-instant-duration-fieldset");
const customQuizInstantAnswerPoolSizeFieldsetElement = document.getElementById(
  "custom-quiz-instant-answer-pool-size-fieldset"
);
const customQuizLyricsRevealAudioFieldsetElement = document.getElementById("custom-quiz-lyrics-reveal-audio-fieldset");
const customQuizInstantRevealAudioFieldsetElement = document.getElementById("custom-quiz-instant-reveal-audio-fieldset");
const customQuizBackButtonElement = document.getElementById("custom-quiz-back-button");
const customQuizPresetsBackButtonElement = document.getElementById("custom-quiz-presets-back-button");
const customQuizRulesLinkElement = document.getElementById("custom-quiz-rules-link");
const customQuizRulesModalElement = document.getElementById("custom-quiz-rules-modal");
const customQuizRulesModalCloseButtonElement = document.getElementById("custom-quiz-rules-modal-close");
const customQuizPresetsRulesLinkElement = document.getElementById("custom-quiz-presets-rules-link");
const customQuizPresetsRulesModalElement = document.getElementById("custom-quiz-presets-rules-modal");
const customQuizPresetsRulesModalCloseButtonElement = document.getElementById(
  "custom-quiz-presets-rules-modal-close"
);
const customQuizPresetDetailModalElement = document.getElementById("custom-quiz-preset-detail-modal");
const customQuizDeleteConfirmModalElement = document.getElementById("custom-quiz-delete-confirm-modal");
const customQuizPresetsDeleteConfirmModalElement = document.getElementById(
  "custom-quiz-presets-delete-confirm-modal"
);
const weakSongsRulesLinkElement = document.getElementById("weak-songs-rules-link");
const weakSongsRulesModalElement = document.getElementById("weak-songs-rules-modal");
const weakSongsRulesModalCloseButtonElement = document.getElementById("weak-songs-rules-modal-close");

// 特別モード一覧の「？」から開く、各モードの説明モーダル一式（2026-08-06新設）。
// 開閉の仕組みは苦手曲/オリジナル問題作成モードの説明モーダルと全く同じなので、
// SPECIAL_MODE_HELP_MODALSに1件ずつまとめ、openSpecialModeHelp()で共通に開閉する。
const timeAttackRulesModalElement = document.getElementById("time-attack-rules-modal");
const timeAttackRulesModalCloseButtonElement = document.getElementById("time-attack-rules-modal-close");
const randomPlaybackRulesModalElement = document.getElementById("random-playback-rules-modal");
const randomPlaybackRulesModalCloseButtonElement = document.getElementById("random-playback-rules-modal-close");
const liveCallModeRulesModalElement = document.getElementById("live-call-mode-rules-modal");
const liveCallModeRulesModalCloseButtonElement = document.getElementById("live-call-mode-rules-modal-close");
const karaokeSyncRulesModalElement = document.getElementById("karaoke-sync-rules-modal");
const karaokeSyncRulesModalCloseButtonElement = document.getElementById("karaoke-sync-rules-modal-close");
const callGuideModalElement = document.getElementById("call-guide-modal");
const callGuideModalCloseButtonElement = document.getElementById("call-guide-modal-close");
const callGuideTabButtonElements = Array.from(document.querySelectorAll(".call-guide-tab-button"));
const callGuideTabPanelElements = {
  member: document.getElementById("call-guide-tab-member"),
  songCall: document.getElementById("call-guide-tab-songCall"),
  songColor: document.getElementById("call-guide-tab-songColor"),
  mix: document.getElementById("call-guide-tab-mix"),
};
const lyricsQuizRulesModalElement = document.getElementById("lyrics-quiz-rules-modal");
const lyricsQuizRulesModalCloseButtonElement = document.getElementById("lyrics-quiz-rules-modal-close");
const localBattleRulesModalElement = document.getElementById("local-battle-rules-modal");
const localBattleRulesModalCloseButtonElement = document.getElementById("local-battle-rules-modal-close");
const onlineBattleRulesModalElement = document.getElementById("online-battle-rules-modal");
const onlineBattleRulesModalCloseButtonElement = document.getElementById("online-battle-rules-modal-close");

// 歌詞クイズオンライン対戦の3ルール説明モーダル（本文はjs/battleRules/index.jsから動的に組み立てる）。
const battleRulesHelpLinkElement = document.getElementById("battle-rules-help-link");
const battleRulesHelpModalElement = document.getElementById("battle-rules-help-modal");
const battleRulesHelpModalCloseButtonElement = document.getElementById("battle-rules-help-modal-close");
const battleRulesHelpBodyElement = document.getElementById("battle-rules-help-body");

const specialModeNoticeElement = document.getElementById("special-mode-notice");
const backToTitleButtonElement = document.getElementById("back-to-title-button");
const backToSpecialModesButtonElement = document.getElementById("back-to-special-modes-button");
const backToModeListButtonElement = document.getElementById("back-to-mode-list-button");
const backToSpecialModesLinkElement = document.getElementById("back-to-special-modes-link");
const backToTitleLinkFromSpecialElement = document.getElementById("back-to-title-link-from-special");

// 特別モードのクイズ画面から、それぞれの確認/一覧画面へ戻るための共通処理。
// SPECIAL_MODES_DISPLAYの中で複数回参照する（結果画面の「◯◯一覧に戻る」と、
// クイズ中断の確認モーダル確定後の戻り先で、同じ画面に戻るため）。
function goToWeakSongsScreen() {
  renderWeakSongsScreen();
  showScreen("weakSongs");
}

function goToCustomQuizPresetsList() {
  renderCustomQuizPresetsScreen();
  showScreen("customQuizPresets");
}

// 特別モードごとの表示（結果画面の見出し・案内文、クイズ画面の進捗表示・中断時の戻り先）を
// まとめた対応表。将来モードが増えるときは、ここに1件足すだけでよい。
//
// backToListLabel/onBackToListは、そのモードが専用の一覧画面を持つ場合だけ設定する
// （例：オリジナル問題作成モードのプリセット一覧）。持たないモード（苦手曲モード）は
// 設定しないことで、結果画面は従来通り「ゲーム一覧に戻る」（v451 から戻り先はゲームの画面）だけを表示する。
//
// quizBackLabel/quizQuitTitle/quizQuitConfirmLabel/onQuizBackは、そのモードのクイズ中
// （playMode==="special"のとき）に「タイトルへ」の代わりに表示する文言と戻り先。
// 設定がない場合（通常プレイ・復習）は、呼び出し側で従来通り「タイトルへ」にフォールバックする。
const SPECIAL_MODES_DISPLAY = {
  weakSongs: {
    eyebrowLabel: "WEAK SONGS",
    progressPrefix: "🎯 苦手曲 ",
    resultNotice: "苦手曲の判定は、通常プレイの成績によって更新されます",
    quizBackLabel: "苦手曲を練習へ",
    quizQuitTitle: "クイズを中断して［苦手曲を練習］に戻りますか？",
    quizQuitConfirmLabel: "苦手曲を練習に戻る",
    onQuizBack: goToWeakSongsScreen,
  },
  // 【2026-08-30追加、本人指示：苦手曲5系統完全分離】苦手曲モード「アウトロ」タブ。
  // weakSongsとほぼ同じ内容だが、進捗表示の絵文字だけ🎬にして区別できるようにする。
  weakSongsOutro: {
    eyebrowLabel: "WEAK SONGS",
    progressPrefix: "🎯🎬 苦手曲 ",
    resultNotice: "苦手曲の判定は、アウトロクイズの成績によって更新されます",
    quizBackLabel: "苦手曲を練習へ",
    quizQuitTitle: "クイズを中断して［苦手曲を練習］に戻りますか？",
    quizQuitConfirmLabel: "苦手曲を練習に戻る",
    onQuizBack: goToWeakSongsScreen,
  },
  // 苦手曲モード「シャッフル」タブ。
  weakSongsShuffle: {
    eyebrowLabel: "WEAK SONGS",
    progressPrefix: "🎯🔀 苦手曲 ",
    resultNotice: "苦手曲の判定は、シャッフル（ランダム再生）の成績によって更新されます",
    quizBackLabel: "苦手曲を練習へ",
    quizQuitTitle: "クイズを中断して［苦手曲を練習］に戻りますか？",
    quizQuitConfirmLabel: "苦手曲を練習に戻る",
    onQuizBack: goToWeakSongsScreen,
  },
  customQuiz: {
    eyebrowLabel: "ORIGINAL QUIZ",
    progressPrefix: "📝 オリジナル ",
    // 【2026-08-08修正】プレイ履歴には記録されるようになったため、文言を「自己ベスト・称号」
    // だけに絞る（本人指示：オリジナル問題作成モードのプレイもプレイ履歴の対象に追加）。
    resultNotice: "この結果は、自己ベスト・称号には反映されません",
    backToListLabel: "オリジナル問題一覧に戻る",
    onBackToList: goToCustomQuizPresetsList,
    quizBackLabel: "セット一覧へ",
    quizQuitTitle: "クイズを中断して［問題をつくる］に戻りますか？",
    quizQuitConfirmLabel: "セット一覧に戻る",
    onQuizBack: goToCustomQuizPresetsList,
  },
  // 【2026-08-29追加、本人指示（⑭）】オリジナル問題作成モードのランダム再生タイプ。
  // customQuizとほぼ同じ内容だが、進捗表示の絵文字だけ🔀にして区別できるようにする
  // （resultNotice・戻り先はcustomQuizと完全に同じ設計のため、そのまま踏襲する）。
  customQuizRandomPlayback: {
    eyebrowLabel: "ORIGINAL QUIZ",
    progressPrefix: "🔀 オリジナル ",
    resultNotice: "この結果は、自己ベスト・称号には反映されません",
    backToListLabel: "オリジナル問題一覧に戻る",
    onBackToList: goToCustomQuizPresetsList,
    quizBackLabel: "セット一覧へ",
    quizQuitTitle: "クイズを中断して［問題をつくる］に戻りますか？",
    quizQuitConfirmLabel: "セット一覧に戻る",
    onQuizBack: goToCustomQuizPresetsList,
  },
  // 【2026-08-30追加、本人指示（⑦）】オリジナル問題作成モードのアウトロタイプ。
  // customQuizRandomPlaybackとほぼ同じ内容だが、進捗表示の絵文字だけ🎬にして区別できるようにする。
  customQuizOutro: {
    eyebrowLabel: "ORIGINAL QUIZ",
    progressPrefix: "🎬 オリジナル ",
    resultNotice: "この結果は、自己ベスト・称号には反映されません",
    backToListLabel: "オリジナル問題一覧に戻る",
    onBackToList: goToCustomQuizPresetsList,
    quizBackLabel: "セット一覧へ",
    quizQuitTitle: "クイズを中断して［問題をつくる］に戻りますか？",
    quizQuitConfirmLabel: "セット一覧に戻る",
    onQuizBack: goToCustomQuizPresetsList,
  },
  // 【2026-08-30追加、本人指示】アウトロクイズ。既存の#quiz-screen・#result-screenを
  // そのまま再利用する（specialModeId経由の分岐だけで済む）。将来通常ランキングへ対応する際も、
  // このエントリはそのまま残せる設計にしている。
  outroQuiz: {
    eyebrowLabel: "OUTRO QUIZ",
    progressPrefix: "🎬 アウトロ ",
    // 【2026-08-30改訂・本人指示①⑥⑨（後半③）】アウトロクイズは主要モード化に伴い、称号・
    // 自己ベスト（合計タイム）・グローバルランキングのすべての対象になった（renderResult()内、
    // isSpecialブロックのisOutroQuiz分岐参照）。この分岐内でspecialModeNoticeElement.hidden=true
    // により、下のresultNoticeは実際には表示されない（通常クイズと同じ扱いになったため、
    // 専用の案内はもう不要）。resultNotice自体は他の特別モードと構造を揃えるために残す。
    resultNotice: "",
    quizBackLabel: "アウトロクイズへ",
    quizQuitTitle: "クイズを中断してアウトロクイズの設定画面に戻りますか？",
    quizQuitConfirmLabel: "設定画面に戻る",
    onQuizBack: () => navigateWithScrollMemory("outroQuizSetup"),
  },
};
const quizBackButtonElement = document.getElementById("quiz-back-button");
const quizBackButtonLabelElement = document.getElementById("quiz-back-button-label");
const quizQuitConfirmModalElement = document.getElementById("quiz-quit-confirm-modal");
const lyricsFullscreenOverlayElement = document.getElementById("lyrics-fullscreen-overlay");
const quizQuitConfirmTitleElement = document.getElementById("quiz-quit-confirm-title");
const quizQuitCancelButtonElement = document.getElementById("quiz-quit-cancel-button");
const quizQuitConfirmButtonElement = document.getElementById("quiz-quit-confirm-button");
const quizQuitRestartButtonElement = document.getElementById("quiz-quit-restart-button");

// 【2026-08-30追加】アウトロクイズの設定画面。
const outroQuizSetupBackButtonElement = document.getElementById("outro-quiz-setup-back-button");
const outroQuizStartButtonElement = document.getElementById("outro-quiz-start-button");
const outroQuizStartErrorElement = document.getElementById("outro-quiz-start-error");

// 一瞬チャレンジの設定・問題・結果画面。
const instantChallengeSetupBackButtonElement = document.getElementById("instant-challenge-setup-back-button");
const instantChallengeStartButtonElement = document.getElementById("instant-challenge-start-button");
const instantChallengeStartErrorElement = document.getElementById("instant-challenge-start-error");
const instantChallengeProgressElement = document.getElementById("instant-challenge-progress");
const instantChallengeAnswerSearchRowElement = document.getElementById("instant-challenge-answer-search-row");
const instantChallengeAnswerSearchInputElement = document.getElementById("instant-challenge-answer-search-input");
const instantChallengeAnswerCountElement = document.getElementById("instant-challenge-answer-count");
const instantChallengeAnswerJumpBarElement = document.getElementById("instant-challenge-answer-jump-bar");
const instantChallengeAnswerListElement = document.getElementById("instant-challenge-answer-list");
const instantChallengeAnswerRevealElement = document.getElementById("instant-challenge-answer-reveal");
const instantChallengeAnswerRevealStatusElement = document.getElementById("instant-challenge-answer-reveal-status");
const instantChallengeAnswerRevealTitleElement = document.getElementById("instant-challenge-answer-reveal-title");
const instantChallengeAnswerRevealMyAnswerElement = document.getElementById("instant-challenge-answer-reveal-my-answer");
const instantChallengeCountdownElement = document.getElementById("instant-challenge-countdown");
const instantChallengeCountdownNumberElement = document.getElementById("instant-challenge-countdown-number");
// 【2026-09-06新設・本人指摘：実機フィードバック】音源再生失敗を画面にも表示する。
const instantChallengeAudioErrorElement = document.getElementById("instant-challenge-audio-error");
const instantChallengeReplayButtonElement = document.getElementById("instant-challenge-replay-button");
const instantChallengeNextButtonElement = document.getElementById("instant-challenge-next-button");
const instantChallengeBackButtonElement = document.getElementById("instant-challenge-back-button");
const instantChallengeQuitConfirmModalElement = document.getElementById("instant-challenge-quit-confirm-modal");
const instantChallengeQuitCancelButtonElement = document.getElementById("instant-challenge-quit-cancel-button");
const instantChallengeQuitRestartButtonElement = document.getElementById("instant-challenge-quit-restart-button");
const instantChallengeQuitConfirmButtonElement = document.getElementById("instant-challenge-quit-confirm-button");
const instantChallengeResultHomeLinkElement = document.getElementById("instant-challenge-result-home-link");
const instantChallengeResultClearBadgeElement = document.getElementById("instant-challenge-result-clear-badge");
const instantChallengeResultCorrectCountElement = document.getElementById("instant-challenge-result-correct-count");
const instantChallengeResultMissCountElement = document.getElementById("instant-challenge-result-miss-count");
const instantChallengeResultBreakdownListElement = document.getElementById("instant-challenge-result-breakdown-list");
const instantChallengeResultAchievementListElement = document.getElementById("instant-challenge-result-achievement-list");
const instantChallengeResultAchievementListLinkElement = document.getElementById(
  "instant-challenge-result-achievement-list-link"
);
const instantChallengeResultRetryButtonElement = document.getElementById("instant-challenge-result-retry-button");
const instantChallengeResultSetupButtonElement = document.getElementById("instant-challenge-result-setup-button");
const dataPackImportStatusElement = document.getElementById("data-pack-import-status");
const dataPackImportInputElement = document.getElementById("data-pack-import-input");
const dataPackImportResultElement = document.getElementById("data-pack-import-result");
const audioImportStatusElement = document.getElementById("audio-import-status");
const audioImportInputElement = document.getElementById("audio-import-input");
const audioImportResultElement = document.getElementById("audio-import-result");
const lyricsImportStatusElement = document.getElementById("lyrics-import-status");
const lyricsImportInputElement = document.getElementById("lyrics-import-input");
const lyricsImportResultElement = document.getElementById("lyrics-import-result");
const lyricsWarningPanelElement = document.getElementById("lyrics-warning-panel");
const lyricsWarningListElement = document.getElementById("lyrics-warning-list");
const lyricsWarningSaveButtonElement = document.getElementById("lyrics-warning-save-button");
const lyricsWarningDiscardButtonElement = document.getElementById("lyrics-warning-discard-button");
const callImportStatusElement = document.getElementById("call-import-status");
const callImportInputElement = document.getElementById("call-import-input");
const callImportResultElement = document.getElementById("call-import-result");
const callImportConfirmModalElement = document.getElementById("call-import-confirm-modal");
const callImportConfirmMessageElement = document.getElementById("call-import-confirm-message");
const callImportConfirmFailedListElement = document.getElementById("call-import-confirm-failed-list");
const callImportConfirmCancelButtonElement = document.getElementById("call-import-confirm-cancel-button");
const callImportConfirmSaveButtonElement = document.getElementById("call-import-confirm-save-button");
const callExportButtonElement = document.getElementById("call-export-button");
const callExportResultElement = document.getElementById("call-export-result");
const callGuideImportStatusElement = document.getElementById("call-guide-import-status");
const callGuideImportInputElement = document.getElementById("call-guide-import-input");
const callGuideImportResultElement = document.getElementById("call-guide-import-result");
const callGuideExportButtonElement = document.getElementById("call-guide-export-button");
const callGuideExportResultElement = document.getElementById("call-guide-export-result");
const callGuideImportConfirmModalElement = document.getElementById("call-guide-import-confirm-modal");
const callGuideImportConfirmMessageElement = document.getElementById("call-guide-import-confirm-message");
const callGuideImportConfirmFailedListElement = document.getElementById("call-guide-import-confirm-failed-list");
const callGuideImportConfirmCancelButtonElement = document.getElementById("call-guide-import-confirm-cancel-button");
const callGuideImportConfirmSaveButtonElement = document.getElementById("call-guide-import-confirm-save-button");
const discographyLinkElement = document.getElementById("discography-link");
const discographyBackButtonElement = document.getElementById("discography-back-button");
const workDetailBackButtonElement = document.getElementById("work-detail-back-button");
// 作品詳細画面を開く直前の、ディスコグラフィー画面のスクロール位置。「戻る」で復元する。
let discographyScrollY = 0;
const membersLinkElement = document.getElementById("members-link");
const membersBackButtonElement = document.getElementById("members-back-button");
const memberDetailBackButtonElement = document.getElementById("member-detail-back-button");
// メンバー詳細画面を開く直前の、メンバー一覧画面のスクロール位置。「戻る」で復元する。
let membersScrollY = 0;
// 【2026-11-03 R10-3】メンバー詳細の［戻る］の行き先。ホームの「メンバーを知る」から開いたら "start"（ホームの元の位置へ）、
// それ以外（メンバー一覧・全体検索・周年ヒストリーなど）は今までどおり "members"（全体検索から来たときは、そのあと検索へ戻る）
let memberDetailReturnScreen = "members";
const playerHeroSwatchElement = document.getElementById("player-hero-swatch");
const playerNameChipElement = document.getElementById("player-name-chip");
const playerNameChipTextElement = document.getElementById("player-name-chip-text");
const oshiSummaryChipElement = document.getElementById("oshi-summary-chip");
const oshiSummaryChipTextElement = document.getElementById("oshi-summary-chip-text");
const playerModalElement = document.getElementById("player-modal");
const playerModalCloseButtonElement = document.getElementById("player-modal-close-button");
const playerListElement = document.getElementById("player-list");
const playerAddInputElement = document.getElementById("player-add-input");
const playerAddButtonElement = document.getElementById("player-add-button");
const playerDeleteConfirmModalElement = document.getElementById("player-delete-confirm-modal");
const playerDeleteCancelButtonElement = document.getElementById("player-delete-cancel-button");
const playerDeleteConfirmButtonElement = document.getElementById("player-delete-confirm-button");
const storagePersistenceStatusElement = document.getElementById("storage-persistence-status");
const onboardingNameInputElement = document.getElementById("onboarding-name-input");
const onboardingMemberGridElement = document.getElementById("onboarding-member-grid");
const onboardingSubmitButtonElement = document.getElementById("onboarding-submit-button");

// モーダル／オーバーレイ（.modal-overlay全般・歌詞全画面表示）が開いている間、背景ページが
// スクロールしないようにする共通の仕組み（2026-08-29新設、本人指示）。アプリ起動時に
// 1回だけ呼べば、以後は各モーダルのhidden属性の変化を自動的に監視する
// （js/scrollLock.js参照。個別のモーダルのopen/close処理を書き換える必要はない）。
initScrollLock();

// 称号一覧モーダルの開閉ロジックはjs/achievementList.jsに閉じ込めてあるので、
// ここでは必要なDOM要素を渡して初期化するだけでよい（要素id自体は旧称号システム時代の
// ままだが、中身は新しい称号システム＝js/achievementDefinitions.js準拠に置き換わっている）。
const achievementListModal = initAchievementListModal({
  // 【v472 titles・§7】［この称号に挑戦する］：対応する設定を選んだ設定画面を開く（ゲームは始めない）
  onChallenge: (achievementId, groupKey) => startTitleChallenge(achievementId, groupKey),
  overlay: titleListModalElement,
  modalCard: titleListModalCardElement,
  closeButton: titleListModalCloseButtonElement,
  listContainer: titleListContainerElement,
  openTriggers: [
    titleListLinkElement,
    titleListLinkFromResultElement,
    timeAttackResultAchievementListLinkElement,
    randomPlaybackResultAchievementListLinkElement,
    lyricsQuizResultAchievementListLinkElement,
    instantChallengeResultAchievementListLinkElement,
    fanProfilesTitleListLinkElement,
    fanProfileDetailTitleListLinkElement,
  ],
});

// 旧称号（js/titleDefinitions.js時代）のデータが残っていれば、対応するノーミス段階称号へ
// 読み取り専用で安全に引き継ぐ（本人指示。旧データ自体は削除しない）。アプリ起動時に1回だけ。
syncLegacyAchievements();
// 【v472 titles】一瞬チャレンジの条件を「以上・以下」にしたので、この端末のクリア記録から、記録に条件が全部ある称号だけを補う（js/achievementProgress.js）
syncInstantChallengeBackfill();

// プレイ履歴画面のサマリー・一覧の描画、削除確認モーダルの開閉ロジックはhistoryScreen.jsに
// 閉じ込めてあるので、ここでは必要なDOM要素を渡して初期化するだけでよい。
initHistoryScreen({
  summaryPlayCount: document.getElementById("history-summary-play-count"),
  summaryAnswerCount: document.getElementById("history-summary-answer-count"),
  summaryAccuracy: document.getElementById("history-summary-accuracy"),
  tabOfflineButton: document.getElementById("history-tab-offline"),
  tabOnlineButton: document.getElementById("history-tab-online"),
  tabPartyButton: document.getElementById("history-tab-party"),
  filterChipsContainer: document.getElementById("history-filter-chips"),
  listContainer: document.getElementById("history-list"),
  emptyState: document.getElementById("history-empty-state"),
  clearButton: document.getElementById("history-clear-button"),
  confirmModalOverlay: historyClearConfirmModalElement,
  confirmCancelButton: document.getElementById("history-clear-cancel-button"),
  confirmDeleteButton: document.getElementById("history-clear-delete-button"),
  detailModalOverlay: document.getElementById("history-detail-modal"),
  detailModalTitle: document.getElementById("history-detail-modal-title"),
  detailModalBody: document.getElementById("history-detail-modal-body"),
  detailModalCloseButton: document.getElementById("history-detail-modal-close-button"),
});

// プレイ履歴詳細画面の描画に使うDOM要素一式と、復習ボタンのコールバックを渡して初期化する。
initHistoryDetailScreen({
  date: document.getElementById("history-detail-date"),
  mode: document.getElementById("history-detail-mode"),
  rankDisplay: document.getElementById("history-detail-rank-display"),
  rankLetter: document.getElementById("history-detail-rank-letter"),
  score: document.getElementById("history-detail-score"),
  averageTime: document.getElementById("history-detail-average-time"),
  newRecord: document.getElementById("history-detail-new-record"),
  titleBadges: document.getElementById("history-detail-title-badges"),
  missedSection: document.getElementById("history-detail-missed-section"),
  missedHeading: document.getElementById("history-detail-missed-heading"),
  missedChipRow: document.getElementById("history-detail-missed-chip-row"),
  reviewButton: document.getElementById("history-detail-review-button"),
  allCorrectMessage: document.getElementById("history-detail-all-correct-message"),
  answerList: document.getElementById("history-detail-answer-list"),
  listEnd: document.getElementById("history-detail-list-end"),
  // 「この回の間違えた曲だけ復習する」：この履歴の出題数・カテゴリを引き継いで復習クイズを
  // 開始する。beginReviewQuiz()（結果画面発の復習）とほぼ同じ処理だが、こちらは
  // startReviewQuiz()にmodeOverrideを渡し、今のgameStateではなくこの履歴のモードに
  // questionCountValue/categoryFilterValueを合わせる点が異なる。
  onStartReview: async (missedSongs, questionCountValue, categoryFilterValue) => {
    playClickSound();
    stopTimer();
    stopAudio();
    const categoryPool = filterSongsByCategory(SONGS, categoryFilterValue);
    const distractorPool = await filterSongsWithImportedAudio(categoryPool);
    const questions = buildReviewQuizQuestions(missedSongs, distractorPool);
    startReviewQuiz(questions, { questionCountValue, categoryFilterValue });
    showScreen("quiz");
    renderQuestion();
  },
});

// 特別モード一覧画面：モードカードがタップされたら、対応する画面を開く。
initSpecialModesScreen({
  listContainer: document.getElementById("special-modes-list"),
  homeGridContainer: document.getElementById("home-special-modes-grid"),
  // 【2026-08-09修正】ホームから開くときもnavigateWithScrollMemory()を通すことで、
  // 「戻る」で押した瞬間のカード位置へ復元できるようにする（本人指示：既存のスクロール
  // 位置復元の仕組み＝プレイリスト等と同じnavigateWithScrollMemoryを再利用し、新しい仕組みを
  // 重複して作らない）。
  onSelectMode: (modeId) => openSpecialModeById(modeId),
  // 【2026-10-31】「コールを覚える」のカードの「？」は、前の版（同期モード）の説明が出ていたので、
  // 今の3つのモードを説明した「ゲームの遊び方・記録」を開く（前の版の画面の「？」は今までどおり前の版の説明）
  onShowHelp: (modeId) => {
    if (modeId === "liveCallMode") {
      playClickSound();
      openGameGuide(modeId);
      return;
    }
    openSpecialModeHelp(modeId);
  },
});

// モードのカードを押したときの処理（ゲーム画面のカードと、ホーム案Fの「ほかのゲーム」の両方から使う）
function openSpecialModeById(modeId) {
  playClickSound();
  if (modeId === "weakSongs") {
    renderWeakSongsScreen();
    navigateWithScrollMemory("weakSongs");
  } else if (modeId === "originalQuiz") {
    // 【2026-08-29改訂、本人指示（⑭)】以前は一覧画面へ直接進んでいたが、今は3種類
    // （イントロ／ランダム再生／歌詞クイズ）の選択画面を必ず経由するようにした。
    navigateWithScrollMemory("customQuizTypeSelect");
  } else if (modeId === "liveCallMode") {
    // 【2026-10-31 live-unify・本人の指示】「コールを覚える」の入口を1つにまとめる：ホームのゲーム欄・ライブ欄・ゲーム画面のカード・
    // ライブのページ・ガイド・全体検索のどこから来ても、新しいライブコール（曲の一覧 → 曲のページ → コール表／ライブコール／カラオケ）を開く。
    // 前の版（同期モード・カラオケ同期）の画面とデータは消さずに残し、新しい一覧のいちばん下の［今までの版を開く］からだけ開ける（openClassicLiveCallMode）
    openLiveCallFrom(document.body.dataset.screen || "start");
  } else if (modeId === "timeAttack") {
    updateTimeAttackBestChip();
    navigateWithScrollMemory("timeAttackSetup");
  } else if (modeId === "randomPlayback") {
    updateRandomPlaybackBestChip();
    navigateWithScrollMemory("randomPlaybackSetup");
  } else if (modeId === "lyricsQuiz") {
    updateLyricsQuizBestChip();
    navigateWithScrollMemory("lyricsQuizSetup");
  } else if (modeId === "localBattle") {
    navigateWithScrollMemory("battleModeSelect");
  } else if (modeId === "partyBattle") {
    // 【2026-09-15新設】旧「1台対戦」の位置にあるカード。設定画面は開くたびに前回の設定を初期値にする。
    // 【v463 perf11】初めてのときは画面のファイルを読めてから、設定を描いて移る（2回目からはその場で。js/partyBattleLazy.js）
    openPartyBattleWhenReady(() => {
      openPartyBattleSetup();
      navigateWithScrollMemory("partyBattleSetup");
    });
  } else if (modeId === "onlineBattle") {
    // 【v463 perf11】初めてのときは画面のファイルを読めてから移る（2回目からはその場で。js/onlineBattleLazy.js）
    openOnlineBattleWhenReady(() => navigateWithScrollMemory("onlineBattleEntry"));
  } else if (modeId === "outroQuiz") {
    navigateWithScrollMemory("outroQuizSetup");
  } else if (modeId === "instantChallenge") {
    navigateWithScrollMemory("instantChallengeSetup");
  }
}

// ライブコールモード：曲一覧画面・再生画面。
// 収録曲一覧（songlist.js）とは完全に独立した専用の画面（本人の希望で新設、2026-08-06）。
// 【2026-10-24新設】ライブコール文字モードの有効化（本人がコールの配置を確認するまでの一時的な入口）。
// アプリのURLに ?calltext=on を付けて開くとこの端末だけで文字モードのタブが出る（?calltext=off で消える）。
{
  const params = new URLSearchParams(window.location.search);
  const callTextParam = params.get("calltext");
  if (callTextParam === "on" || callTextParam === "off") {
    setLiveCallTextModeEnabled(callTextParam === "on");
    params.delete("calltext");
    const rest = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${rest ? `?${rest}` : ""}${window.location.hash}`);
  }
}
// 【2026-12-06 v439】フォトスタジオの試験中の機能（動画を作る）：?studiolab=movie ／ off と、データ管理の切り替え（js/photoStudioLab.js）
applyMovieLabUrlParam();
initMovieLabToggle();
initLiveCallModeScreen({
  listContainer: liveCallModeSongListElement,
  listEmptyState: liveCallModeListEmptyStateElement,
  songTitle: liveCallModeSongTitleElement,
  playButton: liveCallModePlayButtonElement,
  seekRange: liveCallModeSeekRangeElement,
  currentTime: liveCallModeCurrentTimeElement,
  duration: liveCallModeDurationElement,
  seekBackButton: liveCallModeSeekBackButtonElement,
  audio: liveCallModeAudioElement,
  lyricsPanel: liveCallModeLyricsPanelElement,
  fullscreenButton: liveCallModeFullscreenButtonElement,
  noLyricsNotice: liveCallModeNoLyricsNoticeElement,
  playbackErrorNotice: liveCallModePlaybackErrorNoticeElement,
  // 【2026-10-24新設】同期モード／文字モードの切り替え
  playerScreen: document.getElementById("live-call-mode-player-screen"),
  tabs: document.getElementById("live-call-mode-tabs"),
  tabSync: document.getElementById("live-call-mode-tab-sync"),
  tabText: document.getElementById("live-call-mode-tab-text"),
  textPanel: document.getElementById("live-call-text-panel"),
  middleZone: document.querySelector("#live-call-mode-player-screen .live-call-player-middle-zone"),
  onSelectSong: (songId) => {
    playClickSound();
    openLiveCallPlayTypeChoice(songId);
    // 曲一覧のスクロール位置を覚えておき、この画面から戻ってきたときに復元する
    // （UI/UX第3版・本人指示：一覧の下の方の曲を選んでも、戻ったら先頭へ飛ばされないように）。
    navigateWithScrollMemory("liveCallModePlayType");
  },
});

// 曲一覧画面の「戻る」：ホーム画面へ戻る（2026-08-08修正：ホームの特別モードカードから
// 直接この画面を開くようになったため、間に古い「特別モード一覧画面」を挟まない）。
liveCallModeListBackButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  // 【2026-10-31 live-unify】新しいライブコールの一覧の［今までの版を開く］から来たときは、その一覧へ戻す
  if (classicOpenedFromNewList) {
    classicOpenedFromNewList = false;
    navigateWithScrollMemory("liveCall");
    return;
  }
  navigateWithScrollMemory("start");
});

// ライブコールモード：再生方法選択画面（2026-08-09新設）。
// 曲一覧で曲を選んだ直後に必ずここを経由し、「通常再生」（既存のアプリ内音源再生）と
// 「カラオケ同期」（js/karaokeSyncScreen.js、新機能）のどちらを使うかを選んでもらう。
let liveCallPlayTypeSongId = null;

function openLiveCallPlayTypeChoice(songId) {
  liveCallPlayTypeSongId = songId;
  const song = SONGS.find((entry) => entry.id === songId);
  liveCallPlayTypeSongTitleElement.textContent = song ? song.title : "";
}

liveCallPlayTypeBackButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  liveCallPlayTypeSongId = null;
  navigateWithScrollMemory("liveCallModeList");
});

liveCallPlayTypeNormalButtonElement.addEventListener("click", () => {
  playClickSound();
  if (!liveCallPlayTypeSongId) return;
  openLiveCallModePlayer(liveCallPlayTypeSongId);
  showScreen("liveCallModePlayer");
});

liveCallPlayTypeKaraokeButtonElement.addEventListener("click", async () => {
  playClickSound();
  if (!liveCallPlayTypeSongId) return;
  await openKaraokeSyncScreen(liveCallPlayTypeSongId);
  showScreen("liveCallModeKaraoke");
});

// 再生画面の「戻る」：再生を止め、曲一覧画面へ戻る（常にこの画面からしか開かないため、
// 他画面のような「開く前の画面を覚えておく」仕組みは不要と判断）。
liveCallModePlayerBackButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  closeLiveCallModePlayer();
  showScreen("liveCallModeList");
});

liveCallModePlayerHelpLinkElement.addEventListener("click", () => {
  openSpecialModeHelp("liveCallMode");
});

// カラオケ同期画面の「戻る」：同期タイマー・端末音源・歌詞表示を片付けたうえで、
// 1つ前の画面（その曲の「通常再生／カラオケ同期」選択画面）へ戻る
// （UI/UX第3版・本人指示：曲一覧まで一気に戻ってしまうと、下の方にある曲を選び直すのが
// 大変なため、「一つ前へ戻る」という自然な階層に変更した。曲の選択状態＝
// liveCallPlayTypeSongIdはここではクリアしないため、選択画面には同じ曲が表示され続ける）。
karaokeBackButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  closeKaraokeSyncScreen();
  const back = karaokeReturnScreen;
  karaokeReturnScreen = "liveCallModePlayType";
  showScreen(back);
});

karaokeHelpLinkElement.addEventListener("click", () => {
  openSpecialModeHelp("liveCallKaraoke");
});

initKaraokeSyncScreen({
  songTitle: karaokeSongTitleElement,
  moreMenuButton: karaokeMoreMenuButtonElement,
  noCallsNotice: karaokeNoCallsNoticeElement,
  startPanel: karaokeStartPanelElement,
  startButton: karaokeStartButtonElement,
  deviceAudioNotice: karaokeDeviceAudioNoticeElement,
  syncPanel: karaokeSyncPanelElement,
  lyricsContextPanel: karaokeLyricsContextPanelElement,
  callHudCard: karaokeCallHudCardElement,
  callHudEyebrow: karaokeCallHudEyebrowElement,
  callHudText: karaokeCallHudTextElement,
  callHudCountdown: karaokeCallHudCountdownElement,
  callHudPreviewRow: karaokeCallHudPreviewRowElement,
  callHudPreviewItem1: karaokeCallHudPreviewItem1Element,
  callHudPreviewItem2: karaokeCallHudPreviewItem2Element,
  songEndBanner: karaokeSongEndBannerElement,
  songEndRestartButton: karaokeSongEndRestartButtonElement,
  songEndChooseButton: karaokeSongEndChooseButtonElement,
  deviceAudio: karaokeDeviceAudioElement,
  footerZone: karaokeFooterZoneElement,
  toast: karaokeToastElement,
  pauseResumeButton: karaokePauseResumeButtonElement,
  pauseResumeLabel: karaokePauseResumeLabelElement,
  offsetMinus05Button: karaokeOffsetMinus05ButtonElement,
  offsetMinus01Button: karaokeOffsetMinus01ButtonElement,
  offsetResetButton: karaokeOffsetResetButtonElement,
  offsetPlus01Button: karaokeOffsetPlus01ButtonElement,
  offsetPlus05Button: karaokeOffsetPlus05ButtonElement,
  offsetLabel: karaokeOffsetLabelElement,
  moreMenuModal: karaokeMoreMenuModalElement,
  moreMenuCloseButton: karaokeMoreMenuCloseButtonElement,
  nowButton: karaokeNowButtonElement,
  syncPointLabel: karaokeSyncPointLabelElement,
  beginnerNavToggleButton: karaokeBeginnerNavToggleButtonElement,
  beginnerNavToggleLabel: karaokeBeginnerNavToggleLabelElement,
  restartSongButton: karaokeRestartSongButtonElement,
  // 「曲を選ぶ」（曲終了バナー）：この画面を完全に片付けたうえで、選択画面を経由せず
  // 曲一覧まで戻る（本人指示：曲終了時は「別の曲を選ぶ」意図が明確なため）。
  onRequestChooseSong: () => {
    playClickSound();
    closeKaraokeSyncScreen();
    liveCallPlayTypeSongId = null;
    navigateWithScrollMemory("liveCallModeList");
  },
});

// コールガイド（メンバーコール／曲指定コール／ペンライト指定曲／MIX）の開閉・タブ切り替え。
// 開くたびに、今開いているタブの中身だけを最新の状態で描画し直す
// （曲を切り替えてから開いた場合でも、今の曲のハイライトが正しく反映されるようにするため）。
let activeCallGuideTab = "member";
// 【2026-10-31 live-unify】新しいライブコールから開いたときの曲（undefined＝前の版の再生画面の曲を使う。null＝曲を選ぶ前）
let callGuideSongOverride;

async function renderActiveCallGuideTab() {
  const songId = callGuideSongOverride === undefined ? getCurrentLiveCallSongId() : callGuideSongOverride;
  await renderCallGuideTab(activeCallGuideTab, callGuideTabPanelElements, songId);
}

function openCallGuideModal() {
  playClickSound();
  callGuideSongOverride = undefined;
  renderActiveCallGuideTab();
  callGuideModalElement.hidden = false;
}
function openCallGuideModalForSong(songId) {
  callGuideSongOverride = songId ?? null;
  renderActiveCallGuideTab();
  callGuideModalElement.hidden = false;
}

function closeCallGuideModal() {
  callGuideModalElement.hidden = true;
}

liveCallModeGuideButtonElement.addEventListener("click", openCallGuideModal);
// 曲一覧画面（曲を選ぶ前）からも同じコールガイド・使い方説明を開けるようにする（本人要望）。
// currentSongIdはgetCurrentLiveCallSongId()がnullを返すため、専用口上の案内バナー等は
// 自然に非表示になる（曲を選んで再生画面から開いたときだけ表示される）。
liveCallModeListGuideButtonElement.addEventListener("click", openCallGuideModal);
liveCallModeListHelpLinkElement.addEventListener("click", () => {
  openSpecialModeHelp("liveCallMode");
});
callGuideModalCloseButtonElement.addEventListener("click", closeCallGuideModal);
callGuideModalElement.addEventListener("click", (event) => {
  if (event.target === callGuideModalElement) {
    closeCallGuideModal();
  }
});

callGuideTabButtonElements.forEach((button) => {
  button.addEventListener("click", () => {
    if (button.dataset.tab === activeCallGuideTab) return;
    activeCallGuideTab = button.dataset.tab;
    callGuideTabButtonElements.forEach((tabButton) => {
      const isActive = tabButton === button;
      tabButton.classList.toggle("is-active", isActive);
      tabButton.setAttribute("aria-selected", String(isActive));
    });
    Object.entries(callGuideTabPanelElements).forEach(([tabId, panel]) => {
      panel.hidden = tabId !== activeCallGuideTab;
    });
    renderActiveCallGuideTab();
  });
});

// ＝LOVEの歴史・ディスコグラフィー画面：作品カード（年表・作品一覧どちらから）が
// タップされたら作品詳細画面を開く。
initDiscographyScreen({
  tabButtons: {
    about: document.getElementById("discography-tab-about"),
    history: document.getElementById("discography-tab-history"),
    works: document.getElementById("discography-tab-works"),
    live: document.getElementById("discography-tab-live"),
  },
  tabPanels: {
    about: document.getElementById("discography-about-panel"),
    history: document.getElementById("discography-history-panel"),
    works: document.getElementById("discography-works-panel"),
    live: document.getElementById("discography-live-panel"),
  },
  aboutContent: document.getElementById("discography-about-content"),
  timeline: document.getElementById("discography-timeline"),
  workList: document.getElementById("discography-work-list"),
  liveList: document.getElementById("discography-live-list"),
  workDetailTitle: document.getElementById("work-detail-title"),
  workDetailContent: document.getElementById("work-detail-content"),
  // 【2026-10-27追加】ライブ履歴のセットリストの曲名から、収録曲一覧の該当曲を開く（「戻る」でライブ履歴へ戻る）
  onOpenSong: (songId) => openSearchTarget({ kind: "song", songId }),
  onSelectWork: (workId) => {
    playClickSound();
    discographyScrollY = window.scrollY;
    openWorkDetail(SONGS, DISCOGRAPHY, workId);
    showScreen("workDetail");
  },
});

// メンバー一覧画面：現役メンバーのカードがタップされたらメンバー詳細画面を開く。
// 卒業メンバーの簡易カードはタップ不可（詳細画面を持たない仕様、13章参照）。
initMembersScreen({
  activeGrid: document.getElementById("members-active-grid"),
  activeCount: document.getElementById("members-active-count"),
  graduatedList: document.getElementById("members-graduated-list"),
  memberDetailName: document.getElementById("member-detail-name"),
  memberDetailContent: document.getElementById("member-detail-content"),
  onSelectMember: (memberId) => {
    playClickSound();
    memberDetailReturnScreen = "members";
    membersScrollY = window.scrollY;
    openMemberDetail(SONGS, MEMBERS, MEMBER_PROFILES, MEMBER_ACTIVITIES, memberId);
    showScreen("memberDetail");
  },
  // 【2026-11-01追加】メンバーのページの「テレビ出演」から、そのメンバーで絞った一覧へ（戻るとメンバーのページ）
  // 【v471 back】リンクで飛ぶ形で開く（［戻る］で帰ったあとも、前に見ていたテレビ出演の条件へ戻せるように。openAsLink）
  onOpenTvVariety: (memberId) => {
    playClickSound();
    openAsLink(() => openTvVarietyFrom("memberDetail", { memberId }));
  },
  // 【2026-11-02追加】メンバーのページの「YouTube 出演動画を見る」から、そのメンバーで絞った一覧へ（戻るとメンバーのページ）
  onOpenYoutubeAppearances: (memberId) => {
    playClickSound();
    openAsLink(() => openYoutubeAppearances({ memberIds: [memberId], returnScreen: "memberDetail" }));
  },
  // 【2026-11-03 R10-3】メンバー一覧の卒業メンバーのカードから、在籍していたころの出演動画へ（戻るとメンバー一覧の同じ位置）
  onOpenGraduatedYoutubeAppearances: (memberId) => {
    playClickSound();
    openYoutubeAppearances({ memberIds: [memberId], returnScreen: "members" });
  },
});

// 【Stage1・本人指示：presence Stage1（公開プロフィールOFFユーザーへのpresence
// 書き込み停止）】以前はここで無条件にstartFriendPresenceTracking()を呼んでいたが、
// 「公開プロフィールをOFFにしている人のオンライン状態まで書き込まれてしまう」という
// 設定と実際の動作のズレを解消するため、現在アクティブなプレイヤーの公開設定を
// 確認したうえで開始要否を判断するsyncFriendPresenceToActivePlayer()
// （js/publicProfileSync.js）へ置き換えた。認証待ちを含む非同期処理だが、ここでは
// 呼び捨てにする（起動シーケンス全体をこれで止めない。失敗してもフレンド一覧の
// オンライン表示に影響するだけで、他の機能には一切影響しない設計）。
syncFriendPresenceToActivePlayer();

// 「みんなのプロフィール」画面：公開設定トグル・一覧・詳細モーダル（2026-08-07新設）。
initFanProfilesScreen(
  {
    sharingToggleButton: fanProfilesSharingToggleElement,
    sharingToggleLabel: fanProfilesSharingToggleLabelElement,
    rankingSyncStatus: fanProfilesRankingSyncStatusElement,
    listContainer: fanProfilesListElement,
    detailOverlay: fanProfileDetailOverlayElement,
    detailCloseButton: fanProfileDetailCloseButtonElement,
    detailSwatch: fanProfileDetailSwatchElement,
    detailName: fanProfileDetailNameElement,
    detailOshi: fanProfileDetailOshiElement,
    detailTitleListLink: fanProfileDetailTitleListLinkElement,
    detailAchievementCount: fanProfileDetailAchievementCountElement,
    detailSummary: fanProfileDetailSummaryElement,
    detailAllToggle: fanProfileDetailAllToggleElement,
    detailAchievementList: fanProfileDetailAchievementsElement,
    myUidValue: fanProfilesMyUidElement,
    presenceDiag: document.getElementById("fan-profiles-presence-diag"),
    presenceDiagVerdict: document.getElementById("fan-profiles-presence-diag-verdict"),
    presenceDiagDetail: document.getElementById("fan-profiles-presence-diag-detail"),
    details: document.getElementById("fan-profiles-details"),
    privateNote: document.getElementById("fan-profiles-private-note"),
    adminBackupLinkButton: adminBackupLinkButtonElement,
    debugAudioLogLinkButton: debugAudioLogLinkButtonElement,
    uidMergeCard: fanProfilesUidMergeCardElement,
    uidMergePlanList: fanProfilesUidMergePlanElement,
    uidMergeStatus: fanProfilesUidMergeStatusElement,
    uidMergePlanButton: fanProfilesUidMergePlanButtonElement,
    uidMergeExecuteButton: fanProfilesUidMergeExecuteButtonElement,
    adminDeleteOverlay: fanProfilesAdminDeleteOverlayElement,
    adminDeleteTargetName: fanProfilesAdminDeleteTargetNameElement,
    adminDeleteCancelButton: fanProfilesAdminDeleteCancelButtonElement,
    adminDeleteConfirmButton: fanProfilesAdminDeleteConfirmButtonElement,
  },
  MEMBERS
);

// 管理者専用「バックアップ管理」画面（2026-08-29新設）。
initAdminBackupScreen(
  {
    statusText: adminBackupStatusElement,
    refreshButton: adminBackupRefreshButtonElement,
    recoveryRequestsList: adminRecoveryRequestsListElement,
    backupsList: adminBackupsListElement,
    backupsSearchInput: adminBackupsSearchInputElement,
    backupsUnnamedOnlyCheckbox: adminBackupsUnnamedOnlyCheckboxElement,
    selectAllButton: adminBackupsSelectAllButtonElement,
    clearSelectionButton: adminBackupsClearSelectionButtonElement,
    selectionStatusText: adminBackupsSelectionStatusElement,
    bulkDeleteButton: adminBackupsBulkDeleteButtonElement,
    bulkDeleteResultText: adminBackupsBulkDeleteResultElement,
    checkAtRiskButton: adminCheckAtRiskButtonElement,
    atRiskStatusText: adminAtRiskStatusElement,
    atRiskList: adminAtRiskListElement,
  },
  MEMBERS
);
// 【2026-09-22新設・本人指示 第8回】管理者用「UID移行・重複修復」（バックアップ管理画面内のセクション）。
initAdminUidRepairScreen(
  {
    section: document.getElementById("admin-uid-repair-section"),
    scanButton: document.getElementById("admin-uid-repair-scan-button"),
    statusText: document.getElementById("admin-uid-repair-status"),
    list: document.getElementById("admin-uid-repair-list"),
  },
  MEMBERS
);

// 【2026-09-23新設・本人指示：新規プレイのたびに第1問だけ無音になる問題の再調査】
// 音源診断ログ画面（管理者専用）。
initDebugAudioLogScreen({
  backButton: debugAudioLogBackButtonElement,
  refreshButton: debugAudioLogRefreshButtonElement,
  copyButton: debugAudioLogCopyButtonElement,
  clearButton: debugAudioLogClearButtonElement,
  status: debugAudioLogStatusElement,
  count: debugAudioLogCountElement,
  textarea: debugAudioLogTextareaElement,
  onBack: () => navigateWithScrollMemory("fanProfiles"),
});

// 【2026-11-XX新設・本人指示：iPhone下部の白い帯バグの実機診断】画面が切り替わるたび、
// および画面サイズ・visualViewportが変化するたび（iOS Safariのツールバー収縮・
// ソフトウェアキーボードの開閉等）に、そのときの画面サイズ・game-frameの実測値を
// js/viewportDiagnosticLog.jsへ記録する。ユーザー向けの表示・ゲーム進行には一切影響しない
// （js/debugAudioLogScreen.jsの既存の診断ログ画面から、本人がまとめてコピーできる）。
onScreenChange((screenName) => {
  captureViewportSnapshot(`[SCREEN] ${screenName}`);
});
// 【2026-11-XX新設・本人指示：最優先1】正解発表の音源ON/OFFは、オリジナル問題作成モードの
// 選曲画面と同じ値を共有する（js/revealAudioPreference.js参照）。あちら側で値を変えたあと、
// この通常設定画面へ戻ってきた場合でも表示がズレないよう、画面に入るたび保存値へ合わせ直す
// （js/customQuizScreen.jsのupdateQuizTypeFieldsetVisibility()と同じ理由の反対向きの対応）。
onScreenChange((screenName) => {
  if (screenName === "lyricsQuizSetup") {
    syncRevealAudioToggle('input[name="lyrics-quiz-reveal-audio"]', getLyricsQuizRevealAudioEnabled);
    // 【2026-12-04 v437】合わせ直した値を［詳細設定］の見出し・［おすすめの設定に戻す］の表示にも反映する
    refreshQuizSetupScreen("lyricsQuiz");
  } else if (screenName === "instantChallengeSetup") {
    syncRevealAudioToggle('input[name="instant-challenge-reveal-audio"]', getInstantChallengeRevealAudioEnabled);
    refreshQuizSetupScreen("instantChallenge");
  }
});
window.addEventListener("resize", () => {
  captureViewportSnapshot("[RESIZE] window");
});
window.visualViewport?.addEventListener("resize", () => {
  captureViewportSnapshot("[RESIZE] visualViewport");
});

// 【2026-09-05新設・本人指示：アプリ全体でユーザー操作によるページ拡大縮小を禁止】
// このゲームUIはボタン・文字サイズを端末幅に合わせて設計済みで、アプリ内に拡大表示が
// 必要なコンテンツが無いため、誤操作によるダブルタップズーム・ピンチズームを全画面で防ぐ
// 方針にした（本人指示）。以前は「viewportのuser-scalable=noは、他画面のピンチズームや
// アクセシビリティに影響するため使わない」という方針だったが（css/style.cssの
// 「16px未満で自動ズーム」対策コメント参照）、今回の本人指示によりこの方針自体を
// 見直し、ズーム無効化を明示的な仕様として採用する。
//
// 【メインの対策はCSS側】css/style.cssの`html, body { touch-action: pan-x pan-y; }`
// （このファイルの近くに追記済み）が、ダブルタップズーム・ピンチズームの両方を
// アプリ全体で防ぐ主な仕組み。touch-actionでpan-x/pan-yだけを許可すると、
// 縦横のスクロール・タップ・ボタン操作・長押し・入力欄の操作には一切影響を与えずに、
// ズーム系のジェスチャーだけが仕様上抑えられる（このアプリの他画面
// （オンラインロビー・結果画面等）で既に同じ考え方が採用・実機確認済み、
// css/style.cssの該当コメント参照）。
//
// 【このJS側の対策は、iOS Safariの一部バージョン向けの補助】touch-actionは標準の
// タッチジェスチャー（1本指のパン、2本指のピンチズーム）を対象にした仕組みだが、
// iOS SafariにはWebKit独自の「gesturestart」等のジェスチャーイベントがあり、
// 一部のバージョンではtouch-actionの制御を素通りしてズームが起きることがあるため、
// 保険としてこの3イベントだけをpreventDefault()する。この3つは「2本指以上の
// ジェスチャー操作」でしか発火しない、ズーム専用のイベントのため、通常のタップ・
// スクロール・長押し・高速タップ・フォーム操作には一切影響しない
// （touchstart/touchmoveを対象にした広範なpreventDefault()とは異なり、副作用の
// リスクが無い、ズームだけに絞った最小限の追加対策）。
["gesturestart", "gesturechange", "gestureend"].forEach((eventName) => {
  document.addEventListener(eventName, (event) => event.preventDefault());
});

// スタート画面のプレイヤー名・推しメン表示と、プレイヤー管理モーダル（2026-08-03追加）。
initPlayerScreen(
  {
    playerHeroSwatch: playerHeroSwatchElement,
    playerNameChip: playerNameChipElement,
    playerNameChipText: playerNameChipTextElement,
    oshiSummaryChip: oshiSummaryChipElement,
    oshiSummaryChipText: oshiSummaryChipTextElement,
    playerModal: playerModalElement,
    playerModalCloseButton: playerModalCloseButtonElement,
    playerList: playerListElement,
    playerAddInput: playerAddInputElement,
    playerAddButton: playerAddButtonElement,
    playerDeleteConfirmModal: playerDeleteConfirmModalElement,
    playerDeleteCancelButton: playerDeleteCancelButtonElement,
    playerDeleteConfirmButton: playerDeleteConfirmButtonElement,
    storageStatusText: storagePersistenceStatusElement,
    onSelectOshiSummary: () => {
      playClickSound();
      renderMembersScreen(SONGS, MEMBERS, MEMBER_PROFILES);
      // 【v449 polish】前は showScreen で直接移っていて、ホームのスクロールの位置を覚えなかった
      // （［戻る］で、前にほかの画面から戻ったときの古い位置へ飛んでいた）。ほかの入口と同じ navigateWithScrollMemory にする
      navigateWithScrollMemory("members");
    },
    onPlayerChanged: () => {
      // 【2026-09-22追加】プレイヤーが変わると backupId（本人の前提）も変わるため、本人確認の関門を判定し直す
      // （次のクラウド書き込みの直前に、新しいプレイヤーの持ち主確認からやり直す）。
      resetIdentityBootstrap();
      // プレイヤーが切り替わったら、スタート画面の自己ベスト表示も新しいプレイヤーのものに更新する。
      updateModeBestScoreDisplay();
      // 収録曲一覧「すべての曲」タブは起動時に一度だけ作られて使い回されるため、
      // ハートボタンの見た目も新しいプレイヤーのお気に入り状態に合わせて描き直す
      // （お気に入りタブ・プレイリスト画面は開くたびに作り直されるため対応不要）。
      refreshAllFavoriteButtons();
      // 連続再生が「お気に入り」「プレイリスト」を再生元にしていた場合、切替後も
      // 前のプレイヤーの曲を鳴らし続けてしまうため止める（「全曲」のときは何もしない）。
      handleContinuousPlayerChanged();
      // スタート画面タイルのお気に入り・プレイリスト数も、新しいプレイヤーのものに更新する。
      updateListenTileCounts();
      // 【Stage1・本人指示】presence（フレンド一覧用オンライン状態）はFirebase匿名認証の
      // UID単位（端末に1つ）で書き込まれる一方、公開プロフィールのON/OFF設定は
      // プレイヤーごとに別々に保存されている。そのため、同じ端末で「公開ONのプレイヤー」
      // →「公開OFFのプレイヤー」のように切り替えた場合にpresenceの開始・停止が
      // 自動では再評価されず、切り替え後も直前のプレイヤーの設定のままpresenceが
      // 書き込まれ続けてしまう問題があった。切り替え後の新しいアクティブプレイヤーの
      // 設定に合わせて、ここでpresence trackingの開始/停止を明示的に合わせ直す。
      syncFriendPresenceToActivePlayer();
    },
  },
  MEMBERS
);

// スタート画面（推しアイコン）に戻るたびに、王冠・ダイヤの表示を最新の状態にし直す
// （2026-08-07追加。タイムアタック・ランダム再生クイズ・歌詞クイズの結果画面で
// ＝LOVEマスター等を新規獲得した場合でも、ホームへ戻ってきた時点で必ず反映されるようにする）。
//
// 同じタイミングで、公開プロフィール（オン中のユーザーのみ）もFirebaseへ同期する
// （2026-08-07追加）。表示名変更・推し変更・新しい称号獲得は、いずれもこのタイミングで
// 必ずスタート画面を経由するため、呼び出し箇所を1つにまとめられる（本人指示のとおり
// 「変更があった時だけ更新」は、publicProfileSync.js内の内容比較で担保している。
// awaitしない＝プレイの流れを一切ブロックしない、失敗してもここで握りつぶす設計）。
onScreenChange((screenName) => {
  if (screenName === "start") {
    renderPlayerSummary();
    syncPublicProfileIfEnabled(getPlayerKeyPrefix());
    // 「みんなのプロフィール」ONユーザーの、既存タイムアタック自己ベストのランキング反映
    // （2026-08-07追加）。プレイヤーごとに1回だけ実行される（内部でフラグ管理）。
    backfillTimeAttackLeaderboardIfNeeded(getPlayerKeyPrefix());
    // 【2026-09-04新設、本人指示：実際に「一度もバックアップが作られていなかった」
    // プレイヤーが見つかったことを受けての対応】以前は称号取得・自己ベスト更新等、
    // データが変化した瞬間だけscheduleBackupSync()を呼んでいたため、何もデータが
    // 変化しないままアプリを開閉していたプレイヤーは、一度もバックアップが作られない
    // ままになりうる不具合があった。上のsyncPublicProfileIfEnabled()と同じく、
    // スタート画面へ戻るたびに（＝アプリを開くたびに、ほぼ必ず一度は通る場所）
    // ここでも同期を試みることで、この取りこぼしを防ぐ。scheduleBackupSync()自体は
    // 内部で「前回と内容が変わっていなければ書き込まない」判定を持つため、
    // 呼び出し回数が増えても無駄な書き込みは増えない。
    scheduleBackupSync();
  }
});

// スタート画面の「プレイリスト」リンクと、プレイリスト一覧・詳細画面（2026-08-04追加）。
initPlaylistScreen({
  playlistList: playlistListElement,
  playlistEmptyNotice: playlistEmptyNoticeElement,
  playlistCreateInput: playlistCreateInputElement,
  playlistCreateButton: playlistCreateButtonElement,
  playlistDeleteConfirmModal: playlistDeleteConfirmModalElement,
  playlistDeleteCancelButton: playlistDeleteCancelButtonElement,
  playlistDeleteConfirmButton: playlistDeleteConfirmButtonElement,
  playlistDetailName: playlistDetailNameElement,
  playlistDetailCount: playlistDetailCountElement,
  playlistDetailList: playlistDetailListElement,
  emptyState: playlistDetailEmptyStateElement,
  continuousPlayButton: playlistDetailContinuousPlayButtonElement,
  addSongsButton: playlistDetailAddSongsButtonElement,
  onSelectPlaylist: (playlistId) => {
    playClickSound();
    renderPlaylistDetail(playlistId);
    navigateWithScrollMemory("playlistDetail");
  },
  onContinuousPlay: openContinuousPlayFromPlaylistDetail,
  onAddSongs: (playlistId) => {
    playClickSound();
    playlistAddSongsTargetId = playlistId;
    renderPlaylistAddSongsScreen(playlistId);
    navigateWithScrollMemory("playlistAddSongs");
  },
});

playlistLinkElement.addEventListener("click", () => {
  playClickSound();
  renderPlaylistList();
  navigateWithScrollMemory("playlists");
});

playlistBackButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  navigateWithScrollMemory("start");
});

// プレイリスト詳細画面の「戻る」：試聴中の曲を必ず止めてから一覧へ戻る
// （songlist-back-buttonと同じ考え方。詳細画面では曲の削除・並び替えが起きるため、
// 一覧の曲数表示が最新になるよう描き直してから戻る）。
playlistDetailBackButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  stopSongListPreview();
  renderPlaylistList();
  navigateWithScrollMemory("playlists");
});

// プレイリストへの曲追加画面（UI/UX再設計で新設）。
initPlaylistAddSongsScreen({
  title: playlistAddSongsTitleElement,
  groupsContainer: playlistAddSongsGroupsElement,
  noResultsNotice: playlistAddSongsNoResultsNoticeElement,
  searchInput: playlistAddSongsSearchInputElement,
  searchClearButton: playlistAddSongsSearchClearButtonElement,
  selectedCount: playlistAddSongsSelectedCountElement,
  submitButton: playlistAddSongsSubmitButtonElement,
  actionBanner: playlistAddSongsActionBannerElement,
  onSubmit: (playlistId) => {
    playClickSound();
    renderPlaylistDetail(playlistId);
    navigateWithScrollMemory("playlistDetail");
  },
});

// 曲追加画面の「戻る」：何も追加せず、対象にしていたプレイリストの詳細画面へ戻る。
playlistAddSongsBackButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  if (playlistAddSongsTargetId) {
    renderPlaylistDetail(playlistAddSongsTargetId);
    navigateWithScrollMemory("playlistDetail");
  } else {
    navigateWithScrollMemory("playlists");
  }
});

// 連続再生画面（2026-08-04新設、同日中に1画面構成へ改訂。UI/UX再設計で「次に再生」
// カード・再生キュー入口を追加）。
initContinuousPlayScreen({
  settingsIconButton: continuousPlaySettingsIconButtonElement,
  settingsToggle: continuousPlaySettingsToggleElement,
  settingsSummary: continuousPlaySettingsSummaryElement,
  settingsPanel: continuousPlaySettingsPanelElement,
  sourceButtons: continuousPlaySourceButtonElements,
  sourceExplain: continuousPlaySourceExplainElement,
  orderButtons: continuousPlayOrderButtonElements,
  orderExplain: continuousPlayOrderExplainElement,
  favoritesBlock: continuousPlayFavoritesBlockElement,
  favoritesOk: continuousPlayFavoritesOkElement,
  favoritesEmpty: continuousPlayFavoritesEmptyElement,
  favoritesExploreButton: continuousPlayFavoritesExploreButtonElement,
  playlistBlock: continuousPlayPlaylistBlockElement,
  playlistSummary: continuousPlayPlaylistSummaryElement,
  playlistSummaryText: continuousPlayPlaylistSummaryTextElement,
  playlistPicker: continuousPlayPlaylistPickerElement,
  playlistEmptyNotice: continuousPlayPlaylistEmptyNoticeElement,
  applyButton: continuousPlayApplyButtonElement,
  position: continuousPlayPositionElement,
  songTitle: continuousPlaySongTitleElement,
  songMeta: continuousPlaySongMetaElement,
  statusText: continuousPlayStatusTextElement,
  notice: continuousPlayNoticeElement,
  repeatButton: continuousPlayRepeatButtonElement,
  seekRow: continuousPlaySeekRowElement,
  seekRange: continuousPlaySeekRangeElement,
  currentTime: continuousPlayCurrentTimeElement,
  duration: continuousPlayDurationElement,
  controls: continuousPlayControlsElement,
  toggleButton: continuousPlayToggleButtonElement,
  prevButton: continuousPlayPrevButtonElement,
  nextButton: continuousPlayNextButtonElement,
  nextCard: continuousPlayNextCardElement,
  nextTitle: continuousPlayNextTitleElement,
  queueLink: continuousPlayQueueLinkElement,
  queueLinkCount: continuousPlayQueueLinkCountElement,
  lyricsSection: continuousPlayLyricsSectionElement,
  lyricsPanel: continuousPlayLyricsPanelElement,
  lyricsFullscreenButton: continuousPlayLyricsFullscreenButtonElement,
  emptyMessage: continuousPlayEmptyMessageElement,
  onOpenQueue: () => {
    playClickSound();
    renderQueueScreen();
    navigateWithScrollMemory("continuousPlayQueue");
  },
  onExploreFavorites: () => {
    playClickSound();
    resetSongListToDefaultView("favorites");
    navigateWithScrollMemory("songlist");
  },
  // 【2026-11-01 r8-music】再生元「選んだ曲」の［曲を選ぶ］：「曲を選んで再生」の画面を開く（戻ると連続再生の画面）
  pickedBlock: document.getElementById("continuous-play-picked-block"),
  pickedText: document.getElementById("continuous-play-picked-text"),
  pickedEditButton: document.getElementById("continuous-play-picked-edit-button"),
  onPickSongs: () => openSongPickFrom("continuousPlay"),
});

// ---- 「曲を選んで再生」（2026-11-01 r8-music・本人の依頼 R8-2） ----
// 入口：ホームの「曲を選んで再生」・楽曲・歌詞の画面・収録曲一覧・連続再生の再生元「選んだ曲」。
// どこから開いても同じ画面。［戻る］は開いた直前の画面へ。
async function openSongPickFrom(returnScreen) {
  songPickReturnScreen = returnScreen;
  await openSongPickScreen();
  navigateWithScrollMemory("songPick");
  window.scrollTo(0, 0);
}

initSongPickScreen({
  groupsContainer: document.getElementById("song-pick-groups"),
  noResultsNotice: document.getElementById("song-pick-no-results-notice"),
  visibleCount: document.getElementById("song-pick-visible-count"),
  selectVisibleButton: document.getElementById("song-pick-select-visible-button"),
  bottomSpacer: document.getElementById("song-pick-bottom-spacer"),
  searchInput: document.getElementById("song-pick-search-input"),
  searchClearButton: document.getElementById("song-pick-search-clear-button"),
  filterButtons: [...document.querySelectorAll("#song-pick-screen .song-pick-filter")],
  bar: document.getElementById("song-pick-bar"),
  barMain: document.getElementById("song-pick-bar-main"),
  barSub: document.getElementById("song-pick-bar-sub"),
  clearButton: document.getElementById("song-pick-clear-button"),
  playButton: document.getElementById("song-pick-play-button"),
  shuffleButton: document.getElementById("song-pick-shuffle-button"),
  playlistButton: document.getElementById("song-pick-playlist-button"),
  favoriteButton: document.getElementById("song-pick-favorite-button"),
  toast: document.getElementById("song-pick-toast"),
  toastText: document.getElementById("song-pick-toast-text"),
  toastAction: document.getElementById("song-pick-toast-action"),
  playlistModal: document.getElementById("song-pick-playlist-modal"),
  playlistLead: document.getElementById("song-pick-playlist-lead"),
  playlistOptions: document.getElementById("song-pick-playlist-options"),
  playlistNone: document.getElementById("song-pick-playlist-none"),
  playlistNewName: document.getElementById("song-pick-playlist-new-name"),
  playlistCreateButton: document.getElementById("song-pick-playlist-create-button"),
  playlistCancelButton: document.getElementById("song-pick-playlist-cancel-button"),
  // ［順番に再生］［シャッフル］：選んだ曲だけで連続再生を始め、連続再生の画面へ。
  // 連続再生の画面から「曲を選ぶ」で来たときは、連続再生の［戻る］の行き先をそのままにする（行き来の輪にしない）。
  onPlay: (songs, shuffle) => {
    if (songPickReturnScreen !== "continuousPlay") continuousPlayReturnScreen = "songPick";
    refreshContinuousPlayScreen({ source: "picked", songs, shuffle });
    navigateWithScrollMemory("continuousPlay");
  },
  // 追加したあとの「見る」：そのプレイリストの詳細へ（戻るとプレイリストの一覧）
  onOpenPlaylist: (playlistId) => {
    renderPlaylistDetail(playlistId);
    navigateWithScrollMemory("playlistDetail");
  },
});

// 下の帯は「曲を選んで再生」の画面にいる間だけ出す
onScreenChange((screenName) => setSongPickBarVisible(screenName === "songPick"));

songPickLinkElement.addEventListener("click", () => {
  playClickSound();
  openSongPickFrom(document.body.dataset.screen === "start" ? "start" : "musicHub");
});
songlistPickSongsLinkElement.addEventListener("click", () => {
  playClickSound();
  stopSongListPreview();
  openSongPickFrom("songlist");
});
songPickBackButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  if (songPickReturnScreen === "continuousPlay") showPickedSourceSettings();
  navigateWithScrollMemory(songPickReturnScreen);
});

// 再生キュー画面（UI/UX再設計で新設）。「戻る」は常に連続再生画面へ戻る
// （この画面は連続再生画面からしか開かないサブ画面のため、他画面のような
// 「開く前の画面を覚えておく」仕組みは不要と判断した）。
initContinuousPlayQueueScreen({
  sourceChip: continuousPlayQueueSourceChipElement,
  list: continuousPlayQueueListElement,
  actionBanner: continuousPlayQueueActionBannerElement,
});

continuousPlayQueueBackButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  navigateWithScrollMemory("continuousPlay");
});

// ミニプレイヤー（UI/UX再設計で新設）：連続再生本体・再生キュー画面以外の
// どの画面からでも、今なにが流れているかが分かるよう常時表示する。
// 本体をタップすると、今いた画面を戻り先として覚えたうえで連続再生画面を開く
// （continuousPlayReturnScreen・navigateWithScrollMemoryは他の入口と共通の仕組み）。
initMiniPlayer({
  root: miniPlayerRootElement,
  main: miniPlayerMainElement,
  title: miniPlayerTitleElement,
  status: miniPlayerStatusElement,
  time: miniPlayerTimeElement,
  toggleButton: miniPlayerToggleButtonElement,
  stopButton: miniPlayerStopButtonElement,
  onOpen: () => {
    playClickSound();
    continuousPlayReturnScreen = document.body.dataset.screen;
    refreshContinuousPlayScreen();
    navigateWithScrollMemory("continuousPlay");
  },
});

// 「連続再生」リンク（スタート画面）：開くたびに、今の再生状態（再生中ならそのまま、
// まだ何も始めていなければ設定パネルを開いた状態）に合わせて表示し直す。
continuousPlayLinkElement.addEventListener("click", () => {
  playClickSound();
  continuousPlayReturnScreen = "start";
  refreshContinuousPlayScreen();
  navigateWithScrollMemory("continuousPlay");
});

// 収録曲一覧の「連続再生で聴く」：今見ているタブ（すべて/お気に入り）を再生元にする。
songlistContinuousPlayLinkElement.addEventListener("click", () => {
  playClickSound();
  continuousPlayReturnScreen = "songlist";
  const prefillSource = getActiveSonglistTab() === "favorites" ? "favorites" : "all";
  refreshContinuousPlayScreen({ source: prefillSource });
  navigateWithScrollMemory("continuousPlay");
});

// プレイリスト詳細の「このプレイリストを連続再生」：そのプレイリストを再生元にして開く。
function openContinuousPlayFromPlaylistDetail(playlistId) {
  playClickSound();
  continuousPlayReturnScreen = "playlistDetail";
  refreshContinuousPlayScreen({ source: "playlist", playlistId });
  navigateWithScrollMemory("continuousPlay");
}

// 連続再生画面の「戻る」：本人希望により、画面を移動しても再生は止めない
// （クイズ・試聴を別途開始したときだけ、playbackCoordinator.js経由で自動的に
// 一時停止される）。開いた直前の画面（スタート/収録曲一覧/プレイリスト詳細）へ戻す。
continuousPlayBackButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  navigateWithScrollMemory(continuousPlayReturnScreen);
});

// 【2026-08-29追加、本人指示（⑭)】オリジナル問題作成モードの3種類選択画面。
// 選んだ種類を、一覧画面（プリセットの絞り込み・表示）と選曲画面（欄の出し分け・保存内容）の
// 両方へ反映してから、一覧画面へ進む。
function selectCustomQuizTypeAndGoToPresets(quizType) {
  playClickSound();
  setCustomQuizPresetsType(quizType);
  setCustomQuizType(quizType);
  renderCustomQuizPresetsScreen();
  navigateWithScrollMemory("customQuizPresets");
}

customQuizTypeSelectBackButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  navigateWithScrollMemory("start");
});
customQuizTypeSelectIntroButtonElement.addEventListener("click", () => {
  selectCustomQuizTypeAndGoToPresets(CUSTOM_QUIZ_TYPE.INTRO);
});
customQuizTypeSelectRandomPlaybackButtonElement.addEventListener("click", () => {
  selectCustomQuizTypeAndGoToPresets(CUSTOM_QUIZ_TYPE.RANDOM_PLAYBACK);
});
customQuizTypeSelectLyricsButtonElement.addEventListener("click", () => {
  selectCustomQuizTypeAndGoToPresets(CUSTOM_QUIZ_TYPE.LYRICS_QUIZ);
});
customQuizTypeSelectOutroButtonElement.addEventListener("click", () => {
  selectCustomQuizTypeAndGoToPresets(CUSTOM_QUIZ_TYPE.OUTRO_QUIZ);
});
customQuizTypeSelectInstantButtonElement.addEventListener("click", () => {
  selectCustomQuizTypeAndGoToPresets(CUSTOM_QUIZ_TYPE.INSTANT_CHALLENGE);
});

// オリジナル問題作成モード・一瞬チャレンジタイプの開始（2026-08-30新設、本人指示：後半②）。
// js/instantChallengeScreen.jsのstartInstantChallengeFromCustomPreset()が、あらかじめ選んだ
// 曲だけを出題プールにする（出題数は選んだ曲すべて＝questionCountValue:"all"固定）。
// 既存の一瞬チャレンジ問題・結果画面（#instant-challenge-question-screen等）をそのまま使う。
async function beginCustomInstantChallengeQuiz(songIds, settings) {
  const started = await startInstantChallengeFromCustomPreset(songIds, settings);
  if (!started) {
    console.warn("[オリジナル問題作成モード] 一瞬チャレンジタイプの開始に失敗しました（音源不足）", songIds);
    return;
  }
  setInstantChallengeBackLabels("customQuiz");
  showScreen("instantChallengeQuestion");
  startInstantChallengePlay();
}

// プリセットの種類（preset.quizType）に応じて、3つの開始処理のうちどれを呼ぶかを振り分ける
// 共通処理（2026-08-29追加、本人指示（⑭)）。「▶ プレイ」・プリセット詳細モーダルの
// 「▶ このセットでプレイ」の両方から使う。valueは種類に応じてdistractorModeまたは
// answerPoolSizeValueのどちらかの意味を持つ（preset自身が両方保持しているため、
// preset側の値をそのまま使えば呼び出し側で迷わない）。
async function beginCustomQuizByPreset(preset) {
  if (preset.quizType === CUSTOM_QUIZ_TYPE.LYRICS_QUIZ) {
    const started = await beginCustomLyricsQuiz(preset.songIds, {
      answerPoolSizeValue: preset.answerPoolSizeValue,
      distractorMode: preset.distractorMode,
    });
    if (!started) {
      // ごく稀なケース（対象曲の歌詞データが後から削除された等）。専用の案内欄が無いため、
      // デバッグ用にコンソールへだけ出す（js/lyricsQuizScreen.jsのlogInsufficientSongsForDebug
      // と同じ、一般利用者向け画面には出さない方針）。
      console.warn("[オリジナル問題作成モード] 歌詞クイズタイプの開始に失敗しました", preset);
    }
    return;
  }
  if (preset.quizType === CUSTOM_QUIZ_TYPE.RANDOM_PLAYBACK) {
    beginCustomRandomPlaybackQuiz(preset.songIds, preset.distractorMode);
    return;
  }
  if (preset.quizType === CUSTOM_QUIZ_TYPE.OUTRO_QUIZ) {
    beginCustomOutroQuiz(preset.songIds, preset.distractorMode);
    return;
  }
  if (preset.quizType === CUSTOM_QUIZ_TYPE.INSTANT_CHALLENGE) {
    beginCustomInstantChallengeQuiz(preset.songIds, {
      playDurationValue: preset.playDurationValue,
      answerPoolSizeValue: preset.answerPoolSizeValue,
      distractorMode: preset.distractorMode,
    });
    return;
  }
  beginCustomQuiz(preset.songIds, preset.distractorMode);
}

// オリジナル問題作成モードのプリセット一覧画面：「＋新しいセットを作る」／
// 保存済みプリセットのタップ、どちらも選曲画面（#custom-quiz-screen）を開く。
initCustomQuizPresetsScreen({
  eyebrowLabel: customQuizPresetsEyebrowLabelElement,
  listContainer: document.getElementById("custom-quiz-presets-list"),
  emptyState: document.getElementById("custom-quiz-presets-empty-state"),
  searchInput: document.getElementById("custom-quiz-presets-search-input"),
  savedBanner: document.getElementById("custom-quiz-presets-saved-banner"),
  onCreateNew: () => {
    playClickSound();
    openCustomQuizScreenForNewPreset(getCustomQuizType());
    showScreen("customQuiz");
  },
  onSelectPreset: (preset) => {
    playClickSound();
    openCustomQuizScreenForPreset(preset);
    showScreen("customQuiz");
  },
  // 「▶ プレイ」：選曲画面を経由せず直接クイズを始める。結果画面の「もう一度挑戦する」も
  // 正しく同じ内容を再開できるよう、先に「直前の開始内容」を更新しておく。
  onPlayPreset: (preset) => {
    playClickSound();
    setLastStartedCustomQuizSelection(preset.songIds, preset.distractorMode, preset.answerPoolSizeValue);
    beginCustomQuizByPreset(preset);
  },
  // 複製アイコン：一覧を離れず複製し、そのまま複製した内容の編集画面を開く
  // （複製は「少し変えて使いたい」場面が前提のため、名前や曲を調整しやすいようにする）。
  onDuplicatePreset: (preset) => {
    playClickSound();
    const duplicate = duplicatePreset(preset.id);
    if (duplicate) {
      openCustomQuizScreenForPreset(duplicate);
      showScreen("customQuiz");
    } else {
      // 【v446 verify】保存できなかった（容量など）ことを言う（前は何も起きなかった）
      showPresetActionBanner(`「${preset.name}」を複製できませんでした（この端末に保存できませんでした）`);
    }
  },
  // 一覧カードのゴミ箱アイコン（確認モーダルで確定後）：プリセットを削除し、一覧を描画し直す。
  // すでにこの一覧画面にいるので、選曲画面からの削除と違いshowScreen()は不要。
  onDeletePreset: (preset) => {
    playClickSound();
    const deleted = deletePreset(preset.id);
    renderCustomQuizPresetsScreen();
    showPresetActionBanner(deleted ? `「${preset.name}」を削除しました` : `「${preset.name}」を削除できませんでした（この端末に保存できませんでした）`);
  },
  listDeleteConfirmModal: customQuizPresetsDeleteConfirmModalElement,
  listDeleteCancelButton: document.getElementById("custom-quiz-presets-delete-cancel-button"),
  listDeleteConfirmButton: document.getElementById("custom-quiz-presets-delete-confirm-button"),
  detailModal: customQuizPresetDetailModalElement,
  detailCloseButton: document.getElementById("custom-quiz-preset-detail-close"),
  detailTitle: document.getElementById("custom-quiz-preset-detail-title"),
  detailMemo: document.getElementById("custom-quiz-preset-detail-memo"),
  detailSummary: document.getElementById("custom-quiz-preset-detail-summary"),
  detailGroups: document.getElementById("custom-quiz-preset-detail-groups"),
  detailPlayButton: document.getElementById("custom-quiz-preset-detail-play-button"),
});

// 曲IDの配列を受け取ってクイズを組み立て、開始する共通処理。
// 苦手曲モードだけでなく、将来のモードなど「曲を選んでクイズを始める」系の特別モード全般で、
// そのまま使い回せるようにしてある（「どの曲を選ぶか」は各モードの確認画面が担当し、
// ここでは選ばれた曲でクイズを始めることだけに専念する）。
// ダミー選択肢のプールは常に全曲（"all"）から選ぶ（苦手曲モード用）。
async function beginSpecialQuiz(songIds, questionCountValue, specialModeId) {
  stopTimer();
  stopAudio();
  const distractorPool = await filterSongsWithImportedAudio(filterSongsByCategory(SONGS, "all"));
  const questions = buildQuestionsFromSongIds(songIds, distractorPool);
  startSpecialQuiz(questions, questionCountValue, specialModeId);
  showScreen("quiz");
  renderQuestion();
}

// 苦手曲モード「アウトロ」タブの練習開始（2026-08-30新設、本人指示：苦手曲5系統完全分離）。
// beginSpecialQuiz()と曲の絞り込み・問題の組み立ては全く同じで、specialModeIdだけ
// "weakSongsOutro"にする。renderQuestion()側の再生位置の分岐がこのidを見て、
// アウトロクイズと同じ「曲の最後5秒」再生になる。
async function beginWeakSongsOutroPractice(songIds, questionCountValue) {
  stopTimer();
  stopAudio();
  const distractorPool = await filterSongsWithImportedAudio(filterSongsByCategory(SONGS, "all"));
  const questions = buildQuestionsFromSongIds(songIds, distractorPool);
  startSpecialQuiz(questions, questionCountValue, "weakSongsOutro");
  showScreen("quiz");
  renderQuestion();
}

// 苦手曲モード「シャッフル」タブの練習開始（2026-08-30新設、本人指示：苦手曲5系統完全分離）。
// beginCustomRandomPlaybackQuiz()と同じ考え方：曲の絞り込み・問題の組み立てはイントロ形式と
// 変わらず、再生開始位置だけをランダム再生用の種（seed）とcomputeRandomStartTimeSec()で
// ランダムにする。specialModeIdを"weakSongsShuffle"にすることで、renderQuestion()側の
// 再生位置の分岐がランダム再生（js/randomPlaybackEngine.js）を使うようになる。
async function beginWeakSongsShufflePractice(songIds, questionCountValue) {
  stopTimer();
  stopAudio();
  const distractorPool = await filterSongsWithImportedAudio(filterSongsByCategory(SONGS, "all"));
  const questions = buildQuestionsFromSongIds(songIds, distractorPool);
  generateNewRandomPlaybackSeed();
  startSpecialQuiz(questions, questionCountValue, "weakSongsShuffle");
  showScreen("quiz");
  renderQuestion();
}

// 苦手曲モードB（歌詞クイズ版）の練習開始（2026-08-29新設、本人指示）。
// beginSpecialQuiz()（イントロ側の苦手曲モードA）と対になる関数だが、エンジン自体が
// 歌詞クイズ（js/lyricsQuizScreen.js）のため別関数にしている。曲IDから問題を組み立てる
// 部分は、既存の歌詞クイズの出題エンジン（js/lyricsQuizQuestionBuilder.js）をそのまま使う
// （js/lyricsQuizScreen.jsのstartManualSelectionLyricsQuizRun参照）。
// 戻り値：実際に開始できたか（曲の歌詞データが後から削除された等で開始できない、
// ごく稀なケースをjs/weakSongsScreen.js側が案内できるようにするため）。
// 【2026-09-09改訂・本人指示：苦手曲モード全体の出題プールと回答候補プールの設計統一】
// distractorMode: "all"を渡すことで、js/lyricsQuizScreen.jsのbuildAndStartRun()内の
// 「distractorSongPool＝カテゴリー全体」という既存の分岐（オリジナル問題作成モードの
// 歌詞クイズタイプと同じ仕組み）をそのまま使う。出題される正解曲は苦手曲だけのまま、
// 回答候補（ダミー選択肢）だけは通常の歌詞クイズで利用可能な全曲から選ばれるようになる。
// 以前はここでdistractorModeを渡していなかったため、苦手曲が4曲未満の場合に回答候補が
// 苦手曲数までしか出ない問題（苦手曲モード「一瞬」と同型のバグ）を抱えていた。
async function beginWeakSongsLyricsPractice(songIds, answerPoolSizeValue) {
  const started = await startManualSelectionLyricsQuizRun(songIds, answerPoolSizeValue, "weakSongPractice", "all");
  if (!started) return false;
  playSfx(SFX_EVENTS.GAME_START);
  updateLyricsQuizBackButtonLabel();
  showScreen("lyricsQuizQuestion");
  startLyricsQuizPlay();
  return true;
}

// 【2026-12-15 v450 games係】オリジナル問題作成モード（イントロ・アウトロ・ランダム再生）の問題を作る共通の処理。
// 以前は3つの開始処理に同じ組み立てを書いていた。出題する曲・不正解の母集団の決め方は
// js/quiz.js の planCustomAudioQuiz（純粋関数・テストあり）に任せる：
//   ・出題は、選んだ曲のうちこの端末に音源がある曲だけ（以前は1曲も無いとき音源の無い曲のまま始めていた）
//   ・不正解の候補は、選んだカテゴリー（表題曲のみ/表題曲＋全員曲/全曲）のうち音源がある曲
//     （【2026-10-01 本人指示】正解プールと選択肢の母集団を分ける）。カテゴリーに音源のある曲が4曲未満のときは、
//     音源のある全曲へ広げる（以前は選択肢が4つに満たず、問題画面の描画で止まっていた）。
//   ・どうしても4択を作れない・出題できる曲が無いときは始めず、案内を出して空の配列を返す。
async function buildCustomAudioQuizQuestionsOrNotify(songIds, distractorMode) {
  const selectedSongs = SONGS.filter((song) => songIds.includes(song.id));
  // 音源の入った曲の一覧（IndexedDB）は1回だけ読み、3つの絞り込みに使い回す。
  const importedSongIds = new Set(await getImportedSongIds());
  const playableSelectedSongs = filterSongsByAvailableAudio(selectedSongs, importedSongIds);
  const allPlayableSongs = filterSongsByAvailableAudio(filterSongsByCategory(SONGS, "all"), importedSongIds);
  // 【v453 games2・§11】範囲が「選んだ曲だけ」（セトリから開いたときの既定）なら、選んだ曲で選択肢を作る（8曲未満なら全曲）。
  // カテゴリーの範囲は今まで通り（js/customQuizAnswerScope.js）
  const categoryPlayablePool = resolveCustomQuizDistractorPool({
    distractorMode,
    selectedPool: playableSelectedSongs,
    categoryPool: isSelectedSongsDistractorMode(distractorMode)
      ? null
      : filterSongsByAvailableAudio(filterSongsByCategory(SONGS, distractorMode), importedSongIds),
    allPool: allPlayableSongs,
  }).pool;
  const plan = planCustomAudioQuiz({ playableSelectedSongs, categoryPlayablePool, allPlayableSongs });
  if (!plan.ok) {
    showCustomQuizStartProblem(plan.message);
    return [];
  }
  return buildQuestionsFromSongIds(plan.questionSongIds, plan.distractorPool);
}

// オリジナル問題作成モードで始められなかった理由を出す。選曲画面から始めたときは下の帯の文字、
// 一覧の「▶ プレイ」から始めたときは一覧の上のお知らせに出る（見えていない方は何もしないのと同じ）。
function showCustomQuizStartProblem(message) {
  const actionBarCount = document.getElementById("custom-quiz-action-bar-count");
  if (actionBarCount) actionBarCount.textContent = message;
  showPresetActionBanner(message);
}

// オリジナル問題作成モード用のクイズ開始処理。beginSpecialQuiz()と違い、ダミー選択肢の
// プールを「選択した曲だけ」「全収録曲」から選べる点が異なるため、別関数にしている。
// 【2026-08-15改訂・本人指示】選曲画面（曲を選ぶ一覧）自体は「情報として見える」ことは
// 問題ないため音源の有無で絞り込まないが、実際にクイズを始める時点では、出題する曲
// （songIds）自体も音源読み込み済みの曲だけに絞り込む（音源が無い曲を選んでいても、
// 出題自体はスキップされる＝音源が無い曲がクイズ本編に登場することはなくなる）。
// 【2026-12-15 v450 改訂】以前は、出題できる曲が1つも残らない場合に絞り込み前のsongIdsのまま進めていたが、
// その場合は不正解の候補（音源のある曲）も足りず、問題画面の描画で止まることがあった。今は始めずに
// 「音源がありません」の案内を出す（buildCustomAudioQuizQuestionsOrNotify）。
async function beginCustomQuiz(songIds, distractorMode) {
  stopTimer();
  stopAudio();
  const questions = await buildCustomAudioQuizQuestionsOrNotify(songIds, distractorMode);
  if (questions.length === 0) {
    // 【2026-12-05 v438→2026-12-15 v450】出題を作れないときは始めない。理由（選んだ曲の音源がない／
    // 音源の入った曲が4曲未満）は buildCustomAudioQuizQuestionsOrNotify() が画面に出し済み。
    console.warn("[オリジナル問題作成モード] 出題を作れないため始めません（理由は画面に表示済み）", songIds);
    return;
  }
  startSpecialQuiz(questions, String(questions.length), "customQuiz");
  showScreen("quiz");
  renderQuestion();
}

// オリジナル問題作成モード・アウトロタイプの開始処理（2026-08-30新設、本人指示）。
// 曲の絞り込み・問題の組み立てはbeginCustomQuiz()と全く同じ（出題の仕組み自体はイントロと
// 共通のため）。specialModeIdを"outroQuiz"にすることで、renderQuestion()側の再生位置の分岐
// （js/main.jsのgameState.specialModeId参照）がアウトロ再生（曲の最後5秒）を使うようになる。
async function beginCustomOutroQuiz(songIds, distractorMode) {
  stopTimer();
  stopAudio();
  const questions = await buildCustomAudioQuizQuestionsOrNotify(songIds, distractorMode);
  if (questions.length === 0) {
    // 【2026-12-05 v438→2026-12-15 v450】出題を作れないときは始めない。理由（選んだ曲の音源がない／
    // 音源の入った曲が4曲未満）は buildCustomAudioQuizQuestionsOrNotify() が画面に出し済み。
    console.warn("[オリジナル問題作成モード] 出題を作れないため始めません（理由は画面に表示済み）", songIds);
    return;
  }
  // 【重要】specialModeIdは専用の"outroQuiz"（カテゴリー絞り込みの設定画面から始まった回、
  // 通常クイズに近い扱いで苦手曲モードへ合流する）とは別の"customQuizOutro"にする
  // （既存のcustomQuiz/customQuizRandomPlaybackと同じく、厳選した曲だけのプレイを
  // 苦手曲判定へ混ぜないため。js/state.jsのrecordAnswer()参照）。再生ロジック自体は
  // renderQuestion()側で両方とも同じアウトロ再生を使うようにしている。
  startSpecialQuiz(questions, String(questions.length), "customQuizOutro");
  showScreen("quiz");
  renderQuestion();
}

// オリジナル問題作成モード・ランダム再生タイプの開始処理（2026-08-29新設、本人指示（⑭)）。
// 曲の絞り込み・問題の組み立て（buildQuestionsFromSongIds）はbeginCustomQuiz()と全く同じ
// （出題する曲・ダミー選択肢の決め方自体はイントロ形式と変わらない。違うのは「曲のどこを
// 再生するか」だけ）。specialModeIdを"customQuizRandomPlayback"にすることで、
// renderQuestion()側の再生位置の分岐（js/main.jsのgameState.specialModeId参照）が
// ランダム再生（js/randomPlaybackEngine.js）を使うようになる。
async function beginCustomRandomPlaybackQuiz(songIds, distractorMode) {
  stopTimer();
  stopAudio();
  const questions = await buildCustomAudioQuizQuestionsOrNotify(songIds, distractorMode);
  if (questions.length === 0) {
    // 【2026-12-05 v438→2026-12-15 v450】出題を作れないときは始めない。理由（選んだ曲の音源がない／
    // 音源の入った曲が4曲未満）は buildCustomAudioQuizQuestionsOrNotify() が画面に出し済み。
    console.warn("[オリジナル問題作成モード] 出題を作れないため始めません（理由は画面に表示済み）", songIds);
    return;
  }
  generateNewRandomPlaybackSeed();
  startSpecialQuiz(questions, String(questions.length), "customQuizRandomPlayback");
  showScreen("quiz");
  renderQuestion();
}

// オリジナル問題作成モード・歌詞クイズタイプの開始処理（2026-08-29新設、本人指示（⑭)）。
// エンジン自体が歌詞クイズ（js/lyricsQuizScreen.js）のため、苦手曲モードBの練習開始
// （beginWeakSongsLyricsPractice）と同じ仕組みをそのまま再利用する。currentRunSourceを
// "customQuiz"にすることで、自己ベスト・称号・歌詞クイズ版の苦手曲統計のいずれにも
// 反映されない（既存のイントロ形式オリジナル問題作成モードと同じ方針。SPECIAL_MODES_DISPLAY.
// customQuizのresultNote「この結果は、自己ベスト・称号には反映されません」と揃えている）。
// 戻り値：実際に開始できたか（曲の歌詞データが後から削除された等、ごく稀なケース）。
async function beginCustomLyricsQuiz(songIds, { answerPoolSizeValue, distractorMode }) {
  const started = await startManualSelectionLyricsQuizRun(songIds, answerPoolSizeValue, "customQuiz", distractorMode);
  if (!started) return false;
  playSfx(SFX_EVENTS.GAME_START);
  updateLyricsQuizBackButtonLabel();
  showScreen("lyricsQuizQuestion");
  startLyricsQuizPlay();
  return true;
}

// 苦手曲モード確認画面の描画に使うDOM要素一式を渡して初期化する。
initWeakSongsScreen({
  availableSection: document.getElementById("weak-songs-available-section"),
  emptyState: document.getElementById("weak-songs-empty-state"),
  countValue: document.getElementById("weak-songs-count-value"),
  allLabel: document.getElementById("weak-songs-all-label"),
  chipRow: document.getElementById("weak-songs-chip-row"),
  countNotice: weakSongsCountNoticeElement,
  startButton: document.getElementById("weak-songs-start-button"),
  explanation: document.getElementById("weak-songs-explanation"),
  modeIntroButton: document.getElementById("weak-songs-mode-intro-button"),
  modeOutroButton: document.getElementById("weak-songs-mode-outro-button"),
  modeShuffleButton: document.getElementById("weak-songs-mode-shuffle-button"),
  modeLyricsButton: document.getElementById("weak-songs-mode-lyrics-button"),
  modeInstantButton: document.getElementById("weak-songs-mode-instant-button"),
  questionCountFieldset: document.getElementById("weak-songs-question-count-fieldset"),
  instantDurationFieldset: document.getElementById("weak-songs-instant-duration-fieldset"),
  instantAnswerPoolFieldset: document.getElementById("weak-songs-instant-answer-pool-fieldset"),
  instantQuestionCountFieldset: document.getElementById("weak-songs-instant-question-count-fieldset"),
  onStart: (songIds, questionCountValue) => {
    playClickSound();
    beginSpecialQuiz(songIds, questionCountValue, "weakSongs");
  },
  // 【2026-08-30追加、本人指示：苦手曲5系統完全分離】アウトロ・シャッフルタブの開始。
  onStartOutro: (songIds, questionCountValue) => {
    playClickSound();
    beginWeakSongsOutroPractice(songIds, questionCountValue);
  },
  onStartShuffle: (songIds, questionCountValue) => {
    playClickSound();
    beginWeakSongsShufflePractice(songIds, questionCountValue);
  },
  // 【2026-08-29追加】苦手曲モードB（歌詞クイズ版）の開始。開始できなかった場合
  // （対象曲の歌詞データが後から削除された等、ごく稀なケース）は、ネイティブのalert()では
  // なく既存の出題数案内欄を流用して画面内に案内を出す（本人指示に基づく既存デザインの再利用）。
  onStartLyrics: async (songIds, answerPoolSizeValue) => {
    playClickSound();
    const started = await beginWeakSongsLyricsPractice(songIds, answerPoolSizeValue);
    if (!started) {
      weakSongsCountNoticeElement.hidden = false;
      weakSongsCountNoticeElement.textContent =
        "対象曲の歌詞データが見つからないため開始できませんでした。データパックの導入状況を確認してください。";
    }
  },
  // 【2026-08-30追加、本人指示：苦手曲5系統完全分離】一瞬タブの開始。既存の
  // #instant-challenge-question-screen・#instant-challenge-result-screenをそのまま再利用する
  // （js/instantChallengeScreen.jsのstartInstantChallengeWeakSongsPractice()参照）。
  onStartInstant: async (songIds, settings) => {
    playClickSound();
    const started = await startInstantChallengeWeakSongsPractice(songIds, settings);
    if (!started) {
      weakSongsCountNoticeElement.hidden = false;
      weakSongsCountNoticeElement.textContent =
        "対象曲の音源が読み込まれていないため開始できませんでした。ホームの「データを追加・更新」から追加してください。";
      return;
    }
    setInstantChallengeBackLabels("weakSongs");
    showScreen("instantChallengeQuestion");
    startInstantChallengePlay();
  },
});

// 【2026-08-30追加、本人指示：苦手曲5系統完全分離／オリジナル問題作成モード一瞬対応】
// 苦手曲モード「一瞬」タブ・オリジナル問題作成モードからの開始中は、一瞬チャレンジ問題画面・
// 結果画面の「戻る」文言をそれぞれの遷移先に合わせて差し替える（遷移先自体はmain.js側の
// isInstantChallengeWeakSongsPractice()・isInstantChallengeFromCustomPreset()を見て
// すでに正しい画面になっているため、これは表示文言だけの調整）。
// entryMode: null（通常）| "weakSongs" | "customQuiz"
function setInstantChallengeBackLabels(entryMode) {
  const backButtonTextNode = Array.from(instantChallengeBackButtonElement.childNodes).find(
    (node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim() !== ""
  );
  const labels = {
    weakSongs: { back: "苦手曲を練習へ", setup: "← 苦手曲を練習へ戻る" },
    customQuiz: { back: "セット一覧へ", setup: "← オリジナル問題一覧へ戻る" },
  };
  const label = labels[entryMode] ?? { back: "設定に戻る", setup: "← 一瞬チャレンジ設定へ戻る" };
  if (backButtonTextNode) {
    backButtonTextNode.textContent = label.back;
  }
  instantChallengeResultSetupButtonElement.textContent = label.setup;
}

// オリジナル問題作成モードの選曲画面の描画に使うDOM要素一式を渡して初期化する。
initCustomQuizScreen({
  groupsContainer: document.getElementById("custom-quiz-groups"),
  selectedCountValue: document.getElementById("custom-quiz-selected-count-value"),
  minNotice: document.getElementById("custom-quiz-min-notice"),
  selectAllButton: document.getElementById("custom-quiz-select-all-button"),
  deselectAllButton: document.getElementById("custom-quiz-deselect-all-button"),
  searchInput: document.getElementById("custom-quiz-search-input"),
  searchClearButton: document.getElementById("custom-quiz-search-clear-button"),
  noResultsNotice: document.getElementById("custom-quiz-no-results-notice"),
  selectedOnlyCheckbox: document.getElementById("custom-quiz-selected-only-checkbox"),
  previewAudioElement: document.getElementById("custom-quiz-preview-audio"),
  previewPlayer: document.getElementById("custom-quiz-preview-player"),
  previewTitle: document.getElementById("custom-quiz-preview-title"),
  previewToggleButton: document.getElementById("custom-quiz-preview-toggle-button"),
  previewSeekBackButton: document.getElementById("custom-quiz-preview-seek-back"),
  previewSeekForwardButton: document.getElementById("custom-quiz-preview-seek-forward"),
  previewFullscreenButton: document.getElementById("custom-quiz-preview-fullscreen-button"),
  previewSeekRange: document.getElementById("custom-quiz-preview-seek-range"),
  previewCurrentTime: document.getElementById("custom-quiz-preview-current-time"),
  previewDuration: document.getElementById("custom-quiz-preview-duration"),
  previewLyricsPanel: document.getElementById("custom-quiz-preview-lyrics"),
  distractorModeFieldset: customQuizDistractorModeFieldsetElement,
  answerPoolSizeFieldset: customQuizAnswerPoolSizeFieldsetElement,
  instantDurationFieldset: customQuizInstantDurationFieldsetElement,
  instantAnswerPoolSizeFieldset: customQuizInstantAnswerPoolSizeFieldsetElement,
  lyricsRevealAudioFieldset: customQuizLyricsRevealAudioFieldsetElement,
  instantRevealAudioFieldset: customQuizInstantRevealAudioFieldsetElement,
  nameInput: document.getElementById("custom-quiz-name-input"),
  memoInput: document.getElementById("custom-quiz-memo-input"),
  nameError: document.getElementById("custom-quiz-name-error"),
  saveButton: document.getElementById("custom-quiz-save-button"),
  deleteButton: document.getElementById("custom-quiz-delete-button"),
  deleteConfirmModal: document.getElementById("custom-quiz-delete-confirm-modal"),
  deleteCancelButton: document.getElementById("custom-quiz-delete-cancel-button"),
  deleteConfirmButton: document.getElementById("custom-quiz-delete-confirm-button"),
  duplicateButton: document.getElementById("custom-quiz-duplicate-button"),
  startButton: document.getElementById("custom-quiz-start-button"),
  // 【2026-08-29改訂、本人指示（⑭)】songIds以降の第2引数は、種類によってdistractorMode
  // （イントロ・ランダム再生）またはanswerPoolSizeValue（歌詞クイズ）のどちらかの意味を持つ
  // （js/customQuizScreen.jsのhandleStart参照）。ここではgetCustomQuizType()を見て
  // beginCustomQuizByPreset()と同じ3分岐で振り分ける。
  onStart: async (songIds, distractorModeOrAnswerPoolSizeValue) => {
    playClickSound();
    const quizType = getCustomQuizType();
    if (quizType === CUSTOM_QUIZ_TYPE.LYRICS_QUIZ) {
      const started = await beginCustomLyricsQuiz(songIds, distractorModeOrAnswerPoolSizeValue);
      if (!started) {
        console.warn("[オリジナル問題作成モード] 歌詞クイズタイプの開始に失敗しました", songIds);
      }
      return;
    }
    if (quizType === CUSTOM_QUIZ_TYPE.RANDOM_PLAYBACK) {
      beginCustomRandomPlaybackQuiz(songIds, distractorModeOrAnswerPoolSizeValue);
      return;
    }
    if (quizType === CUSTOM_QUIZ_TYPE.OUTRO_QUIZ) {
      beginCustomOutroQuiz(songIds, distractorModeOrAnswerPoolSizeValue);
      return;
    }
    if (quizType === CUSTOM_QUIZ_TYPE.INSTANT_CHALLENGE) {
      // 一瞬チャレンジタイプだけは、distractorModeOrAnswerPoolSizeValueが
      // { playDurationValue, answerPoolSizeValue } のオブジェクトになる
      // （js/customQuizScreen.jsのhandleStart参照）。
      await beginCustomInstantChallengeQuiz(songIds, distractorModeOrAnswerPoolSizeValue);
      return;
    }
    beginCustomQuiz(songIds, distractorModeOrAnswerPoolSizeValue);
  },
  // 「セットを保存する」：新規プリセットとして保存し、一覧画面を最新の内容で描画し直してから戻る。
  // クイズを一度も始めなくても、この時点で保存自体は完結している
  // （保存完了バナーは、一覧に「保存できた」ことがひと目で伝わるよう添えている）。
  onSave: (presetData) => {
    playClickSound();
    // 【v446 verify】保存できなかったら、この画面に残って知らせる（前は一覧へ移って「保存しました」と出ていた）
    if (!saveNewPreset(presetData)) {
      showCustomQuizSaveError();
      return;
    }
    renderCustomQuizPresetsScreen();
    showScreen("customQuizPresets");
    showPresetActionBanner(`「${presetData.name}」を保存しました`);
  },
  // 「上書き保存する」：同じidのプリセットを更新し、一覧画面へ戻る。
  onUpdate: (id, presetData) => {
    playClickSound();
    if (!updatePreset(id, presetData)) {
      showCustomQuizSaveError();
      return;
    }
    renderCustomQuizPresetsScreen();
    showScreen("customQuizPresets");
    showPresetActionBanner(`「${presetData.name}」を更新しました`);
  },
  // 「削除する」（確認モーダルで確定後）：プリセットを削除し、一覧画面へ戻る
  // （削除したカードが消えていることが分かるよう、必ず最新の内容で描画し直す）。
  // バナーに使う名前は、削除前の保存済みデータから取得する
  // （編集中の名前欄が保存前の未確定な入力である可能性があるため）。
  onDelete: (id) => {
    playClickSound();
    const preset = getPresets().find((p) => p.id === id);
    if (!deletePreset(id)) {
      showCustomQuizSaveError(`「${preset?.name ?? ""}」を削除できませんでした（この端末に保存できませんでした）。`);
      return;
    }
    renderCustomQuizPresetsScreen();
    showScreen("customQuizPresets");
    showPresetActionBanner(`「${preset?.name ?? ""}」を削除しました`);
  },
  // 「複製する」：複製してできた新しいプリセットを、そのまま選曲画面で開き直す
  // （複製は「少し変えて使いたい」場面が前提のため、名前や曲を調整しやすいよう
  // 一覧へは戻らず、この画面のまま新しいプリセットの編集に進む）。
  onDuplicate: (id) => {
    playClickSound();
    const duplicate = duplicatePreset(id);
    if (duplicate) {
      openCustomQuizScreenForPreset(duplicate);
    } else {
      showCustomQuizSaveError("複製できませんでした（この端末に保存できませんでした）。");
    }
  },
});

// 音源の再生に失敗したときの、文を出すだけの表示処理。
// 【v455 audio4】共通のクイズ画面の1人用モードは、下の handleQuizPlaybackFailure（時間を止めて案内を出す）を使う。
// これは、どのモードの扱いにも当てはまらないときの保険として残す。
function showAudioError(message) {
  audioErrorElement.textContent = message;
  audioErrorElement.hidden = false;
}

// ===== 【v455 audio4・依頼 A§2】音源エラーのときの新しい扱い（共通のクイズ画面の1人用モード・旧ローカル対戦）=====
// 判断（モードごとの扱い・回数・記録に入るか・案内の文）は js/quizAudioErrorPolicy.js にまとめてある。
// ・まだ一度も鳴らないまま失敗：時間を止め、選択肢を押せなく（曲名も隠す）し、［もう一度再生］［この問題をとばす］を出す。
//   ［もう一度再生］で鳴ったら、その時から数える（renderQuestion をやり直すので、起点は出し直した時刻→鳴り始めに置き直される）。
//   ［この問題をとばす］は不正解・ミスにしない。記録のあるモードでは、この回を自己ベスト・ランキング・称号に入れない。
// ・鳴り始めた後に止まった（途中のエラー・画面ロック・イヤホンを外した等）：時間は止めない・選択肢も押せる。
//   小さく「止まりました［もう一度再生］」を出す。再生し直しても時間は数え直さない（聴いてから時間を消す抜け道を作らない）。
// ・正常に鳴るときは、今までと同じ流れ（追加の待ちは無い）。
// 状態：status は "loading"（鳴るのを待っている）／"audible"（一度鳴った）／"failed"（鳴らないまま失敗して案内中）。
const quizAudioState = {
  renderGeneration: 0, // renderQuestion のたびに1つ増える。古い再生の失敗の知らせを無視するため
  questionIndex: -1,
  status: "loading",
  retryCount: 0, // この問題で［もう一度再生］した回数
  pendingRetry: false, // 次の renderQuestion が「同じ問題の再生し直し」か
  failedAtMs: null, // 案内を出した時刻（止めていた時間を数えるため）
  failedTimesInRun: 0, // この回で、鳴らないまま失敗した回数（案内の文を詳しくするため）
  manualPanelOpen: false, // 【v456 audio5】手動の「🔇 音が出ない」の案内を出しているか（時間は止めていない）
  lastSourceMessage: "",
};

function getCurrentQuizAudioErrorPolicy() {
  return resolveQuizAudioErrorPolicy({ playMode: gameState.playMode, specialModeId: gameState.specialModeId });
}

// renderQuestion の最初に呼ぶ。案内を消し、選択肢を戻し、この問題の状態を作り直す。
function resetQuizAudioStateForRender() {
  quizAudioState.renderGeneration += 1;
  if (!quizAudioState.pendingRetry || quizAudioState.questionIndex !== gameState.currentIndex) {
    quizAudioState.retryCount = 0;
  }
  // 新しい回の1問目なら数え直す。【v456 audio5・v455 レビュー R-6】1問目をとばした直後も currentIndex 0・答え0件のままなので、
  // 「この回でとばした問題がある」（gameState.audioErrorSkippedCount は start* で0に戻る＝回ごとの値）なら、同じ回の続きとみなす。
  if (
    gameState.currentIndex === 0 &&
    gameState.answerLog.length === 0 &&
    !quizAudioState.pendingRetry &&
    gameState.audioErrorSkippedCount === 0
  ) {
    quizAudioState.failedTimesInRun = 0;
  }
  quizAudioState.pendingRetry = false;
  quizAudioState.questionIndex = gameState.currentIndex;
  quizAudioState.status = "loading";
  quizAudioState.failedAtMs = null;
  quizAudioState.manualPanelOpen = false;
  hideQuizAudioErrorUi();
}

function hideQuizAudioErrorUi() {
  quizAudioErrorPanelElement.hidden = true;
  quizAudioStoppedNoticeElement.hidden = true;
  choiceButtonsContainerElement.classList.remove("is-audio-error-locked");
}

// 案内を出していた時間を、この回の「止めていた時間」に足す（通常イントロ・アウトロのランキングの通しタイムから引く）。
function addQuizAudioErrorWaitTime() {
  if (quizAudioState.failedAtMs === null) return;
  gameState.audioErrorWaitMs += Math.max(0, performance.now() - quizAudioState.failedAtMs);
  quizAudioState.failedAtMs = null;
}

// 再生の失敗の知らせ（js/audio.js の onError）。questionIndex・renderGeneration は再生を始めた時点の値。
function handleQuizPlaybackFailure(questionIndex, renderGeneration, message) {
  if (renderGeneration !== quizAudioState.renderGeneration || questionIndex !== gameState.currentIndex) return;
  if (gameState.isAnswered || document.body.dataset.screen !== "quiz") return;
  const policy = getCurrentQuizAudioErrorPolicy();
  if (!policy.handled) {
    showAudioError(message);
    return;
  }
  recordAudioDiagnostic("[QUESTION] 音源エラー", {
    playMode: gameState.playMode,
    questionIndex,
    status: quizAudioState.status,
    retryCount: quizAudioState.retryCount,
    message,
  });
  if (quizAudioState.status === "failed") return; // 同じ失敗が2回届いた（onerror と play() の失敗）
  if (quizAudioState.status === "audible") {
    showQuizAudioStoppedNotice({ wasHidden: false });
    return;
  }
  quizAudioState.status = "failed";
  quizAudioState.failedAtMs = performance.now();
  quizAudioState.failedTimesInRun += 1;
  quizAudioState.lastSourceMessage = message ?? "";
  // 時間を止める（表示のタイマーとミリ秒の計測の両方）。［もう一度再生］では renderQuestion が起点を作り直す
  stopTimer();
  pauseAnswerTimer();
  stopAudio();
  showQuizAudioErrorPanel(policy);
}

function showQuizAudioErrorPanel(policy) {
  const panel = describeQuizAudioErrorPanel({
    policy,
    retryCount: quizAudioState.retryCount,
    sourceMessage: quizAudioState.lastSourceMessage,
    failedTimes: quizAudioState.failedTimesInRun,
  });
  quizAudioErrorTitleElement.textContent = panel.title;
  quizAudioErrorStatusElement.textContent = panel.status;
  quizAudioErrorTipsElement.innerHTML = "";
  panel.tips.forEach((tip) => {
    const item = document.createElement("li");
    item.textContent = tip;
    quizAudioErrorTipsElement.appendChild(item);
  });
  quizAudioErrorTipsElement.hidden = panel.tips.length === 0;
  quizAudioErrorRetryButtonElement.hidden = !panel.showRetry;
  quizAudioErrorRetryButtonElement.textContent = panel.retryLabel;
  quizAudioErrorSkipButtonElement.hidden = !panel.showSkip;
  quizAudioErrorSkipButtonElement.textContent = panel.skipLabel;
  // 再生し直せず、とばすこともできない（旧ローカル対戦で回数を使い切った）ときは、左上のボタンで中止する
  quizAudioErrorSkipNoteElement.textContent = panel.skipNote;
  // 手動の案内が開いていたら、自動の失敗の案内に切り替える（こちらは時間を止める・閉じるボタンは無い）
  quizAudioState.manualPanelOpen = false;
  quizAudioErrorCloseButtonElement.hidden = true;
  // 選択肢を押せなくし、曲名も隠す（止めている間に選択肢を読んで考えられないように）。スキップ・答えを見る・🔇も隠す
  choiceButtonElements.forEach((button) => {
    button.disabled = true;
    button.textContent = "？";
  });
  choiceButtonsContainerElement.classList.add("is-audio-error-locked");
  hideSkipAndRevealButtons();
  hideAudioTroubleButton();
  audioErrorElement.hidden = true;
  quizAudioErrorPanelElement.hidden = false;
  (panel.showRetry ? quizAudioErrorRetryButtonElement : quizAudioErrorSkipButtonElement).focus?.({ preventScroll: true });
}

// ［もう一度再生］：同じ問題を最初から出し直す。鳴ったら、その時から数える。
function retryQuizQuestionPlayback() {
  if (quizAudioState.status !== "failed") return;
  playClickSound();
  addQuizAudioErrorWaitTime();
  quizAudioState.retryCount += 1;
  quizAudioState.pendingRetry = true;
  resumeAnswerTimer();
  stopAudio();
  renderQuestion();
}

// ［この問題をとばす］：不正解にもミスにもせず、この問題を出題から外して次へ進む。
// 【v456 audio5】手動の「🔇 音が出ない」の案内の［この問題をとばす］も、同じこの関数を通る（同じ安全基準）。
// 手動のときは時間を止めていないので、addQuizAudioErrorWaitTime は何も足さず、resumeAnswerTimer も何もしない。
function skipQuizQuestionAfterAudioError() {
  const isManual = quizAudioState.manualPanelOpen;
  if (quizAudioState.status !== "failed" && !isManual) return;
  if (gameState.isAnswered) return;
  const policy = getCurrentQuizAudioErrorPolicy();
  if (!policy.allowSkip) return;
  playClickSound();
  addQuizAudioErrorWaitTime();
  resumeAnswerTimer();
  quizAudioState.manualPanelOpen = false;
  gameState.audioErrorSkippedCount += 1;
  recordAudioDiagnostic(isManual ? "[QUESTION] 手動の「音が出ない」でとばす" : "[QUESTION] 音源エラーでとばす", {
    playMode: gameState.playMode,
    questionIndex: gameState.currentIndex,
    audioErrorSkippedCount: gameState.audioErrorSkippedCount,
  });
  // タイムアタック・ランダム再生：この問題で押した（まちがえた）分を、次の問題へ持ち越さない
  if (gameState.playMode === "timeAttack" || gameState.playMode === "randomPlayback") {
    discardTimeAttackQuestionProgress();
  }
  hideQuizAudioErrorUi();
  removeCurrentQuestionAndContinue(
    "音源を再生できる問題が残らなかったため、この回は中断しました（記録には残していません）。ホームの「データを追加・更新」で音源を入れ直すか、アプリを開き直してから、もう一度お試しください。"
  );
}

// 鳴り始めた後に止まったときの小さな案内（時間は止めない）。
function showQuizAudioStoppedNotice({ wasHidden }) {
  quizAudioStoppedTextElement.textContent = describeQuizAudioStoppedNotice({ wasHidden });
  quizAudioStoppedNoticeElement.hidden = false;
}

// ［もう一度再生］（鳴った後に止まったとき）：止まった位置から続きを鳴らす。時間の起点はそのまま（数え直さない）。
// 【v455 レビュー R-2】以前は頭から鳴らし直していたため、止めては聴き直すことを何度でもできた（記録のあるモードの抜け道）。
// 決めた区間がもう終わっていれば、何も鳴らさない（案内だけ閉じる）。
function replayQuizQuestionAudioKeepingTime() {
  if (quizAudioState.status !== "audible" || gameState.isAnswered) return;
  playClickSound();
  quizAudioStoppedNoticeElement.hidden = true;
  resumeAfterUnexpectedPause();
}

// ［もう一度再生］は、自動の失敗の案内と手動の案内で行き先が違う（手動は練習系だけ・回数は別に数える）
quizAudioErrorRetryButtonElement.addEventListener("click", () => {
  if (quizAudioState.manualPanelOpen) {
    replayQuestionAfterManualAudioTrouble();
    return;
  }
  retryQuizQuestionPlayback();
});
quizAudioErrorCloseButtonElement.addEventListener("click", () => {
  playClickSound();
  closeManualAudioTroublePanel({ restoreButton: true });
});
quizAudioErrorSkipButtonElement.addEventListener("click", skipQuizQuestionAfterAudioError);
quizAudioStoppedReplayButtonElement.addEventListener("click", replayQuizQuestionAudioKeepingTime);

// 画面ロック・別のアプリ・イヤホンを外した等で、鳴っていた曲が止まったとき（js/audio.js が知らせる）。
setUnexpectedPauseListener(({ hidden }) => {
  if (document.body.dataset.screen !== "quiz" || gameState.isAnswered) return;
  if (!getCurrentQuizAudioErrorPolicy().handled) return;
  if (quizAudioState.status !== "audible") return;
  recordAudioDiagnostic("[QUESTION] 鳴った後に曲が止まった", { playMode: gameState.playMode, hidden });
  showQuizAudioStoppedNotice({ wasHidden: hidden });
});

// ===== 【2026-09-16新設・本人指示：「音が出ない」救済ボタン（第1段階・共通基盤＋オフラインモード）】=====
// iOS実機で「音源自体は正常に読み込まれているのに一瞬だけ無音になる」現象が稀に起きることへの、
// 根本原因対策（IndexedDB接続の事前ウォームアップ・unlockのタイミング調整等）とは別の
// 「最後の安全網」。ユーザー自身が気付いたときに申告できるボタンを、音源を使う問題の
// 回答収集中だけ表示する。
//
// タイムシビア／非タイムシビアの判定ロジック本体（判定根拠のコメントも含む）は、
// テストから直接検証できるようjs/audioTroubleClassification.jsへ切り出してある
// （js/main.jsはDOM要素への参照を大量に持つためテストから直接importできない）。
function isCurrentQuizAudioTroubleTimeSevere() {
  return isAudioTroubleTimeSevere({ playMode: gameState.playMode, specialModeId: gameState.specialModeId });
}

// 非タイムシビアな（記録の無い）モードで、同じ問題スロットにつき手動で鳴らし直せる回数は
// js/quizAudioErrorPolicy.js の MANUAL_AUDIO_TROUBLE_MAX_REPLAYS_PER_QUESTION（2回＝最初と合わせて3回。
// 一瞬チャレンジの MAX_SLOT_PLAYBACK_ATTEMPTS と同じ考え方）。
// 今の問題スロット（gameState.currentIndex）で、これまでに何回手動で鳴らし直したか。
// audioTroubleTrackedQuestionIndexが今のcurrentIndexと違えば「新しいスロットの1回目」と
// みなして自動的に0へリセットする（renderQuestion()の呼び出し箇所をすべて洗い出して
// フックする代わりに、参照時に自己修復させる設計。renderQuestion()自体は「次の問題を出す」
// 場合と「同じ問題を再生し直す」場合の両方から呼ばれるため、後者では回数を消してはいけない）。
let audioTroubleTrackedQuestionIndex = -1;
let audioTroubleAttemptCount = 0;

function resetAudioTroubleTrackingIfNewQuestion() {
  if (audioTroubleTrackedQuestionIndex !== gameState.currentIndex) {
    audioTroubleTrackedQuestionIndex = gameState.currentIndex;
    audioTroubleAttemptCount = 0;
  }
}

// クイズ画面に入るたび（新しい問題の描画・回答確定のたび）に呼ぶ、ボタンの表示制御。
// 「音源を使う問題の回答収集中」だけ表示する（タスク仕様どおり、カウントダウン中・
// 結果発表中・結果画面・ロビー画面では出さない）。対象外のplayMode（localBattle。
// この対戦モードは今回のタスク範囲外のため、既存の対戦モード担当ファイルには
// 一切手を加えず、ここで表示対象から外すだけにとどめる）では常に非表示にする。
// 【2026-09-16改訂・本人指示：「音が出ない」救済ボタン第2段階（オンライン対戦・個人進行系）】
// タイムアタック・ランダム再生対戦・アウトロクイズ対戦のオンライン対戦（playMode==="onlineBattle"）
// は、第1段階の時点では対象外にしていたが、今回対応する。ただし押したときの処理・確認文言が
// オフライン版（audioTroubleButtonElement）とは別物のため、DOM要素ごと分けている
// （onlineBattleAudioTroubleButtonElement）。1つの問題で両方が同時に表示されることは
// playModeで完全に排他のため起こらない。
function updateAudioTroubleButtonVisibilityForQuestion() {
  const isSupportedPlayMode = ["normal", "review", "special", "timeAttack", "randomPlayback"].includes(
    gameState.playMode
  );
  audioTroubleButtonElement.hidden = !isSupportedPlayMode;
  audioTroubleButtonElement.disabled = false;

  const isOnlineBattle = gameState.playMode === "onlineBattle";
  onlineBattleAudioTroubleButtonElement.hidden = !isOnlineBattle;
  onlineBattleAudioTroubleButtonElement.disabled = false;
}

// 【v456 audio5】手動の案内を閉じる。restoreButton：まだ答えていなければ「🔇 音が出ない」をもう一度押せるようにする。
function closeManualAudioTroublePanel({ restoreButton = false } = {}) {
  if (!quizAudioState.manualPanelOpen) return;
  quizAudioState.manualPanelOpen = false;
  quizAudioErrorPanelElement.hidden = true;
  quizAudioErrorCloseButtonElement.hidden = true;
  if (restoreButton && !gameState.isAnswered && document.body.dataset.screen === "quiz") {
    audioTroubleButtonElement.hidden = false;
    audioTroubleButtonElement.disabled = false;
  }
}

// 回答が確定した瞬間（正解・不正解・スキップ・答えを見る、タイムアタックの正解/確定不正解の
// どのルートでも）に呼ぶ、ボタンを隠す共通処理。「回答収集中だけ表示する」を保証する。
// 【2026-09-16改訂】オンライン対戦（個人進行系）の回答確定もhandleTimedChoiceClick()経由で
// この関数を呼ぶため、両方のボタンをまとめて隠す（元々どちらか一方しか表示されていないため、
// 両方隠しても無害）。
function hideAudioTroubleButton() {
  audioTroubleButtonElement.hidden = true;
  onlineBattleAudioTroubleButtonElement.hidden = true;
  // 【v456 audio5】手動の案内を開いたまま答えたら、案内も閉じる（自動の失敗の案内はここでは閉じない）
  closeManualAudioTroublePanel();
}

// 「🔇 音が出ない」を押したときの入口。
// 【v456 audio5・依頼 2】前は確認ダイアログ（window.confirm）のあと、タイム系は「この回を中断」、
// 練習系は「鳴らし直し→3回目で問題を外す」だった。いまは画面の中に案内を出し、
// ［この問題をとばす］（どのモードでも）・［もう一度再生］（練習系だけ）・［このまま答える］から選ぶ。
// 安全基準は自動で検出した失敗と同じ（js/quizAudioErrorPolicy.js の describeManualAudioTroublePanel の説明）：
//   とばした回は記録に入れない・不正解にしない・理由を結果に出す。時間は止めない（抜け道にしないため）。
// 正常に鳴っているときは、このボタンを押さない限り何も変わらない（流れ・テンポは今まで通り）。
function handleAudioTroubleButtonClick() {
  if (audioTroubleButtonElement.disabled) return; // 連打対策
  if (gameState.isAnswered) return; // 保険。回答確定後は本来ボタン自体が非表示になっている
  // 【2026-12-17 v457 battle6】全問を答え終えた・この試合だけ抜けた後などは、試合を無効にできない
  // （js/onlineAudioReportValidity.js。理由の無い申告で全員の試合を無かったことにしない）
  if (!canReportOnlineBattleAudioTroubleNow()) {
    hideAudioTroubleButton();
    return;
  }
  if (quizAudioState.status === "failed") return; // 自動の失敗の案内が出ている（そちらを使う）
  const policy = getCurrentQuizAudioErrorPolicy();
  if (!policy.handled) return; // 保険。ボタンを出すモードはすべて扱う
  audioTroubleButtonElement.disabled = true;
  playClickSound();

  // js/audio.js（第2段階でも再利用する共通基盤）へ、今の再生トークンに対する
  // 「音が出ない」申告を記録しておく（診断ログ〈audio.js 側〉に残すため。戻り値は使わない）。
  reportPlaybackTrouble();
  showManualAudioTroublePanel(policy);
}

function showManualAudioTroublePanel(policy) {
  resetAudioTroubleTrackingIfNewQuestion();
  const panel = describeManualAudioTroublePanel({
    policy,
    timeSevere: isCurrentQuizAudioTroubleTimeSevere(),
    replayCount: audioTroubleAttemptCount,
  });
  quizAudioErrorTitleElement.textContent = panel.title;
  quizAudioErrorStatusElement.textContent = panel.status;
  quizAudioErrorTipsElement.innerHTML = "";
  panel.tips.forEach((tip) => {
    const item = document.createElement("li");
    item.textContent = tip;
    quizAudioErrorTipsElement.appendChild(item);
  });
  quizAudioErrorTipsElement.hidden = panel.tips.length === 0;
  quizAudioErrorRetryButtonElement.hidden = !panel.showRetry;
  quizAudioErrorRetryButtonElement.textContent = panel.retryLabel;
  quizAudioErrorSkipButtonElement.hidden = !panel.showSkip;
  quizAudioErrorSkipButtonElement.textContent = panel.skipLabel;
  quizAudioErrorSkipNoteElement.textContent = panel.skipNote;
  quizAudioErrorCloseButtonElement.hidden = !panel.showClose;
  quizAudioErrorCloseButtonElement.textContent = panel.closeLabel;
  // 時間は止めない・選択肢もそのまま（押せば普通に答えになり、この案内は閉じる）。🔇 は案内を閉じるまで隠す
  audioTroubleButtonElement.hidden = true;
  quizAudioState.manualPanelOpen = true;
  quizAudioErrorPanelElement.hidden = false;
}

// 手動の案内の［もう一度再生］（記録の無い練習系だけ）：同じ問題を最初から出し直す。
// 今までの「🔇 を押すと鳴らし直す」と同じ処理（renderQuestion を同じ currentIndex のまま呼ぶ。成績には数えない）。
function replayQuestionAfterManualAudioTrouble() {
  if (!quizAudioState.manualPanelOpen || gameState.isAnswered) return;
  if (isCurrentQuizAudioTroubleTimeSevere()) return; // タイム系では出さない（保険）
  resetAudioTroubleTrackingIfNewQuestion();
  if (audioTroubleAttemptCount >= MANUAL_AUDIO_TROUBLE_MAX_REPLAYS_PER_QUESTION) return;
  playClickSound();
  audioTroubleAttemptCount += 1;
  quizAudioState.manualPanelOpen = false;
  stopTimer();
  stopAudio();
  renderQuestion();
}

// 今の問題を出題から外して、次の問題（無ければ結果画面）へ進む。1問も残らなければ記録せずに中断する。
// 【v455 audio4】音源エラーの［この問題をとばす］と、【v456 audio5】手動の「🔇 音が出ない」の［この問題をとばす］から呼ぶ
// （どちらも skipQuizQuestionAfterAudioError を通る）。
// abortMessage：1問も残らなかったときに出す文。
function removeCurrentQuestionAndContinue(abortMessage) {
  stopTimer();
  stopAudio();
  hideAudioTroubleButton();
  gameState.questions.splice(gameState.currentIndex, 1);
  audioTroubleTrackedQuestionIndex = -1; // 次のスロットのために追跡状態をリセットしておく

  if (gameState.questions.length === 0) {
    // 出題できる問題が1問も残らなかった場合の最終手段：安全な画面へ戻る
    // （quitCurrentQuizWithoutSavingは特別モードごとの適切な戻り先も判定してくれる）。
    quitCurrentQuizWithoutSaving();
    window.alert(abortMessage);
    return;
  }

  if (gameState.currentIndex >= gameState.questions.length) {
    // 取り除いたのがちょうど最後の1問だった場合：ここまでの内容で、モードに合った結果画面へ進む
    // 【v455 audio4】前は通常の結果画面に決め打ちだった（タイムアタック・ランダム再生では使っていなかったため）。
    showResultForCurrentPlayMode();
    return;
  }

  renderQuestion();
}

// ===== 【本人指示：「音が出ない」救済ボタン第2段階（オンライン対戦・
// 個人進行系：タイムアタック・ランダム再生対戦・アウトロクイズ対戦）】=====
// 上のオフライン版（handleAudioTroubleButtonClick）とは別のボタン（onlineBattleAudioTroubleButtonElement）
// 専用の入口。オンライン対戦のこの3モードは、js/battleModes/timeAttackBattleMode.jsの
// compareResults()を（ランダム再生・アウトロも含めて）共有しており、いずれのrule
// （normal/hard/loveChain）でも必ずelapsedMs（経過時間）を順位判定に使う、常にタイムシビアな
// モードのため、オフライン版のような「非タイムシビアなら同じ問題を再生し直す」分岐は存在しない。
// 【本人指示による再設計：試合全体無効化】早さが勝敗・記録に直結するこの3モードでは、
// 誰か1人でも本当に音が出なかった時点で試合全体の公平性が失われているため、
// 「申告した本人だけがこの試合から抜け、残りのプレイヤーだけで続行する」設計ではなく、
// 「試合全体を無効試合にし、勝敗を付けず、参加者全員分の記録を一切残さず、全員を
// 安全にロビーへ戻す」設計にしている（js/onlineBattleScreen.jsの
// abortOnlineBattleMatchDueToAudioTrouble()参照）。
function handleOnlineBattleAudioTroubleButtonClick() {
  if (onlineBattleAudioTroubleButtonElement.disabled) return; // 連打対策：押した瞬間に無効化する
  if (gameState.isAnswered) return; // 保険。回答確定後は本来ボタン自体が非表示になっている
  onlineBattleAudioTroubleButtonElement.disabled = true;

  // 【確認ダイアログについて】js/onlineBattleScreen.jsが退出確認・ホスト移譲確認等で
  // 使っているwindow.confirm()のパターンをそのまま踏襲する（上のオフライン版と同じ理由）。
  // 【本人指示による文言の作り直し】「あなただけ抜ける」ではなく、「この試合は公平に
  // 続けられないため、全員の対戦を中止してルームに戻る」という、何が起こるかが
  // 一目で分かる文言に変更した。
  const confirmed = window.confirm(
    "本当に音が出ませんでしたか？\n\nこの試合は公平に続けられないため、全員の対戦を中止してルームに戻ります。"
  );

  if (!confirmed) {
    onlineBattleAudioTroubleButtonElement.disabled = false;
    return;
  }

  // js/audio.jsの共通基盤へ申告を記録しておく（オフライン版と同じ理由、診断ログ用）。
  reportPlaybackTrouble();

  // 【2026-09-16追加】タイムアタックの正解/不正解演出後の自動進行予約（setTimeout）が
  // 残っていると、この画面を離れた後に発火して勝手に次の問題や結果画面へ進めてしまう
  // ため、quitCurrentQuizWithoutSaving()と全く同じ手順で確実に後始末してから離脱する。
  clearPendingTimeAttackAdvance();
  stopTimer();
  stopAudio();
  resetGameState();
  // 画面遷移（ルーム設定画面へ戻る）はabortOnlineBattleMatchDueToAudioTrouble()側が
  // 自分の持つ最新のroom情報を使って行う（js/onlineBattleScreen.js側の設計に合わせる）。
  abortOnlineBattleMatchDueToAudioTrouble();
}

// 自己ベストのチップに表示する、出題数・カテゴリの短縮ラベルは js/homeScreen.js の formatIntroBest にある
// （2026-10-30：ホーム案Fのイントロクイズの板と同じ文を使うため、ここから移した。表記は今までと同じ。
// 出題数の「全曲」とカテゴリの「全曲」が紛らわしいため、出題数側だけ「全問」と表記して区別する）。

// スタート画面で選択中の出題数・カテゴリに対応する自己ベストを表示する。
// ラジオボタンが切り替わるたびと、スタート画面に戻るたびに呼び出す。
function updateModeBestScoreDisplay() {
  const questionCountValue = document.querySelector('input[name="question-count"]:checked').value;
  const categoryFilterValue = document.querySelector('input[name="category-filter"]:checked').value;
  const best = getHighScore(questionCountValue, categoryFilterValue);
  const display = formatIntroBest(questionCountValue, categoryFilterValue, best);

  modeBestConditionElement.textContent = display.condition;
  modeBestValueElement.textContent = display.value;
  modeBestChipElement.classList.toggle("is-empty", best === 0);
}

// カテゴリの選択肢に、現在の対象曲数を添える。SONGSから毎回数え直すので、
// 新曲・アルバム曲・配信限定曲を追加しても自動的に数字が更新される。起動時に1回だけ呼べばよい。
function updateCategoryCountHints() {
  document.querySelectorAll(".count-hint[data-category-count]").forEach((hintElement) => {
    const categoryFilterValue = hintElement.dataset.categoryCount;
    const count = filterSongsByCategory(SONGS, categoryFilterValue).length;
    hintElement.textContent = `${count}曲`;
  });
}

// 選んだ出題数が、選んだカテゴリ・音源読み込み済みの対象曲数を上回っているときだけ、
// 「実際は何問になるか」を事前に案内する。ラジオボタンが切り替わるたびに呼び出す。
// resolveQuestionCount自体（quiz.js）はすでに曲数に収まるよう切り詰める作りなので、
// ここでは同じ考え方でその結果を先に見せているだけで、出題ロジックには手を加えていない。
// 【2026-08-15改訂】音源未読み込みの曲も出題対象から除外されるようになったため、
// 「対象曲数」はカテゴリの絞り込みだけでなく音源の読み込み状況も反映する（非同期）。
async function updateQuestionCountNotice() {
  const questionCountValue = document.querySelector('input[name="question-count"]:checked').value;
  const categoryFilterValue = document.querySelector('input[name="category-filter"]:checked').value;

  if (questionCountValue === "all") {
    questionCountNoticeElement.hidden = true;
    return;
  }

  const categoryPool = filterSongsByCategory(SONGS, categoryFilterValue);
  const playablePool = await filterSongsWithImportedAudio(categoryPool);
  const poolSize = playablePool.length;
  const requestedCount = Number(questionCountValue);
  if (requestedCount > poolSize) {
    questionCountNoticeElement.textContent = `対象曲数が${questionCountValue}曲未満のため、全${poolSize}問を出題します`;
    questionCountNoticeElement.hidden = false;
  } else {
    questionCountNoticeElement.hidden = true;
  }
}

// 得点カウントアップ演出にかける時間。
const SCORE_COUNT_UP_DURATION_MS = 800;

// 合計得点を0から実際の点数まで、アニメーションしながらカウントアップ表示する。
// 「モーションを減らす」設定が有効な環境では、演出をせず即座に最終的な点数を表示する。
function animateScoreCountUp(finalScore) {
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (prefersReducedMotion) {
    totalScoreElement.textContent = `合計得点: ${finalScore}点`;
    return;
  }

  playCountUpSound();
  const startTime = performance.now();

  function step(now) {
    const progress = Math.min(1, (now - startTime) / SCORE_COUNT_UP_DURATION_MS);
    const currentScore = Math.floor(finalScore * progress);
    totalScoreElement.textContent = `合計得点: ${currentScore}点`;

    if (progress < 1) {
      requestAnimationFrame(step);
    }
  }

  requestAnimationFrame(step);
}

// タイマーの経過秒数表示を更新する。
function updateTimerDisplay(elapsedSec) {
  timerDisplayElement.textContent = `経過: ${elapsedSec}秒`;
}

// 正解の選択肢に「is-correct」（キラキラ演出）、選んでしまった不正解の選択肢に
// 「is-wrong」（シェイク演出）のクラスを付ける。selectedChoiceIdがnullなら
// （＝時間切れで何も選んでいない）正解の表示だけを行う。
function markChoiceButtons(selectedChoiceId) {
  const question = getCurrentQuestion();
  choiceButtonElements.forEach((button, index) => {
    const choice = question.choices[index];
    if (choice.id === question.song.id) {
      button.classList.add("is-correct");
    } else if (choice.id === selectedChoiceId) {
      button.classList.add("is-wrong");
    }
  });
}

// 次の問題を表示する前に、前の問題の演出クラス・無効化状態を消しておく。
// disabledのリセットは、タイムアタック（ノーマルルール）で前の問題で無効化した
// ボタンが次の問題に持ち越されないようにするためのもの。他のモードでは
// ボタンを無効化することがないため、ここで一律にリセットしても影響はない。
function clearChoiceButtonStates() {
  choiceButtonElements.forEach((button) => {
    button.classList.remove("is-correct", "is-wrong");
    button.disabled = false;
  });
}

// 次の問題があればそれを表示し、なければ結果画面を表示する共通処理。
// 「次へ」ボタン・スキップの両方から呼ばれる。
function goToNextQuestionOrResult() {
  // 【v453 games2・§7 二重保存】最後の問題の［次へ］が同じ瞬間に2回届くと、結果の保存（プレイ履歴など）が2回走り、
  // 同じ回が2件残っていた（画面操作で確認：通常イントロ・アウトロで履歴 +2）。問題の画面にいないとき
  // （もう結果へ進んだ・途中でやめた）は何もしない。問題の途中の［次へ］・自動で進む予約は、どれも問題の画面から呼ばれる
  if (document.body.dataset.screen !== "quiz") return;
  const hasMoreQuestions = advanceToNextQuestion();
  if (hasMoreQuestions) {
    renderQuestion();
    return;
  }

  showResultForCurrentPlayMode();
}

// 遊んでいるモードの結果画面を出す（最後の問題を終えたとき・最後の問題を音源エラーでとばしたとき）。
function showResultForCurrentPlayMode() {
  // タイムアタックは、既存の結果画面（result）ではなく専用の結果画面に飛ばす。
  // 自己ベスト判定・保存もrenderTimeAttackResult()の中で完結している。
  if (gameState.playMode === "timeAttack") {
    renderTimeAttackResult();
    showScreen("timeAttackResult");
    return;
  }

  // ランダム再生クイズも、既存の結果画面（result）ではなく専用の結果画面に飛ばす。
  // タイムアタックと同じ考え方だが、自己ベストの保存先だけが別（js/randomPlaybackScore.js）。
  if (gameState.playMode === "randomPlayback") {
    showRandomPlaybackResult();
    return;
  }

  renderResult();
  showScreen("result");
}

// 回答済みになったときに、スキップ・答えを見るボタンを隠す共通処理。
// （選択肢クリック・スキップ・答えを見る、どのルートで回答済みになっても呼ぶ）
function hideSkipAndRevealButtons() {
  skipButtonElement.hidden = true;
  revealButtonElement.hidden = true;
}

// 正解時・不正解時（ハード／LOVE連チャン）の自動遷移までの間（演出を見せる時間）。
// 正解は一瞬でよいので短め、不正解は「どれが正解だったか」を読み取れるよう少し長めにしている。
const TIME_ATTACK_CORRECT_ADVANCE_DELAY_MS = 200;
const TIME_ATTACK_WRONG_REVEAL_DELAY_MS = 430;

// 上記の演出時間のあいだに予約したsetTimeoutのID。「タイトルへ」で中断されたときに
// 確実に取り消すために保持しておく（保持しないと、中断して別の画面に移った後で
// タイマーが発火し、勝手に結果画面へ飛ばされる/次の問題が描画される、という不具合になる）。
let pendingTimeAttackAdvanceTimeoutId = null;

function scheduleTimeAttackAdvance(callback, delayMs) {
  clearPendingTimeAttackAdvance();
  pendingTimeAttackAdvanceTimeoutId = window.setTimeout(() => {
    pendingTimeAttackAdvanceTimeoutId = null;
    callback();
  }, delayMs);
}

function clearPendingTimeAttackAdvance() {
  if (pendingTimeAttackAdvanceTimeoutId === null) return;
  window.clearTimeout(pendingTimeAttackAdvanceTimeoutId);
  pendingTimeAttackAdvanceTimeoutId = null;
}

// 【2026-09-06新設・本人指示：オンライン正解音設定とオフライン効果音設定を完全分離】
// 正解・不正解の音は、handleTimedChoiceClick()・handleNormalChoiceClick()等、
// タイムアタック系オフラインモードとオンライン対戦（gameState.playMode === "onlineBattle"）
// の両方から共通で呼ばれる。オンライン対戦中だけ、オフラインのsfxMasterEnabled等とは別の
// 独立したsfxOnlineResultEnabledフラグ（js/soundManager.jsのplayOnlineResultSfx()）で
// 判定する。呼び出し元を1箇所に集約することで、分岐漏れを防ぐ。
function playAnswerResultSfx(eventName) {
  if (gameState.playMode === "onlineBattle") {
    playOnlineResultSfx(eventName);
  } else {
    playSfx(eventName);
  }
}

// タイムアタック専用の選択肢クリック処理。
// 通常モードの「正解！次へ」のような手動確認は挟まず、短い演出のあと自動で次に進む。
// ノーマルルール：不正解の選択肢はその場で無効化するだけで、問題そのものは終わらせない
// （正解するまでgameState.isAnsweredはfalseのままにし、他の選択肢を選び直せるようにする。
// 遅延も挟まず、テンポを落とさない）。
// ハード・LOVE連チャンルール：1回間違えたら、押した選択肢を赤、本当の正解を黄色で少しだけ見せてから、
// 自動で次の問題（ハード）または結果画面（LOVE連チャン）へ進む。
// タイムアタック・対戦モード共通：正解/不正解のクリック処理の本体。
// ノーマル/ハード/LOVE連チャンのルール分岐・ボタンの色演出・記録は、この2つのモードで
// 完全に同じ（対戦モードは「タイムアタックと全く同じ進め方を、対戦用の問題で行う」ため）。
// 「次の問題へ進む処理」と「（LOVE連チャンで）その場でゲームが終わったときの処理」だけを
// 呼び出し側から受け取ることで、コードを2重に持たないようにしている。
//
// onAdvance : 正解した／ハードで即座に次へ進めるとき呼ぶ（残り問題があるかどうかの判定も
//             呼び出し側の責務。既存のgoToNextQuestionOrResult()と同じ形にすること）。
// onRunEnd  : LOVE連チャンで1回間違えて、残りの問題を待たずゲームが終わるときだけ呼ぶ。
function handleTimedChoiceClick(selectedChoice, { onAdvance, onRunEnd }) {
  // 他の操作とほぼ同時に起きても二重に処理しないためのガード。
  // ノーマルルールの不正解時はisAnsweredをtrueにしないため、このガードに引っかからず
  // 続けて他の選択肢を選べる。
  if (gameState.isAnswered) return;

  const question = getCurrentQuestion();
  const isCorrect = selectedChoice.id === question.song.id;
  const rule = getCurrentTimeAttackRule();

  // 押した選択肢の曲名を、正解・不正解を問わず記録しておく（タイムアタック履歴の詳細表示用。
  // 対戦モードはこの詳細を履歴として保存しないが、記録すること自体は無害なのでそのまま呼ぶ）。
  registerTimeAttackSelection(selectedChoice.title);

  if (isCorrect) {
    gameState.isAnswered = true;
    hideAudioTroubleButton();
    stopTimer();
    stopAudio();
    playAnswerResultSfx(SFX_EVENTS.QUIZ_CORRECT);
    markChoiceButtons(selectedChoice.id); // 押した（＝正解の）選択肢だけを黄色く光らせる
    choiceButtonElements.forEach((button) => {
      button.disabled = true;
    });
    recordTimeAttackAnswer({ elapsedMs: getElapsedMsSincePlaybackStart(), isCorrect: true, question });
    // 【2026-12-15 v450 レビュー M2】確定した1問を、次へ進む演出を待たずに続きの記録へ残す（オンライン対戦だけ）。
    saveOnlineBattleResumeProgress();
    scheduleTimeAttackAdvance(onAdvance, TIME_ATTACK_CORRECT_ADVANCE_DELAY_MS);
    return;
  }

  playAnswerResultSfx(SFX_EVENTS.QUIZ_WRONG);

  if (rule === TIME_ATTACK_RULE.NORMAL) {
    // ノーマルルール：この選択肢だけ赤くして無効化する。正解はまだ明かさず、
    // 遅延なしですぐ残りの選択肢から選び直せるようにする（テンポを落とさない）。
    registerTimeAttackMiss();
    // 【2026-12-15 v450 レビュー M2】オンライン対戦は、このミスを続きの記録にすぐ残す（閉じて消せないように）。
    saveOnlineBattleResumeProgress();
    const wrongButtonIndex = question.choices.findIndex((choice) => choice.id === selectedChoice.id);
    if (wrongButtonIndex !== -1) {
      choiceButtonElements[wrongButtonIndex].classList.add("is-wrong");
      choiceButtonElements[wrongButtonIndex].disabled = true;
    }
    return;
  }

  // ハード・LOVE連チャンは、どちらも「1回間違えたらその問題は即確定」という点までは共通。
  // 押した選択肢を赤、本当の正解を黄色で表示してから（markChoiceButtons）、少し間を置いて進める。
  // LOVE連チャンだけ、さらに残りの問題を待たずゲーム自体をその場で終了させる
  // （markTimeAttackRunFailed()で「全問クリアできなかった」ことを記録する）。
  gameState.isAnswered = true;
  hideAudioTroubleButton();
  stopTimer();
  stopAudio();
  registerTimeAttackMiss();
  markChoiceButtons(selectedChoice.id);
  choiceButtonElements.forEach((button) => {
    button.disabled = true;
  });
  recordTimeAttackAnswer({ elapsedMs: getElapsedMsSincePlaybackStart(), isCorrect: false, question });

  if (rule === TIME_ATTACK_RULE.LOVE_CHAIN) {
    markTimeAttackRunFailed();
    // 【2026-12-15 v450 レビュー M2】不正解（脱落）を、正解を見せる演出の前に続きの記録へ残す
    // （閉じて戻って同じ問題を答え直すことができないように。オンライン対戦だけ）。
    saveOnlineBattleResumeProgress();
    scheduleTimeAttackAdvance(onRunEnd, TIME_ATTACK_WRONG_REVEAL_DELAY_MS);
    return;
  }
  saveOnlineBattleResumeProgress();

  scheduleTimeAttackAdvance(onAdvance, TIME_ATTACK_WRONG_REVEAL_DELAY_MS);
}

function handleTimeAttackChoiceClick(selectedChoice) {
  handleTimedChoiceClick(selectedChoice, {
    onAdvance: goToNextQuestionOrResult,
    onRunEnd: () => {
      renderTimeAttackResult();
      showScreen("timeAttackResult");
    },
  });
}

// ランダム再生クイズ専用の結果画面表示。js/randomPlaybackScreen.jsのrenderRandomPlaybackResult()に
// 出題数・カテゴリを渡す必要があるため、getLastTimeAttackSelection()（進行エンジンを共有している
// ため、ここにこのプレイの出題数・カテゴリが残っている）から取得する。
function showRandomPlaybackResult() {
  const { questionCountValue, categoryFilterValue } = getLastTimeAttackSelection();
  renderRandomPlaybackResult(questionCountValue, categoryFilterValue);
  showScreen("randomPlaybackResult");
}

// ランダム再生クイズの選択肢クリック処理。ルール進行はタイムアタックと完全に共通
// （上のhandleTimedChoiceClick）。違うのは「終わったときの行き先」だけ：
// ランダム再生専用の結果画面へ進み、タイムアタックの自己ベスト・履歴には一切保存しない。
function handleRandomPlaybackChoiceClick(selectedChoice) {
  handleTimedChoiceClick(selectedChoice, {
    onAdvance: goToNextQuestionOrResult,
    onRunEnd: showRandomPlaybackResult,
  });
}

// 対戦モードの選択肢クリック処理。ルール進行はタイムアタックと完全に共通（上のhandleTimedChoiceClick）。
// 違うのは「終わったときの行き先」だけ：対戦専用の結果画面へ進み、自己ベスト・タイムアタック履歴には
// 一切保存しない（js/localBattleScreen.jsのfinishBattlePlay参照）。
function handleBattleChoiceClick(selectedChoice) {
  handleTimedChoiceClick(selectedChoice, {
    onAdvance: goToNextBattleQuestionOrResult,
    onRunEnd: finishBattlePlay,
  });
}

// 選択肢ボタンをクリックしたときの処理。
// 正解なら経過秒数に応じた段階式のボーナス、不正解なら0点として記録する。
function handleChoiceClick(selectedChoice) {
  // タイムアタック・対戦モードだけは進め方が大きく異なるため、専用の処理に完全に任せる
  // （既存の通常/復習/特別モードのロジックには一切触れない）。
  if (gameState.playMode === "timeAttack") {
    handleTimeAttackChoiceClick(selectedChoice);
    return;
  }
  if (gameState.playMode === "randomPlayback") {
    handleRandomPlaybackChoiceClick(selectedChoice);
    return;
  }
  if (gameState.playMode === "localBattle") {
    handleBattleChoiceClick(selectedChoice);
    return;
  }
  if (gameState.playMode === "onlineBattle") {
    handleOnlineBattleChoiceClick(selectedChoice);
    return;
  }

  // 他の操作とほぼ同時に起きても二重に処理しないためのガード。
  if (gameState.isAnswered) return;
  gameState.isAnswered = true;
  hideAudioTroubleButton();
  stopTimer();
  hideSkipAndRevealButtons();

  const question = getCurrentQuestion();
  const isCorrect = selectedChoice.id === question.song.id;
  // 無音の頭出しはaudio.js側で再生位置をずらして対応済みなので、
  // ここではもう曲ごとの無音秒数を差し引かない（elapsedSecがそのまま実際の聴取時間になる）。
  const points = isCorrect ? calculateScore(gameState.elapsedSec) : 0;
  recordAnswer(isCorrect ? "correct" : "wrong", points, getElapsedMsSincePlaybackStart());
  // 【2026-08-16追加】ランキング参加用のセッション所要時間の終了地点。「次へ」ボタンで
  // 結果画面へ移動する操作より前、通常プレイの最後の問題に自力で正解した瞬間だけを記録する
  // （本人指示：システム側の待ち時間・演出時間は含めない）。復習・特別モードはランキング対象外
  // のため対象外（playMode==="normal"のときだけ）。
  // 【2026-08-30追加、本人指示（後半③）】アウトロクイズ（通常導線）だけは例外的にランキング
  // 対象のため、こちらも対象に含める（customQuizOutro等は含まない、specialModeId==="outroQuiz"の
  // ときだけ）。
  const isOutroQuizDedicatedFlow = gameState.playMode === "special" && gameState.specialModeId === "outroQuiz";
  if (
    isCorrect &&
    (gameState.playMode === "normal" || isOutroQuizDedicatedFlow) &&
    gameState.currentIndex === gameState.questions.length - 1
  ) {
    gameState.quizFinishedAtMs = performance.now();
  }
  markChoiceButtons(selectedChoice.id);
  if (isCorrect) {
    playCorrectSound();
  } else {
    playWrongSound();
  }

  feedbackElement.textContent = isCorrect
    ? `正解！ +${points}点`
    : `不正解…（正解は${quoteTitle(question.song.title)}）`;
  // 正解/不正解を文字色でも一目で分かるようにするための、見た目だけのクラス切り替え
  feedbackElement.classList.toggle("is-correct", isCorrect);
  feedbackElement.classList.toggle("is-wrong", !isCorrect);
  feedbackElement.hidden = false;
  nextButtonElement.hidden = false;
}

// 「スキップ」ボタンを押したときの処理。
// 0点として記録し、正解は見せずにそのまま次の問題（または結果画面）へ進める。
function handleSkip() {
  if (gameState.playMode === "randomPlayback") {
    handleRandomPlaybackSkip();
    return;
  }
  if (gameState.isAnswered) return;
  gameState.isAnswered = true;
  hideAudioTroubleButton();
  stopTimer();
  stopAudio();
  playClickSound();

  recordAnswer("skip", 0, getElapsedMsSincePlaybackStart());
  goToNextQuestionOrResult();
}

// 「答えを見る」ボタンを押したときの処理。
// 0点として記録し、正解の曲名を表示してから「次へ」ボタンで進めるようにする。
function handleReveal() {
  if (gameState.playMode === "randomPlayback") {
    handleRandomPlaybackReveal();
    return;
  }
  if (gameState.isAnswered) return;
  gameState.isAnswered = true;
  hideAudioTroubleButton();
  stopTimer();
  stopAudio();
  hideSkipAndRevealButtons();

  const question = getCurrentQuestion();
  recordAnswer("reveal", 0, getElapsedMsSincePlaybackStart());
  markChoiceButtons(null);
  playWrongSound();
  feedbackElement.textContent = `正解は${quoteTitle(question.song.title)}でした`;
  feedbackElement.hidden = false;
  nextButtonElement.hidden = false;
}

// 【2026-09-15追加、本人指示：通常ランダム再生のUXを通常イントロ／アウトロへ統一】
// 通常のランダム再生クイズ（playMode:"randomPlayback"）用の「スキップ」。
// 見た目・操作は通常イントロの handleSkip と同じ（音源停止・クリック音・すぐ次へ）だが、
// 記録はタイムアタックのエンジン（recordTimeAttackSkip＝その問題を不正解・ミス＋1として確定）へ行う。
// 通常ランダム再生の内部ルールは normal 固定（js/randomPlaybackScreen.js の RANDOM_PLAYBACK_RULE）で、
// 不正解時は isAnswered が true にならない（選び直せる）設計のため、途中で何度か外した後でもスキップできる。
function handleRandomPlaybackSkip() {
  if (gameState.isAnswered) return;
  gameState.isAnswered = true;
  hideAudioTroubleButton();
  stopTimer();
  stopAudio();
  hideSkipAndRevealButtons();
  playClickSound();
  choiceButtonElements.forEach((button) => {
    button.disabled = true;
  });

  const question = getCurrentQuestion();
  recordTimeAttackSkip({ elapsedMs: getElapsedMsSincePlaybackStart(), question, resolution: "skip" });
  goToNextQuestionOrResult();
}

// 通常のランダム再生クイズ用の「答えを見る」。通常イントロの handleReveal と同じく、
// 正解の選択肢を表示し、自動では進まず「次へ」を押すまで待つ（本人指示：3モードで操作感を統一）。
// 記録は handleRandomPlaybackSkip と同じ（不正解・ミス＋1）。「次へ」で次の問題（または結果画面）へ進む。
function handleRandomPlaybackReveal() {
  if (gameState.isAnswered) return;
  gameState.isAnswered = true;
  hideAudioTroubleButton();
  stopTimer();
  stopAudio();
  hideSkipAndRevealButtons();
  choiceButtonElements.forEach((button) => {
    button.disabled = true;
  });

  const question = getCurrentQuestion();
  recordTimeAttackSkip({ elapsedMs: getElapsedMsSincePlaybackStart(), question, resolution: "reveal" });
  markChoiceButtons(null);
  playWrongSound();
  feedbackElement.textContent = `正解は${quoteTitle(question.song.title)}でした`;
  feedbackElement.classList.remove("is-correct");
  feedbackElement.classList.add("is-wrong");
  feedbackElement.hidden = false;
  nextButtonElement.hidden = false;
}

// 出題の進み具合を示すドットを表示する。
// 答え終えた問題は塗りつぶし、今の問題は少し大きく強調し、まだの問題は白抜きにする。
function renderProgressDots() {
  progressDotsElement.innerHTML = "";
  gameState.questions.forEach((_, index) => {
    const dot = document.createElement("span");
    dot.classList.add("dot");
    if (index < gameState.currentIndex) {
      dot.classList.add("is-done");
    } else if (index === gameState.currentIndex) {
      dot.classList.add("is-current");
    }
    progressDotsElement.appendChild(dot);
  });
}

// クイズ画面左上の「タイトルへ」（中断ボタン）と、その確認モーダルの文言を、
// 今のモードに合わせて切り替える。特別モードのクイズ中（playMode==="special"）だけ、
// そのモードの確認/一覧画面に戻れるよう文言・戻り先を差し替え、それ以外（通常プレイ・復習）は
// 従来通り常に「タイトルへ」にする。
// 復習クイズ中は、特別モードから来た場合も含めて一律「🔁復習」表示にしている既存の方針
// （renderQuestion内のprogressPrefix）に合わせ、ここでもreviewは対象外にしている。
function updateQuizQuitDisplay() {
  const isSpecial = gameState.playMode === "special";
  const isTimeAttack = gameState.playMode === "timeAttack";
  const isRandomPlayback = gameState.playMode === "randomPlayback";
  const isLocalBattle = gameState.playMode === "localBattle";
  const isOnlineBattle = gameState.playMode === "onlineBattle";
  const display = isSpecial ? SPECIAL_MODES_DISPLAY[gameState.specialModeId] : null;

  if (isTimeAttack) {
    // タイムアタックはモードが1種類しかないため、SPECIAL_MODES_DISPLAYのような
    // 一覧テーブルは作らず、ここに直接文言を書く。
    quizBackButtonLabelElement.textContent = "設定画面へ";
    quizQuitConfirmTitleElement.textContent = "タイムアタックを中断して設定画面に戻りますか？";
    quizQuitConfirmButtonElement.textContent = "設定画面に戻る";
    quizQuitRestartButtonElement.hidden = false;
    return;
  }

  if (isRandomPlayback) {
    // ランダム再生クイズもタイムアタックと同じ考え方（結果画面を経由せず設定画面へ戻る）。
    quizBackButtonLabelElement.textContent = "設定画面へ";
    quizQuitConfirmTitleElement.textContent = "ランダム再生クイズを中断して設定画面に戻りますか？";
    quizQuitConfirmButtonElement.textContent = "設定画面に戻る";
    quizQuitRestartButtonElement.hidden = false;
    return;
  }

  if (isLocalBattle) {
    // 対戦モードは中断すると、その対戦自体を諦めることになる（対戦コードを作り直す必要がある）。
    // 【2026-08-29追加、本人指示（追加5）】「やり直す」は対戦モード（ローカル・オンライン）では
    // 安全に成立しない（対戦相手・ルームの状態が絡むため）ため表示しない。
    quizBackButtonLabelElement.textContent = "対戦をやめる";
    quizQuitConfirmTitleElement.textContent = "対戦を中断してホームに戻りますか？（この対戦の結果コードは作られません）";
    quizQuitConfirmButtonElement.textContent = "対戦をやめる";
    quizQuitRestartButtonElement.hidden = true;
    return;
  }

  if (isOnlineBattle) {
    // オンライン対戦も中断すると結果を送信しない（ローカル対戦と同じ考え方）。
    // ルームからは退出するが、他の参加者はそのまま対戦を続けられる。
    quizBackButtonLabelElement.textContent = "対戦をやめる";
    quizQuitConfirmTitleElement.textContent = "対戦を中断してルームを退出しますか？（あなたの結果は送信されません）";
    quizQuitConfirmButtonElement.textContent = "対戦をやめる";
    quizQuitRestartButtonElement.hidden = true;
    return;
  }

  // 通常プレイ・復習・特別モード（苦手曲モードA・オリジナル問題作成モード）は
  // すべて「やり直す」を表示する。
  quizQuitRestartButtonElement.hidden = false;
  quizBackButtonLabelElement.textContent = display?.quizBackLabel ?? "タイトルへ";
  quizQuitConfirmTitleElement.textContent = display?.quizQuitTitle ?? "クイズを中断してタイトルに戻りますか？";
  quizQuitConfirmButtonElement.textContent = display?.quizQuitConfirmLabel ?? "タイトルに戻る";
}

// アウトロクイズの再生時間（本人指示：5秒固定）。
const OUTRO_QUIZ_PLAY_DURATION_SEC = 5;

// 【2026-11-XX新設・本人指示：最優先1（モード名表示の完成）】共通クイズ画面
// （#question-progress）は、通常プレイ・タイムアタック・ローカル対戦・オンライン対戦・
// ランダム再生クイズ・アウトロクイズ・苦手曲モード・オリジナル問題作成モードなど、
// 非常に多くの入口が共有している。「今どの種類（イントロ／ランダム再生／アウトロ）を
// 遊んでいるか」を一意に判断できる単一のgameStateフィールドがこれまで存在しなかったため、
// 新しいフィールドを追加する代わりに、renderQuestion()内の実際の音源再生位置判定
// （このすぐ下のif/elseチェーン。gameState.playMode・getCurrentTimeAttackVariant()・
// getPlaybackType(onlineBattleGameMode)・gameState.specialModeIdを見て、どの位置から
// 曲を再生するかを既に正しく決めている、対戦の公平性にも関わる既存のロジック）と
// 完全に同じ条件分岐をこの関数でも辿るだけにした。この既存ロジックが間違っていれば
// 音源の再生位置自体が既に壊れているはずなので、ここに新しい判定ミスが入り込む余地がない
// （「後から見た目のためだけに作った判定」ではなく「既に他の目的で正しさが保証されている
// 判定」に相乗りする設計）。
//
// special（苦手曲モード・オリジナル問題作成モード）・review（復習）は、
// SPECIAL_MODES_DISPLAYの絵文字接頭辞・「🔁 復習」という既存の表示が既にモードの種類を
// 伝えているため、この関数の対象外のまま変更していない（本人指示：「既に十分明確な
// 画面には、無理に追加しなくても構いません」）。
//
// 巨大な見出しは増やさず、既存の進捗表示への短い接頭辞の追記だけにとどめている
// （本人指示：「回答領域を狭くしないことを優先」）。オンライン対戦は、その場で
// gameMode文字列から既存のgetModeLabel()（js/battleModes/index.jsの各モードファイルが
// 持つexport const label、既にロビー等の表示と完全に同じ文言）をそのまま使うため、
// 表示名を新しく作らず・二重管理も発生しない。実際の判定ロジック本体（純粋関数）は
// js/quizModeLabel.jsへ切り出し、恒久テストから直接検証できるようにしている。
function computeNormalModeProgressPrefix() {
  return resolveQuizModeProgressPrefix({
    playMode: gameState.playMode,
    timeAttackVariant: gameState.playMode === "timeAttack" ? getCurrentTimeAttackVariant() : null,
    onlineBattleModeLabel: gameState.playMode === "onlineBattle" ? getModeLabel(onlineBattleGameMode) : null,
  });
}

// 【v451 battle P3】問題の曲が実際に鳴り始めたとき（audio.js の playing イベント）に呼ぶ。
// 回答時間の起点は、その問題で最初に鳴り始めた瞬間に1回だけ置く（state.js markAudiblePlaybackStarted）。
// 1問ずつ点数が決まるモード（通常・復習・苦手曲などの特別モード。秒数で10→2点）は、
// 表示のタイマーもここから数え直す（音源の読み込みにかかった時間を点数に入れないため）。
// タイムアタック・対戦は、表示ではなくミリ秒の計測（getElapsedMsSincePlaybackStart）でタイムを決める。
// 効果音設定パネルを開いている間に鳴り始めた場合は、表示のタイマーを動かさない（閉じたときに再開する）。
function handleQuestionPlaybackAudible() {
  // 【v455 audio4】この問題は一度鳴った（以後の失敗・止まりは「鳴った後」の扱い）。止まった案内が出ていれば消す
  if (quizAudioState.status === "loading") quizAudioState.status = "audible";
  quizAudioStoppedNoticeElement.hidden = true;
  // 【v451 battle レビュー中-1】パネルを開いている間に鳴り始めた（読み込みが遅かった）ら、音も止める
  // （閉じたときに resumeAudioForExternalUi で、止めた位置から鳴らす）。開いている間に聴けてしまわないように。
  // playing の処理（ランダム再生の「指定秒数で止める」タイマーの登録）が終わってから止めるため、
  // queueMicrotask で同じ処理の直後に回す（先に止めると、あとから登録されたタイマーが開いている間に進んでしまう）。
  if (isQuickSfxSettingsPanelOpen) {
    queueMicrotask(() => {
      if (isQuickSfxSettingsPanelOpen) pauseAudioForExternalUi();
    });
  }
  const isFirstAudibleStart = markAudiblePlaybackStarted();
  if (!isFirstAudibleStart) return;
  // 【v451 battle レビュー小-2】オンライン対戦の続きの記録（閉じて戻ったときに足す時間）の起点も、鳴り始めにそろえる
  if (gameState.playMode === "onlineBattle" && onlineBattleQuestionStartedAtWallMs !== null) {
    onlineBattleQuestionStartedAtWallMs = Date.now();
    saveOnlineBattleResumeProgress();
  }
  const scoresBySeconds = gameState.playMode === "normal" || gameState.playMode === "review" || gameState.playMode === "special";
  if (!scoresBySeconds || gameState.isAnswered) return;
  if (isAnswerTimerPaused()) {
    gameState.elapsedSec = 0;
    updateTimerDisplay(0);
    return;
  }
  startTimer(updateTimerDisplay);
}

// 今の問題の内容（進捗・4択の曲名）をクイズ画面に反映し、イントロ音源とタイマーを開始する。
function renderQuestion() {
  // 【2026-09-23新設・本人指示：新規プレイのたびに第1問だけ無音になる問題の再調査】
  // どのモードの、何問目の描画かを共有の音源診断タイムラインへ記録する
  // （js/audioDiagnosticLog.js。js/audio.js・js/soundManager.js側の記録と同じ
  // タイムラインに並ぶため、「このモードのこの問題番号のときに何が起きたか」を
  // 時系列で追えるようになる）。
  recordAudioDiagnostic("[QUESTION] renderQuestion開始", {
    playMode: gameState.playMode,
    specialModeId: gameState.specialModeId,
    questionIndex: gameState.currentIndex,
    questionCount: gameState.questions.length,
  });
  updateQuizQuitDisplay();
  // 【2026-09-05修正・実機バグ調査：オフライン画面に「⚙ ルーム設定へ戻る」が
  // 誤表示される不具合】この2つのボタンは、オンライン対戦中だけjs/onlineBattleScreen.js
  // 側がhidden状態を管理する設計（元々はhidden属性つきでHTMLに書かれている）。しかし
  // 同じセッション内でオンライン対戦→オフラインプレイと移った場合、オフライン側の
  // renderQuestion()はこの2ボタンに一切触れないため、直前のオンライン対戦での
  // 表示状態（host側でhidden:falseだった等）がそのまま残ってしまうことがあった
  // （通常プレイ・オリジナル問題作成モードいずれも、この共通#quiz-screenを使うため同様）。
  // オンライン対戦中（playMode:"onlineBattle"）は今までどおりjs/onlineBattleScreen.js側の
  // 判定に委ねて何もしないが、それ以外（オフライン・ローカル対戦）では、このボタンは
  // 常に不要なため、問題を描画するたびに確実に隠す。
  if (gameState.playMode !== "onlineBattle") {
    if (onlineBattleQuizBackToLobbyButtonElement) onlineBattleQuizBackToLobbyButtonElement.hidden = true;
    if (onlineBattleQuizLeaveMatchButtonElement) onlineBattleQuizLeaveMatchButtonElement.hidden = true;
  }
  // 【2026-09-05新設・本人指示】オフライン中は🔊ボタンを「効果音設定」（簡易パネルを開く）
  // へ切り替え、オンライン対戦中は今までどおりの単純なON/OFFトグルのままにする。
  syncQuizHeaderSfxButtonMode(gameState.playMode !== "onlineBattle");
  const question = getCurrentQuestion();
  const progressLabel = `第${gameState.currentIndex + 1}問 / ${gameState.questions.length}問`;
  // 復習中は進捗表示に「🔁 復習」を、特別モード中はモードごとの接頭辞を添えて、
  // 通常プレイと見分けられるようにする。
  // 【2026-11-XX追加・本人指示：最優先1（モード名表示の完成）】review・special以外
  // （normal・randomPlayback・timeAttack・onlineBattle・localBattle）はこれまで接頭辞が
  // 常に空文字列で、「今何を遊んでいるか」が進捗表示からは分からなかった。
  // computeNormalModeProgressPrefix()が、この共通クイズ画面の実際の音源再生位置の
  // 判定（このすぐ下にある、gameState.playMode等を見る既存のif/elseチェーン）と
  // 完全に同じ条件分岐で接頭辞を決めるため、両者がズレることはない
  // （音源再生が正しい位置から鳴っている＝この判定の元になる状態自体が既に正しいことの
  // 証拠、という考え方。新しいgameStateフィールドは追加していない）。
  let progressPrefix = "";
  if (gameState.playMode === "review") {
    progressPrefix = "🔁 復習 ";
  } else if (gameState.playMode === "special") {
    progressPrefix = SPECIAL_MODES_DISPLAY[gameState.specialModeId]?.progressPrefix ?? "";
  } else {
    progressPrefix = computeNormalModeProgressPrefix();
  }
  questionProgressElement.textContent = `${progressPrefix}${progressLabel}`;
  renderProgressDots();

  choiceButtonElements.forEach((button, index) => {
    button.textContent = question.choices[index].title;
  });

  feedbackElement.hidden = true;
  feedbackElement.classList.remove("is-correct", "is-wrong");
  nextButtonElement.hidden = true;
  // タイムアタック・対戦モードは「正解！次へ」の一時停止を挟まないテンポ重視の進め方のため、
  // スキップ・答えを見るボタンは表示しない（正解するか、ハードルールで間違えるまで進めない）。
  // 【2026-09-15改訂、本人指示】通常のランダム再生クイズ（playMode:"randomPlayback"）は、
  // 通常イントロ／アウトロと同じく「練習・通常プレイ」の位置づけのため2ボタンを表示する
  // （記録の仕組みはタイムアタックのエンジンのままだが、押した問題は「不正解・ミス＋1」として
  // 確定する。js/timeAttackScreen.js の recordTimeAttackSkip 参照）。タイムアタック側の
  // ランダム再生（playMode:"timeAttack"）は今までどおり非表示。
  const hidesSkipAndReveal =
    gameState.playMode === "timeAttack" ||
    gameState.playMode === "localBattle" ||
    gameState.playMode === "onlineBattle";
  skipButtonElement.hidden = hidesSkipAndReveal;
  revealButtonElement.hidden = hidesSkipAndReveal;
  audioErrorElement.hidden = true;
  resetQuizAudioStateForRender();
  clearChoiceButtonStates();
  // 「🔇 音が出ない」救済ボタン：音源を使う問題の回答収集中だけ表示する
  // （タイムアタック等のisTimedModeでも、ボタン自体は隠さない＝出題対象に含める）。
  updateAudioTroubleButtonVisibilityForQuestion();

  // 再生を試みる直前の時刻をいったん暫定の計測起点にしておく。
  // 曲が実際に鳴り始めたら（onPlaybackStart）、より正確な値に上書きされる。
  markPlaybackStarted();
  // 【2026-12-15 v450 レビュー M2】オンライン対戦は、問題が始まった時刻を続きの記録に残す
  // （途中で閉じて戻ったとき、その問題で使った時間を足すため）。
  if (gameState.playMode === "onlineBattle") {
    onlineBattleQuestionStartedAtWallMs = Date.now();
    saveOnlineBattleResumeProgress();
  }

  // 【2026-09-12追加・本人指示：共有クイズエンジンの音源再生失敗対策】オンライン対戦中だけ、
  // 再生失敗時にshowAudioError（メッセージを出すだけ）の代わりにhandleOnlineBattleAudioFailure
  // （予備曲への差し替え・3回連続失敗時の安全な中断）を使う。オフライン（normal/review/special/
  // timeAttack/randomPlayback/localBattle）は下の【v455 audio4】の扱い。
  // questionIndexをこの時点の値でクロージャに固定しておくことで、
  // 回答済み・次の問題へ進んだ後に遅れて届いた失敗report を安全に無視できるようにする。
  // 【v455 audio4】1人用モード（と旧ローカル対戦）は handleQuizPlaybackFailure（時間を止めて［もう一度再生］［この問題をとばす］を出す）。
  // 前は文を出すだけ（showAudioError）で、鳴らないまま時間が進み、答えると記録に入っていた。
  startCurrentQuestionAudio(buildQuizAudioFailureCallback());
  startTimer(updateTimerDisplay);
}

// 今の問題の再生に失敗したときの知らせ先を作る。問題の番号（と、1人用モードは描画の世代）を、この時点の値で固定する
// （回答済み・次の問題へ進んだ後に遅れて届いた失敗の知らせを、安全に無視するため）。
function buildQuizAudioFailureCallback() {
  const audioFailureQuestionIndex = gameState.currentIndex;
  if (gameState.playMode === "onlineBattle") {
    return (message) => handleOnlineBattleAudioFailure(audioFailureQuestionIndex, message);
  }
  const renderGeneration = quizAudioState.renderGeneration;
  return (message) => handleQuizPlaybackFailure(audioFailureQuestionIndex, renderGeneration, message);
}

// 今の問題の曲を、モードに合った位置から鳴らす（renderQuestion と、鳴った後に止まったときの［もう一度再生］から呼ぶ）。
// 中身の分岐は v454 までの renderQuestion にあったものと同じ（再生の失敗の知らせ先だけを引数で受け取る）。
function startCurrentQuestionAudio(audioFailureCallback) {
  const question = getCurrentQuestion();
  if (gameState.playMode === "randomPlayback") {
    // 1人用ランダム再生クイズ：曲の任意の位置から数秒間再生するplaySongFromRandomPosition()を使う。
    // 開始位置は、このプレイ開始時に発行したseed・曲ID・今の問題番号から純粋関数で計算する
    // （js/randomPlaybackEngine.js参照。同じ組み合わせなら毎回同じ位置になるが、
    // 問題番号や曲が変われば別の位置になる）。1台の端末で完結するモードのため、
    // durationSecはブラウザが実際に読み込んだ音源の長さ（audioElement.duration）を
    // そのまま使う（複数端末間の同期を考える必要が無いため、Phase4のような固定値化は不要）。
    // 自動停止時（onAutoStop）は、選択肢はそのまま操作できる状態を保つだけでよいため、
    // 特に何もしない。
    const seed = getCurrentRandomPlaybackSeed();
    const questionIndex = gameState.currentIndex;
    const computeStartTimeSec = (durationSec) =>
      computeRandomStartTimeSec({ seed, songId: question.song.id, questionIndex, durationSec });
    playSongFromRandomPosition(
      question.song,
      computeStartTimeSec,
      RANDOM_PLAYBACK_DEFAULTS.playDurationSec,
      audioFailureCallback,
      handleQuestionPlaybackAudible,
      () => {}
    );
  } else if (gameState.playMode === "timeAttack" && getCurrentTimeAttackVariant() === TIME_ATTACK_VARIANT.RANDOM_PLAYBACK) {
    // タイムアタックのランダム再生variant（2026-08-07新設）：上のスタンドアロン版
    // 「ランダム再生クイズ」と全く同じ考え方・全く同じ既存関数（js/randomPlaybackEngine.js）を
    // そのまま再利用し、種(seed)の取得元だけがtimeAttackScreen.js（getCurrentTimeAttackSeed）に
    // なっている。複製ではなく、同じ計算式を別の呼び出し元から使っているだけ。
    const seed = getCurrentTimeAttackSeed();
    const questionIndex = gameState.currentIndex;
    const computeStartTimeSec = (durationSec) =>
      computeRandomStartTimeSec({ seed, songId: question.song.id, questionIndex, durationSec });
    playSongFromRandomPosition(
      question.song,
      computeStartTimeSec,
      RANDOM_PLAYBACK_DEFAULTS.playDurationSec,
      audioFailureCallback,
      handleQuestionPlaybackAudible,
      () => {}
    );
  } else if (gameState.playMode === "onlineBattle" && onlineRandomPlaybackContext) {
    // 【2026-08-08新設・Phase4】オンライン対戦のランダム再生クイズ：全端末が同じ結果になる
    // ことが必須のため、乱数計算にはonlineRandomPlaybackContext.seed（試合開始時に確定した
    // room.seed）と、js/data/audioMetadata.jsの固定durationSecだけを使う。実際にブラウザが
    // 読み込んだ音源の長さ（actualDurationSec）は、乱数計算そのものには一切混ぜず、
    // 「実際にシークできる範囲を超えない」ための安全策（クランプ）にしか使わない
    // （本人の指示どおり。詳細はHANDOFF.md参照）。
    const { seed, matchId } = onlineRandomPlaybackContext;
    const questionIndex = gameState.currentIndex;
    const songId = question.song.id;
    const fixedDurationSec = AUDIO_METADATA[songId]?.durationSec ?? null;

    if (fixedDurationSec === null) {
      // 【本人の指示、2026-08-08】固定durationが無い曲は、黙って先頭再生へフォールバック
      // せず、この問題の再生自体を行わない（全端末で公平な位置を保証できないため）。
      // 本来はvalidateSettings()（js/battleModes/randomPlaybackBattleMode.js）が対戦開始
      // 自体を拒否しているはずで、通常はここに到達しない。その防御が万一漏れた場合の保険。
      audioFailureCallback("この曲の同期用データが見つかりません（audioMetadata.js未生成の可能性があります）。");
    } else {
      const computeStartTimeSec = (actualDurationSec) => {
        if (!isDurationMismatchWithinTolerance(fixedDurationSec, actualDurationSec)) {
          // 【本人の指示、2026-08-08】固定durationと実際の音源長の差が許容範囲
          // （js/randomPlaybackEngine.jsのMAX_DURATION_MISMATCH_SEC）を超える場合、
          // 端末ごとに開始位置がズレて対戦の公平性が崩れるため、無言でクランプして
          // 続行せず、この曲の再生を中止する。stopAudio()は世代番号を進めて
          // 再生要求そのものを無効化するため、この直後に走るplay()も安全に何もしない。
          stopAudio();
          audioFailureCallback("この曲の音源が他の端末と異なる可能性があります。音源を入れ直してください。");
          if (isRandomPlaybackDebugLoggingEnabled()) {
            // 【本人の指示、2026-08-08】MAX_DURATION_MISMATCH_SEC（現在0.75秒、実機検証後に
            // 確定予定の仮の安全値。HANDOFF.md参照）の妥当性を実機で判断できるよう、
            // 曲名・固定duration・実際のduration・差分をデバッグ時だけ確認できるようにする。
            // 一般ユーザー向け画面には出さない（showAudioErrorの文言は簡潔なまま）。
            console.warn("[randomPlayback] durationの許容差を超えたため再生を中止しました", {
              matchId,
              songId,
              songTitle: question.song.title,
              fixedDurationSec,
              actualDurationSec,
              diffSec: Math.abs(actualDurationSec - fixedDurationSec),
              maxMismatchSec: MAX_DURATION_MISMATCH_SEC,
            });
          }
          return 0;
        }
        const canonicalStartTimeSec = computeRandomStartTimeSec({
          seed,
          songId,
          questionIndex,
          durationSec: fixedDurationSec,
        });
        const clampedStartTimeSec = clampStartTimeToActualDuration(canonicalStartTimeSec, actualDurationSec);
        if (isRandomPlaybackDebugLoggingEnabled()) {
          // 【2026-08-08追記・本人の指示】実機でMAX_DURATION_MISMATCH_SEC（0.75秒）の妥当性を
          // 判断できるよう、クランプが発生した場合だけでなく、正常時（差が無い・小さい場合）も
          // 毎問記録する。PC・iPhone・Androidそれぞれでこのログを見比べれば、
          // 「同じ曲でどれくらいdurationの差が出るか」を実際の数値で確認できる。
          const diffSec = Math.abs(actualDurationSec - fixedDurationSec);
          console.log("[randomPlayback] duration確認", {
            matchId,
            songId,
            songTitle: question.song.title,
            fixedDurationSec,
            actualDurationSec,
            diffSec: Number(diffSec.toFixed(3)),
            clamped: clampedStartTimeSec !== canonicalStartTimeSec,
          });
        }
        return clampedStartTimeSec;
      };
      playSongFromRandomPosition(
        question.song,
        computeStartTimeSec,
        RANDOM_PLAYBACK_DEFAULTS.playDurationSec,
        audioFailureCallback,
        handleQuestionPlaybackAudible,
        () => {}
      );
    }
  } else if (gameState.playMode === "onlineBattle" && getPlaybackType(onlineBattleGameMode) === "outroPosition") {
    // 【2026-08-30新設、本人指示㉔】オンライン対戦「アウトロクイズ」：曲の最後5秒を再生する。
    // ランダム再生対戦と違い、開始位置はseedに関係なく曲ごとに固定（js/data/audioMetadata.jsの
    // outroStartSec）なので、乱数計算・durationの許容差チェックは一切不要（js/battleModes/
    // outroBattleMode.jsのvalidateSettingsが、outroStartSecを持たない曲を対戦開始時点で
    // 弾いているため、ここに来る時点で必ず値が存在する）。
    const outroStartSec = AUDIO_METADATA[question.song.id]?.outroStartSec;
    if (outroStartSec === undefined) {
      // validateSettingsの防御が万一漏れた場合の保険（本来ここには来ない想定）。
      audioFailureCallback("この曲の同期用データが見つかりません（audioMetadata.js未生成の可能性があります）。");
    } else {
      playSongFromRandomPosition(
        question.song,
        () => outroStartSec,
        OUTRO_QUIZ_PLAY_DURATION_SEC,
        audioFailureCallback,
        handleQuestionPlaybackAudible,
        () => {}
      );
    }
  } else if (
    gameState.playMode === "special" &&
    (gameState.specialModeId === "customQuizRandomPlayback" || gameState.specialModeId === "weakSongsShuffle")
  ) {
    // 【2026-08-29追加、本人指示（⑭）】オリジナル問題作成モードのランダム再生タイプ。
    // 【2026-08-30追加、本人指示：苦手曲5系統完全分離】苦手曲モード「シャッフル」タブの練習も
    // 同じ再生位置ロジックを使う（js/main.jsのbeginWeakSongsShufflePractice()参照）。
    // 上のスタンドアロン版「ランダム再生クイズ」・タイムアタックのランダム再生variantと
    // 全く同じ既存関数（js/randomPlaybackEngine.js）をそのまま再利用し、種(seed)の取得元だけが
    // js/randomPlaybackScreen.jsのgenerateNewRandomPlaybackSeed()（beginCustomRandomPlaybackQuiz・
    // beginWeakSongsShufflePractice参照）になっている。1台の端末で完結するモードのため、
    // 複数端末間の同期は考慮不要。
    const seed = getCurrentRandomPlaybackSeed();
    const questionIndex = gameState.currentIndex;
    const computeStartTimeSec = (durationSec) =>
      computeRandomStartTimeSec({ seed, songId: question.song.id, questionIndex, durationSec });
    playSongFromRandomPosition(
      question.song,
      computeStartTimeSec,
      RANDOM_PLAYBACK_DEFAULTS.playDurationSec,
      audioFailureCallback,
      handleQuestionPlaybackAudible,
      () => {}
    );
  } else if (
    (gameState.playMode === "special" &&
      (gameState.specialModeId === "outroQuiz" ||
        gameState.specialModeId === "customQuizOutro" ||
        gameState.specialModeId === "weakSongsOutro")) ||
    (gameState.playMode === "timeAttack" && getCurrentTimeAttackVariant() === TIME_ATTACK_VARIANT.OUTRO)
  ) {
    // 【2026-09-15追加、本人指示】タイムアタックのアウトロvariantも、この既存のアウトロ再生分岐を
    // そのまま共用する（イントロ／ランダム再生variantと同じく「音源のどこを再生するか」だけの違いで、
    // 出題・回答・記録の流れはjs/timeAttackScreen.jsが変わらず担当する）。再生ロジックを
    // タイムアタック側へ二重実装しないための設計。
    // 【2026-08-30新設、本人指示】アウトロクイズ：曲の最後5秒（無音・フェードアウトを
    // 機械的に避けた位置、js/data/audioMetadata.jsのoutroStartSec参照）を再生する。
    // この値が無い曲（音源はあるがまだdev/generate_audio_metadata.pyを再実行していない場合の
    // 保険）は、単純に「曲の長さ-5秒」へフォールバックする。
    const audioMeta = AUDIO_METADATA[question.song.id];
    const computeStartTimeSec = (durationSec) =>
      audioMeta?.outroStartSec ?? Math.max(0, durationSec - OUTRO_QUIZ_PLAY_DURATION_SEC);
    playSongFromRandomPosition(
      question.song,
      computeStartTimeSec,
      OUTRO_QUIZ_PLAY_DURATION_SEC,
      audioFailureCallback,
      handleQuestionPlaybackAudible,
      () => {}
    );
  } else {
    playSongIntro(question.song, audioFailureCallback, handleQuestionPlaybackAudible);
  }
}

// 「今回間違えた曲」セクションを描画する。通常プレイ・復習プレイどちらの結果でも呼ばれる、
// 共通の処理。間違いが1曲もなければセクションごと隠す
// （復習ですべて正解した場合に再復習ボタンが消えるのも、この分岐だけで自然に実現される）。
function renderMissedSongsSection(missedSongs) {
  const hasMissedSongs = missedSongs.length > 0;
  missedSongsSectionElement.hidden = !hasMissedSongs;

  // 【v451 review・§6 案C】曲名の札を押すと、その曲の復習（曲を聴く・楽曲の情報・歌詞・MV・コール・苦手曲）を選べる（js/missedSongReview.js）
  // 苦手曲を練習を開くときのタブ：アウトロクイズの結果ならアウトロ、それ以外はイントロ（resultLeaderboardVariant は renderResult が先に決める）
  // 【v452 games・§13】タブは遊んだモードから決める（前は resultLeaderboardVariant を見ていて、苦手曲・問題をつくるの結果では
  // 前に遊んだモードの値が残ることがあった）。practice：この結果画面には「間違えた曲だけ復習する」があるので、シートからも同じ練習を始められる
  renderMissedSongChips(missedSongsChipRowElement, missedSongs, { mode: resolveMissedSongsWeakMode(gameState.specialModeId), practice: true });
}

// 結果画面（イントロ系）の間違えた曲から開く苦手曲のタブ。アウトロ系は「アウトロ」、ランダム再生系は「シャッフル」、ほかは「イントロ」
function resolveMissedSongsWeakMode(specialModeId) {
  if (specialModeId === "outroQuiz" || specialModeId === "weakSongsOutro" || specialModeId === "customQuizOutro") return "outro";
  if (specialModeId === "weakSongsShuffle" || specialModeId === "customQuizRandomPlayback") return "shuffle";
  return "intro";
}

// 【v451 review・§6 案C】間違えた曲のシートの行き先。画面の移り方は全体検索・質問AIの答えのボタンと同じ openSearchTarget を使う
// （行き先の［戻る］で結果画面へ戻り、結果の中身とスクロール位置が残る＝searchReturn）
initMissedSongReview({
  openSongInList: (songId, action) => {
    stopAudio();
    // ［▶］・［歌詞を見る］は押したときに自分で音を鳴らすので、移るときの音は鳴らさない（2回鳴らない）
    openSearchTarget({ kind: "song", songId }, { silent: action !== "info" });
    if (action === "info") return;
    // 楽曲一覧の行の［▶］・［歌詞を見る］を押したのと同じ（音源・歌詞が無いときの案内も楽曲一覧のまま）
    const row = document.querySelector(`#songlist-screen .single-group.is-open .track-row[data-song-id="${CSS.escape(songId)}"]`);
    row?.querySelector(action === "listen" ? "button.play-button" : ".lyrics-view-button")?.click();
  },
  openCall: (songId) => {
    stopAudio();
    openSearchTarget({ kind: "call", songId });
  },
  openWeakSongs: (mode) => {
    stopAudio();
    if (mode) selectWeakSongsMode(mode);
    openSearchTarget({ kind: "feature", action: { type: "click", selector: '[data-home-action="weak-songs"]' } });
  },
  // 【v452 games・§13】［間違えた曲だけ練習］＝結果画面の「間違えた曲だけ復習する」と同じ（復習プレイ。自己ベスト・称号・履歴に残らない）
  practiceMissedSongs: () => {
    stopAudio();
    beginReviewQuiz();
  },
  playClickSound,
  playBackSound: () => playSfx(SFX_EVENTS.UI_BACK),
  stopAudio,
  onScreenChange,
});

// 結果画面の「🏆 ランキングを見る」がどのランキング（variant・出題数・カテゴリー）を
// 開くべきかを覚えておくための一時保持。以前は通常クイズ専用でTIME_ATTACK_VARIANT.INTROに
// 固定していたが、2026-08-30追加（本人指示・後半③）でアウトロクイズ（通常導線）も同じ
// リンクを共有するようになったため、renderResult()内でそのつど書き換える方式にした。
let resultLeaderboardVariant = TIME_ATTACK_VARIANT.INTRO;
let resultLeaderboardQuestionCountValue = null;
let resultLeaderboardCategoryFilterValue = null;

// 結果画面に、合計得点・自己ベスト・1問ごとの内訳を反映する。
// 通常プレイと復習プレイの両方から呼ばれ、gameState.playModeに応じて表示・保存内容を出し分ける。
function renderResult() {
  animateScoreCountUp(gameState.score);
  const rank = calculateRank(gameState.score, gameState.questions.length);
  rankLetterElement.textContent = rank;
  // ランクごとにメダルの色・縁取り・光・飾りを切り替える見た目用のクラス
  rankElement.classList.remove("rank-s", "rank-a", "rank-b", "rank-c");
  rankElement.classList.add(`rank-${rank.toLowerCase()}`);

  const isReview = gameState.playMode === "review";
  // 【v473 titles・§6】挑戦の理由の1行は、判定した回（イントロ・アウトロ）だけが出し直す。それ以外の回（復習・苦手曲など）は隠したまま
  if (resultTitleChallengeNoteElement) resultTitleChallengeNoteElement.hidden = true;
  // 【v455 audio4・依頼 A§2】音源エラーでとばした問題がある回は、自己ベスト・ランキング・称号に入れない（理由を画面に出す）。
  // プレイ履歴には今まで通り残す（遊んだ記録。保存の形は変えない）。
  const audioRecordEligibility = resolveRunRecordEligibilityAfterAudioErrors({
    audioErrorSkippedCount: gameState.audioErrorSkippedCount,
  });
  const recordsBlockedByAudioError = !audioRecordEligibility.eligible;
  // 苦手曲モードなど「特別モード」も、復習と同じく自己ベスト・称号・プレイ履歴には反映しない
  // （本人と合意済みの方針）。
  const isSpecial = gameState.playMode === "special";
  const specialModeDisplay = SPECIAL_MODES_DISPLAY[gameState.specialModeId];
  resultEyebrowLabelElement.textContent = isReview
    ? "REVIEW"
    : isSpecial
      ? (specialModeDisplay?.eyebrowLabel ?? "SPECIAL")
      : "RESULT";

  if (isReview || isSpecial) {
    // 復習プレイ・特別モードは自己ベスト・称号・プレイ履歴のいずれにも反映しない。
    // 保存処理そのものを呼ばないことに加え、前回（通常プレイ）の結果表示が
    // 残ってしまわないよう、自己ベスト欄・称号欄を明示的に隠す／空にする。
    highScoreElement.hidden = true;
    newRecordElement.hidden = true;
    averageResponseTimeDisplayElement.hidden = true;
    resultTotalTimeBlockElement.hidden = true;
    resultLeaderboardLinkElement.hidden = true;
    speedProgressContainerElement.innerHTML = "";
    clearAchievementUnlockEvents({
      chipContainer: titleEventListElement,
      achievementListLinkElement: titleListLinkFromResultElement,
    });

    // 特別モードのときだけ、自己ベスト欄の代わりに「記録には反映されない」ことを伝える一言を表示する。
    specialModeNoticeElement.hidden = !isSpecial;
    if (isSpecial) {
      specialModeNoticeElement.textContent = specialModeDisplay?.resultNotice ?? "";
      if (gameState.audioErrorSkippedCount > 0 && gameState.specialModeId !== "outroQuiz") {
        specialModeNoticeElement.textContent += `（音が出なかった問題を${gameState.audioErrorSkippedCount}問とばしました。不正解には数えていません）`;
      }

      // 【2026-08-08新設】苦手曲モード・オリジナル問題作成モードは、自己ベスト・称号には
      // 今までどおり反映しないが、統一プレイ履歴（js/playHistory.js）にだけは記録する
      // （本人指示）。「復習プレイ」（isReviewのみでisSpecialでない場合）は対象外のまま。
      const correctEntries = gameState.answerLog.filter((entry) => entry.resultType === "correct");
      const wrongCount = gameState.answerLog.filter((entry) => entry.resultType === "wrong").length;
      const skippedCount = gameState.answerLog.filter(
        (entry) => entry.resultType === "skip" || entry.resultType === "reveal"
      ).length;
      const averageResponseMs = calculateAverageResponseMs(
        correctEntries.filter((entry) => entry.elapsedMs !== null).map((entry) => entry.elapsedMs)
      );
      const specialModeId = gameState.specialModeId;
      // 【2026-08-30追加・本人指示⑥】アウトロクイズ（通常導線のみ、specialModeId:"outroQuiz"）は
      // 5系統目の主要モードとして称号に反映する。オリジナル問題作成モード経由
      // （customQuizOutro）は、他モードのオリジナル問題作成モードと同じく対象外のまま
      // （本人方針：カスタム選曲プレイを判定に混ぜない）。
      // 【categoryFilterValueについて】startSpecialQuiz()はgameState.categoryFilterValueを
      // 常にnullへ戻すため、実際に選んだカテゴリーはlastOutroQuizSelection（このファイル内、
      // beginOutroQuiz()が更新するモジュール変数）から取得する。
      const isOutroQuiz = specialModeId === "outroQuiz";
      const outroCategoryFilterValue = isOutroQuiz ? lastOutroQuizSelection.categoryFilterValue : null;
      savePlayHistoryEntry({
        playedAt: Date.now(),
        modeId: specialModeId,
        modeLabel: HISTORY_MODE_DISPLAY[specialModeId]?.label ?? specialModeDisplay?.eyebrowLabel ?? specialModeId,
        questionCount: gameState.questions.length,
        isAllSongsMode: isOutroQuiz
          ? outroCategoryFilterValue === "all"
          : gameState.categoryFilterValue === "all",
        correctCount: correctEntries.length,
        wrongCount,
        skippedCount,
        score: gameState.score,
        averageResponseMs,
        completed: true,
        details: { categoryFilterValue: isOutroQuiz ? outroCategoryFilterValue : gameState.categoryFilterValue },
      });

      if (isOutroQuiz) {
        const outroAchievementInput = {
          modeId: "outroQuiz",
          questionCountValue: gameState.questionCountValue,
          categoryFilterValue: outroCategoryFilterValue,
          correctCount: correctEntries.length,
          wrongCount,
          skippedCount,
          completed: true,
          averageResponseMs,
          // 【v473 titles・§4】マスター系の「全曲」の確かめ（アプリの全曲の数。固定の数は使わない）
          catalogSongCount: countQuizCatalogSongs(),
          // 【v474 titles・§3】アプリの全曲が1曲残らず出題されたかを、実際に出題された曲の id で確かめる
          catalogSongIds: listQuizCatalogSongIds(),
          askedSongIds: gameState.answerLog.map((entry) => entry.song?.id ?? null),
        };
        const outroAchievementResult = recordsBlockedByAudioError ? { newlyUnlockedIds: [] } : evaluateAndSaveAchievements(outroAchievementInput);
        // 【v473 titles・§6】［この称号に挑戦する］から来て、届かなかったときだけ理由を1行（ふだんは何も出ない）
        showTitleChallengeResultNote(resultTitleChallengeNoteElement, outroAchievementInput, { audioErrorBlocked: recordsBlockedByAudioError });
        renderAchievementUnlockEvents(outroAchievementResult.newlyUnlockedIds, {
          chipContainer: titleEventListElement,
          achievementListLinkElement: titleListLinkFromResultElement,
        });
        if (outroAchievementResult.newlyUnlockedIds.length > 0) {
          renderPlayerSummary(); // ＝LOVEマスター等を新規獲得した場合、推しアイコンの王冠・ダイヤを即座に反映する
        }

        // 【2026-08-30追加、本人指示（後半③）】アウトロクイズ（通常導線）を、通常イントロ
        // クイズと全く同じグローバルランキング（js/timeAttackLeaderboard.js）へ参加させる。
        // 合計タイムの自己ベストは専用の保存領域（js/outroQuizTimeScore.js）を使う理由は
        // そのファイル冒頭のコメント参照。出題数・カテゴリーは、gameState.categoryFilterValueが
        // nullに戻っているため、lastOutroQuizSelection（このブロック内のoutroCategoryFilterValue）
        // から取得する。これにより「自己ベスト・ランキングには反映されません」の案内はもう
        // 正しくないため、専用の案内（specialModeNoticeElement）は非表示にする。
        specialModeNoticeElement.hidden = true;
        const outroQuestionCountValue = lastOutroQuizSelection.questionCountValue;

        const totalThinkTimeMs = gameState.answerLog.reduce((sum, entry) => sum + (entry.elapsedMs ?? 0), 0);
        const outroDeliveredQuestionCount = gameState.questions.length;
        resultTotalTimeBlockElement.hidden = false;
        resultTotalTimeDisplayElement.textContent = `合計 ${formatResponseSeconds(totalThinkTimeMs)}`;
        resultTotalTimeAverageDisplayElement.textContent = `平均回答時間（全${outroDeliveredQuestionCount}問） ${formatResponseSeconds(totalThinkTimeMs / outroDeliveredQuestionCount)}`;
        // 【v452 games・§6】合計タイムの自己ベストは全問正解の回だけ（まちがいをすぐ押すと短くなるため）。前の記録は消さない
        const outroRunIsCleanClear =
          !recordsBlockedByAudioError &&
          isCleanClearRun({
            questionCount: outroDeliveredQuestionCount,
            correctCount: correctEntries.length,
            wrongCount,
            skippedCount,
          });
        const outroTotalTimeIsNewRecord =
          outroRunIsCleanClear &&
          saveOutroQuizCleanTimeBestIfBetter(totalThinkTimeMs, outroQuestionCountValue, outroCategoryFilterValue);
        resultTotalTimeBestDisplayElement.hidden = false;
        resultTotalTimeBestDisplayElement.textContent = describeTotalTimeBestLine({
          isCleanClear: outroRunIsCleanClear,
          isNewRecord: outroTotalTimeIsNewRecord,
          cleanBestMs: getOutroQuizCleanTimeBest(outroQuestionCountValue, outroCategoryFilterValue),
          legacyBestMs: getOutroQuizTimeBest(outroQuestionCountValue, outroCategoryFilterValue),
          format: formatResponseSeconds,
        });

        // 平均回答時間（正解した問題だけが対象。称号判定と同じaverageResponseMsをそのまま表示する）。
        const outroFormattedAverageResponseTime = formatResponseSeconds(averageResponseMs);
        averageResponseTimeDisplayElement.hidden = outroFormattedAverageResponseTime === null;
        if (outroFormattedAverageResponseTime !== null) {
          averageResponseTimeDisplayElement.textContent = `正解した問題の平均回答時間 ${outroFormattedAverageResponseTime}`;
        }

        resultLeaderboardLinkElement.hidden = false;
        resultLeaderboardVariant = TIME_ATTACK_VARIANT.OUTRO;
        resultLeaderboardQuestionCountValue = outroQuestionCountValue;
        resultLeaderboardCategoryFilterValue = outroCategoryFilterValue;

        const outroIsCleanClear =
          wrongCount === 0 && skippedCount === 0 && correctEntries.length === gameState.questions.length;
        resultLeaderboardStatusElement.hidden = true;
        if (recordsBlockedByAudioError) {
          resultLeaderboardStatusElement.hidden = false;
          resultLeaderboardStatusElement.textContent = audioRecordEligibility.reason;
          resultTotalTimeBestDisplayElement.hidden = true; // 理由は1か所（ランキングの行）だけに出す
        } else if (outroIsCleanClear && gameState.quizStartedAtMs !== null && gameState.quizFinishedAtMs !== null) {
          // 【v455 audio4】音源エラーの案内を出して止めていた時間は、通しタイムに入れない
          const outroClearTimeMs = Math.max(0, gameState.quizFinishedAtMs - gameState.quizStartedAtMs - gameState.audioErrorWaitMs);
          // 公開設定OFF中でも、ランキング条件を満たした記録は常にローカルへ保存しておく
          // （通常イントロクイズと同じ方針、js/rankingCandidateStore.js参照）。
          saveRankingCandidateIfBetter({
            variant: TIME_ATTACK_VARIANT.OUTRO,
            questionCountValue: outroQuestionCountValue,
            categoryFilterValue: outroCategoryFilterValue,
            clearTimeMs: outroClearTimeMs,
            missCount: 0,
            rule: null,
            source: "normal",
            achievedAt: Date.now(),
            actualQuestionCount: gameState.questions.length,
          });
          resultLeaderboardStatusElement.hidden = false;
          resultLeaderboardStatusElement.textContent = "ランキングを確認しています…";
          submitTimeAttackScoreIfBetter({
            variant: TIME_ATTACK_VARIANT.OUTRO,
            rule: null,
            source: "normal",
            questionCountValue: outroQuestionCountValue,
            categoryFilterValue: outroCategoryFilterValue,
            clearTimeMs: outroClearTimeMs,
            missCount: 0,
            playerKeyPrefix: getPlayerKeyPrefix(),
            actualQuestionCount: gameState.questions.length,
          }).then((result) => {
            if (!result.ok) {
              const messageByReason = {
                "privacy-disabled": "「フレンド」を公開するとランキングに参加できます",
                offline: "記録を端末に保存しました。オンラインに戻ると自動的にランキングへ反映されます。",
                error: "ランキングへの送信に失敗しました",
                "invalid-record": "1問でも間違えると、公開ランキングには反映されません（自己ベストには保存済みです）",
                "unsupported-dimension": "このカテゴリーはランキング対象外です（表題曲のみ・表題曲＋全員曲が対象）",
              };
              resultLeaderboardStatusElement.textContent =
                messageByReason[result.reason] ?? "ランキングへの送信に失敗しました";
              return;
            }
            resultLeaderboardStatusElement.textContent = result.updated
              ? "🏆 ランキングの記録を更新しました！"
              : "ランキング上の記録はすでにこのタイム以上でした";
          });
        } else if (!outroIsCleanClear) {
          const outroSkipOnlyCount = gameState.answerLog.filter((entry) => entry.resultType === "skip").length;
          const outroRevealOnlyCount = gameState.answerLog.filter((entry) => entry.resultType === "reveal").length;
          resultLeaderboardStatusElement.hidden = false;
          if (wrongCount > 0) {
            resultLeaderboardStatusElement.textContent = `今回はランキング対象外（${wrongCount}問ミスしたため）`;
          } else if (outroSkipOnlyCount > 0) {
            resultLeaderboardStatusElement.textContent = "今回はランキング対象外（スキップを使用したため）";
          } else if (outroRevealOnlyCount > 0) {
            resultLeaderboardStatusElement.textContent = "今回はランキング対象外（答えを見るを使用したため）";
          } else {
            resultLeaderboardStatusElement.hidden = true;
          }
        }
      }
    }
  } else {
    specialModeNoticeElement.hidden = true;
    const { questionCountValue, categoryFilterValue } = gameState;
    const isNewRecord =
      !recordsBlockedByAudioError && saveHighScoreIfBetter(gameState.score, questionCountValue, categoryFilterValue);
    highScoreElement.hidden = false;
    highScoreElement.textContent = `このモードの自己ベスト: ${getHighScore(questionCountValue, categoryFilterValue)}点`;
    if (recordsBlockedByAudioError) highScoreElement.textContent += "（今回は記録に入りません）";
    newRecordElement.hidden = !isNewRecord;

    // 称号（実績）判定用の共通結果オブジェクトを組み立てる（js/achievementEvaluation.js参照）。
    // resultTypeのうち、"wrong"は誤答、"skip"と"reveal"（答えを見る）はどちらも
    // 「自力で正解しなかった」という点で共通なので、未回答側にまとめている
    // （どちらの側に数えても、称号の判定条件＝誤答・未回答なしの成立可否は変わらない）。
    const correctEntries = gameState.answerLog.filter((entry) => entry.resultType === "correct");
    const wrongCount = gameState.answerLog.filter((entry) => entry.resultType === "wrong").length;
    const skippedCount = gameState.answerLog.filter(
      (entry) => entry.resultType === "skip" || entry.resultType === "reveal"
    ).length;
    const averageResponseMs = calculateAverageResponseMs(
      correctEntries.filter((entry) => entry.elapsedMs !== null).map((entry) => entry.elapsedMs)
    );

    const introAchievementInput = {
      modeId: "intro",
      questionCountValue,
      categoryFilterValue,
      correctCount: correctEntries.length,
      wrongCount,
      skippedCount,
      completed: true,
      averageResponseMs,
      // 【v473 titles・§4】マスター系の「全曲」の確かめ（アプリの全曲の数。固定の数は使わない）
      catalogSongCount: countQuizCatalogSongs(),
      // 【v474 titles・§3】アプリの全曲が1曲残らず出題されたかを、実際に出題された曲の id で確かめる
      catalogSongIds: listQuizCatalogSongIds(),
      askedSongIds: gameState.answerLog.map((entry) => entry.song?.id ?? null),
    };
    const achievementResult = recordsBlockedByAudioError ? { newlyUnlockedIds: [] } : evaluateAndSaveAchievements(introAchievementInput);
    // 【v473 titles・§6】［この称号に挑戦する］から来て、届かなかったときだけ理由を1行（ふだんは何も出ない）
    showTitleChallengeResultNote(resultTitleChallengeNoteElement, introAchievementInput, { audioErrorBlocked: recordsBlockedByAudioError });
    renderAchievementUnlockEvents(achievementResult.newlyUnlockedIds, {
      chipContainer: titleEventListElement,
      achievementListLinkElement: titleListLinkFromResultElement,
    });
    renderPlayerSummary(); // ＝LOVEマスター等を新規獲得した場合、推しアイコンの王冠・ダイヤを即座に反映する

    // 結果の達成度に応じた効果音（2026-08-10新設）。全問正解は通常のGOODより豪華なPERFECT、
    // ランクSはGREAT、それ以外はGOOD。称号を新規獲得した回はachievementUnlock側の音と
    // 重ならないよう、こちらは鳴らさない（本人指示：鳴らしすぎない）。
    if (achievementResult.newlyUnlockedIds.length === 0) {
      const isCleanClear = wrongCount === 0 && skippedCount === 0 && correctEntries.length === gameState.questions.length;
      if (isCleanClear) {
        playSfx(SFX_EVENTS.RESULT_PERFECT);
      } else if (rank === "S") {
        playSfx(SFX_EVENTS.RESULT_GREAT);
      } else {
        playSfx(SFX_EVENTS.RESULT_GOOD);
      }
    }

    // 【2026-08-29追加、本人指示（追加1・追加3・追加4）】合計タイム・平均回答時間（全問対象）・
    // このモードの自己ベスト・ランキングへの入口。
    // 【合計タイムの定義】各問題の「出題開始〜回答確定」までの思考時間（elapsedMs）だけを
    // 全問分合計した値。「次へ」ボタンでの移動待ち時間・結果表示の演出時間は、
    // そもそもelapsedMsの計測に含まれていない（js/responseTime.jsのコメント参照）ため、
    // 単純に合計するだけで「思考時間だけの合計」になる。上のaverageResponseMs
    // （電光石火の速度条件、正解した問題だけが対象）とは異なり、誤答・スキップ・
    // 答えを見た問題の時間も含めた「全問対象」の値である点が違う。
    const totalThinkTimeMs = gameState.answerLog.reduce((sum, entry) => sum + (entry.elapsedMs ?? 0), 0);
    const deliveredQuestionCount = gameState.questions.length;
    resultTotalTimeBlockElement.hidden = false;
    resultTotalTimeDisplayElement.textContent = `合計 ${formatResponseSeconds(totalThinkTimeMs)}`;
    resultTotalTimeAverageDisplayElement.textContent = `平均回答時間（全${deliveredQuestionCount}問） ${formatResponseSeconds(totalThinkTimeMs / deliveredQuestionCount)}`;
    // 【v452 games・§6】合計タイムの自己ベストは全問正解の回だけ（本人のスクショ：4問すべてミスで「更新しました」）。
    // 前の決まりの記録（normalQuizTimeBest.<出題数>.<カテゴリ>）は消さない・書き換えない（js/selfBestRules.js）
    const runIsCleanClear =
      !recordsBlockedByAudioError &&
      isCleanClearRun({
        questionCount: deliveredQuestionCount,
        correctCount: correctEntries.length,
        wrongCount,
        skippedCount,
      });
    const totalTimeIsNewRecord =
      runIsCleanClear && saveNormalQuizCleanTimeBestIfBetter(totalThinkTimeMs, questionCountValue, categoryFilterValue);
    resultTotalTimeBestDisplayElement.hidden = false;
    resultTotalTimeBestDisplayElement.textContent = describeTotalTimeBestLine({
      isCleanClear: runIsCleanClear,
      isNewRecord: totalTimeIsNewRecord,
      cleanBestMs: getNormalQuizCleanTimeBest(questionCountValue, categoryFilterValue),
      legacyBestMs: getNormalQuizTimeBest(questionCountValue, categoryFilterValue),
      format: formatResponseSeconds,
    });

    // ランキングへの入口（追加3）：直前にプレイしたのと同じ出題数・カテゴリーのランキングを
    // 最初から表示する。既存のタイムアタック結果画面の「🏆 ランキングを見る」と同じ仕組み
    // （js/timeAttackLeaderboardScreen.jsのshowTimeAttackLeaderboard）をそのまま再利用する。
    // ランキングの閲覧自体は公開設定・完走可否を問わず誰でもできるため、常に表示する。
    resultLeaderboardLinkElement.hidden = false;
    resultLeaderboardVariant = TIME_ATTACK_VARIANT.INTRO;
    resultLeaderboardQuestionCountValue = questionCountValue;
    resultLeaderboardCategoryFilterValue = categoryFilterValue;

    // 平均回答時間の表示（2026-08-09新設）。称号判定に渡したaverageResponseMsと
    // 【2026-12-07 v442 ux-review3】下の「平均回答時間（全N問）」と同じ名前で違う値が2つ並んでいたため、
    // こちらは「正解した問題の」と書いて区別する（値・称号判定は変えない）。
    // 完全に同じ値を表示することで、「画面と称号判定で数値がずれる」ことを防ぐ。
    const formattedAverageResponseTime = formatResponseSeconds(averageResponseMs);
    averageResponseTimeDisplayElement.hidden = formattedAverageResponseTime === null;
    if (formattedAverageResponseTime !== null) {
      averageResponseTimeDisplayElement.textContent = `正解した問題の平均回答時間 ${formattedAverageResponseTime}`;
    }

    // 電光石火までの進捗（全曲モードのときだけ、js/speedAchievementProgress.js参照）。
    const isCleanClear = wrongCount === 0 && skippedCount === 0 && correctEntries.length === gameState.questions.length;
    const speedProgress = describeSpeedProgressForPlay({
      modeId: "intro",
      isAllSongsMode: categoryFilterValue === "all",
      isCleanClear: isCleanClear && !recordsBlockedByAudioError,
      averageResponseMs,
    });
    speedProgressContainerElement.innerHTML = "";
    const speedProgressBlock = buildSpeedProgressResultBlock(
      speedProgress,
      getAchievementById("lightning_fast")?.name ?? "電光石火"
    );
    if (speedProgressBlock) speedProgressContainerElement.appendChild(speedProgressBlock);

    // js/history.jsのsaveHistoryEntry()は、旧称号システム時代の引数の形
    // （playResult.totalQuestions/correctCount/averageCorrectElapsedMs、titleEvents:{id,type}[]）を
    // そのまま使い続けている（保存スキーマ自体は変更しないため）。新しい称号システムの値から、
    // 同じ形を組み立てて渡す。type は常に"new"（このタイミングで新規解放された分だけを
    // 渡しているため、"repeat"は発生しない）。
    saveHistoryEntry(
      gameState,
      {
        totalQuestions: gameState.questions.length,
        correctCount: correctEntries.length,
        averageCorrectElapsedMs: averageResponseMs,
      },
      {
        rank,
        isNewRecord,
        titleEvents: achievementResult.newlyUnlockedIds.map((id) => ({ id, type: "new" })),
      }
    );

    // グローバルランキングへの送信（2026-08-16追加、本人指示）。タイムアタック・ランダム再生
    // クイズと全く同じ送信関数（submitTimeAttackScoreIfBetter）を再利用する（source:"normal"）。
    // 通常クイズにはルールの概念が無いためruleはnullのまま送る。
    // 【計測方法】gameState.quizStartedAtMs（開始）〜gameState.quizFinishedAtMs（最後の問題に
    // 正解した瞬間、js/main.jsのhandleChoiceClick参照）の差分を、問題間の「次へ」ボタンでの
    // 移動時間も含めた「セッション所要時間」として送る（本人指示：タイムアタックより
    // ゆっくりでもよい、システム側の待ち時間だけを除く）。
    // 【対象外の表示】全問正解・スキップなし・答えを見るなしで完走した回だけ送信を試みる。
    // それ以外は、理由を簡潔に表示するだけにとどめる（本人指示：説明しすぎない）。
    resultLeaderboardStatusElement.hidden = true;
    if (recordsBlockedByAudioError) {
      resultLeaderboardStatusElement.hidden = false;
      resultLeaderboardStatusElement.textContent = audioRecordEligibility.reason;
      resultTotalTimeBestDisplayElement.hidden = true; // 理由は1か所（ランキングの行）だけに出す
    } else if (isCleanClear && gameState.quizStartedAtMs !== null && gameState.quizFinishedAtMs !== null) {
      // 【v455 audio4】音源エラーの案内を出して止めていた時間は、通しタイムに入れない
      const clearTimeMs = Math.max(0, gameState.quizFinishedAtMs - gameState.quizStartedAtMs - gameState.audioErrorWaitMs);
      // 【2026-08-16追加、本人指示】公開設定OFF中でも、ランキング条件を満たした記録は
      // 常にローカルへ保存しておく（js/rankingCandidateStore.js）。下のsubmitTimeAttackScoreIfBetter
      // 自体は公開設定OFFだと送信をスキップするが、この保存はその判定より前に必ず行う。
      saveRankingCandidateIfBetter({
        variant: TIME_ATTACK_VARIANT.INTRO,
        questionCountValue,
        categoryFilterValue,
        clearTimeMs,
        missCount: 0,
        rule: null,
        source: "normal",
        achievedAt: Date.now(),
        actualQuestionCount: gameState.questions.length,
      });
      resultLeaderboardStatusElement.hidden = false;
      resultLeaderboardStatusElement.textContent = "ランキングを確認しています…";
      submitTimeAttackScoreIfBetter({
        variant: TIME_ATTACK_VARIANT.INTRO,
        rule: null,
        source: "normal",
        questionCountValue,
        categoryFilterValue,
        clearTimeMs,
        missCount: 0,
        playerKeyPrefix: getPlayerKeyPrefix(),
        actualQuestionCount: gameState.questions.length,
      }).then((result) => {
        if (!result.ok) {
          const messageByReason = {
            "privacy-disabled": "「フレンド」を公開するとランキングに参加できます",
            offline: "記録を端末に保存しました。オンラインに戻ると自動的にランキングへ反映されます。",
            error: "ランキングへの送信に失敗しました",
            "invalid-record": "1問でも間違えると、公開ランキングには反映されません（自己ベストには保存済みです）",
            "unsupported-dimension": "このカテゴリーはランキング対象外です（表題曲のみ・表題曲＋全員曲が対象）",
          };
          resultLeaderboardStatusElement.textContent =
            messageByReason[result.reason] ?? "ランキングへの送信に失敗しました";
          return;
        }
        resultLeaderboardStatusElement.textContent = result.updated
          ? "🏆 ランキングの記録を更新しました！"
          : "ランキング上の記録はすでにこのタイム以上でした";
      });
    } else if (!isCleanClear) {
      const skipOnlyCount = gameState.answerLog.filter((entry) => entry.resultType === "skip").length;
      const revealOnlyCount = gameState.answerLog.filter((entry) => entry.resultType === "reveal").length;
      resultLeaderboardStatusElement.hidden = false;
      if (wrongCount > 0) {
        resultLeaderboardStatusElement.textContent = `今回はランキング対象外（${wrongCount}問ミスしたため）`;
      } else if (skipOnlyCount > 0) {
        resultLeaderboardStatusElement.textContent = "今回はランキング対象外（スキップを使用したため）";
      } else if (revealOnlyCount > 0) {
        resultLeaderboardStatusElement.textContent = "今回はランキング対象外（答えを見るを使用したため）";
      } else {
        resultLeaderboardStatusElement.hidden = true;
      }
    }
  }

  answerLogListElement.innerHTML = "";
  gameState.answerLog.forEach((entry, index) => {
    const item = document.createElement("li");
    const isCorrect = entry.resultType === "correct";
    item.classList.add(isCorrect ? "is-correct-row" : "is-wrong-row");

    const resultLabel = isCorrect ? "正解" : "不正解";
    const textElement = document.createElement("span");
    textElement.classList.add("answer-log-text");
    textElement.textContent = `第${index + 1}問${quoteTitle(entry.song.title)}: ${resultLabel}（${entry.pointsEarned}点）`;
    item.appendChild(textElement);

    // 回答時間は、音源の再生に失敗した等の理由で計測できていない場合があるので、
    // データがあるときだけバッジを表示する。
    if (entry.elapsedMs !== null) {
      const timeBadge = document.createElement("span");
      timeBadge.classList.add("answer-time-badge");
      timeBadge.textContent = `${(entry.elapsedMs / 1000).toFixed(1)}秒`;
      item.appendChild(timeBadge);
    }

    answerLogListElement.appendChild(item);
  });

  // 間違えた曲の抽出・表示・復習ボタンの出し分け。通常プレイ・復習プレイどちらの結果でも
  // 同じ処理を行う（「まだ間違えた曲」を再抽出することで、復習の連続実行に対応する）。
  const missedSongs = getMissedSongs(gameState.answerLog);
  setReviewSongs(missedSongs, gameState.categoryFilterValue);
  renderMissedSongsSection(missedSongs);

  // 特別モード（苦手曲モード等）の結果画面から「間違えた曲だけ復習する」に入った場合、
  // playModeは"review"になるが、specialModeIdはstartReviewQuiz()で書き換えられずそのまま残る。
  // これを利用して「特別モードから来た復習」かどうかを判定する。
  // このケースでは、復習後に「通常プレイを始める」を出すと、特別モード側のcategoryFilterValue
  // （常にnull）を引き継いでしまい、意図しない条件で通常クイズが始まってしまうため出さない。
  const isReviewFromSpecial = isReview && gameState.specialModeId !== null;

  // このモードが専用の一覧画面を持つかどうか（例：オリジナル問題作成モードのプリセット一覧）。
  // 持たないモード（苦手曲モード）は、従来通り「ゲーム一覧に戻る」がそのまま副ボタンになる。
  const hasOwnListScreen = Boolean(specialModeDisplay?.onBackToList);
  const isSpecialWithList = isSpecial && hasOwnListScreen;
  const isReviewFromSpecialWithList = isReviewFromSpecial && hasOwnListScreen;

  // ボタン列の出し分け：「もう一度挑戦する」（通常プレイ・特別モードの結果）と
  // 「通常プレイを始める」（通常プレイ発の復習の結果）は互いに排他。
  //
  // 「タイトルに戻る」（#back-to-title-button）：
  //   通常プレイ・通常プレイ発の復習では、従来通り副ボタン。
  //   専用一覧を持たないモードから来た復習（例：苦手曲モード）では主役（primary-button）。
  //   専用一覧を持つモードから来た復習（例：オリジナル問題作成モード）では、
  //   「◯◯一覧に戻る」の方を主役にするため、こちらは副ボタンのまま。
  // 「◯◯一覧に戻る」（#back-to-mode-list-button）：専用一覧を持つモードの結果でだけ表示。
  //   そのモード自身の結果では副ボタン、そのモードから来た復習では主役にする
  //   （元の作業に最短で戻れるようにするため）。
  // 「ゲーム一覧に戻る」：専用一覧を持たないモードでは副ボタン（従来通り）、
  //   専用一覧を持つモードでは控えめなテキストリンクに格下げする。
  retryButtonElement.hidden = isReview;
  returnToNormalButtonElement.hidden = !isReview || isReviewFromSpecial;

  backToTitleButtonElement.hidden = isSpecial;
  const showTitleAsPrimary = isReviewFromSpecial && !hasOwnListScreen;
  backToTitleButtonElement.classList.toggle("primary-button", showTitleAsPrimary);
  backToTitleButtonElement.classList.toggle("secondary-button", !showTitleAsPrimary);

  backToModeListButtonElement.hidden = !(isSpecialWithList || isReviewFromSpecialWithList);
  if (!backToModeListButtonElement.hidden) {
    backToModeListButtonElement.textContent = specialModeDisplay.backToListLabel;
  }
  backToModeListButtonElement.classList.toggle("primary-button", isReviewFromSpecialWithList);
  backToModeListButtonElement.classList.toggle("secondary-button", !isReviewFromSpecialWithList);

  backToSpecialModesButtonElement.hidden = !(isSpecial || isReviewFromSpecial) || hasOwnListScreen;
  backToSpecialModesLinkElement.hidden = !(isSpecialWithList || isReviewFromSpecialWithList);
  backToTitleLinkFromSpecialElement.hidden = !isSpecial;
}

// 4つの選択肢ボタンに、それぞれ回答確定時の処理を割り当てる。
// ボタンの並び自体は固定なので、確定時に「今の問題」の該当インデックスの選択肢を参照する。
// 【2026-11-XX改訂・本人指示：回答ボタンの操作性改善】以前は「押した瞬間（click）」に
// 即確定していたが、「押し間違えて指を外へ逃がしたのに確定してしまう」という実プレイでの
// 報告を受け、「そのボタンの中で指を離した瞬間」に確定する方式（js/answerButtonInteraction.js）
// へ変更した。このボタン一覧は固定DOM（画面遷移で再生成されない）のため、ここで1回だけ
// bindすれば以後ずっと有効（onlineBattleScreen.jsのモード変更バグのような
// 「古いDOMに新しいlistenerが付いていない」問題は起きない）。
choiceButtonElements.forEach((button, index) => {
  bindPressReleaseAnswer(button, () => {
    const question = getCurrentQuestion();
    handleChoiceClick(question.choices[index]);
  });
});

// 指定した出題数・カテゴリで、曲プールの絞り込み・検証から問題生成までを行い、
// クイズ画面を開始する共通処理。スタートボタンと、結果画面の「もう一度挑戦する」の
// 両方から呼ばれる（後者は毎回この関数を通すことで、曲順・4択が必ず再抽選される）。
async function beginQuiz(questionCountValue, categoryFilterValue) {
  const categoryPool = filterSongsByCategory(SONGS, categoryFilterValue);
  const pool = await filterSongsWithImportedAudio(categoryPool);
  const errorMessage = validatePlayablePoolSize(pool);

  if (errorMessage) {
    startErrorElement.textContent = errorMessage;
    startErrorElement.hidden = false;
    return;
  }

  startErrorElement.hidden = true;
  const questionCount = resolveQuestionCount(questionCountValue, pool.length);
  // 【v451 battle P4】続けて遊んだとき、前の回の曲を後回しにして選ぶ（曲が少なければ前の回の曲も出る）
  const questions = buildQuizQuestionsAvoidingRecent(pool, questionCount, "intro");
  startQuiz(questions, questionCountValue, categoryFilterValue);
  showScreen("quiz");

  renderQuestion();
}

// 【2026-08-30追加、本人指示】アウトロクイズ：曲の最後5秒だけを聞いて当てる、
// 通常クイズに近いモード。beginQuiz()と全く同じ組み立て方（カテゴリ絞り込み→音源読み込み済み
// フィルタ→4択生成）で、playMode:"special"・specialModeId:"outroQuiz"としてstartSpecialQuiz()を
// 呼ぶ点だけが異なる（既存の#quiz-screen・#result-screenをそのまま再利用するため）。
// startSpecialQuiz()はgameState.categoryFilterValueを常にnullに戻してしまう
// （既存の苦手曲モード等と同じ設計）ため、「やり直す」でカテゴリを覚えておくために
// このモジュール内だけで最後に選ばれた設定を保持しておく
// （js/main.jsのgetLastStartedCustomQuizSelection()と同じ考え方）。
let lastOutroQuizSelection = { questionCountValue: "5", categoryFilterValue: "title-track" };

async function beginOutroQuiz(questionCountValue, categoryFilterValue) {
  const categoryPool = filterSongsByCategory(SONGS, categoryFilterValue);
  const pool = await filterSongsWithImportedAudio(categoryPool);
  const errorMessage = validatePlayablePoolSize(pool);

  if (errorMessage) {
    outroQuizStartErrorElement.textContent = errorMessage;
    outroQuizStartErrorElement.hidden = false;
    return;
  }

  outroQuizStartErrorElement.hidden = true;
  lastOutroQuizSelection = { questionCountValue, categoryFilterValue };
  const questionCount = resolveQuestionCount(questionCountValue, pool.length);
  // 【v451 battle P4】イントロと同じく、前の回の曲を後回しにして選ぶ
  const questions = buildQuizQuestionsAvoidingRecent(pool, questionCount, "outro");
  startSpecialQuiz(questions, questionCountValue, "outroQuiz");
  showScreen("quiz");
  renderQuestion();
}

// 【2026-08-30改訂・本人指示②】アウトロ・一瞬チャレンジは特殊モードではなく、
// イントロ・ランダム再生・歌詞クイズと並ぶ通常の主要モードとして扱うため、
// 「戻る」は旧特殊モード一覧（specialModes）ではなく、他の主要モードと同じくホームへ直接戻す。
outroQuizSetupBackButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  navigateWithScrollMemory("start");
});

// 【2026-10-01追加・本人指示：実機再確認で発覚、アウトロクイズ設定の出題数・カテゴリー
// ボタンにchangeリスナー自体が無く無音だった】既存の他モードと同じ、変更のたびに
// UI_CLICK効果音を鳴らす操作音を追加する。
document
  .querySelectorAll('input[name="outro-quiz-question-count"], input[name="outro-quiz-category-filter"]')
  .forEach((radio) => {
    radio.addEventListener("change", () => playSfx(SFX_EVENTS.UI_CLICK));
  });

outroQuizStartButtonElement.addEventListener("click", () => {
  // 【2026-09-23新設・本人指示：新規プレイのたびに第1問だけ無音になる問題の再調査】
  recordAudioDiagnostic("[GAME_START] スタートボタン押下（アウトロクイズ）");
  // 【2026-09-15追加・本人指示：アプリ起動後最初の第1問だけ無音になるバグ対策】
  attemptSilentUnlock();
  playSfx(SFX_EVENTS.GAME_START);
  const questionCountValue = document.querySelector('input[name="outro-quiz-question-count"]:checked').value;
  const categoryFilterValue = document.querySelector('input[name="outro-quiz-category-filter"]:checked').value;
  beginOutroQuiz(questionCountValue, categoryFilterValue);
});

// 【2026-08-30追加】一瞬チャレンジ：設定・問題・結果画面の初期化・画面遷移の配線。
// 実際の進行ロジック（回答候補生成・採点・クリア判定）はjs/instantChallengeScreen.jsに任せ、
// ここでは既存の他モードと同じく「画面遷移だけ」を担当する。
initInstantChallengeSetupScreen({
  startButton: instantChallengeStartButtonElement,
  startError: instantChallengeStartErrorElement,
  onStart: () => {
    setInstantChallengeBackLabels(null);
    showScreen("instantChallengeQuestion");
    startInstantChallengePlay();
  },
});

initInstantChallengeQuestionScreen({
  progress: instantChallengeProgressElement,
  answerSearchRow: instantChallengeAnswerSearchRowElement,
  answerSearchInput: instantChallengeAnswerSearchInputElement,
  answerCount: instantChallengeAnswerCountElement,
  answerJumpBar: instantChallengeAnswerJumpBarElement,
  answerList: instantChallengeAnswerListElement,
  answerReveal: instantChallengeAnswerRevealElement,
  answerRevealStatus: instantChallengeAnswerRevealStatusElement,
  answerRevealTitle: instantChallengeAnswerRevealTitleElement,
  answerRevealMyAnswer: instantChallengeAnswerRevealMyAnswerElement,
  countdown: instantChallengeCountdownElement,
  countdownNumber: instantChallengeCountdownNumberElement,
  audioError: instantChallengeAudioErrorElement,
  replayButton: instantChallengeReplayButtonElement,
  nextButton: instantChallengeNextButtonElement,
  backButton: instantChallengeBackButtonElement,
  quitConfirmModal: instantChallengeQuitConfirmModalElement,
  quitCancelButton: instantChallengeQuitCancelButtonElement,
  quitRestartButton: instantChallengeQuitRestartButtonElement,
  quitConfirmButton: instantChallengeQuitConfirmButtonElement,
  // 【2026-08-30追加、本人指示：苦手曲5系統完全分離／オリジナル問題作成モード一瞬対応】
  // 苦手曲モード「一瞬」タブ・オリジナル問題作成モードからの開始中は、「戻る」の先を
  // それぞれの一覧画面にする。
  onQuit: () => {
    if (isInstantChallengeWeakSongsPractice()) {
      goToWeakSongsScreen();
      return;
    }
    if (isInstantChallengeFromCustomPreset()) {
      goToCustomQuizPresetsList();
      return;
    }
    navigateWithScrollMemory("instantChallengeSetup");
  },
  onFinish: () => {
    renderInstantChallengeResult();
    showScreen("instantChallengeResult");
  },
  // 【2026-09-09新設・本人指示：音源再生失敗時の公平性対策】同じ問題スロットで3回連続
  // （元の曲＋差し替え2回）再生に失敗した場合、この回を安全に中断し、設定画面へ戻して
  // 理由を表示する（クリア記録・称号判定・プレイ履歴のいずれにも保存しない）。
  onAudioFailureAbort: (message) => {
    if (isInstantChallengeWeakSongsPractice()) {
      goToWeakSongsScreen();
    } else if (isInstantChallengeFromCustomPreset()) {
      goToCustomQuizPresetsList();
    } else {
      navigateWithScrollMemory("instantChallengeSetup");
    }
    instantChallengeStartErrorElement.textContent = message;
    instantChallengeStartErrorElement.hidden = false;
  },
});

initInstantChallengeResultScreen({
  correctCount: instantChallengeResultCorrectCountElement,
  missCount: instantChallengeResultMissCountElement,
  clearBadge: instantChallengeResultClearBadgeElement,
  breakdownList: instantChallengeResultBreakdownListElement,
  achievementList: instantChallengeResultAchievementListElement,
  achievementListLink: instantChallengeResultAchievementListLinkElement,
  // 【v472 titles・§9】称号に挑戦中で、取れなかったときだけの短い理由
  challengeNote: document.getElementById("instant-challenge-result-challenge-note"),
});

// 【2026-08-30改訂・本人指示②】上のアウトロと同じ理由でホームへ直接戻す。
instantChallengeSetupBackButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  navigateWithScrollMemory("start");
});

instantChallengeResultHomeLinkElement.addEventListener("click", () => {
  playClickSound();
  navigateWithScrollMemory("start");
});

// 【2026-09-15修正・実機回帰バグ：前問／前試合の答え合わせが一瞬表示される】以前は
// showScreen("instantChallengeQuestion")を先に呼んでいたため、まだ前回の周回の
// answerReveal（答え合わせカード）が表示されたままの問題画面が一瞬見えてから、
// retryInstantChallengeRun()（内部でIndexedDB読み込み等の非同期処理を挟む）が
// 完了して初めて状態がリセットされていた。retryInstantChallengeRun()→buildAndStartRun()
// は、内部の最後でelements.onStart()（初期化時に登録した、状態リセット後に
// showScreen＋startInstantChallengePlay()を呼ぶコールバック）を自分で呼び出すため、
// ここで重複してshowScreen/startInstantChallengePlay()を呼ぶ必要も無い
// （画面遷移は必ず状態リセットの"後"にだけ起きるようにする）。
instantChallengeResultRetryButtonElement.addEventListener("click", async () => {
  playClickSound();
  await retryInstantChallengeRun();
});

instantChallengeResultSetupButtonElement.addEventListener("click", () => {
  playClickSound();
  if (isInstantChallengeWeakSongsPractice()) {
    goToWeakSongsScreen();
    return;
  }
  if (isInstantChallengeFromCustomPreset()) {
    goToCustomQuizPresetsList();
    return;
  }
  navigateWithScrollMemory("instantChallengeSetup");
});

// スタートボタンを押したときの処理。今選ばれている出題数・カテゴリを読み取って開始する。
document.getElementById("start-button").addEventListener("click", () => {
  // 【2026-09-23新設・本人指示：新規プレイのたびに第1問だけ無音になる問題の再調査】
  recordAudioDiagnostic("[GAME_START] スタートボタン押下（通常イントロクイズ）");
  // 【2026-09-15追加・本人指示：アプリ起動後最初の第1問だけ無音になるバグ対策】
  attemptSilentUnlock();
  // 「専用イベントがあるボタンでは、汎用クリック音と二重に鳴らさない」方針により、
  // ここではplayClickSound()ではなくgameStartだけを鳴らす（2026-08-10）。
  playSfx(SFX_EVENTS.GAME_START);
  const questionCountValue = document.querySelector('input[name="question-count"]:checked').value;
  const categoryFilterValue = document.querySelector('input[name="category-filter"]:checked').value;
  beginQuiz(questionCountValue, categoryFilterValue);
});

document.getElementById("next-button").addEventListener("click", () => {
  playClickSound();
  stopTimer();
  stopAudio();
  goToNextQuestionOrResult();
});

skipButtonElement.addEventListener("click", handleSkip);
revealButtonElement.addEventListener("click", handleReveal);
audioTroubleButtonElement.addEventListener("click", handleAudioTroubleButtonClick);
// 【2026-09-16新設・本人指示：「音が出ない」救済ボタン第2段階（オンライン対戦・個人進行系）】
onlineBattleAudioTroubleButtonElement.addEventListener("click", handleOnlineBattleAudioTroubleButtonClick);

// 「もう一度挑戦する」：スタート画面を経由せず、直前と同じ出題数・カテゴリのまま
// クイズを再抽選して開始する。
// 特別モードの結果では、通常のもう一度挑戦する（beginQuiz）ではなく、そのモードの判定を
// 再計算して再開する。将来モードが増えたときは、ここに分岐を1つ足すだけでよい。
function retrySpecialQuiz() {
  if (gameState.specialModeId === "weakSongs") {
    const songIds = resolveWeakSongIds(gameState.questionCountValue);
    beginSpecialQuiz(songIds, gameState.questionCountValue, "weakSongs");
  } else if (gameState.specialModeId === "weakSongsOutro") {
    // 【2026-08-30追加、本人指示：苦手曲5系統完全分離】
    const songIds = resolveOutroWeakSongIds(gameState.questionCountValue);
    beginWeakSongsOutroPractice(songIds, gameState.questionCountValue);
  } else if (gameState.specialModeId === "weakSongsShuffle") {
    const songIds = resolveShuffleWeakSongIds(gameState.questionCountValue);
    beginWeakSongsShufflePractice(songIds, gameState.questionCountValue);
  } else if (gameState.specialModeId === "customQuiz") {
    const { songIds, distractorMode } = getLastStartedCustomQuizSelection();
    beginCustomQuiz(songIds, distractorMode);
  } else if (gameState.specialModeId === "customQuizRandomPlayback") {
    // 【2026-08-29追加、本人指示（⑭)】オリジナル問題作成モード・ランダム再生タイプの
    // 「もう一度挑戦する」・「やり直す」。
    const { songIds, distractorMode } = getLastStartedCustomQuizSelection();
    beginCustomRandomPlaybackQuiz(songIds, distractorMode);
  } else if (gameState.specialModeId === "outroQuiz") {
    // 【2026-08-30追加、本人指示】アウトロクイズの「もう一度挑戦する」・「やり直す」。
    beginOutroQuiz(lastOutroQuizSelection.questionCountValue, lastOutroQuizSelection.categoryFilterValue);
  } else if (gameState.specialModeId === "customQuizOutro") {
    // 【2026-08-30追加、本人指示（⑦）】オリジナル問題作成モード・アウトロタイプの
    // 「もう一度挑戦する」・「やり直す」。
    const { songIds, distractorMode } = getLastStartedCustomQuizSelection();
    beginCustomOutroQuiz(songIds, distractorMode);
  }
}

retryButtonElement.addEventListener("click", () => {
  playClickSound();
  if (gameState.playMode === "special") {
    retrySpecialQuiz();
    return;
  }
  stopTimer();
  stopAudio();
  beginQuiz(gameState.questionCountValue, gameState.categoryFilterValue);
});

// 「通常プレイを始める」（復習の結果画面にだけ表示）：復習に入る前と同じ出題数・カテゴリで、
// 新しい通常クイズを始める。処理内容は「もう一度挑戦する」と全く同じ
// （beginQuiz→startQuizが必ずplayModeを"normal"に戻すため、ここで個別に戻す必要はない）。
returnToNormalButtonElement.addEventListener("click", () => {
  playClickSound();
  stopTimer();
  stopAudio();
  beginQuiz(gameState.questionCountValue, gameState.categoryFilterValue);
});

// 「間違えた曲だけ復習する」：直前のrenderResult()でgameState.reviewSongs/
// reviewCategoryFilterValueに保持しておいた内容をもとに、復習クイズを組み立てて開始する。
// 通常プレイ後・復習プレイ後のどちらの結果画面から呼ばれても、同じ処理でそのまま動く。
async function beginReviewQuiz() {
  stopTimer();
  stopAudio();
  const categoryPool = filterSongsByCategory(SONGS, gameState.reviewCategoryFilterValue);
  const distractorPool = await filterSongsWithImportedAudio(categoryPool);
  const questions = buildReviewQuizQuestions(gameState.reviewSongs, distractorPool);
  startReviewQuiz(questions);
  showScreen("quiz");
  renderQuestion();
}

reviewMissedSongsButtonElement.addEventListener("click", () => {
  playClickSound();
  beginReviewQuiz();
});

// 【2026-08-29追加、本人指示（追加3）】通常クイズ結果画面から：直前にプレイした
// 出題数・カテゴリーのランキングへ直接ジャンプする（タイムアタック結果画面の
// 「🏆 ランキングを見る」と全く同じ仕組み）。
// 【2026-08-30改訂、本人指示（後半③）】アウトロクイズ（通常導線）の結果画面もこの同じ
// ボタン・リスナーを共有するため、variant等をgameStateから直接読まず、renderResult()が
// そのつど更新するresultLeaderboardVariant等の一時保持を使う。
resultLeaderboardLinkElement.addEventListener("click", () => {
  playClickSound();
  timeAttackLeaderboardReturnScreen = "result";
  showTimeAttackLeaderboard(
    resultLeaderboardVariant,
    resultLeaderboardQuestionCountValue,
    resultLeaderboardCategoryFilterValue
  );
  showScreen("timeAttackLeaderboard");
});

// 「タイトルに戻る」：出題数・カテゴリの選択も含めて初期状態に戻し、スタート画面へ。
// タイトル（スタート画面）へ戻る共通処理。「タイトルに戻る」ボタン（通常プレイ・復習の結果）と、
// 特別モードの結果に表示する控えめなテキストリンクの、両方から呼ばれる。
function goToTitle() {
  stopTimer();
  stopAudio();
  resetGameState();
  showScreen("start");
  updateModeBestScoreDisplay(); // 直前のプレイで自己ベストが更新されている可能性があるので表示し直す
}

backToTitleButtonElement.addEventListener("click", () => {
  playClickSound();
  goToTitle();
});

// 「ゲーム一覧に戻る」（特別モードの結果にだけ表示）：ゲームの画面（#game-hub-screen）へ戻る。
// 【v451 report・本人の指示 §11】前は古い「特別モード」一覧（#special-modes-screen）へ戻していたが、
// ホームの［全部のゲーム］で開くゲームの画面と同じモードのカード（同じ SPECIAL_MODES から作る）を並べた、同じ目的の画面だった。
// 結果からの戻り先だけがこの古い一覧だったので、ふだん使うゲームの画面にそろえた（入口を1つに。古い一覧の画面はほかから開かない）。
function goToSpecialModes() {
  stopTimer();
  stopAudio();
  resetGameState();
  showScreen("gameHub");
}

backToSpecialModesButtonElement.addEventListener("click", () => {
  playClickSound();
  goToSpecialModes();
});

// 専用の一覧画面を持つモード（例：オリジナル問題作成モード）でだけ表示する「◯◯一覧に戻る」。
// 戻り先の処理はSPECIAL_MODES_DISPLAYのonBackToListに任せる（モードが増えても分岐を足す必要がない）。
// resetGameState()はgameState.specialModeIdをnullに戻してしまうため、必ず先にonBackToListを
// 取り出しておく。
backToModeListButtonElement.addEventListener("click", () => {
  playClickSound();
  const onBackToList = SPECIAL_MODES_DISPLAY[gameState.specialModeId]?.onBackToList;
  stopTimer();
  stopAudio();
  resetGameState();
  onBackToList?.();
});

// 専用の一覧画面を持つモードの結果でだけ表示する、控えめな「ゲーム一覧に戻る」リンク。
// 動きはボタン版（back-to-special-modes-button）と同じ。
backToSpecialModesLinkElement.addEventListener("click", () => {
  playClickSound();
  goToSpecialModes();
});

// 特別モードの結果にだけ表示する、控えめな「タイトルに戻る」リンク。動きはボタン版と同じ。
backToTitleLinkFromSpecialElement.addEventListener("click", () => {
  playClickSound();
  goToTitle();
});

// クイズ画面の「タイトルへ」：いきなり戻らず、必ず確認モーダルを挟む。
function openQuizQuitConfirmModal() {
  playClickSound();
  quizQuitConfirmModalElement.hidden = false;
}

function closeQuizQuitConfirmModal() {
  quizQuitConfirmModalElement.hidden = true;
}

quizBackButtonElement.addEventListener("click", openQuizQuitConfirmModal);

quizQuitCancelButtonElement.addEventListener("click", () => {
  playClickSound();
  closeQuizQuitConfirmModal();
});

// オーバーレイの背景部分をクリックしたときも閉じる（他のモーダルと同じ考え方）。
quizQuitConfirmModalElement.addEventListener("click", (event) => {
  if (event.target === quizQuitConfirmModalElement) {
    closeQuizQuitConfirmModal();
  }
});

// 確認モーダルの確定ボタン：通常プレイ・復習では、結果画面の「タイトルに戻る」ボタンと
// 全く同じ処理を行う。苦手曲モード・オリジナル問題作成モードのクイズ中（playMode==="special"）
// だけ、それぞれの確認/一覧画面に戻る（文言もupdateQuizQuitDisplay()で切り替え済み）。
// どちらの場合も、renderResult()を経由しないため、自己ベスト・称号・プレイ履歴の
// いずれにも一切反映されない（この3つはすべてrenderResult()の中でのみ保存処理が呼ばれる設計）。
// resetGameState()はgameState.specialModeIdをnullに戻してしまうため、必ず先にonQuizBackを
// 取り出しておく（backToModeListButtonElementのクリック処理と同じ理由）。
// クイズを中断し、記録を一切残さず安全な画面へ戻る（結果画面を経由しないため、自己ベスト・
// 称号・プレイ履歴のいずれにも反映されない）。元は#quiz-quit-confirm-buttonのクリック処理
// だけが行っていた処理だが、「音が出ない」救済ボタン（タイムシビアなモードでの中断・
// 非タイムシビアなモードで出題できる問題が尽きた場合の最終手段）からも全く同じ挙動が
// 必要なため、named functionとして切り出して両方から呼べるようにした（2026-09-16、本人指示）。
function quitCurrentQuizWithoutSaving() {
  const isSpecial = gameState.playMode === "special";
  const isTimeAttack = gameState.playMode === "timeAttack";
  const isRandomPlayback = gameState.playMode === "randomPlayback";
  const isLocalBattle = gameState.playMode === "localBattle";
  const isOnlineBattle = gameState.playMode === "onlineBattle";
  const onQuizBack = isSpecial ? SPECIAL_MODES_DISPLAY[gameState.specialModeId]?.onQuizBack : null;
  // タイムアタック・対戦モードの正解/不正解演出のあと、自動で次へ進む予約（setTimeout）が
  // 残っていると、この画面を離れた後にタイマーが発火して勝手に次の問題や結果画面へ飛ばされて
  // しまうため、中断時は必ず取り消す。
  clearPendingTimeAttackAdvance();
  stopTimer();
  stopAudio();
  resetGameState();
  if (isTimeAttack) {
    // タイムアタックは結果画面を経由しないため、ここでも自己ベスト等には一切反映されない。
    showScreen("timeAttackSetup");
  } else if (isRandomPlayback) {
    // ランダム再生クイズも結果画面を経由しないため、自己ベストには一切反映されない。
    showScreen("randomPlaybackSetup");
  } else if (isLocalBattle) {
    // 対戦モードも結果コードを経由しないため、対戦結果としては一切残らない
    // （この対戦コード自体を使い直すことはできず、やり直すには新しく対戦を作る必要がある）。
    showScreen("battleModeSelect");
  } else if (isOnlineBattle) {
    // オンライン対戦も結果は一切送信しない。ルームから退出する後片付けは
    // js/onlineBattleScreen.js側（quitOnlineBattleDuringQuiz）に任せ、ここでは画面遷移だけ行う
    // （他のモードと同じく、呼び出し元でplayClickSound()を既に呼んでいるため、
    // elements.navigateTo経由にはせず直接showScreen()する）。
    quitOnlineBattleDuringQuiz();
    showScreen("onlineBattleEntry");
  } else if (onQuizBack) {
    onQuizBack();
  } else {
    showScreen("start");
    updateModeBestScoreDisplay();
  }
}

quizQuitConfirmButtonElement.addEventListener("click", () => {
  playClickSound();
  closeQuizQuitConfirmModal();
  quitCurrentQuizWithoutSaving();
});

// 【2026-08-29追加、本人指示（追加5）】「やり直す」：同じ設定のまま最初から再抽選して
// 始め直す。対戦モード（ローカル・オンライン）はquizQuitRestartButtonElement.hidden=trueに
// なっているため、このハンドラ自体は呼ばれない想定だが、念のためどちらの分岐にも
// 含めていない（何もしない）。
// resetGameState()は呼ばない（各begin系関数がstartQuiz()等を通じて内部で必ず
// gameStateを作り直すため、既存の#retry-button・タイムアタック/ランダム再生の
// 「もう一度挑戦する」ボタンと全く同じ考え方。それぞれの記録保存（自己ベスト・称号・
// プレイ履歴・苦手曲統計）は、いずれも今回中断した回のぶんは一切行われないまま
// （renderResult()を経由していないため）、新しい回だけがまっさらな状態で始まる）。
quizQuitRestartButtonElement.addEventListener("click", () => {
  playClickSound();
  closeQuizQuitConfirmModal();
  clearPendingTimeAttackAdvance();
  stopTimer();
  stopAudio();

  if (gameState.playMode === "special") {
    retrySpecialQuiz();
  } else if (gameState.playMode === "timeAttack") {
    const { questionCountValue, categoryFilterValue, rule, variant } = getLastTimeAttackSelection();
    beginTimeAttackQuiz(questionCountValue, categoryFilterValue, rule, variant);
  } else if (gameState.playMode === "randomPlayback") {
    const { questionCountValue, categoryFilterValue } = getLastTimeAttackSelection();
    beginRandomPlaybackQuiz(questionCountValue, categoryFilterValue);
  } else if (gameState.playMode === "normal" || gameState.playMode === "review") {
    // 通常プレイ・復習：#retry-button（もう一度挑戦する）と全く同じ処理。
    beginQuiz(gameState.questionCountValue, gameState.categoryFilterValue);
  }
});

// ルール説明モーダルの開閉。start/quiz/resultの画面切り替え（showScreen）とは無関係な、
// 単純な表示/非表示の切り替えのみで済ませている（出題数・カテゴリの選択状態には一切触れない）。
function openRulesModal() {
  playClickSound();
  rulesModalElement.hidden = false;
}

function closeRulesModal() {
  rulesModalElement.hidden = true;
}

rulesLinkElement.addEventListener("click", openRulesModal);
rulesModalCloseButtonElement.addEventListener("click", closeRulesModal);

// オーバーレイ部分（背景）をクリックしたときも閉じる。
// モーダルカード自体のクリックはバブリングで拾ってしまうと誤って閉じるため、
// クリックされた要素がオーバーレイそのものだったときだけ閉じるようにする。
rulesModalElement.addEventListener("click", (event) => {
  if (event.target === rulesModalElement) {
    closeRulesModal();
  }
});

// 苦手曲モードの判定ルール説明モーダル。開閉の仕組みはルール説明モーダルと全く同じ。
function openWeakSongsRulesModal() {
  playClickSound();
  weakSongsRulesModalElement.hidden = false;
}

function closeWeakSongsRulesModal() {
  weakSongsRulesModalElement.hidden = true;
}

weakSongsRulesLinkElement.addEventListener("click", openWeakSongsRulesModal);
weakSongsRulesModalCloseButtonElement.addEventListener("click", closeWeakSongsRulesModal);

weakSongsRulesModalElement.addEventListener("click", (event) => {
  if (event.target === weakSongsRulesModalElement) {
    closeWeakSongsRulesModal();
  }
});

// 特別モード一覧「？」の説明モーダル一式（タイムアタック・ランダム再生クイズ・
// ライブコールモード・歌詞クイズ・対戦モード・オンライン対戦）。中身は静的なHTMLで、
// 開閉の仕組みが6件とも完全に共通なため、他の説明モーダルのように1件ずつ関数を
// 書かず、ここでまとめて処理する（苦手曲/オリジナル問題作成モードは、専用画面の
// 「？」からも開ける既存の開閉関数をそのまま再利用するため、ここには含めない）。
const SPECIAL_MODE_HELP_MODALS = {
  timeAttack: { modal: timeAttackRulesModalElement, closeButton: timeAttackRulesModalCloseButtonElement },
  randomPlayback: { modal: randomPlaybackRulesModalElement, closeButton: randomPlaybackRulesModalCloseButtonElement },
  liveCallMode: { modal: liveCallModeRulesModalElement, closeButton: liveCallModeRulesModalCloseButtonElement },
  liveCallKaraoke: { modal: karaokeSyncRulesModalElement, closeButton: karaokeSyncRulesModalCloseButtonElement },
  lyricsQuiz: { modal: lyricsQuizRulesModalElement, closeButton: lyricsQuizRulesModalCloseButtonElement },
  localBattle: { modal: localBattleRulesModalElement, closeButton: localBattleRulesModalCloseButtonElement },
  partyBattle: {
    modal: document.getElementById("party-battle-rules-modal"),
    closeButton: document.getElementById("party-battle-rules-modal-close"),
  },
  onlineBattle: { modal: onlineBattleRulesModalElement, closeButton: onlineBattleRulesModalCloseButtonElement },
};

Object.values(SPECIAL_MODE_HELP_MODALS).forEach(({ modal, closeButton }) => {
  closeButton.addEventListener("click", () => {
    modal.hidden = true;
  });
  modal.addEventListener("click", (event) => {
    if (event.target === modal) {
      modal.hidden = true;
    }
  });
});

// 特別モード一覧の「？」ボタン（js/specialModesScreen.jsのonShowHelp）から呼ばれる窓口。
function openSpecialModeHelp(modeId) {
  if (modeId === "weakSongs") {
    openWeakSongsRulesModal(); // 内部でplayClickSound()を呼ぶ
    return;
  }
  if (modeId === "originalQuiz") {
    openCustomQuizPresetsRulesModal(); // 内部でplayClickSound()を呼ぶ
    return;
  }
  const entry = SPECIAL_MODE_HELP_MODALS[modeId];
  if (!entry) {
    // 【2026-10-31】「？」の説明の無いモード（アウトロクイズ・一瞬チャレンジ・コールを覚える）は、押しても何も起きなかった。
    // 「ゲームの遊び方・記録」のそのモードを開く
    playClickSound();
    openGameGuide(modeId);
    return;
  }
  playClickSound();
  entry.modal.hidden = false;
}

// 歌詞クイズオンライン対戦：3つの対戦ルール（正解数バトル/早押しバトル/ポイントバトル）の説明モーダル。
// 本文はjs/battleRules/index.jsのlabel・getRuleDescription()から毎回組み立てる。
// ハードコードした説明文を別に持たせないことで、ルールの実装（配点・タイブレーク順など）が
// 変わったときにこの説明が古いまま残ってしまう事故を防ぐ（本人指示）。
function renderBattleRulesHelpBody() {
  battleRulesHelpBodyElement.innerHTML = "";
  listAvailableBattleRules().forEach((rule) => {
    const heading = document.createElement("h3");
    heading.textContent = rule.label;
    battleRulesHelpBodyElement.appendChild(heading);

    const description = document.createElement("p");
    const defaultSettings = createDefaultBattleRuleSettings(rule.ruleId);
    description.textContent = getBattleRuleDescription(rule.ruleId, defaultSettings);
    battleRulesHelpBodyElement.appendChild(description);
  });
}

function openBattleRulesHelpModal() {
  playClickSound();
  renderBattleRulesHelpBody();
  battleRulesHelpModalElement.hidden = false;
}

function closeBattleRulesHelpModal() {
  battleRulesHelpModalElement.hidden = true;
}

battleRulesHelpLinkElement.addEventListener("click", openBattleRulesHelpModal);
battleRulesHelpModalCloseButtonElement.addEventListener("click", closeBattleRulesHelpModal);
battleRulesHelpModalElement.addEventListener("click", (event) => {
  if (event.target === battleRulesHelpModalElement) {
    closeBattleRulesHelpModal();
  }
});

// オリジナル問題作成モードの説明モーダル。開閉の仕組みは他の説明モーダルと全く同じ。
function openCustomQuizRulesModal() {
  playClickSound();
  customQuizRulesModalElement.hidden = false;
}

function closeCustomQuizRulesModal() {
  customQuizRulesModalElement.hidden = true;
}

customQuizRulesLinkElement.addEventListener("click", openCustomQuizRulesModal);
customQuizRulesModalCloseButtonElement.addEventListener("click", closeCustomQuizRulesModal);

customQuizRulesModalElement.addEventListener("click", (event) => {
  if (event.target === customQuizRulesModalElement) {
    closeCustomQuizRulesModal();
  }
});

// オリジナル問題作成モード「一覧画面」の説明モーダル（モード全体の説明）。
// 選曲画面側の説明モーダルとは別に、開閉の仕組みだけ同じものを用意する。
function openCustomQuizPresetsRulesModal() {
  playClickSound();
  customQuizPresetsRulesModalElement.hidden = false;
}

function closeCustomQuizPresetsRulesModal() {
  customQuizPresetsRulesModalElement.hidden = true;
}

customQuizPresetsRulesLinkElement.addEventListener("click", openCustomQuizPresetsRulesModal);
customQuizPresetsRulesModalCloseButtonElement.addEventListener("click", closeCustomQuizPresetsRulesModal);

customQuizPresetsRulesModalElement.addEventListener("click", (event) => {
  if (event.target === customQuizPresetsRulesModalElement) {
    closeCustomQuizPresetsRulesModal();
  }
});

// 「収録曲一覧」リンク：開くたびに、最新のシングルだけ展開した状態から始める。
songlistLinkElement.addEventListener("click", () => {
  playClickSound();
  resetSongListToDefaultView();
  navigateWithScrollMemory("songlist");
});

// 「お気に入り」タイル（スタート画面）：収録曲一覧画面を開いた直後から「お気に入り」タブを
// 表示する（UI/UX再設計で追加）。
songlistFavoritesLinkElement.addEventListener("click", () => {
  playClickSound();
  resetSongListToDefaultView("favorites");
  navigateWithScrollMemory("songlist");
});

// 収録曲一覧画面の「戻る」：試聴中の曲を必ず止めてからスタート画面へ戻る。
songlistBackButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  stopSongListPreview();
  navigateWithScrollMemory("start");
});

// 「プレイ履歴」リンク：開くたびに最新の記録で描画し直す
// （直前のプレイがあれば、その分もすぐ反映されるようにするため）。
historyLinkElement.addEventListener("click", () => {
  playClickSound();
  renderHistoryScreen();
  navigateWithScrollMemory("history");
});

// 「フレンド」リンク：開くたびに公開設定・一覧を最新の状態で描画し直す。
fanProfilesLinkElement.addEventListener("click", () => {
  playClickSound();
  renderFanProfilesScreen();
  navigateWithScrollMemory("fanProfiles");
});

// 管理者専用「🔧バックアップ管理」リンク（フレンド画面ヘッダー、2026-08-29新設）。
// このボタン自体は管理者判定がtrueのときだけ表示される（js/fanProfilesScreen.js参照）。
adminBackupLinkButtonElement.addEventListener("click", () => {
  playClickSound();
  renderAdminBackupScreen();
  resetAdminUidRepairScreen(); // 古い dry-run 結果で実行しないよう、開くたびに候補表示を消す
  navigateWithScrollMemory("adminBackup");
});
// 【2026-09-23新設・本人指示：新規プレイのたびに第1問だけ無音になる問題の再調査】
// 管理者専用「🔧音源診断ログ」リンク（上のバックアップ管理と全く同じ考え方）。
debugAudioLogLinkButtonElement.addEventListener("click", () => {
  playClickSound();
  renderDebugAudioLog();
  navigateWithScrollMemory("debugAudioLog");
});
adminBackupBackButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  navigateWithScrollMemory("fanProfiles");
});

// 「機種変更・データ引き継ぎ」（データ管理画面、2026-08-29新設）。管理者の承認を挟まず、
// 旧端末を操作できる本人だけでその場で完結する引き継ぎ。js/backupSync.jsの
// createTransferCode()/claimTransferCode()参照。
deviceTransferIssueButtonElement.addEventListener("click", async () => {
  playClickSound();
  deviceTransferIssueButtonElement.disabled = true;
  deviceTransferIssueResultElement.hidden = false;
  deviceTransferIssueResultElement.textContent = "発行しています…";
  deviceTransferCodePanelElement.hidden = true;

  // 【2026-12-14 v449 friends】書き込みは途中で打ち切らない（届いたか分からなくなるため）。12秒を過ぎたら「時間がかかっています」を足す
  const cancelSlowNotice = scheduleSlowNotice(() => {
    deviceTransferIssueResultElement.textContent = `発行しています…${SLOW_WRITE_NOTICE}`;
  });
  const result = await createTransferCode().finally(cancelSlowNotice);
  deviceTransferIssueButtonElement.disabled = false;

  if (!result.ok) {
    deviceTransferIssueResultElement.textContent = result.reason;
    return;
  }

  deviceTransferIssueResultElement.hidden = true;
  deviceTransferCodePanelElement.hidden = false;
  deviceTransferCodeDisplayElement.textContent = result.code;
  deviceTransferCodeExpiryElement.textContent = `有効期限：${new Date(result.expiresAt).toLocaleString("ja-JP")} まで（24時間）`;
  deviceTransferCopyFeedbackElement.hidden = true;
});

deviceTransferCopyButtonElement.addEventListener("click", async () => {
  playClickSound();
  const code = deviceTransferCodeDisplayElement.textContent;
  try {
    await navigator.clipboard.writeText(code);
    deviceTransferCopyFeedbackElement.hidden = false;
    deviceTransferCopyFeedbackElement.textContent = "コピーしました";
  } catch {
    deviceTransferCopyFeedbackElement.hidden = false;
    deviceTransferCopyFeedbackElement.textContent = "コピーに失敗しました。コードを長押しして手動で選択・コピーしてください";
  }
});

// 【2026-12-16 v453 transfer・本人の指示 §3】この端末に遊んだ記録があるときは、コードを送る前に確認を出す
// （何も選ばずに上書きしない）。記録が無い端末（初めて開いた端末）は、今までどおりすぐ引き継ぐ。
deviceTransferClaimButtonElement.addEventListener("click", () => {
  playClickSound();
  const code = deviceTransferCodeInputElement.value;
  if (!code.trim()) return;

  const local = getLocalTransferSummary();
  if (!local.hasData) {
    runDeviceTransferClaim(code, TRANSFER_MODE_REPLACE, false);
    return;
  }
  deviceTransferClaimResultElement.hidden = true;
  deviceTransferClaimButtonElement.disabled = true; // 確認を出している間に、もう一度送らない
  showTransferConfirm(deviceTransferConfirmElement, {
    summary: local.summary,
    actionLabel: "引き継ぐ",
    onConfirm: (mode) => runDeviceTransferClaim(code, mode, true),
    onCancel: () => {
      deviceTransferClaimButtonElement.disabled = false;
      deviceTransferClaimResultElement.hidden = false;
      deviceTransferClaimResultElement.textContent = "引き継ぎをやめました。この端末のデータは何も変わっていません（コードもまだ使っていません）。";
    },
  });
});

async function runDeviceTransferClaim(code, mode, confirmed) {
  hideTransferConfirm(deviceTransferConfirmElement);
  deviceTransferClaimButtonElement.disabled = true;
  deviceTransferClaimResultElement.hidden = false;
  deviceTransferClaimResultElement.textContent = "確認しています…";

  // 【2026-12-14 v449 friends】書き込みは途中で打ち切らない。12秒を過ぎたら「時間がかかっています」を足す
  const cancelSlowNotice = scheduleSlowNotice(() => {
    deviceTransferClaimResultElement.textContent = `確認しています…${SLOW_WRITE_NOTICE}`;
  });
  const result = await claimTransferCode(code, { mode }).finally(cancelSlowNotice);
  deviceTransferClaimButtonElement.disabled = false;

  if (!result.ok) {
    deviceTransferClaimResultElement.textContent = result.reason;
    return;
  }

  markFirstRunGuideDone(); // 【v451 guide】前の端末のデータを戻した人には、再読み込みのあと初めての案内を出さない
  const headline = `引き継ぎが完了しました（${result.displayName ?? "プレイヤー"}さんのデータ）。`;
  if (!confirmed) {
    // 記録の無い端末：今までどおり（称号・自己ベスト等の表示を復元後の内容へ確実に合わせるため、2秒後に再読み込み）
    deviceTransferClaimResultElement.textContent = `${headline}ホーム画面に戻ってご確認ください。`;
    setTimeout(() => window.location.reload(), 2000);
    return;
  }
  // 記録のある端末：何を足し・何を残したかを読めるように出す（再読み込みはボタンか60秒後）
  showTransferResult(deviceTransferClaimResultElement, {
    headline,
    lines: describeTransferResult({ mode: result.mode, report: result.mergeReport, deviceHadData: result.deviceHadData, incomingSummary: result.incomingSummary }),
    onReload: () => window.location.reload(),
  });
}

// 「データを復旧する」（データ管理画面、2026-08-29新設）。称号・履歴・自己ベスト等の
// クラウドバックアップ（js/backupSync.js）から、管理者経由で復旧するための入口。
// 【流れ】①「復旧を依頼する」で6桁番号を発行→本人が管理者へLINE等で伝える→
// ②管理者がバックアップ管理画面（js/adminBackupScreen.js）で対応→③この端末で
// 「確認する」を押すと、対応済みならその場で自動的に復元される。
dataRecoveryRequestButtonElement.addEventListener("click", async () => {
  playClickSound();
  dataRecoveryRequestButtonElement.disabled = true;
  dataRecoveryResultElement.hidden = false;
  dataRecoveryResultElement.textContent = "依頼を作成しています…";

  // 【2026-12-14 v449 friends】書き込みは途中で打ち切らない。12秒を過ぎたら「時間がかかっています」を足す
  const cancelSlowNotice = scheduleSlowNotice(() => {
    dataRecoveryResultElement.textContent = `依頼を作成しています…${SLOW_WRITE_NOTICE}`;
  });
  const result = await createRecoveryRequest().finally(cancelSlowNotice);
  dataRecoveryRequestButtonElement.disabled = false;

  if (!result.ok) {
    dataRecoveryResultElement.textContent = result.reason;
    return;
  }

  dataRecoveryResultElement.hidden = true;
  dataRecoveryCodePanelElement.hidden = false;
  dataRecoveryCodeDisplayElement.textContent = result.code;
});

dataRecoveryCheckButtonElement.addEventListener("click", async () => {
  playClickSound();
  const code = dataRecoveryCodeDisplayElement.textContent.trim();
  if (!code) return;

  dataRecoveryCheckButtonElement.disabled = true;
  dataRecoveryResultElement.hidden = false;
  dataRecoveryResultElement.textContent = "確認しています…";

  const statusResult = await checkRecoveryRequestStatus(code);
  if (!statusResult.ok) {
    dataRecoveryCheckButtonElement.disabled = false;
    dataRecoveryResultElement.textContent = statusResult.reason;
    return;
  }

  if (statusResult.status !== "resolved" || !statusResult.resolvedBackupId) {
    dataRecoveryCheckButtonElement.disabled = false;
    dataRecoveryResultElement.textContent = "まだ管理者が対応していません。しばらくしてからもう一度お試しください。";
    return;
  }

  // 【2026-12-16 v453 transfer】この端末に遊んだ記録があるときは、復元する前に確認を出す（引き継ぎコードと同じ）
  const local = getLocalTransferSummary();
  if (!local.hasData) {
    runDataRecoveryRestore(statusResult.resolvedBackupId, TRANSFER_MODE_REPLACE, false);
    return;
  }
  dataRecoveryResultElement.hidden = true;
  showTransferConfirm(dataRecoveryConfirmElement, {
    summary: local.summary,
    actionLabel: "復元する",
    onConfirm: (mode) => runDataRecoveryRestore(statusResult.resolvedBackupId, mode, true),
    onCancel: () => {
      dataRecoveryCheckButtonElement.disabled = false;
      dataRecoveryResultElement.hidden = false;
      dataRecoveryResultElement.textContent = "復元をやめました。この端末のデータは何も変わっていません（もう一度「確認する」を押すと、また選べます）。";
    },
  });
});

async function runDataRecoveryRestore(backupId, mode, confirmed) {
  hideTransferConfirm(dataRecoveryConfirmElement);
  dataRecoveryCheckButtonElement.disabled = true;
  dataRecoveryResultElement.hidden = false;
  dataRecoveryResultElement.textContent = "復元しています…";
  const restoreResult = await restoreFromBackup(backupId, { mode });
  dataRecoveryCheckButtonElement.disabled = false;

  if (!restoreResult.ok) {
    dataRecoveryResultElement.textContent = restoreResult.reason;
    return;
  }

  dataRecoveryCodePanelElement.hidden = true;
  markFirstRunGuideDone(); // 【v451 guide】前の端末のデータを戻した人には、再読み込みのあと初めての案内を出さない
  const headline = `復元が完了しました（${restoreResult.displayName ?? "プレイヤー"}さんのデータ）。`;
  if (!confirmed) {
    dataRecoveryResultElement.textContent = `${headline}ホーム画面に戻ってご確認ください。`;
    // 称号・自己ベスト等の表示を復元後の内容へ確実に合わせるため、ページを再読み込みする
    // （プレイヤー名表示・称号一覧など、多くの画面が起動時に一度だけ読み込む値を持っているため）。
    setTimeout(() => window.location.reload(), 2000);
    return;
  }
  showTransferResult(dataRecoveryResultElement, {
    headline,
    lines: describeTransferResult({ mode: restoreResult.mode, report: restoreResult.mergeReport, deviceHadData: restoreResult.deviceHadData, incomingSummary: restoreResult.incomingSummary }),
    onReload: () => window.location.reload(),
  });
}

// 「遊び方・機能ガイド」（アプリ全体の使い方）と「ゲームの遊び方・記録」（2026-10-31 全面改訂・新設）。
// ガイドの［○○を開く］は、ホームの同じボタンと同じ処理で機能を開く（openFromGuide）。開いた画面の［戻る］は
// js/appNavigationStack.js の GUIDE_RETURN_HUBS_OF_SCREEN でガイドへ戻る（ホームから直接開いたときは今までどおりホームへ）。
function openFromGuide(open) {
  if (!open) return;
  if (open.home) {
    runHomeAction(open.home);
  } else if (open.click) {
    document.getElementById(open.click)?.click();
  } else if (open.mode) {
    openSpecialModeById(open.mode); // ゲーム画面のカードと同じ（効果音もそちら）
  } else if (open.gameGuide !== undefined) {
    playClickSound();
    openGameGuide(open.gameGuide);
  } else if (open.appGuide) {
    playClickSound();
    openAppGuide();
  } else if (open.intro) {
    // イントロクイズはホームの箱から始める（出題数・カテゴリを選んでから［この設定でスタート］）。
    // ホームは記録の先頭にあるので、そのまま移ると「戻る」扱いになりガイドの記録が消える（端末の「戻る」でアプリの外へ出てしまう）。
    // ホームを新しく積み直して、端末の「戻る」でガイドへ帰れるようにする
    playClickSound();
    forcePushNextScreen("start");
    navigateWithScrollMemory("start");
    requestAnimationFrame(() => {
      const panel = document.getElementById("home-intro-panel");
      if (!panel) return;
      panel.scrollIntoView({ block: "start" });
      window.scrollBy(0, -72); // 上に貼り付く目次の分だけ下げる
    });
  } else if (open.help) {
    openSpecialModeHelp(open.help);
  } else if (open.firstRunGuide) {
    // 【v451 guide】「はじめての方へ」をホームにもう一度出して、そこへ移る（ホームは積み直す：端末の「戻る」でガイドへ）。
    // 覚えていたホームの位置へあとから戻されない（settleScrollRestore）よう、覚えた位置を 0 にしてから、案内を画面の真ん中へ
    playClickSound();
    reopenFirstRunGuide();
    screenScrollPositions.set("start", 0);
    forcePushNextScreen("start");
    navigateWithScrollMemory("start");
    requestAnimationFrame(() => {
      const card = document.getElementById("home-first-guide");
      if (card && !card.hidden) card.scrollIntoView({ block: "center" });
    });
  }
}

function openAppGuide(sectionId = "") {
  const fromScreen = document.body.dataset.screen || "start";
  if (sectionId) openGuideSection(sectionId, fromScreen === "guide" ? getGuideReturnScreenId() : fromScreen);
  else openGuideScreen(fromScreen === "guide" ? getGuideReturnScreenId() : fromScreen);
  navigateWithScrollMemory("guide");
  if (!sectionId) window.scrollTo(0, 0);
  else revealGuideSection(sectionId);
}

function openGameGuide(modeId = "") {
  const fromScreen = document.body.dataset.screen || "start";
  openGameGuideScreen(modeId, fromScreen === "gameGuide" ? getGameGuideReturnScreenId() : fromScreen);
  navigateWithScrollMemory("gameGuide");
  window.scrollTo(0, 0);
  if (modeId) revealGameGuideMode(modeId);
}

initGuideScreen(
  {
    content: document.getElementById("guide-content"),
    // 【2026-09-15新設・本人指示：アプリ紹介動画への導線】ガイドの上の動画カード。
    videoCard: document.getElementById("guide-video-card"),
    videoCardTitle: document.getElementById("guide-video-card-title"),
    videoCardDesc: document.getElementById("guide-video-card-desc"),
    videoCardNote: document.getElementById("guide-video-card-note"),
    videoCardCtaLabel: document.getElementById("guide-video-card-cta-label"),
    videoCardExternal: document.getElementById("guide-video-card-external"),
    videoOfflineNote: document.getElementById("guide-video-offline-note"),
  },
  { onOpen: openFromGuide }
);
initGameGuideScreen({ content: document.getElementById("game-guide-content") }, { onOpen: openFromGuide });
guideLinkElement.addEventListener("click", () => {
  playClickSound();
  openAppGuide();
});
guideBackButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  navigateWithScrollMemory(getGuideReturnScreenId());
});
document.getElementById("game-guide-back-button").addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  navigateWithScrollMemory(getGameGuideReturnScreenId());
});

fanProfilesBackButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  navigateWithScrollMemory("start");
});

// プレイ履歴画面の「戻る」：スタート画面へ戻る。
historyBackButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  navigateWithScrollMemory("start");
});

// プレイ履歴詳細画面の「戻る」：一覧画面へ戻る。
// renderHistoryScreen()は呼び直さない（詳細画面を見ている間に履歴データが増えることはない
// ＝復習プレイは履歴に保存されないため、一覧を再構築する必要がない）。
// ただし、画面はページ全体が縦スクロールする作りのため、一覧を再構築しないだけでは
// スクロール位置は保たれない（詳細画面の表示中に、ページのスクロール位置自体が変わるため）。
// そのため、詳細画面を開く直前の位置をhistoryListScrollYに保存しておき、ここで復元する。
historyDetailBackButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  showScreen("history");
  window.scrollTo(0, historyListScrollY);
});

// 「歴史・ディスコグラフィー」リンク：開くたびに描画し直す
// （曲データ・メンバーデータが増えることはあっても、画面を開いたまま変わることはないが、
// 他の画面と同じ描画パターンに揃えている）。
discographyLinkElement.addEventListener("click", () => {
  playClickSound();
  renderDiscographyScreen({
    songs: SONGS,
    members: MEMBERS,
    discographyEntries: DISCOGRAPHY,
    historyEvents: HISTORY_EVENTS,
    groupInfo: GROUP_INFO,
    groupActivities: GROUP_ACTIVITIES,
    liveEvents: LIVE_EVENTS,
    sisterGroups: SISTER_GROUPS,
    upcomingRelease: UPCOMING_RELEASE,
  });
  navigateWithScrollMemory("discography");
});

discographyBackButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  navigateWithScrollMemory("start");
});

// ドラマ紹介カード・収録曲一覧の特別クレジットなど、離れた画面同士を相互リンクさせたい箇所が
// 増えてきたため、カスタムイベント経由の汎用ナビゲーションを用意する（js/songlist.js・
// js/discographyScreen.jsは画面遷移の仕組みを直接importしなくてよくなる。2026-08-23追加）。
// 【v470 係G2】飛ぶ直前に、今の画面たちの状態を写す（下の受け手のあとで、行き先と一緒に積む。js/backVisitStack.js）
let appNavigateVisit = null;
window.addEventListener("app-navigate", () => {
  appNavigateVisit = backVisitStack.begin(document.body.dataset.screen);
  beginForwardLinkNavigation();
});
window.addEventListener("app-navigate", (event) => {
  const screen = event.detail?.screen;
  playClickSound();
  if (screen === "discography") {
    renderDiscographyScreen({
      songs: SONGS,
      members: MEMBERS,
      discographyEntries: DISCOGRAPHY,
      historyEvents: HISTORY_EVENTS,
      groupInfo: GROUP_INFO,
      groupActivities: GROUP_ACTIVITIES,
      liveEvents: LIVE_EVENTS,
      sisterGroups: SISTER_GROUPS,
      upcomingRelease: UPCOMING_RELEASE,
    });
    navigateWithScrollMemory("discography");
    // 【2026-10-23追加】遷移先の特定の欄（例：CM・広告）へスクロールしたい場合
    const scrollToId = event.detail?.scrollToId;
    if (scrollToId) {
      // 欄は「＝LOVEについて」タブの中にあるので、先にそのタブを開く（前回のタブが残っていると表示されないため）
      activateDiscographyTab("about");
      requestAnimationFrame(() => document.getElementById(scrollToId)?.scrollIntoView({ block: "start" }));
    }
  } else if (screen === "songlist") {
    resetSongListToDefaultView();
    navigateWithScrollMemory("songlist");
  } else if (screen === "centers") {
    // 【2026-10-27追加】収録曲一覧の「歴代センター一覧へ」：その曲の行を開き、「戻る」で元の画面へ戻す
    openCentersFrom(document.body.dataset.screen, event.detail?.songId ?? null);
  } else if (screen === "liveHistory") {
    // 【2026-10-27追加】公演の該当カードを開く（2026-10-28：ライブ履歴は【ライブ】ページへ移したので、そちらを開く）
    openLiveHubFrom(document.body.dataset.screen, { view: "history", liveId: event.detail?.liveId });
  } else if (screen === "liveHub") {
    // 【2026-10-28追加】「＝LOVEについて→ライブ」タブの案内ボタンから【ライブ】ページの各表示を開く。「戻る」で元の画面へ
    openLiveHubFrom(document.body.dataset.screen, event.detail ?? {});
  } else if (screen === "cdSales") {
    // 【2026-10-31追加】作品詳細・収録曲一覧の「CD売上・チャート記録で見る」：その作品を開き、「戻る」で元の画面へ
    openCdSalesFrom(document.body.dataset.screen, { workId: event.detail?.workId ?? null });
  }
});
window.addEventListener("app-navigate", () => {
  endForwardLinkNavigation();
  backVisitStack.commit(appNavigateVisit, document.body.dataset.screen);
  appNavigateVisit = null;
});

// ===== 全体検索・歌詞検索（2026-10-23新設・本人資料「検索機能 実装資料」） =====
// 検索画面から開いた先のページで「戻る」を押したら、検索画面（前回の検索語・開いた結果・スクロール位置のまま）へ戻す。
// 開いた先のページの「戻る」ボタン自体の処理（試聴停止・一覧の描き直し等）はそのまま実行させ、
// その直後に検索画面へ移るだけにしている（各画面の戻る処理を書き換えて壊さないため）。
//   searchReturn: { searchScreen: 戻り先の検索画面, landingScreen: 検索から開いた画面 }
let searchReturn = null;
let backClickScreenBefore = null;
document.addEventListener(
  "click",
  (event) => {
    if (searchReturn && event.target.closest?.(".back-link")) backClickScreenBefore = document.body.dataset.screen;
  },
  true
);
document.addEventListener("click", (event) => {
  const screenBefore = backClickScreenBefore;
  backClickScreenBefore = null;
  if (!searchReturn || screenBefore === null || !event.target.closest?.(".back-link")) return;
  const screenAfter = document.body.dataset.screen;
  // 開いたページそのものの「戻る」で、実際に画面が変わったときだけ（ガイドの「目次へ戻る」等の画面内の戻るは対象外）
  if (screenBefore === searchReturn.landingScreen && screenAfter !== screenBefore) {
    const target = searchReturn.searchScreen;
    // 【2026-10-28追加】戻った先の画面自体も検索などから開いていた場合は、その記録に戻す
    // （例：全体検索→ライブ→セットリスト→曲 の「戻る」を2回で、ライブ→全体検索の順に戻れるように）
    searchReturn = searchReturn.previous ?? null;
    navigateWithScrollMemory(target);
  } else if (screenAfter === "start") {
    // 検索から開いたページから、さらに別のページへ移ってからホームへ戻った場合（レビュー指摘）
    searchReturn = null;
  }
});
// 検索を経由せずにホームへ戻った場合は、以後の「戻る」を検索へ戻さない（古い記録を残さない）
onScreenChange((screenName) => {
  if (screenName === "start" && backClickScreenBefore === null) searchReturn = null;
});

// 【v470 係G2】［戻る］（画面のボタン。端末の「戻る」も同じボタンを押す＝js/appHistory.js）で画面を離れたら、
// その画面へリンクで飛んだときの控えを外し、飛ぶ前の状態（ほかの画面の絞り込み・見ていた人や作品・戻り先・位置）に戻す。
// 上の searchReturn の受け手（検索などへ戻す移動）が済んだあと＝最後に着いた画面で判断する（受け手は登録の順に動く）
let backVisitScreenBefore = null;
document.addEventListener(
  "click",
  (event) => {
    backVisitScreenBefore = event.target.closest?.(".back-link") ? document.body.dataset.screen : null;
  },
  true
);
document.addEventListener("click", () => {
  const before = backVisitScreenBefore;
  backVisitScreenBefore = null;
  if (before === null) return;
  backVisitStack.leaveByBack(before, document.body.dataset.screen);
});
// ［戻る］以外の道でホームへ着いた（ホームへのボタンなど）：控えは全部捨てる（ホームから開く画面は今までどおりの最初の表示）
onScreenChange((screenName) => {
  if (screenName === "start" && backVisitScreenBefore === null) backVisitStack.clear();
});

// 検索結果から開いたカード等を、折りたたみ（もっと見る・details）を開いてから画面中央へスクロールし、少しの間目立たせる
function revealSearchFocusTarget(selector, root = document) {
  if (!selector) return;
  const element = root.querySelector(selector);
  if (!element) return;
  if (element.hidden) {
    element.closest(".stage-voice-section, #group-cm-section")?.querySelector('.stage-voice-more-button[aria-expanded="false"]')?.click();
  }
  if (element.tagName === "DETAILS") element.open = true;
  for (let details = element.parentElement?.closest("details"); details; details = details.parentElement?.closest("details")) {
    details.open = true;
  }
  element.scrollIntoView({ block: "center" });
  element.classList.add("is-search-focus");
  setTimeout(() => element.classList.remove("is-search-focus"), 2400);
}

function renderDiscographyForSearch() {
  renderDiscographyScreen({
    songs: SONGS,
    members: MEMBERS,
    discographyEntries: DISCOGRAPHY,
    historyEvents: HISTORY_EVENTS,
    groupInfo: GROUP_INFO,
    groupActivities: GROUP_ACTIVITIES,
    liveEvents: LIVE_EVENTS,
    sisterGroups: SISTER_GROUPS,
    upcomingRelease: UPCOMING_RELEASE,
  });
}

// 「機能を開く」：ホーム画面の既存ボタンを押したのと同じ動きにする（各画面の準備処理を二重に書かないため）
async function openSearchFeatureAction(action) {
  if (action.type === "lyricsSearch") {
    playClickSound();
    await openLyricsSearchAndNavigate();
  } else if (action.type === "officialVideos") {
    // 【v460 qa9】質問AI の答えから MV・公式動画図鑑（曲のページ・メモリアル）を開く。開く処理は js/officialVideosEntry.js が "app-navigate" を受けて行う
    playClickSound();
    // 【v461 qa10】liveId（公演から探すでその公演へ）・focusVideoId（曲のページでその動画へ）も渡す（js/officialVideosEntry.js が受ける）
    window.dispatchEvent(new CustomEvent("app-navigate", { detail: { screen: "officialVideos", songId: action.songId ?? null, tab: action.tab ?? null, liveId: action.liveId ?? null, focusVideoId: action.focusVideoId ?? null } }));
  } else if (action.type === "onThisDay") {
    // 【v461 qa10】質問AI の「9月6日って何の日？」から、その日の「今日はイコラブの何の日？」のシートを開く（date が無ければ今日）
    playClickSound();
    await openOnThisDaySheet(action.date ? { date: action.date } : {});
  } else if (action.type === "click") {
    document.querySelector(action.selector)?.click();
  } else if (action.type === "specialMode") {
    document.querySelector(`.special-mode-card[data-mode-id="${action.modeId}"] .special-mode-card-tap-target`)?.click();
  } else if (action.type === "homeSection") {
    // 【2026-10-30改訂】欄はホームからゲーム画面・設定画面などへ移ったので、欄が入っている画面を探して移る
    playClickSound();
    const targetElement = document.querySelector(action.selector);
    const screenName = (targetElement && findScreenNameOfElement(targetElement)) || "start";
    navigateWithScrollMemory(screenName);
    revealSearchFocusTarget(action.selector, getScreenElement(screenName) ?? document.getElementById("start-screen"));
  }
}

// 検索結果の「ページで詳しく見る」等で、該当ページ（できれば該当カード）を開く
// options.silent：移るときの音を鳴らさない（行き先の操作が自分で音を鳴らすとき。間違えた曲のシート）
// 【v470 係G2】飛ぶ間の画面の切り替えは、端末の「戻る」の記録に新しく1件積む（js/appHistory.js の beginForwardLinkNavigation）
async function openSearchTarget(target, options = {}) {
  beginForwardLinkNavigation();
  try {
    return await openSearchTargetNow(target, options);
  } finally {
    endForwardLinkNavigation();
  }
}

// 【v471 back】画面の部品が直接ほかの画面を開くリンク（メンバーのページの「テレビ出演」など）も、
// openSearchTarget と同じく、飛ぶ直前の状態を写して［戻る］で戻せるようにする（端末の「戻る」の記録にも新しく積む）
function openAsLink(open) {
  const visit = backVisitStack.begin(document.body.dataset.screen);
  beginForwardLinkNavigation();
  try {
    open();
  } finally {
    endForwardLinkNavigation();
    backVisitStack.commit(visit, document.body.dataset.screen);
  }
}

// 【v471 back・本人の依頼 §8】シート（「今日はイコラブの何の日？」・アプリのお知らせ）から詳細へ移ったときは、
// ［戻る］で帰ったらそのシートを開き直す。飛ぶ直前の控え（begin）に「どのシートが・どの画面の上で・どの日・どの位置で」開いていたかを入れる
// （originSheet の控え役。ファイルの最後）。シートは自分で閉じてから呼ぶので、閉じる前の状態はシートの部品から受け取る。
// begin は openSearchTargetNow の最初（await より前）で同期して動くので、呼んだ直後に印を消してよい
let pendingOriginSheet = null;
function openSearchTargetFromSheet(sheet, target, options = {}) {
  const origin = sheet ? { ...sheet, screen: document.body.dataset.screen } : null;
  pendingOriginSheet = origin;
  try {
    const result = openSearchTarget(target, options);
    // 行き先が画面ではなく、同じ画面の上に重ねる全面のシート（MV・公式動画図鑑など）のときは、それを閉じたら開き直す
    if (origin) Promise.resolve(result).then(() => reopenSheetAfterOverlay(origin), () => {});
    return result;
  } finally {
    pendingOriginSheet = null;
  }
}

// 控えのシートを開き直す（もう開いていれば何もしない）
function reopenOriginSheet(origin) {
  if (!origin) return;
  if (origin.kind === "onThisDay") {
    if (!document.getElementById("otd-dialog")?.open) reopenOnThisDaySheet({ date: origin.date ?? null, scrollTop: origin.scrollTop ?? 0 }).catch(() => {});
  } else if (origin.kind === "news") {
    appUpdatesPanel?.reopen({ scrollTop: origin.scrollTop ?? 0 });
  }
}

// 同じ画面の上に重ねるもの（MV・公式動画図鑑の全面のシートなど。後から読み込むので少し遅れて出る）を開いたとき：
// それが出るのを少し待ち、閉じられたら（そのとき同じ画面のままなら）元のシートを開き直す。
// 画面が移った（ほかの画面へ行った）ときは、控えの記録（backVisitStack）の方で開き直すので、ここは何もしない
const OVERLAY_APPEAR_WAIT_MS = 8000;
function reopenSheetAfterOverlay(origin) {
  if (document.body.dataset.screen !== origin.screen) return;
  let seen = hasVisibleOverlay();
  let observer = null;
  const finish = () => {
    observer?.disconnect();
    clearTimeout(timer);
  };
  const check = () => {
    if (document.body.dataset.screen !== origin.screen) return finish();
    const open = hasVisibleOverlay();
    if (open) seen = true;
    else if (seen) {
      finish();
      reopenOriginSheet(origin);
    }
  };
  // 決まった時間のうちに何も重ならなければ、あきらめる（同じ画面の中の欄へ送るだけの行き先など）
  const timer = setTimeout(() => {
    if (!seen) finish();
  }, OVERLAY_APPEAR_WAIT_MS);
  observer = new MutationObserver(check);
  observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["hidden", "open"] });
  check();
}

async function openSearchTargetNow(target, options = {}) {
  const searchScreen = document.body.dataset.screen;
  // 【v470 係G2】飛ぶ直前の状態を写す（行き先の画面が書き換わっても、［戻る］で元へ戻せるように。js/backVisitStack.js）
  const backVisit = backVisitStack.begin(searchScreen);
  if (target.kind === "feature") {
    await openSearchFeatureAction(target.action);
  } else {
    if (!options.silent) playClickSound();
    if (target.kind === "member") {
      memberDetailReturnScreen = "members";
      membersScrollY = 0;
      openMemberDetail(SONGS, MEMBERS, MEMBER_PROFILES, MEMBER_ACTIVITIES, target.memberId);
      navigateWithScrollMemory("memberDetail");
      window.scrollTo(0, 0);
      revealSearchFocusTarget(target.focusSelector, document.getElementById("member-detail-screen"));
    } else if (target.kind === "membersList") {
      renderMembersScreen(SONGS, MEMBERS, MEMBER_PROFILES);
      navigateWithScrollMemory("members");
      revealSearchFocusTarget(`[data-member-id="${target.memberId}"]`, document.getElementById("members-screen"));
    } else if (target.kind === "discography") {
      renderDiscographyForSearch();
      navigateWithScrollMemory("discography");
      activateDiscographyTab(target.tab ?? "about");
      window.scrollTo(0, 0);
      revealSearchFocusTarget(target.focusSelector, document.getElementById("discography-screen"));
    } else if (target.kind === "work") {
      discographyScrollY = 0;
      openWorkDetail(SONGS, DISCOGRAPHY, target.workId);
      navigateWithScrollMemory("workDetail");
      window.scrollTo(0, 0);
    } else if (target.kind === "song") {
      const row = revealSongInList(target.songId);
      navigateWithScrollMemory("songlist");
      if (row) {
        row.scrollIntoView({ block: "center" });
        row.classList.add("is-search-focus");
        setTimeout(() => row.classList.remove("is-search-focus"), 2400);
      }
    } else if (target.kind === "guide") {
      // 【2026-10-31】ガイドは1ページになったので、その項目を開いてそこまで移る（戻ると検索へ）
      openGuideSection(target.sectionId, searchScreen);
      navigateWithScrollMemory("guide");
      window.scrollTo(0, 0);
      revealGuideSection(target.sectionId);
    } else if (target.kind === "liveHub") {
      // 【2026-10-28追加】【ライブ】ページの該当の表示（過去のライブの公演・ライブ映像のカード等）
      openLiveHubFrom(searchScreen, target);
    } else if (target.kind === "anniversary") {
      // 【2026-10-29追加】周年ヒストリーのその周年
      openAnniversaryFrom(searchScreen, { period: target.period });
    } else if (target.kind === "tvAppearances") {
      // 【2026-10-29追加】音楽番組出演アーカイブのその回
      openTvAppearancesFrom(searchScreen, { focusDate: target.focusDate });
    } else if (target.kind === "tvVariety") {
      // 【2026-11-01追加】テレビ出演（バラエティ・情報番組）：番組名で探した一覧／メンバーで絞った一覧
      openTvVarietyFrom(searchScreen, { query: target.query, memberId: target.memberId });
    } else if (target.kind === "youtubeAppearances") {
      // 【2026-11-02追加】YouTube 出演図鑑：タイトル・企画で探した一覧／メンバーで絞った一覧
      openYoutubeAppearances({ query: target.query, memberIds: target.memberIds, year: target.year, returnScreen: searchScreen });
    } else if (target.kind === "cdSales") {
      // 【2026-10-31追加】CD売上・チャート記録のその作品
      openCdSalesFrom(searchScreen, { workId: target.workId, tab: target.tab });
    } else if (target.kind === "cdBonus") {
      // 【2026-11-02追加】CD・特典映像図鑑のその作品（TYPE・映像まで）
      openCdBonusFrom(searchScreen, { workId: target.workId, typeId: target.typeId, videoId: target.videoId });    } else if (target.kind === "seichi") {
      // 【2026-12-03 UX v2】聖地巡礼のその場所（［戻る］で検索の画面へ）
      openSeichiSpotFromOutside(target.spotId, { returnScreen: searchScreen });
    } else if (target.kind === "calendar") {
      // 【2026-11-24追加】＝LOVEカレンダーのその日（質問AIの「カレンダーで見る」）
      // 【2026-12-07 v442】見え方（週間・月間一覧）と「推しメンだけ」も渡す（js/qaScheduleLink.js）
      // 【2026-12-07 v442 fix-home H1】種類の絞り込みは filterKind（答えた予定が見える種類。js/qaScheduleLink.js）。
      // 指定の無いリンク（日付だけ）は、前に開いたときの絞り込みを残さず「すべて」で開く（答えた予定が隠れないように）
      openCalendar({
        date: target.date ?? null,
        view: target.view ?? null,
        member: target.member ?? (target.memberId ? null : "all"),
        memberId: target.memberId ?? null,
        kind: target.filterKind ?? (target.category ? null : "all"),
        category: target.category ?? null,
        returnScreen: searchScreen,
      });
    } else if (target.kind === "call") {
      // 【質問AI R24】ライブコールのその曲（コール表。この端末で使えなければ曲のページ）。［戻る］で元の画面へ
      openLiveCallFrom(searchScreen);
      await openLiveCallSongFromOutside(target.songId, "sheet");
    } else if (target.kind === "mvBook") {
      // 【質問AI R24】聖地巡礼の MV 図鑑のその曲
      await openSeichiMvFromOutside({ songId: target.songId ?? null, workId: target.workId ?? null }, { returnScreen: searchScreen });
    } else if (target.kind === "seichiSearch") {
      // 【質問AI R24】聖地巡礼のさがす（言葉・地域で絞る）
      // 【v438 I-07】near：近くの聖地の一覧（現在地は一覧の画面で利用者が許可したときだけ。質問AI は使わない）
      if (target.near === true) await openSeichiNearFromOutside({ returnScreen: searchScreen });
      else await openSeichiSearchFromOutside({ query: target.query ?? "", area: target.area ?? "", memberId: target.memberId ?? "" }, { returnScreen: searchScreen });
    } else if (target.kind === "seichiPlanner") {
      // 【v470 係F】質問AI の案内から、巡礼プランナー（条件を先に入れて）・新着聖地。［戻る］で元の画面へ
      await openSeichiPlannerFromOutside({ view: target.view ?? "form", preset: target.preset ?? null }, { returnScreen: searchScreen });
    } else if (target.kind === "photoStudio") {
      // 【質問AI R24】推しフォトスタジオ（CONTRACTS A）。「入力済み」で開けない版では、今までどおりトップを開く
      const args = target.args ?? {};
      const canCreate = photoStudioEntryModule.PHOTO_STUDIO_CREATE_READY === true;
      const opened = canCreate ? await photoStudioEntryModule.openPhotoStudio("create", args).catch(() => false) : false;
      if (!opened) await photoStudioEntryModule.openPhotoStudio("top");
    }
  }
  const landingScreen = document.body.dataset.screen;
  backVisitStack.commit(backVisit, landingScreen);
  // ホームでは「戻る」の付け替えは不要。検索画面の上に開くモーダル（サウンド設定等）では、今の記録をそのまま残す。
  // 【2026-10-28追加】今いる画面自体が検索などから開いた画面なら、その記録を previous に残す（戻るを重ねられるように）
  if (landingScreen === "start") {
    searchReturn = null;
  } else if (landingScreen !== searchScreen) {
    const previous = searchReturn && searchReturn.landingScreen === searchScreen ? searchReturn : null;
    searchReturn = { searchScreen, landingScreen, previous };
  }
}

initAppSearchScreen(
  {
    input: document.getElementById("app-search-input"),
    clearButton: document.getElementById("app-search-clear-button"),
    categoryRow: document.getElementById("app-search-categories"),
    status: document.getElementById("app-search-status"),
    resultList: document.getElementById("app-search-results"),
    moreRow: document.getElementById("app-search-more"),
    suggestions: document.getElementById("app-search-suggestions"),
  },
  { onOpenTarget: openSearchTarget }
);

initLyricsSearchScreen(
  {
    input: document.getElementById("lyrics-search-input"),
    clearButton: document.getElementById("lyrics-search-clear-button"),
    status: document.getElementById("lyrics-search-status"),
    notInstalled: document.getElementById("lyrics-search-not-installed"),
    openDataButton: document.getElementById("lyrics-search-open-data-button"),
    resultList: document.getElementById("lyrics-search-results"),
    moreRow: document.getElementById("lyrics-search-more"),
    nameMatches: document.getElementById("lyrics-search-name-matches"),
    similar: document.getElementById("lyrics-search-similar"),
  },
  {
    // 「曲を聴く」：収録曲一覧の該当曲の位置を開く（自動再生はしない）
    onOpenSong: (songId) => openSearchTarget({ kind: "song", songId }),
    onOpenDataManagement: () => openSearchTarget({ kind: "feature", action: { type: "homeSection", selector: "#lyrics-import-section" } }),
  }
);

document.getElementById("app-search-link").addEventListener("click", () => {
  playClickSound();
  searchReturn = null;
  openAppSearchScreen();
  navigateWithScrollMemory("appSearch");
  if (shouldFocusAppSearchInput()) focusAppSearchInput();
});
// ===== 【R11-qa】質問AI（2026-11-03新設）。全体検索とは別の画面。答えのボタンは全体検索と同じ openSearchTarget で開き、
// 開いた先の［戻る］で質問AI（最後の質問と答えのまま）へ戻る（searchReturn の仕組みは画面の名前によらない）。
// 最新情報（r11-news）との連携：統合のときに次の1行を足す（ここではつながっていない＝「最新情報を読み込めていません」と答える）
// 【2026-11-03 統合】つないだ。取得から日が経った（stale）データも、根拠に取得日を付けて答える（items は ready・stale のときだけ入る）
// 【2026-12-05 v438 軽さ】画面の部品は押したときに読み込む（js/qaEntry.js）。読み込むまでは「準備しています」、失敗したら［もう一度読み込む］
let qaReturnScreen = "start";
initQaEntry({
  container: document.getElementById("qa-content"),
  onOpenTarget: (target) => openSearchTarget(target),
  newsProvider: () => {
    const snapshot = getOfficialNewsSnapshot();
    return snapshot.state === OFFICIAL_NEWS_STATE.STALE ? { ...snapshot, state: OFFICIAL_NEWS_STATE.READY } : snapshot;
  },
  onScreenChange,
  playClickSound,
});
document.getElementById("qa-home-link").addEventListener("click", () => {
  playClickSound();
  qaReturnScreen = "start";
  searchReturn = null;
  navigateWithScrollMemory("qa");
  openQaFromEntry();
});
document.getElementById("qa-back-button").addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  navigateWithScrollMemory(qaReturnScreen);
});
// ===== 【R11-qa】ここまで

document.getElementById("app-search-back-button").addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  navigateWithScrollMemory("start");
});
// 【2026-10-28追加・本人指示】歌詞検索の「戻る」の行き先＝開いた画面（全体検索・ホーム・ライブ初心者ガイド等）。
// 全体検索から開いたときだけ「全体検索へ」の切り替えを出す。全体検索の検索語・カテゴリ・開いた結果は
// js/appSearchScreen.js が、スクロール位置は navigateWithScrollMemory が覚えているので、戻るだけで元どおりになる。
let lyricsSearchReturnScreen = "start";
const lyricsSearchToAppSwitchElement = document.getElementById("lyrics-search-to-app-switch");
function setLyricsSearchReturnScreen(fromScreen) {
  lyricsSearchReturnScreen = fromScreen && fromScreen !== "lyricsSearch" ? fromScreen : "start";
  lyricsSearchToAppSwitchElement.hidden = lyricsSearchReturnScreen !== "appSearch";
}
// 先に画面を切り替えてから歌詞データを読む（曲数が多い端末でも、押してすぐ画面が切り替わるように）
async function openLyricsSearchAndNavigate() {
  setLyricsSearchReturnScreen(document.body.dataset.screen);
  navigateWithScrollMemory("lyricsSearch");
  await openLyricsSearchScreen();
  if (shouldFocusLyricsSearchInput()) focusLyricsSearchInput();
}
// 【2026-10-24新設】ライブ初心者ガイド。ガイド内の「コールを練習してみる」等は、全体検索の「この機能を開く」と
// 同じ openSearchFeatureAction() で既存機能を開く（各画面の準備処理を二重に書かないため）。
initLiveGuideScreen(
  { container: document.getElementById("live-guide-content") },
  { onOpenAction: (action) => openSearchFeatureAction(action) }
);
document.getElementById("live-guide-link").addEventListener("click", () => {
  playClickSound();
  openLiveGuideScreen();
  navigateWithScrollMemory("liveGuide");
});
document.getElementById("live-guide-back-button").addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  navigateWithScrollMemory("start");
});

// 【2026-10-28新設・本人指示】【ライブ】ページ。曲名をタップした先・ガイド・ライブコールモードへは、全体検索と同じ
// openSearchTarget() で移り、移った先の「戻る」でこのページ（開いていた表示・スクロール位置のまま）へ戻す。
// ページの中の表示の行き来（トップ→セットリスト一覧→1公演 など）は js/liveHubScreen.js が受け持つ。
const liveHubScreenElement = document.getElementById("live-hub-screen");
let liveHubReturnScreen = "start";
function openLiveHubFrom(returnScreen, options = {}) {
  liveHubReturnScreen = returnScreen && returnScreen !== "liveHub" ? returnScreen : "start";
  const { focusSelector } = openLiveHubScreen(options);
  navigateWithScrollMemory("liveHub");
  window.scrollTo(0, 0);
  if (focusSelector) revealSearchFocusTarget(focusSelector, liveHubScreenElement);
}
initLiveHubScreen(
  { container: document.getElementById("live-hub-content") },
  {
    onOpenSong: (songId) => openSearchTarget({ kind: "song", songId }),
    onOpenAction: (action) => openSearchTarget({ kind: "feature", action }),
    onRevealTarget: (selector) => revealSearchFocusTarget(selector, liveHubScreenElement),
  }
);
// ホームの入口のほか、全体検索の「この機能を開く」・ライブ初心者ガイドのリンクからも押される（戻る先＝押した画面）
document.getElementById("live-hub-link").addEventListener("click", () => {
  playClickSound();
  openLiveHubFrom(document.body.dataset.screen);
});
document.getElementById("live-hub-back-button").addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  if (goBackInLiveHub()) return; // ページの中の1つ前の表示へ戻った
  navigateWithScrollMemory(liveHubReturnScreen);
});
// 【2026-12-15 v451 live・本人の指示 §5 案A】ライブ履歴・セトリの「このセトリで予習・復習」（js/setlistPractice.js）。
// 今ある画面を開くだけ（連続再生・問題をつくる・コールを覚える）。どの画面も［戻る］でセトリ（開いていた位置のまま）へ戻る。
// 欄はライブ履歴・セトリと思い出アルバム（photoStudio）の両方にあるので、戻る先は「押したときの画面」にする。
initSetlistPractice({
  playInOrder: (songs, label) => {
    continuousPlayReturnScreen = document.body.dataset.screen || "liveHub";
    refreshContinuousPlayScreen({ source: "setlist", songs, label });
    navigateWithScrollMemory("continuousPlay");
  },
  openCustomQuiz: (quizType, prefill) => {
    setCustomQuizPresetsType(quizType);
    setCustomQuizType(quizType);
    openCustomQuizScreenForNewPreset(quizType, prefill);
    markCustomQuizOpenedFromSetlist(document.body.dataset.screen || "liveHub");
    navigateWithScrollMemory("customQuiz");
    window.scrollTo(0, 0);
  },
  openCall: async (songId) => {
    openLiveCallFrom(document.body.dataset.screen || "liveHub");
    await openLiveCallSongFromOutside(songId, "sheet");
  },
  // クイズの結果画面の［セトリに戻る］：覚えていた画面（セトリ・アルバム）へ（セトリは欄・位置がそのまま、アルバムは欄を開き直す）
  returnToSetlist: (screen) => navigateWithScrollMemory(screen),
});
// 問題をつくる・クイズ・結果・歌詞クイズ以外（セット一覧・ホーム・ゲーム一覧・特別モード一覧など）へ移ったら、「セトリから」の印を忘れる
// 結果画面に入ったら、セトリから始めた「問題をつくる」の回だけ［セトリに戻る］を置く（イントロは［オリジナル問題一覧に戻る］、歌詞は［オリジナル問題一覧へ戻る］の下）
onScreenChange((screenName) => {
  noteScreenForSetlistReturn(screenName);
  if (screenName === "result") {
    syncSetlistReturnButton(backToModeListButtonElement, {
      id: "result-setlist-return-button",
      isCustomQuizRun: gameState.playMode === "special" && isCustomQuizSpecialMode(gameState.specialModeId),
    });
  }
  if (screenName === "lyricsQuizResult") {
    syncSetlistReturnButton(lyricsQuizResultSetupButtonElement, { id: "lyrics-quiz-result-setlist-return-button", isCustomQuizRun: isLyricsQuizFromCustomPreset() });
  }
});

// 【2026-10-27新設】歴代センター一覧。入口は「＝LOVEについて」の作品一覧タブと、収録曲一覧のセンター欄。
// 曲名・メンバーをタップした先では、全体検索と同じ openSearchTarget() を使い、「戻る」でこの一覧へ戻す。
let centersReturnScreen = "discography";
// view："sheet" のとき 1枚表で開く（【2026-11-01 R8・本人の依頼 3】楽曲の側の入口「センター1枚表」から）
function openCentersFrom(returnScreen, focusSongId = null, view = null) {
  centersReturnScreen = returnScreen && returnScreen !== "centers" ? returnScreen : "discography";
  navigateWithScrollMemory("centers");
  openCentersScreen({ focusSongId, view });
}
initCentersScreen(
  { container: document.getElementById("centers-content") },
  {
    onOpenSong: (songId) => openSearchTarget({ kind: "song", songId }),
    // 卒業メンバーは詳細ページを持たないため、メンバー紹介の該当カードを開く
    onOpenMember: (member) =>
      openSearchTarget(
        member.status === MEMBER_STATUS.ACTIVE ? { kind: "member", memberId: member.id } : { kind: "membersList", memberId: member.id }
      ),
  }
);
document.getElementById("centers-link").addEventListener("click", () => {
  playClickSound();
  openCentersFrom("discography");
});
// 【2026-11-01 R8・本人の依頼 3】楽曲・歌詞の画面の「センター1枚表」（戻る先は楽曲・歌詞の画面）
document.getElementById("center-sheet-hub-link").addEventListener("click", () => {
  playClickSound();
  openCentersFrom("musicHub", null, "sheet");
});
document.getElementById("centers-back-button").addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  navigateWithScrollMemory(centersReturnScreen);
});

// 【2026-10-29新設・本人の要望】「＝LOVEの歩み・周年ヒストリー」。入口は「＝LOVEについて」の年表タブ。
// 出来事から、ライブ履歴・収録曲・作品・メンバー・音楽番組出演へ飛び、「戻る」で元の画面へ戻れるようにする。
let anniversaryReturnScreen = "discography";
function openAnniversaryFrom(returnScreen, options = {}) {
  anniversaryReturnScreen = returnScreen && returnScreen !== "anniversary" ? returnScreen : "discography";
  navigateWithScrollMemory("anniversary");
  openAnniversaryScreen(options);
}
initAnniversaryScreen(
  { container: document.getElementById("anniversary-content") },
  {
    onOpenTarget: (target) => {
      if (target.kind === "live") openLiveHubFrom("anniversary", { view: "history", liveId: target.liveId });
      else if (target.kind === "song") openSearchTarget({ kind: "song", songId: target.songId });
      else if (target.kind === "work") openSearchTarget({ kind: "work", workId: target.workId });
      else if (target.kind === "member") {
        const member = MEMBERS.find((m) => m.id === target.memberId);
        openSearchTarget(member?.status === MEMBER_STATUS.ACTIVE ? { kind: "member", memberId: target.memberId } : { kind: "membersList", memberId: target.memberId });
      } else if (target.kind === "tv") openTvAppearancesFrom("anniversary", { focusDate: target.date });
      else if (target.kind === "cdSales") openCdSalesFrom("anniversary", { workId: target.workId });
    },
  }
);
// ホーム「＝LOVEをもっと知る」の入口（2026-10-29）
document.getElementById("anniversary-home-link").addEventListener("click", () => {
  playClickSound();
  openAnniversaryFrom("start");
});
document.getElementById("tv-appearances-home-link").addEventListener("click", () => {
  playClickSound();
  openTvAppearancesFrom("start");
});
document.getElementById("anniversary-link").addEventListener("click", () => {
  playClickSound();
  openAnniversaryFrom("discography");
});
document.getElementById("anniversary-back-button").addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  navigateWithScrollMemory(anniversaryReturnScreen);
});

// 【2026-10-29新設・本人の要望】「音楽番組出演・披露曲アーカイブ」。入口は「＝LOVEについて」の年表タブと、周年ヒストリーの出来事・全体検索。
let tvAppearancesReturnScreen = "discography";
function openTvAppearancesFrom(returnScreen, options = {}) {
  tvAppearancesReturnScreen = returnScreen && returnScreen !== "tvAppearances" ? returnScreen : "discography";
  navigateWithScrollMemory("tvAppearances");
  openTvAppearancesScreen(options);
}
initTvAppearancesScreen(
  { container: document.getElementById("tv-appearances-content") },
  {
    onOpenSong: (songId) => openSearchTarget({ kind: "song", songId }),
    // 【2026-11-01追加】歌以外のテレビ出演へ。テレビ出演のページから来ていたら、戻るのと同じにする（行ったり来たりで「戻る」の行き先が輪にならないように）
    onOpenTvVariety: () => {
      playClickSound();
      if (tvAppearancesReturnScreen === "tvVariety") navigateWithScrollMemory("tvVariety");
      else openTvVarietyFrom("tvAppearances");
    },
  }
);
document.getElementById("tv-appearances-link").addEventListener("click", () => {
  playClickSound();
  openTvAppearancesFrom("discography");
});
document.getElementById("tv-appearances-back-button").addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  navigateWithScrollMemory(tvAppearancesReturnScreen);
});

// 【2026-11-01新設・本人の依頼】「テレビ出演（バラエティ・情報番組）」。入口はホーム「＝LOVEをもっと知る」・「＝LOVEについて」の年表タブ・
// 音楽番組のページ・メンバーのページ（そのメンバーで絞った一覧）・全体検索（番組名・メンバー名）・使い方ガイド。
let tvVarietyReturnScreen = "start";
function openTvVarietyFrom(returnScreen, options = {}) {
  tvVarietyReturnScreen = returnScreen && returnScreen !== "tvVariety" ? returnScreen : "start";
  navigateWithScrollMemory("tvVariety");
  window.scrollTo(0, 0);
  openTvVarietyScreen(options);
}
initTvVarietyScreen(
  { container: document.getElementById("tv-variety-content") },
  {
    // 歌の披露は音楽番組のページへ。音楽番組のページから来ていたら、戻るのと同じにする
    onOpenMusicShows: () => {
      playClickSound();
      if (tvVarietyReturnScreen === "tvAppearances") navigateWithScrollMemory("tvAppearances");
      else openTvAppearancesFrom("tvVariety");
    },
  }
);
document.getElementById("tv-variety-home-link").addEventListener("click", () => {
  playClickSound();
  openTvVarietyFrom("start");
});
document.getElementById("tv-variety-link").addEventListener("click", () => {
  playClickSound();
  openTvVarietyFrom("discography");
});
document.getElementById("tv-variety-back-button").addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  navigateWithScrollMemory(tvVarietyReturnScreen);
});
// ホームの札：件数（データから数える）
{
  const badge = document.getElementById("home-know-variety-badge");
  if (badge && TV_VARIETY_RECORDS.length > 0) {
    badge.textContent = `${TV_VARIETY_RECORDS.length}件`;
    badge.hidden = false;
  }
}

// 【2026-11-01新設・本人の決定「投稿カードの形」】「歴代グッズ図鑑」。入口はホーム「＝LOVEをもっと知る」・全体検索・使い方ガイド。
// 一覧（goods）→ 詳細（goodsDetail）の2つの画面。詳細の［一覧へ］・端末の「戻る」で一覧へ（一覧の条件・位置はそのまま）。
let goodsReturnScreen = "start";
function openGoodsFrom(returnScreen, options = {}) {
  goodsReturnScreen = returnScreen && returnScreen !== "goods" && returnScreen !== "goodsDetail" ? returnScreen : "start";
  navigateWithScrollMemory("goods");
  window.scrollTo(0, 0);
  openGoodsScreen(options);
}
initGoodsScreen(
  { listContainer: document.getElementById("goods-content"), detailContainer: document.getElementById("goods-detail-content") },
  {
    onOpenDetail: (itemId) => {
      playClickSound();
      renderGoodsDetail(itemId);
      navigateWithScrollMemory("goodsDetail");
      window.scrollTo(0, 0);
      // 読み上げ・キーボードの位置を、詳細の題名へ移す（画面が切り替わったことが分かるように）
      document.getElementById("goods-detail-title")?.focus({ preventScroll: true });
    },
  }
);
document.getElementById("goods-home-link").addEventListener("click", () => {
  playClickSound();
  openGoodsFrom("start");
});
document.getElementById("goods-back-button").addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  navigateWithScrollMemory(goodsReturnScreen);
});
document.getElementById("goods-detail-back-button").addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  navigateWithScrollMemory("goods");
});
// ホームの札：件数（データから数える）。【v463 perf11】データは起動の後に読む（札はホームの下の方。読めなければ札を出さないまま）
import("./data/goods.js")
  .then(({ GOODS_ITEMS }) => {
    const badge = document.getElementById("home-know-goods-badge");
    if (badge && GOODS_ITEMS.length > 0) {
      badge.textContent = `${GOODS_ITEMS.length}件`;
      badge.hidden = false;
    }
  })
  .catch(() => {});

// 【2026-11-02新設・本人の依頼 R10-1】「YouTube 出演図鑑」。入口はホーム「＝LOVEをもっと知る」（仮の入口）・メンバーのページ・全体検索。
// 開くのは js/youtubeAppearancesScreen.js の openYoutubeAppearances({ memberIds, year, sort, query })。
// ここでは画面の切り替えと［戻る］の行き先だけを受け持つ（条件・表示した件数は画面の側が保つ。スクロールは navigateWithScrollMemory が保つ）。
let youtubeAppearancesReturnScreen = "start";
initYoutubeAppearancesScreen(
  { container: document.getElementById("youtube-appearances-content") },
  {
    onShow: ({ returnScreen }) => {
      youtubeAppearancesReturnScreen = returnScreen && returnScreen !== "youtubeAppearances" ? returnScreen : "start";
      navigateWithScrollMemory("youtubeAppearances");
      window.scrollTo(0, 0);
    },
  }
);
// 【2026-12-25 v465 pp12】YouTube 出演図鑑を開く（ホーム・メンバーのページ・メンバー一覧・検索の4か所がここを通る）。
// 初めてのときだけ、YouTube の機能の同意を聞く（YouTube API サービスの開発者ポリシー III.A.2。js/youtubeConsent.js は押したときに読む）。
// 同意済みなら何も出さずにすぐ開く。［今は使わない］なら開かない（元の画面のまま）。同意の部品を読めないとき（電波が無く、まだ端末に
// 保存されていない）は開かずに案内する（同意を聞かないまま開かない）。画面を描く途中の失敗は、この案内にまとめない（今までどおり）
function openYoutubeAppearances(options) {
  import("./youtubeConsent.js")
    .then((consent) => consent.ensureYoutubeConsent({ playBackSound: () => playSfx(SFX_EVENTS.UI_BACK) }))
    .then(
      (agreed) => {
        if (agreed) showYoutubeAppearances(options);
      },
      (error) => {
        console.warn("YouTube の機能の同意の画面を読み込めませんでした", error);
        window.alert("YouTube 出演図鑑を開けませんでした。電波のよい所で、もう一度開いてください。");
      }
    );
}
document.getElementById("youtube-appearances-home-link").addEventListener("click", () => {
  playClickSound();
  openYoutubeAppearances({ returnScreen: "start" });
});
document.getElementById("youtube-appearances-back-button").addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  navigateWithScrollMemory(youtubeAppearancesReturnScreen);
});
// ホームの札：収録の本数（出演者未確認を除く）。【2026-11-03】データは公開のたびに作るファイルを、起動のあとで読む。
// 読めて期限内のときだけ札を出す（期限切れ・データなしは出さない）
onYoutubeAppearanceDataChange((snapshot) => {
  const badge = document.getElementById("home-know-youtube-badge");
  if (!badge) return;
  const count = snapshot.state === YOUTUBE_DATA_STATE.READY ? snapshot.videos.filter((video) => video.status !== "unconfirmed").length : 0;
  badge.textContent = count > 0 ? `${count}本` : "";
  badge.hidden = count === 0;
  // メンバー一覧を開いている間に読み終えたら、卒業メンバーの「在籍していたころの YouTube 出演動画」を出すために描き直す
  if (document.body.dataset.screen === "members") renderMembersScreen(SONGS, MEMBERS, MEMBER_PROFILES);
});
// 【v466 pp13・本人の依頼【4】】出演図鑑のデータ（動画の題・公開日など YouTube API サービスから取ったもの）は、同意したあとでだけ読む
// （YouTube API サービスの開発者ポリシー III.A.2：使う前にプライバシーポリシーへの同意）。同意の前は読まないので、ホームの札・
// メンバーのページの本数・全体検索・質問AI・聖地の新しい MV には出ない（どこも「データが無い」ときの形のまま）。
// 同意したら（どちらかの図鑑の入口の同意の画面）、その場で読み始める（同意の前に起動していても、開き直さずに出る）
const loadYoutubeAppearanceDataAfterConsent = () => loadYoutubeAppearanceData({ memberIds: new Set(MEMBERS.map((member) => member.id)) });
// 【v467 pp14】取り消し（設定）のあとにもう一度同意したときも読むよう、受け手はいつも登録する（同じ回に2回は読まない作り）
if (hasYoutubeConsent()) loadYoutubeAppearanceDataAfterConsent();
onYoutubeConsentGranted(loadYoutubeAppearanceDataAfterConsent);

// 【v467 pp14・本人の依頼【4】】設定・データ管理の［YouTube の機能の同意］：今の状態・取り消し（js/youtubeConsentRevoke.js は押したときに読む）
const settingsYoutubeConsentDesc = document.getElementById("settings-youtube-consent-desc");
function updateSettingsYoutubeConsentDesc() {
  if (settingsYoutubeConsentDesc) settingsYoutubeConsentDesc.textContent = hasYoutubeConsent() ? "同意しています（ここで取り消せます）" : "同意していません（ほかの機能はそのまま使えます）";
}
updateSettingsYoutubeConsentDesc();
onYoutubeConsentGranted(updateSettingsYoutubeConsentDesc);
onYoutubeConsentRevoked(updateSettingsYoutubeConsentDesc);
document.getElementById("settings-youtube-consent")?.addEventListener("click", () => {
  playClickSound();
  import("./youtubeConsentRevoke.js")
    .then((module) => module.openYoutubeConsentSettings({ onChange: updateSettingsYoutubeConsentDesc }))
    .catch((error) => {
      console.warn("YouTube の機能の同意の設定を読み込めませんでした", error);
      window.alert("この設定を開けませんでした。電波のよい所で、もう一度開いてください。");
    });
});

// 【2026-11-03新設・R11 D】「＝LOVE 最新情報」。入口はホームの小さな行（#home-quick-row）。
// データ（data/official-news.json：公式サイトの NEWS のタイトル・発表日・カテゴリ・URL）は起動のあとで読む（js/officialNewsData.js）。
// ここでは画面の切り替え・［戻る］の行き先・ホームの札だけを受け持つ。質問AIからは openOfficialNews({ memberId, category, returnScreen }) で開ける。
let officialNewsReturnScreen = "start";
initOfficialNewsScreen(
  { container: document.getElementById("official-news-content") },
  {
    onShow: ({ returnScreen }) => {
      officialNewsReturnScreen = returnScreen && returnScreen !== "officialNews" ? returnScreen : "start";
      navigateWithScrollMemory("officialNews");
      window.scrollTo(0, 0);
    },
  }
);
document.getElementById("official-news-home-link").addEventListener("click", () => {
  playClickSound();
  openOfficialNews({ returnScreen: "start" });
});
document.getElementById("official-news-back-button").addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  navigateWithScrollMemory(officialNewsReturnScreen);
});
// ホームの札：直近7日の新しいお知らせの数。説明：最終取得の日付／止まっているとき・読めないときはそのこと
onOfficialNewsDataChange((snapshot) => {
  const badge = document.getElementById("official-news-home-badge");
  const sub = document.getElementById("official-news-home-sub");
  if (!badge || !sub) return;
  // 【2026-12-07 v442】小さな1行を「今日の発表N件／推しの話題N件／ライブ情報あり…」に（js/homeNewsSummary.js）。札は今までどおり直近7日の数
  const summary = describeNewsHome(snapshot, { oshiIds: currentOshiIds() });
  badge.textContent = summary.badge;
  badge.hidden = !summary.badge;
  // 【2026-12-19 v458 ui8】文字を大きくしたとき、言葉の境目で2行に折れるように <wbr> を入れて出す（js/homeInfoMeta.js）
  setHomeInfoMetaText(sub, summary.sub);
});
loadOfficialNewsData({ memberIds: new Set(MEMBERS.map((member) => member.id)) });
// 【2026-12-04 v437】自動取得の索引（小さなファイル。読めなくてもほかは今までどおり動く）
loadAutoFeedData();
// 【2026-12-05 v438】管理者の画面を開くたびに、自動更新の状況を作り直す（索引は上で読み始めている。Firebase には触れない）
initAutoUpdateStatusPanel({ container: document.getElementById("admin-auto-update-section"), openButton: adminBackupLinkButtonElement });

// 【2026-12-07 v442】推しメン（最推し → 推しメンの順。プレイヤーごとの登録。js/oshiMembers.js）。カレンダーの「推しメンの予定だけ」・質問AI の「推しメンの予定」で使う
function currentOshiIds() {
  return [...new Set([getMostOshiMemberId(), ...getFavoriteMemberIds()].filter(Boolean))];
}
// 【2026-11-24新設】「＝LOVEカレンダー」。入口はホームの小さな行（#home-quick-row）の3つ目。
// データ（data/official-schedule.json：公式サイトの SCHEDULE の日付・種類・タイトル・時間・出演）は、開いたときに読む（js/calendarData.js）。
// 予定の中のボタン（メンバー・ライブ・CD の図鑑）は、全体検索と同じ openSearchTarget で開く（戻るとカレンダーへ）。
let calendarReturnScreen = "start";
initCalendarScreen(
  { container: document.getElementById("calendar-content") },
  {
    onShow: ({ returnScreen }) => {
      calendarReturnScreen = returnScreen && returnScreen !== "calendar" ? returnScreen : "start";
      navigateWithScrollMemory("calendar");
      window.scrollTo(0, 0);
    },
    onOpenTarget: (target) => openSearchTarget(target),
    // 【2026-12-07 v442】「推しメンの予定だけ」の絞り込み：最推し → 推しメンの順（プレイヤーごとの登録。js/oshiMembers.js）
    getOshiIds: currentOshiIds,
    // 【v442 fix-home L3】推しメンが未登録のとき、絞り込みの下の「推しメンを登録」→ メンバー紹介（［戻る］でカレンダー）
    onRegisterOshi: () => openMembersForOshiFromCalendar(),
    // 【v461 otd10】カレンダーの小さな入口「この日はイコラブの何の日？」→ 何の日のシート（その日を開く。js/onThisDayHome.js）
    openOnThisDay: (date) => {
      playClickSound();
      openOnThisDaySheet({ date });
    },
  }
);
setScheduleOshiProvider(currentOshiIds);
// 【2026-12-07 v442】ホームのカード「今週の予定」・今日の予定の1行 → 週間の一覧（今週）。カレンダーの形は毎回「週間」から（js/calendarScreen.js の説明）
document.getElementById("calendar-home-link").addEventListener("click", () => {
  playClickSound();
  openCalendar({ view: "week", returnScreen: "start" });
});
initHomeCalendar(
  {
    entry: document.getElementById("calendar-home-link"),
    sub: document.getElementById("calendar-home-sub"),
    badge: document.getElementById("calendar-home-badge"),
    line: document.getElementById("home-today-line"),
    tag: document.getElementById("home-today-tag"),
    time: document.getElementById("home-today-time"),
    title: document.getElementById("home-today-title"),
    more: document.getElementById("home-today-more"),
  },
  {
    onOpen: (date) => {
      playClickSound();
      openCalendar({ date, view: "week", returnScreen: "start" });
    },
  }
);
// アプリを開き直したとき（日付が変わっていることがある）に1行を描き直す
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") refreshHomeCalendar();
});
// 【2026-12-07 v442 fix-home M4】ホームへ戻ったときにも描き直す（ホームを見ている間に読み終えた1行は、ここで出す。js/calendarHome.js）
onScreenChange((screenName) => {
  if (screenName === "start") refreshHomeCalendar({ trackShift: true });
});
// 【2026-12-23 v460 otd9】今日はイコラブの何の日？：イントロクイズの下の1行と、一覧のシート（js/onThisDayHome.js）。
// 行き先（曲・作品・ライブ・メンバー・カレンダー）は全体検索と同じ openSearchTarget。
// データは最初の表示の後に読む。ホームを見ている間は1行を出し入れせず、次にホームを開いたとき（戻る・開き直す）に出す（今日の予定の1行と同じ決まり）
initHomeOnThisDay(
  {
    line: document.getElementById("home-otd-line"),
    when: document.getElementById("home-otd-when"),
    title: document.getElementById("home-otd-title"),
    more: document.getElementById("home-otd-more"),
    dialog: document.getElementById("otd-dialog"),
  },
  {
    onClickSound: playClickSound,
    // 【v471 back】シートから飛んだ先から［戻る］で帰ったら、シートを同じ日・同じ位置で開き直す（originSheet の控え役）
    onOpenTarget: (target, from = {}) => openSearchTargetFromSheet(from.sheet ? { kind: "onThisDay", ...from.sheet } : null, target, { silent: true }),
  }
);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") refreshHomeOnThisDay();
});
onScreenChange((screenName) => {
  if (screenName === "start") refreshHomeOnThisDay({ trackShift: true });
});
document.getElementById("calendar-back-button").addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  navigateWithScrollMemory(calendarReturnScreen);
});

// 【2026-11-25新設・本人の依頼】記念ポップアップの一覧。起動時の自動表示は止め（js/centerCelebration.js の autoShowOnLaunch）、
// ホーム「＝LOVEをもっと知る」の一番下の小さな入口から、前のポップアップを見返せるようにした。
// 「見る」→ 前と同じポップアップ（centerCelebrationElements）を開く。「見た！」で閉じると一覧へ戻る（既読・起動時の記録は変えない）。
initCelebrationArchiveScreen(
  { container: document.getElementById("celebration-archive-content") },
  {
    onOpen: (celebrationId) => {
      playClickSound();
      showCelebrationFromArchive(celebrationId, centerCelebrationElements, { onClose: () => focusCelebrationArchiveItem(celebrationId) });
    },
  }
);
document.getElementById("celebration-archive-home-link").addEventListener("click", () => {
  playClickSound();
  navigateWithScrollMemory("celebrationArchive");
  window.scrollTo(0, 0);
});
startAgeAutoRefresh(document.getElementById("member-detail-screen") ?? document);

document.getElementById("celebration-archive-back-button").addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  navigateWithScrollMemory("start");
});

// 【v460 mv9】MV・公式動画図鑑。入口は楽曲・歌詞の画面のボタン（ホームの楽曲のカードからも同じボタンを押す）と、楽曲一覧の各曲の［この曲の公式動画］。
// データと画面は開いたときに初めて読み込む（js/officialVideosEntry.js）
initOfficialVideosEntry({
  hubLink: document.getElementById("official-videos-hub-link"),
  playClickSound,
  playBackSound: () => playSfx(SFX_EVENTS.UI_BACK),
});

// 【2026-12-03新設】聖地巡礼モード。入口はホームの「聖地巡礼」のカード（#seichi-home-link。【UX v2】楽曲のカードの下へ移した）と、全体検索・共有リンク（?seichi=…）。
// 【2026-12-03 公開前の直し】iPhone で軽くするため、中身（js/seichiScreen.js・データ・写真の仕組み）は開いたときに初めて読み込む。
// 読み込み・準備・共有リンクの処理は js/seichiEntry.js。ここでは画面の要素・画面の移動・効果音を渡すだけ。
// 写真はこの端末の中（IndexedDB）だけ。Firebase のバックアップとは混ぜない。
initSeichiEntry({
  elements: {
    mainContainer: document.getElementById("seichi-content"),
    spotContainer: document.getElementById("seichi-spot-content"),
    routeContainer: document.getElementById("seichi-route-content"),
    mainBackButton: document.getElementById("seichi-back-button"),
    spotBackButton: document.getElementById("seichi-spot-back-button"),
    routeBackButton: document.getElementById("seichi-route-back-button"),
    // 【v470】巡礼プランナー・新着聖地（js/seichiPlannerScreen.js）
    plannerContainer: document.getElementById("seichi-planner-content"),
    plannerBackButton: document.getElementById("seichi-planner-back-button"),
    plannerTitle: document.getElementById("seichi-planner-title"),
    homeLink: document.getElementById("seichi-home-link"),
    homeBadge: document.getElementById("home-seichi-count"),
    homeMvLink: document.getElementById("seichi-home-mv"),
    homeNearLink: document.getElementById("seichi-home-near"), // 【v438】近くの聖地（現在地から近い順の一覧）へ直接
    homeQuickNearLink: document.getElementById("seichi-quick-near-link"), // 【v438 UX 直し I-03】ホームの上の小さな行の［近くの聖地］（行き先は同じ）
    homeMyLink: document.getElementById("seichi-home-my"),
  },
  photoElements: {
    screen: document.getElementById("seichi-photo-screen"),
    content: document.getElementById("seichi-photo-content"),
    title: document.getElementById("seichi-photo-title"),
    backButton: document.getElementById("seichi-photo-back-button"),
  },
  navigate: navigateWithScrollMemory,
  playClickSound,
  playBackSound: () => playSfx(SFX_EVENTS.UI_BACK),
  onScreenChange,
  appBaseUrl: () => `${window.location.origin}${window.location.pathname}`,
});

// 【2026-12-03新設】推しフォトスタジオ。入口はホームの「推しフォトスタジオ」のカード（#photo-studio-home-link）。
// 中身（js/photoStudioScreen.js・フレームの部品・IndexedDB）は開いたときに初めて読み込む（js/photoStudioEntry.js）。
// 写真はこの端末の中（IndexedDB）だけ。Firebase のバックアップとは混ぜない。
// 【2026-12-04新設】アプリに最近追加された情報（行き先は全体検索と同じ openSearchTarget で開く）
const appUpdatesPanel = initAppUpdatesPanel({
  entryButton: document.getElementById("app-updates-home-link"),
  dialog: document.getElementById("app-updates-dialog"),
  // 【v471 back】お知らせから飛んだ先から［戻る］で帰ったら、お知らせを同じ位置で開き直す（originSheet の控え役）
  openTarget: (target, from = {}) => openSearchTargetFromSheet(from.sheet ? { kind: "news", ...from.sheet } : null, target),
  playClickSound,
});

// 【2026-12-05 v438】設定・データ管理の［この端末の保存容量］（開いたときだけ部品を読む）
{
  const storageSection = document.getElementById("storage-usage-section");
  storageSection?.addEventListener(
    "toggle",
    () => {
      if (!storageSection.open) return;
      import("./storageUsagePanel.js")
        .then((module) => {
          const panel = module.initStorageUsagePanel({
            section: storageSection,
            body: document.getElementById("storage-usage-body"),
            requestPersist: () => requestPersistentStorage(),
            openPhotoBackup: () => photoStudioEntryModule.openPhotoStudio("backup"),
          });
          panel?.render();
        })
        .catch(() => {});
    },
    { once: true },
  );
}

// 【v441 photo-ux】引き継ぎ・復旧の画面：写真・動画はコードでは移らないので、2つのバックアップの画面へ（押したときだけ読む）
document.getElementById("device-transfer-photo-backup")?.addEventListener("click", () => {
  playClickSound();
  photoStudioEntryModule.openPhotoStudio("backup").catch(() => {});
});
// 【v442 photo-ux】バックアップの入口を1つに：設定の「バックアップ・機種変更（引き継ぎ）」の欄で種類を選ぶ。
// 開いたとき・戻ってきたときに「前回の書き出し」を埋める（称号などは自動のクラウド保存の最後の時刻）
function refreshBackupHubTimes() {
  let cloudIso = null;
  try {
    const at = getBackupStatusForDisplay()?.lastSuccessAt;
    cloudIso = Number.isFinite(at) ? new Date(at).toISOString() : null;
  } catch {
    cloudIso = null;
  }
  fillBackupTimes(document.getElementById("backup-hub") ?? document, { cloudIso });
}
document.getElementById("device-transfer-section")?.addEventListener("toggle", (event) => {
  if (event.currentTarget.open) refreshBackupHubTimes();
});
document.getElementById("backup-hub-transfer")?.addEventListener("click", () => {
  playClickSound();
  document.querySelector("#device-transfer-section .device-transfer-subsection")?.scrollIntoView({ block: "start", behavior: "smooth" });
});
document.getElementById("backup-hub-calls-export")?.addEventListener("click", () => {
  playClickSound();
  callExportButtonElement?.click();
  // 結果の文はデータ管理の欄に出るので、ここにも同じ文を出す
  setTimeout(() => {
    const result = document.getElementById("call-export-result");
    const item = document.getElementById("backup-hub-calls");
    if (!result || result.hidden || !item) return;
    let note = document.getElementById("backup-hub-calls-result");
    if (!note) {
      note = document.createElement("p");
      note.id = "backup-hub-calls-result";
      note.className = "lyrics-import-result";
      item.append(note);
    }
    note.textContent = result.textContent;
  }, 600);
});
// 写真・動画の画面の［ほかのバックアップ］から：この欄を開く
window.addEventListener("equal-love-open-backup-hub", () => {
  openSettingsSection([document.getElementById("device-transfer-section")], document.getElementById("backup-hub"));
  refreshBackupHubTimes();
});
document.getElementById("device-transfer-seichi-backup")?.addEventListener("click", () => {
  playClickSound();
  loadSeichiModules()
    .then(() => import("./seichiPhotoHooks.js"))
    .then((hooks) => hooks.getSeichiPhotoFeature()?.openBackup?.())
    .catch(() => {});
});

initPhotoStudioEntry({
  elements: {
    screen: document.getElementById("photo-studio-screen"),
    content: document.getElementById("photo-studio-content"),
    title: document.getElementById("photo-studio-title"),
    backButton: document.getElementById("photo-studio-back-button"),
    homeLink: document.getElementById("photo-studio-home-link"),
  },
  navigate: navigateWithScrollMemory,
  playClickSound,
  playBackSound: () => playSfx(SFX_EVENTS.UI_BACK),
  onScreenChange,
});

// 【2026-11-02新設・本人の依頼 R10-2】「CD・特典映像図鑑」。入口はホーム「＝LOVEをもっと知る」（仮の入口。配置はあとで整理）・全体検索。
// 一覧（cdBonus）→ 詳細（cdBonusDetail）の2つの画面。詳細の［一覧へ］・端末の「戻る」で一覧へ（一覧の条件・位置はそのまま）。
// 詳細の中で別の作品へ移ったときは、詳細の［戻る］で元の作品へ戻る（js/cdBonusScreen.js の goBackInCdBonusDetail）。
let cdBonusReturnScreen = "start";
function openCdBonusFrom(returnScreen, target = {}) {
  const current = document.body.dataset.screen;
  if (returnScreen && returnScreen !== "cdBonus" && returnScreen !== "cdBonusDetail") cdBonusReturnScreen = returnScreen;
  else if (current !== "cdBonus" && current !== "cdBonusDetail") cdBonusReturnScreen = "start";
  if (target.workId) {
    // 一覧を先に作っておく（詳細の［一覧へ］で戻ったときに空にならないように）
    openCdBonusList({ keep: true });
    renderCdBonusDetail(target);
    navigateWithScrollMemory("cdBonusDetail");
    window.scrollTo(0, 0);
    if (target.videoId) {
      document.querySelector(`#cd-bonus-detail-content .cdb-video[data-video-id="${target.videoId}"]`)?.scrollIntoView({ block: "center" });
    } else {
      document.getElementById("cd-bonus-detail-title")?.focus({ preventScroll: true });
    }
  } else {
    navigateWithScrollMemory("cdBonus");
    window.scrollTo(0, 0);
    openCdBonusList(target);
  }
}
initCdBonusScreen(
  { listContainer: document.getElementById("cd-bonus-content"), detailContainer: document.getElementById("cd-bonus-detail-content") },
  {
    onOpenDetail: (target) => {
      playClickSound();
      renderCdBonusDetail(target);
      navigateWithScrollMemory("cdBonusDetail");
      window.scrollTo(0, 0);
      if (target.videoId) {
        document.querySelector(`#cd-bonus-detail-content .cdb-video[data-video-id="${target.videoId}"]`)?.scrollIntoView({ block: "center" });
      } else {
        document.getElementById("cd-bonus-detail-title")?.focus({ preventScroll: true });
      }
    },
  }
);
// openCdBonus()（js/cdBonusScreen.js）から呼ばれる、画面の移り方
setCdBonusNavigator((target, options) => openCdBonusFrom(options.from ?? document.body.dataset.screen, target));
document.getElementById("cd-bonus-home-link").addEventListener("click", () => {
  playClickSound();
  openCdBonusFrom("start");
});
document.getElementById("cd-bonus-back-button").addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  navigateWithScrollMemory(cdBonusReturnScreen);
});
document.getElementById("cd-bonus-detail-back-button").addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  if (goBackInCdBonusDetail()) return;
  openCdBonusList({ keep: true });
  navigateWithScrollMemory("cdBonus");
});
// ホームの札：作品の数（データから数える）
{
  const badge = document.getElementById("home-know-cd-bonus-badge");
  if (badge && CD_BONUS_WORKS.length > 0) {
    badge.textContent = `${CD_BONUS_WORKS.length}作`;
    badge.hidden = false;
  }
}

// 【2026-10-31新設・本人の依頼】「CD売上・チャート記録」。入口はホーム「＝LOVEをもっと知る」・作品詳細・収録曲一覧・
// 周年ヒストリー・全体検索・ガイド。作品の行から作品詳細・収録曲一覧へ飛び、「戻る」でこのページへ戻れるようにする
// （openSearchTarget が「戻る」の行き先を覚える。周年ヒストリーと同じ仕組み）。
let cdSalesReturnScreen = "start";
function openCdSalesFrom(returnScreen, options = {}) {
  cdSalesReturnScreen = returnScreen && returnScreen !== "cdSales" ? returnScreen : "start";
  navigateWithScrollMemory("cdSales");
  if (!options.workId) window.scrollTo(0, 0);
  openCdSalesScreen(options);
}
initCdSalesScreen(
  { container: document.getElementById("cd-sales-content") },
  {
    onOpenWork: (workId) => openSearchTarget({ kind: "work", workId }),
    onOpenSong: (songId) => openSearchTarget({ kind: "song", songId }),
  }
);
document.getElementById("cd-sales-home-link").addEventListener("click", () => {
  playClickSound();
  openCdSalesFrom("start");
});
document.getElementById("cd-sales-back-button").addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  navigateWithScrollMemory(cdSalesReturnScreen);
});
// ホームの札：Billboard 初週の自己最高を「○万枚超え」で（データから数える。例：503,043枚 → 「初週50万枚超え」）
{
  const badge = document.getElementById("home-know-sales-badge");
  const best = Math.max(0, ...getCdSalesModel().singles.map((row) => row.sales.billboardFirstWeek?.copies ?? 0));
  if (badge && best >= 100000) {
    badge.textContent = `初週${Math.floor(best / 100000) * 10}万枚超え`;
    badge.hidden = false;
  }
}

// 【2026-10-24新設】全体検索の上部「歌詞検索へ」：入力中の言葉は、歌詞検索の入力欄が空のときだけ引き継ぐ
document.getElementById("app-search-to-lyrics-button").addEventListener("click", async () => {
  playClickSound();
  searchReturn = null;
  presetLyricsSearchQuery(getAppSearchQuery());
  await openLyricsSearchAndNavigate();
});
document.getElementById("lyrics-search-link").addEventListener("click", async () => {
  playClickSound();
  searchReturn = null;
  await openLyricsSearchAndNavigate();
});
document.getElementById("lyrics-search-back-button").addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  navigateWithScrollMemory(lyricsSearchReturnScreen);
});
// 「全体検索へ」：全体検索から来たときだけ出す切り替え。全体検索は描き直さず、前の状態のまま戻る
document.getElementById("lyrics-search-to-app-button").addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  // 全体検索から歌詞検索を開いた記録が残っていれば片付ける（以後の「戻る」が歌詞検索へ戻らないように）
  if (searchReturn?.landingScreen === "lyricsSearch") searchReturn = searchReturn.previous ?? null;
  setLyricsSearchReturnScreen("start");
  navigateWithScrollMemory("appSearch");
});

workDetailBackButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  showScreen("discography");
  window.scrollTo(0, discographyScrollY);
});

// 「メンバー紹介」リンク：開くたびに描画し直す（選択中メンバーの強調表示を反映するため）。
membersLinkElement.addEventListener("click", () => {
  playClickSound();
  renderMembersScreen(SONGS, MEMBERS, MEMBER_PROFILES);
  navigateWithScrollMemory("members");
});

// 【2026-11-03 R10-3】ホームの「メンバーを知る」：現役メンバーのカードを押すと、その人の個人ページを開く。
// ホームのスクロールの位置は navigateWithScrollMemory が覚え、個人ページの［戻る］で元の位置へ戻る。
renderHomeMembers(document.getElementById("home-member-grid"), MEMBERS, MEMBER_PROFILES, (memberId) => {
  playClickSound();
  memberDetailReturnScreen = "start";
  openMemberDetail(SONGS, MEMBERS, MEMBER_PROFILES, MEMBER_ACTIVITIES, memberId);
  navigateWithScrollMemory("memberDetail");
  window.scrollTo(0, 0);
});

// 【2026-12-07 v442 fix-home L3】カレンダーの「推しメンを登録」から開いたときは、［戻る］でカレンダーへ（登録した推しメンで絞れるように描き直す）
let membersReturnScreen = "start";
onScreenChange((screenName) => {
  if (screenName === "start") membersReturnScreen = "start";
});
function openMembersForOshiFromCalendar() {
  playClickSound();
  renderMembersScreen(SONGS, MEMBERS, MEMBER_PROFILES);
  membersReturnScreen = "calendar";
  navigateWithScrollMemory("members");
}
membersBackButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  const back = membersReturnScreen;
  membersReturnScreen = "start";
  navigateWithScrollMemory(back);
  renderPlayerSummary(); // メンバー一覧で推し登録を変更した可能性があるので表示し直す
  if (back === "calendar") renderCalendar({ keepScroll: true });
});

memberDetailBackButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  // 【2026-11-03 R10-3】ホームの「メンバーを知る」から開いたときは、ホームの元の位置へ戻す
  // （ホームのスクロールの位置は navigateWithScrollMemory が覚えている）
  if (memberDetailReturnScreen === "start") {
    navigateWithScrollMemory("start");
    renderPlayerSummary(); // 個人ページで推し登録を変えた可能性があるので表示し直す
    return;
  }
  // 選択中メンバーの強調表示（is-selected）を反映するため、一覧を描画し直してから戻る。
  renderMembersScreen(SONGS, MEMBERS, MEMBER_PROFILES);
  showScreen("members");
  window.scrollTo(0, membersScrollY);
});

// 特別モード一覧画面の「戻る」：スタート画面へ戻る。
specialModesBackButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  navigateWithScrollMemory("start");
});

// 苦手曲モード確認画面の「戻る」：ホーム画面へ戻る（2026-08-08修正：ホームの特別モードカードから
// 直接この画面を開くようになったため、間に古い「特別モード一覧画面」を挟まない）。
weakSongsBackButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  navigateWithScrollMemory("start");
});

// オリジナル問題作成モードの選曲画面の「戻る」：プリセット一覧画面へ戻る
// （スタート画面まで一気には戻らない。特別モード一覧までは、プリセット一覧の「戻る」で戻る）。
// 画面内の「複製する」で保存せずこの画面に留まったまま新しいプリセットができている場合があるため、
// 必ず最新の内容で一覧を描画し直してから戻る。試聴中の曲があれば必ず止める。
customQuizBackButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  stopCustomQuizPreview();
  // 【v451 live】「このセトリで予習・復習」から開いたときは、開いた画面（セトリ・アルバム）へ戻す
  const setlistReturnScreen = takeCustomQuizSetlistReturn();
  if (setlistReturnScreen) {
    navigateWithScrollMemory(setlistReturnScreen);
    return;
  }
  renderCustomQuizPresetsScreen();
  showScreen("customQuizPresets");
});

// オリジナル問題作成モードのプリセット一覧画面の「戻る」（2026-08-29改訂、本人指示（⑭)）：
// 3種類の選択画面（#custom-quiz-type-select-screen）へ戻る。以前はホームへ直接戻っていたが、
// 今は必ず種類選択を経由するようになったため、その1つ手前の画面に戻す。
customQuizPresetsBackButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  navigateWithScrollMemory("customQuizTypeSelect");
});

// 出題数・カテゴリのラジオボタンが切り替わるたびに、自己ベスト表示・出題数の案内を更新する。
// ページを開いた直後（初期選択の状態）の分も、ここで一度呼んでおく。
document
  .querySelectorAll('input[name="question-count"], input[name="category-filter"]')
  .forEach((radio) => {
    radio.addEventListener("change", updateModeBestScoreDisplay);
    radio.addEventListener("change", updateQuestionCountNotice);
    // 【2026-10-01追加・本人指示：実機再確認で発覚、ホーム画面本体（最も使用頻度の高い
    // 通常のイントロクイズ設定）の出題数・カテゴリーボタンが無音だった】既存のオンライン
    // 対戦側と同じ、変更のたびにUI_CLICK効果音を鳴らす操作音を追加する。
    radio.addEventListener("change", () => playSfx(SFX_EVENTS.UI_CLICK));
  });
updateModeBestScoreDisplay();
updateQuestionCountNotice();
updateListenTileCounts();

// ===== タイムアタック（2026-08-06新設） =====
// 設定画面の選択中の出題数・カテゴリに対応する自己ベストを表示する。
// 通常プレイのupdateModeBestScoreDisplay()と同じ考え方だが、保存先（timeAttackScore.js）が
// 完全に別のため、既存のgetHighScore()は一切呼ばない。
function updateTimeAttackBestChip() {
  const questionCountValue = document.querySelector('input[name="time-attack-question-count"]:checked').value;
  const categoryFilterValue = document.querySelector('input[name="time-attack-category-filter"]:checked').value;
  const rule = document.querySelector('input[name="time-attack-rule"]:checked').value;
  const variant =
    document.querySelector('input[name="time-attack-variant"]:checked')?.value ?? TIME_ATTACK_VARIANT.INTRO;
  // 【v452 games・§6】正解数バトルは「全問正解の回だけ」の新しい記録を読む
  const bestMs = getTimeAttackBest(resolveTimeAttackBestRuleKey(rule), questionCountValue, categoryFilterValue, variant);
  // 【レビュー R1 M-1】全問正解の記録がまだ無いときは、前の記録（hard）も「まちがえた回も含む」と添えて見せる（読むだけ）
  const legacyBestMs =
    rule === TIME_ATTACK_RULE.HARD ? getTimeAttackBest(rule, questionCountValue, categoryFilterValue, variant) : null;

  timeAttackBestChipElement.textContent = describeTimeAttackBestChip({ rule, bestMs, legacyBestMs });
  timeAttackBestChipElement.classList.toggle("is-empty", bestMs === null);
}

// ルール・出題タイプも自己ベストの対象（それぞれ別々に保存する）に含まれるため、
// 出題数・カテゴリだけでなく、ルール・出題タイプを切り替えたときも表示を更新する。
document
  .querySelectorAll(
    'input[name="time-attack-question-count"], input[name="time-attack-category-filter"], input[name="time-attack-rule"], input[name="time-attack-variant"]'
  )
  .forEach((radio) => radio.addEventListener("change", updateTimeAttackBestChip));

// タイムアタックの設定画面の「戻る」：ホーム画面へ戻る（2026-08-08修正：ホームの特別モード
// カードから直接この画面を開くようになったため、間に古い「特別モード一覧画面」を挟まない）。
timeAttackSetupBackButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  navigateWithScrollMemory("start");
});

// 指定した出題数・カテゴリ・ルールで、タイムアタックのクイズ画面を開始する共通処理。
// 既存のbeginQuiz()と同じ考え方（曲プールの絞り込み・検証→問題生成→開始）だが、
// 実際の問題生成はjs/timeAttackScreen.jsのbuildTimeAttackQuestions()に任せている
// （既存のfilterSongsByCategory・validatePoolSize・resolveQuestionCount・buildQuizQuestionsを
// 内部でそのまま再利用しているだけで、出題ロジック自体には一切手を加えていない）。
async function beginTimeAttackQuiz(questionCountValue, categoryFilterValue, rule, variant = TIME_ATTACK_VARIANT.INTRO) {
  // 出題タイプ（イントロ／ランダム再生／アウトロ）は「音源をどこから再生するか」だけの違いで、
  // 出題する曲・4択の作り方自体はどちらも同じため、問題生成はvariantによらず共通のまま
  // （実際の再生開始位置の計算はshowQuestion()側でvariantを見て分岐する）。
  const questions = await buildTimeAttackQuestions(questionCountValue, categoryFilterValue, `timeAttack:${variant}`);

  if (!questions) {
    timeAttackStartErrorElement.textContent =
      "音源を読み込んだ曲が足りません。ホームの「データを追加・更新」から曲を追加するか、カテゴリの範囲を広げてください。";
    timeAttackStartErrorElement.hidden = false;
    return;
  }

  timeAttackStartErrorElement.hidden = true;
  startTimeAttackRun(rule, questionCountValue, categoryFilterValue, variant);
  startTimeAttackQuiz(questions, questionCountValue, categoryFilterValue);
  showScreen("quiz");
  renderQuestion();
}

initTimeAttackScreen({
  startButton: timeAttackStartButtonElement,
  onStart: (questionCountValue, categoryFilterValue, rule, variant) => {
    playSfx(SFX_EVENTS.GAME_START);
    beginTimeAttackQuiz(questionCountValue, categoryFilterValue, rule, variant);
  },
});

initTimeAttackResultScreen({
  newRecordBadge: timeAttackResultNewRecordElement,
  failStatus: timeAttackResultFailStatusElement,
  totalTime: timeAttackResultTotalTimeElement,
  correctCount: timeAttackResultCorrectCountElement,
  missCount: timeAttackResultMissCountElement,
  ruleLabel: timeAttackResultRuleLabelElement,
  averageTime: timeAttackResultAverageTimeElement,
  speedProgressContainer: timeAttackResultSpeedProgressElement,
  bestTime: timeAttackResultBestTimeElement,
  achievementChipContainer: timeAttackResultAchievementListElement,
  achievementListLink: timeAttackResultAchievementListLinkElement,
  // 【v473 titles・§6】［この称号に挑戦する］から来て届かなかったときだけ、称号の欄の下に理由を1行（js/titleGuide.js）
  showTitleChallengeNote: (achievementInput, options) =>
    showTitleChallengeResultNote(document.getElementById("time-attack-result-challenge-note"), achievementInput, options),
  leaderboardStatus: timeAttackResultLeaderboardStatusElement,
  // グローバルランキングへの送信（2026-08-07追加）。ローカルの自己ベスト更新が確定した
  // ときだけ呼ばれる（js/timeAttackScreen.jsのrenderTimeAttackResult参照）。
  // 呼び出し側（結果画面の表示）を絶対にブロックしないよう、awaitせず呼び捨てる
  // （js/publicProfileSync.jsのsyncPublicProfileIfEnabled()と同じ設計方針）。
  // 【2026-08-16改訂・本人指示】ルール（ノーマル/ハード/LOVE連チャン）を問わず対象にする。
  // 1問でも間違えたプレイ（missCount>0）はsubmitTimeAttackScoreIfBetter側で弾かれ、
  // "invalid-record"として案内する（不正扱いではなく「対象外」と分かる文言にする）。
  onNewRecord: ({ variant, questionCountValue, categoryFilterValue, rule, totalElapsedMs, missCount, actualQuestionCount }) => {
    timeAttackResultLeaderboardStatusElement.hidden = false;
    timeAttackResultLeaderboardStatusElement.textContent = "ランキングを確認しています…";
    submitTimeAttackScoreIfBetter({
      variant,
      rule,
      source: "timeAttack",
      questionCountValue,
      categoryFilterValue,
      clearTimeMs: totalElapsedMs,
      missCount,
      playerKeyPrefix: getPlayerKeyPrefix(),
      actualQuestionCount,
    }).then((result) => {
      if (!result.ok) {
        const messageByReason = {
          "privacy-disabled": "「フレンド」を公開するとランキングに参加できます",
          offline: "記録を端末に保存しました。オンラインに戻ると自動的にランキングへ反映されます。",
          error: "ランキングへの送信に失敗しました",
          "invalid-record": "1問でも間違えると、公開ランキングには反映されません（自己ベストには保存済みです）",
          "unsupported-dimension": "このカテゴリーはランキング対象外です（表題曲のみ・表題曲＋全員曲が対象）",
        };
        timeAttackResultLeaderboardStatusElement.textContent =
          messageByReason[result.reason] ?? "ランキングへの送信に失敗しました";
        return;
      }
      timeAttackResultLeaderboardStatusElement.textContent = result.updated
        ? "🏆 ランキングの記録を更新しました！"
        : "ランキング上の記録はすでにこのタイム以上でした";
    });
  },
  // 【2026-08-16追加、本人指示】公開設定OFF中でも、ランキング条件を満たした記録は
  // 常にローカルへ保存しておく（js/rankingCandidateStore.js）。onNewRecordと違い、
  // ローカル自己ベストを更新したかどうかに関係なく、ミス0で完走した記録なら毎回呼ばれる
  // （js/timeAttackScreen.jsのrenderTimeAttackResult参照）。
  onCleanClear: ({ variant, questionCountValue, categoryFilterValue, rule, totalElapsedMs, missCount, actualQuestionCount }) => {
    saveRankingCandidateIfBetter({
      variant,
      questionCountValue,
      categoryFilterValue,
      clearTimeMs: totalElapsedMs,
      missCount,
      rule,
      source: "timeAttack",
      achievedAt: Date.now(),
      actualQuestionCount,
    });
  },
});

// 「もう一度挑戦する」：直前と同じ出題数・カテゴリ・ルールのまま、問題を再抽選して開始する。
timeAttackResultRetryButtonElement.addEventListener("click", () => {
  playClickSound();
  const { questionCountValue, categoryFilterValue, rule, variant } = getLastTimeAttackSelection();
  beginTimeAttackQuiz(questionCountValue, categoryFilterValue, rule, variant);
});

// 「タイムアタック設定へ戻る」：条件を変えて挑戦し直したいときの導線。設定画面のラジオボタンは
// このボタンでは一切操作していない（＝ここまで選んでいた出題数・カテゴリ・ルールがそのまま
// 残っている）ため、素直に画面を切り替えるだけでよい。自己ベストチップだけは、今回の結果で
// 更新されている可能性があるため、表示し直しておく。
timeAttackResultSetupButtonElement.addEventListener("click", () => {
  playClickSound();
  updateTimeAttackBestChip();
  showScreen("timeAttackSetup");
});

// 左上の「⌂ ホームへ戻る」リンク：タイムアタックそのものを終えてタイトルへ戻る、一番奥の導線。
timeAttackResultHomeLinkElement.addEventListener("click", () => {
  playClickSound();
  showScreen("start");
});

// ===== タイムアタック：グローバルランキング（TOP10、2026-08-07新設） =====
// どこから戻るかを覚えておき、「戻る」で元の画面（設定 or 結果）へ戻す
// （js/timeAttackHistoryScreen.jsのスクロール位置記憶と同じ「呼び出し元を覚えておく」考え方）。
let timeAttackLeaderboardReturnScreen = "timeAttackSetup";

initTimeAttackLeaderboardScreen(
  {
    variantTabs: timeAttackLeaderboardVariantTabsElement,
    questionCountTabs: timeAttackLeaderboardQuestionCountTabsElement,
    categoryTabs: timeAttackLeaderboardCategoryTabsElement,
    loadingState: timeAttackLeaderboardLoadingElement,
    offlineState: timeAttackLeaderboardOfflineElement,
    emptyState: timeAttackLeaderboardEmptyElement,
    listContainer: timeAttackLeaderboardListElement,
    myRecordSection: timeAttackLeaderboardMyRecordElement,
    myRecordText: timeAttackLeaderboardMyRecordTextElement,
    backButton: timeAttackLeaderboardBackButtonElement,
    // 【2026-10-31】ほかの画面と同じ navigateWithScrollMemory で戻る（開いた画面のスクロールの位置へ戻す。
    // ガイドから開いたときはガイドの同じ位置へ）
    onBack: () => {
      playClickSound();
      navigateWithScrollMemory(timeAttackLeaderboardReturnScreen);
    },
    adminDeleteOverlay: timeAttackLeaderboardAdminDeleteOverlayElement,
    adminDeleteName: timeAttackLeaderboardAdminDeleteNameElement,
    adminDeleteTime: timeAttackLeaderboardAdminDeleteTimeElement,
    adminDeleteVariant: timeAttackLeaderboardAdminDeleteVariantElement,
    adminDeleteQuestionCount: timeAttackLeaderboardAdminDeleteQuestionCountElement,
    adminDeleteCategory: timeAttackLeaderboardAdminDeleteCategoryElement,
    // 【2026-09-22追加】削除確認にID末尾・登録日時を出す（同じ内容の旧UID／新UIDの記録を区別するため）
    adminDeleteUid: document.getElementById("time-attack-leaderboard-admin-delete-uid"),
    adminDeleteDate: document.getElementById("time-attack-leaderboard-admin-delete-date"),
    adminDeleteFormat: document.getElementById("time-attack-leaderboard-admin-delete-format"),
    adminDeleteCancelButton: timeAttackLeaderboardAdminDeleteCancelButtonElement,
    adminDeleteConfirmButton: timeAttackLeaderboardAdminDeleteConfirmButtonElement,
  },
  MEMBERS
);

// タイムアタック設定画面から：今選んでいる出題タイプ・出題数・カテゴリーの
// ランキングを最初に表示する（2026-08-16改訂：ルールはもう区分ではないため渡さない）。
timeAttackLeaderboardLinkElement.addEventListener("click", () => {
  playClickSound();
  const questionCountValue = document.querySelector('input[name="time-attack-question-count"]:checked').value;
  const categoryFilterValue = document.querySelector('input[name="time-attack-category-filter"]:checked').value;
  const variant =
    document.querySelector('input[name="time-attack-variant"]:checked')?.value ?? TIME_ATTACK_VARIANT.INTRO;
  timeAttackLeaderboardReturnScreen = "timeAttackSetup";
  showTimeAttackLeaderboard(variant, questionCountValue, categoryFilterValue);
  showScreen("timeAttackLeaderboard");
});

// タイムアタック結果画面から：直前にプレイした条件のランキングを最初に表示する。
timeAttackResultLeaderboardLinkElement.addEventListener("click", () => {
  playClickSound();
  const { questionCountValue, categoryFilterValue, variant } = getLastTimeAttackSelection();
  timeAttackLeaderboardReturnScreen = "timeAttackResult";
  showTimeAttackLeaderboard(variant, questionCountValue, categoryFilterValue);
  showScreen("timeAttackLeaderboard");
});

// ホーム上部「🏆ランキング」から：直前にプレイした条件が分かればそれを、無ければ
// イントロ・5問から表示する（2026-08-16追加）。「戻る」はホームへ。
homeLeaderboardLinkElement.addEventListener("click", () => {
  playClickSound();
  const { questionCountValue, categoryFilterValue, variant } = getLastTimeAttackSelection();
  // 【2026-10-31】「戻る」は押した画面へ（ホーム・ガイド・全体検索など。以前はいつもホームへ戻っていた）
  const fromScreen = document.body.dataset.screen;
  timeAttackLeaderboardReturnScreen = fromScreen && fromScreen !== "timeAttackLeaderboard" ? fromScreen : "start";
  showTimeAttackLeaderboard(variant, questionCountValue, categoryFilterValue);
  navigateWithScrollMemory("timeAttackLeaderboard");
});

// タイムアタック履歴一覧・詳細画面の初期化。通常プレイ履歴（historyScreen.js/historyDetailScreen.js）
// と同じ配線パターン（onSelectEntryで詳細を開く、スクロール位置を覚えておく）に揃えている。
initTimeAttackHistoryScreen({
  listContainer: timeAttackHistoryListElement,
  emptyState: timeAttackHistoryEmptyStateElement,
  onSelectEntry: (entry) => {
    playClickSound();
    timeAttackHistoryListScrollY = window.scrollY;
    renderTimeAttackHistoryDetail(entry);
    showScreen("timeAttackHistoryDetail");
    // 【v471 back・本人の依頼 §8 C】詳細は一番上から（前は一覧で見ていた位置のまま開き、記録の上の部分が見えなかった）
    window.scrollTo(0, 0);
  },
});

initTimeAttackHistoryDetailScreen({
  date: document.getElementById("time-attack-history-detail-date"),
  mode: document.getElementById("time-attack-history-detail-mode"),
  totalTime: document.getElementById("time-attack-history-detail-total-time"),
  correctCount: document.getElementById("time-attack-history-detail-correct-count"),
  missCount: document.getElementById("time-attack-history-detail-miss-count"),
  newRecord: document.getElementById("time-attack-history-detail-new-record"),
  failStatus: document.getElementById("time-attack-history-detail-fail-status"),
  questionList: document.getElementById("time-attack-history-detail-question-list"),
});

// タイムアタック設定画面の「タイムアタック履歴」：開くたびに最新の内容で描画し直す
// （直前のプレイ結果もすぐ反映されるようにするため。historyScreen.jsのrenderHistoryScreen()と同じ考え方）。
// 【v471 back・本人の依頼 §8 C】一覧は一番上から開き（前は設定の画面で見ていた位置のまま開いた）、［戻る］で設定の画面の元の位置へ
// （navigateWithScrollMemory が設定の画面の位置を覚えて戻す。一覧は開くたびに描き直すので、前に見た位置へは戻さない＝新しく開く）
timeAttackHistoryLinkElement.addEventListener("click", () => {
  playClickSound();
  renderTimeAttackHistoryScreen();
  navigateWithScrollMemory("timeAttackHistory");
  window.scrollTo(0, 0);
});

timeAttackHistoryBackButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  navigateWithScrollMemory("timeAttackSetup");
});

timeAttackHistoryDetailBackButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  showScreen("timeAttackHistory");
  // 【v473 back・本人の依頼 §8】一覧の途中から詳細を開いたときは、戻ったら元の位置へ（v471 から。一覧は描き直さないので同じ位置に同じ記録がある）。
  //   画面を出した直後は高さがまだ決まっていないことがある（iPhone の WebKit で画面を切り替えた直後など）ので、次の描画のあとにもう一度合わせる。
  //   その間に利用者が動かしたとき（位置が変わっていたとき）は、動かし直さない
  const targetY = timeAttackHistoryListScrollY;
  window.scrollTo(0, targetY);
  const placedY = window.scrollY;
  requestAnimationFrame(() => {
    if (document.body.dataset.screen === "timeAttackHistory" && window.scrollY === placedY && placedY !== targetY) window.scrollTo(0, targetY);
  });
});

// ===== ランダム再生クイズ（2026-08-08新設） =====
// 設定画面の選択中の出題数・カテゴリ・ルールに対応する自己ベストを表示する。
// updateTimeAttackBestChip()と全く同じ考え方だが、保存先（randomPlaybackScore.js）が別のため、
// getTimeAttackBest()は呼ばない。
function updateRandomPlaybackBestChip() {
  const questionCountValue = document.querySelector('input[name="random-playback-question-count"]:checked').value;
  const categoryFilterValue = document.querySelector('input[name="random-playback-category-filter"]:checked').value;
  // 【2026-09-15】ルール選択は無くなったため、内部固定ルール（normal）の自己ベストを表示する
  // （js/randomPlaybackScreen.js の RANDOM_PLAYBACK_RULE。既存の自己ベストと同じキー）。
  const bestMs = getRandomPlaybackBest(RANDOM_PLAYBACK_RULE, questionCountValue, categoryFilterValue);

  randomPlaybackBestChipElement.textContent =
    bestMs !== null ? `自己ベスト：${(bestMs / 1000).toFixed(2)}秒` : "自己ベスト：記録なし";
  randomPlaybackBestChipElement.classList.toggle("is-empty", bestMs === null);
}

document
  .querySelectorAll(
    'input[name="random-playback-question-count"], input[name="random-playback-category-filter"]'
  )
  .forEach((radio) => radio.addEventListener("change", updateRandomPlaybackBestChip));

// 2026-08-08修正：ホームの特別モードカードから直接この画面を開くようになったため、
// 「戻る」は間に古い「特別モード一覧画面」を挟まずホーム画面へ直接戻す。
randomPlaybackSetupBackButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  navigateWithScrollMemory("start");
});

// 指定した出題数・カテゴリ・ルールで、ランダム再生クイズの画面を開始する共通処理。
// beginTimeAttackQuiz()と全く同じ考え方だが、問題生成自体はbuildTimeAttackQuestions()を
// そのまま再利用する（曲・選択肢の選び方自体はタイムアタックと変える必要がないため。
// 変わるのは「どこから再生するか」だけで、それはrenderQuestion()側で処理する）。
async function beginRandomPlaybackQuiz(questionCountValue, categoryFilterValue) {
  const questions = await buildTimeAttackQuestions(questionCountValue, categoryFilterValue, "randomPlayback");

  if (!questions) {
    randomPlaybackStartErrorElement.textContent =
      "音源を読み込んだ曲が足りません。ホームの「データを追加・更新」から曲を追加するか、カテゴリの範囲を広げてください。";
    randomPlaybackStartErrorElement.hidden = false;
    return;
  }

  randomPlaybackStartErrorElement.hidden = true;
  startRandomPlaybackRun(questionCountValue, categoryFilterValue);
  startRandomPlaybackQuiz(questions, questionCountValue, categoryFilterValue);
  showScreen("quiz");
  renderQuestion();
}

initRandomPlaybackScreen({
  startButton: randomPlaybackStartButtonElement,
  onStart: (questionCountValue, categoryFilterValue) => {
    // 【2026-09-23新設・本人指示：新規プレイのたびに第1問だけ無音になる問題の再調査】
    recordAudioDiagnostic("[GAME_START] スタートボタン押下（ランダム再生クイズ）");
    playSfx(SFX_EVENTS.GAME_START);
    beginRandomPlaybackQuiz(questionCountValue, categoryFilterValue);
  },
});

initRandomPlaybackResultScreen({
  newRecordBadge: randomPlaybackResultNewRecordElement,
  failStatus: randomPlaybackResultFailStatusElement,
  totalTime: randomPlaybackResultTotalTimeElement,
  correctCount: randomPlaybackResultCorrectCountElement,
  missCount: randomPlaybackResultMissCountElement,
  skippedStatus: randomPlaybackResultSkippedStatusElement,
  ruleLabel: randomPlaybackResultRuleLabelElement,
  ruleStat: document.getElementById("random-playback-result-rule-stat"),
  averageTime: randomPlaybackResultAverageTimeElement,
  speedProgressContainer: randomPlaybackResultSpeedProgressElement,
  bestTime: randomPlaybackResultBestTimeElement,
  achievementChipContainer: randomPlaybackResultAchievementListElement,
  achievementListLink: randomPlaybackResultAchievementListLinkElement,
  // 【v473 titles・§6】［この称号に挑戦する］から来て届かなかったときだけ、称号の欄の下に理由を1行（js/titleGuide.js）
  showTitleChallengeNote: (achievementInput, options) =>
    showTitleChallengeResultNote(document.getElementById("random-playback-result-challenge-note"), achievementInput, options),
  leaderboardStatus: randomPlaybackResultLeaderboardStatusElement,
  // グローバルランキングへの送信（2026-08-16追加）。js/timeAttackScreen.jsのonNewRecordと
  // 全く同じ設計・同じ送信関数を再利用する（本人指示：同じランキング実装を再利用する）。
  // sourceだけ"normal"にして、タイムアタック経由の記録と区別する。
  onNewRecord: ({ variant, questionCountValue, categoryFilterValue, rule, totalElapsedMs, missCount, actualQuestionCount }) => {
    randomPlaybackResultLeaderboardStatusElement.hidden = false;
    randomPlaybackResultLeaderboardStatusElement.textContent = "ランキングを確認しています…";
    submitTimeAttackScoreIfBetter({
      variant,
      rule,
      source: "normal",
      questionCountValue,
      categoryFilterValue,
      clearTimeMs: totalElapsedMs,
      missCount,
      playerKeyPrefix: getPlayerKeyPrefix(),
      actualQuestionCount,
    }).then((result) => {
      if (!result.ok) {
        const messageByReason = {
          "privacy-disabled": "「フレンド」を公開するとランキングに参加できます",
          offline: "記録を端末に保存しました。オンラインに戻ると自動的にランキングへ反映されます。",
          error: "ランキングへの送信に失敗しました",
          "invalid-record": "1問でも間違えると、公開ランキングには反映されません（自己ベストには保存済みです）",
          "unsupported-dimension": "このカテゴリーはランキング対象外です（表題曲のみ・表題曲＋全員曲が対象）",
        };
        randomPlaybackResultLeaderboardStatusElement.textContent =
          messageByReason[result.reason] ?? "ランキングへの送信に失敗しました";
        return;
      }
      randomPlaybackResultLeaderboardStatusElement.textContent = result.updated
        ? "🏆 ランキングの記録を更新しました！"
        : "ランキング上の記録はすでにこのタイム以上でした";
    });
  },
  // 【2026-08-16追加、本人指示】js/timeAttackScreen.jsのonCleanClearと同じ理由・同じ設計。
  onCleanClear: ({ variant, questionCountValue, categoryFilterValue, rule, totalElapsedMs, missCount, actualQuestionCount }) => {
    saveRankingCandidateIfBetter({
      variant,
      questionCountValue,
      categoryFilterValue,
      clearTimeMs: totalElapsedMs,
      missCount,
      rule,
      source: "normal",
      achievedAt: Date.now(),
      actualQuestionCount,
    });
  },
});

// 「もう一度挑戦する」：直前と同じ出題数・カテゴリのまま、問題を再抽選して開始する。
randomPlaybackResultRetryButtonElement.addEventListener("click", () => {
  playClickSound();
  const { questionCountValue, categoryFilterValue } = getLastTimeAttackSelection();
  beginRandomPlaybackQuiz(questionCountValue, categoryFilterValue);
});

randomPlaybackResultSetupButtonElement.addEventListener("click", () => {
  playClickSound();
  updateRandomPlaybackBestChip();
  showScreen("randomPlaybackSetup");
});

randomPlaybackResultHomeLinkElement.addEventListener("click", () => {
  playClickSound();
  showScreen("start");
});

// ===== 歌詞クイズモード（1人用MVP、2026-08-09新設） =====
// 通常クイズ・タイムアタック・ランダム再生クイズと違い、既存の#quiz-screen（4択）は使わず、
// 「ヒントを見ながら曲名を探す」専用の問題画面（#lyrics-quiz-question-screen）を使う。
// 進行状態（今何問目か・今のヒント段階・回答済みか等）はgameStateに乗せず、
// js/lyricsQuizScreen.js側で完結させている。

// 2026-08-08修正：ホームの特別モードカードから直接この画面を開くようになったため、
// 「戻る」は間に古い「特別モード一覧画面」を挟まずホーム画面へ直接戻す。
lyricsQuizSetupBackButtonElement.addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  navigateWithScrollMemory("start");
});

// 【2026-08-29追加】戻る導線（問題画面の「設定に戻る」・結果画面の「歌詞クイズ設定へ戻る」）の
// 文言を、苦手曲モードB（歌詞クイズ版）の練習中かどうかで切り替える。
// js/lyricsQuizScreen.jsのisLyricsQuizPracticeRun()を、開始直後・結果表示直後の両方で
// 呼び直すことで、常に「今の回」に合った文言になる。
function updateLyricsQuizBackButtonLabel() {
  // 【2026-10-01修正・実機で発覚：オリジナル問題作成モードから始めた歌詞クイズなのに
  // 「苦手曲モードへ戻る」と表示され、実際に苦手曲モードへ遷移してしまうバグの修正】
  // isLyricsQuizPracticeRun()は「通常入口かどうか」しか区別せず、苦手曲モード由来と
  // オリジナル問題作成モード由来を1つにまとめてしまっていた。起点ごとに正しい文言・
  // 戻り先を出し分ける（js/instantChallengeScreen.jsの
  // isInstantChallengeWeakSongsPractice()/isInstantChallengeFromCustomPreset()と同じ設計）。
  const label = isLyricsQuizWeakSongsPractice()
    ? "苦手曲を練習へ戻る"
    : isLyricsQuizFromCustomPreset()
      ? "オリジナル問題一覧へ戻る"
      : "設定に戻る";
  const resultLabel = isLyricsQuizWeakSongsPractice()
    ? "苦手曲を練習へ戻る"
    : isLyricsQuizFromCustomPreset()
      ? "オリジナル問題一覧へ戻る"
      : "歌詞クイズ設定へ戻る";
  if (lyricsQuizBackButtonLabelElement) lyricsQuizBackButtonLabelElement.textContent = label;
  if (lyricsQuizResultSetupButtonLabelElement) lyricsQuizResultSetupButtonLabelElement.textContent = resultLabel;
}

initLyricsQuizSetupScreen({
  startButton: lyricsQuizStartButtonElement,
  startError: lyricsQuizStartErrorElement,
  bestChip: lyricsQuizBestChipElement,
  onStart: () => {
    playSfx(SFX_EVENTS.GAME_START);
    updateLyricsQuizBackButtonLabel();
    showScreen("lyricsQuizQuestion");
    startLyricsQuizPlay();
  },
  onFinish: () => {
    updateLyricsQuizBackButtonLabel();
    showScreen("lyricsQuizResult");
    renderLyricsQuizResult();
  },
});

// 【2026-12-04 v437 操作の見直し】ランダム再生・アウトロ・歌詞クイズ・一瞬チャレンジ・タイムアタックの設定画面は、
// 前回選んだ設定を覚えておき、次に開いたときも同じ設定にしておく（毎回同じボタンを押し直さなくてよい）。
// ［おすすめの設定に戻す］で初期値へ戻せる。値を入れ直したあとは、自己ベストの表示を今の設定に合わせる。
// （各画面の初期化〈上の initTimeAttackScreen・initRandomPlaybackScreen・initLyricsQuizSetupScreen など〉のあとで呼ぶ）
initQuizSetupMemory({
  onRestored: (modeId) => {
    if (modeId === "timeAttack") updateTimeAttackBestChip();
    else if (modeId === "randomPlayback") updateRandomPlaybackBestChip();
    else if (modeId === "lyricsQuiz") updateLyricsQuizBestChip();
  },
});

// 【v472 titles・本人の依頼 2026-12-28 §6〜§8】各ゲームの設定画面の右上に［称号 n/m］（そのゲームの称号だけを開く）。
// ［この称号に挑戦する］は、その称号の設定を選んだ設定画面を開く（画面の切り替えは既存のモードの開き方を使う＝戻るの仕組みもそのまま）。
// 前回の設定の記憶（上の initQuizSetupMemory）のあとに置く（挑戦中の帯は、記憶から戻した設定を読むため）。
const TITLE_SETUP_SCREEN_TO_MODE_ID = {
  outroQuizSetup: "outroQuiz",
  randomPlaybackSetup: "randomPlayback",
  lyricsQuizSetup: "lyricsQuiz",
  instantChallengeSetup: "instantChallenge",
  timeAttackSetup: "timeAttack",
};
initTitleGuide({
  openModeTitleList: (groupKey) => achievementListModal.open(groupKey),
  openSetupScreen: (screenKey) => {
    const modeId = TITLE_SETUP_SCREEN_TO_MODE_ID[screenKey];
    if (modeId) {
      openSpecialModeById(modeId);
    } else if (screenKey === "gameHub") {
      playClickSound();
      navigateWithScrollMemory("gameHub");
    } else if (screenKey === "start") {
      // イントロクイズはホームの板で挑戦する（結果の画面などから称号の一覧を開いたとき）
      playClickSound();
      goToTitle();
    }
  },
  getCurrentScreen: () => document.body.dataset.screen,
  onScreenChange,
});

initLyricsQuizQuestionScreen({
  progress: lyricsQuizProgressElement,
  elapsedTime: lyricsQuizElapsedTimeElement,
  hintLevelLabel: lyricsQuizHintLevelElement,
  hintLevelNav: lyricsQuizHintLevelNavElement,
  hintList: lyricsQuizHintListElement,
  nextHintButton: lyricsQuizNextHintButtonElement,
  skipButton: lyricsQuizSkipButtonElement,
  answerSection: lyricsQuizAnswerSectionElement,
  answerSearchRow: lyricsQuizAnswerSearchRowElement,
  answerSearchInput: lyricsQuizAnswerSearchInputElement,
  answerCount: lyricsQuizAnswerCountElement,
  answerJumpBar: lyricsQuizAnswerJumpBarElement,
  answerList: lyricsQuizAnswerListElement,
  answerReveal: lyricsQuizAnswerRevealElement,
  answerRevealStatus: lyricsQuizAnswerRevealStatusElement,
  answerRevealTitle: lyricsQuizAnswerRevealTitleElement,
  answerRevealMyAnswer: lyricsQuizAnswerRevealMyAnswerElement,
  answerRevealMeta: lyricsQuizAnswerRevealMetaElement,
  answerRevealHints: lyricsQuizAnswerRevealHintsElement,
  answerRevealNextButton: lyricsQuizAnswerRevealNextButtonElement,
  backButton: lyricsQuizBackButtonElement,
  quitConfirmModal: lyricsQuizQuitConfirmModalElement,
  quitCancelButton: lyricsQuizQuitCancelButtonElement,
  quitRestartButton: lyricsQuizQuitRestartButtonElement,
  quitConfirmButton: lyricsQuizQuitConfirmButtonElement,
  onQuit: () => {
    playSfx(SFX_EVENTS.UI_BACK);
    // 【2026-08-29追加→2026-10-01修正】苦手曲モードBの練習中は苦手曲モード確認画面へ、
    // オリジナル問題作成モードから始めた回はオリジナル問題一覧へ戻す（本人指示：起点を
    // 混同しない）。js/weakSongsScreen.jsのgoToWeakSongsScreen・
    // goToCustomQuizPresetsListと同じ戻り先。
    if (isLyricsQuizWeakSongsPractice()) {
      goToWeakSongsScreen();
      return;
    }
    if (isLyricsQuizFromCustomPreset()) {
      goToCustomQuizPresetsList();
      return;
    }
    updateLyricsQuizBestChip();
    showScreen("lyricsQuizSetup");
  },
});

initLyricsQuizResultScreen({
  correctCount: lyricsQuizResultCorrectCountElement,
  missCount: lyricsQuizResultMissCountElement,
  totalHintsUsed: lyricsQuizResultTotalHintsUsedElement,
  averageHintsUsed: lyricsQuizResultAverageHintsUsedElement,
  firstHintCorrectCount: lyricsQuizResultFirstHintCorrectCountElement,
  totalElapsedTime: lyricsQuizResultTotalElapsedTimeElement,
  newRecordBadge: lyricsQuizResultNewRecordElement,
  breakdownList: lyricsQuizResultBreakdownListElement,
  achievementChipContainer: lyricsQuizResultAchievementListElement,
  achievementListLink: lyricsQuizResultAchievementListLinkElement,
  // 【v473 titles・§6】［この称号に挑戦する］から来て届かなかったときだけ、称号の欄の下に理由を1行（js/titleGuide.js）
  showTitleChallengeNote: (achievementInput, options) =>
    showTitleChallengeResultNote(document.getElementById("lyrics-quiz-result-challenge-note"), achievementInput, options),
});

lyricsQuizResultRetryButtonElement.addEventListener("click", () => {
  playClickSound();
  retryLyricsQuizRun();
});

lyricsQuizResultSetupButtonElement.addEventListener("click", () => {
  playClickSound();
  // 【2026-10-01修正】上のonQuitと同じ理由で、起点ごとに戻り先を出し分ける。
  if (isLyricsQuizWeakSongsPractice()) {
    goToWeakSongsScreen();
    return;
  }
  if (isLyricsQuizFromCustomPreset()) {
    goToCustomQuizPresetsList();
    return;
  }
  updateLyricsQuizBestChip();
  showScreen("lyricsQuizSetup");
});

lyricsQuizResultHomeLinkElement.addEventListener("click", () => {
  playClickSound();
  showScreen("start");
});

// ===== 対戦モード（ローカル対戦、2026-08-06新設） =====
// 画面遷移・効果音はこのプロジェクトの決まりどおりmain.js側だけで扱うため、
// js/localBattleScreen.js・js/localBattleResultScreen.js側からは、この1つの
// navigateToコールバック経由でだけ画面を切り替えてもらう（詳細は各ファイルの冒頭コメント参照）。
// 【2026-08-09修正】対戦モード・オンライン対戦の画面遷移すべてに、既存の
// navigateWithScrollMemory()を通す（本人指示：新しい仕組みを重複して作らず既存を再利用）。
// 対象になっていないtargetScreenは今までどおりscrollTo(0,0)相当の挙動のままなので、
// 対戦フロー内の他の画面遷移に副作用はない。
function navigateBattleScreen(screenName) {
  playClickSound();
  navigateWithScrollMemory(screenName);
}

// ゲーム画面（2026-10-30まではホーム）の特別モードカード（data-mode-id）を画面内へスクロールして見せる（1フレーム後：DOM更新・レイアウト確定を待つ）。
// カードが見つからなければ何もしない（スクロール記憶による復元位置のまま）。
function scrollHomeToSpecialModeCard(modeId) {
  requestAnimationFrame(() => {
    const card = document.querySelector(`#game-hub-screen .special-mode-card[data-mode-id="${modeId}"]`);
    if (!card) return;
    card.scrollIntoView({ block: "center", behavior: "auto" });
  });
}

initLocalBattleScreens({
  navigateTo: navigateBattleScreen,
  modeSelectBackButton: battleModeSelectBackButtonElement,
  mode1v1Button: battleMode1v1ButtonElement,
  mode4pButton: battleMode4pButtonElement,
  createOrJoinBackButton: battleCreateOrJoinBackButtonElement,
  createOrJoinTitle: battleCreateOrJoinTitleElement,
  createButton: battleCreateButtonElement,
  joinButton: battleJoinButtonElement,
  setupBackButton: battleSetupBackButtonElement,
  setupCreateCodeButton: battleSetupCreateCodeButtonElement,
  setupError: battleSetupErrorElement,
  setupRuleHint: battleSetupRuleHintElement,
  setupPenaltyFieldset: battleSetupPenaltyFieldsetElement,
  codeShareBackButton: battleCodeShareBackButtonElement,
  codeShareConfigSummary: battleCodeShareConfigSummaryElement,
  codeShareValue: battleCodeShareValueElement,
  codeShareStartButton: battleCodeShareStartButtonElement,
  joinBackButton: battleJoinBackButtonElement,
  joinCodeInput: battleJoinCodeInputElement,
  joinError: battleJoinErrorElement,
  joinConfirmButton: battleJoinConfirmButtonElement,
  ruleConfirmBackButton: battleRuleConfirmBackButtonElement,
  ruleConfirmConfigSummary: battleRuleConfirmConfigSummaryElement,
  ruleConfirmRuleHint: battleRuleConfirmRuleHintElement,
  ruleConfirmAudioCheck: battleRuleConfirmAudioCheckElement,
  ruleConfirmPlayerName: battleRuleConfirmPlayerNameElement,
  ruleConfirmStartButton: battleRuleConfirmStartButtonElement,
  onStartBattle: (config) => {
    playClickSound();
    beginLocalBattlePlay(config);
  },
});

// ===== パーティー対戦（2026-09-15新設、本人指示） =====
// 旧1台対戦と同じく、画面遷移（効果音＋showScreen）はnavigateBattleScreenへ委譲する。
const partyBattleQuitModalElement = document.getElementById("party-battle-quit-modal");
initPartyBattleScreens({
  navigateTo: navigateBattleScreen,
  scrollToTop,
  // 【2026-09-15 第4回実機QA修正・本人指示】設定トップの「戻る」はホーム最上部ではなく「パーティー対戦」カード付近へ。
  // スクロール記憶（navigateWithScrollMemory）で戻したあと、レイアウト確定後にカードを画面中央へ寄せる。
  navigateHomeToPartyCard: () => {
    // 【2026-10-30】モードのカードはホームからゲーム画面（#game-hub-screen）へ移った。
    // ホーム案Fの「1台で対戦」から直接来たときはホームへ戻す（"start" を渡すと、ゲーム画面を通って来ていれば
    // navigateWithScrollMemory がゲーム画面へ戻す）。ゲーム画面へ戻ったときだけ、カードを画面内へ寄せる
    navigateBattleScreen("start");
    if (document.body.dataset.screen === "gameHub") scrollHomeToSpecialModeCard("partyBattle");
  },
  onShowHelp: () => openSpecialModeHelp("partyBattle"),
  setupBackButton: document.getElementById("party-battle-setup-back-button"),
  setupHelpLink: document.getElementById("party-battle-setup-help-link"),
  setupNextButton: document.getElementById("party-battle-setup-next-button"),
  setupError: document.getElementById("party-battle-setup-error"),
  playerNameFields: document.getElementById("party-player-name-fields"),
  recentNames: document.getElementById("party-recent-names"),
  recentNamesChips: document.getElementById("party-recent-names-chips"),
  seatFieldset: document.getElementById("party-seat-fieldset"),
  seatFigure: document.getElementById("party-seat-figure"),
  questionCountOptions: document.getElementById("party-question-count-options"),
  instantFieldset: document.getElementById("party-instant-fieldset"),
  voiceFieldset: document.getElementById("party-voice-fieldset"),
  manualSourceRow: document.getElementById("party-manual-source-row"),
  manualSourceSummary: document.getElementById("party-manual-source-summary"),
  manualSourceButton: document.getElementById("party-manual-source-button"),
  playlistSourceRow: document.getElementById("party-playlist-source-row"),
  playlistSelect: document.getElementById("party-playlist-select"),
  songSourceStatus: document.getElementById("party-song-source-status"),
  pickerBackButton: document.getElementById("party-song-picker-back-button"),
  pickerCount: document.getElementById("party-song-picker-count"),
  pickerSelectAllButton: document.getElementById("party-song-picker-select-all-button"),
  pickerDeselectAllButton: document.getElementById("party-song-picker-deselect-all-button"),
  pickerSearchInput: document.getElementById("party-song-picker-search-input"),
  pickerSearchClearButton: document.getElementById("party-song-picker-search-clear-button"),
  pickerList: document.getElementById("party-song-picker-list"),
  pickerDoneButton: document.getElementById("party-song-picker-done-button"),
  pickerMinNotice: document.getElementById("party-song-picker-min-notice"),
  pickerSelectedOnlyCheckbox: document.getElementById("party-song-picker-selected-only-checkbox"),
  pickerNoResultsNotice: document.getElementById("party-song-picker-no-results-notice"),
  pickerStickyBar: document.getElementById("party-song-picker-sticky-bar"),
  pickerReviewPanel: document.getElementById("party-song-picker-review-panel"),
  pickerReviewChips: document.getElementById("party-song-picker-review-chips"),
  pickerStickyToggle: document.getElementById("party-song-picker-sticky-toggle"),
  pickerStickyCount: document.getElementById("party-song-picker-sticky-count"),
  pickerStickyConfirmButton: document.getElementById("party-song-picker-sticky-confirm-button"),
  preflightBackButton: document.getElementById("party-battle-preflight-back-button"),
  preflightSummary: document.getElementById("party-preflight-summary"),
  preflightPoolStatus: document.getElementById("party-preflight-pool-status"),
  preflightPoolError: document.getElementById("party-preflight-pool-error"),
  preflightError: document.getElementById("party-battle-preflight-error"),
  voiceBox: document.getElementById("party-preflight-voice-box"),
  voiceTestDesc: document.getElementById("party-voice-test-desc"),
  voiceTestButton: document.getElementById("party-voice-test-button"),
  voiceTestResult: document.getElementById("party-voice-test-result"),
  voiceDiagnosticsToggle: document.getElementById("party-voice-diagnostics-toggle"),
  voiceDiagnostics: document.getElementById("party-voice-diagnostics"),
  startButton: document.getElementById("party-battle-start-button"),
  resultConfigSummary: document.getElementById("party-result-config-summary"),
  resultList: document.getElementById("party-result-list"),
  winnerCard: document.getElementById("party-result-winner"),
  winnerBurst: document.getElementById("party-result-winner-burst"),
  winnerName: document.getElementById("party-result-winner-name"),
  winnerPoints: document.getElementById("party-result-winner-points"),
  confetti: document.getElementById("party-result-confetti"),
  resultNote: document.getElementById("party-result-note"),
  resultHintReview: document.getElementById("party-result-hint-review"),
  resultMissedSection: document.getElementById("party-result-missed-section"), // 【v452 games】
  resultMissedChipRow: document.getElementById("party-result-missed-chip-row"),
  resultActions: document.getElementById("party-result-actions"),
  rematchButton: document.getElementById("party-result-rematch-button"),
  changeSettingsButton: document.getElementById("party-result-change-button"),
  resultHomeButton: document.getElementById("party-result-home-button"),
});
initPartyPlayScreen({
  root: document.getElementById("party-play-root"),
  seats: document.getElementById("party-play-seats"),
  questionLabel: document.getElementById("party-play-question-label"),
  lyrics: document.getElementById("party-play-lyrics"),
  status: document.getElementById("party-play-status"),
  passButton: document.getElementById("party-play-pass-button"),
  passProgress: document.getElementById("party-play-pass-progress"),
  replayButton: document.getElementById("party-play-replay-button"),
  rescueBox: document.getElementById("party-play-rescue-box"),
  resultIcon: document.getElementById("party-play-result-icon"),
  resultPlayer: document.getElementById("party-play-result-player"),
  resultPoints: document.getElementById("party-play-result-points"),
  resultSongLabel: document.getElementById("party-play-result-song-label"),
  resultScores: document.getElementById("party-play-result-scores"),
  quitButton: document.getElementById("party-play-quit-button"),
  quitProgress: document.getElementById("party-play-quit-progress"),
  introOverlay: document.getElementById("party-play-intro-overlay"),
  introText: document.getElementById("party-play-intro-text"),
  resultOverlay: document.getElementById("party-play-result-overlay"),
  resultHeadline: document.getElementById("party-play-result-headline"),
  resultSong: document.getElementById("party-play-result-song"),
  resultDetail: document.getElementById("party-play-result-detail"),
  overrideButton: document.getElementById("party-play-override-button"),
  resultNextButton: document.getElementById("party-play-result-next-button"),
  voiceOverlay: document.getElementById("party-play-voice-overlay"),
  voicePlayer: document.getElementById("party-play-voice-player"),
  voiceTimer: document.getElementById("party-play-voice-timer"),
  voiceTranscript: document.getElementById("party-play-voice-transcript"),
  voiceHint: document.getElementById("party-play-voice-hint"),
  judgeRow: document.getElementById("party-play-judge-row"),
  judgeCorrectButton: document.getElementById("party-play-judge-correct-button"),
  judgeWrongButton: document.getElementById("party-play-judge-wrong-button"),
  notice: document.getElementById("party-play-notice"),
  pauseOverlay: document.getElementById("party-play-pause-overlay"),
  resumeButton: document.getElementById("party-play-resume-button"),
  // 「終了｜長押し」成立 → 確認モーダル。確定したときだけ試合を中断する（履歴は保存しない）。
  onQuitRequested: () => {
    playClickSound();
    partyBattleQuitModalElement.hidden = false;
  },
});
document.getElementById("party-battle-quit-cancel-button").addEventListener("click", () => {
  playClickSound();
  partyBattleQuitModalElement.hidden = true;
});
document.getElementById("party-battle-quit-confirm-button").addEventListener("click", () => {
  playClickSound();
  partyBattleQuitModalElement.hidden = true;
  abortPartyBattle();
});

initLocalBattleResultScreens({
  navigateTo: navigateBattleScreen,
  homeLink: battleResultCollectHomeLinkElement,
  progress: battleResultCollectProgressElement,
  list: battleResultCollectListElement,
  myResultCode: battleResultCollectMyCodeElement,
  addSection: battleResultCollectAddSectionElement,
  nameInput: battleResultCollectNameInputElement,
  codeInput: battleResultCollectCodeInputElement,
  error: battleResultCollectErrorElement,
  addButton: battleResultCollectAddButtonElement,
  finishButton: battleResultCollectFinishButtonElement,
  rankingConfigSummary: battleResultRankingConfigSummaryElement,
  rankingList: battleResultRankingListElement,
  rankingRuleNote: battleResultRankingRuleNoteElement,
  rankingHomeButton: battleResultRankingHomeButtonElement,
});

// 【2026-09-05新設、本人指示：対戦中にルーム設定へ戻る機能】4つの対戦画面（個人進行・
// 一瞬バトル・歌詞クイズ・一瞬協力）が共有する「ルーム設定へ戻る」確認モーダルを、
// それぞれのinit呼び出しより先に一度だけ配線する。
initReturnToLobbyPrompt({
  modal: onlineBattleReturnToLobbyModalElement,
  cancelButton: onlineBattleReturnToLobbyCancelButtonElement,
  confirmButton: onlineBattleReturnToLobbyConfirmButtonElement,
});
// 【2026-09-14新設、本人指示：対戦中のゲストが自分だけ途中離脱する】
initLeaveMatchPrompt({
  modal: onlineBattleLeaveMatchModalElement,
  cancelButton: onlineBattleLeaveMatchCancelButtonElement,
  confirmButton: onlineBattleLeaveMatchConfirmButtonElement,
});
// 【2026-11-XX新設・本人指示：ルーム招待】js/roomInviteUi.jsはjs/onlineBattleScreen.jsを
// importしない末端モジュールのため（循環import回避）、ロビーの「友達を招待」ボタンの
// クリック配線だけはここ（両方をimportできる場所）で行う。
// 【2026-11-XX改訂・本人指示：既存ルーム追加招待をhost限定にする】ボタン自体は
// js/onlineBattleScreen.jsのrenderLobby()側でhostのときだけhidden=falseにしているが、
// それとは別にここでもisCurrentUserRoomHost()で二重に確認する（本人指示：「guestが
// 何らかの方法で関数を直接呼んでも送信できないよう」というUI層でのもう1段の防御。
// 最終的な担保はFirebase Rules側のホスト検証）。
onlineBattleLobbyInviteButtonElement?.addEventListener("click", () => {
  if (!isCurrentUserRoomHost()) return;
  const roomId = getCurrentOnlineRoomId();
  if (roomId) openInvitePicker(roomId);
});
initRoomInviteUi({
  pickerModal: roomInvitePickerModalElement,
  pickerCloseButton: roomInvitePickerCloseButtonElement,
  pickerList: roomInvitePickerListElement,
  pickerLoading: roomInvitePickerLoadingElement,
  pickerEmpty: roomInvitePickerEmptyElement,
  compact: roomInviteCompactElement,
  compactText: roomInviteCompactTextElement,
  compactConfirmButton: roomInviteCompactConfirmButtonElement,
  banner: roomInviteBannerElement,
  bannerText: roomInviteBannerTextElement,
  bannerMoreLabel: roomInviteBannerMoreLabelElement,
  bannerError: roomInviteBannerErrorElement,
  bannerAcceptButton: roomInviteBannerAcceptButtonElement,
  bannerDeclineButton: roomInviteBannerDeclineButtonElement,
  bannerLaterButton: roomInviteBannerLaterButtonElement,
  bannerReminder: roomInviteBannerReminderElement,
});
// 【2026-11-XX新設・本人指示：「一緒に遊ぶ」】js/playInviteUi.jsもjs/roomInviteUi.jsと
// 同じ理由（js/onlineBattleScreen.jsを一切importしない末端モジュールにはできない：
// ルーム作成・参加・goToLobbyそのものを必要とするため）で、こちらは直接importしている。
initPlayInviteUi({
  incomingCompact: playInviteCompactElement,
  incomingCompactText: playInviteCompactTextElement,
  incomingCompactConfirmButton: playInviteCompactConfirmButtonElement,
  incomingBanner: playInviteBannerElement,
  incomingText: playInviteBannerTextElement,
  incomingMoreLabel: playInviteBannerMoreLabelElement,
  incomingError: playInviteBannerErrorElement,
  incomingWaitingLabel: playInviteBannerWaitingElement,
  incomingActionsRow: playInviteBannerActionsElement,
  incomingAcceptButton: playInviteBannerAcceptButtonElement,
  incomingDeclineButton: playInviteBannerDeclineButtonElement,
  incomingLaterButton: playInviteBannerLaterButtonElement,
  incomingReminder: playInviteBannerReminderElement,
  incomingFlash: playInviteIncomingFlashElement,
  joinRequestStatus: playInviteJoinRequestStatusElement,
  joinRequestStatusText: playInviteJoinRequestTextElement,
  joinRequestCancelButton: playInviteJoinRequestCancelButtonElement,
  outgoingCard: playInviteOutgoingCardElement,
  outgoingText: playInviteOutgoingTextElement,
  outgoingCancelButton: playInviteOutgoingCancelButtonElement,
  outgoingDeclineRequestButton: playInviteOutgoingDeclineRequestButtonElement,
  outgoingApproveRequestButton: playInviteOutgoingApproveRequestButtonElement,
  switchConfirmModal: playInviteSwitchConfirmModalElement,
  switchConfirmText: playInviteSwitchConfirmTextElement,
  switchConfirmCancelButton: playInviteSwitchConfirmCancelButtonElement,
  switchConfirmOkButton: playInviteSwitchConfirmOkButtonElement,
  flowError: playInviteFlowErrorElement,
});
// 【2026-09-15新設、本人指示：ゲスト側の退出操作にも必ず確認ダイアログ】
initResultLeavePrompt({
  modal: onlineBattleResultLeaveModalElement,
  cancelButton: onlineBattleResultLeaveCancelButtonElement,
  confirmButton: onlineBattleResultLeaveConfirmButtonElement,
});
// 【2026-09-30新設・本人指示：オンライン対戦総合改修 第3ラウンド】結果画面の
// 「⌂ ホームへ戻る」用の二重確認。
initResultHomePrompt({
  modal: onlineBattleResultHomeConfirmModalElement,
  cancelButton: onlineBattleResultHomeCancelButtonElement,
  confirmButton: onlineBattleResultHomeConfirmButtonElement,
});

// 【2026-09-06新設、本人指示：実機フィードバック②】回答速度が勝敗に直接関係しない
// モード（一瞬チャレンジ・一瞬バトル・一瞬協力・歌詞クイズ「正解数バトル」
// 「ポイントバトル」）が共有する回答確認モーダルを、それぞれのinit呼び出しより先に配線する。
initAnswerConfirmPrompt({
  modal: answerConfirmModalElement,
  songTitleElement: answerConfirmSongTitleElement,
  confirmButton: answerConfirmConfirmButtonElement,
  cancelButton: answerConfirmCancelButtonElement,
});

// オンライン対戦（Firebase）画面群。navigateToは既存のnavigateBattleScreen（効果音＋showScreen）を
// そのまま再利用する（オフライン対戦と同じ、画面数が多いモードでの確立されたパターン）。
initOnlineBattleScreens({
  navigateTo: navigateBattleScreen,
  entryBackButton: onlineBattleEntryBackButtonElement,
  entryCreateButton: onlineBattleEntryCreateButtonElement,
  entryJoinButton: onlineBattleEntryJoinButtonElement,
  entryKickedNotice: onlineBattleEntryKickedNoticeElement,
  entryLastRoomBanner: onlineBattleEntryLastRoomBannerElement,
  entryLastRoomText: onlineBattleEntryLastRoomTextElement,
  entryLastRoomRejoinButton: onlineBattleEntryLastRoomRejoinButtonElement,
  entryLastRoomButtonLabel: onlineBattleEntryLastRoomButtonLabelElement,
  entryLastRoomError: onlineBattleEntryLastRoomErrorElement,
  createBackButton: onlineBattleCreateBackButtonElement,
  createNameInput: onlineBattleCreateNameInputElement,
  createSubmitButton: onlineBattleCreateSubmitButtonElement,
  createError: onlineBattleCreateErrorElement,
  joinBackButton: onlineBattleJoinBackButtonElement,
  joinRoomCodeInput: onlineBattleJoinRoomCodeInputElement,
  joinNameInput: onlineBattleJoinNameInputElement,
  joinSubmitButton: onlineBattleJoinSubmitButtonElement,
  joinError: onlineBattleJoinErrorElement,
  lobbyLeaveButton: onlineBattleLobbyLeaveButtonElement,
  lobbyLeaveConfirmModal: onlineBattleLobbyLeaveConfirmModalElement,
  lobbyLeaveCancelButton: onlineBattleLobbyLeaveCancelButtonElement,
  lobbyLeaveConfirmButton: onlineBattleLobbyLeaveConfirmButtonElement,
  lobbyTransferHostConfirmModal: onlineBattleLobbyTransferHostConfirmModalElement,
  lobbyTransferHostConfirmMessage: onlineBattleLobbyTransferHostConfirmMessageElement,
  lobbyTransferHostCancelButton: onlineBattleLobbyTransferHostCancelButtonElement,
  lobbyTransferHostConfirmButton: onlineBattleLobbyTransferHostConfirmButtonElement,
  lobbyKickConfirmModal: onlineBattleLobbyKickConfirmModalElement,
  lobbyKickConfirmMessage: onlineBattleLobbyKickConfirmMessageElement,
  lobbyKickCancelButton: onlineBattleLobbyKickCancelButtonElement,
  lobbyKickConfirmButton: onlineBattleLobbyKickConfirmButtonElement,
  lobbyGoneNotice: onlineBattleLobbyGoneNoticeElement,
  lobbyContent: onlineBattleLobbyContentElement,
  lobbyRoomCode: onlineBattleLobbyRoomCodeElement,
  lobbyPlayerCount: onlineBattleLobbyPlayerCountElement,
  lobbyMaxPlayersText: onlineBattleLobbyMaxPlayersElement,
  lobbyGameModeText: onlineBattleLobbyGameModeElement,
  lobbyModeChange: onlineBattleLobbyModeChangeElement,
  lobbyPlayerList: onlineBattleLobbyPlayerListElement,
  lobbySettingsHost: onlineBattleLobbySettingsHostElement,
  lobbySettingsParticipant: onlineBattleLobbySettingsParticipantElement,
  lobbySettingsSummary: onlineBattleLobbySettingsSummaryElement,
  lobbySettingsPenaltyFieldset: onlineBattleLobbySettingsPenaltyFieldsetElement,
  lobbySettingsHostInstant: onlineInstantBattleLobbySettingsHostElement,
  lobbySettingsParticipantInstant: onlineInstantBattleLobbySettingsParticipantElement,
  instantBattleSettingsSummary: onlineInstantBattleSettingsSummaryElement,
  instantBattleSettingsError: onlineInstantBattleSettingsErrorElement,
  lobbySettingsHostCoop: onlineInstantCoopLobbySettingsHostElement,
  lobbySettingsParticipantCoop: onlineInstantCoopLobbySettingsParticipantElement,
  // 【2026-08-31発見・修正】歌詞クイズ専用の設定セクション自体は、これまでこのファイルの
  // elementsに含まれておらず、renderLyricsQuizLobbySettings()（isLyricsQuizのときだけ呼ばれる）
  // 側でのみhidden切り替えを行っていた。歌詞クイズ以外のgameModeへ切り替えたときに
  // このセクションを隠す処理がどこにも無く、同一タブ内でリロードせずに歌詞クイズ→別モードの
  // ルームへ移動すると、歌詞クイズの設定UIが残ったまま表示され続ける既存の不具合があった
  // （新モード追加時の回帰テストで発覚。歌詞クイズ自体の実装バグではなく、既存モードの
  // 切り替え時に隠す処理が最初から抜けていたことが原因）。ここでも参照を渡し、
  // isLyricsQuizでないときは明示的に隠す（下記renderLobby()参照）。
  lobbySettingsHostLyrics: onlineLyricsBattleLobbySettingsHostElement,
  lobbySettingsParticipantLyrics: onlineLyricsBattleLobbySettingsParticipantElement,
  collabSongSection: onlineBattleCollabSongSectionElement,
  collabChooseSongsButton: onlineBattleCollabChooseSongsButtonElement,
  collabChooseFavoritesButton: onlineBattleCollabChooseFavoritesButtonElement,
  collabChoosePlaylistButton: onlineBattleCollabChoosePlaylistButtonElement,
  collabMyCount: onlineBattleCollabMyCountElement,
  collabTotalCount: onlineBattleCollabTotalCountElement,
  collabDetailsToggle: onlineBattleCollabDetailsToggleElement,
  collabDetailsPanel: onlineBattleCollabDetailsPanelElement,
  collabByPlayerList: onlineBattleCollabByPlayerListElement,
  collabUniqueSongList: onlineBattleCollabUniqueSongListElement,
  lobbyCommonSongNotice: onlineBattleCommonSongNoticeElement,
  lobbySettingsChangedNotice: onlineBattleLobbySettingsChangedNoticeElement,
  lobbyRematchNotice: onlineBattleLobbyRematchNoticeElement,
  lobbyRematchCancelledNotice: onlineBattleLobbyRematchCancelledNoticeElement,
  lobbyMatchInvalidatedNotice: onlineBattleLobbyMatchInvalidatedNoticeElement,
  lobbyReadyButton: onlineBattleLobbyReadyButtonElement,
  lobbyStartButton: onlineBattleLobbyStartButtonElement,
  lobbyStartHint: onlineBattleLobbyStartHintElement,
  lobbyInviteButton: onlineBattleLobbyInviteButtonElement,
  lobbyStartError: onlineBattleLobbyStartErrorElement,
  countdownNumber: onlineBattleCountdownNumberElement,
  // 【2026-09-13新設・本人指示：対戦開始前ルール確認画面】
  confirmRuleExplanation: onlineBattleConfirmRuleExplanationElement,
  confirmPlayerList: onlineBattleConfirmPlayerListElement,
  confirmAllDoneNotice: onlineBattleConfirmAllDoneNoticeElement,
  confirmToggleButton: onlineBattleConfirmToggleButtonElement,
  confirmCancelButton: onlineBattleConfirmCancelButtonElement,
  // 【再戦準備フェーズ新設・本人指示】
  rematchReadyLead: onlineBattleRematchReadyLeadElement,
  rematchReadySummary: onlineBattleRematchReadySummaryElement,
  rematchReadyPlayerList: onlineBattleRematchReadyPlayerListElement,
  rematchReadyAllDoneNotice: onlineBattleRematchReadyAllDoneNoticeElement,
  rematchReadyToggleButton: onlineBattleRematchReadyToggleButtonElement,
  quizProgressStrip: onlineBattleQuizProgressStripElement,
  quizBackToLobbyButton: onlineBattleQuizBackToLobbyButtonElement,
  quizLeaveMatchButton: onlineBattleQuizLeaveMatchButtonElement,
  waitingLeadText: onlineBattleWaitingLeadTextElement,
  waitingHostDisconnectNotice: onlineBattleWaitingHostDisconnectNoticeElement,
  waitingSubmitError: onlineBattleWaitingSubmitErrorElement,
  waitingRetryButton: onlineBattleWaitingRetryButtonElement,
  waitingPlayerList: onlineBattleWaitingPlayerListElement,
  waitingGameModeText: onlineBattleWaitingGameModeElement,
  waitingFinalizeButton: onlineBattleWaitingFinalizeButtonElement,
  waitingFinalizeConfirmModal: onlineBattleWaitingFinalizeConfirmModalElement,
  waitingFinalizeCancelButton: onlineBattleWaitingFinalizeCancelButtonElement,
  waitingFinalizeConfirmButton: onlineBattleWaitingFinalizeConfirmButtonElement,
  resultConfigSummary: onlineBattleResultConfigSummaryElement,
  resultList: onlineBattleResultListElement,
  resultRuleNote: onlineBattleResultRuleNoteElement,
  resultQuestionBreakdownSection: onlineBattleResultQuestionBreakdownSectionElement,
  resultQuestionBreakdown: onlineBattleResultQuestionBreakdownElement,
  resultHomeLink: onlineBattleResultHomeLinkElement,
  resultHostActions: onlineBattleResultHostActionsElement,
  resultRematchButton: onlineBattleResultRematchButtonElement,
  resultRematchPanel: onlineBattleResultRematchPanelElement,
  resultRematchPanelLead: onlineBattleResultRematchPanelLeadElement,
  resultRematchSummary: onlineBattleResultRematchSummaryElement,
  resultRematchPlayerList: onlineBattleResultRematchPlayerListElement,
  resultRematchAllDoneNotice: onlineBattleResultRematchAllDoneNoticeElement,
  resultRematchToggleButton: onlineBattleResultRematchToggleButtonElement,
  resultReturnPanel: onlineBattleResultReturnPanelElement,
  resultReturnStatusList: onlineBattleResultReturnStatusListElement,
  resultReturnButton: onlineBattleResultReturnButtonElement,
  resultGuestActions: onlineBattleResultGuestActionsElement,
  resultLeaveButton: onlineBattleResultLeaveButtonElement,
  lobbyHelpButton: onlineBattleLobbyHelpButtonElement,
  lobbyHelpModal: onlineBattleLobbyHelpModalElement,
  lobbyHelpClose: onlineBattleLobbyHelpCloseElement,
  lobbyHelpCurrentSettings: onlineBattleLobbyHelpCurrentSettingsElement,
  lobbyHelpModeList: onlineBattleLobbyHelpModeListElement,
  lobbyProfileModal: onlineLobbyProfileModalElement,
  lobbyProfileClose: onlineLobbyProfileCloseElement,
  lobbyProfileSwatch: onlineLobbyProfileSwatchElement,
  lobbyProfileName: onlineLobbyProfileNameElement,
  lobbyProfileOshi: onlineLobbyProfileOshiElement,
  lobbyProfileLoading: onlineLobbyProfileLoadingElement,
  lobbyProfileUnavailable: onlineLobbyProfileUnavailableElement,
  lobbyProfileBody: onlineLobbyProfileBodyElement,
  lobbyProfileAchievementCount: onlineLobbyProfileAchievementCountElement,
  lobbyProfileSummary: onlineLobbyProfileSummaryElement,
  lobbyProfileAllToggle: onlineLobbyProfileAllToggleElement,
  lobbyProfileAchievements: onlineLobbyProfileAchievementsElement,
  spectatorLeaveButton: onlineBattleSpectatorLeaveButtonElement,
  spectatorGameModeText: onlineBattleSpectatorGameModeElement,
  spectatorPlayerCount: onlineBattleSpectatorPlayerCountElement,
  spectatorPlayerList: onlineBattleSpectatorPlayerListElement,
  onStartOnlineBattleQuiz: (questions, room) => {
    beginOnlineBattlePlay(questions, room);
  },
});

// オンライン対戦「歌詞クイズ」専用画面（Phase6）。navigateToは既存のオンライン対戦と
// 同じnavigateBattleScreenを再利用し、「対戦をやめる」「ホームへ戻る」の後片付けだけは
// js/onlineBattleScreen.js側の既存処理をコールバックとして渡す（依存が一方向になるよう、
// js/onlineLyricsQuizBattleScreen.js自身はjs/onlineBattleScreen.jsを一切importしない設計）。
initOnlineLyricsQuizBattleScreens({
  navigateTo: navigateBattleScreen,
  lobbySettingsHostLyrics: onlineLyricsBattleLobbySettingsHostElement,
  lobbySettingsParticipantLyrics: onlineLyricsBattleLobbySettingsParticipantElement,
  lyricsRuleOptionsContainer: onlineLyricsBattleRuleOptionsElement,
  lyricsPoolSizeOptionsContainer: onlineLyricsBattlePoolSizeOptionsElement,
  lyricsSettingsFormContainer: onlineLyricsBattleSettingsFormElement,
  lyricsSettingsSummaryContainer: onlineLyricsBattleSettingsSummaryElement,
  lyricsSettingsRuleDescription: onlineLyricsBattleSettingsRuleDescriptionElement,
  lyricsReadinessStatusContainer: onlineLyricsBattleReadinessStatusElement,
  lyricsOwnMissingContainer: onlineLyricsBattleOwnMissingElement,
  battleQuitButton: onlineLyricsBattleQuitButtonElement,
  battleBackToLobbyButton: onlineLyricsBattleBackToLobbyButtonElement,
  battleLeaveMatchButton: onlineLyricsBattleLeaveMatchButtonElement,
  battleProgress: onlineLyricsBattleProgressElement,
  battleRuleBadge: onlineLyricsBattleRuleBadgeElement,
  battleScoreboard: onlineLyricsBattleScoreboardElement,
  battleScoreboardSummaryHint: onlineLyricsBattleScoreboardSummaryHintElement,
  battleMyRank: onlineLyricsBattleMyRankElement,
  battleScoreboardList: onlineLyricsBattleScoreboardListElement,
  battleHudContainer: onlineLyricsBattleHudElement,
  battleHintLevel: onlineLyricsBattleHintLevelElement,
  battleHintLinesContainer: onlineLyricsBattleHintLinesElement,
  battleHintActions: onlineLyricsBattleHintActionsElement,
  battleAnswerSearchRow: onlineLyricsBattleAnswerSearchRowElement,
  battleAnswerSearchInput: onlineLyricsBattleAnswerSearchInputElement,
  battleAnswerCount: onlineLyricsBattleAnswerCountElement,
  battleAnswerJumpBar: onlineLyricsBattleAnswerJumpBarElement,
  battleAnswerChoicesContainer: onlineLyricsBattleAnswerChoicesElement,
  idleNotice: onlineLyricsBattleIdleNoticeElement,
  battleStatusMessage: onlineLyricsBattleStatusMessageElement,
  battleError: onlineLyricsBattleErrorElement,
  battleAnswerReveal: onlineLyricsBattleAnswerRevealElement,
  battleAnswerRevealStatus: onlineLyricsBattleAnswerRevealStatusElement,
  battleAnswerRevealTitle: onlineLyricsBattleAnswerRevealTitleElement,
  battleAnswerRevealMyAnswer: onlineLyricsBattleAnswerRevealMyAnswerElement,
  battleAnswerRevealMeta: onlineLyricsBattleAnswerRevealMetaElement,
  quitConfirmModal: onlineLyricsBattleQuitConfirmModalElement,
  quitCancelButton: onlineLyricsBattleQuitCancelButtonElement,
  quitConfirmButton: onlineLyricsBattleQuitConfirmButtonElement,
  resultHomeLink: onlineLyricsBattleResultHomeLinkElement,
  resultHostActions: onlineLyricsBattleResultHostActionsElement,
  resultGuestActions: onlineLyricsBattleResultGuestActionsElement,
  resultLeaveButton: onlineLyricsBattleResultLeaveButtonElement,
  resultRuleNote: onlineLyricsBattleResultRuleNoteElement,
  resultTableContainer: onlineLyricsBattleResultTableElement,
  resultQuestionBreakdownSection: onlineLyricsBattleResultQuestionBreakdownSectionElement,
  resultQuestionBreakdown: onlineLyricsBattleResultQuestionBreakdownElement,
  resultRematchButton: onlineLyricsBattleResultRematchButtonElement,
  resultRematchPanel: onlineLyricsBattleResultRematchPanelElement,
  resultRematchPanelLead: onlineLyricsBattleResultRematchPanelLeadElement,
  resultRematchPlayerList: onlineLyricsBattleResultRematchPlayerListElement,
  resultRematchAllDoneNotice: onlineLyricsBattleResultRematchAllDoneNoticeElement,
  resultRematchToggleButton: onlineLyricsBattleResultRematchToggleButtonElement,
  resultReturnPanel: onlineLyricsBattleResultReturnPanelElement,
  resultReturnStatusList: onlineLyricsBattleResultReturnStatusListElement,
  resultReturnButton: onlineLyricsBattleResultReturnButtonElement,
  lyricsCollabSongSection: onlineLyricsBattleCollabSongSectionElement,
  lyricsCollabChooseSongsButton: onlineLyricsBattleCollabChooseSongsButtonElement,
  lyricsCollabChooseFavoritesButton: onlineLyricsBattleCollabChooseFavoritesButtonElement,
  lyricsCollabChoosePlaylistButton: onlineLyricsBattleCollabChoosePlaylistButtonElement,
  lyricsCollabMyCount: onlineLyricsBattleCollabMyCountElement,
  lyricsCollabTotalCount: onlineLyricsBattleCollabTotalCountElement,
  lyricsCollabDetailsToggle: onlineLyricsBattleCollabDetailsToggleElement,
  lyricsCollabDetailsPanel: onlineLyricsBattleCollabDetailsPanelElement,
  lyricsCollabByPlayerList: onlineLyricsBattleCollabByPlayerListElement,
  lyricsCollabUniqueSongList: onlineLyricsBattleCollabUniqueSongListElement,
  lyricsSettingsError: onlineLyricsBattleSettingsErrorElement,
  onQuitDuringBattle: () => quitOnlineBattleDuringQuiz(),
  onLeaveResultToHome: () => leaveOnlineBattleRoomView(),
  onLeaveRoomCompletely: () => leaveOnlineBattleRoomCompletely(),
});

// オンライン対戦「一瞬バトル」専用画面（2026-08-30新設、本人指示：19-3章）。
// 進行モデル自体はタイムアタック等と同じ独立進行のため、待機画面・結果画面への遷移は
// 既存のfinishOnlineBattleMatch/reportOnlineBattleProgress（js/onlineBattleScreen.js）を
// そのままコールバックとして渡す（js/onlineLyricsQuizBattleScreen.jsと同じ、依存が一方向に
// なる配線パターン）。
initOnlineInstantBattleScreens({
  navigateTo: navigateBattleScreen,
  quitButton: onlineInstantBattleQuitButtonElement,
  quitConfirmModal: onlineInstantBattleQuitConfirmModalElement,
  quitCancelButton: onlineInstantBattleQuitCancelButtonElement,
  quitConfirmButton: onlineInstantBattleQuitConfirmButtonElement,
  backToLobbyButton: onlineInstantBattleBackToLobbyButtonElement,
  leaveMatchButton: onlineInstantBattleLeaveMatchButtonElement,
  audioTroubleButton: onlineInstantBattleAudioTroubleButtonElement,
  audioTroubleNotice: onlineInstantBattleAudioTroubleNoticeElement,
  progress: onlineInstantBattleProgressElement,
  error: onlineInstantBattleErrorElement,
  countdown: onlineInstantBattleCountdownElement,
  countdownNumber: onlineInstantBattleCountdownNumberElement,
  replayButton: onlineInstantBattleReplayButtonElement,
  rankHint: onlineInstantBattleRankHintElement,
  answerSection: onlineInstantBattleAnswerSectionElement,
  answerSearchRow: onlineInstantBattleAnswerSearchRowElement,
  answerSearchInput: onlineInstantBattleAnswerSearchInputElement,
  answerCount: onlineInstantBattleAnswerCountElement,
  answerJumpBar: onlineInstantBattleAnswerJumpBarElement,
  answerList: onlineInstantBattleAnswerListElement,
  unknownButton: onlineInstantBattleUnknownButtonElement,
  idleNotice: onlineInstantBattleIdleNoticeElement,
  waitingSection: onlineInstantBattleWaitingSectionElement,
  answerStatusList: onlineInstantBattleAnswerStatusListElement,
  revealSection: onlineInstantBattleRevealSectionElement,
  revealOutcomeBadge: onlineInstantBattleRevealOutcomeBadgeElement,
  revealCorrectSong: onlineInstantBattleRevealCorrectSongElement,
  revealAudioFailureNotice: onlineInstantBattleRevealAudioFailureNoticeElement,
  revealPlayerList: onlineInstantBattleRevealPlayerListElement,
  resultHomeLink: onlineInstantBattleResultHomeLinkElement,
  resultHostActions: onlineInstantBattleResultHostActionsElement,
  resultGuestActions: onlineInstantBattleResultGuestActionsElement,
  resultLeaveButton: onlineInstantBattleResultLeaveButtonElement,
  resultAudioFailureNotice: onlineInstantBattleResultAudioFailureNoticeElement,
  resultNormalContainer: onlineInstantBattleResultNormalElement,
  resultList: onlineInstantBattleResultListElement,
  resultRuleNote: onlineInstantBattleResultRuleNoteElement,
  resultQuestionBreakdownSection: onlineInstantBattleResultQuestionBreakdownSectionElement,
  resultQuestionBreakdown: onlineInstantBattleResultQuestionBreakdownElement,
  resultRematchButton: onlineInstantBattleResultRematchButtonElement,
  resultRematchPanel: onlineInstantBattleResultRematchPanelElement,
  resultRematchPanelLead: onlineInstantBattleResultRematchPanelLeadElement,
  resultRematchPlayerList: onlineInstantBattleResultRematchPlayerListElement,
  resultRematchAllDoneNotice: onlineInstantBattleResultRematchAllDoneNoticeElement,
  resultRematchToggleButton: onlineInstantBattleResultRematchToggleButtonElement,
  resultReturnPanel: onlineInstantBattleResultReturnPanelElement,
  resultReturnStatusList: onlineInstantBattleResultReturnStatusListElement,
  resultReturnButton: onlineInstantBattleResultReturnButtonElement,
  onQuitDuringBattle: () => quitOnlineBattleDuringQuiz(),
  onLeaveResultToHome: () => leaveOnlineBattleRoomView(),
  onLeaveRoomCompletely: () => leaveOnlineBattleRoomCompletely(),
});

// オンライン対戦「一瞬協力」専用画面（2026-08-31新設、本人指示：19-3章）。歌詞クイズと同じ
// ホスト主導の同期進行のため、待機画面・結果画面は既存のものを再利用せず、このモード専用の
// 結果画面（チーム成績）を持つ。「対戦をやめる」の後片付けだけは既存の共通処理を再利用する。
initOnlineInstantCoopBattleScreens({
  navigateTo: navigateBattleScreen,
  lobbySettingsHost: onlineInstantCoopLobbySettingsHostElement,
  lobbySettingsParticipant: onlineInstantCoopLobbySettingsParticipantElement,
  settingsSummaryContainer: onlineInstantCoopSettingsSummaryElement,
  settingsError: onlineInstantCoopSettingsErrorElement,
  quitButton: onlineInstantCoopQuitButtonElement,
  quitConfirmModal: onlineInstantCoopQuitConfirmModalElement,
  quitCancelButton: onlineInstantCoopQuitCancelButtonElement,
  quitConfirmButton: onlineInstantCoopQuitConfirmButtonElement,
  backToLobbyButton: onlineInstantCoopBackToLobbyButtonElement,
  leaveMatchButton: onlineInstantCoopLeaveMatchButtonElement,
  audioTroubleButton: onlineInstantCoopAudioTroubleButtonElement,
  audioTroubleNotice: onlineInstantCoopAudioTroubleNoticeElement,
  progress: onlineInstantCoopProgressElement,
  error: onlineInstantCoopErrorElement,
  // 【2026-11-XX追加・実機バグ調査：一瞬協力にカウントダウンが無かった不具合】
  countdown: onlineInstantCoopCountdownElement,
  countdownNumber: onlineInstantCoopCountdownNumberElement,
  replayButton: onlineInstantCoopReplayButtonElement,
  answerSection: onlineInstantCoopAnswerSectionElement,
  answerSearchRow: onlineInstantCoopAnswerSearchRowElement,
  answerSearchInput: onlineInstantCoopAnswerSearchInputElement,
  answerCount: onlineInstantCoopAnswerCountElement,
  answerJumpBar: onlineInstantCoopAnswerJumpBarElement,
  answerList: onlineInstantCoopAnswerListElement,
  unknownButton: onlineInstantCoopUnknownButtonElement,
  idleNotice: onlineInstantCoopIdleNoticeElement,
  waitingNotice: onlineInstantCoopWaitingNoticeElement,
  answerStatusList: onlineInstantCoopAnswerStatusListElement,
  revealSection: onlineInstantCoopRevealSectionElement,
  revealOutcomeBadge: onlineInstantCoopRevealOutcomeBadgeElement,
  revealCorrectSong: onlineInstantCoopRevealCorrectSongElement,
  revealTeamAnswer: onlineInstantCoopRevealTeamAnswerElement,
  revealTieBreakNotice: onlineInstantCoopRevealTieBreakNoticeElement,
  revealDecisionReason: onlineInstantCoopRevealDecisionReasonElement,
  revealVoteList: onlineInstantCoopRevealVoteListElement,
  resultHomeLink: onlineInstantCoopResultHomeLinkElement,
  resultHostActions: onlineInstantCoopResultHostActionsElement,
  resultGuestActions: onlineInstantCoopResultGuestActionsElement,
  resultLeaveButton: onlineInstantCoopResultLeaveButtonElement,
  resultCorrectCount: onlineInstantCoopResultCorrectCountElement,
  resultMvpNames: onlineInstantCoopResultMvpNamesElement,
  resultMvpDetail: onlineInstantCoopResultMvpDetailElement,
  resultAudioFailureNotice: onlineInstantCoopResultAudioFailureNoticeElement,
  resultNormalContainer: onlineInstantCoopResultNormalElement,
  resultMemberList: onlineInstantCoopResultMemberListElement,
  resultQuestionBreakdownSection: onlineInstantCoopResultQuestionBreakdownSectionElement,
  resultQuestionBreakdown: onlineInstantCoopResultQuestionBreakdownElement,
  resultRematchButton: onlineInstantCoopResultRematchButtonElement,
  resultRematchPanel: onlineInstantCoopResultRematchPanelElement,
  resultRematchPanelLead: onlineInstantCoopResultRematchPanelLeadElement,
  resultRematchPlayerList: onlineInstantCoopResultRematchPlayerListElement,
  resultRematchAllDoneNotice: onlineInstantCoopResultRematchAllDoneNoticeElement,
  resultRematchToggleButton: onlineInstantCoopResultRematchToggleButtonElement,
  resultReturnPanel: onlineInstantCoopResultReturnPanelElement,
  resultReturnStatusList: onlineInstantCoopResultReturnStatusListElement,
  resultReturnButton: onlineInstantCoopResultReturnButtonElement,
  onQuitDuringBattle: () => quitOnlineBattleDuringQuiz(),
  onLeaveResultToHome: () => leaveOnlineBattleRoomView(),
  onLeaveRoomCompletely: () => leaveOnlineBattleRoomCompletely(),
});

// オンライン対戦：出題する曲を選ぶ画面（2026-08-08新設）。イントロ対戦・ランダム再生対戦・
// 歌詞クイズ対戦の3つが、js/onlineBattleScreen.js・js/onlineLyricsQuizBattleScreen.js経由で
// この1つの画面を共有する（同じ機能を3回別々に実装しない、という本人の指示どおり）。
initOnlineBattleSongPicker({
  navigateTo: navigateBattleScreen,
  backButton: onlineBattleSongPickerBackButtonElement,
  selectedCountValue: onlineBattleSongPickerSelectedCountValueElement,
  liveSummary: onlineBattleSongPickerLiveSummaryElement,
  selectAllButton: onlineBattleSongPickerSelectAllButtonElement,
  deselectAllButton: onlineBattleSongPickerDeselectAllButtonElement,
  searchInput: onlineBattleSongPickerSearchInputElement,
  searchClearButton: onlineBattleSongPickerSearchClearButtonElement,
  selectedOnlyCheckbox: onlineBattleSongPickerSelectedOnlyCheckboxElement,
  groupsContainer: onlineBattleSongPickerGroupsElement,
  noResultsNotice: onlineBattleSongPickerNoResultsNoticeElement,
  minNotice: onlineBattleSongPickerMinNoticeElement,
  confirmButton: onlineBattleSongPickerConfirmButtonElement,
  stickyBar: onlineBattleSongPickerStickyBarElement,
  reviewPanel: onlineBattleSongPickerReviewPanelElement,
  reviewChips: onlineBattleSongPickerReviewChipsElement,
  stickyToggle: onlineBattleSongPickerStickyToggleElement,
  stickyCountValue: onlineBattleSongPickerStickyCountValueElement,
  stickyConfirmButton: onlineBattleSongPickerStickyConfirmButtonElement,
});

// オンライン対戦：「出題する曲」をプレイリストから選ぶモーダル（2026-08-27新設）。
// こちらもイントロ対戦・ランダム再生対戦・歌詞クイズ対戦の3つで共通利用する。
initOnlineBattlePlaylistPicker({
  overlay: onlineBattlePlaylistPickerModalElement,
  closeButton: onlineBattlePlaylistPickerCloseButtonElement,
  listContainer: onlineBattlePlaylistPickerListElement,
  emptyNotice: onlineBattlePlaylistPickerEmptyNoticeElement,
});

// オンライン対戦：「お気に入り／プレイリストから選ぶ」の確認モーダル（2026-08-28新設）。
// こちらも3対戦モード共通利用する。
initOnlineBattleSongListConfirmModal({
  overlay: onlineBattleSongListConfirmModalElement,
  closeButton: onlineBattleSongListConfirmCloseButtonElement,
  title: onlineBattleSongListConfirmTitleElement,
  subtitle: onlineBattleSongListConfirmSubtitleElement,
  list: onlineBattleSongListConfirmListElement,
  emptyNotice: onlineBattleSongListConfirmEmptyNoticeElement,
  addMoreButton: onlineBattleSongListConfirmAddMoreButtonElement,
  confirmButton: onlineBattleSongListConfirmConfirmButtonElement,
});

// 対戦コードの設定から、実際にクイズを組み立てて開始する。既存のbeginTimeAttackQuiz()と
// 全く同じ考え方（問題を組み立てる→実行中の記録をリセット→gameStateに反映→描画→画面遷移）。
// startTimeAttackRun()をそのまま再利用しているのは、対戦モードもタイムアタックと全く同じ
// 「ノーマル/ハード/LOVE連チャンのテンポ良い進行ルール」を使うため（handleBattleChoiceClick参照）。
function beginLocalBattlePlay(config) {
  const questions = buildBattleQuestions(config);
  startTimeAttackRun(config.rule, config.questionCountValue, config.categoryFilterValue);
  startLocalBattleQuiz(questions, config.questionCountValue, config.categoryFilterValue);
  showScreen("quiz");
  renderQuestion();
}

// 次の問題があれば表示し、なければ対戦の結果集計画面へ進む。
// 既存のgoToNextQuestionOrResult()と同じ構造だが、行き先が対戦専用の画面である点だけが違う。
function goToNextBattleQuestionOrResult() {
  const hasMoreQuestions = advanceToNextQuestion();
  if (hasMoreQuestions) {
    renderQuestion();
    return;
  }
  finishBattlePlay();
}

// 対戦の出題が終わった（全問終了、またはLOVE連チャンで1回間違えた）ときに呼ばれる。
// タイムアタックのrenderTimeAttackResult()と違い、自己ベスト・履歴への保存は一切行わない
// （対戦の記録は結果コード・結果集計画面だけで完結する、完全に別の保存領域のため）。
function finishBattlePlay() {
  const stats = getCurrentTimeAttackStats();
  startBattleResultCollection(stats);
  showScreen("battleResultCollect");
}

// ===== オンライン対戦（Firebase）Step3：実際の出題進行 =====
// 出題・回答の進め方自体は、ローカル対戦・タイムアタックと完全に共通（handleTimedChoiceClick）。
// 違うのは、進捗・結果をFirebase（js/onlineBattle.js経由）へ送る点と、行き先が
// オンライン対戦専用の待機画面・結果画面になる点だけ。

let onlineBattleGameMode = null; // 今の試合のgameMode（結果オブジェクトの組み立てに使うためだけ）

// 【2026-08-08新設・Phase4】オンライン対戦「ランダム再生クイズ」用の再生コンテキスト。
// 試合開始（beginOnlineBattlePlay）のタイミングで1回だけ確定し、試合中は書き換えない。
// gameModeのplaybackTypeが"randomPosition"（＝ランダム再生系のモード）でない試合中はnullのまま。
// 再戦・再接続時もこの関数が呼ばれ直すたびに新しい試合の値へ丸ごと差し替わるため、
// 古い試合のseed・matchIdをrenderQuestion()が参照し続ける事故を防ぐ（本人の指摘どおり）。
// 「前の試合の音が混ざらないこと」自体の保証は、これとは別にjs/audio.jsの世代番号・
// stopAudio()の仕組みが担う（詳細はHANDOFF.md参照）。
let onlineRandomPlaybackContext = null; // { seed, matchId } | null

// 【2026-09-12新設・本人指示：共有クイズエンジンの音源再生失敗対策】タイムアタック・
// ランダム再生・アウトロクイズのオンライン対戦で使う、音源再生失敗の検知用カウンタ。
let onlineBattleSlotFailureCount = 0; // 今の問題スロットで何回再生に失敗したか（問題が進むたびに0へ戻す）
// 【2026-11-XX改訂・実機バグ調査：アウトロ対戦の同期崩れ】以前は「元の曲＋差し替え2回」の
// 意味でこの回数だったが、差し替え自体を廃止した（下のhandleOnlineBattleAudioFailure()の
// コメント参照）ため、今は純粋に「同じ曲を最大何回再試行するか」の回数。
const ONLINE_BATTLE_MAX_SLOT_PLAYBACK_ATTEMPTS = 3;
// 【2026-11-XX追加・実機バグ調査：イントロ対戦だけ開始直後に音源トラブルになる不具合】
// 本人の実機ログ（音源診断ログ）を解析した結果、audioElement.onerror（js/audio.jsの
// playSongIntro/playSongFromRandomPosition内）が発火すると、js/audio.js側のattemptPlay()
// 自身が持つ300ms/600ms間隔のリトライ（PLAY_RETRY_WAIT_MS_LIST）を一切経由せず、
// ほぼ即座にこのhandleOnlineBattleAudioFailure()へ失敗が伝わっていたことが分かった。
// さらにここでの再試行（renderQuestion()の再呼び出し）自体にも遅延が無かったため、
// 3回まで許容しているはずのリトライが、実機ログでは合計300ms未満で使い切られていた
// （＝iOS側の一時的な状態が回復する時間を一切与えられていなかった）。
// attemptPlay()側の設計思想（本番音源の再生失敗は、間隔を空けて回復を待ってから
// 再試行する）と、この最上位のリトライだけが歩調を合わせていなかったのが実質的な原因。
// js/audio.jsのPLAY_RETRY_WAIT_MS_LIST=[300,600]と全く同じ間隔（1回目の再試行前は300ms、
// 2回目の再試行前は600ms）にすることで、「再試行のたびに少し長く待つ」という
// attemptPlay()側の設計思想までそのまま踏襲する。
const ONLINE_BATTLE_AUDIO_RETRY_DELAY_MS_LIST = [300, 600];

// js/onlineBattleScreen.jsが、開始確認（status:playing検知）のタイミングで呼ぶ。
// questionsは同じseed・settingsからjs/battleModes/index.js経由で組み立て済みのもの。
function beginOnlineBattlePlay(questions, room) {
  onlineBattleGameMode = room.gameMode;
  onlineRandomPlaybackContext =
    getPlaybackType(room.gameMode) === "randomPosition"
      ? { seed: room.seed, matchId: room.activeMatchId }
      : null;
  // 【2026-09-12追加→2026-11-XX改訂】questionsには出題数ぶんの本番の曲に続けて予備の曲
  // （isReserve:true）が入っている場合があるが（js/onlineBattleScreen.jsの
  // enterOnlineBattlePlay()参照）、この予備曲はもう使わない（音源再生失敗時は曲を差し替えず
  // 試合全体を無効化する設計にしたため。下のhandleOnlineBattleAudioFailure()参照）。
  // gameState.questionsには引き続き本番の曲だけを渡す（既存の進捗表示・終了判定を
  // 一切変えないため）。
  const realQuestions = questions.filter((question) => !question.isReserve);
  onlineBattleSlotFailureCount = 0;
  onlineBattleMatchIdForResume = room.activeMatchId ?? null;
  startTimeAttackRun(room.settings.rule, room.settings.questionCountValue, room.settings.categoryFilterValue);
  startOnlineBattleQuiz(realQuestions, room.settings.questionCountValue, room.settings.categoryFilterValue);
  // 【2026-12-15 v450 games係】同じ試合の途中でアプリを閉じて戻った・再読み込みしたときは、第1問からやり直さず、
  // 終えた問題のタイム・ミスを残したまま続きの問題から再開する（js/onlineBattleResume.js。やり直しで
  // タイムを計り直せる有利をなくす）。
  // 途中だった問題は、閉じる前にその問題で使った時間（上限あり）とミスを足したまま出し直す（レビュー M2）。
  const resume = decideOnlineBattleResume({
    snapshot: loadOnlineBattleResumeSnapshot(),
    matchId: onlineBattleMatchIdForResume,
    totalQuestions: realQuestions.length,
    nowMs: Date.now(),
  });
  if (resume.resume) {
    restoreTimeAttackRunProgress({ ...resume.stats, currentQuestion: resume.currentQuestion });
    if (resume.runEnded) {
      // 全問を終えていた・LOVE連チャンで脱落していた：続きは始めず、そのときの記録で結果を送る。
      finishOnlineBattlePlay();
      return;
    }
    gameState.currentIndex = resume.nextIndex;
  }
  showScreen("quiz");
  renderQuestion();
}

// 続きから再開するための記録に使う、今遊んでいるオンライン対戦の試合ID（beginOnlineBattlePlay() で決まる）。
let onlineBattleMatchIdForResume = null;
// 今の問題が始まった時刻（端末の時計 Date.now()。閉じて戻ったときに、その問題で使った時間を出すために残す）。
let onlineBattleQuestionStartedAtWallMs = null;

// 【2026-12-15 v450 レビュー M2】オンライン対戦（イントロ・ランダム再生・アウトロ）の続きの記録を、今の状態で保存する。
// 問題が始まったとき・ノーマルで間違えたとき・1問を確定したとき・次の問題へ進んだときに呼ぶ。
// 問題の途中なら「始まった時刻・その問題のミス・押した曲・前に閉じたときから引き継いだ時間」も残す。
// オンライン対戦以外では何もしない。
function saveOnlineBattleResumeProgress() {
  if (gameState.playMode !== "onlineBattle" || !onlineBattleMatchIdForResume) return;
  const stats = getCurrentTimeAttackStats();
  const nextIndex = stats.perQuestionResults.length;
  const isInQuestion = !gameState.isAnswered && nextIndex === gameState.currentIndex;
  const questionProgress = getCurrentTimeAttackQuestionProgress();
  saveOnlineBattleResumeSnapshot(
    buildOnlineBattleResumeSnapshot({
      matchId: onlineBattleMatchIdForResume,
      nextIndex,
      stats,
      inProgress:
        isInQuestion && onlineBattleQuestionStartedAtWallMs !== null
          ? { startedAtWallMs: onlineBattleQuestionStartedAtWallMs, ...questionProgress }
          : null,
    })
  );
}

// 【2026-09-12新設→2026-11-XX全面改訂・実機バグ調査：アウトロ対戦の同期崩れ】タイムアタック・
// ランダム再生・アウトロクイズのオンライン対戦で、音源の再生に失敗したときに呼ばれる。
// questionIndexは、この再生を試みた時点のgameState.currentIndexを呼び出し元がクロージャで
// 渡す。ユーザーが既に回答して次の問題へ進んだ後に遅れて届いた失敗report（audio.jsの
// リトライは非同期のため起こりうる）を無視するためのガード。
//
// 【2026-11-XX改訂の理由：実機2台テストで判明した重大な同期崩れ】以前はここで「予備曲へ
// ローカルだけで差し替えて続行する」処理をしていたが、この差し替えはFirebaseへ一切
// 通知されないため、音源再生に失敗した端末だけが他の端末と異なる曲・選択肢を見る
// （同じ第1問なのに全く別の曲が出題される）という重大な不具合を引き起こしていた。
// このファイル上部のhandleOnlineBattleAudioTroubleButtonClick()（「音が出ない」ボタン、
// 手動申告）は、本人の明確な指示により既に「試合全体を無効試合にし、勝敗を付けず、
// 参加者全員分の記録を一切残さず、全員を安全にロビーへ戻す」設計（js/onlineBattle.jsの
// reportMatchInvalidatedDueToAudioTrouble()参照）に作り直されている。理由は「早さが
// 勝敗・記録に直結するこの3モードでは、誰か1人でも本当に音が出なかった時点で試合全体の
// 公平性が既に失われている」ため。この自動検知パス（handleOnlineBattleAudioFailure）
// だけが、この本人指示より前の「ローカルだけで差し替えて何とか続行する」設計のまま
// 取り残されていたのが今回の実機不具合の根本原因。
// 【新しい設計】同じ曲のままONLINE_BATTLE_MAX_SLOT_PLAYBACK_ATTEMPTS回までは、通信の
// 一時的な乱れ等からの回復を期待してローカルで再試行する（曲を差し替えないため、
// この再試行自体は他の端末との同期に一切影響しない）。それでも再生できない場合は、
// 曲を差し替えて独自に続行するのではなく、手動の「音が出ない」ボタンと全く同じ
// abortOnlineBattleMatchDueToAudioTrouble()を呼び、試合全体を安全に無効化する
// （予備曲プール自体・buildQuestionsForMode()側の生成ロジックは変更していない。
// 単にこの関数が予備曲を消費しなくなっただけ）。
function handleOnlineBattleAudioFailure(questionIndex, message) {
  if (gameState.playMode !== "onlineBattle" || questionIndex !== gameState.currentIndex || gameState.isAnswered) {
    return;
  }

  onlineBattleSlotFailureCount += 1;
  recordAudioDiagnostic("[ONLINE_BATTLE_AUDIO_FAILURE] 音源再生失敗", {
    questionIndex,
    attemptCount: onlineBattleSlotFailureCount,
    willAbortMatch: onlineBattleSlotFailureCount >= ONLINE_BATTLE_MAX_SLOT_PLAYBACK_ATTEMPTS,
    message,
  });
  if (onlineBattleSlotFailureCount >= ONLINE_BATTLE_MAX_SLOT_PLAYBACK_ATTEMPTS) {
    // 【2026-12-17 v457 battle6】申告できる立場でなければ（ふつうは起きない。今の問題に答えていない
    // ことは上で確かめている）、試合を無効にせず、再試行もしない。
    if (!canReportOnlineBattleAudioTroubleNow()) return;
    // 手動の「🔇 音が出ない」ボタン（handleOnlineBattleAudioTroubleButtonClick()）と
    // 全く同じ後始末の手順で試合全体を無効化する。message引数は診断用の内部情報
    // （audio.js側のエラー文言）のため、ユーザー向けの案内文はここで統一する。
    clearPendingTimeAttackAdvance();
    stopTimer();
    stopAudio();
    resetGameState();
    abortOnlineBattleMatchDueToAudioTrouble();
    return;
  }
  // 同じ曲のまま再試行する（曲を差し替えないため、他の端末との同期は崩れない）。
  // 【2026-11-XX改訂・実機バグ調査】即座に再試行せず、js/audio.jsのattemptPlay()自身の
  // リトライ間隔（PLAY_RETRY_WAIT_MS_LIST=[300,600]）と歩調を合わせて短い間隔を空ける
  // （1回目の失敗後は300ms、2回目の失敗後は600ms）。この間に正解して次の問題へ進んだ・
  // 画面を離れた等でquestionIndexがずれていた場合は再試行を行わない
  // （scheduleTimeAttackAdvance()は「タイトルへ」等の中断で呼ばれる
  // clearPendingTimeAttackAdvance()により、遷移時に確実に取り消される）。
  const retryDelayMs =
    ONLINE_BATTLE_AUDIO_RETRY_DELAY_MS_LIST[onlineBattleSlotFailureCount - 1] ??
    ONLINE_BATTLE_AUDIO_RETRY_DELAY_MS_LIST[ONLINE_BATTLE_AUDIO_RETRY_DELAY_MS_LIST.length - 1];
  scheduleTimeAttackAdvance(() => {
    if (gameState.playMode !== "onlineBattle" || questionIndex !== gameState.currentIndex || gameState.isAnswered) {
      return;
    }
    renderQuestion();
  }, retryDelayMs);
}

// デバッグ用ログ（固定durationと実際の音源長がズレてクランプが発生した場合のみ）を
// 出すかどうか。通常のプレイでは表示しない。複数端末での同期テスト時だけ、
// ブラウザのコンソールで以下を実行してから再読み込みすると有効になる：
//   localStorage.setItem("equalLoveIntroQuiz.debugRandomPlayback", "1")
function isRandomPlaybackDebugLoggingEnabled() {
  try {
    return localStorage.getItem("equalLoveIntroQuiz.debugRandomPlayback") === "1";
  } catch {
    return false;
  }
}

function handleOnlineBattleChoiceClick(selectedChoice) {
  // 【2026-09-13追加・本人指示：一瞬バトルで実機再生失敗が再発（原因調査）】タイムアタック・
  // ランダム再生・アウトロクイズのオンライン対戦も、次の問題の音源再生はすべて
  // setTimeout経由（handleTimedChoiceClick()のscheduleTimeAttackAdvance）でしか
  // 呼ばれない。選択肢を選ぶタップは対戦中に毎問必ず起きる本物のユーザー操作のため、
  // ここでunlockを試みておく（js/onlineInstantBattleScreen.jsのhandleAnswerSelected()と
  // 同じ理由）。
  attemptSilentUnlock();
  handleTimedChoiceClick(selectedChoice, {
    onAdvance: goToNextOnlineBattleQuestionOrFinish,
    onRunEnd: finishOnlineBattlePlay,
  });
}

// 1問終える（正解して次へ進む、またはハードルールで1回answeredした）たびに呼ばれる。
// 今の問題（currentIndex）が完了した、という進捗をFirebaseへ一方向に報告してから、
// 次の問題があれば進み、無ければ結果送信へ進む。
// 【本人の要望どおりの基準】ノーマルの不正解選び直し（handleTimedChoiceClick内でisAnswered
// をtrueにせず即return する分岐）ではこの関数自体が呼ばれないため、answeredCountは
// 増えない。正解して次へ進んだ時点、またはハードで1回answeredした時点（正解・不正解を
// 問わず、この関数を必ず通る）でだけ増える。
function goToNextOnlineBattleQuestionOrFinish() {
  reportOnlineBattleProgress(gameState.currentIndex + 1);
  const hasMoreQuestions = advanceToNextQuestion();
  if (hasMoreQuestions) {
    // 【2026-12-15 v450】1問終えるたびに、この端末に続きの記録を残す（アプリを閉じて戻ったときに使う）。
    saveOnlineBattleResumeProgress();
  }
  if (hasMoreQuestions) {
    // 【2026-09-12追加】音源再生失敗のカウントは「同じ問題スロットで何回失敗したか」を
    // 数えるものなので、次の問題へ進むたびに0へ戻す。
    onlineBattleSlotFailureCount = 0;
    renderQuestion();
    return;
  }
  finishOnlineBattlePlay();
}

// 全問終了、またはLOVE連チャンで脱落が確定したときに呼ばれる。自分の結果
// （js/battleModes/配下のcreateResult()の戻り値）を組み立て、js/onlineBattleScreen.js
// （Firebaseへの送信・待機画面への遷移）に渡す。タイムアタック・ローカル対戦と違い、
// 自己ベスト・プレイ履歴への保存は一切行わない（対戦の記録はFirebase上のresultsだけで完結する）。
function finishOnlineBattlePlay() {
  const stats = getCurrentTimeAttackStats();
  const reachedQuestionNumber = stats.perQuestionResults.length;
  // 【2026-09-12追加・本人指示：結果画面の問題別結果アコーディオンを完成させる】
  // 自分がこの対戦で実際に辿った問題ごとの記録（perQuestionResults、既存のタイムアタック
  // 履歴詳細と同じデータ）を、結果画面・オンラインプレイ履歴向けに軽量な形へ絞り込んで
  // 一緒に提出する。「選んだ曲」は押した順の最後（＝その問題が確定した選択）だけを残す
  // （途中で何度か外した履歴自体はcorrectAnswer比較には不要なため）。
  const perQuestionSnapshot = stats.perQuestionResults.map((entry) => ({
    correctSongTitle: entry.correctAnswer,
    selectedAnswers: entry.selectedAnswers,
    missCount: entry.missCountThisQuestion,
    isCorrect: entry.isCorrect,
  }));
  const result = calculateBattleResult(onlineBattleGameMode, {
    correctCount: stats.correctCount,
    missCount: stats.missCount,
    totalElapsedMs: stats.totalElapsedMs,
    completed: !stats.runFailed,
    reachedQuestionNumber,
    perQuestionSnapshot,
  });
  finishOnlineBattleMatch(result, reachedQuestionNumber);
}

// カテゴリの選択肢に添える対象曲数は、ゲームの状態と関係なく最初に1回だけ計算すればよい。
updateCategoryCountHints();

// ホーム画面「収録曲一覧」タイルの「全◯曲から探す」を、songs.jsの実際の登録曲数から
// 表示する（2026-08-29新設）。以前は"全82曲"のようにHTMLへ固定で書いており、新曲追加の
// たびに手で書き換える必要があった。SONGSは起動時に確定した静的配列（データパックの
// 読み込みでは曲そのものは増えない）のため、起動時に1回セットすれば十分。
if (songlistTileDescElement) {
  songlistTileDescElement.textContent = `全${SONGS.length}曲から探す`;
}

// 追加データパック（新曲の音源・歌詞・コールデータをまとめて読み込む機能、2026-08-26新設）。
// 解析・保存の実処理はjs/dataPackImport.jsに任せ、ここでは結果を見て画面表示を更新するだけ
// （既存の音源・歌詞・コールの各インポートUIと同じ役割分担）。
function resetDataPackImportStatus() {
  dataPackImportStatusElement.textContent = "パックのファイル一式（manifest.jsonを含む）、またはそれをまとめたZIPファイルを選んでください";
}
resetDataPackImportStatus();

// 「追加データパックを読み込む」ボタン（実体は隠したinput[type=file]）でファイルが
// 選ばれたときの処理。パックの中身の解析（マニフェスト・音源・歌詞・コールの仕分けと検証）は
// analyzeDataPack()に任せ、問題なければimportAnalyzedDataPack()で実際に保存する。
// マニフェストが見つからない・壊れているなど、パックとして成立しない場合は
// 一切保存を行わずエラーを表示する（本人指示：不正なパックを読み込んでも既存データが壊れない）。
// 【2026-10-29追加】ZIP を何個かまとめて選んだとき（分けて配ったパックなど）は、1個ずつ順番に読み込み、結果をまとめて出す。
// ファイル名に .zip が無くても、中身が ZIP なら ZIP として扱う（iPhone で受け取ったファイル向け）
dataPackImportInputElement.addEventListener("change", async () => {
  const picked = [...dataPackImportInputElement.files];
  if (picked.length === 0) return;
  const zipFlags = await Promise.all(picked.map((file) => looksLikeZipFile(file)));
  const zips = picked.filter((_, index) => zipFlags[index]);
  if (zips.length >= 2) {
    const texts = [];
    for (const [index, zip] of zips.entries()) {
      dataPackImportStatusElement.textContent = `パックを読み込んでいます…（${index + 1}／${zips.length}）`;
      await importDataPackSelection([zip], { isZip: true });
      texts.push(`【${index + 1}／${zips.length}：${zip.name}】\n${dataPackImportResultElement.textContent}`);
    }
    resetDataPackImportStatus();
    dataPackImportResultElement.hidden = false;
    dataPackImportResultElement.textContent = texts.join("\n\n");
    dataPackImportInputElement.value = "";
    return;
  }
  await importDataPackSelection(picked, { isZip: picked.length === 1 && zipFlags[0] });
});

async function importDataPackSelection(selectedFiles, { isZip = false } = {}) {
  let files = [...selectedFiles];
  if (files.length === 0) return;

  dataPackImportResultElement.hidden = true;
  dataPackImportStatusElement.textContent = "パックを確認しています…";

  // ZIP1個にまとめて配布されたパック（2026-08-27新設）にも対応する。選ばれたファイルが
  // ちょうど1個で、それがZIPファイルだった場合だけ展開し、中身のFile[]を以降の解析へ渡す。
  // 従来どおりの複数ファイル選択（manifest.json＋mp3…を直接選ぶ方式）は、この分岐を
  // 一切通らないため、既存の動作に影響しない。
  if (files.length === 1 && (isZip || isZipFile(files[0]))) {
    try {
      files = await extractZipToFiles(files[0]);
    } catch (error) {
      dataPackImportInputElement.value = "";
      resetDataPackImportStatus();
      dataPackImportResultElement.hidden = false;
      dataPackImportResultElement.textContent = `ZIPの展開に失敗しました: ${error.message}`;
      return;
    }
  }

  const analyzed = await analyzeDataPack(files);
  if (!analyzed.ok) {
    dataPackImportInputElement.value = "";
    resetDataPackImportStatus();
    dataPackImportResultElement.hidden = false;
    dataPackImportResultElement.textContent = `読み込めませんでした: ${analyzed.fileError}`;
    return;
  }

  // 【QAで発見・修正：2026-09-07】importAnalyzedDataPack()自体は内部の各ループを
  // 1件ずつ独立させたが、念のため呼び出し側にも防御を入れておく（js/audioStorage.jsの
  // importAudioFiles()呼び出し側と同じ理由）。
  let result;
  try {
    result = await importAnalyzedDataPack(analyzed);
  } catch (error) {
    console.warn("データパックの取り込み処理自体に失敗しました", error);
    dataPackImportInputElement.value = "";
    resetDataPackImportStatus();
    dataPackImportResultElement.hidden = false;
    dataPackImportResultElement.textContent = "データパックの取り込みに失敗しました。もう一度お試しください。";
    return;
  }

  // 【2026-09-05新設・本人指示：オンラインロビー内でのデータパック追加インポート対応】
  // データパックは歌詞データを含みうるため、js/main.jsの直接インポート経路と同じく、
  // オンライン歌詞クイズのロビーを表示中であれば今のカテゴリ条件のまま読み込み済み
  // 曲数を再チェック・再描画する（無関係な場合は何もしない安全なno-op）。
  await recheckLyricsCoverageAfterImport();
  refreshSharedDataStatusAndSync(); // 【2026-10-29】公開プロフィールのデータの曲数も数え直して次の同期に乗せる

  // 新しく保護すべきデータ（音源等）が増えた直後のタイミングで、改めて永続ストレージを要求する
  // （音源インポート時と同じ理由。js/main.jsの「音源を読み込む」ハンドラ参照）。
  requestPersistentStorage();

  // packKind（本人指示：全曲パック/追加パック/修正版パックを同じ仕組みで扱う）は表示文言の
  // 出し分けだけに使う。省略時（後方互換）はincremental扱いにし、これまでどおり
  // 「読み込みました」と表示する。
  const isFullPack = analyzed.manifest.packKind === PACK_KIND.FULL;
  const isCorrectionPack = analyzed.manifest.packKind === PACK_KIND.CORRECTION;

  const lines = [];
  lines.push(
    isFullPack
      ? `「${analyzed.manifest.packLabel}」でセットアップしました`
      : isCorrectionPack
        ? `「${analyzed.manifest.packLabel}」を読み込みました（修正版データ）`
        : `「${analyzed.manifest.packLabel}」を読み込みました`
  );

  // 【2026-08-29新設】correctedXxxSongIds（正式な修正版として上書きされたID、savedXxxSongIdsの
  // 部分集合）を「新規追加」と別立てで表示する（本人指示：単なる新曲追加と、既存データの
  // 修正版への更新を、画面上ではっきり区別したい）。
  const correctedSongIds = [
    ...result.correctedAudioSongIds,
    ...result.correctedLyricsSongIds,
    ...result.correctedCallSongIds,
  ];
  const totalCorrected = correctedSongIds.length + result.correctedCallGuideIds.length;

  // 「新規追加」は、修正版として上書きされた分を二重計上しないよう、saved件数から
  // corrected件数を差し引く（correctedはsavedの部分集合のため）。
  const genuinelyNewCounts = {
    audio: result.savedAudioSongIds.length - result.correctedAudioSongIds.length,
    lyrics: result.savedLyricsSongIds.length - result.correctedLyricsSongIds.length,
    calls: result.savedCallSongIds.length - result.correctedCallSongIds.length,
    callGuides: result.savedCallGuideIds.length - result.correctedCallGuideIds.length,
  };
  const totalGenuinelyNew =
    genuinelyNewCounts.audio + genuinelyNewCounts.lyrics + genuinelyNewCounts.calls + genuinelyNewCounts.callGuides;

  if (totalGenuinelyNew > 0) {
    const addedParts = [
      `音源${genuinelyNewCounts.audio}曲`,
      `歌詞${genuinelyNewCounts.lyrics}曲`,
      `コール${genuinelyNewCounts.calls}曲`,
    ];
    if (genuinelyNewCounts.callGuides > 0) {
      addedParts.push(`コールガイド${genuinelyNewCounts.callGuides}件`);
    }
    lines.push(`新規追加：${addedParts.join("・")}`);
  }

  if (totalCorrected > 0) {
    const correctedParts = [];
    if (result.correctedAudioSongIds.length > 0) correctedParts.push(`音源${result.correctedAudioSongIds.length}曲`);
    if (result.correctedLyricsSongIds.length > 0) correctedParts.push(`歌詞${result.correctedLyricsSongIds.length}曲`);
    if (result.correctedCallSongIds.length > 0) correctedParts.push(`コール${result.correctedCallSongIds.length}曲`);
    if (result.correctedCallGuideIds.length > 0) correctedParts.push(`コールガイド${result.correctedCallGuideIds.length}件`);
    lines.push(`修正版に更新：${correctedParts.join("・")}`);
    if (correctedSongIds.length > 0 && correctedSongIds.length <= 5) {
      const uniqueCorrectedTitles = [...new Set(correctedSongIds)].map(findSongTitle);
      lines.push(`「${uniqueCorrectedTitles.join("」「")}」を最新版に更新しました`);
    }
    lines.push("その他の既存データは変更していません");
  }

  if (totalGenuinelyNew === 0 && totalCorrected === 0) {
    lines.push(`新規追加はありませんでした（この端末には既にすべて導入済みです）`);
  }

  const totalSkipped =
    result.skippedAudioSongIds.length +
    result.skippedLyricsSongIds.length +
    result.skippedCallSongIds.length +
    result.skippedCallGuideIds.length;
  if (totalSkipped > 0) {
    const skippedParts = [
      `音源${result.skippedAudioSongIds.length}曲`,
      `歌詞${result.skippedLyricsSongIds.length}曲`,
      `コール${result.skippedCallSongIds.length}曲`,
    ];
    if (result.skippedCallGuideIds.length > 0) {
      skippedParts.push(`コールガイド${result.skippedCallGuideIds.length}件`);
    }
    lines.push(`既に導入済みのためスキップ：${skippedParts.join("・")}`);
  }
  if (analyzed.manifestSongIdsNotCovered.length > 0) {
    lines.push(
      `※このパックに含まれていない曲があります（${analyzed.manifestSongIdsNotCovered.map(findSongTitle).join("、")}）`
    );
  }
  // 【2026-10-29追加】古いパックを読み込んでも、修正済みの歌詞を古い版へ戻さない（js/data/lyricsSupersededVersions.js）
  if ((result.olderLyricsSongIds ?? []).length > 0) {
    lines.push(`この端末の歌詞の方が新しいため、古い版で上書きしなかった曲：「${result.olderLyricsSongIds.map(findSongTitle).join("」「")}」`);
  }
  // 【v451 photo】音源の保存の失敗も出す（前は数えていなかった）。容量不足なら理由も
  if ((result.audioFailedFileNames ?? []).length > 0) {
    lines.push(`音源の保存に失敗したファイル：${result.audioFailedFileNames.length}件`);
  }
  // 容量不足で止めたので、まだ試していない音源（失敗とは分けて数える）
  if ((result.audioNotTriedFileNames ?? []).length > 0) {
    lines.push(`音源のまだ読み込んでいないファイル：${result.audioNotTriedFileNames.length}件`);
  }
  if (result.storageFull) lines.push(STORAGE_FULL_TEXT);
  if (result.lyricsFailures.length > 0) {
    lines.push(`歌詞の保存に失敗したファイル：${result.lyricsFailures.length}件`);
  }
  if (result.callFailures.length > 0) {
    lines.push(`コールデータの保存に失敗した曲：${result.callFailures.length}件`);
  }
  if (result.callGuideFailures.length > 0) {
    lines.push(`コールガイドの保存に失敗した項目：${result.callGuideFailures.length}件`);
  }

  dataPackImportResultElement.hidden = false;
  dataPackImportResultElement.textContent = lines.join("\n");

  // 同じファイル一式をもう一度選んでも change イベントが発火するように、選択状態をリセットする
  dataPackImportInputElement.value = "";
  resetDataPackImportStatus();

  // パックには音源・歌詞・コール・コールガイドが混在するため、4種類すべての状況表示・
  // 出題数の案内をまとめて更新する（本人指示・D：新しく増えた曲がすぐにクイズへ反映されるように）。
  await updateAudioImportStatus();
  await updateLyricsImportStatus();
  await updateCallImportStatus();
  await updateCallGuideImportStatus();
  await updateQuestionCountNotice();

  // 新曲追加のお知らせバナーが表示中で、かつ今回のインポートで対象曲の音源が揃った場合は、
  // ボタンを押さなくても自動的に閉じる（本人指示・項目8）。
  await recheckNewSingleAnnouncementAfterImport(newSingleAnnouncementElements);
}

// 音源の読み込み状況（IndexedDBに何曲保存済みか）を表示に反映する。
// SONGSの曲数と突き合わせ、未読み込みの曲があれば件数を案内する。
async function updateAudioImportStatus() {
  const importedSongIds = await getImportedSongIds();
  const importedSet = new Set(importedSongIds);
  const missingCount = SONGS.filter((song) => !importedSet.has(song.id)).length;

  audioImportStatusElement.textContent =
    missingCount === 0
      ? `音源：全${SONGS.length}曲 読み込み済み`
      : `音源：${SONGS.length - missingCount}/${SONGS.length}曲 読み込み済み（${missingCount}曲未読み込み）`;
}

// 「音源を読み込む」ボタン（実体は隠したinput[type=file]）でファイルが選ばれたときの処理。
// 選んだファイルのうちファイル名がsongsのidと一致するものだけをIndexedDBに保存する。
// 一部の曲だけを選んでも、選んだ分だけが追加・上書きされる（差分インポート。js/audioStorage.js参照）。
audioImportInputElement.addEventListener("change", async () => {
  const files = [...audioImportInputElement.files];
  if (files.length === 0) return;

  // 【QAで発見・修正：2026-09-07】以前はimportAudioFiles()自体が例外を投げた場合
  // （IndexedDBを開けない等）、この関数もtry/catch無しで呼んでいたため、結果表示の
  // 更新もfile inputのリセットも一切行われない無言の失敗になっていた。
  let savedSongIds = [];
  let unmatchedFileNames = [];
  let failedFileNames = [];
  let storageFull = false; // 【v451 photo】容量不足で止めたか
  let notTriedFileNames = [];
  try {
    ({ savedSongIds, unmatchedFileNames, failedFileNames, storageFull = false, notTriedFileNames = [] } = await importAudioFiles(files));
  } catch (error) {
    console.warn("音源ファイルの読み込み処理自体に失敗しました", error);
    audioImportResultElement.hidden = false;
    audioImportResultElement.textContent = "音源の読み込みに失敗しました。もう一度お試しください。";
    audioImportInputElement.value = "";
    return;
  }

  // 音源を読み込んだタイミングは「保護してほしいデータが増えた瞬間」であり、ブラウザによっては
  // ユーザー操作の直後の方が永続ストレージの許可判定に有利なため、ここでも改めて要求する
  // （起動時にも1回要求済みだが、失敗していた場合の再挑戦を兼ねる。失敗しても無視して進む）。
  requestPersistentStorage();

  audioImportResultElement.hidden = false;
  const notices = [];
  if (unmatchedFileNames.length > 0) notices.push(`${unmatchedFileNames.length}件はファイル名が曲データと一致しませんでした`);
  if (failedFileNames.length > 0) notices.push(`${failedFileNames.length}件は保存に失敗しました`);
  if (notTriedFileNames.length > 0) notices.push(`${notTriedFileNames.length}件はまだ読み込んでいません`);
  audioImportResultElement.textContent =
    (notices.length > 0 ? `${savedSongIds.length}曲を読み込みました（${notices.join("・")}）` : `${savedSongIds.length}曲を読み込みました`) +
    (storageFull ? ` ${STORAGE_FULL_TEXT}` : ""); // 【v451 photo】容量不足の理由を出す

  // 同じファイルをもう一度選んでも change イベントが発火するように、選択状態をリセットする
  audioImportInputElement.value = "";
  await updateAudioImportStatus();
  // 音源を読み込んだ直後に、出題数の案内（対象曲数が音源読み込み済みの曲数に基づく）も
  // 最新の状態へ更新する（本人指示・2026-08-15：音源を入れたらすぐクイズにも反映されるように）。
  await updateQuestionCountNotice();
  refreshSharedDataStatusAndSync(); // 【2026-10-29】公開プロフィールのデータの曲数も数え直して次の同期に乗せる
});

updateAudioImportStatus();

// 音源・歌詞データをブラウザの「ベストエフォート」扱いのまま放置すると、端末の空き容量が
// 少なくなったときに自動で削除される場合がある。起動のたびに永続ストレージを要求しておく
// （対応していないブラウザでは何もしない。結果はプレイヤーモーダルの表示で確認できる）。
requestPersistentStorage();

// songIdから曲名を引く（見つからない場合はsongIdそのものを表示に使う）。
// 歌詞インポートの結果表示・警告確認パネルで、歌詞本文の代わりに曲名を示すために使う。
function findSongTitle(songId) {
  const song = SONGS.find((item) => item.id === songId);
  return song ? song.title : songId;
}

// 歌詞データの読み込み状況をスタート画面に反映する。
// 音源の「◯/81曲」という分母付きの表示とは違い、あえて分母を出さない。
// 歌詞データは当面すべての曲が揃う予定はないため、分母を出すと長期間「未完成」に
// 見えてしまうのを避けるための表現上の判断（本人と合意済み）。
async function updateLyricsImportStatus() {
  const importedSongIds = await getImportedLyricsSongIds();
  lyricsImportStatusElement.textContent =
    importedSongIds.length === 0
      ? "歌詞データ：未読み込み"
      : `歌詞データ：${importedSongIds.length}曲分 読み込み済み`;
}

// 警告があるファイルの一覧を確認パネルへ組み立てる。
// 歌詞本文（text）は一切表示せず、ファイル名・曲名・新規/更新・警告内容（行番号や秒数）だけを見せる。
// innerHTMLでの文字列組み立てはファイル名に含まれる文字によって崩れる可能性があるため、
// DOM APIで安全に組み立てる。
function renderLyricsWarningList(warningFiles) {
  lyricsWarningListElement.textContent = "";

  warningFiles.forEach((file) => {
    const details = document.createElement("details");
    details.className = "lyrics-warning-item";

    const summary = document.createElement("summary");
    const songTitle = findSongTitle(file.normalizedData.songId);
    const updateLabel = file.isUpdate ? "更新" : "新規";
    summary.textContent = `${file.fileName}｜${songTitle}（${updateLabel}）｜警告${file.warnings.length}件`;
    details.appendChild(summary);

    const warningListElement = document.createElement("ul");
    file.warnings.forEach((warningText) => {
      const item = document.createElement("li");
      item.textContent = warningText;
      warningListElement.appendChild(item);
    });
    details.appendChild(warningListElement);

    lyricsWarningListElement.appendChild(details);
  });
}

// 1回のファイル選択の中で、警告確認パネルの表示中〜結果表示までの間だけ必要になる一時的な状態。
// ファイルを選び直すたびに作り直すため、前回選択分が混ざることはない。
let pendingLyricsWarningFiles = [];
let pendingLyricsFailedFiles = [];
let pendingLyricsReadyTally = { newCount: 0, updateCount: 0 };

// 「問題なし／警告あり／エラー」の3行にまとめた最終結果を表示する。
function showLyricsImportResult({ readyTally, warningOutcome, failedFiles }) {
  const lines = [];

  lines.push(
    `問題なし：${readyTally.newCount + readyTally.updateCount}件保存（新規${readyTally.newCount}・更新${readyTally.updateCount}）`
  );

  if (warningOutcome.total > 0) {
    lines.push(
      warningOutcome.saved
        ? `警告あり：${warningOutcome.total}件保存（新規${warningOutcome.newCount}・更新${warningOutcome.updateCount}）`
        : `警告あり：${warningOutcome.total}件保存せず`
    );
  }

  if (failedFiles.length > 0) {
    lines.push(`エラー：${failedFiles.length}件保存失敗`);
    failedFiles.forEach((file) => {
      lines.push(`　- ${file.fileName}：${file.errors.join(" / ")}`);
    });
  }

  lyricsImportResultElement.hidden = false;
  lyricsImportResultElement.textContent = lines.join("\n");
}

// 「歌詞を読み込む」ボタン（実体は隠したinput[type=file]）でファイルが選ばれたときの処理。
// データの解析（読み取り・正規化・検証・重複songIdの確認）はjs/lyricsStorage.jsの
// analyzeLyricsFiles()に任せ、ここではその結果を見て「保存するかどうか」「どう表示するか」だけを扱う。
lyricsImportInputElement.addEventListener("change", async () => {
  const files = [...lyricsImportInputElement.files];
  if (files.length === 0) return;

  const { readyFiles, warningFiles, failedFiles } = await analyzeLyricsFiles(files);

  // 警告のないファイルは、確認を待たずにその場で保存する。
  let newCount = 0;
  let updateCount = 0;
  const collectedFailures = [...failedFiles];

  for (const file of readyFiles) {
    const result = await saveLyricsData(file.normalizedData);
    if (result.saved) {
      if (file.isUpdate) updateCount++;
      else newCount++;
    } else {
      collectedFailures.push({ fileName: file.fileName, errors: result.errors });
    }
  }

  await updateLyricsImportStatus();
  // 【2026-09-05新設・本人指示：オンラインロビー内での歌詞データ追加インポート対応】
  // オンライン歌詞クイズのロビーを表示中に歌詞データを追加インポートした場合、
  // 今のカテゴリ条件のまま読み込み済み曲数を再チェック・再描画する（無関係な画面を
  // 見ている場合は何もしない安全なno-op、js/onlineLyricsQuizBattleScreen.js参照）。
  await recheckLyricsCoverageAfterImport();
  refreshSharedDataStatusAndSync(); // 【2026-10-29】公開プロフィールのデータの曲数も数え直して次の同期に乗せる

  pendingLyricsReadyTally = { newCount, updateCount };
  pendingLyricsFailedFiles = collectedFailures;

  if (warningFiles.length > 0) {
    // 警告があるファイルは、1件ずつモーダルを出さず、まとめて確認してから保存するかどうかを決める。
    pendingLyricsWarningFiles = warningFiles;
    renderLyricsWarningList(warningFiles);
    lyricsWarningPanelElement.hidden = false;
    lyricsImportResultElement.hidden = true;
  } else {
    showLyricsImportResult({
      readyTally: pendingLyricsReadyTally,
      warningOutcome: { total: 0, saved: false, newCount: 0, updateCount: 0 },
      failedFiles: pendingLyricsFailedFiles,
    });
  }

  // 同じファイルをもう一度選んでも change イベントが発火するように、選択状態をリセットする
  lyricsImportInputElement.value = "";
});

// 警告確認パネル：「警告があるファイルも保存する」
lyricsWarningSaveButtonElement.addEventListener("click", async () => {
  let warningNewCount = 0;
  let warningUpdateCount = 0;

  for (const file of pendingLyricsWarningFiles) {
    const result = await saveLyricsData(file.normalizedData);
    if (result.saved) {
      if (file.isUpdate) warningUpdateCount++;
      else warningNewCount++;
    } else {
      pendingLyricsFailedFiles.push({ fileName: file.fileName, errors: result.errors });
    }
  }

  await updateLyricsImportStatus();
  await recheckLyricsCoverageAfterImport();
  refreshSharedDataStatusAndSync(); // 【2026-10-29】公開プロフィールのデータの曲数も数え直して次の同期に乗せる
  lyricsWarningPanelElement.hidden = true;

  showLyricsImportResult({
    readyTally: pendingLyricsReadyTally,
    warningOutcome: {
      total: pendingLyricsWarningFiles.length,
      saved: true,
      newCount: warningNewCount,
      updateCount: warningUpdateCount,
    },
    failedFiles: pendingLyricsFailedFiles,
  });

  pendingLyricsWarningFiles = [];
});

// 警告確認パネル：「警告があるファイルは保存しない」（＝既存データはそのまま変更しない）
lyricsWarningDiscardButtonElement.addEventListener("click", () => {
  const discardedCount = pendingLyricsWarningFiles.length;
  lyricsWarningPanelElement.hidden = true;

  showLyricsImportResult({
    readyTally: pendingLyricsReadyTally,
    warningOutcome: { total: discardedCount, saved: false, newCount: 0, updateCount: 0 },
    failedFiles: pendingLyricsFailedFiles,
  });

  pendingLyricsWarningFiles = [];
});

updateLyricsImportStatus();

// ===== コールデータの読み込み（2026-08-06新設） =====
// 音源・歌詞と違い、この端末で新規作成することはできない（PCのdev/callEditor.htmlだけで
// 作成する運用）。別端末で書き出した専用JSON（js/callStorage.jsのexportAllCallData()が
// 作る形式）を読み込む入口だけをここに用意する。

// 歌詞と同じく、あえて分母（全何曲中）は出さない
// （ライブコール対応曲は今後も限られた曲数のままの想定のため）。
async function updateCallImportStatus() {
  const importedSongIds = await getSongIdsWithCallData();
  callImportStatusElement.textContent =
    importedSongIds.length === 0
      ? "コールデータ：未読み込み"
      : `コールデータ：${importedSongIds.length}曲分 読み込み済み`;
}

// 1回のファイル選択の中で、確認モーダル表示中〜保存実行までの間だけ必要になる一時的な状態。
let pendingCallImportReadySongs = [];

// 確認モーダルの中身（曲数・件数・置き換え対象・読み込めない曲）を組み立てる。
function renderCallImportConfirmModal({ readySongs, failedSongs }) {
  const totalCallCount = readySongs.reduce((sum, song) => sum + song.calls.length, 0);
  const updateSongs = readySongs.filter((song) => song.isUpdate);
  const newSongs = readySongs.filter((song) => !song.isUpdate);

  const messageLines = [`このファイルに含まれる${readySongs.length}曲・${totalCallCount}件のコールデータを読み込みます。`];
  if (updateSongs.length > 0) {
    messageLines.push(`同じ曲の既存コールは置き換えられます（${updateSongs.length}曲）。`);
  }
  if (newSongs.length > 0) {
    messageLines.push(`新しく追加される曲：${newSongs.length}曲。`);
  }
  messageLines.push("ファイルに含まれない曲の既存データは、そのまま残ります。");
  callImportConfirmMessageElement.textContent = messageLines.join(" ");

  callImportConfirmFailedListElement.textContent = "";
  if (failedSongs.length > 0) {
    const title = document.createElement("p");
    title.className = "lyrics-warning-panel-title";
    title.textContent = `読み込めない曲が${failedSongs.length}件あります`;
    callImportConfirmFailedListElement.appendChild(title);

    failedSongs.forEach((failure) => {
      const item = document.createElement("p");
      item.textContent = `${findSongTitle(failure.songId)}（${failure.songId}）：${failure.errors.join(" / ")}`;
      callImportConfirmFailedListElement.appendChild(item);
    });
    callImportConfirmFailedListElement.hidden = false;
  } else {
    callImportConfirmFailedListElement.hidden = true;
  }
}

function closeCallImportConfirmModal() {
  callImportConfirmModalElement.hidden = true;
  pendingCallImportReadySongs = [];
}

// 「コールJSONを読み込む」ボタン（実体は隠したinput[type=file]）でファイルが選ばれたときの処理。
// ファイル自体がコール専用バックアップとして不正な場合（歌詞JSONを間違えて選んだ場合を含む）は、
// モーダルを出さずその場でエラー表示のみ行い、既存のコールデータには一切触れない。
callImportInputElement.addEventListener("change", async () => {
  const files = [...callImportInputElement.files];
  if (files.length === 0) return;

  const { fileValid, fileError, readySongs, failedSongs } = await analyzeCallDataBackupFile(files[0]);

  // 同じファイルをもう一度選んでも change イベントが発火するように、選択状態をリセットする
  callImportInputElement.value = "";

  if (!fileValid) {
    callImportResultElement.hidden = false;
    callImportResultElement.textContent = fileError;
    return;
  }

  if (readySongs.length === 0) {
    callImportResultElement.hidden = false;
    callImportResultElement.textContent =
      failedSongs.length > 0
        ? `読み込める曲がありませんでした（${failedSongs.length}曲がエラーのため除外されました）`
        : "このファイルには曲データが含まれていませんでした";
    return;
  }

  pendingCallImportReadySongs = readySongs;
  renderCallImportConfirmModal({ readySongs, failedSongs });
  callImportResultElement.hidden = true;
  callImportConfirmModalElement.hidden = false;
});

callImportConfirmCancelButtonElement.addEventListener("click", closeCallImportConfirmModal);
callImportConfirmModalElement.addEventListener("click", (event) => {
  if (event.target === callImportConfirmModalElement) closeCallImportConfirmModal();
});

callImportConfirmSaveButtonElement.addEventListener("click", async () => {
  const readySongs = pendingCallImportReadySongs;
  closeCallImportConfirmModal();

  const { savedSongIds, saveFailures } = await importCallDataSongs(readySongs);
  const totalCallCount = readySongs
    .filter((song) => savedSongIds.includes(song.songId))
    .reduce((sum, song) => sum + song.calls.length, 0);

  const lines = [`${savedSongIds.length}曲・${totalCallCount}件のコールを読み込みました`];
  if (saveFailures.length > 0) {
    lines.push(`保存できなかった曲：${saveFailures.length}件`);
    saveFailures.forEach((failure) => {
      lines.push(`　- ${findSongTitle(failure.songId)}（${failure.songId}）：${failure.reason}`);
    });
  }

  callImportResultElement.hidden = false;
  callImportResultElement.textContent = lines.join("\n");
  await updateCallImportStatus();
});

updateCallImportStatus();

// 【2026-09-06新設、本人指示】この端末（iPhone等のPWAを含む）に保存されているコールデータを
// 別端末（PC等）へ持ち出すための書き出しボタン。今までPCのdev/callEditor.htmlにしか
// 無かった「全コールデータを書き出す」を配布版アプリ側にも用意した。dev/callEditor.jsの
// 同名処理と全く同じ形式（type: "equal-love-call-data"）で書き出すため、書き出したJSONは
// 他端末の「コールJSONを読み込む」・追加データパック（ZIP）のどちらでもそのまま使える。
// 書き出すだけで、この端末のIndexedDBの中身は一切変更しない。
callExportButtonElement?.addEventListener("click", async () => {
  const backup = await exportAllCallData();

  if (backup.songs.length === 0) {
    callExportResultElement.hidden = false;
    callExportResultElement.textContent = "書き出せるコールデータがありません（まだ何も保存されていません）";
    return;
  }

  const totalCallCount = backup.songs.reduce((sum, song) => sum + song.calls.length, 0);
  const dateLabel = backup.exportedAt.slice(0, 10);
  const fileName = `equal-love-calls-${dateLabel}.json`;

  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  // 【v452 backup】すぐに消すと、端末によってはダウンロードが始まる前に URL が無くなる（Safari など）。少し待ってから消す
  setTimeout(() => URL.revokeObjectURL(url), 60 * 1000);

  callExportResultElement.hidden = false;
  // 【v452 backup】ファイルを作ってダウンロードを始めたことだけを言う（保存できたかは、このアプリからは確かめられない）
  callExportResultElement.textContent = `${backup.songs.length}曲・${totalCallCount}件のコールのファイルを作り、ダウンロードを始めました（ファイル名：${fileName}）。ダウンロードの場所にあるか確かめてください。`;
  // 【v442】バックアップの欄の「前回の書き出し」（日時だけ）
  recordBackupExport("calls");
  refreshBackupHubTimes();
});

// ===== コールガイド（MIX・口上の練習本文）の読み込み（2026-08-06新設） =====
// js/callStorage.jsのコールデータ読み込みと全く同じ設計だが、対象がguideId単位・
// 保存先が別のIndexedDB（equalLoveIntroQuizCallGuide）である点が異なる。
// 音源・歌詞・タイミング付きコールのいずれにも一切触れない。

async function updateCallGuideImportStatus() {
  const records = await getAllCallGuideData();
  callGuideImportStatusElement.textContent =
    records.length === 0 ? "コールガイドデータ：未読み込み" : `コールガイドデータ：${records.length}項目 読み込み済み`;
}

let pendingCallGuideImportReadyGuides = [];

function renderCallGuideImportConfirmModal({ readyGuides, failedGuides }) {
  const updateGuides = readyGuides.filter((guide) => guide.isUpdate);
  const newGuides = readyGuides.filter((guide) => !guide.isUpdate);

  const messageLines = [`このファイルに含まれる${readyGuides.length}項目のコールガイドを読み込みます。`];
  if (updateGuides.length > 0) {
    messageLines.push(`同じIDの既存ガイドは置き換えられます（${updateGuides.length}項目）。`);
  }
  if (newGuides.length > 0) {
    messageLines.push(`新しく追加される項目：${newGuides.length}項目。`);
  }
  messageLines.push("ファイルに含まれないガイドの既存データは、そのまま残ります。");
  callGuideImportConfirmMessageElement.textContent = messageLines.join(" ");

  callGuideImportConfirmFailedListElement.textContent = "";
  if (failedGuides.length > 0) {
    const title = document.createElement("p");
    title.className = "lyrics-warning-panel-title";
    title.textContent = `読み込めない項目が${failedGuides.length}件あります`;
    callGuideImportConfirmFailedListElement.appendChild(title);

    failedGuides.forEach((failure) => {
      const item = document.createElement("p");
      item.textContent = `${failure.guideId}：${failure.errors.join(" / ")}`;
      callGuideImportConfirmFailedListElement.appendChild(item);
    });
    callGuideImportConfirmFailedListElement.hidden = false;
  } else {
    callGuideImportConfirmFailedListElement.hidden = true;
  }
}

function closeCallGuideImportConfirmModal() {
  callGuideImportConfirmModalElement.hidden = true;
  pendingCallGuideImportReadyGuides = [];
}

callGuideImportInputElement.addEventListener("change", async () => {
  const files = [...callGuideImportInputElement.files];
  if (files.length === 0) return;

  const { fileValid, fileError, readyGuides, failedGuides } = await analyzeCallGuideBackupFile(files[0]);
  callGuideImportInputElement.value = "";

  if (!fileValid) {
    callGuideImportResultElement.hidden = false;
    callGuideImportResultElement.textContent = fileError;
    return;
  }

  if (readyGuides.length === 0) {
    callGuideImportResultElement.hidden = false;
    callGuideImportResultElement.textContent =
      failedGuides.length > 0
        ? `読み込める項目がありませんでした（${failedGuides.length}項目がエラーのため除外されました）`
        : "このファイルには項目が含まれていませんでした";
    return;
  }

  pendingCallGuideImportReadyGuides = readyGuides;
  renderCallGuideImportConfirmModal({ readyGuides, failedGuides });
  callGuideImportResultElement.hidden = true;
  callGuideImportConfirmModalElement.hidden = false;
});

callGuideImportConfirmCancelButtonElement.addEventListener("click", closeCallGuideImportConfirmModal);
callGuideImportConfirmModalElement.addEventListener("click", (event) => {
  if (event.target === callGuideImportConfirmModalElement) closeCallGuideImportConfirmModal();
});

callGuideImportConfirmSaveButtonElement.addEventListener("click", async () => {
  const readyGuides = pendingCallGuideImportReadyGuides;
  closeCallGuideImportConfirmModal();

  const { savedGuideIds, saveFailures } = await importCallGuideDataEntries(readyGuides);

  const lines = [`${savedGuideIds.length}項目のコールガイドを読み込みました`];
  if (saveFailures.length > 0) {
    lines.push(`保存できなかった項目：${saveFailures.length}件`);
    saveFailures.forEach((failure) => {
      lines.push(`　- ${failure.guideId}：${failure.reason}`);
    });
  }

  callGuideImportResultElement.hidden = false;
  callGuideImportResultElement.textContent = lines.join("\n");
  await updateCallGuideImportStatus();
  renderActiveCallGuideTab();
});

updateCallGuideImportStatus();

// 【2026-09-06新設、本人指示】コールデータの書き出しボタンと同じ理由・同じ実装方針。
callGuideExportButtonElement?.addEventListener("click", async () => {
  const backup = await exportAllCallGuideData();

  if (backup.guides.length === 0) {
    callGuideExportResultElement.hidden = false;
    callGuideExportResultElement.textContent = "書き出せるコールガイドがありません（まだ何も保存されていません）";
    return;
  }

  const dateLabel = backup.exportedAt.slice(0, 10);
  const fileName = `equal-love-call-guides-${dateLabel}.json`;

  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);

  callGuideExportResultElement.hidden = false;
  callGuideExportResultElement.textContent = `${backup.guides.length}件のコールガイドを書き出しました（ファイル名：${fileName}）`;
});

// PWA対応：Service Workerを登録し、新しいバージョンが使えるようになったら、安全な
// タイミングで自動的に切り替える。
// 【2026-08-24改訂・本人指示】以前は「更新する」ボタンを押した瞬間に切り替えていたが、
// ボタンを撤廃し、ユーザーが何も操作しなくても最新版になるよう変更した。
// 重要なのは「更新しない」のではなく「安全なタイミングまで待たせる」という設計であること：
// クイズ・タイムアタック・ランダム再生・歌詞クイズ・1台対戦・オンライン対戦など、途中状態が
// 失われる可能性がある画面にいる間は何もせず、ホーム画面（"start"）に戻ってきたときだけ
// 切り替える（本人指示：安全な画面はホーム画面のみとする）。
// 【安全性】切り替え自体（Service Workerの有効化・ページの再読み込み）は、localStorage・
// IndexedDB（音源データ）・Firebase上のデータには一切触れない。唯一のリスクは「画面上だけの
// 未保存の途中経過」が失われることなので、そのリスクがある画面では待たせることで対応する。
let pendingUpdateRegistration = null;

// 【2026-08-29追加、本人指示】自動更新が実際に適用された直後だけ、画面上部に
// 「最新版に更新しました」と一度だけ知らせるための一時フラグ用のキー。
// sessionStorageを使うのは、このすぐ後に走るwindow.location.reload()をまたいで
// 値を持ち越したいが、それ以外の場面（新しいタブを開いた、次回アプリを開いた等）には
// 一切持ち越したくないため。つまり「更新が無い通常起動」では絶対にこのフラグは立たない。
const UPDATE_APPLIED_FLAG_KEY = "equalLoveIntroQuiz.updateJustApplied";

// 【2026-11-XX追加・実機バグ調査：再戦フロー等が「直したはずなのに実機でまた同じ症状」を
// 繰り返す根本原因】以前は安全な画面を「ホーム画面（"start"）だけ」に限定していたが、
// オンライン対戦のテストはホーム画面へ一切戻らず何十分も続くことが多く、その間は
// 新しいバージョンが待機したままずっと反映されない（＝修正を配信しても、実機テスト中の
// タブが更新を一度も受け取れないまま、直っていないように見え続ける）ことが実機ログの
// 状況証拠と一致した。安全な画面の判定基準は変えていない（本人指示どおり「途中状態が
// 失われる可能性がある画面では待たせる」）：追加したのはいずれも、その場に取り消し可能な
// 未保存のローカル状態を持たない画面だけ。
//   ・onlineBattleEntry／onlineBattleLobby：対戦開始前の待機・設定画面。ここでの
//     ローカル状態はFirebase側の設定にすでに反映済みで、再読み込みしても失われない。
//   ・onlineBattleResult／onlineInstantBattleResult／onlineInstantCoopBattleResult／
//     onlineLyricsBattleResult：対戦は既に終了し、結果・再戦のready状態もFirebase側の
//     正本のため、再読み込みしても失われない（再戦準備中のインラインパネルも同様）。
// クイズ回答中・カウントダウン中・一瞬系の出題中など、未送信のローカル回答が
// 存在しうる画面は引き続き対象外のまま。
const SAFE_SCREENS_FOR_UPDATE = new Set([
  "start",
  "onlineBattleEntry",
  "onlineBattleLobby",
  "onlineBattleResult",
  "onlineInstantBattleResult",
  "onlineInstantCoopBattleResult",
  "onlineLyricsBattleResult",
]);

// 更新の反映を試みる。安全な画面にいるときだけ実際に反映し、それ以外の画面では何もしない
// （呼び出し側は「今安全かどうか」を気にせず、何度でも安全にこの関数を呼べる）。
// 【2026-12-04 v437】前は1回試したら「適用済み」にして二度と送らなかった（待機中の版がまだ無く、実際には何も送れなかったときも）。
// 今は、待機中の新しい版があるときだけ送り、まだ待機中なら次の安全な機会にもう一度送る（js/serviceWorkerUpdateCheck.js の sendSkipWaitingIfReady）。
// 安全な画面の決まり（SAFE_SCREENS_FOR_UPDATE・検索から戻る途中は除く）は変えていない。
// 【2026-12-05 v438】安全な画面にいても、次のときは切り替えない（js/serviceWorkerUpdateCheck.js の説明）：
// 音楽（連続再生）が鳴っている・一時停止中（ホームで音楽を聞いている・画面ロック中の再生）／この端末への保存の途中
// （写真・動画・音源・歌詞・コール・バックアップの復元など）／ほかのページ（Safari のタブ・ホーム画面のアプリ）がクイズ中など。
const storageWriteTracker = createStorageWriteTracker({ onIdle: () => setTimeout(onUpdateSafetyMayHaveChanged, 0) });
const updateBlockerLock = createUpdateBlockerLock();
// ほかのページから切り替えが起きたが、このページは安全でなかった（クイズ中など）：安全になったときに読み込み直す
let reloadPendingAfterControllerChange = false;
// ほかのページが安全でない間は、UPDATE_RETRY_WHEN_OTHERS_BUSY_MS（15秒）ごとに確かめ直す（そのページがホームに戻らず閉じられた場合も切り替わるように）
const UPDATE_RETRY_WHEN_OTHERS_BUSY_MS = 15 * 1000;
let updateRetryTimer = null;
let hasReloadedForUpdate = false;

function isMusicPlaybackBusy() {
  try {
    return isMusicBusyStatus(getContinuousPlaybackState().status);
  } catch {
    return false;
  }
}

// 今このページで、新しい版に切り替えて（読み込み直して）よいか
function isUpdateSafeNow() {
  return SAFE_SCREENS_FOR_UPDATE.has(document.body.dataset.screen) && !isMusicPlaybackBusy() && !storageWriteTracker.isBusy();
}

// このページが安全でない間（安全な画面でない・音楽の再生中）は、ほかのページに「今は切り替えないで」の札を見せる
function refreshUpdateBlocker() {
  updateBlockerLock.setBlocking(!SAFE_SCREENS_FOR_UPDATE.has(document.body.dataset.screen) || isMusicPlaybackBusy());
}

// 新しい版に切り替わったあと、有効（activated）になってから1回だけ読み込み直す
function reloadForActivatedUpdate() {
  if (hasReloadedForUpdate) return;
  hasReloadedForUpdate = true;
  reloadWhenWorkerActivated(navigator.serviceWorker.controller, () => window.location.reload());
}

// 画面が変わった・音楽が止まった・保存が終わったときに呼ぶ：安全になったら、待っていた読み込み直し・切り替えを行う
function onUpdateSafetyMayHaveChanged() {
  refreshUpdateBlocker();
  if (backClickScreenBefore !== null || !isUpdateSafeNow()) return;
  if (reloadPendingAfterControllerChange) {
    reloadPendingAfterControllerChange = false;
    reloadForActivatedUpdate();
    return;
  }
  tryApplyPendingUpdate();
}

function tryApplyPendingUpdate() {
  if (!pendingUpdateRegistration) return;
  // 検索から開いたページの「戻る」で検索画面へ戻る途中（一瞬ホームを通る）は適用しない（2026-10-23）
  if (backClickScreenBefore !== null) return;
  if (!isUpdateSafeNow()) return;
  const registration = pendingUpdateRegistration;
  // 【2026-12-05 v438】ほかのページが安全でない画面にいるなら送らない（そのページが安全になったとき、そのページが送る）
  updateBlockerLock.othersBlocking().then((othersBusy) => {
    if (othersBusy) {
      if (!updateRetryTimer) {
        updateRetryTimer = setTimeout(() => {
          updateRetryTimer = null;
          tryApplyPendingUpdate();
        }, UPDATE_RETRY_WHEN_OTHERS_BUSY_MS);
      }
      return;
    }
    if (backClickScreenBefore !== null) return;
    sendSkipWaitingIfReady({
      registration,
      isSafeNow: () => isUpdateSafeNow(),
      // 実際にskipWaitingを送る＝本当にバージョンが切り替わる瞬間なので、ここでだけ
      // 「次の読み込みで更新完了バナーを出す」フラグを立てる。
      onBeforeSend: () => {
        try {
          sessionStorage.setItem(UPDATE_APPLIED_FLAG_KEY, "1");
        } catch {
          // プライベートブラウジング等でsessionStorageが使えなくても、更新の適用自体は続行する
        }
      },
    });
  });
}

// ①すでに待機中のバージョンがある場合（アプリを閉じている間に更新の準備が整っていた等）と、
// ②今まさに新しいバージョンが見つかった場合（updatefound）の、2箇所から呼ばれる。
function handleUpdateReady(registration) {
  pendingUpdateRegistration = registration;
  tryApplyPendingUpdate();
}

function initServiceWorker() {
  if (!("serviceWorker" in navigator)) return;

  // 【2026-12-04 v437】ブラウザが新しい版を確かめるのは、ふつうページを開いたときだけ。iPhone のホーム画面のアプリは
  // 切り替えて戻るだけでは読み込み直さないことが多く、古い版が見え続けた。画面が見える状態に戻ったときなどにも確かめる
  // （js/serviceWorkerUpdateCheck.js。見つかったあとの切り替えは、下の①②と tryApplyPendingUpdate() の今までの決まりのまま）。
  let serviceWorkerRegistration = null;
  const serviceWorkerUpdateChecker = createServiceWorkerUpdateChecker({ getRegistration: () => serviceWorkerRegistration });
  // アプリを戻したとき：すでに待機中の新しい版があれば、安全な画面なら切り替える（前に合図が届かなかった場合の取り直し）
  watchForegroundForServiceWorkerUpdate({
    checker: serviceWorkerUpdateChecker,
    onForeground: () => {
      if (serviceWorkerRegistration?.waiting) handleUpdateReady(serviceWorkerRegistration);
    },
  });

  navigator.serviceWorker
    .register("./sw.js")
    .then((registration) => {
      serviceWorkerRegistration = registration;
      // ページを開いたときはブラウザ自身が確かめたので、すぐには確かめ直さない
      serviceWorkerUpdateChecker.markChecked();

      // ①登録が完了した時点で、すでに待機中の新しいバージョンがないかを確認する。
      // 前回のセッション中にインストールだけ終わっていた（スマホでアプリを閉じた等）場合、
      // updatefoundは発生し直さないため、このチェックがないと更新可能な状態のまま
      // 二度と反映されない。
      if (registration.waiting) {
        handleUpdateReady(registration);
      }

      // controllerがある（＝すでに動いているService Workerがいる）状態での
      // installedは「新しいバージョンが準備できた」を意味する。
      // controllerがまだない初回登録時のinstalledはただの初回セットアップなので無視する。
      const workerWatch = {
        isControlled: () => Boolean(navigator.serviceWorker.controller),
        onInstalled: () => handleUpdateReady(registration),
      };
      // ①'【2026-12-04 v437】ページの準備（この登録の完了）より先に、ブラウザが新しい版を入れ始めていた場合。
      // updatefound はもう終わっているので②では気づけない（WebKit のエミュレーションでは、ページを開いて約2秒で
      // updatefound が起き、この登録の完了はその後だった）。入れている途中の版をここで見張る。
      watchInstallingWorker(registration.installing, workerWatch);

      // ②今まさにこのセッション中に新しいバージョンが見つかった場合。
      registration.addEventListener("updatefound", () => {
        watchInstallingWorker(registration.installing, workerWatch);
      });
    })
    .catch(() => {
      // Service Workerが使えない環境（非対応ブラウザ等）でも、アプリ自体は問題なく動き続けられるようにする
    });

  // 新しいService Workerが有効化されたら、最新のコードを反映するために1回だけ再読み込みする。
  // sw.js側でclients.claim()を呼んでいるため、tryApplyPendingUpdate()がskipWaitingを
  // 送った直後にこのイベントが発火する（本人指示に基づく2026-08-24の変更で追加）。
  // 【2026-12-04 v437】新しい Service Worker が「有効（activated）」になってから読み込み直す（最長5秒待つ）。
  // 有効にしている途中に読み込み直すと、WebKit のエミュレーションでは新しい index.html と古い JS が混ざって開いた（js/serviceWorkerUpdateCheck.js）。
  // 【2026-12-05 v438】切り替えは、同じアプリの全部のページ（ほかの Safari のタブ・ホーム画面のアプリ）に一度に届く。
  // 前は、どのページも届いたらすぐ読み込み直していた（ほかのページでクイズ中・写真の保存中でも）。今は：
  // ・初めて入れたとき（このページを開いたときは Service Worker が受け持っていなかった）：ページはもう最新なので読み込み直さない
  // ・安全なとき：今までどおり、有効になってから読み込み直す
  // ・安全でないとき：今は読み込み直さず、安全になったとき（ホームに戻った・音楽を止めた・保存が終わった）に読み込み直す
  let knownController = navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    const previousController = knownController;
    knownController = navigator.serviceWorker.controller;
    if (hasReloadedForUpdate) return;
    const action = decideControllerChange({
      hadPreviousController: Boolean(previousController),
      isSafeNow: () => isUpdateSafeNow() && backClickScreenBefore === null,
    });
    if (action === "reload") reloadForActivatedUpdate();
    else if (action === "defer") reloadPendingAfterControllerChange = true;
  });
}

// 安全な画面（SAFE_SCREENS_FOR_UPDATE）に来るたびに、待機中の更新が無いか確認する。
// 危険な画面から安全な画面へ戻ってきた瞬間に、待機中の更新があればここで初めて反映される。
// 【2026-12-05 v438】音楽が止まった・保存が終わったときも同じ（onUpdateSafetyMayHaveChanged）。
onScreenChange(() => {
  onUpdateSafetyMayHaveChanged();
});
onContinuousPlaybackStateChange(() => {
  onUpdateSafetyMayHaveChanged();
});
refreshUpdateBlocker();

initServiceWorker();

// 【2026-09-06新設・本人指示：圏外プレイ結果をランキングへ自動反映】
// js/rankingCandidateAutoSync.js参照。起動時・オンライン復帰時・フォアグラウンド復帰時に、
// 未送信だったランキング候補（js/rankingCandidateStore.js）を自動的に再送信する。
// 【2026-09-22追加：本人確認の関門（js/identityBootstrap.js）】起動時のクラウド同期の順序を明示する：
//   匿名認証 → バックアップの持ち主確認（必要なら ownerSecret で回復）→ 旧UID名義の記録の引き継ぎ → ready
// が終わるまで、下のランキング候補の自動再送信・公開プロフィール・presence は待機する
// （各同期関数の内部でも同じ関門を通るため、ここで await しなくても順序は守られる。
// 起動直後に判定を始めておくことで、ready までの待ち時間を短くするための呼び出し）。
ensureIdentityBootstrap();
initRankingCandidateAutoSync({
  toastElement: document.getElementById("ranking-auto-sync-toast"),
});

// 【2026-08-29追加、本人指示】ページ読み込み時に「直前の読み込みで自動更新を適用した」
// フラグ（UPDATE_APPLIED_FLAG_KEY、tryApplyPendingUpdate()参照）が立っていれば、
// 更新完了バナーを表示する。フラグは読み取った直後に消すので、その後の再読み込みや
// 次回以降の通常起動では二度と表示されない（＝実際にバージョンが切り替わった、その1回だけ）。
function showUpdateAppliedBannerIfNeeded() {
  let updateWasJustApplied = false;
  try {
    updateWasJustApplied = sessionStorage.getItem(UPDATE_APPLIED_FLAG_KEY) === "1";
    sessionStorage.removeItem(UPDATE_APPLIED_FLAG_KEY);
  } catch {
    // プライベートブラウジング等でsessionStorageが使えない環境では、通知自体を諦める
    return;
  }
  if (!updateWasJustApplied) return;

  const bannerElement = document.getElementById("update-applied-banner");
  if (!bannerElement) return;
  bannerElement.hidden = false;
  setTimeout(() => {
    bannerElement.hidden = true;
  }, 10000);
}

showUpdateAppliedBannerIfNeeded();

// キーボード操作対応。マウス・タップ操作は今まで通り使えるようにしたうえで、
// 今表示されている画面に応じてキー入力を割り当てる。
document.addEventListener("keydown", (event) => {
  // 歌詞の全画面表示が開いているときは、Escキーで閉じる。画面全体を覆っているため、
  // 他のモーダルより先に、最優先でここでガードする。
  if (!lyricsFullscreenOverlayElement.hidden) {
    if (event.key === "Escape") {
      closeFullscreenLyrics();
    }
    return;
  }

  // ルール説明モーダルが開いているときは、Escキーで閉じる。
  // それ以外のキー（スタート画面のEnterなど）は、モーダルを読んでいる間に
  // 誤って反応してしまわないよう、ここで処理を止めて下の分岐に進ませない。
  if (!rulesModalElement.hidden) {
    if (event.key === "Escape") {
      closeRulesModal();
    }
    return;
  }

  // 苦手曲モードの判定ルール説明モーダルが開いているときも、同じ考え方でEscキーに対応する。
  if (!weakSongsRulesModalElement.hidden) {
    if (event.key === "Escape") {
      closeWeakSongsRulesModal();
    }
    return;
  }

  // 特別モード一覧「？」の説明モーダル（6件）が開いているときも、同じ考え方でEscキーに対応する。
  const openSpecialModeHelpEntry = Object.values(SPECIAL_MODE_HELP_MODALS).find(({ modal }) => !modal.hidden);
  if (openSpecialModeHelpEntry) {
    if (event.key === "Escape") {
      openSpecialModeHelpEntry.modal.hidden = true;
    }
    return;
  }

  // 歌詞クイズ対戦の3ルール説明モーダルが開いているときも、同じ考え方でEscキーに対応する。
  if (!battleRulesHelpModalElement.hidden) {
    if (event.key === "Escape") {
      closeBattleRulesHelpModal();
    }
    return;
  }

  // コールデータ読み込みの確認モーダルが開いているときも、同じ考え方でEscキーに対応する。
  if (!callImportConfirmModalElement.hidden) {
    if (event.key === "Escape") {
      closeCallImportConfirmModal();
    }
    return;
  }

  // コールガイドデータ読み込みの確認モーダルが開いているときも、同じ考え方でEscキーに対応する。
  if (!callGuideImportConfirmModalElement.hidden) {
    if (event.key === "Escape") {
      closeCallGuideImportConfirmModal();
    }
    return;
  }

  // コールガイドパネルが開いているときも、同じ考え方でEscキーに対応する。
  if (!callGuideModalElement.hidden) {
    if (event.key === "Escape") {
      closeCallGuideModal();
    }
    return;
  }

  // オリジナル問題作成モードの説明モーダルが開いているときも、同じ考え方でEscキーに対応する。
  if (!customQuizRulesModalElement.hidden) {
    if (event.key === "Escape") {
      closeCustomQuizRulesModal();
    }
    return;
  }

  // オリジナル問題作成モード「一覧画面」の説明モーダルも同様。
  if (!customQuizPresetsRulesModalElement.hidden) {
    if (event.key === "Escape") {
      closeCustomQuizPresetsRulesModal();
    }
    return;
  }

  // 称号一覧モーダルが開いているときも、他画面のショートカットを妨げないよう先に止める。
  // 開閉（Escキーを含む）自体はtitleList.js側のリスナーがすでに処理しているので、
  // ここでは何もせずreturnするだけでよい。
  if (!titleListModalElement.hidden) {
    return;
  }

  // プレイ履歴の削除確認モーダルが開いているときも、同じ理由で先に止める。
  // Escキーでの閉じる処理自体はhistoryScreen.js側のリスナーがすでに処理している。
  if (!historyClearConfirmModalElement.hidden) {
    return;
  }

  // オリジナル問題作成モードのプリセット詳細モーダルが開いているときも、同じ理由で先に止める。
  // Escキーでの閉じる処理自体はcustomQuizPresetsScreen.js側のリスナーがすでに処理している。
  if (!customQuizPresetDetailModalElement.hidden) {
    return;
  }

  // プリセット削除の確認モーダルが開いているときも、同じ理由で先に止める。
  // Escキーでの閉じる処理自体はcustomQuizScreen.js側のリスナーがすでに処理している。
  if (!customQuizDeleteConfirmModalElement.hidden) {
    return;
  }

  // 一覧カードから削除するときの確認モーダルが開いているときも、同じ理由で先に止める。
  // Escキーでの閉じる処理自体はcustomQuizPresetsScreen.js側のリスナーがすでに処理している。
  if (!customQuizPresetsDeleteConfirmModalElement.hidden) {
    return;
  }

  // プレイヤー管理モーダルが開いているときも、同じ理由で先に止める。
  // 名前入力中にEnterキーを押すと、ここでガードしないと下の「スタート画面：Enterキーでスタート」
  // まで処理が通り抜けてしまい、裏でクイズが始まってしまう不具合があったため追加
  // （2026-08-04、実機での不具合報告により発見）。Escキーでの閉じる処理自体はplayerScreen.js側の
  // リスナーがすでに処理している。
  if (!playerModalElement.hidden) {
    return;
  }

  // プレイヤー削除確認モーダルが開いているときも、同じ理由で先に止める。
  if (!playerDeleteConfirmModalElement.hidden) {
    return;
  }

  // 「プレイリストに追加」モーダル・プレイリスト削除確認モーダルが開いているときも、
  // 同じ理由で先に止める（2026-08-04追加）。
  if (!addToPlaylistModalElement.hidden) {
    return;
  }

  if (!playlistDeleteConfirmModalElement.hidden) {
    return;
  }

  // クイズ中断・確認モーダルが開いているときは、Escキーで閉じる（＝中断をキャンセル）。
  // このモーダルの開閉ロジックはこのファイルで直接管理しているため、rulesModalと同じ書き方にする。
  if (!quizQuitConfirmModalElement.hidden) {
    if (event.key === "Escape") {
      closeQuizQuitConfirmModal();
    }
    return;
  }

  // 歌詞クイズの中断確認モーダルが開いているときも、同じ理由で先に止める。
  // Escキーでの閉じる処理自体はjs/lyricsQuizScreen.js側のリスナーがすでに処理している。
  if (!lyricsQuizQuitConfirmModalElement.hidden) {
    return;
  }

  // ゲーム画面（2026-10-30まではスタート画面）：Enterキーでイントロクイズをスタート。
  // ボタン・リンク・文字入力にフォーカスがあるときは、そちらのEnter（ボタンを押す等）を優先する
  // （ゲーム画面にはモードのカードのボタンが並ぶため、二重に動かないようにする）。
  if (
    gameHubScreenElement.classList.contains("is-active") &&
    event.key === "Enter" &&
    !event.target?.closest?.('button, a, textarea, select, input:not([type="radio"])')
  ) {
    document.getElementById("start-button").click();
    return;
  }

  if (quizScreenElement.classList.contains("is-active")) {
    // クイズ画面：Escキーで、クイズ中断の確認モーダルを開く。
    // ここに到達している時点で（上のガードにより）他のモーダルは開いていないと分かっているため、
    // 「開いていなければ開く」の判定を別途書く必要はない。Escだけで即座にタイトルへ戻ることはなく、
    // 必ずこの確認モーダルを経由する。
    if (event.key === "Escape") {
      openQuizQuitConfirmModal();
      return;
    }

    // クイズ画面：1〜4キーで、対応する選択肢を選ぶ
    const choiceIndex = Number(event.key) - 1;
    if (choiceIndex >= 0 && choiceIndex < choiceButtonElements.length) {
      choiceButtonElements[choiceIndex].click();
      return;
    }

    // クイズ画面：回答後（次へボタンが表示されているとき）にEnterキーで次の問題へ
    if (event.key === "Enter" && !nextButtonElement.hidden) {
      nextButtonElement.click();
    }
  }
});

// ===== 初回セットアップ（プレイヤー名＋推しメン必須登録、2026-08-15新設） =====
// 正真正銘の新規ユーザーだけに表示する。既存ユーザー（equalLoveIntroQuiz.で始まる
// 保存データを何か1つでも持つ端末）には一切影響しない（js/onboardingScreen.js参照）。
initOnboardingScreen(
  {
    nameInput: onboardingNameInputElement,
    memberGrid: onboardingMemberGridElement,
    submitButton: onboardingSubmitButtonElement,
  },
  MEMBERS,
  () => {
    // 登録完了直後：スタート画面へ切り替え、プレイヤー表示（名前・推し・スワッチ）を
    // 最新の状態で描き直す。この時点ではまだ記録・お気に入り等は無いため、
    // renderPlayerSummary()以外の再描画（updateListenTileCounts等）は不要。
    showScreen("start");
    renderPlayerSummary();
    renderHomePlayerStats();
  }
);

// ===== ホーム（案F・2026-10-30 本人が正式採用）とまとめ画面 =====
// ボタンの処理そのものは js/homeScreen.js。ここでは main.js にある画面移動・各モードの準備処理を渡すだけ。

// 設定・データ管理の画面を開き、折りたたみの欄を開いてそこまでスクロールする（ホームのデータの箱から）
function openSettingsSection(detailsElements, scrollTarget) {
  if (document.body.dataset.screen !== "settings") navigateWithScrollMemory("settings");
  detailsElements.forEach((details) => {
    if (details) details.open = true;
  });
  requestAnimationFrame(() => scrollTarget?.scrollIntoView({ block: "start" }));
}

initHomeScreen(document.getElementById("start-screen"), {
  songs: SONGS,
  getHighScore,
  startButton: document.getElementById("start-button"),
  navigate: navigateWithScrollMemory,
  playClickSound,
  onScreenChange,
  // 「ほかのゲーム」：ゲーム画面のモードのカードを押したのと同じ
  openGameMode: (modeId) => openSpecialModeById(modeId),
  // 【2026-10-31】［ゲームの遊び方・記録］と［遊び方・機能ガイド］
  openGameGuide: () => openGameGuide(),
  openAppGuide: () => openAppGuide(),
  // シングル・アルバム：「＝LOVEについて」の「作品一覧」タブ（楽曲・歌詞の画面の入口と同じ画面の準備をしてから、タブを切り替える）
  openDiscographyWorks: () => {
    discographyLinkElement.click();
    activateDiscographyTab("works");
    window.scrollTo(0, 0);
  },
  // ＝LOVEについて（2026-10-30 夜間）：同じ画面の「＝LOVEについて」タブ（前に別のタブを開いていても、こちらに戻す）
  openDiscographyAbout: () => {
    discographyLinkElement.click();
    activateDiscographyTab("about");
    window.scrollTo(0, 0);
  },
  // 歴代センター：戻る先はホーム
  openCenters: () => openCentersFrom("start"),
  // 【2026-11-01 R8・本人の依頼 3】ホームの「楽曲・歌詞を楽しむ」→「読む・調べる」の「センター1枚表」：1枚表で開く（戻る先はホーム）
  openCenterSheet: () => openCentersFrom("start", null, "sheet"),
  // CM・企業コラボ：「＝LOVEについて」の「CM・広告・企業コラボ（＝LOVE名義）」の欄（メンバーの個人ページの案内ボタンと同じ仕組み）
  openGroupCommercials: () =>
    window.dispatchEvent(new CustomEvent("app-navigate", { detail: { screen: "discography", scrollToId: "group-cm-section" } })),
  // データを追加・更新：データ管理の「最新版データを読み込む」の欄
  openDataManagement: () => openDataImportSection(),
  // 【2026-12-07 v442・U-09】ホームの［次のライブ］：【ライブ】ページの公演の一覧で、その公演の所を開く（戻る先はホーム）
  openNextLive: (liveId) => openLiveHubFrom("start", { view: "history", liveId }),
  // データの状態を確かめる：データ管理の「この端末のデータの状態」を開いて、すぐ確かめる
  openDataStatus: () => {
    openSettingsSection([document.getElementById("data-management-section")], document.getElementById("data-status-section"));
    runDataStatusCheck();
  },
  // 引き継ぎ・復旧：機種変更・データ引き継ぎ（すぐ下にデータの復旧）
  openTransferRecovery: () =>
    openSettingsSection(
      [document.getElementById("device-transfer-section"), document.getElementById("data-recovery-section")],
      document.getElementById("device-transfer-section"),
    ),
});

// 【2026-12-15 v451 guide】ホームの「はじめての方へ」（初めての端末だけ。行き先はホームの同じボタンと同じ処理）
initFirstRunGuideCard(document.getElementById("home-first-guide"), {
  playClickSound,
  openDataManagement: () => openDataImportSection(),
  openAppGuide: () => openAppGuide(),
});

// 設定・データ管理の「アカウントの保護」の案内（第2段階）：フレンド画面を開いて、その欄へ移動する
document.getElementById("settings-account-protection-link").addEventListener("click", () => {
  playClickSound();
  fanProfilesLinkElement.click();
  requestAnimationFrame(() => {
    const panel = document.querySelector("#fan-profiles-screen .account-recovery-panel");
    if (panel && panel.getClientRects().length > 0) panel.scrollIntoView({ block: "start" });
  });
});
// 【2026-10-30新設・リニューアル第3〜5段階】新しいライブコール。ホームの［ライブコール］の差し替え口（setLiveCallEntryHandler）に入れる。
// 戻る先＝開いた画面（ホーム・ゲーム画面・全体検索など）。画面の中の表示の行き来は js/liveCallScreen.js が受け持つ。
let liveCallReturnScreen = "start";
// mode：ホーム案Fの「コール表／ライブコール／カラオケ」から開いたときに、最初から選んでおく遊び方（無ければ null）
function openLiveCallFrom(returnScreen, mode = null) {
  liveCallReturnScreen = returnScreen && returnScreen !== "liveCall" ? returnScreen : "start";
  // 先に画面を移る（openLiveCallScreen は一番上へスクロールするので、後にしないと、戻る先の画面のスクロール位置が 0 で覚えられてしまう）
  navigateWithScrollMemory("liveCall");
  openLiveCallScreen({ mode });
  window.scrollTo(0, 0);
}
// 新しいライブコールの「カラオケ」から開いたカラオケ同期の画面の［戻る］は、新しいライブコールへ戻す
let karaokeReturnScreen = "liveCallModePlayType";
initLiveCallScreen(
  {
    root: document.getElementById("live-call-root"),
    audio: document.getElementById("live-call-audio"),
    heading: document.getElementById("live-call-heading"),
  },
  {
    // extra：{ layout（コール表の並び。赤いコールを歌詞の間に置くのに使う）, hasAudio, availability（3つのモードの使える／使えない） }
    async openKaraokeWithCalls(songId, calls, extra = {}) {
      document.getElementById("live-call-audio")?.pause();
      await openKaraokeSyncScreen(songId, {
        calls,
        layout: extra.layout ?? null,
        hasAudio: extra.hasAudio,
        availability: extra.availability ?? null,
        // カラオケの上の［コール表／ライブコール］：カラオケを片付けて、新しいライブコールのその曲・そのモードへ
        onRequestMode: (mode) => {
          playSfx(SFX_EVENTS.UI_CLICK);
          closeKaraokeSyncScreen();
          karaokeReturnScreen = "liveCallModePlayType";
          showScreen("liveCall");
          openLiveCallSongMode(songId, mode);
        },
      });
      karaokeReturnScreen = "liveCall";
      showScreen("liveCallModeKaraoke");
    },
    openCallGuide: (songId) => openCallGuideModalForSong(songId),
    // 【2026-10-31 live-polish】曲のページの［データを追加・更新］：ホームの「データを追加・更新」と同じ（設定・データ管理の「最新版データ」）
    openDataUpdate: () => openSettingsSection([document.getElementById("data-management-section")], document.getElementById("unified-pack-import-section")),
    openClassic: () => openClassicLiveCallMode(),
  },
);
// 前の版（同期モード・カラオケ同期）の曲一覧。新しい一覧の［今までの版を開く］からだけ開く（画面・保存データは前のまま）
let classicOpenedFromNewList = false;
function openClassicLiveCallMode() {
  classicOpenedFromNewList = true;
  renderLiveCallModeList();
  navigateWithScrollMemory("liveCallModeList");
}
setLiveCallEntryHandler((mode) => openLiveCallFrom(document.body.dataset.screen || "start", mode));
// 【2026-10-30 fix-live】ライブコールモード（前の版）の曲一覧が空のときの案内のボタン（行き止まりにしない。前の版の動きそのものは変えない）
// ・データを追加する：設定・データ管理の「追加データパック」の欄（前の版のコールは、ここで入る）
// ・新しいライブコールを開く：「最新版データ」のコール表を使う新しい画面（戻る先はこの一覧）
document.getElementById("live-call-mode-empty-add-data-button").addEventListener("click", () => {
  playClickSound();
  openSettingsSection([document.getElementById("data-management-section")], document.getElementById("data-pack-import-section"));
});
document.getElementById("live-call-mode-empty-new-live-button").addEventListener("click", () => {
  playClickSound();
  openLiveCallFrom("liveCallModeList");
});
document.getElementById("live-call-back-button").addEventListener("click", () => {
  playSfx(SFX_EVENTS.UI_BACK);
  if (goBackInLiveCall()) return; // 画面の中の1つ前の表示へ戻った
  navigateWithScrollMemory(liveCallReturnScreen);
});
initCallReleaseImportUi({
  input: document.getElementById("call-release-import-input"),
  version: document.getElementById("call-release-version"),
  result: document.getElementById("call-release-import-result"),
  rollbackPanel: document.getElementById("call-release-rollback-panel"),
  rollbackMessage: document.getElementById("call-release-rollback-message"),
  rollbackConfirm: document.getElementById("call-release-rollback-confirm-button"),
  rollbackCancel: document.getElementById("call-release-rollback-cancel-button"),
  undoSection: document.getElementById("call-release-undo-section"),
  undoList: document.getElementById("call-release-undo-list"),
});
onReleasedCallsChanged(refreshLiveCallAfterDataChange);
initUnifiedPackImportUi(
  {
    input: document.getElementById("unified-pack-import-input"),
    summary: document.getElementById("unified-pack-import-summary"),
    actions: document.getElementById("unified-pack-import-actions"),
    applyButton: document.getElementById("unified-pack-import-apply-button"),
    cancelButton: document.getElementById("unified-pack-import-cancel-button"),
    result: document.getElementById("unified-pack-import-result"),
    undoSection: document.getElementById("unified-pack-undo-section"),
    undoList: document.getElementById("unified-pack-undo-list"),
  },
  {
    // 読み込み・元に戻すのあと：歌詞クイズのロビー・完成版コールの版の表示・ライブコールの一覧を作り直す
    onChanged: async () => {
      await recheckLyricsCoverageAfterImport();
      refreshSharedDataStatusAndSync(); // 【2026-10-29】公開プロフィールのデータの曲数も数え直して次の同期に乗せる
      requestPersistentStorage();
      await refreshCallReleaseStatus();
      notifyReleasedCallsChanged();
    },
  },
);

// 前回の出題数・カテゴリを戻したので、自己ベスト・出題数の案内を合わせ直す
updateModeBestScoreDisplay();
updateQuestionCountNotice();
renderHomePlayerStats();
// まとめ画面の［ホーム］（戻る）
for (const backButtonId of ["game-hub-back-button", "music-hub-back-button", "guide-hub-back-button", "settings-back-button"]) {
  document.getElementById(backButtonId).addEventListener("click", () => {
    playSfx(SFX_EVENTS.UI_BACK);
    navigateWithScrollMemory("start");
  });
}

// ブラウザ・Android の戻るボタン・iPhone のスワイプで戻る操作を、アプリの中の「戻る」とそろえる（js/appHistory.js）。
// 初回セットアップ・招待リンクなど、起動時の画面がすべて決まった後（このファイルの最後）で始める。
initAppHistory({
  initialScreen: document.body.dataset.screen || "start",
  onScreenChange,
  navigate: navigateWithScrollMemory,
  getScreenElement,
});

// 【2026-11-01新設・本人の追加依頼 3】長いページを下へ動かしたら、左上に小さな「戻る」の札を出す（js/floatingBack.js）。
// 押すと、その画面の元の［戻る］を押したことにするだけ（戻り先・記録は上の仕組みのまま）。
initFloatingBack({ onScreenChange, getScreenElement, findBackControl });

// 【2026-10-29追加・本人の希望】読み込み・元に戻すのあとに、公開プロフィールの「データの曲数」を数え直し、
// 公開がONなら同期する（公開がOFFなら syncPublicProfileIfEnabled は何もしない）。起動のときは、最初の同期が
// js/dataStatusShare.js の getSharedDataStatusForProfile() で自動的に数える。失敗しても読み込みの結果には影響しない。
function refreshSharedDataStatusAndSync() {
  refreshSharedDataStatus().then(() => syncPublicProfileIfEnabled(getPlayerKeyPrefix())).catch(() => {});
}

// 【2026-12-05 v438】今動いているアプリの版と、届いて待っている新しい版（js/serviceWorkerUpdateCheck.js）
async function describeRunningAppVersion() {
  try {
    if (!("serviceWorker" in navigator)) return describeAppVersionLine({});
    const registration = await navigator.serviceWorker.getRegistration();
    const [running, waiting] = await Promise.all([askServiceWorkerVersion(navigator.serviceWorker.controller), askServiceWorkerVersion(registration?.waiting)]);
    return describeAppVersionLine({ running, waiting: registration?.waiting ? waiting || true : null });
  } catch {
    return describeAppVersionLine({});
  }
}

// 【2026-10-29新設】この端末のデータの状態（音源・歌詞・コール表が入ったか）を確かめる。読むだけ
let dataStatusRunning = false;
async function runDataStatusCheck() {
  const box = document.getElementById("data-status-result");
  if (!box || dataStatusRunning) return;
  dataStatusRunning = true;
  box.hidden = false;
  box.textContent = "確かめています…";
  try {
    const summary = summarizeDeviceDataStatus(await collectDeviceDataStatus());
    const lines = describeDeviceDataStatus(summary);
    // 【2026-12-05 v438】今動いているアプリの版（新しい版が届いて待っていれば、そのことも）。読むだけ
    lines.unshift(await describeRunningAppVersion());
    // 数えた結果を公開プロフィールの曲数にもそのまま使う（同じ読み取りを2回しない）
    setSharedDataStatusFromSummary(summary);
    syncPublicProfileIfEnabled(getPlayerKeyPrefix());
    box.replaceChildren(...lines.map((text) => Object.assign(document.createElement("p"), { textContent: text })));
  } catch (error) {
    console.warn("データの状態を確かめられませんでした", error);
    box.textContent = "データの状態を確かめられませんでした。もう一度押してください（この端末のデータは変わっていません）。";
  } finally {
    dataStatusRunning = false;
  }
}
document.getElementById("data-status-check-button")?.addEventListener("click", () => {
  playClickSound();
  runDataStatusCheck();
});

// 【v438 I-11】データを入れる画面（設定・データ管理の「最新版データを読み込む」の欄）。ホームの［データを追加・更新］と同じ行き先。
// クイズ・連続再生・コールなどの「データが入っていません」の案内のボタン（js/dataImportPrompt.js）からも開く
function openDataImportSection() {
  openSettingsSection([document.getElementById("data-management-section")], document.getElementById("unified-pack-import-section"));
}
window.addEventListener(DATA_IMPORT_EVENT, () => {
  playClickSound();
  openDataImportSection();
});
// 開始できない理由・空の案内が「データを追加・更新」へ行くように言っているときだけ、その下にボタンを出す
watchDataImportMessages([...document.querySelectorAll(".error-message"), continuousPlayEmptyMessageElement, weakSongsCountNoticeElement, document.getElementById("live-call-mode-no-lyrics-notice")]);
// 歌詞クイズ：開始の前に分かるように、この端末に歌詞が1曲も無いときは［開始する］の上に案内とボタンを出す
// 【2026-12-15 v450 polish2】音源の要るモード（ランダム再生・アウトロ・一瞬チャレンジ・タイムアタック）の準備画面も同じ形にする
// （今までは設定して［開始する］を押して初めて、音源が無いと分かった）。パーティー対戦は［開始前チェックへ］で確かめるので外す。
// 案内は開いてすぐ見える所（最初の設定の欄の上）。貼り付く［開始する］の帯の中には入れない（設定の上に重なるため）
const AUDIO_SETUP_PROMPT_TEXT = "この端末には、まだ音源が入っていません（このゲームには音源が要ります）。";
const SETUP_DATA_PROMPTS = {
  lyricsQuizSetup: { screenId: "lyrics-quiz-setup-screen", id: "lyrics-quiz-data-prompt", getIds: getImportedLyricsSongIds, text: "この端末には、まだ歌詞が入っていません（歌詞クイズには歌詞のデータが要ります）。" },
  randomPlaybackSetup: { screenId: "random-playback-setup-screen", id: "random-playback-audio-data-prompt", getIds: getImportedSongIds, text: AUDIO_SETUP_PROMPT_TEXT },
  outroQuizSetup: { screenId: "outro-quiz-setup-screen", id: "outro-quiz-audio-data-prompt", getIds: getImportedSongIds, text: AUDIO_SETUP_PROMPT_TEXT },
  instantChallengeSetup: { screenId: "instant-challenge-setup-screen", id: "instant-challenge-audio-data-prompt", getIds: getImportedSongIds, text: AUDIO_SETUP_PROMPT_TEXT },
  timeAttackSetup: { screenId: "time-attack-setup-screen", id: "time-attack-audio-data-prompt", getIds: getImportedSongIds, text: AUDIO_SETUP_PROMPT_TEXT },
};
onScreenChange((screenName) => {
  const prompt = SETUP_DATA_PROMPTS[screenName];
  if (!prompt) return;
  const anchor = document.querySelector(`#${prompt.screenId} fieldset`);
  syncSetupDataPrompt({ anchor, id: prompt.id, text: prompt.text, getIds: prompt.getIds });
});
// 【v451 review・§12】音源（歌詞クイズは歌詞）が1曲も無いときは、［開始する］を灰色にして理由を添える（押しても始まらないと分かるように）
installSetupStartGates({ onScreenChange, getIds: { audio: getImportedSongIds, lyrics: getImportedLyricsSongIds } });
// 【v451 review・§12】画像を読み込めなかったとき（オフライン・通信が遅い・画像が消えた）に、壊れた画像の印を出さない最後の守り
installImageErrorGuard();

// ===== 【v470 係G2】「戻る」で元の画面・元の位置へ：控え役（js/backVisitStack.js）の登録 =====
// リンクで飛ぶ直前に写し、［戻る］でその先を離れたら戻す。どれも端末のメモリの中だけ（保存・送信しない）。
// 見えている画面（戻った先）の中身は描き直さない（visibleScreen）。ゲーム・対戦の画面と、その戻り先は入れない（ゲームのルール・進行は変えない）。
// 1) 画面ごとに覚えていたスクロール位置（navigateWithScrollMemory の screenScrollPositions）
backVisitStack.register("scrollPositions", {
  capture: () => new Map(screenScrollPositions),
  restore: (snapshot, { visibleScreen }) => {
    snapshot.forEach((y, screenName) => {
      if (screenName !== visibleScreen) screenScrollPositions.set(screenName, y);
    });
  },
});
// 2) 戻り先と、一覧へ戻すときの位置（画面の外の変数）。飛んだ先で上書きされると、さらに［戻る］で別の画面へ行ってしまうため
backVisitStack.register("returnTargets", {
  capture: () => ({
    memberDetailReturnScreen,
    membersReturnScreen,
    discographyScrollY,
    membersScrollY,
    qaReturnScreen,
    lyricsSearchReturnScreen,
    liveHubReturnScreen,
    centersReturnScreen,
    anniversaryReturnScreen,
    tvAppearancesReturnScreen,
    tvVarietyReturnScreen,
    goodsReturnScreen,
    youtubeAppearancesReturnScreen,
    officialNewsReturnScreen,
    calendarReturnScreen,
    cdBonusReturnScreen,
    cdSalesReturnScreen,
    liveCallReturnScreen,
    guideReturnScreen: getGuideReturnScreenId(),
    // 検索・質問AI などから開いた画面の「戻る先」の記録（searchReturn）。途中の画面から別のリンクで飛ぶと、前の記録が消えていた
    // （全体検索 → A さん → 歴代センター → B さん → 戻る×3 で、全体検索ではなくメンバー紹介へ行った）
    searchReturn,
  }),
  restore: (s) => {
    searchReturn = s.searchReturn;
    ({ memberDetailReturnScreen, membersReturnScreen, discographyScrollY, membersScrollY, qaReturnScreen, lyricsSearchReturnScreen } = s);
    ({ liveHubReturnScreen, centersReturnScreen, anniversaryReturnScreen, tvAppearancesReturnScreen, tvVarietyReturnScreen, goodsReturnScreen } = s);
    ({ youtubeAppearancesReturnScreen, officialNewsReturnScreen, calendarReturnScreen, cdBonusReturnScreen, cdSalesReturnScreen, liveCallReturnScreen } = s);
    setGuideReturnScreenId(s.guideReturnScreen);
  },
});
// 3) 使い回している画面の中身：楽曲一覧（タブ・検索語・開いている欄）・メンバーのページ（どの人）・作品のページ（どの作品）・
//    ＝LOVEについて（どのタブ）・ライブ（表示の積み重ね）
backVisitStack.register("songlist", {
  capture: () => captureSongListViewState(),
  restore: (snapshot, { visibleScreen }) => {
    if (visibleScreen !== "songlist") restoreSongListViewState(snapshot);
  },
});
backVisitStack.register("memberDetail", {
  capture: () => getOpenedMemberId(),
  restore: (memberId, { visibleScreen }) => {
    if (visibleScreen === "memberDetail" || !memberId || memberId === getOpenedMemberId()) return;
    openMemberDetail(SONGS, MEMBERS, MEMBER_PROFILES, MEMBER_ACTIVITIES, memberId);
  },
});
backVisitStack.register("workDetail", {
  capture: () => getOpenedWorkId(),
  restore: (workId, { visibleScreen }) => {
    if (visibleScreen === "workDetail" || !workId || workId === getOpenedWorkId()) return;
    openWorkDetail(SONGS, DISCOGRAPHY, workId);
  },
});
backVisitStack.register("discographyTab", {
  capture: () => getActiveDiscographyTab(),
  restore: (tab, { visibleScreen }) => {
    if (visibleScreen !== "discography" && tab && tab !== getActiveDiscographyTab()) activateDiscographyTab(tab);
  },
});
backVisitStack.register("liveHub", {
  capture: () => captureLiveHubState(),
  restore: (snapshot, { visibleScreen }) => {
    if (visibleScreen !== "liveHub") restoreLiveHubState(snapshot);
  },
});
// ===== 【v471 back・本人の依頼 §8・§9】「戻る」で元へ：控え役の追加 =====
// 4) 飛ぶ前に開いていたシート（「今日はイコラブの何の日？」・アプリのお知らせ）。［戻る］でその画面へ帰ったら開き直す。
//    ホームの上のシートから飛んだときも、この控えだけは残す（keepsFrame。ほかの控えはホームへ帰ったら今までどおり捨てる）
backVisitStack.register("originSheet", {
  capture: () => pendingOriginSheet,
  keepsFrame: (origin) => Boolean(origin),
  restore: (origin, { visibleScreen }) => {
    if (origin && visibleScreen === origin.screen) reopenOriginSheet(origin);
  },
});
// 5) カレンダーの見え方（週間・月間一覧・カレンダー、見ていた週・月・日、種類・メンバーの絞り込み、過去の予定の開閉、開いていた予定）。
//    カレンダーは1つの画面を使い回すので、途中で別の条件のカレンダーを開くリンク（質問AI・何の日のシートの「カレンダーで見る」など）を
//    通ったあと［戻る］で帰ると、元の条件が消えていた。見えている画面がカレンダーのときは、同じ条件なら描き直さない
backVisitStack.register("calendar", {
  capture: () => captureCalendarViewState(),
  restore: (snapshot, { visibleScreen }) => restoreCalendarViewState(snapshot, { visible: visibleScreen === "calendar" }),
});
// 6) 図鑑の中の条件（CD売上：タブ・選んだ作品・開いた欄／テレビ出演：条件・開いた年・続きの件数／音楽番組：条件・件数・開いた回）。
//    作品のページ・メンバーのページ・曲のページなどから同じ図鑑を別の条件で開き直したあと、［戻る］で帰ると元の条件が消えていた。
//    見えている画面（戻った先）は描き直さない（その画面の条件は、そもそも変わっていない）
backVisitStack.register("cdSales", {
  capture: () => captureCdSalesViewState(),
  restore: (snapshot, { visibleScreen }) => {
    if (visibleScreen !== "cdSales") restoreCdSalesViewState(snapshot);
  },
});
backVisitStack.register("tvVariety", {
  capture: () => captureTvVarietyViewState(),
  restore: (snapshot, { visibleScreen }) => {
    if (visibleScreen !== "tvVariety") restoreTvVarietyViewState(snapshot);
  },
});
backVisitStack.register("tvAppearances", {
  capture: () => captureTvAppearancesViewState(),
  restore: (snapshot, { visibleScreen }) => {
    if (visibleScreen !== "tvAppearances") restoreTvAppearancesViewState(snapshot);
  },
});
