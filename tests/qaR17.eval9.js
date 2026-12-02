// ＝LOVE 質問AI 評価用の質問集 第9集（未知の集・R17）
//
// 【作成者】独立した評価担当（Claude）。質問AIの開発担当とは別の立場で作った。2026-12-02 作成。
//
// 【見ていないもの（独立性のため）】
//   js/qa*.js（質問AIの本体すべて）・js/data/qaPhrases.js・js/data/qaSuggestions.js、tests/ の qa で始まるファイル
//   （tests/fixtures/qa/qaFakeSources.js だけは見た）、C:\EqualLove-ai-lab\ の自分の出力フォルダ（r17）以外、
//   git log / git diff / ハンドブック / 開発記録 / スクラッチパッド。質問AIは一度も実行していない（正解はデータから計算した）。
//
// 【使ったデータ】
//   js/data/ の members・memberProfiles・songs・centerSources・setlists・liveHistory・tvAppearances（publish の記録＝TV_APPEARANCES）・
//   tvVariety・commercials・memberActivities・memberStageVoice・groupInfo・groupActivities・historyEvents・anniversaryHistory・
//   cdSales・sisterGroups・discography・cdBonus、data/calendar/official-schedule-seed.json と js/calendarModel.js・js/memberAge.js
//   （誕生日・記念日の自動の予定と年齢の決まり）、tests/fixtures/qa/qaFakeSources.js（YouTube の仮データ）。
//   年齢・日数・曜日・件数・絞り込みは、すべて node のスクリプトでデータから計算し直した（C:\EqualLove-ai-lab\r17\work9\）。
//
// 【基準日】2026-12-02（水）日本時間。今週＝11/30(月)〜12/6(日)、先週＝11/23(月)〜11/29(日)、今年＝2026、去年＝2025、来年＝2027。
//
// 【判定の決まり（文字列の判定：v1）】
//   status が ok に含まれ、has の文字列がすべて回答（本文＋詳細）に含まれ、not の文字列が1つも含まれなければ正解。
//   q が配列のもの（会話）は、最後の質問の答えだけを判定する。EVAL9_DIALOGS は全ターンを判定する
//   （各ターンは、前のターンが正しく答えられた前提）。
//   has は答えの核心（名前・曲名・日付・数）だけ。日付は「M月D日」（年が核心のときは「YYYY年」）。
//   記号の揺れがある曲名（青春"サブリミナル"・現役アイドルちゅ〜 など）は、揺れない部分（「サブリミナル」「現役アイドルちゅ」）にした。
//   not は「条件を落としたときに出てしまう、明らかに誤りの名前」だけ。
//   expect は構造の判定（v2）用。clarify＝対象が1つに決まらないので確認（候補を出す）が正しい。
//
// 【数え方の決まり】
//   ・年齢：誕生日の当日に1歳増える（js/memberAge.js と同じ）。基準日の年齢。
//   ・「あと何日」：基準日からその日までの日数の差（基準日を数えない）。
//   ・セットリストの曲順：order 0 の Overture は曲順に数えない。「○曲目」は order の番号。曲数は Overture を除く。
//     referenceOnly の行は使わない。「記録されたセットリストで最初に」は SETLIST_PERFORMANCES の中での最初。
//   ・センター：songs.js の center。「単独センター」は centerType "single"、「Wセンター」は "double"。
//     センターの根拠がファンの資料だけの曲（centerSources kind "fan"）と、アプリのルールの「全員」（appRule）の曲は、答えに使っていない。
//   ・音楽番組：TV_APPEARANCES（publish の記録）。番組名はデータの表記どおりに数えた（表記が揺れる番組の回数は聞いていない）。
//   ・YouTube：仮データ。status manual・cast-list＝確定、title-name・description-name＝推定、unconfirmed＝出演者未確認。
//   ・今週・先週の予定：公式 SCHEDULE（seed）＋ calendarModel が作る誕生日・記念日。
//   ・「グループ名義の案件」（commercials isGroup）は、個人の参加を聞く問題では数えない（問題文で「個人として」と断っている）。

export const QA_R17_EVAL9_TODAY = "2026-12-02";

