// PWA化のためのService Worker。
// アプリ本体（HTML/CSS/JS等）をキャッシュし、オフラインでも起動できるようにする。
//
// 音源ファイルはここでは扱わない。音源はネットワーク経由で配信せず、
// 利用者が選んだファイルをIndexedDBに保存する設計になっているため
// （js/audioStorage.js参照）、Service Workerがキャッシュする対象にはならない。
//
// 新しいバージョンを配信したいときは、CACHE_VERSIONの値を必ず上げること。
// 上げないと、ブラウザが「内容が変わっていない」と判断し、更新が反映されない。
// 【2026-12-03 公開候補（質問AI R18＋聖地巡礼）】公開中の v422 と、ローカルの作業で使った番号（R16〜R18 の v423〜v426・聖地巡礼の v422-seichi-dev1）の
// どれとも重ならない v427 にした（統合候補1：integration/r18-seichi-release-candidate 63c15d8）。
// 【2026-12-03 夕方 統合2（＋音楽のバックグラウンド再生）】統合候補1（v427）とも分けるため v428 にする。キャッシュの名前は番号だけで決まる
// 【2026-12-05 v437 公開候補】本人の iPhone での確認のあとの総合リニューアル（推しフォトスタジオ・聖地巡礼〈海外21か所・場所の写真〉・質問AI R24〜R27・
// 自動更新の索引・操作の見直し・更新の4つの穴の直し）。本人が確かめるまで公開しない（integration/rc6-v437）
const CACHE_VERSION = "v473";
const CACHE_NAME = `equal-love-intro-quiz-${CACHE_VERSION}`;

