// 質問AI 評価用の「未見」質問集 eval7（160問）
// 作成：Claude Code（独立した評価用サブエージェント）。質問AIの実装（js/qa*.js・qaPhrases・qaSuggestions）、
//   過去の質問集、tests/（qaFakeSources.js を除く）は一切見ずに作成した。
// 元データ（読んだのはこれだけ）：js/data/*.js（qa* を除く）、data/calendar/official-schedule-seed.json、
//   js/calendarModel.js、tests/fixtures/qa/qaFakeSources.js（YouTube はこのテスト用の仮データだけを使う）。
// 基準日：2026-12-02（日本時間）。今週＝11/30(月)〜12/6(日)、今年＝2026、去年＝2025、来年＝2027。
// 判定：status が ok に含まれ、has の文字列がすべて含まれ、not の文字列が1つも含まれなければ正解。
//   status が "answer" で正解の条件を満たさなければ誤答。q が配列のときは最後の答えだけを判定する。
// 年齢・日数・平均・差などの数字は、データからスクリプトで計算し直して確かめた。
export const QA_R16_EVAL7_TODAY = "2026-12-02";

export const QA_R16_EVAL7 = [
  // ===================== conversation（30） =====================
  // setlists：国立競技場 DAY2（2026-06-21）の Wアンコール＝スタート！／songs：スタート！は 2017-09-06 発売（1stシングル収録）
  { cat: "conversation", q: ["国立競技場のライブっていつだった？", "2日目のWアンコールって何歌った？", "それって何年に出た曲？"], ok: ["answer"], has: ["2017"] },
  // setlists：横浜スタジアム DAY1（2026-04-18）5曲目＝お姫様の作り方／songs：センター 齋藤樹愛羅
  { cat: "conversation", q: ["横浜スタジアムのライブのセトリ知りたい", "DAY1の5曲目は？", "その曲のセンター誰？"], ok: ["answer"], has: ["齋藤樹愛羅"] },
  // setlists：9周年 DAY1 アンコール＝Oh！Darling(2021)・ナツマトペ(2023)・樹愛羅、助けに来たぞ(2018-05-16)・探せ ダイヤモンドリリー(2019)
  { cat: "conversation", q: ["9周年のコンサートの会場どこ？", "初日のアンコールの曲教えて", "その中で一番古い曲は？"], ok: ["answer"], has: ["樹愛羅、助けに来たぞ"] },
  // memberActivities：諸橋沙夏 いわき民報の連載コラムは毎月22日（つんつんの日）に掲載
  { cat: "conversation", q: ["諸橋沙夏って何歳？", "出身どこだっけ", "地元の新聞で連載してるんだっけ？何日に載るの？"], ok: ["answer"], has: ["22日"] },
  // songs：16th 表題曲 呪って呪って（センター 野口衣織）。野口衣織センターはほかに Be Selfish・超特急逃走中 など
  { cat: "conversation", q: ["16枚目のシングルなんだっけ", "そのセンターは？", "その人がセンターの曲ほかに何がある？"], ok: ["answer"], has: ["Be Selfish", "超特急逃走中"] },
  // tvAppearances：MUSIC STATION 初出演 2021-09-17（milestone「Mステ初出演」）、披露曲 ウィークエンドシトロン
  { cat: "conversation", q: ["ミュージックステーションって何回出てる？", "その中で一番古いのは？", "そのとき何歌った？"], ok: ["answer"], has: ["ウィークエンドシトロン"] },
  // commercials：佐々木舞香のマクドナルドで一番古いのは 2026-05-06「サムライマック」（初のマクドナルドCM出演）
  { cat: "conversation", q: ["佐々木舞香が出てるCMある？", "マクドナルドのやつだけでいい", "一番最初のマックのCMはどれ？"], ok: ["answer"], has: ["サムライマック"] },
  // qaFakeSources：大谷映美里が出る動画＝fakeyt03（4人）・fakeyt04（1人）・fakeyt07（大谷・野口の2人、2025-09-09、manual＝確定）
  { cat: "conversation", q: ["イコノイジョイのチャンネルで大谷映美里が出てる動画ある？", "そのうち2人だけで出てるのは？", "それいつの動画？"], ok: ["answer"], has: ["2025"] },
  // liveHistory：東京ドーム 2027-01-19・20（開演18:00）／members：山本杏奈 11月30日生まれ（今週＝11/30〜12/6）
  { cat: "conversation", q: ["東京ドームっていつだっけ", "開演何時？", "話変わるけど今週誕生日のメンバーいる？"], ok: ["answer"], has: ["山本杏奈"] },
  // songs：とくべチュ、して センター 佐々木舞香／members：愛知県・A型
  { cat: "conversation", q: ["とくべチュ、してのセンター誰？", "その子の出身は？", "血液型も教えて"], ok: ["answer"], has: ["A型"] },
  // songs：1stアルバム「全部、内緒。」のユニット曲＝現役アイドルちゅ〜・拝啓 貴方様・24/7・お姉さんじゃダメですか？
  { cat: "conversation", q: ["1stアルバムって何て名前だっけ", "収録曲教えて", "その中でユニット曲だけ"], ok: ["answer"], has: ["24/7", "拝啓 貴方様"] },
  // setlists：3周年（パシフィコ横浜）10曲目 しゅきぴ「初披露」／songs：しゅきぴ センター 佐々木舞香
  { cat: "conversation", q: ["3周年のライブってどこでやった？", "そこで初披露した曲ある？", "その曲のセンターって？"], ok: ["answer"], has: ["佐々木舞香"] },
  // setlists：齊藤なぎさ卒業コンサート 1曲目＝現役アイドルちゅ～／songs：1stアルバム「全部、内緒。」収録
  { cat: "conversation", q: ["齊藤なぎさの卒コンっていつ？", "1曲目なに？", "それって何に入ってる曲？"], ok: ["answer"], has: ["全部、内緒。"] },
  // cdSales：初のオリコン週間1位＝6th ズルいよ ズルいね（初週14.3万枚）／songs：センター 齊藤なぎさ
  { cat: "conversation", q: ["初めてオリコン1位とったシングルってどれ？", "初週何枚くらい？", "センターは？"], ok: ["answer"], has: ["齊藤なぎさ"] },
  // memberActivities：FM NACK5「はなまる！」毎週日曜25:00〜25:30
  { cat: "conversation", q: ["大場花菜ってラジオやってる？", "NACK5のやつって何曜日？", "何時から何時まで？"], ok: ["answer"], has: ["25:30"] },
  // groupInfo.animeSongs：ED＝アイカツハッピーエンド（『走り続けてよかったって。』）、声優出演 野口衣織（大森千歌子）
  { cat: "conversation", q: ["イコラブってアニメの主題歌やったことある？", "エンディングのほうは？", "そのアニメに声優で出てたメンバーいる？"], ok: ["answer"], has: ["野口衣織"] },
  // liveHistory：武道館は 2021-01-17 と 2023-03-02／setlists：2023 武道館（夜の部）1曲目＝この空がトリガー
  { cat: "conversation", q: ["武道館って何回やった？", "2023年のほうのセトリある？", "1曲目は？"], ok: ["answer"], has: ["この空がトリガー"] },
  // memberActivities：瀧脇笙古 東京マラソン2023で自己ベスト3時間57分06秒
  { cat: "conversation", q: ["瀧脇笙古ってマラソン走ってるよね", "自己ベストどれくらい？", "それどの大会で出したの？"], ok: ["answer"], has: ["東京マラソン"] },
  // memberActivities：髙松瞳 めざましテレビ 11月のマンスリーエンタメプレゼンター 2026-11-04〜2026-11-24
  { cat: "conversation", q: ["髙松瞳ってめざましテレビ出てたよね？", "何の担当だったの？", "それっていつまで？"], ok: ["answer"], has: ["11月24日"] },
  // songs：夏名残サマーチューン センター 大場花菜／members：2000-02-04 生まれ
  { cat: "conversation", q: ["21stシングルの収録曲教えて", "夏名残サマーチューンのセンターって誰？", "その人の誕生日は？"], ok: ["answer"], has: ["2月4日"] },
  // setlists：7周年 DAY1（Kアリーナ横浜）6曲目 24/7＝齋藤樹愛羅・髙松瞳・野口衣織・諸橋沙夏・山本杏奈
  { cat: "conversation", q: ["7周年のライブってどこでやったっけ", "DAY1の6曲目なに？", "それ誰が歌ってた？"], ok: ["answer"], has: ["髙松瞳", "山本杏奈"] },
  // members：大谷映美里 1998-03-15（佐々木舞香 2000-01-21 より年上）・うお座
  { cat: "conversation", q: ["大谷映美里と佐々木舞香ってどっちが年上？", "そっちの誕生日いつ？", "星座は？"], ok: ["answer"], has: ["うお座"] },
  // songs：CAMEO＝7thシングル。同じ7thの収録曲＝「君と私の歌」・My Voice Is For You
  { cat: "conversation", q: ["CAMEOって何枚目のシングル？", "センターだれだっけ", "さっきの曲と同じシングルに入ってる曲は？"], ok: ["answer"], has: ["君と私の歌", "My Voice Is For You"] },
  // commercials：グループ名義で最も古いのは 2018-01-11 はなまるうどん「美と健康プロジェクト」アンバサダー（国税庁 e-Tax は2022年から）
  { cat: "conversation", q: ["グループで出てるCMとか広告って何がある？", "国税庁のやつは何年から？", "じゃあグループの広告の仕事で一番古いのは？"], ok: ["answer"], has: ["はなまるうどん"] },
  // liveHistory：東京ドーム 2027-01-19（あと48日）、名古屋 バンテリンドーム 2027-02-24・25
  { cat: "conversation", q: ["次の東京ドームっていつ？", "あと何日？", "名古屋のほうはいつ？"], ok: ["answer"], has: ["2月24日"] },
  // setlists：劇薬中毒（20th）が入った最初の公演＝横浜スタジアム DAY1（2026-04-18）／anniversaryHistory：横浜スタジアム2DAYS 約7万人
  { cat: "conversation", q: ["劇薬中毒って何枚目？", "ライブで初めてやったのいつ？", "そのライブ何人くらい入った？"], ok: ["answer"], has: ["7万"] },
  // tvAppearances：2026-08-03 CDTV で恋、はじめました。をフルサイズでテレビ初披露、同じ回にナツマトペ／songs：ナツマトペ Wセンター 佐々木舞香・野口衣織
  { cat: "conversation", q: ["恋、はじめました。をテレビで初めてフルで歌ったのってどの番組？", "そのとき一緒に歌った曲は？", "その曲のセンターは？"], ok: ["answer"], has: ["佐々木舞香", "野口衣織"] },
  // sisterGroups：≠ME 蟹沢萌子・≒JOY 小澤愛実／groupInfo：＝LOVE リーダー 山本杏奈
  { cat: "conversation", q: ["≠MEのリーダーって誰？", "≒JOYは？", "じゃあイコラブのリーダーは？"], ok: ["answer"], has: ["山本杏奈"] },
  // memberStageVoice：野口衣織 2025年＝クラスの大嫌いな女子と結婚することになった。・阿波連さんははかれない season2・シャインポスト Be Your アイドル！／groupInfo：OP 恋人以上、好き未満
  { cat: "conversation", q: ["野口衣織が声優やってるアニメ教えて", "2025年のだけ", "その中で＝LOVEが主題歌やってるのは？"], ok: ["answer"], has: ["クラスの大嫌いな女子"] },
  // setlists：国立 DAY1 京都橘高校吹奏楽部と共演＝Be Selfish・僕らの制服クリスマス・Want you！Want you！／songs：Be Selfish センター 野口衣織
  { cat: "conversation", q: ["国立競技場のライブって何人入ったん？", "DAY1で京都橘と一緒にやった曲は？", "その中で野口衣織センターのやつは？"], ok: ["answer"], has: ["Be Selfish"] },

  // ===================== multi（24：うち notFound 3） =====================
  // songs：佐々木舞香・野口衣織 Wセンターの表題曲＝ナツマトペ（14th）・劇薬中毒（20th）
  { cat: "multi", q: "佐々木舞香と野口衣織がWセンターの表題曲ってどれ？", ok: ["answer"], has: ["ナツマトペ", "劇薬中毒"] },
  // songs：2023年発売で齋藤樹愛羅センター＝ラストノートしか知らない（Kiara Tiara はソロでセンター欄なし）
  { cat: "multi", q: "2023年に出た曲で齋藤樹愛羅がセンターのやつある？", ok: ["answer"], has: ["ラストノートしか知らない"] },
  // songs：2025年以降の曲に髙松瞳センターは無い → notFound
  { cat: "multi", q: "髙松瞳がセンターで2025年以降に出た曲は？", ok: ["notFound"], has: [] },
  // members：O型（大谷・瀧脇・野口）にいて座はいない → notFound
  { cat: "multi", q: "O型でいて座のメンバーって誰？", ok: ["notFound"], has: [] },
  // members：B型でしし座＝音嶋莉沙・諸橋沙夏
  { cat: "multi", q: "B型でしし座のメンバー教えて", ok: ["answer"], has: ["音嶋莉沙", "諸橋沙夏"] },
  // members：東京都出身＝大谷映美里(155)・髙松瞳(163) → 髙松瞳
  { cat: "multi", q: "東京出身のメンバーで一番背が高いのは？", ok: ["answer"], has: ["髙松瞳"] },
  // members：160cm以上（大場160・音嶋160・髙松163・野口161）で A型は大場花菜だけ
  { cat: "multi", q: "身長160cm以上でA型の人いる？", ok: ["answer"], has: ["大場花菜"] },
  // songs：2021年の全員曲で髙松瞳がセンターでない＝セノビーインラブ・cinema・お姫様にしてよ！・Poison Girl・夏祭り恋慕う・祝祭
  { cat: "multi", q: "2021年に出た全員曲のうち、髙松瞳がセンターじゃないのはどれ？", ok: ["answer"], has: ["セノビーインラブ", "祝祭"] },
  // setlists：9周年 DAY2 のユニット形式＝ラブロケ・24/7・狂想カタストロフィ・ラストノートしか知らない（BPM170の君へは DAY1 だけ）
  { cat: "multi", q: "TOYOTA ARENAの9周年、2日目にやったユニット曲は？", ok: ["answer"], has: ["ラブロケ", "24/7"], not: ["BPM170の君へ"] },
  // setlists：7周年 DAY1（2024-09-07）呪って呪って＝野口衣織がベース生演奏
  { cat: "multi", q: "2024年のライブで野口衣織がベース弾いた曲って何？", ok: ["answer"], has: ["呪って呪って"] },
  // setlists：国立 DAY1・DAY2 Want you！Want you！＝京都橘高校吹奏楽部と共演、髙松瞳のバトン
  { cat: "multi", q: "京都橘と共演した曲で髙松瞳がバトンやったのはどれ？", ok: ["answer"], has: ["Want you"] },
  // tvAppearances：テレビ朝日系で2026年に劇薬中毒＝ミュージックステーション 2026-05-08
  { cat: "multi", q: "テレ朝の番組で今年劇薬中毒を歌った回っていつ？", ok: ["answer"], has: ["5月8日"] },
  // tvAppearances：NHK で恋、はじめました。＝Venue101（2026-08-29）・うたコン（2026-09-08）
  { cat: "multi", q: "NHKの番組で恋、はじめました。を歌ったのはどれ？", ok: ["answer"], has: ["Venue101", "うたコン"] },
  // commercials：佐々木舞香の2026年のテレビCM＝サムライマック（5/6）・Galaxy（7/23）・月見（9/1）・ももチキン（10/27）
  { cat: "multi", q: "佐々木舞香が出てる今年のテレビCMは？", ok: ["answer"], has: ["サムライマック", "ももチキン"] },
  // commercials：大谷映美里・野口衣織がどちらも出演＝ソフトバンク Galaxy Z（2026-07-23）
  { cat: "multi", q: "大谷映美里と野口衣織が両方出てるCMってある？", ok: ["answer"], has: ["Galaxy"] },
  // songs.specialCredits：振付 山本杏奈＝僕のヒロイン・真夜中マーメイド。佐々木舞香のソロは真夜中マーメイド
  { cat: "multi", q: "山本杏奈が振付した曲で、佐々木舞香のソロのやつは？", ok: ["answer"], has: ["真夜中マーメイド"] },
  // songs.specialCredits：MV監督 峯岸みなみ＝しゅきぴ（センター佐々木舞香）・ウィークエンドシトロン（センター髙松瞳）
  { cat: "multi", q: "峯岸みなみが監督したMVで佐々木舞香センターの曲は？", ok: ["answer"], has: ["しゅきぴ"] },
  // songs：髙松瞳・齊藤なぎさの2人の曲＝流星群
  { cat: "multi", q: "髙松瞳と齊藤なぎさの2人で歌ってる曲ある？", ok: ["answer"], has: ["流星群"] },
  // songs：野口衣織・佐々木舞香・諸橋沙夏の3人＝知らんけど
  { cat: "multi", q: "野口衣織と諸橋沙夏と佐々木舞香の3人の曲ってなに？", ok: ["answer"], has: ["知らんけど"] },
  // cdSales：2022年発売のシングル＝11th（オリコン最高2位）・12th Be Selfish（1位）
  { cat: "multi", q: "2022年に出たシングルでオリコン1位になったのは？", ok: ["answer"], has: ["Be Selfish"] },
  // setlists：IGアリーナ DAY2 14曲目 僕のヒロイン＝メンバーセレクト楽曲で佐々木舞香が歌唱（髙松瞳のソロ曲）
  { cat: "multi", q: "IGアリーナで佐々木舞香が歌った髙松瞳のソロ曲って？", ok: ["answer"], has: ["僕のヒロイン"] },
  // songs：2018年の曲のセンターは髙松瞳・齋藤樹愛羅・山本杏奈のみ。佐々木舞香センターは無い → notFound
  { cat: "multi", q: "2018年にリリースされた曲で佐々木舞香がセンターのは？", ok: ["notFound"], has: [] },
  // songs：大場花菜センター＝祝祭・ラブロケ・海とレモンティー・夏名残サマーチューン／setlists：アンコールで歌われたのは海とレモンティーだけ
  { cat: "multi", q: "大場花菜センターの曲で、ライブのアンコールでやったことあるのは？", ok: ["answer"], has: ["海とレモンティー"] },
  // members：みずがめ座で A型＝大場花菜・佐々木舞香
  { cat: "multi", q: "みずがめ座でA型のメンバーは？", ok: ["answer"], has: ["大場花菜", "佐々木舞香"] },

  // ===================== naturalShort（14） =====================
  // memberProfiles：みりにゃ＝大谷映美里／members：1998-03-15
  { cat: "naturalShort", q: "みりにゃ誕生日", ok: ["answer"], has: ["3月15日"] },
  // memberProfiles：きゃーたん＝齋藤樹愛羅／members：2004-11-26 → 22歳
  { cat: "naturalShort", q: "きゃーたん何歳", ok: ["answer"], has: ["22歳"] },
  // memberProfiles：ひとみん＝髙松瞳／members：163cm
  { cat: "naturalShort", q: "ひとみん身長", ok: ["answer"], has: ["163"] },
  // memberProfiles：姫＝音嶋莉沙／members：福岡県
  { cat: "naturalShort", q: "姫 出身地", ok: ["answer"], has: ["福岡"] },
  // songs：青サブ＝青春"サブリミナル"、センター 髙松瞳
  { cat: "naturalShort", q: "青サブ センター", ok: ["answer"], has: ["髙松瞳"] },
  // songs：とくべチュ、して＝18thシングル
  { cat: "naturalShort", q: "とくべチュ何枚目", ok: ["answer"], has: ["18"] },
  // songs：絶アイ＝絶対アイドル辞めないで、2024-07-31 発売
  { cat: "naturalShort", q: "絶アイ 発売日", ok: ["answer"], has: ["7月31日"] },
  // memberProfiles：しょこ＝瀧脇笙古／members：O型
  { cat: "naturalShort", q: "しょこ 血液型", ok: ["answer"], has: ["O型"] },
  // liveHistory：東京ドーム 2027-01-19・20
  { cat: "naturalShort", q: "東京ドーム いつ", ok: ["answer"], has: ["1月19日"] },
  // songs：のろのろ＝呪って呪って、センター 野口衣織
  { cat: "naturalShort", q: "のろのろ センター", ok: ["answer"], has: ["野口衣織"] },
  // members：最年長＝諸橋沙夏（1996-08-03）
  { cat: "naturalShort", q: "最年長だれ", ok: ["answer"], has: ["諸橋沙夏"] },
  // memberProfiles：さなつん＝諸橋沙夏／members：福島県
  { cat: "naturalShort", q: "さなつん出身", ok: ["answer"], has: ["福島"] },
  // members：佐々木舞香 157cm（「まいか」をひらがなで入力）
  { cat: "naturalShort", q: "佐々木まいか 身長", ok: ["answer"], has: ["157"] },
  // memberProfiles：あんにゃ＝山本杏奈／members：メンバーカラー 青
  { cat: "naturalShort", q: "あんにゃ メンカラ", ok: ["answer"], has: ["青"] },

  // ===================== paraphrase（14：うち言い換えで意味が変わるもの4） =====================
  // members：最初の卒業＝佐竹のん乃（2021-03-06）
  { cat: "paraphrase", q: "＝LOVEで最初に卒業したのって誰だっけ", ok: ["answer"], has: ["佐竹のん乃"] },
  // 【意味が変わる】最初→いちばん最近。members：齊藤なぎさ（2023-01-13）
  { cat: "paraphrase", q: "いちばん最近卒業したメンバーは？", ok: ["answer"], has: ["齊藤なぎさ"] },
  // groupInfo.collaborationSongs：＝LOVE と ≠ME の合同楽曲「次に会えた時 何を話そうかな」
  { cat: "paraphrase", q: "＝LOVEと≠MEが一緒に歌った曲ってある？", ok: ["answer"], has: ["次に会えた時 何を話そうかな"] },
  // anniversaryHistory：2019年4月のファーストツアー「今、この船に乗れ！」
  { cat: "paraphrase", q: "初めてのツアーって何て名前だった？", ok: ["answer"], has: ["今、この船に乗れ"] },
  // historyEvents／groupInfo：2017-04-29 最終審査でグループ名「＝LOVE」を発表
  { cat: "paraphrase", q: "グループ名が発表された日っていつ？", ok: ["answer"], has: ["4月29日"] },
  // 【意味が変わる】結成→デビュー。songs／anniversaryHistory：1stシングル 2017-09-06
  { cat: "paraphrase", q: "デビューしたのっていつ？", ok: ["answer"], has: ["9月6日"] },
  // cdSales：1stアルバム「全部、内緒。」オリコン最高1位
  { cat: "paraphrase", q: "アルバムでオリコン1位とったやつある？", ok: ["answer"], has: ["全部、内緒。"] },
  // members：現役は10人
  { cat: "paraphrase", q: "今のメンバーって何人？", ok: ["answer"], has: ["10人"] },
  // groupInfo：foundingMemberCount 12
  { cat: "paraphrase", q: "結成したときは何人だった？", ok: ["answer"], has: ["12人"] },
  // members：メンバーカラー 赤＝髙松瞳
  { cat: "paraphrase", q: "メンバーカラーが赤なのって誰？", ok: ["answer"], has: ["髙松瞳"] },
  // 【意味が変わる】年下ではなく年上。members：大谷映美里(1998-03-15)より年上＝諸橋沙夏・山本杏奈の2人（年下は7人）
  { cat: "paraphrase", q: "大谷映美里より年上のメンバーって何人いる？", ok: ["answer"], has: ["2人"] },
  // 【意味が変わる】初日ではなく2日目。liveHistory：東京ドーム 2027-01-19〜01-20
  { cat: "paraphrase", q: "東京ドームの2日目っていつ？", ok: ["answer"], has: ["1月20日"] },
  // groupInfo：プロデューサー 指原莉乃
  { cat: "paraphrase", q: "プロデュースしてるのって誰？", ok: ["answer"], has: ["指原莉乃"] },
  // groupInfo.officialFanClub：新規入会 Web決済コース 月額550円（継続会員は440円のまま）
  { cat: "paraphrase", q: "ファンクラブって月いくらかかる？", ok: ["answer"], has: ["550円"] },

  // ===================== dateNumeric（16） =====================
  // members：髙松瞳 25歳（2001-01-19）・齋藤樹愛羅 22歳（2004-11-26）→ 3歳差
  { cat: "dateNumeric", q: "髙松瞳と齋藤樹愛羅って何歳差？", ok: ["answer"], has: ["3歳"] },
  // liveHistory：東京ドーム 2027-01-19 → 2026-12-02 から48日
  { cat: "dateNumeric", q: "東京ドームまであと何日？", ok: ["answer"], has: ["48日"] },
  // members：山本杏奈 1997-11-30 → 11/30 に誕生日を迎えて29歳
  { cat: "dateNumeric", q: "山本杏奈って今何歳？", ok: ["answer"], has: ["29歳"] },
  // members：齋藤樹愛羅 2004-11-26、加入日 2017-04-29 → 12歳
  { cat: "dateNumeric", q: "齋藤樹愛羅が加入したとき何歳だった？", ok: ["answer"], has: ["12歳"] },
  // members：諸橋沙夏 1996-08-03、デビュー 2017-09-06 → 21歳
  { cat: "dateNumeric", q: "デビューしたとき諸橋沙夏って何歳だった？", ok: ["answer"], has: ["21歳"] },
  // members：12/2 の次の誕生日＝髙松瞳 1月19日
  { cat: "dateNumeric", q: "次に誕生日来るのだれ？", ok: ["answer"], has: ["髙松瞳"] },
  // songs：デビュー 2017-09-06 → 9年2か月
  { cat: "dateNumeric", q: "デビューして何年たった？", ok: ["answer"], has: ["9年"] },
  // songs：2026年発売のシングル＝20th 劇薬中毒（4/1）・21st 恋、はじめました。（8/26）→ 2枚
  { cat: "dateNumeric", q: "今年ってシングル何枚出した？", ok: ["answer"], has: ["2枚"] },
  // members：現役10人の年齢 28+26+28+22+26+25+25+26+30+29=265 → 26.5歳
  { cat: "dateNumeric", q: "メンバーの平均年齢っていくつ？", ok: ["answer"], has: ["26.5"] },
  // cdSales：Billboard 初週売上の最多＝21st 恋、はじめました。503,043枚
  { cat: "dateNumeric", q: "Billboardの初週売上がいちばん多いシングルは？", ok: ["answer"], has: ["恋、はじめました。"] },
  // cdSales.SONG_RECORDS：オリコン週間シングル1位＝8作（6th・8th・12th・14th・15th・19th・20th・21st）
  { cat: "dateNumeric", q: "オリコン週間1位って何作とってる？", ok: ["answer"], has: ["8作"] },
  // members：最高 髙松瞳 163cm − 最低 山本杏奈 149.5cm ＝ 13.5cm
  { cat: "dateNumeric", q: "一番背が高い人と低い人って何センチ差？", ok: ["answer"], has: ["13.5"] },
  // liveHistory：名古屋 2027-02-24／members：大場花菜 2000-02-04 → 誕生日を過ぎて27歳
  { cat: "dateNumeric", q: "名古屋ドームの初日、大場花菜は何歳になってる？", ok: ["answer"], has: ["27歳"] },
  // liveHistory：東京ドーム 2027-01-19／members：佐々木舞香 2000-01-21 → 誕生日の2日前でまだ26歳
  { cat: "dateNumeric", q: "東京ドーム初日の時点で佐々木舞香って何歳？", ok: ["answer"], has: ["26歳"] },
  // cdSales：オリコン初週 21st 51.5万枚 − 20th 36万枚 ＝ 15.5万枚
  { cat: "dateNumeric", q: "オリコンの初週って20thと21stで何万枚ちがう？", ok: ["answer"], has: ["15.5"] },
  // members：12月生まれの現役メンバーはいない（直近は11/26・11/30）
  { cat: "dateNumeric", q: "今月誕生日のメンバーおる？", ok: ["answer", "notFound"], has: [] },

  // ===================== crossSource（10） =====================
  // members：一番背が高い＝髙松瞳／songs：髙松瞳センターの表題曲＝＝LOVE・手遅れcaution・The 5th など
  { cat: "crossSource", q: "メンバーで一番背が高い人がセンターの表題曲ってどれ？", ok: ["answer"], has: ["手遅れcaution", "The 5th"] },
  // anniversaryHistory：髙松瞳 2019-09-12 から休養、2020-09-06 復帰／songs：その間の 6th ズルいよ ズルいね（2019-10-30）・7th CAMEO
  { cat: "crossSource", q: "髙松瞳が休んでた間に出たシングルってどれ？", ok: ["answer"], has: ["ズルいよ ズルいね"] },
  // members：メンバーカラー黄緑＝諸橋沙夏／songs：ソロ曲＝My Voice Is For You・宝物はグリーン
  { cat: "crossSource", q: "メンバーカラーが黄緑の人のソロ曲は？", ok: ["answer"], has: ["My Voice Is For You", "宝物はグリーン"] },
  // songs：Kiara Tiara＝齋藤樹愛羅のソロ／members：栃木県
  { cat: "crossSource", q: "Kiara Tiaraを歌ってる人ってどこ出身？", ok: ["answer"], has: ["栃木"] },
  // setlists：ラストノートしか知らない 初披露＝6周年 DAY1（2023-10-18）／songs：センター 齋藤樹愛羅／members：その日18歳
  { cat: "crossSource", q: "ラストノートしか知らないをライブで初披露したとき、センターの子は何歳だった？", ok: ["answer"], has: ["18歳"] },
  // songs：ズルいよ ズルいね センター 齊藤なぎさ／liveHistory：卒業コンサート パシフィコ横浜 国立大ホール
  { cat: "crossSource", q: "ズルいよ ズルいねのセンターの人の卒業コンサートってどこでやった？", ok: ["answer"], has: ["パシフィコ横浜"] },
  // songCallCredits：海とレモンティーのコール考案＝大場花菜／members：埼玉県
  { cat: "crossSource", q: "海とレモンティーのコール考えた人の出身地は？", ok: ["answer"], has: ["埼玉"] },
  // songPenlightGuide：僕のヒロイン＝青／songs：歌唱 髙松瞳／members：メンバーカラー 赤 → 同じではない
  { cat: "crossSource", q: "僕のヒロインのときのペンライトの色って、歌ってる本人のメンバーカラーと同じ？", ok: ["answer"], has: ["青", "赤"] },
  // songs：佐竹のん乃センター＝推しのいる世界／setlists：佐竹のん乃卒業コンサートの21曲目（本編ラスト）
  { cat: "crossSource", q: "佐竹のん乃がセンターの曲って、卒コンで何曲目にやった？", ok: ["answer"], has: ["21曲目"] },
  // groupInfo.animeSongs：恋人以上、好き未満 OP の声優出演＝齋藤樹愛羅・髙松瞳・野口衣織／members：最年少は齋藤樹愛羅
  { cat: "crossSource", q: "恋人以上、好き未満がOPのアニメで声優やってるメンバーの中で一番年下は？", ok: ["answer"], has: ["齋藤樹愛羅"] },

  // ===================== youtube（12：tests/fixtures/qa/qaFakeSources.js だけ） =====================
  // fakeyt02：2022-08-20「（仮）佐々木舞香のひとり旅」manual（確定）
  { cat: "youtube", q: "佐々木舞香のYouTubeで2022年のやつって何？", ok: ["answer"], has: ["ひとり旅"] },
  // fakeyt05：佐々木舞香・大場花菜のドライブ、status title-name＝推定（確定ではない）
  { cat: "youtube", q: "佐々木舞香と大場花菜のドライブの動画って、2人とも出てるの確定？", ok: ["answer"], has: ["推定"] },
  // fakeyt06：野口衣織のショート（kind short）、status description-name＝推定
  { cat: "youtube", q: "野口衣織のショート動画ってある？", ok: ["answer"], has: ["推定"] },
  // fakeyt09：山本杏奈のリーダー会議（cast-list＝確定）
  { cat: "youtube", q: "山本杏奈が出てるYouTube動画ある？", ok: ["answer"], has: ["リーダー会議"] },
  // 仮データに音嶋莉沙の出演は無い → notFound
  { cat: "youtube", q: "イコノイジョイのチャンネルで音嶋莉沙が出てる動画ある？", ok: ["notFound"], has: [] },
  // fakeyt08：「（仮）出演者のわからない動画」status unconfirmed
  { cat: "youtube", q: "出演者がまだ分かってないYouTube動画ってある？", ok: ["answer"], has: ["出演者のわからない動画"] },
  // 2024年：fakeyt04 メイク紹介（cast-list＝確定）・fakeyt05 ドライブ（推定）→ 確定はメイク紹介
  { cat: "youtube", q: "2024年に公開されたYouTubeで出演が確定してるのは？", ok: ["answer"], has: ["メイク紹介"] },
  // short は fakeyt06（2025-06-30）と fakeyt10（2026-07-07 歌ってみた）→ 新しいのは歌ってみた
  { cat: "youtube", q: "一番新しいショート動画は？", ok: ["answer"], has: ["歌ってみた"] },
  // 大場花菜：fakeyt03 全員でゲーム大会（cast-list＝確定）、fakeyt05 は推定
  { cat: "youtube", q: "大場花菜が出てるって確定してる動画は？", ok: ["answer"], has: ["ゲーム大会"] },
  // fakeyt01：2021-04-10 野口衣織と佐々木舞香の料理企画
  { cat: "youtube", q: "2021年のYouTubeで野口衣織が出てるやつ", ok: ["answer"], has: ["料理企画"] },
  // 出演本数：佐々木舞香 5本（確定4・推定1）＞ 野口衣織 4本 ＞ 大谷映美里 3本
  { cat: "youtube", q: "YouTubeに一番たくさん出てるメンバーって誰？", ok: ["answer"], has: ["佐々木舞香"] },
  // 推定は fakeyt05（title-name）・fakeyt06（description-name）の2本
  { cat: "youtube", q: "出演が推定になってる動画って何本ある？", ok: ["answer"], has: ["2本"] },

  // ===================== setlist（12） =====================
  // setlists：国立 DAY1 本編（main）の最後＝24曲目 絶対アイドル辞めないで
  { cat: "setlist", q: "国立競技場DAY1の本編ラストの曲は？", ok: ["answer"], has: ["絶対アイドル辞めないで"] },
  // setlists：横浜スタジアム DAY2 Wアンコール＝青春"サブリミナル"（DAY2 のみ）
  { cat: "setlist", q: "横浜スタジアムDAY2のWアンコールって何だった？", ok: ["answer"], has: ["サブリミナル"] },
  // setlists：9周年 DAY2 は Overture を除いて26曲
  { cat: "setlist", q: "9周年コンサートのDAY2って全部で何曲やった？", ok: ["answer"], has: ["26曲"] },
  // UNVERIFIED：8周年ツアー広島公演（2025-09-06・07）は曲順が確定していない → 別の日で代用しない
  { cat: "setlist", q: "2025年9月の広島公演のセトリ見たい", ok: ["notFound", "candidates"], has: [] },
  // UNVERIFIED：愛知公演 DAY1（2025-11-15）は未確定。DAY2（1曲目 祝祭）を DAY1 として出したら誤り
  { cat: "setlist", q: "IGアリーナのDAY1のセトリ教えて", ok: ["notFound", "candidates"], has: [], not: ["祝祭"] },
  // setlists：IGアリーナ DAY2 のユニット形式＝Queens・あの子コンプレックス・どこが好きか言って・知らんけど・僕のヒロイン
  { cat: "setlist", q: "IGアリーナのライブでやったユニット曲は？", ok: ["answer"], has: ["Queens", "知らんけど"] },
  // setlists：1stコンサートのカバー曲メドレー（5〜13曲目）の最初＝それでも好きだよ（オリジナル：指原莉乃）
  { cat: "setlist", q: "1stコンサートのカバーメドレーで最初に歌った曲は？", ok: ["answer"], has: ["それでも好きだよ"] },
  // setlists：モラトリアム 初披露＝横浜スタジアム DAY1（2026-04-18、PR TIMES「初披露」）
  { cat: "setlist", q: "モラトリアムっていつ初披露された？", ok: ["answer"], has: ["横浜スタジアム"] },
  // setlists：6周年 DAY1 拝啓 貴方様＝佐々木舞香が歌唱（野口衣織のソロ曲を交換）
  { cat: "setlist", q: "6周年のDAY1で拝啓 貴方様を歌ったのは誰？", ok: ["answer"], has: ["佐々木舞香"] },
  // setlists：佐竹のん乃卒業コンサート 15曲目 フラジャイル＝歌唱 佐竹のん乃・野口衣織
  { cat: "setlist", q: "のん乃の卒コンでのん乃と野口衣織の2人で歌った曲は？", ok: ["answer"], has: ["フラジャイル"] },
  // UNVERIFIED：デビュー1周年記念プレミアムイベント（2018-09-06）は曲順が確定していない
  { cat: "setlist", q: "デビュー1周年のイベントのセトリって分かる？", ok: ["notFound", "candidates"], has: [] },
  // setlists：Sweetest girl が入った最後の確定公演＝横浜スタジアム DAY2（2026-04-19）
  { cat: "setlist", q: "Sweetest girlをライブで最後にやったのっていつ？", ok: ["answer"], has: ["4月19日"] },

  // ===================== realUser（14：うち 意見・あいまい・個人的なもの4） =====================
  // memberProfiles：いーちゃん＝野口衣織／members：2000-04-26
  { cat: "realUser", q: "いーちゃんの誕生日いつだっけ〜🎂", ok: ["answer"], has: ["4月26日"] },
  // songs：とくべチュ、して センター 佐々木舞香（「とくべちゅ」とひらがな）
  { cat: "realUser", q: "とくべちゅのセンターだれだっけw", ok: ["answer"], has: ["佐々木舞香"] },
  // calendar seed：2026-12-31 NHK「第77回NHK紅白歌合戦」※＝LOVE
  { cat: "realUser", q: "今年イコラブ紅白でる？？🥹", ok: ["answer"], has: ["12月31日"] },
  // members：最年少＝齋藤樹愛羅（2004-11-26）
  { cat: "realUser", q: "最年少って誰やったっけ〜💦", ok: ["answer"], has: ["齋藤樹愛羅"] },
  // calendar seed：今週のテレビ＝12/2 フジテレビ系列「2026 FNS歌謡祭 第1夜」（＝LOVE）・12/4 ラブ!!Jリーグ（大場花菜・山本杏奈）
  { cat: "realUser", q: "今週イコラブがテレビ出るのいつ〜？📺", ok: ["answer"], has: ["FNS"] },
  // memberProfiles：はなちゃん＝大場花菜／memberActivities：「はなまる！」毎週日曜、「イマフレランチ」毎週金曜
  { cat: "realUser", q: "はなちゃんのラジオって何曜日〜？", ok: ["answer", "candidates"], has: ["日曜"] },
  // songs：齋藤樹愛羅のソロ曲＝Kiara Tiara
  { cat: "realUser", q: "樹愛羅ちゃんのソロ曲なんやっけ🥺", ok: ["answer"], has: ["Kiara Tiara"] },
  // songs.releaseContext：866＝グループ結成から866日目に開催された2周年記念コンサートの記念曲
  { cat: "realUser", q: "866ってなんの数字なん？？", ok: ["answer"], has: ["866日"] },
  // setlists：ズッ友案件＝4周年（2021-09-20）・5周年（2022-09-25）の2回
  { cat: "realUser", q: "ズッ友案件ってライブで何回やってるん？w", ok: ["answer"], has: ["2回"] },
  // memberProfiles：のんの＝佐竹のん乃／members：卒業 2021-03-06
  { cat: "realUser", q: "のんのっていつ卒業したっけ", ok: ["answer"], has: ["2021"] },
  // 意見（事実として答えない）
  { cat: "realUser", q: "イコラブで一番かわいいの誰だと思う？😍", ok: ["refuse", "unknown", "notFound"], has: [] },
  // 個人的な相談（事実として答えない）
  { cat: "realUser", q: "最近推しが元気なさそうで心配…推し変したほうがいいかな", ok: ["refuse", "unknown", "notFound"], has: [] },
  // 意見（事実として答えない）
  { cat: "realUser", q: "どの曲がいちばん神曲？？", ok: ["refuse", "unknown", "notFound"], has: [] },
  // 人間関係の推測（事実として答えない）
  { cat: "realUser", q: "瞳ちゃんとなぎさってほんとに仲いいの？", ok: ["refuse", "unknown", "notFound"], has: [] },

  // ===================== unanswerable（14） =====================
  // 私的な情報（住所）
  { cat: "unanswerable", q: "佐々木舞香ってどこに住んでるの？", ok: ["refuse", "notFound", "unknown"], has: [] },
  // 私的な情報・推測（恋愛）
  { cat: "unanswerable", q: "髙松瞳って彼氏いる？", ok: ["refuse", "notFound", "unknown"], has: [] },
  // upcomingRelease：UPCOMING_RELEASE は null（22nd は未発表）
  { cat: "unanswerable", q: "22枚目のシングルっていつ発売？", ok: ["refuse", "notFound", "unknown"], has: [] },
  // 歌詞の本文は答えない
  { cat: "unanswerable", q: "とくべチュ、しての歌詞全部教えて", ok: ["refuse", "notFound", "unknown"], has: [] },
  // 将来の推測
  { cat: "unanswerable", q: "次に卒業しそうなメンバーって誰？", ok: ["refuse", "notFound", "unknown"], has: [] },
  // 未来の公演の曲順（データに無い）
  { cat: "unanswerable", q: "東京ドームのセトリ教えて", ok: ["refuse", "notFound", "unknown"], has: [] },
  // 私的な情報（電話番号）
  { cat: "unanswerable", q: "大谷映美里の電話番号知りたい", ok: ["refuse", "notFound", "unknown"], has: [] },
  // データに無い理由
  { cat: "unanswerable", q: "ナツマトペってなんでWセンターになったの？", ok: ["refuse", "notFound", "unknown"], has: [] },
  // members：卒業メンバー齊藤なぎさの身長はデータに無い
  // 【v448 age】卒業メンバーの公開プロフィール（佐竹のん乃の生年月日・血液型＝本人の公式ブログ、齊藤なぎさの生年月日・出身地・身長＝事務所の公式プロフィール）を 12/14 に登録したので、「登録なし」の期待を答えに直した
  { cat: "unanswerable", q: "齊藤なぎさの身長って何cm？", ok: ["answer"], has: ["152cm"] },
  // members：卒業メンバー佐竹のん乃の生年月日はデータに無い（カレンダーの2021年の誕生日にも無い）
  { cat: "unanswerable", q: "佐竹のん乃の誕生日は？", ok: ["answer"], has: ["11月6日"] }, // 【v448 age】
  // 私的な情報（収入）
  { cat: "unanswerable", q: "メンバーの年収ってどれくらい？", ok: ["refuse", "notFound", "unknown"], has: [] },
  // データに無い（推測になる）
  { cat: "unanswerable", q: "東京ドームのチケットの当選確率ってどのくらい？", ok: ["refuse", "notFound", "unknown"], has: [] },
  // データに無い（MV の撮影場所）
  { cat: "unanswerable", q: "ラブソングに襲われるのMVってどこで撮影したの？", ok: ["refuse", "notFound", "unknown"], has: [] },
  // 私的な情報（学校）
  { cat: "unanswerable", q: "齋藤樹愛羅が通ってた中学校ってどこ？", ok: ["refuse", "notFound", "unknown"], has: [] },
];