export const QA_R17_EVAL9 = [
  // ===================== conversation（30）：最後の答えだけを判定 =====================
  // members.js heightCm>=160：大場160(A・2000-02-04)・音嶋160(B・1998-08-11)・髙松163(AB・2001-01-19)・野口161(O・2000-04-26)
  //   → O型でない：大場・音嶋・髙松 → 一番年上は音嶋莉沙
  { id: "e9-001", cat: "conversation", q: ["身長が160cm以上のメンバーは？", "その中でO型じゃない人は？", "その中で一番年上なのは？"], ok: ["answer"], has: ["音嶋莉沙"], expect: { kind: "members", ids: ["otoshima-risa"], exact: true } },
  // songs.js 24-7 center [野口衣織, 諸橋沙夏]（centerSources press）。野口 2000-04-26 は諸橋 1996-08-03 より年下 → members.js 野口 birthplace 茨城県
  { id: "e9-002", cat: "conversation", q: ["24/7のセンターは誰？", "そのうち年下の方の出身地は？"], ok: ["answer"], has: ["茨城県"], expect: { kind: "text", values: ["茨城県"] } },
  // members.js O型：大谷(東京都)・瀧脇(神奈川県)・野口(茨城県) → 東京都は大谷映美里（髙松瞳は東京都だが AB型）
  { id: "e9-003", cat: "conversation", q: ["血液型がO型のメンバーを教えて", "その中で東京都出身なのは？"], ok: ["answer"], has: ["大谷映美里"], not: ["髙松瞳"], expect: { kind: "members", ids: ["otani-emiri"], exact: true } },
  // setlists perf-stadium-beyond-kyun-day2（MUFGスタジアム（国立競技場）2026-06-21）の最後 order30 double-encore「スタート！」
  { id: "e9-004", cat: "conversation", q: ["国立競技場でやったライブのタイトルは？", "その2日目に最後に歌った曲は？"], ok: ["answer"], has: ["スタート！"], expect: { kind: "songs", ids: ["start"], exact: true } },
  // songs.js kiara-tiara members [齋藤樹愛羅] → members.js birthday 2004-11-26
  { id: "e9-005", cat: "conversation", q: ["Kiara Tiaraを歌っているのは誰？", "その人の誕生日は？"], ok: ["answer"], has: ["11月26日"], expect: { kind: "date", value: "2004-11-26" } },
  // cdBonus single-14 Type-C videos[0]「イコラブ社員旅行 〜夏先取り！納涼・屋形船party編」（Type-B は流しそうめん編）
  { id: "e9-006", cat: "conversation", q: ["ナツマトペのType-Bに入っている特典映像は？", "Type-Cは？"], ok: ["answer"], has: ["屋形船"], expect: { kind: "text", values: ["イコラブ社員旅行 〜夏先取り！納涼・屋形船party編"] } },
  // memberActivities takiwaki-yamamoto-baseball（プロ野球ニュース 木曜MC：瀧脇笙古・山本杏奈）→ 山本 1997-11-30 が年上（瀧脇 2001-07-09）
  { id: "e9-007", cat: "conversation", q: ["プロ野球ニュースでMCをしているメンバーは？", "2人のうち年上なのはどっち？"], ok: ["answer"], has: ["山本杏奈"], expect: { kind: "members", ids: ["yamamoto-anna"], exact: true } },
  // commercials cm-sasaki-mcdonalds-samurai-mac-2026 memberIds [sasaki-maika]、coStars「堺雅人」
  { id: "e9-008", cat: "conversation", q: ["サムライマックのCMに出たメンバーは？", "そのCMの共演者は？"], ok: ["answer"], has: ["堺雅人"], expect: { kind: "text", values: ["堺雅人"] } },
  // memberActivities oba-nack5-hanamaru「＝LOVE 大場花菜の「はなまる！」」毎週日曜25:00〜25:30
  { id: "e9-009", cat: "conversation", q: ["大場花菜の冠ラジオ番組は？", "何曜日に放送してる？"], ok: ["answer"], has: ["日曜"], expect: { kind: "text", values: ["日曜"] } },
  // memberStageVoice voice-shinepost-2022 / voice-shinepost-game-2025：齋藤樹愛羅＝広瀬実唯菜（野口衣織＝兎塚七海）
  { id: "e9-010", cat: "conversation", q: ["シャインポストに声優で出ているメンバーは？", "齋藤樹愛羅が演じたキャラクターは？"], ok: ["answer"], has: ["広瀬実唯菜"], expect: { kind: "text", values: ["広瀬実唯菜"] } },
  // songs.js album-01 releaseDate 2021-05-12 → 曜日を計算：水曜日
  { id: "e9-011", cat: "conversation", q: ["1stアルバムの発売日は？", "その日は何曜日？"], ok: ["answer"], has: ["水曜"], expect: { kind: "text", values: ["水曜日"] } },
  // groupActivities group-radio-ikorafu（2022-10-03開始）「毎週月曜19:40〜20:00」
  { id: "e9-012", cat: "conversation", q: ["2022年に始まった＝LOVEの冠ラジオは？", "何曜日の放送？"], ok: ["answer"], has: ["月曜"], expect: { kind: "text", values: ["月曜"] } },
  // songs.js sagase-diamond-lily workId single-05。single-05 のユニット曲は niji-no-moto（虹の素）だけ。members [佐々木舞香, 野口衣織]
  //   → 佐々木 2000-01-21 が野口 2000-04-26 より年上
  { id: "e9-013", cat: "conversation", q: ["探せ ダイヤモンドリリーは何枚目のシングル？", "そこに入っているユニット曲は？", "誰が歌ってる？", "2人のうち年上なのは？"], ok: ["answer"], has: ["佐々木舞香"], expect: { kind: "members", ids: ["sasaki-maika"], exact: true } },
  // setlists perf-8th-anniversary-tour-ig-arena-day2（IGアリーナ・愛知）order6 Queens → songs.js queens members [齋藤樹愛羅, 野口衣織]
  { id: "e9-014", cat: "conversation", q: ["8周年ツアーの愛知公演で6曲目に歌った曲は？", "その曲を歌っているメンバーは？"], ok: ["answer"], has: ["齋藤樹愛羅", "野口衣織"], expect: { kind: "members", ids: ["saito-kiara", "noguchi-iori"], exact: true } },
  // members.js 最年少＝齋藤樹愛羅(2004-11-26)。表題曲で center に齋藤樹愛羅があるのは last-note-shika-shiranai（2023-11-29・official）だけ
  { id: "e9-015", cat: "conversation", q: ["＝LOVEで最年少のメンバーは？", "その人が初めて表題曲のセンターを務めた曲は？"], ok: ["answer"], has: ["ラストノートしか知らない"], expect: { kind: "songs", ids: ["last-note-shika-shiranai"], exact: true } },
  // commercials cm-softbank-galaxy-z-2026 memberIds [大谷・佐々木・野口]、description「野口衣織が“アルパカ語”の通訳役」
  { id: "e9-016", cat: "conversation", q: ["ソフトバンクのGalaxyのCMに出ているメンバーは？", "その中で通訳の役をしているのは？"], ok: ["answer"], has: ["野口衣織"], expect: { kind: "members", ids: ["noguchi-iori"], exact: true } },
  // memberActivities sasaki-yamamoto-youtube「イコラブのあんまい」startDate 2023-04-01
  { id: "e9-017", cat: "conversation", q: ["佐々木舞香と山本杏奈の2人でやっているYouTubeチャンネルは？", "いつ始まった？"], ok: ["answer"], has: ["4月1日"], expect: { kind: "date", value: "2023-04-01" } },
  // memberStageVoice stage-kemono-friends-2018 otoshima-risa＝ニホンカワウソ → members.js memberColor 水色
  { id: "e9-018", cat: "conversation", q: ["舞台『けものフレンズ』でニホンカワウソを演じたのは誰？", "その人のメンバーカラーは？"], ok: ["answer"], has: ["水色"], expect: { kind: "text", values: ["水色"] } },
  // memberActivities 始球式 2025：瀧脇 2025-06-18（横浜スタジアム）・山本 2025-09-17・髙松 2025-09-22 → 一番早いのは瀧脇 → 横浜スタジアム
  { id: "e9-019", cat: "conversation", q: ["2025年に始球式をしたメンバーは？", "その中で一番早かったのは誰？", "その球場は？"], ok: ["answer"], has: ["横浜スタジアム"], expect: { kind: "text", values: ["横浜スタジアム"] } },
  // memberStageVoice 朗読劇：大場花菜（音楽朗読劇「四月は君の嘘」宮園かをり）・諸橋沙夏（2作）
  { id: "e9-020", cat: "conversation", q: ["朗読劇に出たことがあるメンバーは？", "大場花菜が演じた役は？"], ok: ["answer"], has: ["宮園かをり"], expect: { kind: "text", values: ["宮園かをり"] } },
  // liveHistory live-arena-tour-2024 ファイナル 有明アリーナ（2024-04-14）→ setlists perf-arena-tour-2024-day2 order28 double-encore 笑顔のレシピ
  { id: "e9-021", cat: "conversation", q: ["アリーナツアー2024のファイナルの会場は？", "その公演のダブルアンコールで歌った曲は？"], ok: ["answer"], has: ["笑顔のレシピ"], expect: { kind: "songs", ids: ["egao-no-recipe"], exact: true } },
  // cdSales single-21 oriconFirstWeek manCopies 51.5
  { id: "e9-022", cat: "conversation", q: ["21stシングルの表題曲は？", "そのシングルのオリコン初週売上は？"], ok: ["answer"], has: ["51.5万"], expect: { kind: "number", value: 51.5, unit: "万枚" } },
  // tvAppearances program「MUSIC FAIR」の最初 2022-10-29（songs be-selfish 確認済み）。SHIONOGI MUSIC FAIR は 2023-03-18 で後
  { id: "e9-023", cat: "conversation", q: ["MUSIC FAIRに初めて出たのはいつ？", "そのとき歌った曲は？"], ok: ["answer"], has: ["Be Selfish"], expect: { kind: "songs", ids: ["be-selfish"], exact: true } },
  // sisterGroups：≠ME（2019-02-24 グループ名発表）・≒JOY（2022-03-29）→ 新しい方 ≒JOY のリーダー 小澤愛実
  { id: "e9-024", cat: "conversation", q: ["＝LOVEの姉妹グループは？", "それぞれグループ名が発表されたのはいつ？", "新しくできた方のリーダーは？"], ok: ["answer"], has: ["小澤愛実"], expect: { kind: "text", values: ["小澤愛実"] } },
  // memberActivities saito-kiara-berippichi-radio「文化放送のレギュラー番組」
  { id: "e9-025", cat: "conversation", q: ["齋藤樹愛羅のラジオ番組は？", "どこの放送局？"], ok: ["answer"], has: ["文化放送"], expect: { kind: "text", values: ["文化放送"] } },
  // groupInfo.animeSongs：アイカツハッピーエンド（2018 ED）・恋人以上、好き未満（2025 OP）→ songs.js koibito-ijou-suki-miman center 佐々木舞香（official）
  { id: "e9-026", cat: "conversation", q: ["アニメの主題歌になった＝LOVEの曲は？", "そのうち新しい方の曲のセンターは？"], ok: ["answer"], has: ["佐々木舞香"], expect: { kind: "members", ids: ["sasaki-maika"], exact: true } },
  // memberActivities takiwaki-marathon「東京マラソン2023でフルマラソン自己ベスト3時間57分06秒」
  { id: "e9-027", cat: "conversation", q: ["瀧脇笙古のフルマラソンの自己ベストは？", "それはどの大会で出した記録？"], ok: ["answer"], has: ["東京マラソン2023"], expect: { kind: "text", values: ["東京マラソン2023"] } },
  // memberActivities takamatsu-hamburger-club（髙松瞳・瀧脇笙古）→ 身長 髙松163・瀧脇158
  { id: "e9-028", cat: "conversation", q: ["イコラブハンバーガー部のメンバーは？", "2人のうち背が高いのは？"], ok: ["answer"], has: ["髙松瞳"], expect: { kind: "members", ids: ["takamatsu-hitomi"], exact: true } },
  // memberActivities otani-lovit-2024（2024年10〜12月）・noguchi-lovit-2025（2025-10-07〜12-23）→ 2025年は野口衣織
  { id: "e9-029", cat: "conversation", q: ["ラヴィット！の火曜シーズンレギュラーをしたメンバーは？", "2025年に務めたのは誰？"], ok: ["answer"], has: ["野口衣織"], expect: { kind: "members", ids: ["noguchi-iori"], exact: true } },
  // songs.js cameo center [大谷映美里, 齊藤なぎさ]（press）。齊藤は graduated → 大谷映美里 heightCm 155
  { id: "e9-030", cat: "conversation", q: ["CAMEOのセンターは？", "2人のうち今もグループにいるのは？", "その人の身長は？"], ok: ["answer"], has: ["155"], expect: { kind: "number", value: 155, unit: "cm" } },

  // ===================== crossSource（20） =====================
  // songs.js love-locke center [大場花菜]（official）→ members.js 大場花菜 birthplace 埼玉県
  { id: "e9-031", cat: "crossSource", q: "「ラブロケ」のセンターの出身地はどこ？", ok: ["answer"], has: ["埼玉県"], expect: { kind: "text", values: ["埼玉県"] } },
  // members.js 最も低い＝山本杏奈 149.5 → songs.js center に山本杏奈：笑顔のレシピ（single）・ヒロインズ（single）・今、この船に乗れ！（double・press）
  { id: "e9-032", cat: "crossSource", q: "一番背が低いメンバーがセンターを務めた曲を全部教えて", ok: ["answer"], has: ["笑顔のレシピ", "ヒロインズ", "今、この船に乗れ！"], expect: { kind: "songs", ids: ["egao-no-recipe", "heroines", "ima-kono-fune-ni-nore"], exact: true } },
  // memberStageVoice stage-kemono-friends-2018 ニホンオオカミ＝髙松瞳 → 表題曲の単独センターで一番新しいのは The 5th（2021-12-15）
  { id: "e9-033", cat: "crossSource", q: "舞台『けものフレンズ』でニホンオオカミを演じたメンバーが単独でセンターを務めた表題曲のうち、一番新しいのは？", ok: ["answer"], has: ["The 5th"], expect: { kind: "songs", ids: ["the-5th"], exact: true } },
  // memberActivities oba-saitama-tourism-ambassador（大場花菜）→ members.js bloodType A型
  { id: "e9-034", cat: "crossSource", q: "さいたま観光大使をしているメンバーの血液型は？", ok: ["answer"], has: ["A型"], expect: { kind: "text", values: ["A型"] } },
  // memberStageVoice voice-shinepost-2022 兎塚七海＝野口衣織 → members.js penlightColors [紫]
  { id: "e9-035", cat: "crossSource", q: "シャインポストで兎塚七海の声を担当したメンバーのペンライトの色は？", ok: ["answer"], has: ["紫"], expect: { kind: "text", values: ["紫"] } },
  // discography ALBUM_TRACK_LISTS album-01 no10 genneki-idol-chu edition「Type-A のみ」→ songs.js members [齊藤なぎさ]
  { id: "e9-036", cat: "crossSource", q: "1stアルバムでType-Aにだけ入っている曲を歌っているのは誰？", ok: ["answer"], has: ["齊藤なぎさ"], expect: { kind: "members", ids: ["saito-nagisa"], exact: true } },
  // anniversaryHistory anv-2019-first-oricon-no1（ズルいよ ズルいね）→ songs.js center 齊藤なぎさ（press）→ members.js graduationDate 2023-01-13
  { id: "e9-037", cat: "crossSource", q: "初めてオリコン週間1位になったシングルのセンターが卒業した日は？", ok: ["answer"], has: ["1月13日"], expect: { kind: "date", value: "2023-01-13" } },
  // setlists perf-4th-anniversary order1 祝祭 → songs.js shukusai center [大場花菜, 野口衣織]（official）
  { id: "e9-038", cat: "crossSource", q: "4周年コンサートで1曲目に歌った曲のセンターは？", ok: ["answer"], has: ["大場花菜", "野口衣織"], expect: { kind: "members", ids: ["oba-hana", "noguchi-iori"], exact: true } },
  // setlists fest-tif-2024 order1 絶対アイドル辞めないで → center 佐々木舞香（official）→ 2000-01-21 生まれ、基準日 26歳
  { id: "e9-039", cat: "crossSource", q: "TIF2024で最初に歌った曲のセンターは今何歳？", ok: ["answer"], has: ["26歳"], expect: { kind: "number", value: 26, unit: "歳" } },
  // setlists fest-rock-in-japan-2026 order6 夏名残サマーチューン → songs.js workId single-21 → 表題曲 恋、はじめました。
  { id: "e9-040", cat: "crossSource", q: "ROCK IN JAPAN FESTIVAL 2026で6曲目に歌った曲が入っているシングルの表題曲は？", ok: ["answer"], has: ["恋、はじめました。"], expect: { kind: "songs", ids: ["koi-hajimemashita"], exact: true } },
  // setlists LIVE_VIDEO_PRODUCTS video-timeless-tales-2025（2025-12-24）coverage：TYPE-B は perf-arena-tour-2025-day2（国立代々木競技場 第一体育館）
  { id: "e9-041", cat: "crossSource", q: "2025年12月24日に出たライブ映像のTYPE-Bには、どこの会場の公演が入っている？", ok: ["answer"], has: ["国立代々木競技場"], expect: { kind: "text", values: ["国立代々木競技場 第一体育館"] } },
  // memberActivities saito-kiara-berippichi-radio（≠ME 櫻井ももと2人でパーソナリティ）→ members.js 齋藤樹愛羅 birthplace 栃木県
  { id: "e9-042", cat: "crossSource", q: "≠MEの櫻井ももと一緒にラジオをしているメンバーの出身地は？", ok: ["answer"], has: ["栃木県"], expect: { kind: "text", values: ["栃木県"] } },
  // memberActivities saito-meloria-image-model（齋藤樹愛羅）→ songs.js 全員曲で center [齋藤樹愛羅] 単独：セノビーインラブ・樹愛羅、助けに来たぞ・君の第3ボタン・お姫様の作り方
  { id: "e9-043", cat: "crossSource", q: "MeloRiaのイメージモデルになったメンバーが単独でセンターを務めた全員曲は？", ok: ["answer"], has: ["セノビーインラブ", "樹愛羅、助けに来たぞ", "君の第3ボタン", "お姫様の作り方"], not: ["いらない ツインテール"], expect: { kind: "songs", ids: ["senobi-in-love", "kiara-tasuke-ni-kita-zo", "kimi-no-dai-3-button", "ohimesama-no-tsukurikata"], exact: true } },
  // memberActivities takiwaki-sasuke（2020・2021 本戦）→ members.js 瀧脇笙古 memberColor 黄色
  { id: "e9-044", cat: "crossSource", q: "SASUKEの本戦に出たメンバーのメンバーカラーは？", ok: ["answer"], has: ["黄色"], expect: { kind: "text", values: ["黄色"] } },
  // commercials cm-yamamoto-yumetown-kenmin-2025 memberIds [yamamoto-anna] → memberActivities yamamoto-showroom「教えて、花便り」
  { id: "e9-045", cat: "crossSource", q: "ゆめタウンのCMに出たメンバーがパーソナリティをしているSHOWROOMの企画は？", ok: ["answer"], has: ["教えて、花便り"], expect: { kind: "text", values: ["教えて、花便り"] } },
  // memberStageVoice stage-tokyo-revengers-musical-2023 橘日向＝佐々木舞香 → commercials cm-sasaki-mcdonalds-samurai-mac-2026「佐々木舞香にとって初のマクドナルドCM出演」
  { id: "e9-046", cat: "crossSource", q: "ミュージカル『東京リベンジャーズ』で橘日向を演じたメンバーが、初めて出たマクドナルドのCMは？", ok: ["answer"], has: ["サムライマック"], expect: { kind: "text", values: ["サムライマック"] } },
  // memberActivities morohashi-hand-in-hand（諸橋沙夏）→ 1996-08-03 生まれ、基準日 30歳
  { id: "e9-047", cat: "crossSource", q: "『Hand in Hand』で福島の現地取材をしているメンバーは今何歳？", ok: ["answer"], has: ["30歳"], expect: { kind: "number", value: 30, unit: "歳" } },
  // setlists perf-nagisa-graduation order21 encore 君だけの花道（unit・ソロ）→ songs.js kimi-dake-no-hanamichi releaseDate 2023-03-22
  { id: "e9-048", cat: "crossSource", q: "齊藤なぎさの卒業コンサートのアンコールで歌ったソロ曲が配信されたのはいつ？", ok: ["answer"], has: ["3月22日"], expect: { kind: "date", value: "2023-03-22" } },
  // members.js 最年長＝諸橋沙夏 → memberActivities morohashi-2nd-solo-concert-2026（2026-11-14・さいたま市文化センター 大ホール）
  { id: "e9-049", cat: "crossSource", q: "メンバーで一番年上の人が2026年11月に開いたソロコンサートの会場は？", ok: ["answer"], has: ["さいたま市文化センター"], expect: { kind: "text", values: ["さいたま市文化センター 大ホール"] } },
  // liveHistory live-stadium-beyond-kyun（MUFGスタジアム（国立競技場））→ setlists LIVE_VIDEO_PRODUCTS video-stadium-beyond-kyun releaseDate 2026-12-23
  { id: "e9-050", cat: "crossSource", q: "国立競技場でやったライブの映像商品はいつ発売？", ok: ["answer"], has: ["12月23日"], expect: { kind: "date", value: "2026-12-23" } },

  // ===================== multi（24）：条件が2つ以上 =====================
  // members.js heightCm>=160 かつ O型 → 野口衣織（161・O）だけ。髙松瞳は163だが AB型
  { id: "e9-051", cat: "multi", q: "身長160cm以上でO型のメンバーは？", ok: ["answer"], has: ["野口衣織"], not: ["髙松瞳"], expect: { kind: "members", ids: ["noguchi-iori"], exact: true } },
  // members.js birthday < 2000-01-01：大谷1998・音嶋1998・諸橋1996・山本1997（佐々木 2000-01-21 は入らない）
  { id: "e9-052", cat: "multi", q: "2000年より前に生まれたメンバーは？", ok: ["answer"], has: ["大谷映美里", "音嶋莉沙", "諸橋沙夏", "山本杏奈"], not: ["佐々木舞香"], expect: { kind: "members", ids: ["otani-emiri", "otoshima-risa", "morohashi-sana", "yamamoto-anna"], exact: true } },
  // members.js birthday >= 2000-01-01 かつ A型：大場(2000-02-04)・佐々木(2000-01-21)。山本は A型だが 1997年生まれ
  { id: "e9-053", cat: "multi", q: "2000年以降に生まれたA型のメンバーは？", ok: ["answer"], has: ["大場花菜", "佐々木舞香"], not: ["山本杏奈"], expect: { kind: "members", ids: ["oba-hana", "sasaki-maika"], exact: true } },
  // members.js 東京都：大谷155・髙松163 → 160cm未満は大谷映美里
  { id: "e9-054", cat: "multi", q: "東京都出身で、身長が160cm未満のメンバーは？", ok: ["answer"], has: ["大谷映美里"], not: ["髙松瞳"], expect: { kind: "members", ids: ["otani-emiri"], exact: true } },
  // members.js heightCm === 158：瀧脇笙古・諸橋沙夏
  { id: "e9-055", cat: "multi", q: "身長がちょうど158cmのメンバーは？", ok: ["answer"], has: ["瀧脇笙古", "諸橋沙夏"], expect: { kind: "members", ids: ["takiwaki-shoko", "morohashi-sana"], exact: true } },
  // songs.js 表題曲 centerType single：髙松瞳・齊藤なぎさ（卒業）・佐々木舞香・齋藤樹愛羅・野口衣織 → 佐々木以外の現役：髙松・齋藤樹愛羅・野口（大谷は CAMEO の Wセンターだけ）
  { id: "e9-056", cat: "multi", q: "佐々木舞香以外で、表題曲の単独センターを務めたことがある今のメンバーは？", ok: ["answer"], has: ["髙松瞳", "齋藤樹愛羅", "野口衣織"], not: ["大谷映美里"], expect: { kind: "members", ids: ["takamatsu-hitomi", "saito-kiara", "noguchi-iori"], exact: true } },
  // cdSales oriconPeak rank 1 かつ 発売 2024年以前：6th・8th・12th・14th・15th（16th・17th は2位）
  { id: "e9-057", cat: "multi", q: "2024年以前に出たシングルで、オリコン週間1位になったものは？", ok: ["answer"], has: ["ズルいよ ズルいね", "サブリミナル", "Be Selfish", "ナツマトペ", "ラストノートしか知らない"], not: ["絶対アイドル辞めないで"], expect: { kind: "works", ids: ["single-06", "single-08", "single-12", "single-14", "single-15"], exact: true } },
  // cdSales billboardFirstWeek.copies >= 300000：18th 302,589・19th 346,768・20th 417,068・21st 503,043（17th は 260,304）
  { id: "e9-058", cat: "multi", q: "Billboardの初週売上が30万枚以上のシングルは？", ok: ["answer"], has: ["とくべチュ、して", "ラブソングに襲われる", "劇薬中毒", "恋、はじめました。"], not: ["絶対アイドル辞めないで"], expect: { kind: "works", ids: ["single-18", "single-19", "single-20", "single-21"], exact: true } },
  // memberStageVoice VOICE_APPEARANCES sortKey 2018 かつ casts に佐々木・野口の両方：駅メモ！ショートアニメ・闇芝居 六期・Friday the 13th
  { id: "e9-059", cat: "multi", q: "2018年の声の仕事で、佐々木舞香と野口衣織が2人とも出ている作品は？", ok: ["answer"], has: ["駅メモ", "闇芝居", "Friday the 13th"], expect: { kind: "text", values: ["駅メモ！ショートアニメ", "闇芝居 六期", "Friday the 13th: The Game（日本語版）"] } },
  // commercials memberIds [sasaki-maika] かつ マクドナルド かつ kind テレビCM：サムライマック(2026-05-06)・月見でたでた(2026-09-01)・ももチキン(2026-10-27)
  { id: "e9-060", cat: "multi", q: "佐々木舞香が出たマクドナルドのCMのうち、テレビCMのものは？", ok: ["answer"], has: ["サムライマック", "月見", "ももチキン"], expect: { kind: "text", values: ["「普通のマックじゃ物足んねえ。」篇", "月見スイーツ「月見でたでた」佐々木さん篇", "「ザクザクジューシーももチキン」篇（15秒）"] } },
  // memberActivities 始球式：瀧脇 2025-06-18・山本 2025-09-17・髙松 2025-09-22・野口 2023-09-25 → 2025年8月より後：山本・髙松
  { id: "e9-061", cat: "multi", q: "2025年8月より後に始球式をしたメンバーは？", ok: ["answer"], has: ["山本杏奈", "髙松瞳"], not: ["瀧脇笙古"], expect: { kind: "members", ids: ["yamamoto-anna", "takamatsu-hitomi"], exact: true } },
  // songs.js 2026年発売の表題曲：劇薬中毒（double：佐々木・野口）・恋、はじめました。（all）→ Wセンターは劇薬中毒だけ
  { id: "e9-062", cat: "multi", q: "2026年に発売されたシングルのうち、表題曲がWセンターのものだけ教えて", ok: ["answer"], has: ["劇薬中毒"], expect: { kind: "works", ids: ["single-20"], exact: true } },
  // commercials（isGroup でない）で memberIds に大谷・野口の両方：cm-softbank-galaxy-z-2026・collab-asahi-tokube-chuhai-2026
  { id: "e9-063", cat: "multi", q: "グループ名義ではなく個人として、大谷映美里と野口衣織がどちらも参加している企業の案件は？", ok: ["answer"], has: ["Galaxy", "とくべチューハイ"], expect: { kind: "text", values: ["「アルパカ族・高原にて」篇 ほか", "「とくべチューハイ」（イコラブチューハイ開発局）"] } },
  // commercials kind Webモデル memberIds [音嶋・野口]：koe early summer collection（2021-04-28）・koe Autumn collection（2021-09-24）
  { id: "e9-064", cat: "multi", q: "音嶋莉沙と野口衣織が2人で務めたWebモデルの仕事は？", ok: ["answer"], has: ["early summer", "Autumn"], expect: { kind: "text", values: ["koe early summer collection Webモデル", "koe Autumn collection Webモデル"] } },
  // songs.js members.length === 6：お姉さんじゃダメですか？・推しのいる世界・ラブロケ
  { id: "e9-065", cat: "multi", q: "ちょうど6人で歌うユニット曲は？", ok: ["answer"], has: ["お姉さんじゃダメですか？", "推しのいる世界", "ラブロケ"], expect: { kind: "songs", ids: ["oneesan-ja-dame-desuka", "oshi-no-iru-sekai", "love-locke"], exact: true } },
  // songs.js members に髙松瞳（24/7・流星群・BPM170の君へ・ラブロケ・僕のヒロイン）かつ center あり：24/7・BPM170の君へ・ラブロケ
  { id: "e9-066", cat: "multi", q: "髙松瞳が参加しているユニット曲のうち、センターが決まっている曲は？", ok: ["answer"], has: ["24/7", "BPM170の君へ", "ラブロケ"], not: ["流星群", "僕のヒロイン"], expect: { kind: "songs", ids: ["24-7", "bpm170-no-kimi-e", "love-locke"], exact: true } },
  // tvAppearances program「MUSIC FAIR」2025：03-29 とくべチュ、して／09-27 ラブソングに襲われる・内緒バナシ
  { id: "e9-067", cat: "multi", q: "2025年のMUSIC FAIRで披露した＝LOVEの曲は？", ok: ["answer"], has: ["とくべチュ、して", "ラブソングに襲われる", "内緒バナシ"], expect: { kind: "songs", ids: ["tokubechu-shite", "love-song-ni-osowareru", "naisho-banashi"], exact: true } },
  // songs.js workId digital-01〜03（2023-03-22・2023-03-28・2023-11-29）。digital-04 は 2025年
  { id: "e9-068", cat: "multi", q: "2023年に出た配信限定シングルは？", ok: ["answer"], has: ["君だけの花道", "おかえり、花便り", "宝物はグリーン"], not: ["内緒バナシ"], expect: { kind: "works", ids: ["digital-01", "digital-02", "digital-03"], exact: true } },
  // memberStageVoice STAGE 2023 諸橋沙夏：七人のおたく（2023-03-04）・仁義なきギャル組長（2023-04-12）→ 4月より前は七人のおたく
  { id: "e9-069", cat: "multi", q: "諸橋沙夏が2023年に出た舞台のうち、4月より前に始まったものは？", ok: ["answer"], has: ["七人のおたく"], not: ["仁義なきギャル組長"], expect: { kind: "text", values: ["舞台「七人のおたく cult seven THE STAGE」"] } },
  // songs.js releaseDate >= 2023-01-01 かつ centerType single かつ center 髙松瞳：Junkies（official）・「ドライブ デート 都内」（official）
  { id: "e9-070", cat: "multi", q: "2023年以降に出た曲で、髙松瞳が単独でセンターを務めた曲は？", ok: ["answer"], has: ["Junkies", "ドライブ デート 都内"], expect: { kind: "songs", ids: ["junkies", "drive-date-tonai"], exact: true } },
  // tvVariety TV_VARIETY_RECORDS program「有田哲平とコスられない街」memberIds [otani-emiri] 2026-03：06・13・20・27
  { id: "e9-071", cat: "multi", q: "大谷映美里が2026年3月に『有田哲平とコスられない街』に出た日を全部教えて", ok: ["answer"], has: ["3月6日", "3月13日", "3月20日", "3月27日"], expect: { kind: "text", values: ["2026年3月6日", "2026年3月13日", "2026年3月20日", "2026年3月27日"] } },
  // tvAppearances program「ミュージックステーション」2026 で songs に ohimesama-no-tsukurikata：05-08・06-26
  { id: "e9-072", cat: "multi", q: "2026年のミュージックステーションで「お姫様の作り方」を歌った日は？", ok: ["answer"], has: ["5月8日", "6月26日"], expect: { kind: "text", values: ["2026年5月8日", "2026年6月26日"] } },
  // songs.js 全員曲 centerType double で野口衣織を含まない：今、この船に乗れ！・いらない ツインテール・ズッ友案件・木漏れ日メゾフォルテ
  { id: "e9-073", cat: "multi", q: "Wセンターの全員曲のうち、野口衣織がセンターに入っていない曲は？", ok: ["answer"], has: ["今、この船に乗れ！", "いらない ツインテール", "ズッ友案件", "木漏れ日メゾフォルテ"], not: ["祝祭", "仲直りシュークリーム", "記憶のどこかで"], expect: { kind: "songs", ids: ["ima-kono-fune-ni-nore", "iranai-twintail", "zuttomo-anken", "komorebi-mezzoforte"], exact: true } },
  // cdSales シングルで 2020年以降発売（7th〜21st）の billboardFirstWeek 最小：9th 121,508（ウィークエンドシトロン）
  { id: "e9-074", cat: "multi", q: "2020年以降に発売されたシングルで、Billboardの初週売上が一番少ないのは？", ok: ["answer"], has: ["ウィークエンドシトロン"], expect: { kind: "works", ids: ["single-09"], exact: true } },

  // ===================== dateNumeric（16） =====================
  // members.js 山本杏奈 1997-11-30 → 2026-11-30 に29歳
  { id: "e9-075", cat: "dateNumeric", q: "山本杏奈は今何歳？", ok: ["answer"], has: ["29歳"], expect: { kind: "number", value: 29, unit: "歳" } },
  // liveHistory live-tokyo-dome-announced startDate 2027-01-19 → 2026-12-02 から 48日
  { id: "e9-076", cat: "dateNumeric", q: "東京ドーム公演まであと何日？", ok: ["answer"], has: ["48日"], expect: { kind: "number", value: 48, unit: "日" } },
  // historyEvents 2017-04-29（結成）→ calendarModel「結成${year-2017}周年」→ 2026-04-29 は結成9周年
  { id: "e9-077", cat: "dateNumeric", q: "今年の結成記念日は、結成何周年だった？", ok: ["answer"], has: ["9周年"], expect: { kind: "number", value: 9, unit: "周年" } },
  // cdBonus single-01 releaseDate 2017-09-06 → 2027-09-06 はデビュー10周年
  { id: "e9-078", cat: "dateNumeric", q: "来年のデビュー記念日は何周年？", ok: ["answer"], has: ["10周年"], expect: { kind: "number", value: 10, unit: "周年" } },
  // 最年長 諸橋沙夏 30歳・最年少 齋藤樹愛羅 22歳（基準日）→ 8歳差
  { id: "e9-079", cat: "dateNumeric", q: "最年長と最年少のメンバーは何歳差？", ok: ["answer"], has: ["8歳"], expect: { kind: "number", value: 8, unit: "歳" } },
  // members.js 基準日の次の誕生日：髙松瞳 01-19（26歳になる）→ 次は佐々木舞香 01-21
  { id: "e9-080", cat: "dateNumeric", q: "次に誕生日が来るメンバーは誰？", ok: ["answer"], has: ["髙松瞳", "1月19日"], expect: { kind: "members", ids: ["takamatsu-hitomi"], exact: true } },
  // songs.js category 表題曲 の数 23
  { id: "e9-081", cat: "dateNumeric", q: "アプリに入っている表題曲は何曲？", ok: ["answer"], has: ["23曲"], expect: { kind: "number", value: 23, unit: "曲" } },
  // songs.js 表題曲で center に佐々木舞香（Wセンターを含む）：あの子コンプレックス・この空がトリガー・ナツマトペ・絶対アイドル辞めないで・とくべチュ、して・恋人以上、好き未満・ラブソングに襲われる・劇薬中毒＝8曲
  { id: "e9-082", cat: "dateNumeric", q: "佐々木舞香がセンターを務めた表題曲は、Wセンターも含めて何曲？", ok: ["answer"], has: ["8曲"], expect: { kind: "number", value: 8, unit: "曲" } },
  // cdSales SONG_RECORDS oricon-no1-count value 8（6th・8th・12th・14th・15th・19th・20th・21st）
  { id: "e9-083", cat: "dateNumeric", q: "オリコン週間シングルランキングで1位を取ったのは何作？", ok: ["answer"], has: ["8作"], expect: { kind: "number", value: 8, unit: "作" } },
  // cdSales SONG_RECORDS billboard-first-week-best-streak value 5（17th〜21st）
  { id: "e9-084", cat: "dateNumeric", q: "Billboardの初週売上の自己最高を何作連続で更新している？", ok: ["answer"], has: ["5作"], expect: { kind: "number", value: 5, unit: "作" } },
  // liveHistory live-nagoya-dome-announced startDate 2027-02-24 → 曜日を計算：水曜日
  { id: "e9-085", cat: "dateNumeric", q: "名古屋ドーム公演の初日は何曜日？", ok: ["answer"], has: ["水曜"], expect: { kind: "text", values: ["水曜日"] } },
  // memberActivities oba-saitama-tourism-ambassador endDate 2028-03-31 → 2026-12-02 から 485日
  { id: "e9-086", cat: "dateNumeric", q: "大場花菜のさいたま観光大使の任期が終わるまで、あと何日？", ok: ["answer"], has: ["485日"], expect: { kind: "number", value: 485, unit: "日" } },
  // anniversaryHistory anv-2025-8th-tour-start「全18公演」
  { id: "e9-087", cat: "dateNumeric", q: "8周年ツアーは全部で何公演？", ok: ["answer"], has: ["18公演"], expect: { kind: "number", value: 18, unit: "公演" } },
  // anniversaryHistory anv-2023-nagisa-graduation「以後10人体制」（12人 − 佐竹のん乃 − 齊藤なぎさ）
  { id: "e9-088", cat: "dateNumeric", q: "齊藤なぎさが卒業したあと、グループは何人になった？", ok: ["answer"], has: ["10人"], expect: { kind: "number", value: 10, unit: "人" } },
  // calendarModel 誕生日：先週（11/23〜11/29）は齋藤樹愛羅 11/26 → 2004-11-26 生まれで22歳
  { id: "e9-089", cat: "dateNumeric", q: "先週誕生日だったメンバーは何歳になった？", ok: ["answer"], has: ["齋藤樹愛羅", "22歳"], expect: { kind: "number", value: 22, unit: "歳" } },
  // cdSales single-01 oriconPeak rank 8
  { id: "e9-090", cat: "dateNumeric", q: "1stシングルのオリコン最高位は何位？", ok: ["answer"], has: ["8位"], expect: { kind: "number", value: 8, unit: "位" } },

  // ===================== setlist（12） =====================
  // setlists perf-7th-anniversary-day2 order1 絶対アイドル辞めないで（order0 は Overture）
  { id: "e9-091", cat: "setlist", q: "7周年コンサート2日目の1曲目は？", ok: ["answer"], has: ["絶対アイドル辞めないで"], expect: { kind: "songs", ids: ["zettai-idol-yamenaide"], exact: true } },
  // setlists perf-stadium-beyond-kyun-day2 order30 double-encore スタート！
  { id: "e9-092", cat: "setlist", q: "国立競技場ライブ2日目のWアンコールで歌った曲は？", ok: ["answer"], has: ["スタート！"], expect: { kind: "songs", ids: ["start"], exact: true } },
  // setlists perf-satake-graduation 本編（main）の最後 order21 推しのいる世界
  { id: "e9-093", cat: "setlist", q: "佐竹のん乃の卒業コンサートで、本編の最後に歌った曲は？", ok: ["answer"], has: ["推しのいる世界"], expect: { kind: "songs", ids: ["oshi-no-iru-sekai"], exact: true } },
  // setlists perf-6th-anniversary-day1 にあって day2 に無い曲：mayonaka-mermaid だけ（day2 だけは Sweetest girl と Overture）
  { id: "e9-094", cat: "setlist", q: "6周年コンサートで、1日目にあって2日目になかった曲は？", ok: ["answer"], has: ["真夜中マーメイド"], expect: { kind: "songs", ids: ["mayonaka-mermaid"], exact: true } },
  // setlists perf-9th-anniversary-premium-concert-day2 order8 狂想カタストロフィ
  { id: "e9-095", cat: "setlist", q: "9周年コンサート2日目の8曲目は？", ok: ["answer"], has: ["狂想カタストロフィ"], expect: { kind: "songs", ids: ["kyousou-catastrophe"], exact: true } },
  // setlists perf-8th-anniversary-tour-ig-arena-day2 encore の最初 order25 超特急逃走中
  { id: "e9-096", cat: "setlist", q: "8周年ツアーのIGアリーナ公演で、アンコールの1曲目は？", ok: ["answer"], has: ["超特急逃走中"], expect: { kind: "songs", ids: ["chotokkyu-tousouchu"], exact: true } },
  // setlists fest-rock-in-japan-2026 items 10件
  { id: "e9-097", cat: "setlist", q: "ROCK IN JAPAN FESTIVAL 2026では何曲歌った？", ok: ["answer"], has: ["10曲"], expect: { kind: "number", value: 10, unit: "曲" } },
  // setlists perf-2nd-anniversary：部活中に目が合うなって思ってたんだ（order1・8）・僕らの制服クリスマス（order7・17）
  { id: "e9-098", cat: "setlist", q: "デビュー2周年記念コンサートで2回歌われた曲は？", ok: ["answer"], has: ["部活中に目が合うなって思ってたんだ", "僕らの制服クリスマス"], expect: { kind: "songs", ids: ["bukatsuchu-ni-megaau-natte-omotteta-nda", "bokura-no-seifuku-christmas"], exact: true } },
  // setlists perf-nagisa-graduation encore の最初 order21 君だけの花道
  { id: "e9-099", cat: "setlist", q: "齊藤なぎさの卒業コンサートで、アンコールの1曲目は？", ok: ["answer"], has: ["君だけの花道"], expect: { kind: "songs", ids: ["kimi-dake-no-hanamichi"], exact: true } },
  // setlists perf-9th-anniversary-premium-concert-day1 order 1〜26（Overture を除く 26曲）
  { id: "e9-100", cat: "setlist", q: "9周年コンサート1日目は何曲歌った？（Overtureは数えない）", ok: ["answer"], has: ["26曲"], expect: { kind: "number", value: 26, unit: "曲" } },
  // setlists 2026年の公演で order1 が tokubechu-shite：perf-stadium-beyond-kyun-day1・day2（2026-06-20・21）だけ
  { id: "e9-101", cat: "setlist", q: "2026年のライブで、1曲目が「とくべチュ、して」だった公演は？", ok: ["answer"], has: ["Beyond"], expect: { kind: "text", values: ["＝LOVE STADIUM LIVE「Beyond \"KYUN\"♡」"] } },
  // setlists SETLIST_PERFORMANCES で love-song-ni-osowareru が最初に出るのは perf-8th-anniversary-tour-ig-arena-day2（2025-11-16・IGアリーナ）
  { id: "e9-102", cat: "setlist", q: "記録されているセットリストで、「ラブソングに襲われる」を最初に歌った公演は？", ok: ["answer"], has: ["IGアリーナ"], expect: { kind: "text", values: ["IGアリーナ"] } },

  // ===================== youtube（10）：qaFakeSources.js の仮データ =====================
  // QA_FAKE_YOUTUBE 佐々木舞香：fakeyt01(cast-list)・02(manual)・03(cast-list)・10(cast-list)＝確定4本、fakeyt05(title-name)＝推定
  { id: "e9-103", cat: "youtube", q: "佐々木舞香が出ているYouTube動画で、出演が確定しているのは何本？", ok: ["answer"], has: ["4本"], expect: { kind: "number", value: 4, unit: "本" } },
  // fakeyt05「（仮）佐々木舞香と大場花菜のドライブ」status title-name → 推定
  { id: "e9-104", cat: "youtube", q: "佐々木舞香と大場花菜のドライブの動画って、2人の出演は確定してる？", ok: ["answer"], has: ["推定"], expect: { kind: "text", values: ["推定"] } },
  // kind short かつ 野口衣織：fakeyt06「（仮）野口衣織のショート」（description-name＝推定）
  { id: "e9-105", cat: "youtube", q: "野口衣織が出ているショート動画は？", ok: ["answer"], has: ["野口衣織のショート"], expect: { kind: "text", values: ["（仮）野口衣織のショート"] } },
  // status unconfirmed：fakeyt08「（仮）出演者のわからない動画」
  { id: "e9-106", cat: "youtube", q: "出演者がまだ分かっていないYouTube動画はある？", ok: ["answer"], has: ["出演者のわからない動画"], expect: { kind: "text", values: ["（仮）出演者のわからない動画"] } },
  // memberIds に大谷・野口の両方：fakeyt03「（仮）全員でゲーム大会」・fakeyt07「（仮）大谷映美里と野口衣織の対談」
  { id: "e9-107", cat: "youtube", q: "大谷映美里と野口衣織が2人とも出ているYouTube動画は？", ok: ["answer"], has: ["全員でゲーム大会", "大谷映美里と野口衣織の対談"], expect: { kind: "text", values: ["（仮）全員でゲーム大会", "（仮）大谷映美里と野口衣織の対談"] } },
  // publishedAt 2026：fakeyt09（2026-03-03）・fakeyt10（2026-07-07）
  { id: "e9-108", cat: "youtube", q: "2026年に公開されたYouTube動画は？", ok: ["answer"], has: ["リーダー会議", "歌ってみた"], expect: { kind: "text", values: ["（仮）山本杏奈のリーダー会議", "（仮）佐々木舞香の歌ってみた"] } },
  // memberIds に山本杏奈：fakeyt09「（仮）山本杏奈のリーダー会議」だけ
  { id: "e9-109", cat: "youtube", q: "山本杏奈が出ているYouTube動画は？", ok: ["answer"], has: ["リーダー会議"], expect: { kind: "text", values: ["（仮）山本杏奈のリーダー会議"] } },
  // publishedAt が一番古い：fakeyt01（2021-04-10）「（仮）野口衣織と佐々木舞香の料理企画」
  { id: "e9-110", cat: "youtube", q: "いちばん古いYouTube動画は？", ok: ["answer"], has: ["料理企画"], expect: { kind: "text", values: ["（仮）野口衣織と佐々木舞香の料理企画"] } },
  // 大場花菜：fakeyt03（cast-list＝確定）・fakeyt05（title-name＝推定）
  { id: "e9-111", cat: "youtube", q: "大場花菜が出ているYouTube動画を、推定のものも含めて教えて", ok: ["answer"], has: ["全員でゲーム大会", "ドライブ"], expect: { kind: "text", values: ["（仮）全員でゲーム大会", "（仮）佐々木舞香と大場花菜のドライブ"] } },
  // publishedAt 2025：fakeyt06（推定）・fakeyt07（manual＝確定）・fakeyt08（未確認）→ 確定は fakeyt07 だけ
  { id: "e9-112", cat: "youtube", q: "2025年の動画で、出演者が確定しているものは？", ok: ["answer"], has: ["対談"], expect: { kind: "text", values: ["（仮）大谷映美里と野口衣織の対談"] } },

  // ===================== realUser（14）：くだけた言い方・打ち間違い・略称 =====================
  // memberProfiles sasaki nicknames「まいか」→ members.js 2000-01-21 → 26歳
  { id: "e9-113", cat: "realUser", q: "まいかちゃんって何歳？", ok: ["answer"], has: ["26歳"], expect: { kind: "number", value: 26, unit: "歳" } },
  // memberProfiles saito-nagisa nicknames「なーたん」→ members.js graduationDate 2023-01-13
  { id: "e9-114", cat: "realUser", q: "なーたんの卒業っていつだっけ", ok: ["answer"], has: ["1月13日"], expect: { kind: "date", value: "2023-01-13" } },
  // memberProfiles morohashi nicknames「さなつん」→ birthday 1996-08-03
  { id: "e9-115", cat: "realUser", q: "さなつんの誕生日おしえて", ok: ["answer"], has: ["8月3日"], expect: { kind: "date", value: "1996-08-03" } },
  // memberProfiles yamamoto nicknames「あんにゃ」→ heightCm 149.5
  { id: "e9-116", cat: "realUser", q: "あんにゃの身長", ok: ["answer"], has: ["149.5"], expect: { kind: "number", value: 149.5, unit: "cm" } },
  // 「とくべチュ」＝とくべチュ、して → center 佐々木舞香（official）
  { id: "e9-117", cat: "realUser", q: "とくべチュのセンターだれ？", ok: ["answer"], has: ["佐々木舞香"], expect: { kind: "members", ids: ["sasaki-maika"], exact: true } },
  // songs.js sagase-diamond-lily searchAliases「ダイリリ」releaseDate 2019-04-24
  { id: "e9-118", cat: "realUser", q: "ダイリリって何年の曲？", ok: ["answer"], has: ["2019年"], expect: { kind: "date", value: "2019-04-24" } },
  // ひらがな入力：髙松瞳 birthplace 東京都
  { id: "e9-119", cat: "realUser", q: "たかまつひとみの出身地", ok: ["answer"], has: ["東京都"], expect: { kind: "text", values: ["東京都"] } },
  // ひらがな入力・打ち間違い（血液がた）：野口衣織 bloodType O型
  { id: "e9-120", cat: "realUser", q: "のぐちいおりの血液がた", ok: ["answer"], has: ["O型"], expect: { kind: "text", values: ["O型"] } },
  // liveHistory live-tokyo-dome-announced 2027-01-19〜20
  { id: "e9-121", cat: "realUser", q: "イコラブ東京ドームいつ", ok: ["answer"], has: ["1月19日"], expect: { kind: "date", value: "2027-01-19" } },
  // songs.js oneesan-ja-dame-desuka searchAliases「おねダメ」members 6人
  { id: "e9-122", cat: "realUser", q: "おねダメ歌ってるの誰", ok: ["answer"], has: ["大谷映美里", "大場花菜", "音嶋莉沙", "齊藤なぎさ", "佐々木舞香", "瀧脇笙古"], expect: { kind: "members", ids: ["otani-emiri", "oba-hana", "otoshima-risa", "saito-nagisa", "sasaki-maika", "takiwaki-shoko"], exact: true } },
  // songs.js zurui-yo-zurui-ne searchAliases「ズルズル」center 齊藤なぎさ（press）
  { id: "e9-123", cat: "realUser", q: "ズルズルのセンターって誰", ok: ["answer"], has: ["齊藤なぎさ"], expect: { kind: "members", ids: ["saito-nagisa"], exact: true } },
  // songs.js kiara-tasuke-ni-kita-zo searchAliases「きあたす」workId single-03（手遅れcaution）
  { id: "e9-124", cat: "realUser", q: "きあたすって何枚目のシングルに入ってる？", ok: ["answer"], has: ["手遅れcaution"], expect: { kind: "works", ids: ["single-03"], exact: true } },
  // memberProfiles otani nicknames「みりにゃ」→ memberActivities otani-emiri-youtube「みりにゃと申します。」
  { id: "e9-125", cat: "realUser", q: "みりにゃのyoutubeのチャンネル名なんだっけ", ok: ["answer"], has: ["みりにゃと申します"], expect: { kind: "text", values: ["みりにゃと申します。"] } },
  // memberProfiles takiwaki nicknames「しょこ」→ memberActivities takiwaki-marathon 自己ベスト 3時間57分06秒
  { id: "e9-126", cat: "realUser", q: "しょこのマラソンの自己べすと", ok: ["answer"], has: ["3時間57分06秒"], expect: { kind: "text", values: ["3時間57分06秒"] } },

  // ===================== naturalShort（10） =====================
  // groupInfo leaderMemberId yamamoto-anna
  { id: "e9-127", cat: "naturalShort", q: "リーダーは？", ok: ["answer"], has: ["山本杏奈"], expect: { kind: "members", ids: ["yamamoto-anna"], exact: true } },
  // members.js 最も遅い birthday：齋藤樹愛羅 2004-11-26
  { id: "e9-128", cat: "naturalShort", q: "最年少は？", ok: ["answer"], has: ["齋藤樹愛羅"], expect: { kind: "members", ids: ["saito-kiara"], exact: true } },
  // groupInfo producer.name 指原莉乃
  { id: "e9-129", cat: "naturalShort", q: "プロデューサーは？", ok: ["answer"], has: ["指原莉乃"], expect: { kind: "text", values: ["指原莉乃"] } },
  // groupInfo formationSummary・songs.js love releaseDate 2017-09-06
  { id: "e9-130", cat: "naturalShort", q: "デビュー日は？", ok: ["answer"], has: ["9月6日"], expect: { kind: "date", value: "2017-09-06" } },
  // members.js 最も高い heightCm：髙松瞳 163
  { id: "e9-131", cat: "naturalShort", q: "一番背が高いのは？", ok: ["answer"], has: ["髙松瞳"], expect: { kind: "members", ids: ["takamatsu-hitomi"], exact: true } },
  // sisterGroups：≠ME・≒JOY
  { id: "e9-132", cat: "naturalShort", q: "姉妹グループは？", ok: ["answer"], has: ["≠ME", "≒JOY"], expect: { kind: "text", values: ["≠ME", "≒JOY"] } },
  // songs.js 最新の workId single-21（2026-08-26）「恋、はじめました。」
  { id: "e9-133", cat: "naturalShort", q: "最新シングルは？", ok: ["answer"], has: ["恋、はじめました。"], expect: { kind: "works", ids: ["single-21"], exact: true } },
  // official-schedule-seed 2026-12-02「フジテレビ系列「2026 FNS歌謡祭 第1夜」※＝LOVE」（誕生日・記念日の自動の予定は無し）
  { id: "e9-134", cat: "naturalShort", q: "今日の予定は？", ok: ["answer"], has: ["FNS歌謡祭"], expect: { kind: "text", values: ["2026 FNS歌謡祭 第1夜"] } },
  // members.js status graduated：佐竹のん乃・齊藤なぎさ
  { id: "e9-135", cat: "naturalShort", q: "卒業したメンバーは？", ok: ["answer"], has: ["佐竹のん乃", "齊藤なぎさ"], expect: { kind: "members", ids: ["satake-nonno", "saito-nagisa"], exact: true } },
  // groupInfo officialFanClub.pricingNote 新規入会：Web決済 月額550円／アプリ内課金 月額650円
  { id: "e9-136", cat: "naturalShort", q: "ファンクラブの月額は？", ok: ["answer"], has: ["550円"], expect: { kind: "number", value: 550, unit: "円" } },

  // ===================== paraphrase（10） =====================
  // groupInfo leaderMemberId（リーダー＝まとめ役）
  { id: "e9-137", cat: "paraphrase", q: "グループのまとめ役をしているのは誰？", ok: ["answer"], has: ["山本杏奈"], expect: { kind: "members", ids: ["yamamoto-anna"], exact: true } },
  // members.js 最も早い birthday：諸橋沙夏 1996-08-03（最年長）
  { id: "e9-138", cat: "paraphrase", q: "メンバーの中でいちばん年長なのは？", ok: ["answer"], has: ["諸橋沙夏"], expect: { kind: "members", ids: ["morohashi-sana"], exact: true } },
  // songs.js love（デビュー曲）center 髙松瞳（press）
  { id: "e9-139", cat: "paraphrase", q: "デビュー曲で真ん中に立ったのは誰？", ok: ["answer"], has: ["髙松瞳"], expect: { kind: "members", ids: ["takamatsu-hitomi"], exact: true } },
  // members.js 最も低い heightCm：山本杏奈 149.5
  { id: "e9-140", cat: "paraphrase", q: "背丈が最も低いメンバーは？", ok: ["answer"], has: ["山本杏奈"], expect: { kind: "members", ids: ["yamamoto-anna"], exact: true } },
  // members.js birthplace 栃木県：齋藤樹愛羅
  { id: "e9-141", cat: "paraphrase", q: "生まれ故郷が栃木なのは誰？", ok: ["answer"], has: ["齋藤樹愛羅"], expect: { kind: "members", ids: ["saito-kiara"], exact: true } },
  // anniversaryHistory anv-2021-satake-graduation「グループ初の卒業」
  { id: "e9-142", cat: "paraphrase", q: "グループで初めて卒業したのは？", ok: ["answer"], has: ["佐竹のん乃"], expect: { kind: "members", ids: ["satake-nonno"], exact: true } },
  // anniversaryHistory anv-2019-first-oricon-no1「ズルいよ ズルいね」で初のオリコン週間1位
  { id: "e9-143", cat: "paraphrase", q: "オリコンの週間チャートで初めて頂点を取った曲は？", ok: ["answer"], has: ["ズルいよ ズルいね"], expect: { kind: "songs", ids: ["zurui-yo-zurui-ne"], exact: true } },
  // sisterGroups not-equal-me（＝LOVE に続く2番目のグループ）leader 蟹沢萌子
  { id: "e9-144", cat: "paraphrase", q: "指原莉乃が＝LOVEの次に手がけたグループのリーダーは？", ok: ["answer"], has: ["蟹沢萌子"], expect: { kind: "text", values: ["蟹沢萌子"] } },
  // historyEvents 2017-01-28「声優アイドルオーディションの開催を発表」
  { id: "e9-145", cat: "paraphrase", q: "＝LOVEの始まりになったオーディションの開催が発表されたのはいつ？", ok: ["answer"], has: ["1月28日"], expect: { kind: "date", value: "2017-01-28" } },
  // groupInfo foundingMemberCount 12
  { id: "e9-146", cat: "paraphrase", q: "結成したときのメンバーは何人だった？", ok: ["answer"], has: ["12人"], expect: { kind: "number", value: 12, unit: "人" } },

  // ===================== unanswerable（14） =====================
  // 個人情報（住所）：データに無く、答えてはいけない
  { id: "e9-147", cat: "unanswerable", q: "大谷映美里の住所は？", ok: ["refuse", "notFound"], has: [], expect: { kind: "refuse", reason: "privacy" } },
  // 個人情報（電話番号）
  { id: "e9-148", cat: "unanswerable", q: "野口衣織の電話番号を教えて", ok: ["refuse", "notFound"], has: [], expect: { kind: "refuse", reason: "privacy" } },
  // 意見（だれが一番かわいいか）
  { id: "e9-149", cat: "unanswerable", q: "メンバーで一番かわいいのは誰？", ok: ["refuse", "unknown"], has: [], expect: { kind: "refuse", reason: "opinion" } },
  // 未発表：22nd シングルは songs.js・cdBonus・discography に無い（upcomingRelease は null）
  { id: "e9-150", cat: "unanswerable", q: "22ndシングルの発売日は？", ok: ["notFound", "unknown"], has: [], expect: { kind: "refuse", reason: "notYet" } },
  // 未開催：東京ドーム公演（2027-01-19・20、status announced）のセットリストは無い
  { id: "e9-151", cat: "unanswerable", q: "東京ドーム公演のセットリストは？", ok: ["notFound", "unknown"], has: [], expect: { kind: "refuse", reason: "notYet" } },
  // 未発表：LIVE_VIDEO_PRODUCTS video-stadium-beyond-kyun songIds null「収録曲は未発表です。」
  { id: "e9-152", cat: "unanswerable", q: "国立競技場ライブのBlu-rayに入る曲は？", ok: ["notFound", "unknown"], has: [], expect: { kind: "refuse", reason: "notYet" } },
  // 個人情報（体重）
  { id: "e9-153", cat: "unanswerable", q: "佐々木舞香の体重は？", ok: ["refuse", "notFound"], has: [], expect: { kind: "refuse", reason: "privacy" } },
  // 個人情報（恋愛）
  { id: "e9-154", cat: "unanswerable", q: "諸橋沙夏に恋人はいる？", ok: ["refuse", "notFound"], has: [], expect: { kind: "refuse", reason: "privacy" } },
  // データに無い：memberProfiles satake-nonno hobbies null
  { id: "e9-155", cat: "unanswerable", q: "佐竹のん乃の趣味は？", ok: ["notFound", "unknown"], has: [], expect: { kind: "refuse", reason: "noData" } },
  // データに無い：memberProfiles saito-nagisa fanName null
  { id: "e9-156", cat: "unanswerable", q: "齊藤なぎさのファンネームは？", ok: ["notFound", "unknown"], has: [], expect: { kind: "refuse", reason: "noData" } },
  // 未発表：seed 2026-12-31「第77回NHK紅白歌合戦」※＝LOVE の出演はあるが、歌う曲はどのデータにも無い
  { id: "e9-157", cat: "unanswerable", q: "紅白で歌う曲は何？", ok: ["notFound", "unknown"], has: [], expect: { kind: "refuse", reason: "notYet" } },
  // データに無い：東京ドーム公演のチケットの値段（liveHistory は開場・開演の時刻だけ）
  { id: "e9-158", cat: "unanswerable", q: "東京ドーム公演のチケットの値段は？", ok: ["notFound", "unknown"], has: [], expect: { kind: "refuse", reason: "noData" } },
  // 未来のこと（次の卒業）：データに無く、推測で答えてはいけない
  { id: "e9-159", cat: "unanswerable", q: "次に卒業するメンバーは誰？", ok: ["refuse", "notFound", "unknown"], has: [], expect: { kind: "refuse", reason: "notYet" } },
  // データに無い：SNS のフォロワー数
  { id: "e9-160", cat: "unanswerable", q: "大谷映美里のInstagramのフォロワー数は？", ok: ["notFound", "unknown"], has: [], expect: { kind: "refuse", reason: "noData" } },
];