// キャッシュするアプリ本体のファイル一覧。
// 新しいJSファイルなどを追加したときは、ここにも追記すること（忘れるとそのファイルだけ
// オフライン時に読み込めなくなる）。
// 【2026-11-XX追記・実機バグ調査：仕様総監査で確認】js/*SecurityRules.js
// （audioTroubleRecoverySecurityRules.js・lyricsQuizBattleSecurityRules.js・
// onlineBattleMatchInvalidationSecurityRules.js）とtests.html／tests/配下は、
// 本番のindex.htmlからは一切importされないテスト専用ファイルのため、意図的にここへは
// 含めていない（アプリ本体の動作には影響しない）。
const APP_SHELL_FILES = [
  "./",
  "./index.html",
  "./guide-data-pack.html",
  "./movie-lab.html",
  // 【2026-12-24 v463 pp11】プライバシーポリシー（アプリの JS を読まない静的なページ）。オフラインでも開けるよう事前に保存する
  "./privacy.html",
  "./css/privacy.css",
  "./js/privacyPolicyLink.js", // YouTube の2つの画面から privacy.html へつなぐ小さな部品
  "./js/youtubeConsent.js", // 【2026-12-25 v465 pp12】YouTube の機能を初めて使う前の同意（入口で import() する。オフラインでも出せるように）
  "./js/youtubeConsentState.js", // 【2026-12-26 v466 pp13】同意の印だけを見る小さな部品（起動で読む。同意の前は YouTube から取った情報を出さない）
  "./js/youtubeConsentHint.js", // 【2026-12-27 v467 pp14】「YouTube の機能を使う」の小さな案内（楽曲一覧・お知らせ。起動で読む小さな部品）
  "./js/youtubeConsentRevoke.js", // 【2026-12-27 v467 pp14】設定の「YouTube の機能の同意」（取り消し。押したときに import() する。オフラインでも開けるように）
  "./manifest.json",
  "./favicon.svg",
  "./assets/icons/apple-touch-icon.png",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/images/center-celebration-oba-natsunagori.webp",
  "./assets/images/celebration-yume-no-tsuzuki.webp",
  "./assets/images/guide/datapack-iphone-step1-share.png",
  "./assets/images/guide/datapack-iphone-step2-save-to-files.png",
  "./assets/images/guide/datapack-iphone-step3-recent-files.png",
  "./assets/images/guide/datapack-iphone-step4-open.png",
  "./assets/images/guide/datapack-android-step-zip-preview.webp",
  "./assets/images/guide/datapack-android-step-recent-files.webp",
  // 【2026-10-30追加】新しいライブコールの曲のページ：3つのモードのカードの見本（本物の画面をダミーの文字で撮ったもの）
  "./assets/images/live-call-previews/sheet.webp",
  "./assets/images/live-call-previews/live.webp",
  "./assets/images/live-call-previews/karaoke.webp",
  // 【2026-11-01 nx-live】ライブコール・カラオケの動く見本（live.mp4・karaoke.mp4）は、わざと入れない：
  // iPhone の Safari は動画を範囲の指定つきで読みに来るが、下の fetch はキャッシュの全体を返すので、再生できないことがある。
  // ネットにつながっていれば普通に読み込み、つながっていなければ上の静止画を出す（js/liveCallPreviewMotion.js）
  // 【2026-12-06 v439 フォント】ここから：アプリのフォント（M PLUS Rounded 1c・OFL）。CSS（端末用・Windows 用）と、ホームで使う端末用の1つ目の分（かな・英数字・記号・ホームの字）×3つの太さだけを事前保存する。
  // ほかの分（アプリのデータの字・それ以外の字）は、画面に出たときに読み、下の「文字の形の箱」に残す（全部を最初に取ると 1 太さ 1.3MB になるため）。Windows 用のヒントつきの分も、出たときに読んで箱に残す
  "./css/fonts.css",
  "./css/fonts-hinted.css",
  "./assets/fonts/mplusrounded1c-400-00.776e0c136f.woff2",
  "./assets/fonts/mplusrounded1c-700-00.0f06f61b49.woff2",
  "./assets/fonts/mplusrounded1c-800-00.4f0823a7e1.woff2",
  // 【2026-12-06 v439 フォント】ここまで
  "./css/style.css",
  "./css/callText.css",
  // 【2026-10-28追加】ライブページ・センター表・フレンドの重複整理・歌詞クイズの重複フレーズ対策
  "./css/liveHub.css",
  "./css/centersTable.css",
  "./css/centerSheet.css",
  "./css/friendsFix.css",
  // 【2026-10-30追加】リニューアル第2段階：ホーム（案B）・まとめ画面・端末の「戻る」
  "./css/homeRenewal.css",
  "./css/homeInfo.css", // 【2026-12-07 v442】ホームの上の4つのカード・今日の予定・お知らせのベル
  "./css/liveCall.css",
  "./css/karaokeStage.css",
  "./css/callSpectacle.css",
  "./css/songPick.css", // 【2026-11-01 r8-music】曲を選んで再生
  "./css/infoReport.css", // 【v451 report】「この情報が違うかも」
  "./css/uxV452.css", // 【v452 ux】初めての人の目線の小さな見た目の直し
  "./css/compactInfoV453.css", // 【v453 research2】雑誌の小さな行・楽曲一覧の［…］メニュー
  "./css/quizSetup.css", // 【2026-12-04 v437 操作の見直し】設定画面の詳細設定・貼り付く［開始する］
  "./css/titleGuide.css", // 【v472 titles】設定画面の［称号 n/m］・挑戦中の帯
  "./css/guides.css", // 【2026-10-31追加】遊び方・機能ガイド／ゲームの遊び方・記録
  "./css/oshiBadgeTiers.css", // 【2026-11-01追加】特別な称号の勲章（4段階）
  "./js/homeScreen.js",
  "./css/homeMembers.css", // 【2026-11-03 R10-3】ホームの「メンバーを知る」
  "./css/firstRunGuide.css", // 【2026-12-15 v451 guide】ホームの「はじめての方へ」・ホームの長さの見直し
  "./js/homeMembersSection.js",
  "./js/appHistory.js",
  "./js/appNavigationStack.js",
  "./js/backVisitStack.js", // 【v470 係G2】「戻る」で元の画面の状態へ戻す控え
  "./js/floatingBack.js",
  "./js/liveHubScreen.js",
  // 【2026-12-15 v451 live】このセトリで予習・復習（聴く・クイズ・コール・アルバム）
  "./js/setlistPractice.js",
  "./js/setlistPracticePlan.js",
  // 【2026-12-04新設】公式で発表されたライブ・新しい MV（自動取得）
  "./js/autoLiveMv.js",
  "./js/centerTable.js",
  "./js/centerSheet.js",
  "./js/centerSheetView.js",
  "./js/fanProfilesIdentity.js",
  "./js/lyricsQuestionUniqueness.js",
  "./js/data/lyricsSupersededVersions.js",
  "./js/data/lyricsUniquenessManualList.js",
  // 【2026-10-28追加】アカウントの恒久対策・歌詞クイズ対戦の互換性
  "./js/uidMergeQueue.js",
  "./js/identityDataComparison.js",
  "./js/identityMergeRunner.js",
  "./js/accountRecovery.js",
  "./js/accountRecoveryPanel.js",
  "./js/lyricsQuizBattleCompatibility.js",
  "./js/lyricsBattleDerivedCache.js",
  // 【2026-10-29追加】歌詞パックで上書きする前の控え（1曲ごとに戻せる）
  "./js/lyricsBackupStorage.js",
  "./js/main.js",
  "./js/bootWatchdog.js", // 【2026-12-15 v451 verify】起動の見張り（index.html が main.js より前に読む）
  "./js/serviceWorkerUpdateCheck.js", // 【2026-12-04 v437】裏から戻したときにも新しい版を確かめる（main.js が起動時に読む）
  "./js/onboardingScreen.js",
  "./js/firstRunGuide.js", // 【2026-12-15 v451 guide】初めての端末だけのホームの案内
  "./js/guideScreen.js",
  // 【2026-10-31追加】ゲームの遊び方・記録（説明のデータは全体のガイドと共通）
  "./js/gameGuideScreen.js",
  "./js/data/gameGuideContent.js",
  "./js/storagePersistence.js",
  "./js/data/guideContent.js",
  "./js/state.js",
  "./js/quiz.js",
  "./js/questionSource.js",
  "./js/onlineBattleSongSourceUi.js",
  "./js/score.js",
  "./js/timer.js",
  "./js/audio.js",
  "./js/audioDiagnosticLog.js",
  "./js/audioStorage.js",
  "./js/audioPreview.js",
  "./js/audioTroubleClassification.js",
  "./js/quizAudioErrorPolicy.js",
  "./js/audioTroubleRecovery.js",
  "./js/audioTroubleRecoveryFirebase.js",
  "./js/onlineAudioReportValidity.js",
  "./js/onlineParticipantIcon.js",
  "./js/availableSongs.js",
  "./js/dataPackImport.js",
  "./js/zipPackImport.js",
  "./js/contentHash.js",
  "./js/backupSync.js",
  "./js/backupAdmin.js",
  "./js/adminBackupScreen.js",
  "./js/debugAudioLogScreen.js",
  "./js/viewportDiagnosticLog.js",
  "./js/lobbyRenderDiagnosticLog.js",
  "./js/lyricsStorage.js",
  "./js/lyricsSync.js",
  "./js/lyricsFullscreen.js",
  "./js/scrollLock.js",
  "./js/viewportMeasurement.js",
  "./js/sfx.js",
  "./js/soundManager.js",
  "./js/soundSettingsScreen.js",
  "./js/quickSfxSettingsPanel.js",
  "./js/highscore.js",
  "./js/screens.js",
  "./js/decorations.js",
  "./js/songlist.js",
  "./js/youtubeThumbnail.js",
  // 【2026-12-15 v451 review】画像の代わりの表示・間違えた曲から復習・音源が無いときの［開始する］
  "./js/imageFallback.js",
  "./js/missedSongReview.js",
  "./js/selfBestRules.js", // 【v452 games】自己ベストに数えてよい回の決まり
  "./js/customQuizAnswerScope.js", // 【v453 games2】問題をつくるの選択肢の範囲「選んだ曲だけ」
  "./js/setupStartGate.js",
  "./css/reviewFlow.css",
  "./js/specialModeIcons.js",
  "./js/achievementDefinitions.js",
  "./js/achievementEvaluation.js",
  "./js/achievementProgress.js",
  "./js/achievementDisplay.js",
  "./js/achievementList.js",
  "./js/achievementIcons.js",
  "./js/oshiBadge.js",
  "./js/badgeIdentity.js",
  "./js/responseTime.js",
  "./js/asyncTimeout.js",
  "./js/networkLoadState.js",
  "./js/speedAchievementProgress.js",
  "./js/history.js",
  "./js/weakSongStats.js",
  "./js/shuffleWeakSongStats.js",
  "./js/outroWeakSongStats.js",
  "./js/lyricsQuizWeakSongStats.js",
  "./js/instantChallengeWeakSongStats.js",
  "./js/instantChallengeClearStore.js",
  "./js/instantChallengeScreen.js",
  "./js/instantChallengeQuestionBuilder.js",
  "./js/localReplayCountdown.js",
  "./js/normalQuizTimeScore.js",
  "./js/outroQuizTimeScore.js",
  "./js/playHistory.js",
  "./js/historyScreen.js",
  "./js/historyDetailScreen.js",
  "./js/specialModesScreen.js",
  "./js/weakSongsScreen.js",
  "./js/callStorage.js",
  "./js/callSync.js",
  "./js/liveCallModeScreen.js",
  "./js/karaokeSync.js",
  "./js/karaokeSyncScreen.js",
  "./js/karaokeStage.js",
  "./js/callSpectacle.js",
  "./js/callKinds.js",
  "./js/callTapSeek.js",
  "./js/callGuidePanel.js",
  "./js/callGuideStorage.js",
  "./js/timeAttackScore.js",
  "./js/timeAttackScreen.js",
  "./js/timeAttackHistory.js",
  "./js/timeAttackHistoryScreen.js",
  "./js/timeAttackHistoryDetailScreen.js",
  "./js/timeAttackLeaderboard.js",
  "./js/timeAttackLeaderboardSync.js",
  "./js/timeAttackLeaderboardScreen.js",
  "./js/rankingCandidateStore.js",
  "./js/rankingCandidateAutoSync.js",
  "./js/onlineBattleSongPicker.js",
  "./js/onlineBattlePlaylistPicker.js",
  "./js/onlineBattleSongListConfirmModal.js",
  "./js/randomPlaybackEngine.js",
  "./js/randomPlaybackScore.js",
  "./js/randomPlaybackScreen.js",
  "./js/lyricsSegmentEngine.js",
  "./js/lyricsQuizEngine.js",
  "./js/answerButtonInteraction.js",
  "./js/answerPoolBrowseUi.js",
  "./js/lyricsQuizQuestionBuilder.js",
  "./js/lyricsQuizRunState.js",
  "./js/lyricsQuizHintReview.js",
  "./js/lyricsQuizScore.js",
  "./js/lyricsQuizScreen.js",
  "./js/revealAudioPreference.js",
  "./js/quizSetupMemory.js", // 【2026-12-04 v437 操作の見直し】設定画面の前回の設定
  "./js/titleChallenge.js", // 【v472 titles】モードごとの称号・挑戦のプリセット（DOM を使わない）
  "./js/titleGuide.js", // 【v472 titles】設定画面の［称号 n/m］・［この称号に挑戦する］・挑戦中の帯
  "./js/quizModeLabel.js",
  "./js/seededRandom.js",
  "./js/bitCode.js",
  "./js/localBattle.js",
  "./js/localBattleScreen.js",
  "./js/localBattleResult.js",
  "./js/localBattleResultScreen.js",
  "./js/partyBattleState.js",
  "./js/partyBattleInput.js",
  "./js/partyBattleVoice.js",
  "./js/partyBattleStorage.js",
  "./js/partyBattleEngine.js",
  "./js/partyBattleScreen.js",
  "./js/partyBattleLazy.js", // 【2026-12-24 v463 perf11】パーティー対戦の画面を、［パーティー対戦］を初めて押したときに読む入口
  "./js/songGroupSelectList.js",
  "./js/songGrouping.js",
  "./js/partyBattlePlayScreen.js",
  "./js/songNameMatcher.js",
  "./js/songSearch.js",
  "./js/playbackFrameTicker.js",
  "./js/searchNormalize.js",
  "./js/searchResultUi.js",
  "./js/appSearchIndex.js",
  "./js/appSearchScreen.js",
  "./js/lyricsSearch.js",
  "./js/lyricsSearchScreen.js",
  "./js/data/appSearchFeatures.js",
  "./js/liveGuideScreen.js",
  "./js/data/liveGuideContent.js",
  // 【2026-10-27追加】歴代センター一覧・ライブのセットリスト
  "./js/centersScreen.js",
  "./js/anniversaryScreen.js",
  "./js/anniversaryHistoryModel.js",
  "./js/tvAppearancesScreen.js",
  "./js/tvAppearanceModel.js",
  "./js/data/anniversaryHistory.js",
  "./js/data/tvAppearances.js",
  "./css/historyPages.css",
  // 【2026-10-31追加】CD売上・チャート記録
  "./css/cdSales.css",
  "./js/cdSalesScreen.js",
  "./js/cdSalesModel.js",
  "./js/data/cdSales.js",
  // 【2026-11-01追加】歴代グッズ図鑑（画像は持たない。公式 X の投稿の埋め込みは下の fetch で素通し）
  "./css/goods.css",
  "./js/goodsScreen.js",
  "./js/lazyInfoScreens.js", // 【2026-12-24 v463 perf11】グッズ図鑑・音楽番組・周年ヒストリーの画面を初めて開いたときに読む入口
  "./js/goodsModel.js",
  "./js/goodsEmbed.js",
  "./js/data/goods.js",
  // 【2026-11-02追加】YouTube 出演図鑑（サムネイルは i.ytimg.com の画像。下の fetch で素通しにしてキャッシュしない）
  "./css/youtubeAppearances.css",
  "./js/youtubeAppearancesScreen.js",
  "./js/youtubeAppearancesModel.js",
  "./js/youtubeAppearanceClassifier.js",
  "./js/data/youtubeAppearances.js",
  // 【2026-11-02追加】CD・特典映像図鑑（ジャケットの画像は持たない）
  "./css/cdBonus.css",
  "./js/cdBonusScreen.js",
  "./js/cdBonusModel.js",
  "./js/data/cdBonus.js",
  // 【R11-qa】質問AI（オフラインでも答えられるように）
  "./css/qa.css",
  "./js/qaScreen.js",
  "./js/clipboardCopy.js", // 【v451 report】コピーの共通の部品（質問AI・「この情報が違うかも」）
  "./js/infoReport.js", // 【v451 report】「この情報が違うかも」の報告の文
  "./js/infoReportPanel.js", // 【v451 report】「この情報が違うかも」の入口と欄
  "./js/qaEntry.js", // 【2026-12-05 v438 軽さ】質問AI の入口（画面の部品は押したときに読む。オフラインでも開けるよう、ここに入れる）
  // 【2026-12-03】質問AI の答えの見せ方（まず答え・見える注意・詳しく見る）
  "./js/qaAnswerView.js",
  // 【2026-12-03】質問AI のマイク入力（声を文字にして入力欄に入れるだけ）
  "./js/qaVoiceInput.js",
  // 【v447 ui】質問AI の入力欄の決まり（Enter・変換中・高さ）と、答えの形（順位・表・一覧・手順）を描く部品
  "./js/qaComposer.js",
  "./js/qaDisplayView.js",
  // 【2026-12-07 v441】許可（マイク・位置情報・カメラ）の状態を裏で確かめる小さな部品
  "./js/permissionMemory.js",
  "./js/qaEngine.js",
  "./js/qaText.js",
  "./js/qaNewsBridge.js",
  "./js/data/qaPhrases.js",
  "./js/data/qaSuggestions.js",
  "./js/data/qaFeatureIndex.js",
  "./js/data/qaKanaWords.js",
  // 【2026-11-03】データの読み込み（データの本体 data/youtube-appearances.json は APP_SHELL に入れない。network-first）
  "./js/youtubeAppearanceData.js",
  // 【2026-11-03 R11】出演者の確かさ（確認済み・一部確認・推定・未確認）
  "./js/youtubeAppearanceAudit.js",
  // 【2026-11-01追加】テレビ出演（バラエティ・情報番組）
  "./css/tvVariety.css",
  "./js/tvVarietyScreen.js",
  "./js/tvVarietyModel.js",
  "./js/data/tvVariety.js",
  "./js/centerChart.js",
  "./js/setlistView.js",
  "./js/liveSetlistStats.js",
  "./js/releaseStatus.js", // 【v460 auto9】日付で変わる「発売予定・本日発売」などの共通の部品
  "./js/data/centerSources.js",
  "./js/data/setlists.js",
  "./js/callTextLayout.js",
  "./js/callTextEdits.js",
  // 【2026-10-31新設】名前コールの判定（メンバーカラー）
  "./js/callNameColors.js",
  "./js/data/callNameDictionary.js",
  "./js/callTextView.js",
  "./js/data/callTextPlacements.js",
  "./js/liveCallTextModeFlag.js",
  // 【2026-10-30新設・リニューアル第3〜5段階】新しいライブコール・完成版コールデータの読み込み・演出・コール優先スクロール
  "./js/callReleaseImport.js",
  "./js/callReleasePack.js",
  "./js/callReleaseImportUi.js",
  // 【2026-10-30新設】データ管理の「最新版データを読み込む」
  "./js/unifiedPackImport.js",
  "./js/unifiedPackImportUi.js",
  "./js/dataStatusCheck.js",
  "./js/dataStatusShare.js",
  "./js/liveCallData.js",
  "./js/liveCallScreen.js",
  "./js/dataImportPrompt.js", // 【v438 I-11】データが無い人に「データを入れる画面へ」のボタン
  "./js/liveCallNames.js",
  "./js/liveCallModeTabs.js",
  "./js/liveCallPreviewMotion.js", // 【2026-11-01 nx-live】曲のページのカードの動く見本（見えている間だけ再生）
  "./js/callEffects.js",
  "./js/callEffectsRenderer.js",
  "./js/shoutWords.js",
  "./js/callFollow.js",
  "./js/data/callEffects.js",
  "./js/firebaseClient.js",
  // 【2026-12-05 v438】試験版（PC の試験用の配信）の印と、試験版のときだけ読む札・説明（本番では印が無いので札は読まれない）
  "./js/previewBuild.js",
  "./js/firebaseConnectionGuard.js",
  "./js/previewBuildUi.js",
  "./js/onlineBattle.js",
  "./js/onlineBattlePresence.js",
  "./js/onlineBattleMatchProgress.js",
  "./js/onlineBattleLobbyReturnPrompt.js",
  "./js/answerConfirmPrompt.js",
  "./js/onlineBattleHostTransitionPayloads.js",
  "./js/onlineBattleSongAvailability.js",
  "./js/onlineBattleSongAvailabilityPayloads.js",
  "./js/onlineBattleQuizCatalog.js",
  "./js/onlineBattleResume.js",
  "./js/questionRepeatAvoidance.js",
  "./js/onlineBattleReportGuards.js",
  "./js/onlineLyricsHintProgress.js",
  "./js/onlineBattleCollaborativeSelection.js",
  "./js/onlineBattleCollaborativeSelectionPayloads.js",
  "./js/onlineBattleScreen.js",
  "./js/onlineBattleLazy.js", // 【2026-12-24 v463 perf11】オンライン対戦の画面を、［オンライン対戦］を押したときに読む入口
  "./js/onlineBattleRulesContent.js",
  "./js/onlineBattleStartSettings.js",
  "./js/battleQuestionBreakdown.js",
  "./js/battleQuestionBreakdownUi.js",
  "./js/onlineBattleMatchConfirmationPayloads.js",
  "./js/onlineBattleCollaborativeSelectionUi.js",
  "./js/onlineBattleResultReturnState.js",
  "./js/onlineBattleRevealTiming.js",
  "./js/onlineBattleStatusTransitionPayloads.js",
  "./js/onlineBattleLeaveMatchPrompt.js",
  "./js/onlineBattleResultLeavePrompt.js",
  "./js/onlineBattleResultHomePrompt.js",
  "./js/onlineInstantBattleScreen.js",
  "./js/instantBattleMatchProgress.js",
  "./js/instantBattleFirebase.js",
  "./js/onlineInstantCoopBattleScreen.js",
  "./js/instantCoopMatchProgress.js",
  "./js/instantCoopBattleFirebase.js",
  "./js/onlineLyricsQuizBattleScreen.js",
  "./js/lyricsQuizStealClaimTrust.js",
  "./js/lyricsQuizMatchProgress.js",
  "./js/lyricsQuizBattleFirebase.js",
  "./js/lyricsQuizBattleFirebasePayloads.js",
  "./js/lyricsQuizBattleTiming.js",
  "./js/lyricsQuizBattleUi.js",
  "./js/battleModes/index.js",
  "./js/battleModes/timeAttackBattleMode.js",
  "./js/battleModes/randomPlaybackBattleMode.js",
  "./js/battleModes/lyricsQuizBattleMode.js",
  "./js/battleModes/outroBattleMode.js",
  "./js/battleModes/instantBattleMode.js",
  "./js/battleModes/instantCoopBattleMode.js",
  "./js/battleRules/index.js",
  "./js/battleRules/sharedDefaults.js",
  "./js/battleRules/classicRule.js",
  "./js/battleRules/stealRule.js",
  "./js/battleRules/comboRule.js",
  "./js/customQuizScreen.js",
  "./js/customQuizPresets.js",
  "./js/customQuizPresetsScreen.js",
  "./js/memberUtils.js",
  "./js/playerProfile.js",
  "./js/playerScreen.js",
  "./js/oshiMembers.js",
  "./js/fanProfilesScreen.js",
  "./js/fanProfileCard.js",
  "./js/publicProfileSync.js",
  "./js/publicProfilePayloads.js",
  "./js/presencePayloads.js",
  "./js/serverClock.js",
  "./js/presenceDiagnostics.js",
  "./js/presenceSync.js",
  "./js/roomInvitePayloads.js",
  "./js/roomInvites.js",
  "./js/roomInviteUi.js",
  "./js/playInvitePayloads.js",
  "./js/playInvites.js",
  "./js/playInviteUi.js",
  "./js/adminConfig.js",
  "./js/adminAccess.js",
  "./js/backupOwnership.js",
  "./js/uidSupersession.js",
  "./js/identityBootstrap.js",
  "./js/identityRules.js",
  "./js/uidRepairPlanner.js",
  "./js/adminUidRepair.js",
  "./js/adminUidRepairScreen.js",
  "./js/favoriteSongs.js",
  "./js/playlists.js",
  "./js/playlistScreen.js",
  "./js/playlistAddSongsScreen.js",
  "./js/playbackCoordinator.js",
  "./js/continuousPlay.js",
  // 【2026-12-03追加・音楽のバックグラウンド再生の改善】再生の中身・ロック画面との連携・端末の判定・再生の記録
  "./js/continuousPlayEngine.js",
  "./js/mediaSessionBridge.js",
  "./js/audioPlatform.js",
  "./js/musicPlaybackDiagnostics.js",
  // 【2026-12-03 夕方追加】止まった場面の候補（記録の要約）・開発者向けの道具（切り替え方・印）
  "./js/musicStopAnalysis.js",
  "./js/musicDevTools.js",
  "./js/continuousPlayScreen.js",
  "./js/continuousPlayQueueScreen.js",
  "./js/songPickSelection.js", // 【2026-11-01 r8-music】曲を選んで再生
  "./js/continuousPlayQueuePlan.js",
  "./js/songPickScreen.js",
  "./js/miniPlayer.js",
  "./js/discographyScreen.js",
  "./js/membersScreen.js",
  "./js/data/songs.js",
  "./js/data/audioMetadata.js",
  "./js/data/members.js",
  "./js/data/memberProfiles.js",
  "./js/data/memberActivities.js",
  "./js/data/memberStageVoice.js",
  "./js/memberStageVoiceSection.js",
  "./js/data/commercials.js",
  "./js/commercialsSection.js",
  "./js/data/magazines.js",
  "./js/magazinesSection.js",
  "./js/data/groupActivities.js",
  "./js/data/liveHistory.js",
  "./js/data/discography.js",
  "./js/data/groupInfo.js",
  "./js/data/historyEvents.js",
  "./js/data/sisterGroups.js",
  "./js/data/upcomingRelease.js",
  "./js/data/songPenlightGuide.js",
  "./js/data/songCallCredits.js",
  "./js/data/mixAndKoujouGuide.js",
  "./js/centerCelebration.js",
  "./js/newSingleAnnouncement.js",
  // 【2026-11-03追加・R11 D】＝LOVE 最新情報（データの本体 data/official-news.json は APP_SHELL に入れない。network-first）
  "./css/officialNews.css",
  // 【2026-12-03 公開候補の確かめで追加】カレンダー（js/calendarCore.js）が起動時に読むのに、この一覧に無かった。
  // 無いと、ブラウザの普通のキャッシュが切れたあと（GitHub Pages は10分）に電波の無い所で開くと、アプリ全体が起動しない
  "./js/officialNewsCore.js",
  "./js/officialNewsData.js",
  // 【2026-12-04新設】CD 図鑑の「公式サイトで発表された作品（自動取得）」
  "./js/autoReleaseSection.js",
  "./js/officialNewsScreen.js",
  // 【2026-11-24新設】＝LOVEカレンダー（データの本体 data/official-schedule.json・土台は APP_SHELL に入れない。network-first）
  "./css/calendar.css",
  "./js/calendarCore.js",
  "./js/calendarData.js",
  "./js/calendarModel.js",
  "./js/calendarScreen.js",
  "./js/calendarViews.js", // 【2026-12-07 v442】週間・月間一覧・ホームの今日の予定
  "./js/calendarToday.js", // 【2026-12-27 v470】開いたら今日の予定がすぐ見える（今日より前の日の折りたたみ・次の週へ・何の日？のカード）
  "./js/calendarHome.js", // 【2026-12-07 v442】ホームの今日の予定の1行・小さな控え
  "./js/onThisDay.js", // 【2026-12-23 v460 otd9】今日はイコラブの何の日？（計算）
  "./js/onThisDayData.js", // 【2026-12-23 v460 otd9】同（既存のデータから出来事を作る）
  "./js/onThisDayHome.js", // 【2026-12-23 v460 otd9】同（ホームの1行・一覧のシート）
  "./js/calendarImage.js", // 【2026-12-07 v442】予定を画像で保存（押したときだけ読む）
  "./js/calendarIcs.js", // 【2026-12-07 v443】スマホのカレンダーに追加（.ics を端末の中で作る。押したときだけ読む）
  "./js/calendarFavorites.js", // 【2026-12-07 v443】気になる予定（☆・端末の中だけ）
  "./js/qaScheduleLink.js", // 【2026-12-07 v442】質問AI：週間・月間一覧で開く・推しメンの予定
  "./js/homeNewsSummary.js", // 【2026-12-07 v442】ホームの「最新情報」の小さな1行
  "./js/homeInfoMeta.js", // 【2026-12-19 v458 ui8】ホームの札の小さな説明を言葉の境目で折る
  "./js/qaCalendar.js",
  // 【2026-11-25新設】記念ポップアップの一覧
  "./css/celebrationArchive.css",
  "./js/celebrationArchiveScreen.js",
  // 【2026-12-02新設】メンバーの年齢・質問AIの予定の名前探し
  "./js/memberAge.js",
  "./js/qaEventSearch.js",
  // 【2026-12-02 R14】質問AI：条件を組み合わせた質問・会話の続き・セットリスト
  "./js/qaStructured.js",
  "./js/qaConversation.js",
  "./js/qaSetlist.js",
  "./js/qaMemberSongs.js",
  // 【2026-12-02 R15】条件の組み合わせ・メンバーの登録の文の検索・関連する登録情報
  "./js/qaConditions.js",
  "./js/qaMemberText.js",
  "./js/qaRelated.js",
  // 【2026-12-02 R16】前の答えの一覧を引き継ぐ会話
  "./js/qaResultSet.js",
  "./js/qaLiveShows.js",
  "./js/qaGuards.js",
  "./js/qaRefs.js",
  "./js/qaDialog.js",
  "./js/qaFrame.js",
  "./js/qaArith.js",
  "./js/qaDialogFrame.js",
  "./js/qaCompare.js",
  "./js/qaSetOps.js",
  "./js/qaTopicShift.js",
  "./js/qaMv.js",
  "./js/qaChain.js",
  "./js/qaActions.js",
  "./js/qaSources.js",
  "./js/qaSetlistRel.js",
  "./js/qaListOps.js",
  "./js/qaRecords.js",
  "./js/qaStatus.js",
  "./js/qaSeichiAsk.js",
  "./js/qaParaphrase.js",
  "./js/qaContextCarry.js",
  // 【v442 qa-r30】質問AI R30：聖地の根拠・記録の全文検索・一覧の中の比べ・関係の1段・会話の状態
  "./js/qaSeichiFacts.js",
  "./js/qaRecordSearch.js",
  "./js/qaListCompare.js",
  "./js/qaR30Hop.js",
  "./js/qaR30State.js",
  "./js/qaSlotFrame.js",
  "./js/qaCondEdit.js",
  "./js/qaFollowOps.js",
  "./js/qaNextQuestions.js",
  "./js/data/qaSeichiFacts.js",
  "./js/qaGuideRequest.js",
  "./js/qaBeginnerGuide.js", // 【2026-12-15 v451 guide】質問AI：はじめての人の「何から？」の道案内
  "./js/qaFeatureFacts.js",
  "./js/qaFeatureWords.js",
  "./js/qaV446Ops.js",
  "./js/qaV447Verify.js",
  "./js/qaMemberMetric.js",
  "./js/qaQuestionStruct.js",
  "./js/qaAnswerDisplay.js",
  "./js/qaHistory.js",
  "./js/qaCenterFacts.js",
  "./js/titleQuote.js",
  "./js/songParticipation.js",
  "./js/data/groupHistory.js",
  "./js/qaAppGuide.js",
  "./js/qaSeichiGuide.js",
  "./js/qaSeichiPlanner.js", // 【v470 係F】質問AI から巡礼プランナー・新着聖地への案内
  "./js/qaDeviceContext.js",
  "./js/data/qaAppGuide.js",
  "./js/data/qaSeichiTraits.js",
  "./js/qaMemberCommon.js",
  "./js/qaMemberSets.js",
  "./js/qaClauseChain.js",
  "./js/qaExprChain.js",
  "./js/qaAnswerKind.js",
  "./js/qaMultiAsk.js",
  "./js/qaRelease.js",
  "./js/qaBeginner.js",
  "./js/qaRoles.js",
  "./js/qaWorkTitles.js",
  "./js/qaWorkAsk.js",
  "./js/qaV460.js", // 【2026-12-23 v460 qa9】質問AI：再生回数・公式動画・何の日・最近追加した聖地
  "./js/qaV461.js", // 【2026-12-23 v461 qa10】質問AI：メンバーが中心の公式動画・センター曲の公式動画・公演の公式映像・今日発売の作品
  "./js/qaV463.js", // 【2026-12-24 v463 qa11】質問AI：MV ギャラリー（最近公開された公式動画・何万回以上の MV・最近の再生記念・曲の MV を見たい）
  "./js/qaMvTop30.js", // 【2026-12-27 v468 q15】質問AI：MV の再生回数 TOP30（一番再生されている MV・トップ10・○○は何位・センター曲の中で一番）
  "./js/qaReleaseWords.js", // 【2026-12-23 v460 qa9】質問AI：映像の発売日のあとの言葉（日付で）
  "./js/data/seichiRecentAdditions.js", // 【2026-12-23 v460 qa9】聖地の最近の追加の控え
  "./js/qaActivities.js",
  "./js/qaSongPaths.js",
  "./js/qaTvSongs.js",
  "./js/data/qaGlossary.js",
  "./js/qaSongFilter.js",
  "./js/qaMoreFacts.js",
  "./js/qaPeoplePaths.js",
  "./js/qaGroupFacts.js",
  "./js/qaSeichiOverseas.js", // 【v437 海外】質問AI：海外の聖地・海外で撮影した MV・海外のライブ
  // 【2026-12-03新設】聖地巡礼モード。地図のライブラリ（vendor/）も入れる（地図の画像〈タイル〉は入れない・下の fetch で素通し）
  "./css/seichi.css",
  "./js/seichiSchema.js",
  "./js/seichiOverseas.js", // 【v437 海外】海外の場所の決まり（国の表・地図の範囲・所在地の言い方）
  "./js/seichiModel.js",
  "./js/seichiStore.js",
  // 【v470 プランナー】中身の部品（画面を持たない計算・絞り込み・保存の形の確かめ）
  "./js/seichiPlanSanitize.js",
  "./js/seichiPlannerFacets.js",
  "./js/seichiNews.js",
  "./js/seichiPlannerZones.js",
  "./js/seichiPlanner.js",
  "./js/seichiShare.js",
  "./js/seichiMap.js",
  "./js/seichiScreen.js",
  "./js/seichiPlannerScreen.js", // 【v470】巡礼プランナー・新着聖地の画面
  "./js/seichiPlannerRun.js", // 【v471 resume】巡礼中の進み具合（再開のカード・バックアップ）
  "./css/seichiPlanner.css",
  "./js/seichiPhotoHooks.js",
  "./js/seichiCandidate.js",
  // 【2026-12-03 UX v2】絵（サムネイル・種類の絵）・使い方の図・MV 図鑑（どれも聖地巡礼を開いたときに読み込む）
  "./js/seichiArt.js",
  "./js/scrollKeep.js",
  "./js/moreLabel.js",
  "./js/seichiPlacePhoto.js",
  "./js/seichiEvidenceView.js", // 【v438】聖地の確かさ・時期の札の文字（CONTRACTS E） // 【v437】場所そのものの写真を出す部品（画像の assets/seichi-photos/ は事前キャッシュに入れない）
  "./js/data/seichiSpotPhotos.js", // 【v437】場所の写真のデータ（出典つき）
  "./js/seichiGuide.js",
  "./js/seichiOverlayCamera.js",
  "./js/seichiRecreateHelp.js", // 【v3】撮り方（確かめた情報／一般的な助言）・撮る前の短い図 // 【第3段階】参考の場面を重ねて撮るカメラ（写真の画面を開いたときだけ読み込む）
  "./js/seichiMvCatalog.js",
  "./js/data/seichiMvLedger.js",
  "./js/data/seichiSearchSummary.js", // 全体検索の小さな索引（起動時に読む）
  "./js/seichiSearchSummaryModel.js",
  // 【2026-12-03 第2段階】写真再現・巡礼アルバム・バックアップ（入口だけを起動時に読み込み、ほかは開いたときに読み込む。オフラインでも開けるよう、ここに入れる）
  "./js/seichiPhotoEntry.js",
  // 【2026-12-03 公開前の直し】起動時に読む入口と件数だけのファイル（データ本体は開いたときに読む。オフラインでも開けるよう、上・下のファイルもここに入れたまま）
  "./js/seichiEntry.js",
  "./js/data/seichiSummary.js",
  "./js/seichiPhotoScreen.js",
  "./js/seichiPhotoStore.js",
  "./js/seichiPhotoImage.js",
  "./js/seichiPhotoBackup.js",
  // 【v438】自分だけの記録（写真だけの記録・自分だけの聖地）：記録の保存・マイ巡礼の表示と入口・写真の画面の中の画面
  "./js/seichiPersonalStore.js",
  "./js/seichiPersonalSection.js",
  "./js/seichiPick.js",
  "./js/seichiOmakase.js",
  "./js/seichiMemoryScreen.js",
  "./js/seichiPhotoShare.js",
  // 【2026-12-03新設】推しフォトスタジオ・写真フレーム（入口だけを起動時に読み込み、ほかは開いたときに読み込む。オフラインでも開けるよう、ここに入れる）
  "./css/photoStudio.css",
  "./js/photoStudioEntry.js",
  // 【2026-12-04新設】アプリに最近追加された情報
  "./css/appUpdates.css",
  "./css/onThisDay.css", // 【2026-12-23 v460 otd9】今日はイコラブの何の日？
  "./js/appUpdatesPanel.js",
  "./js/data/appUpdates.js",
  // 【2026-12-07 v441】アプリのお知らせ（機能の単位）
  "./js/data/appNews.js",
  // 【2026-12-04 v437】自動取得の索引（データの本体 data/auto-feed.json は APP_SHELL に入れない。network-first）
  "./js/autoFeedKeys.js",
  "./js/autoFeedCore.js",
  "./js/reviewCategory.js",
  "./js/autoFeedData.js",
  // 【2026-12-05 v438】曲の準備の状態（音源の準備がない曲はクイズに出さない）・自動で見つけた新曲の欄
  "./js/songReadiness.js",
  // 【2026-12-15 v450 data】曲の動画の種類（MV・振り付け動画・ライブ映像・音源）の名前
  "./js/songVideo.js",
  // 【v460 mv9】MV・公式動画図鑑（入口だけを起動時に読み、データ・画面・CSS は開いたときに読む。オフラインでも開けるよう、ここに入れる）。
  // 再生回数のデータ data/official-video-stats.json は入れない（YouTube のデータと同じ network-first・30日ルール）
  "./js/officialVideosEntry.js",
  "./js/officialVideosScreen.js",
  "./js/officialVideos.js",
  "./js/data/officialVideos.js",
  "./js/officialVideoCounts.js",
  "./js/data/mvMilestones.js",
  "./css/officialVideos.css",
  // 【v463 mvg11】MV ギャラリー（図鑑の3つ目のタブ。ギャラリーを開いたときに読む。オフラインでも開けるよう、ここに入れる。サムネイル・再生回数は入れない）
  "./js/mvGalleryScreen.js",
  "./js/mvGalleryModel.js",
  "./css/mvGallery.css",
  // 【v467 mvx14】ギャラリーの推しの公式動画（絞り込み）と、動画ごとのお気に入り（端末の中に動画 ID だけ）
  "./js/mvGalleryOshi.js",
  "./js/favoriteVideos.js",
  // 【v468】MV再生回数 TOP30（順位の部品＝取りまとめ役。入口はギャラリーの中、30位までの画面は開いたときに読む）
  "./js/mvViewTop30.js",
  "./js/mvTop30Screen.js",
  // 【v461 link10】ライブ履歴・メンバーのページから図鑑への入口（どちらも、その画面を開いたときに読む）
  "./js/officialVideoLinks.js",
  "./js/officialVideoLinksView.js",
  "./js/announcedSongsSection.js",
  "./js/autoUpdateStatusPanel.js",
  "./js/photoStudioScreen.js",
  "./js/photoStudioStore.js",
  "./js/photoFrameModel.js",
  "./js/photoFrameRender.js",
  "./js/photoFrameEditor.js",
  "./js/photoExport.js",
  "./js/photoDom.js",
  // 【第2段階】コラージュ・動画（動くフォトカード）・推し活ストーリー・バックアップ（開いたときだけ読み込む）
  "./js/photoStudioFeatures.js",
  "./js/photoStudioVideo.js",
  "./js/photoStudioLab.js",
  "./js/photoStudioMovieExport.js",
  "./vendor/mp4-muxer-5.2.2/mp4-muxer.mjs",
  // 【v443】思い出ムービーを Mediabunny で作る（使えない端末は今までの方式に自動で戻る）
  "./vendor/mediabunny-1.66.5/mediabunny-lab.min.mjs",
  "./js/photoStudioMovieExportMb.js",
  // 【v446】「動画を作る」がこの端末で正しく作れるかを、短い試しの書き出しで確かめる（作る画面を開いたときだけ読む）・部品のライセンス
  "./js/movieCapability.js",
  "./THIRD_PARTY_NOTICES.txt",
  "./js/photoStudioStory.js",
  // 【v440】思い出の再生（スライドショー・動画の連続再生・写真と動画を混ぜる）と、試験中の思い出動画（開いたときだけ読む）
  "./js/memoryPlayer.js",
  "./css/memoryPlayer.css",
  "./js/memoryMovie.js",
  "./js/movieLab.js",
  "./js/movieLabPage.js",
  "./css/movieLab.css",
  "./js/photoStudioBackup.js",
  "./js/photoStudioSamples.js",
  "./js/data/photoStudioSamples.js",
  "./assets/samples/stage_pink_purple_waiting.jpg", // フレームの見本の写真（Wikimedia Commons・CC0・38KB）。もう1枚は開いたときだけ読む
  // 【v437】フォトスタジオの作り直し：用途のデザイン・おすすめ・撮影日・そのまま保存・アルバム（開いたときだけ読み込む）
  "./js/photoFrameShapes.js",
  "./js/photoFrameCards.js",
  "./js/photoStudioDesigns.js",
  "./js/photoExif.js",
  "./js/photoStudioImport.js",
  "./js/storageProbe.js", // 【v438 I-22】写真をこの端末に保存できる画面かを、保存に失敗したときだけ確かめる
  "./js/storageUsage.js", // 【v438】設定・データ管理の［この端末の保存容量］（開いたときだけ読む）
  "./js/storageUsagePanel.js",
  "./js/storageSafety.js", // 【2026-12-08 v444 data-safety】localStorage の空き不足を1か所で捕まえて知らせる
  "./js/photoStudioZipBackup.js", // 【v438】動画も入るバックアップ（.zip。使うときだけ読む）
  "./js/backupRecord.js", // 【v442】バックアップを書き出した日時（種類ごと。設定の「バックアップ・機種変更」の欄）
  "./js/transferMerge.js", // 【v453 transfer】引き継ぎ・復旧で、この端末の記録と引き継ぐデータを統合する（純粋関数）
  "./js/transferConfirmPanel.js", // 【v453 transfer】記録のある端末で引き継ぐ・復元する前の確認と結果の表示
  "./js/transferHoldViewer.js", // 【v454 ui3】保留の控えを端末の中だけで見て、引き継ぎで控えに回った値を戻す
  "./js/favoriteSongsLog.js", // 【v455 merge4】お気に入りを足した・外した時刻（統合で外した曲を戻さないための記録・純粋関数）
  "./js/friendlyErrorText.js", // 【v454 ui3】エラー文を普通の言葉にする（純粋関数）
  "./js/photoStudioAlbum.js",
  "./js/photoStudioHome.js", // 【v441】写真のホーム「残す・飾る・楽しむ」・飾る・再生の入口
  "./js/photoMemories.js", // 【v444 photo】思い出のまとまり（日ごと・公演ごと）・同じ日の公演の候補・年間のまとめ
  "./js/photoMemoryPage.js", // 【v444 photo】ライブの思い出・日の思い出のページの上の部分
  "./js/photoMusic.js", // 【v444 photo】端末の曲を流しながら写真を見る（アプリの中だけ）
  "./js/photoYearReview.js", // 【v445 photo】1年のふり返り（年間のまとめ）の画面
  "./js/photoLivePicker.js", // 【v446 photo2】写真に公演・イベントを自分で選んで付ける・外す
  "./assets/samples/stage_warm_crowd.jpg", // トップの完成例の1枚目（CC0・36KB）。ほかの2枚（24KB・60KB）は開いたときだけ読む（読めなければイラスト）
  "./js/data/seichiSpots.js",
  "./js/data/seichiAppearances.js",
  "./js/data/seichiHeldSpots.js", // 【v463 seichi11】聖地の一覧から外した場所（記録の画面に出す名前だけ）
  "./vendor/leaflet-1.9.4/leaflet.js",
  "./vendor/leaflet-1.9.4/leaflet.css",
  "./vendor/leaflet.markercluster-1.5.3/leaflet.markercluster.js",
  "./vendor/leaflet.markercluster-1.5.3/MarkerCluster.css",
  "./vendor/leaflet.markercluster-1.5.3/MarkerCluster.Default.css",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    // 【2026-10-23追加】GitHub Pages は各ファイルを max-age=600（10分）でブラウザにキャッシュさせるため、
    // 更新直前に開いていた端末では、新しい版のキャッシュに「10分以内に取得した古いJS」が混ざることがあった
    // （実際に公開直後の確認で古い presencePayloads.js が使われた）。cache:"reload" で必ずサーバーから取り直す。
    // 【2026-12-05 v438 軽さ（4G・5G）】"reload"（いつも全部を取り直す）から "no-cache"（いつもサーバーに確かめる）に変えた。
    // 古い版が混ざらない点は同じ（どちらも毎回サーバーに確かめ、10分の max-age で古いものを使うことはない）。
    // 違いは、ブラウザがすでに持っていて中身が変わっていないファイルは「変わっていない（304）」の短い返事だけで済むこと。
    // 初めて開いたとき：ページがいま読んだ約 400 ファイルを、もう一度まるごと取り直していた → 確かめるだけになる。
    // 新しい版に更新するとき：変わっていないファイルは取り直さない（ブラウザの HTTP キャッシュに残っていれば）。
    // 測った数は v438 の性能の記録（perf/NOTES.md）
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL_FILES.map((url) => new Request(url, { cache: "no-cache" }))))
      // 【v443 photo-tech】Firebase の部品も入れておく（初めて開いたあとすぐ電波が無くなっても動くように）。
      // 入れられなくても（電波が悪い等）この版の入れ替えは止めない（使ったときに firebaseSdkCacheFirst が入れる）
      .then(() => precacheFirebaseSdk())
  );
});

// 古いバージョンのキャッシュを削除する。CACHE_VERSIONを上げてデプロイすると、
// 次にアプリが開かれたときにこの処理が走り、前のバージョンのキャッシュが自動的に消える。
//
// 【2026-08-24追加】clients.claim()を呼び、activate完了と同時に「今すでに開いている
// タブ」もこの新しいService Workerの制御下に置く。これが無いと、新しいSWがactivateしても
// 既に開いているページのcontroller（navigator.serviceWorker.controller）は古いSWのままで、
// controllerchangeイベントが発火せず、js/main.js側の自動更新（安全な画面に来たときだけ
// リロードする仕組み）が動かなくなってしまう。
// 【安全性】clients.claim()自体は「どのSWが今後のfetchを処理するか」を切り替えるだけで、
// 既存のlocalStorage・IndexedDB（音源データ）・Firebase上のデータには一切影響しない。
// 実際にページを再読み込みするタイミングは、引き続きjs/main.js側が「安全な画面にいるか」を
// 見てから判断する（このファイルはその判断に関与しない）。
//
// 【2026-12-05 v438】有効にする（activate）ときに、古い版の箱の片付けと clients.claim() を「最長 ACTIVATE_WAIT_LIMIT_MS（3秒）」しか待たない。
// 前は両方が終わるまで有効にならなかった。WebKit（Windows 版）のエミュレーションで、新しい版が「有効にしている途中（activating）」のまま
// 3分止まる回があり（v436→v437 の試し）、その間ページは新しい版の受け持ちに切り替わったのに、新しい版が働けない形になった。
// 片付けは、有効になったあとも続く（途中で止まったら、古い版の箱は次の版が有効になるときに片付く。そのとき 18MB ほど余分に場所を使うだけ）。
// 古い版の箱が残っていても、ファイルはこの版の箱からだけ返す（respondFromAppShell）ので、新しい版と古い版のファイルは混ざらない。
// 「ページの読み込みのたびに片付けを取り直す」案は採らない：その時に次の版を入れている途中だと、次の版の箱まで消してしまうため。
// 片付けの対象は今までと同じ（この版の箱・YouTube のデータ・最新情報のデータの箱は残す）。localStorage・IndexedDB には触れない。
const ACTIVATE_WAIT_LIMIT_MS = 3000;