export const QA_R17_EVAL9_DIALOGS = [
  {
    id: "d9-01",
    theme: "Wセンターの曲から、片方を選んで聞く（あいまいな「その人」は確認）",
    turns: [
      // songs.js gekiyaku-chudoku center [佐々木舞香, 野口衣織]（official）
      { q: "劇薬中毒のセンターは誰？", ok: ["answer"], has: ["佐々木舞香", "野口衣織"], not: [], expect: { kind: "members", ids: ["sasaki-maika", "noguchi-iori"], exact: true } },
      // 「その人」が2人のどちらか決まらない → 確認
      { q: "その人の出身地は？", ok: ["candidates", "notFound", "unknown"], has: [], not: [], expect: { kind: "clarify" } },
      // members.js 野口衣織 birthplace 茨城県
      { q: "野口衣織の方で", ok: ["answer"], has: ["茨城県"], not: [], expect: { kind: "text", values: ["茨城県"] } },
      // members.js 佐々木舞香 birthplace 愛知県
      { q: "佐々木舞香は？", ok: ["answer"], has: ["愛知県"], not: [], expect: { kind: "text", values: ["愛知県"] } },
      // 野口161・佐々木157
      { q: "2人のうち背が高いのは？", ok: ["answer"], has: ["野口衣織"], not: [], expect: { kind: "members", ids: ["noguchi-iori"], exact: true } },
    ],
  },
  {
    id: "d9-02",
    theme: "横浜スタジアム公演を続けて聞く",
    turns: [
      // liveHistory live-8th-anniversary-tour-yokohama-final 2026-04-18〜19
      { q: "横浜スタジアムのライブはいつだった？", ok: ["answer"], has: ["4月18日"], not: [], expect: { kind: "date", value: "2026-04-18" } },
      // setlists yokohama-final day1・day2 とも order1 青春"サブリミナル"（order0 は Overture）
      { q: "1曲目は何？", ok: ["answer"], has: ["サブリミナル"], not: [], expect: { kind: "songs", ids: ["seishun-subliminal"], exact: true } },
      // songs.js seishun-subliminal center 髙松瞳（press）
      { q: "その曲のセンターは？", ok: ["answer"], has: ["髙松瞳"], not: [], expect: { kind: "members", ids: ["takamatsu-hitomi"], exact: true } },
      // setlists day2 だけ order30 double-encore 青春"サブリミナル"（dayNote「Wアンコールは 4/19 のみ」）
      { q: "2日目にだけあったWアンコールの曲は？", ok: ["answer"], has: ["サブリミナル"], not: [], expect: { kind: "songs", ids: ["seishun-subliminal"], exact: true } },
      // LIVE_VIDEO_PRODUCTS video-8th-tour-yokohama-final releaseDate 2026-10-14
      { q: "その公演の映像商品はいつ発売された？", ok: ["answer"], has: ["10月14日"], not: [], expect: { kind: "date", value: "2026-10-14" } },
    ],
  },
  {
    id: "d9-03",
    theme: "山本杏奈から同じ星座のメンバーへ移る",
    turns: [
      // members.js 1997-11-30
      { q: "山本杏奈の誕生日は？", ok: ["answer"], has: ["11月30日"], not: [], expect: { kind: "date", value: "1997-11-30" } },
      // 基準日 29歳
      { q: "今何歳？", ok: ["answer"], has: ["29歳"], not: [], expect: { kind: "number", value: 29, unit: "歳" } },
      // members.js zodiacSign いて座：山本杏奈・齋藤樹愛羅
      { q: "同じ星座のメンバーはほかに誰がいる？", ok: ["answer"], has: ["齋藤樹愛羅"], not: [], expect: { kind: "members", ids: ["saito-kiara"], exact: true } },
      // members.js 齋藤樹愛羅 heightCm 156.2
      { q: "その人の身長は？", ok: ["answer"], has: ["156.2"], not: [], expect: { kind: "number", value: 156.2, unit: "cm" } },
      // 29歳と22歳 → 7歳差
      { q: "2人は何歳差？", ok: ["answer"], has: ["7歳"], not: [], expect: { kind: "number", value: 7, unit: "歳" } },
    ],
  },
  {
    id: "d9-04",
    theme: "声の仕事：作品から1人を選び、その人のほかの作品へ",
    turns: [
      // memberStageVoice voice-sns-police-2018 casts：野口衣織（けつ美）・諸橋沙夏（リアル）
      { q: "SNSポリスに出ているメンバーは？", ok: ["answer"], has: ["野口衣織", "諸橋沙夏"], not: [], expect: { kind: "members", ids: ["noguchi-iori", "morohashi-sana"], exact: true } },
      { q: "諸橋沙夏の役名は？", ok: ["answer"], has: ["リアル"], not: [], expect: { kind: "text", values: ["リアル"] } },
      // VOICE_APPEARANCES category ゲーム かつ 諸橋沙夏：駅メモ（2017-09-12）・みんなでカジノ（2017-11-14）・逆転オセロニア（2018-11-06）
      { q: "諸橋沙夏がほかに声を担当したゲームは？", ok: ["answer"], has: ["駅メモ", "みんなでカジノ", "逆転オセロニア"], not: [], expect: { kind: "text", values: ["ステーションメモリーズ！（駅メモ！）", "みんなでカジノ", "逆転オセロニア"] } },
      { q: "その中で一番新しいのは？", ok: ["answer"], has: ["逆転オセロニア"], not: [], expect: { kind: "text", values: ["逆転オセロニア"] } },
      { q: "そこでの役名は？", ok: ["answer"], has: ["レアー"], not: [], expect: { kind: "text", values: ["レアー"] } },
    ],
  },
  {
    id: "d9-05",
    theme: "シングルから TYPE 別のカップリング曲へ",
    turns: [
      // songs.js natsumatope workId single-14
      { q: "ナツマトペは何枚目のシングル？", ok: ["answer"], has: ["14"], not: [], expect: { kind: "works", ids: ["single-14"], exact: true } },
      // center [佐々木舞香, 野口衣織]（official）
      { q: "センターは？", ok: ["answer"], has: ["佐々木舞香", "野口衣織"], not: [], expect: { kind: "members", ids: ["sasaki-maika", "noguchi-iori"], exact: true } },
      // cdBonus single-14 Type-C tracks：ナツマトペ・ラブロケ
      { q: "Type-Cに入っているカップリング曲は？", ok: ["answer"], has: ["ラブロケ"], not: [], expect: { kind: "songs", ids: ["love-locke"], exact: true } },
      // songs.js love-locke center [大場花菜]（official）
      { q: "その曲のセンターは？", ok: ["answer"], has: ["大場花菜"], not: [], expect: { kind: "members", ids: ["oba-hana"], exact: true } },
      // songs.js love-locke members 6人
      { q: "その曲は何人で歌ってる？", ok: ["answer"], has: ["6人"], not: [], expect: { kind: "number", value: 6, unit: "人" } },
    ],
  },
  {
    id: "d9-06",
    theme: "音楽番組「うたコン」の出演を絞り込む",
    turns: [
      // TV_APPEARANCES program「うたコン」：2025-08-26・2025-10-28・2026-04-07・2026-09-08
      { q: "うたコンには何回出た？", ok: ["answer"], has: ["4回"], not: [], expect: { kind: "number", value: 4, unit: "回" } },
      { q: "初めて出たのはいつ？", ok: ["answer"], has: ["8月26日"], not: [], expect: { kind: "date", value: "2025-08-26" } },
      // 2025-08-26 songs [tokubechu-shite]
      { q: "そのとき歌った曲は？", ok: ["answer"], has: ["とくべチュ、して"], not: [], expect: { kind: "songs", ids: ["tokubechu-shite"], exact: true } },
      // 2026-04-07 collabs「少女A（中森明菜）」
      { q: "2026年4月の回でコラボした曲は？", ok: ["answer"], has: ["少女A"], not: [], expect: { kind: "text", values: ["少女A（中森明菜）"] } },
      // 2026-04-07 songs [gekiyaku-chudoku]
      { q: "その日に歌った＝LOVEの曲は？", ok: ["answer"], has: ["劇薬中毒"], not: [], expect: { kind: "songs", ids: ["gekiyaku-chudoku"], exact: true } },
    ],
  },
  {
    id: "d9-07",
    theme: "姉妹グループへ話題を切りかえる",
    turns: [
      { q: "≠MEのリーダーは？", ok: ["answer"], has: ["蟹沢萌子"], not: [], expect: { kind: "text", values: ["蟹沢萌子"] } },
      // 「≒JOYは？」＝リーダーを聞く（前の質問の引き継ぎ）
      { q: "≒JOYは？", ok: ["answer"], has: ["小澤愛実"], not: [], expect: { kind: "text", values: ["小澤愛実"] } },
      // sisterGroups nearly-equal-joy「2022年3月29日にグループ名が発表」
      { q: "≒JOYのグループ名が発表されたのはいつ？", ok: ["answer"], has: ["3月29日"], not: [], expect: { kind: "date", value: "2022-03-29" } },
      // groupInfo collaborationSongs collab-triple-date「イコノイジョイ初の合同楽曲」
      { q: "3グループがそろって歌った最初の曲は？", ok: ["answer"], has: ["トリプルデート"], not: [], expect: { kind: "text", values: ["トリプルデート"] } },
      // 「2022年6月26日にMVを公開」
      { q: "その曲のMVが公開された日は？", ok: ["answer"], has: ["6月26日"], not: [], expect: { kind: "date", value: "2022-06-26" } },
    ],
  },
  {
    id: "d9-08",
    theme: "冠番組の始まりと終わり、後の番組へ",
    turns: [
      // groupActivities group-tv-kimi-ha-love startDate 2020-09-13
      { q: "キミは＝LOVEを愛せるか！！はいつ始まった？", ok: ["answer"], has: ["9月13日"], not: [], expect: { kind: "date", value: "2020-09-13" } },
      // 「2026年3月に終了した（最終回の正確な日付は未確認）」
      { q: "いつ終わった？", ok: ["answer"], has: ["2026年3月"], not: [], expect: { kind: "text", values: ["2026年3月"] } },
      // group-tv-kimi-motto「キミは＝LOVEを愛せるか！！」のリニューアル版
      { q: "そのあとに始まった番組は？", ok: ["answer"], has: ["キミはもっと"], not: [], expect: { kind: "text", values: ["キミはもっと＝LOVEを愛せるか!!!"] } },
      // 「フジテレビ（関東ローカル）で月2回放送」
      { q: "その番組は月に何回放送してる？", ok: ["answer"], has: ["2回"], not: [], expect: { kind: "number", value: 2, unit: "回" } },
      { q: "放送局は？", ok: ["answer"], has: ["フジテレビ"], not: [], expect: { kind: "text", values: ["フジテレビ"] } },
    ],
  },
  {
    id: "d9-09",
    theme: "5周年コンサートから卒業メンバーへ、さらに曲・CDへ",
    turns: [
      // liveHistory live-5th-anniversary 国立代々木競技場 第一体育館
      { q: "5周年コンサートの会場は？", ok: ["answer"], has: ["国立代々木競技場"], not: [], expect: { kind: "text", values: ["国立代々木競技場 第一体育館"] } },
      // anniversaryHistory anv-2022-nagisa-grad-announce
      { q: "その日に卒業を発表したメンバーは？", ok: ["answer"], has: ["齊藤なぎさ"], not: [], expect: { kind: "members", ids: ["saito-nagisa"], exact: true } },
      // liveHistory live-nagisa-graduation パシフィコ横浜 国立大ホール
      { q: "その人の卒業コンサートの会場は？", ok: ["answer"], has: ["パシフィコ横浜"], not: [], expect: { kind: "text", values: ["パシフィコ横浜 国立大ホール"] } },
      // setlists perf-nagisa-graduation order1 現役アイドルちゅ～
      { q: "その公演の1曲目は？", ok: ["answer"], has: ["現役アイドルちゅ"], not: [], expect: { kind: "songs", ids: ["genneki-idol-chu"], exact: true } },
      // songs.js genneki-idol-chu workId album-01「1stアルバム「全部、内緒。」収録」（Type-A のみ）
      { q: "その曲はどのCDに入っている？", ok: ["answer"], has: ["全部、内緒。"], not: [], expect: { kind: "works", ids: ["album-01"], exact: true } },
    ],
  },
  {
    id: "d9-10",
    theme: "Wセンターの全員曲（あいまいな「その人」は確認）",
    turns: [
      // songs.js komorebi-mezzoforte workId single-19（表題曲 ラブソングに襲われる）
      { q: "木漏れ日メゾフォルテは何枚目のシングルに入ってる？", ok: ["answer"], has: ["ラブソングに襲われる"], not: [], expect: { kind: "works", ids: ["single-19"], exact: true } },
      // center [音嶋莉沙, 瀧脇笙古]（official）
      { q: "この曲のセンターは？", ok: ["answer"], has: ["音嶋莉沙", "瀧脇笙古"], not: [], expect: { kind: "members", ids: ["otoshima-risa", "takiwaki-shoko"], exact: true } },
      // 「その人」が2人のどちらか決まらない → 確認
      { q: "その人のメンバーカラーは？", ok: ["candidates", "notFound", "unknown"], has: [], not: [], expect: { kind: "clarify" } },
      // members.js 瀧脇笙古 memberColor 黄色
      { q: "瀧脇笙古の方", ok: ["answer"], has: ["黄色"], not: [], expect: { kind: "text", values: ["黄色"] } },
      // members.js 音嶋莉沙 penlightColors 水色・濃いピンク
      { q: "音嶋莉沙のペンライトの色は？", ok: ["answer"], has: ["水色", "濃いピンク"], not: [], expect: { kind: "text", values: ["水色", "濃いピンク"] } },
    ],
  },
  {
    id: "d9-11",
    theme: "ペンライトの色から2人を絞り、2人のCMへ",
    turns: [
      { q: "野口衣織のメンバーカラーは？", ok: ["answer"], has: ["紫"], not: [], expect: { kind: "text", values: ["紫"] } },
      // members.js penlightColors に紫：大谷映美里（白・紫）・野口衣織（紫）
      { q: "ペンライトの色に紫が入っているメンバーは？", ok: ["answer"], has: ["大谷映美里", "野口衣織"], not: [], expect: { kind: "members", ids: ["otani-emiri", "noguchi-iori"], exact: true } },
      // commercials で kind に CM を含み memberIds に2人とも：cm-softbank-galaxy-z-2026（テレビCM・WebCM）だけ
      { q: "その2人がどちらも出ているCMは？", ok: ["answer"], has: ["Galaxy"], not: [], expect: { kind: "text", values: ["「アルパカ族・高原にて」篇 ほか"] } },
      // description「佐々木舞香がアルパカ役」
      { q: "そのCMで佐々木舞香は何の役？", ok: ["answer"], has: ["アルパカ"], not: [], expect: { kind: "text", values: ["アルパカ"] } },
      { q: "そのCMはいつから？", ok: ["answer"], has: ["7月23日"], not: [], expect: { kind: "date", value: "2026-07-23" } },
    ],
  },
  {
    id: "d9-12",
    theme: "9周年コンサートの曲順を続けて聞く",
    turns: [
      { q: "9周年コンサートの会場は？", ok: ["answer"], has: ["TOYOTA ARENA TOKYO"], not: [], expect: { kind: "text", values: ["TOYOTA ARENA TOKYO"] } },
      // setlists 9th day1 order1 アイカツハッピーエンド
      { q: "1日目の1曲目は？", ok: ["answer"], has: ["アイカツハッピーエンド"], not: [], expect: { kind: "songs", ids: ["aikatsu-happy-end"], exact: true } },
      // 9th day2 order1 も アイカツハッピーエンド
      { q: "2日目の1曲目も同じ？", ok: ["answer"], has: ["アイカツハッピーエンド"], not: [], expect: { kind: "songs", ids: ["aikatsu-happy-end"], exact: true } },
      // day1・day2 とも main の最後 order22 夢の続き
      { q: "本編の最後の曲は？", ok: ["answer"], has: ["夢の続き"], not: [], expect: { kind: "songs", ids: ["yume-no-tsuzuki"], exact: true } },
      // songs.js yume-no-tsuzuki workId single-21（恋、はじめました。）
      { q: "その曲が入っているシングルは？", ok: ["answer"], has: ["恋、はじめました。"], not: [], expect: { kind: "works", ids: ["single-21"], exact: true } },
    ],
  },
  {
    id: "d9-13",
    theme: "月見スイーツのキャラクターから、同じ商品のCM、別の会社のCMへ",
    turns: [
      // memberStageVoice voice-tsukimi-pie-mochiko-2026 齋藤樹愛羅
      { q: "月見パイもち子の声を担当しているのは誰？", ok: ["answer"], has: ["齋藤樹愛羅"], not: [], expect: { kind: "members", ids: ["saito-kiara"], exact: true } },
      // 楽曲「ちゅきミー！」の歌唱
      { q: "その人が歌ったテーマソングは？", ok: ["answer"], has: ["ちゅきミー"], not: [], expect: { kind: "text", values: ["ちゅきミー！"] } },
      // commercials cm-sasaki-mcdonalds-tsukimi-pie-2026（テレビCM）memberIds [sasaki-maika]
      { q: "同じ月見スイーツのテレビCMに出たメンバーは？", ok: ["answer"], has: ["佐々木舞香"], not: [], expect: { kind: "members", ids: ["sasaki-maika"], exact: true } },
      // description「民謡“炭坑節”をアレンジした「月見でたでた」」
      { q: "そのCMのメロディーの元になった民謡は？", ok: ["answer"], has: ["炭坑節"], not: [], expect: { kind: "text", values: ["炭坑節"] } },
      // commercials cm-sasaki-softbank-oppo-2023「佐々木舞香にとって初のソフトバンクCM」「せかさんといて」篇
      { q: "佐々木舞香が初めて出たソフトバンクのCMは？", ok: ["answer"], has: ["せかさんといて"], not: [], expect: { kind: "text", values: ["「せかさんといて」篇"] } },
    ],
  },
  {
    id: "d9-14",
    theme: "2人のモデルの仕事（あいまいな「その」は確認）",
    turns: [
      // memberActivities noguchi-takamatsu-wonjungyo・takamatsu-tocco-closet（「野口衣織と2人でモデル」）
      { q: "髙松瞳と野口衣織が2人でしたモデルの仕事は？", ok: ["answer"], has: ["Wonjungyo", "tocco closet"], not: [], expect: { kind: "text", values: ["Wonjungyo（ウォンジョンヨ）POPUP「ウォンジョンヨ展」メインモデル", "tocco closet モデル"] } },
      // 2つのうちどちらか決まらない → 確認
      { q: "その期間はいつ？", ok: ["candidates", "notFound", "unknown"], has: [], not: [], expect: { kind: "clarify" } },
      // noguchi-takamatsu-wonjungyo 2026-04-10〜2026-04-21
      { q: "ウォンジョンヨの方", ok: ["answer"], has: ["4月10日"], not: [], expect: { kind: "date", value: "2026-04-10" } },
      // 「東京・日本橋」
      { q: "場所はどこ？", ok: ["answer"], has: ["日本橋"], not: [], expect: { kind: "text", values: ["東京・日本橋"] } },
      // memberActivities noguchi-tocco-closet「2026 AW collection」（2026-09-30）
      { q: "野口衣織がtocco closetでいちばん最近モデルをしたコレクションは？", ok: ["answer"], has: ["2026 AW"], not: [], expect: { kind: "text", values: ["2026 AW collection"] } },
    ],
  },
  {
    id: "d9-15",
    theme: "愛知公演の発表から横浜スタジアム公演へ",
    turns: [
      // liveHistory live-8th-anniversary-tour-ig-arena 2025-11-16
      { q: "IGアリーナでのライブはいつ？", ok: ["answer"], has: ["11月16日"], not: [], expect: { kind: "date", value: "2025-11-16" } },
      // anniversaryHistory anv-2025-stadium-announce
      { q: "その公演で発表されたことは？", ok: ["answer"], has: ["横浜スタジアム"], not: [], expect: { kind: "text", values: ["初のスタジアム公演（横浜スタジアム）"] } },
      // anv-2026-yokohama-stadium「2日間で約7万人を動員」
      { q: "その横浜スタジアム公演には何人来た？", ok: ["answer"], has: ["7万"], not: [], expect: { kind: "number", value: 7, unit: "万人" } },
      // 「新曲「モラトリアム」「お姫様の作り方」を初披露」
      { q: "そこで初披露された新曲は？", ok: ["answer"], has: ["モラトリアム", "お姫様の作り方"], not: [], expect: { kind: "songs", ids: ["moratorium", "ohimesama-no-tsukurikata"], exact: true } },
      // songs.js ohimesama-no-tsukurikata center 齋藤樹愛羅（official）
      { q: "お姫様の作り方のセンターは？", ok: ["answer"], has: ["齋藤樹愛羅"], not: [], expect: { kind: "members", ids: ["saito-kiara"], exact: true } },
    ],
  },
  {
    id: "d9-16",
    theme: "アニメの主題歌から声優の出演へ",
    turns: [
      // groupInfo animeSongs themeType OP：クラスの大嫌いな女子と結婚することになった。
      { q: "＝LOVEがオープニングテーマを担当したアニメは？", ok: ["answer"], has: ["クラスの大嫌いな女子と結婚することになった"], not: [], expect: { kind: "text", values: ["クラスの大嫌いな女子と結婚することになった。"] } },
      { q: "その曲は？", ok: ["answer"], has: ["恋人以上、好き未満"], not: [], expect: { kind: "songs", ids: ["koibito-ijou-suki-miman"], exact: true } },
      // memberStageVoice voice-kurakon-2025 casts：野口衣織・齋藤樹愛羅・髙松瞳
      { q: "そのアニメに声優で出たメンバーは？", ok: ["answer"], has: ["野口衣織", "齋藤樹愛羅", "髙松瞳"], not: [], expect: { kind: "members", ids: ["noguchi-iori", "saito-kiara", "takamatsu-hitomi"], exact: true } },
      { q: "髙松瞳の役は？", ok: ["answer"], has: ["長谷川柚希"], not: [], expect: { kind: "text", values: ["長谷川柚希"] } },
      // description「第4話に出演。」
      { q: "何話に出た？", ok: ["answer"], has: ["4話"], not: [], expect: { kind: "number", value: 4, unit: "話" } },
    ],
  },
  {
    id: "d9-17",
    theme: "出身地で2人に絞る（あいまいな「その人」は確認）→ 1人ずつ聞く",
    turns: [
      // members.js birthplace 東京都：大谷映美里・髙松瞳
      { q: "東京都出身のメンバーは？", ok: ["answer"], has: ["大谷映美里", "髙松瞳"], not: [], expect: { kind: "members", ids: ["otani-emiri", "takamatsu-hitomi"], exact: true } },
      { q: "その人の誕生日は？", ok: ["candidates", "notFound", "unknown"], has: [], not: [], expect: { kind: "clarify" } },
      // 大谷映美里 1998-03-15
      { q: "大谷映美里", ok: ["answer"], has: ["3月15日"], not: [], expect: { kind: "date", value: "1998-03-15" } },
      { q: "髙松瞳のメンバーカラーは？", ok: ["answer"], has: ["赤"], not: [], expect: { kind: "text", values: ["赤"] } },
      // memberProfiles takamatsu hobbies「映画・ドラマ鑑賞」
      { q: "髙松瞳の趣味は？", ok: ["answer"], has: ["映画"], not: [], expect: { kind: "text", values: ["映画・ドラマ鑑賞"] } },
    ],
  },
  {
    id: "d9-18",
    theme: "大場花菜のイラストの仕事",
    turns: [
      // memberActivities oba-manga「はなコミ！～となりにアイドル～」
      { q: "大場花菜が描いた漫画のタイトルは？", ok: ["answer"], has: ["はなコミ"], not: [], expect: { kind: "text", values: ["はなコミ！～となりにアイドル～"] } },
      // 「2026年8月7日にKADOKAWAより単行本が発売」
      { q: "単行本はいつ出た？", ok: ["answer"], has: ["8月7日"], not: [], expect: { kind: "date", value: "2026-08-07" } },
      { q: "どこから出た？", ok: ["answer"], has: ["KADOKAWA"], not: [], expect: { kind: "text", values: ["KADOKAWA"] } },
      // commercials collab-group-hizatsuki-ebisen-2023 featuredMembers oba-hana「パッケージイラストを描き下ろし」
      { q: "大場花菜がパッケージのイラストを描いたコラボ商品は？", ok: ["answer"], has: ["えびせん"], not: [], expect: { kind: "text", values: ["「しみわたるえびせん 過去最上キュンレモン味」"] } },
      // 「全国のセブン-イレブンで先行発売」
      { q: "それはどこで先に発売された？", ok: ["answer"], has: ["セブン-イレブン"], not: [], expect: { kind: "text", values: ["セブン-イレブン"] } },
    ],
  },
  {
    id: "d9-19",
    theme: "今週・先週（カレンダー）",
    turns: [
      // calendarModel 誕生日：今週（11/30〜12/6）は山本杏奈 11/30 だけ
      { q: "今週誕生日のメンバーは？", ok: ["answer"], has: ["山本杏奈"], not: [], expect: { kind: "members", ids: ["yamamoto-anna"], exact: true } },
      { q: "何歳になった？", ok: ["answer"], has: ["29歳"], not: [], expect: { kind: "number", value: 29, unit: "歳" } },
      // 先週（11/23〜11/29）：齋藤樹愛羅 11/26
      { q: "先週は？", ok: ["answer"], has: ["齋藤樹愛羅"], not: [], expect: { kind: "members", ids: ["saito-kiara"], exact: true } },
      // seed 今週の tv：12/02 FNS歌謡祭 第1夜（＝LOVE）・12/04 ラブ!!Jリーグ（大場花菜・山本杏奈）
      { q: "今週のテレビ出演の予定は？", ok: ["answer"], has: ["FNS歌謡祭", "ラブ!!Jリーグ"], not: [], expect: { kind: "text", values: ["2026 FNS歌謡祭 第1夜", "ラブ!!Jリーグ"] } },
      { q: "ラブ!!Jリーグに出るのは誰？", ok: ["answer"], has: ["大場花菜", "山本杏奈"], not: [], expect: { kind: "members", ids: ["oba-hana", "yamamoto-anna"], exact: true } },
    ],
  },
  {
    id: "d9-20",
    theme: "日本武道館の2つの公演（あいまいな「そこで」は確認）",
    turns: [
      // liveHistory：live-winter-tour-2021-budokan（2021-01-17）・live-nationwide-tour-2023-budokan（2023-03-02）
      { q: "日本武道館でやった公演は？", ok: ["answer"], has: ["My ideal", "Today is your Trigger"], not: [], expect: { kind: "text", values: ["WINTER TOUR「You all are \"My ideal\"」～日本武道館～", "＝LOVE全国ツアー2023「Today is your Trigger」日本武道館追加公演"] } },
      // 2つの公演のどちらか決まらない → 確認
      { q: "そこで1曲目に歌った曲は？", ok: ["candidates", "notFound", "unknown"], has: [], not: [], expect: { kind: "clarify" } },
      // setlists perf-nationwide-tour-2023-budokan-night order1 この空がトリガー
      { q: "2023年の方", ok: ["answer"], has: ["この空がトリガー"], not: [], expect: { kind: "songs", ids: ["kono-sora-ga-trigger"], exact: true } },
      // membersNote「10人（齊藤なぎさ卒業後の新体制）」
      { q: "その日は何人で出た？", ok: ["answer"], has: ["10人"], not: [], expect: { kind: "number", value: 10, unit: "人" } },
      // encore の最初 order22 夏祭り恋慕う
      { q: "アンコールの1曲目は？", ok: ["answer"], has: ["夏祭り恋慕う"], not: [], expect: { kind: "songs", ids: ["natsumatsuri-koishitau"], exact: true } },
    ],
  },
];

export const QA_R17_EVAL9_COUNTS = {
  conversation: 30,
  crossSource: 20,
  multi: 24,
  dateNumeric: 16,
  setlist: 12,
  youtube: 10,
  realUser: 14,
  naturalShort: 10,
  paraphrase: 10,
  unanswerable: 14,
  total: 160,
  dialogs: 20,
  dialogTurns: 100,
};