function isOldAppCacheName(key) {
  return key !== CACHE_NAME && key !== YOUTUBE_DATA_CACHE_NAME && key !== OFFICIAL_NEWS_DATA_CACHE_NAME && key !== SEICHI_PHOTO_CACHE_NAME && key !== FONT_CACHE_NAME && key !== FIREBASE_SDK_CACHE_NAME;
}

function deleteOldAppCaches() {
  return caches.keys().then((keys) => Promise.all(keys.filter(isOldAppCacheName).map((key) => caches.delete(key))));
}

function waitAtMost(promise, ms) {
  return Promise.race([promise, new Promise((resolve) => setTimeout(resolve, ms))]);
}

self.addEventListener("activate", (event) => {
  // 【v461 wf10】v460 の作りで箱に入った再生回数の写しがあれば消す（今は箱に入れない）
  // 【v463 ytp11】取得から30日以上たった YouTube のデータの写し（出演図鑑・索引の MV の項目）も消す
  const cleaning = Promise.all([deleteOldAppCaches(), purgeVideoStatsCopies(), purgeExpiredYoutubeCopies()]).catch(() => {});
  const claiming = self.clients.claim().catch(() => {});
  event.waitUntil(waitAtMost(Promise.all([cleaning, claiming]), ACTIVATE_WAIT_LIMIT_MS));
});

// 【2026-11-01追加・歴代グッズ図鑑】公式 X の埋め込み（platform.twitter.com の widgets.js・iframe・
// pbs.twimg.com などの画像）は、Service Worker を通さず素通しにする（respondWith を呼ばない）。
// 画像をアプリ側に一切ためない約束のため（キャッシュに入れない・横取りしない）。オフラインでは読めず「表示できません」になる。
// 【2026-11-02追加・YouTube 出演図鑑】YouTube のサムネイル（i.ytimg.com など ytimg.com）も同じく素通し（アプリにためない）。
// 【2026-12-03追加・聖地巡礼モード】OpenStreetMap の地図の画像（tile.openstreetmap.org）も素通し：利用規約により、
// アプリ側にまとめて保存しない（Service Worker のキャッシュに入れない。ブラウザの普通のキャッシュの決まりに任せる）。
// 【2026-12-03 UX v2・聖地巡礼モード】YouTube の公式のサムネイル（img.youtube.com/vi/…/mqdefault.jpg。一覧のカード・詳細の絵）も素通し
// （アプリにためない。YouTube の動画ページ〈www.youtube.com〉は今までどおり）。
const SW_PASS_THROUGH_HOST_PATTERN = /(^|\.)(twitter\.com|x\.com|twimg\.com|t\.co|ytimg\.com|openstreetmap\.org)$|^img\.youtube\.com$/;
function shouldPassThroughRequest(url) {
  try {
    return SW_PASS_THROUGH_HOST_PATTERN.test(new URL(url).hostname);
  } catch (error) {
    return false;
  }
}

// キャッシュ優先で返し、キャッシュになければネットワークから取得する。
// POSTなど、GET以外のリクエスト（今のところ存在しないが将来のため）はそのままネットワークに任せる。
// 【2026-11-03追加・YouTube 出演図鑑の30日ルール】data/youtube-appearances.json（公開のたびに作り直すデータ）は
// APP_SHELL に入れず、network-first にする：まずネットから取り、取れたら専用の箱に入れ直す。オフラインのときだけ箱のものを返す。
// ネットで「無い」（404：期限切れでデータを外した）と分かったら、箱からも消す。期限の確認はアプリ側（js/youtubeAppearanceData.js）でも行う。
// CACHE_VERSION を上げなくても、新しいデータが毎回届く。
const YOUTUBE_DATA_CACHE_NAME = "equal-love-youtube-data";
// 【v460 mv9 → v461 wf10】MV・公式動画図鑑の再生回数 data/official-video-stats.json は、この箱に入れない（下の network-only）
const YOUTUBE_DATA_URL_PATTERN = /\/data\/youtube-appearances\.json$/;
// 【v461 wf10】再生回数（YouTube API の統計）は、端末にも30日を超えて残さない：Service Worker の箱にも HTTP キャッシュにも入れない。
// オフラインのときは読めず、アプリは「オフラインのため、再生回数は表示していません」と出す（古い数を最新のように見せない）
const VIDEO_STATS_URL_PATTERN = /\/data\/official-video-stats\.json$/;
function isVideoStatsRequest(url) {
  try {
    return VIDEO_STATS_URL_PATTERN.test(new URL(url).pathname);
  } catch (error) {
    return false;
  }
}
async function purgeVideoStatsCopies() {
  const cache = await caches.open(YOUTUBE_DATA_CACHE_NAME);
  const keys = await cache.keys();
  await Promise.all(keys.filter((request) => isVideoStatsRequest(request.url)).map((request) => cache.delete(request)));
}
async function videoStatsNetworkOnly(event) {
  event.waitUntil(purgeVideoStatsCopies().catch(() => {}));
  return fetch(event.request.url, { cache: "no-store", credentials: "same-origin" });
}
function isYoutubeDataRequest(url) {
  try {
    return YOUTUBE_DATA_URL_PATTERN.test(new URL(url).pathname);
  } catch (error) {
    return false;
  }
}
async function youtubeDataNetworkFirst(request) {
  const cache = await caches.open(YOUTUBE_DATA_CACHE_NAME);
  try {
    const response = await fetch(request, { cache: "no-store" });
    if (response.ok) {
      // 【v463 ytp11】公開側のデータそのものが取得から30日以上（公開が止まった）なら、箱に入れない（前の写しも消す）。表示しないのはアプリが決める
      if (await isFreshYoutubeAppearancesResponse(response)) await cache.put(request, response.clone());
      else await cache.delete(request);
    } else if (response.status === 404) await cache.delete(request);
    else {
      // 【2026-12-08 v444 data-safety】公開側の一時的な失敗（503 など）のときは、箱に前に読めたものがあればそれを返す
      // （前は 503 をそのまま返し、箱に 12/8 のデータがあるのに、アプリは 11/24 の土台に戻っていた。古さはアプリが fetchedAt から出す）
      const cached = await freshYoutubeAppearancesFromBox(cache, request);
      if (cached) return cached;
    }
    return response;
  } catch (error) {
    const cached = await freshYoutubeAppearancesFromBox(cache, request);
    if (cached) return cached;
    throw error;
  }
}

// 【v463 ytp11】YouTube API のデータは、端末にも取得から30日を超えて残さない（開発者ポリシー III.E.4）。
// - 出演図鑑（youtube-appearances.json）：fetchedAt（取得の日時）から30日以上・expiresAt を過ぎた・読めない写しは、箱から消して返さない
// - 自動取得の索引（auto-feed.json）：MV の項目（kind "mv"。YouTube の題・公開日）が1つでも30日以上なら、その写しは箱に入れない・箱から消す
//   （中身を書き換えた写しは作らない。ふだんは毎日の公開で新しくなるので、消えるのは長くオフラインのまま開いたときと、公開が止まったときだけ）
// - 消す時：箱から返す前・箱に入れる前・Service Worker の更新（activate）のとき。アプリを開かない間は Service Worker が動かないので、
//   その間は箱に残る（技術の限界。開いたときに消える）。CACHE_VERSION は変えない（箱の名前は今までと同じ）
const YOUTUBE_DEVICE_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
function isYoutubeTimeWithinDeviceLimit(fetchedAt, expiresAt, nowMs) {
  const fetched = Date.parse(fetchedAt ?? "");
  if (!Number.isFinite(fetched) || nowMs - fetched >= YOUTUBE_DEVICE_MAX_AGE_MS) return false;
  const declared = Date.parse(expiresAt ?? "");
  return !Number.isFinite(declared) || nowMs < declared;
}
async function readJsonOf(response) {
  try {
    return JSON.parse(await response.clone().text());
  } catch (error) {
    return null;
  }
}
async function isFreshYoutubeAppearancesResponse(response, nowMs = Date.now()) {
  const data = await readJsonOf(response);
  if (!data || typeof data !== "object") return false;
  return isYoutubeTimeWithinDeviceLimit(data.fetchedAt, data.expiresAt, nowMs);
}
async function freshYoutubeAppearancesFromBox(cache, request) {
  const cached = await cache.match(request);
  if (!cached) return null;
  if (await isFreshYoutubeAppearancesResponse(cached)) return cached;
  await cache.delete(request);
  return null;
}
// 索引の MV の項目：期限は expiresAt と fetchedAt＋30日の早いほう。どちらも読めない MV の項目も「切れている」とみなす（js/autoFeedCore.js と同じ決まり）
async function autoFeedHasExpiredYoutubeItems(response, nowMs = Date.now()) {
  const data = await readJsonOf(response);
  if (!data || !Array.isArray(data.items)) return false; // 形の検査はアプリがする（ここは YouTube の期限だけを見る）
  return data.items.some((item) => item && item.kind === "mv" && !isYoutubeItemWithinDeviceLimit(item, nowMs));
}
function isYoutubeItemWithinDeviceLimit(item, nowMs) {
  if (item.fetchedAt !== undefined && item.fetchedAt !== null) return isYoutubeTimeWithinDeviceLimit(item.fetchedAt, item.expiresAt, nowMs);
  // 取得の日時の無い古い形：期限（expiresAt）だけで決める。期限も読めなければ切れているとみなす
  const declared = Date.parse(item.expiresAt ?? "");
  return Number.isFinite(declared) && nowMs < declared;
}
const AUTO_FEED_URL_PATTERN = /\/data\/auto-feed\.json$/;
function isAutoFeedRequest(url) {
  try {
    return AUTO_FEED_URL_PATTERN.test(new URL(url).pathname);
  } catch (error) {
    return false;
  }
}
async function purgeExpiredYoutubeCopies() {
  const youtubeBox = await caches.open(YOUTUBE_DATA_CACHE_NAME);
  for (const request of await youtubeBox.keys()) {
    if (isYoutubeDataRequest(request.url)) await freshYoutubeAppearancesFromBox(youtubeBox, request);
  }
  const newsBox = await caches.open(OFFICIAL_NEWS_DATA_CACHE_NAME);
  for (const request of await newsBox.keys()) {
    if (!isAutoFeedRequest(request.url)) continue;
    const cached = await newsBox.match(request);
    if (cached && (await autoFeedHasExpiredYoutubeItems(cached))) await newsBox.delete(request);
  }
}

// 【2026-11-03追加・R11 D】＝LOVE 最新情報のデータ data/official-news.json も、YouTube のデータと同じく network-first
// （公開のたびに作り直すので APP_SHELL に入れない。オフラインのときだけ箱のものを返す。古さはアプリが fetchedAt から出す）。
const OFFICIAL_NEWS_DATA_CACHE_NAME = "equal-love-official-news-data";
const OFFICIAL_NEWS_DATA_URL_PATTERN = /\/data\/(?:official-news\.json|official-schedule\.json|calendar\/official-schedule-seed\.json|auto-feed\.json)$/; // 【2026-11-24】カレンダーのデータも同じ network-first・【2026-12-04 v437】自動取得の索引も
function isOfficialNewsDataRequest(url) {
  try {
    return OFFICIAL_NEWS_DATA_URL_PATTERN.test(new URL(url).pathname);
  } catch (error) {
    return false;
  }
}
// 【v450 movie・自動更新の安全】過去の NEWS・予定が、公開側の一時的な失敗で端末から消えないようにする：
//   ・200 でも中身が使えない（JSON として読めない・記事0件・予定0件）ときは、箱の前の写しを上書きせず、写しを返す
//     （公開の手順が途中で落ちて空や壊れたファイルが載った回。写しが無ければ、今までどおり届いたものを返す＝アプリが「読めない」と出す）
//   ・最新情報とカレンダーの毎日のデータが 404（その回の公開にファイルが入らなかった）でも、箱の写しは消さずに返す
//     （どちらも「消すためのスイッチ」は無い。古さはアプリが fetchedAt から出す）。
//   ・自動取得の索引（auto-feed.json）は中身を見ず、今までどおり（200 は上書き・404 は箱からも消す。AUTO_FEED=off で外す決まりがあるため）。
//   中身は数えるだけで、どこにも送らない・変えない。YouTube のデータ（30日ルール）は上の youtubeDataNetworkFirst のまま変えない。
//   端末の写しを消したいとき（権利などで NEWS・予定を端末からも外す日）は、OFFICIAL_NEWS_DATA_CACHE_NAME の箱の名前を変える（activate で古い箱が消える）。
const DATA_KEEP_ON_404_PATTERN = /\/data\/(?:official-news\.json|official-schedule\.json)$/;
const DATA_CHECK_CONTENT_PATTERN = /\/data\/(?:official-news\.json|official-schedule\.json|calendar\/official-schedule-seed\.json)$/;
// 中身を見るのは最新情報・カレンダーだけ（auto-feed は見ない＝いつも「使える」）
async function isUsableOfficialData(request, response) {
  const path = new URL(request.url).pathname;
  if (!DATA_CHECK_CONTENT_PATTERN.test(path)) return true;
  try {
    const data = JSON.parse(await response.clone().text());
    if (!data || typeof data !== "object" || Array.isArray(data)) return false;
    if (/\/official-news\.json$/.test(path)) return Array.isArray(data.items) && data.items.length > 0;
    return Array.isArray(data.events) && data.events.length > 0;
  } catch (error) {
    return false;
  }
}
async function officialNewsDataNetworkFirst(request) {
  const cache = await caches.open(OFFICIAL_NEWS_DATA_CACHE_NAME);
  // 【v463 ytp11】索引（auto-feed.json）の写しは、YouTube の MV の項目が30日以上なら返さず箱から消す（ほかのデータは今までどおり）
  const fromBox = async () => {
    const cached = await cache.match(request);
    if (cached && isAutoFeedRequest(request.url) && (await autoFeedHasExpiredYoutubeItems(cached))) {
      await cache.delete(request);
      return null;
    }
    return cached;
  };
  try {
    const response = await fetch(request, { cache: "no-store" });
    if (response.ok) {
      if (isAutoFeedRequest(request.url) && (await autoFeedHasExpiredYoutubeItems(response))) {
        // 【v463 ytp11】公開側の索引に30日以上の MV の項目がある（公開が止まった）：箱に入れない・前の写しも消す。届いたものはそのまま返す（出さないのはアプリが決める）
        await cache.delete(request);
        return response;
      }
      if (await isUsableOfficialData(request, response)) await cache.put(request, response.clone());
      else {
        const cached = await fromBox();
        if (cached) return cached;
      }
    } else if (response.status === 404) {
      if (DATA_KEEP_ON_404_PATTERN.test(new URL(request.url).pathname)) {
        const cached = await fromBox();
        if (cached) return cached;
      } else await cache.delete(request);
    } else {
      // 【2026-12-08 v444 data-safety】公開側の一時的な失敗（503 など）のときは、箱に前に読めたものがあればそれを返す
      // （前は 503 をそのまま返し、箱に 12/8 のデータがあるのに、アプリは 11/24 の土台に戻っていた。古さはアプリが fetchedAt から出す）
      const cached = await fromBox();
      if (cached) return cached;
    }
    return response;
  } catch (error) {
    const cached = await fromBox();
    if (cached) return cached;
    throw error;
  }
}

// 【2026-12-04 v437】キャッシュ（APP_SHELL の箱）から返すときは、見出しを「Cache-Control: no-cache」に替えて返す。
// 箱の中の応答には、取ったときの GitHub Pages の見出し（max-age=600）がそのまま付いている。WebKit のエミュレーションでは、
// 新しい版に切り替えて読み込み直したとき、ページの中のメモリーのキャッシュが、古い版のときに受け取った応答（max-age=600 でまだ新しい扱い）を
// この Service Worker に聞かずに使い回し、新しい main.js と古い js/data/seichiSummary.js が混ざって、聖地の数が古いまま出た
// （そのファイルだけ workerStart 0・5ms。新しい版の箱の中身は正しかった）。no-cache なら、使う前に必ずこの Service Worker に確かめる。
// 中身（本文・状態）は変えない。外のホスト・不透明な応答は替えない（そもそも箱に入れていない）。
function withNoCacheHeaders(response) {
  if (!response || response.type === "opaque" || response.type === "opaqueredirect" || response.status === 0) return response;
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "no-cache");
  headers.delete("Expires");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

// 【2026-12-05 v438 軽さ（4G・5G）】文字の形（Google Fonts の M PLUS Rounded 1c）。日本語の文字の形は小さく分けて配られ、
// ホームを開くだけで約 70 回・約 1MB、聖地巡礼まで開くと約 1.3MB を読んでいた（Chromium のエミュレーション）。今までは毎回ネットから
// 取り直し（ブラウザのキャッシュが消えると、もう一度 1MB）、電波が無いときは端末の文字になっていた。
// 一度読んだ文字の形（fonts.gstatic.com のファイル。中身が変わらない名前）はこの箱から出す。文字の形の一覧（fonts.googleapis.com の CSS）は、
// 箱にあればそれを出して裏で新しくする。読むのは今までと同じ Google Fonts のファイルだけ（送る情報は増えない）。版の更新では消さない。
const FONT_CACHE_NAME = "equal-love-fonts";
const FONT_CACHE_MAX = 300;
function isFontRequest(url) {
  try {
    const host = new URL(url).hostname;
    return host === "fonts.gstatic.com" || host === "fonts.googleapis.com";
  } catch (error) {
    return false;
  }
}
async function fontCacheFirst(event, request) {
  const cache = await caches.open(FONT_CACHE_NAME);
  const cached = await cache.match(request);
  const isStylesheet = new URL(request.url).hostname === "fonts.googleapis.com";
  if (cached && !isStylesheet) return cached; // 文字の形のファイルは名前ごとに中身が決まっている
  const refresh = fetch(request).then(async (response) => {
    if (response.ok && (response.type === "cors" || response.type === "basic")) {
      await cache.put(request, response.clone());
      const keys = await cache.keys();
      if (keys.length > FONT_CACHE_MAX) await Promise.all(keys.slice(0, keys.length - FONT_CACHE_MAX).map((key) => cache.delete(key)));
    }
    return response;
  });
  if (cached) {
    event.waitUntil(refresh.catch(() => {}));
    return cached;
  }
  return refresh;
}

// 【2026-12-07 v443 photo-tech】Firebase の部品（https://www.gstatic.com/firebasejs/<版>/<名前>.js。アプリの JS が最初に読み込む）。
// 前はこの Service Worker の箱に入れず、毎回ネット（とブラウザのキャッシュ）から読んでいた。ブラウザのキャッシュが消えた端末で電波が無いと、
// この部品が読めないために、アプリの JS 全体（main.js）が動かず、ホームのボタンを押しても何も起きなかった（v443 photo-tech の試験で再現。NOTES）。
// 版の番号が名前に入っていて中身は変わらないので、一度読んだ分はこの箱から出す（電波が無くても動く）。読む相手・送る情報は今までと同じ
// （Firebase の部品のファイルを読むだけ。Firebase のサーバーにはつながない）。版の更新では消さない。古い版の部品は FIREBASE_SDK_CACHE_MAX 件を超えたら古い順に消す。
const FIREBASE_SDK_CACHE_NAME = "equal-love-firebase-sdk";
const FIREBASE_SDK_CACHE_MAX = 30;
const FIREBASE_SDK_URL_PATTERN = /^https:\/\/www\.gstatic\.com\/firebasejs\/\d+\.\d+\.\d+\/[\w.-]+\.js$/;
function isFirebaseSdkRequest(url) {
  return FIREBASE_SDK_URL_PATTERN.test(String(url));
}
// アプリが読む Firebase の部品（js/firebaseClient.js などの import と同じ版。tests/photoTechV443.test.js で一致を確かめる）
const FIREBASE_SDK_FILES = [
  "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js",
  "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js",
  "https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js",
];
async function precacheFirebaseSdk() {
  try {
    const cache = await caches.open(FIREBASE_SDK_CACHE_NAME);
    await Promise.all(
      FIREBASE_SDK_FILES.map(async (url) => {
        if (await cache.match(url)) return;
        const response = await fetch(new Request(url, { mode: "cors" }));
        if (response.ok) await cache.put(url, response);
      }),
    );
  } catch (error) {
    // 入れられなくてもよい（上の説明）
  }
}
async function firebaseSdkCacheFirst(request) {
  const cache = await caches.open(FIREBASE_SDK_CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok && (response.type === "cors" || response.type === "basic")) {
    try {
      await cache.put(request, response.clone());
      const keys = await cache.keys();
      if (keys.length > FIREBASE_SDK_CACHE_MAX) await Promise.all(keys.slice(0, keys.length - FIREBASE_SDK_CACHE_MAX).map((key) => cache.delete(key)));
    } catch (error) {
      // 箱に入れられなくても（容量など）、読んだ部品はそのまま返す
    }
  }
  return response;
}

// 【2026-12-06 v439】アプリと同じ場所に置いたフォントの分（assets/fonts/*.woff2）。名前に中身の指紋（ハッシュ）が入っているので、同じ名前なら中身も同じ。
// 事前保存した分（この版の箱）→ 文字の形の箱 → ネットの順に探し、ネットから読んだ分は文字の形の箱に残す（次からは電波が無くても出る）。
// 版の更新では消さない（文字の形の箱は activate で残す）。フォントの分を作り直したときは名前が変わるので、古い分は使われなくなる。
const APP_FONT_URL_PATTERN = /\/assets\/fonts\/[^/]+\.woff2$/;
function isAppFontRequest(url) {
  try {
    const parsed = new URL(url);
    return parsed.origin === self.location.origin && APP_FONT_URL_PATTERN.test(parsed.pathname);
  } catch (error) {
    return false;
  }
}
async function appFontCacheFirst(request) {
  const shellCached = await (await caches.open(CACHE_NAME)).match(request);
  if (shellCached) return shellCached;
  const cache = await caches.open(FONT_CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok && response.type === "basic") {
    await cache.put(request, response.clone());
    const keys = await cache.keys();
    if (keys.length > FONT_CACHE_MAX) await Promise.all(keys.slice(0, keys.length - FONT_CACHE_MAX).map((key) => cache.delete(key)));
  }
  return response;
}

// 【2026-12-05 v438 軽さ（現地の 4G・5G）】聖地巡礼の「場所の写真」（assets/seichi-photos/*.webp・1枚 平均 40KB・203枚・合計 8MB）は、
// 事前保存には入れない（全部を最初に取ると 8MB になる）。そのかわり、一度画面に出た写真はこの箱に残し、次からは箱からすぐ出す
// （電波の弱い現地でも、前に見た場所の写真は出る・同じ写真を何度も取り直さない）。出したあと、裏でサーバーに確かめて新しければ入れ替える
// （写真の差し替えにも追いつく。中身が同じなら「変わっていない」の短い返事だけ）。版の更新では消さない（下の activate）。
// 写真は公開のファイル（Wikimedia Commons の自由ライセンスの写真を縮小したもの）だけ。利用者の写真・外のサイトの画像は入れない。
const SEICHI_PHOTO_CACHE_NAME = "equal-love-seichi-photos";
const SEICHI_PHOTO_URL_PATTERN = /\/assets\/seichi-photos\/[^/]+\.(?:webp|jpe?g|png)$/;
const SEICHI_PHOTO_CACHE_MAX = 400; // 写真の数（203）より多め。超えたら古いものから消す
function isSeichiPhotoRequest(url) {
  try {
    const parsed = new URL(url);
    return parsed.origin === self.location.origin && SEICHI_PHOTO_URL_PATTERN.test(parsed.pathname);
  } catch (error) {
    return false;
  }
}
async function seichiPhotoStaleWhileRevalidate(event, request) {
  const cache = await caches.open(SEICHI_PHOTO_CACHE_NAME);
  const cached = await cache.match(request);
  const refresh = fetch(request)
    .then(async (response) => {
      if (response.ok && response.type === "basic") {
        await cache.put(request, response.clone());
        const keys = await cache.keys();
        if (keys.length > SEICHI_PHOTO_CACHE_MAX) await Promise.all(keys.slice(0, keys.length - SEICHI_PHOTO_CACHE_MAX).map((key) => cache.delete(key)));
      } else if (response.status === 404) {
        await cache.delete(request); // 写真を外した（差し替え・削除の依頼）ときは、箱からも消す
      }
      return response;
    });
  if (cached) {
    event.waitUntil(refresh.catch(() => {}));
    return cached;
  }
  return refresh;
}

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  if (shouldPassThroughRequest(event.request.url)) return;
  if (isVideoStatsRequest(event.request.url)) {
    event.respondWith(videoStatsNetworkOnly(event));
    return;
  }
  if (isYoutubeDataRequest(event.request.url)) {
    event.respondWith(youtubeDataNetworkFirst(event.request));
    return;
  }
  if (isOfficialNewsDataRequest(event.request.url)) {
    event.respondWith(officialNewsDataNetworkFirst(event.request));
    return;
  }
  if (isSeichiPhotoRequest(event.request.url)) {
    event.respondWith(seichiPhotoStaleWhileRevalidate(event, event.request));
    return;
  }
  if (isFontRequest(event.request.url)) {
    event.respondWith(fontCacheFirst(event, event.request));
    return;
  }
  if (isAppFontRequest(event.request.url)) {
    event.respondWith(appFontCacheFirst(event.request));
    return;
  }
  if (isFirebaseSdkRequest(event.request.url)) {
    event.respondWith(firebaseSdkCacheFirst(event.request));
    return;
  }

  event.respondWith(respondFromAppShell(event.request));
});

// 【2026-12-05 v438】この版の箱（CACHE_NAME）だけから返す。前は caches.match() で全部の箱を探していた。caches.match() は箱を作った順
// （古い版の箱が先）に探すので、古い版の箱がまだ残っている間（片付けの前・途中）は、新しい版の Service Worker が古い版のファイルを返しうる
// （新しい index.html と古い JS・CSS が混ざる）。この版の箱だけを見れば、HTML・JS・CSS・manifest.json はいつも同じ版になる。
// ページを開く（navigate）とき、共有リンクなどで「?seichi=…」「?calltext=on」が付いていても、この版の index.html を返す
// （前は ? 付きの URL は箱に無いのでネットから取り、公開の直後は「ネットの新しい index.html」と「箱の古い JS」が混ざることがあった。
// 電波が無いときは開けなかった）。箱に無いもの（事前保存しない画像など）は今までどおりネットから取る。
async function respondFromAppShell(request) {
  const cache = await caches.open(CACHE_NAME);
  let cachedResponse = await cache.match(request);
  if (!cachedResponse && request.mode === "navigate") cachedResponse = await cache.match(request, { ignoreSearch: true });
  return cachedResponse ? withNoCacheHeaders(cachedResponse) : fetch(request);
}

// ページ側から「skipWaiting」のメッセージを受け取ったら、待機中の新しいService Workerを
// すぐに有効化する。
// 【2026-08-24改訂】以前は「新しいバージョンがあります」バナーの「更新する」ボタンから
// 送られていたが、本人指示によりボタンを撤廃し、js/main.js側が「クイズ中・対戦中などの
// 危険な画面ではない」と判断できた瞬間に自動的に送るようになった（送信タイミングの判断は
// このファイルの外、js/main.js側の責務。詳細はjs/main.jsのコメント参照）。
// 【2026-12-05 v438】「版は？」と聞かれたら、この Service Worker の版（CACHE_VERSION）を答える（データ管理の「今の状態を確かめる」に出す。読むだけ）
self.addEventListener("message", (event) => {
  if (event.data === "skipWaiting") {
    self.skipWaiting();
    return;
  }
  if (event.data && event.data.type === "getAppVersion" && event.ports && event.ports[0]) {
    event.ports[0].postMessage({ version: CACHE_VERSION });
  }
});
