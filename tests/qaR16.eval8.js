// 質問AI 未知の評価セット 第8集（eval8）
// 作成：Claude Code（評価用のサブエージェント）。質問AIの本体（js/qa*.js・qaPhrases・qaSuggestions）・過去の質問集・tests/ は見ずに作った。
// 使ったデータ：js/data/*.js（members・memberProfiles・songs・setlists・liveHistory・tvAppearances・tvVariety・commercials・
//   memberActivities・memberStageVoice・groupInfo・historyEvents・anniversaryHistory・cdSales・sisterGroups・centerSources・discography）、
//   data/calendar/official-schedule-seed.json、js/calendarModel.js（誕生日・記念日の自動の予定、期間の決まり）、
//   tests/fixtures/qa/qaFakeSources.js（YouTube は仮のデータだけ。推定＝title-name・description-name）。
// 基準日：2026-12-02（水）日本時間。今週＝11/30(月)〜12/6(日)、先週＝11/23〜11/29、今年＝2026、去年＝2025、来年＝2027。
// 判定：status が ok に含まれる かつ has の文字列がすべて回答に含まれる かつ not の文字列が1つも含まれない ⇒ 正解。
//   status が "answer" なのに条件を満たさなければ「誤答」。q が配列のときは最後の答えだけを判定する。
// 数え方：セットリストの曲数は Overture（order 0）を除き、referenceOnly の行は数えない。センター「全員」は個人のセンター曲に数えない。
// 年齢・日数・曜日・絞り込みの答えはスクリプトで計算し直して確かめた（2026-12-02）。
export const QA_R16_EVAL8_TODAY = "2026-12-02";

export const QA_R16_EVAL8 = [
  // ===================== conversation（30） =====================
  // members.js 野口衣織：2000-04-26・茨城県・O型
  { cat: "conversation", q: ["野口衣織の誕生日っていつ？", "その子の出身は？", "血液型も教えてー"], ok: ["answer"], has: ["O型"] },
  // songs.js CAMEO center 大谷映美里/齊藤なぎさ（W）。なぎさは卒業（members.js）→ 大谷映美里 1998-03-15
  { cat: "conversation", q: ["CAMEOのセンターって誰だったっけ", "その2人のうち、今もイコラブにいるのは？", "その人の誕生日は？"], ok: ["answer"], has: ["3月15日"] },
  // liveHistory：東京ドーム 2027-01-19/20、名古屋 2027-02-24/25 バンテリンドーム ナゴヤ
  { cat: "conversation", q: ["東京ドーム公演っていつ？", "名古屋のほうは？", "そっちの会場ってどこ？"], ok: ["answer"], has: ["バンテリンドーム"] },
  // songs.js 劇薬中毒＝20th、center 佐々木舞香/野口衣織。2人だけのユニット曲＝虹の素（members 佐々木舞香/野口衣織）
  { cat: "conversation", q: ["劇薬中毒って何枚目のシングル？", "センターは？", "その2人だけで歌ってるユニット曲ってある？"], ok: ["answer"], has: ["虹の素"] },
  // tvAppearances 2025-12-03「2025 FNS歌謡祭 第1夜」絶対アイドル辞めないで（collab：中島健人）
  { cat: "conversation", q: ["去年のFNS歌謡祭って出てた？", "何歌ったの？", "誰とコラボしてた？"], ok: ["answer"], has: ["中島健人"] },
  // calendar 今週：11/30 イコラフ、12/2 FNS歌謡祭 第1夜、12/4(金) ラブ!!Jリーグ ※大場花菜、山本杏奈
  { cat: "conversation", q: ["今週の予定おしえて", "その中でテレビは？", "金曜のやつは誰が出るの？"], ok: ["answer"], has: ["大場花菜", "山本杏奈"] },
  // setlists 横浜スタジアム DAY2 最後＝青春"サブリミナル"（Wアンコール）、DAY1 最後（29曲目）＝絶対アイドル辞めないで
  { cat: "conversation", q: ["横浜スタジアムのライブっていつだっけ", "2日目の最後の曲は？", "じゃあ1日目は？"], ok: ["answer"], has: ["絶対アイドル辞めないで"] },
  // qaFakeSources：佐々木舞香の出演 fakeyt01/02/03/05(推定)/10。野口衣織も＝01・03。一番古い＝01「（仮）野口衣織と佐々木舞香の料理企画」2021-04-10
  { cat: "conversation", q: ["佐々木舞香が出てるYouTube教えて", "その中で野口衣織も一緒に出てるのは？", "そのうち一番古いのは？"], ok: ["answer"], has: ["料理企画"] },
  // commercials：髙松瞳『390ペア』WebCM 2026-10-20（日本マクドナルド）。ほかのマクドナルド個人出演＝佐々木舞香（複数）・齋藤樹愛羅（月見スイーツ WebCM）
  { cat: "conversation", q: ["髙松瞳ってCM出てる？", "それいつ公開？", "ほかにマクドナルドのCMに出てるメンバーいる？"], ok: ["answer"], has: ["佐々木舞香", "齋藤樹愛羅"] },
  // 話題の切り替え：山本杏奈 29歳・11/30 → liveHistory 東京ドーム 開演18:00
  { cat: "conversation", q: ["山本杏奈って何歳？", "誕生日いつ？", "あ、話変わるけど東京ドームの開演って何時？"], ok: ["answer"], has: ["18:00"] },
  // songs.js 18th 両A面 とくべチュ、して／恋人以上、好き未満 → groupInfo.animeSongs クラスの大嫌いな女子と結婚することになった。OP → voiceCast 齋藤樹愛羅・髙松瞳・野口衣織
  { cat: "conversation", q: ["とくべチュ、してって何枚目のシングル？", "同じシングルのもう1つの表題曲は？", "それってアニメの主題歌だよね？何のアニメ？", "そのアニメに声優で出てるメンバーは？"], ok: ["answer"], has: ["齋藤樹愛羅", "髙松瞳", "野口衣織"] },
  // liveHistory 9周年 TOYOTA ARENA TOKYO 2日間 → setlists 9周年 DAY2 5曲目＝cinema
  { cat: "conversation", q: ["9周年のライブの会場どこだった？", "何日間？", "2日目の5曲目って何？"], ok: ["answer"], has: ["cinema"] },
  // members.js 最高 髙松瞳163・最低 山本杏奈149.5 → 29歳
  { cat: "conversation", q: ["イコラブで一番背が高いのは？", "じゃあ一番低いのは？", "その子って何歳？"], ok: ["answer"], has: ["29歳"] },
  // memberStageVoice：ミュージカル「東京リベンジャーズ」佐々木舞香＝橘日向、2023年11月24日〜12月3日
  { cat: "conversation", q: ["佐々木舞香ってミュージカル出てたよね？", "何の役？", "それいつ頃？"], ok: ["answer"], has: ["2023"] },
  // 次の誕生日：髙松瞳 2027-01-19（26歳）→ 同じ日に東京ドーム公演（calendar・liveHistory）
  { cat: "conversation", q: ["次に誕生日が来るメンバーは？", "何歳になるの？", "その日ってなんかイベントある？"], ok: ["answer"], has: ["東京ドーム"] },
  // tvVariety「スナック沙夏」（冠番組・個人）→ songs 諸橋沙夏センター 記憶のどこかで/24/7/モラトリアム → memberActivities いわき民報コラム 毎月22日
  { cat: "conversation", q: ["諸橋沙夏の冠番組ってなんだっけ", "その人がセンターの曲は？", "地元の新聞でコラム書いてるって聞いたけど毎月何日に載るの？"], ok: ["answer"], has: ["22日"] },
  // cdSales/anniversaryHistory：初のオリコン週間1位＝6th ズルいよ ズルいね → center 齊藤なぎさ → 卒業 2023-01-13
  { cat: "conversation", q: ["オリコンで初めて1位になったシングルは？", "センターは誰？", "その子っていつ卒業したんだっけ"], ok: ["answer"], has: ["1月13日"] },
  // tvAppearances うたコン 4回（2025-08-26/2025-10-28/2026-04-07/2026-09-08）→ 最近＝恋、はじめました。＋「UFO（ピンク・レディー）」は野口衣織のみ
  { cat: "conversation", q: ["うたコンって何回出てる？", "一番最近は何歌った？", "そのとき野口衣織だけ何か別の曲やってなかった？"], ok: ["answer"], has: ["UFO"] },
  // calendar 先週：11/27 Mステ、11/28 日本テレビ系「ベストアーティスト 2026」第1部 16:00~17:00
  { cat: "conversation", q: ["先週のテレビ出演教えて", "Mステも出てた？", "ベストアーティストは何日？", "何時から？"], ok: ["answer"], has: ["16:00"] },
  // groupInfo.animeSongs：アイカツハッピーエンド＝「走り続けてよかったって。」ED、voiceCast 野口衣織＝大森千歌子
  { cat: "conversation", q: ["アイカツハッピーエンドって何のアニメの曲？", "それに声優で出てたメンバーいる？", "役名は？"], ok: ["answer"], has: ["大森千歌子"] },
  // sisterGroups：≠ME（リーダー 蟹沢萌子）・≒JOY（リーダー 小澤愛実）
  { cat: "conversation", q: ["指原莉乃がプロデュースしてるグループってほかに何がある？", "≒JOYのリーダーは？", "≠MEのほうは？"], ok: ["answer"], has: ["蟹沢萌子"] },
  // 初の武道館＝2021年1月 WINTER TOUR「You all are "My ideal"」→ setlists 2021-01-17 の10曲目＝流星群
  { cat: "conversation", q: ["イコラブが初めて武道館に立ったのっていつ？", "そのときのツアー名は？", "その公演の10曲目は？"], ok: ["answer"], has: ["流星群"] },
  // songs.js 4th 2018-10-17、カップリング 今、この船に乗れ！（W：髙松瞳/山本杏奈）・アイカツハッピーエンド
  { cat: "conversation", q: ["Want you！Want you！の発売日っていつ？", "そのシングルのカップリングは？", "その中でWセンターなのはどれ？"], ok: ["answer"], has: ["今、この船に乗れ"] },
  // memberActivities：FM NACK5『＝LOVE 大場花菜の「はなまる！」』毎週日曜25:00〜25:30
  { cat: "conversation", q: ["大場花菜のラジオ番組ってなに？", "何曜日にやってる？", "何時から？"], ok: ["answer"], has: ["25:00"] },
  // 話題の切り替え：YouTube（fakeyt09）→ members.js 山本杏奈 149.5cm・広島県
  { cat: "conversation", q: ["山本杏奈ってYouTube出てる？", "その子の身長は？", "地元どこだっけ"], ok: ["answer"], has: ["広島"] },
  // setlists 国立（Beyond "KYUN"♡）Queens＝齋藤樹愛羅・野口衣織 → 11/26・4/26
  { cat: "conversation", q: ["国立競技場でやったライブの名前なんだっけ", "そこでQueens歌ったのは誰？", "2人の誕生日は？"], ok: ["answer"], has: ["11月26日", "4月26日"] },
  // commercials：e-Tax PR動画 2022〜毎年、最新 2026-01-05。グループ初のテレビCM＝「まだまだマイナー？マイナカード」2026-03-02
  { cat: "conversation", q: ["e-Taxの動画っていつから出てる？", "一番新しいのはいつ？", "じゃあグループで初めてのテレビCMは？"], ok: ["answer"], has: ["マイナカード"] },
  // calendar：12/31 第77回NHK紅白歌合戦 19:20〜23:45、12/23【発売日】Beyond "KYUN"♡ 映像商品
  { cat: "conversation", q: ["紅白って出るの？", "何時から？", "12月23日は何かある？"], ok: ["answer"], has: ["映像"] },
  // members.js AB型＝髙松瞳（赤・ペンライト赤）、2001-01-19 → 次の誕生日で26歳
  { cat: "conversation", q: ["今のメンバー一覧見せて", "その中でAB型は？", "その子のメンバーカラーは？", "ペンライトの色も同じ？", "誕生日は？", "何歳になるの？"], ok: ["answer"], has: ["26歳"] },
  // songs.js album-01「全部、内緒。」2021-05-12、ソロ＝現役アイドルちゅ〜（齊藤なぎさ）・拝啓 貴方様（野口衣織）
  { cat: "conversation", q: ["1stアルバムのタイトルなんだっけ", "いつ出たの？", "その中のソロ曲は？"], ok: ["answer"], has: ["拝啓 貴方様", "現役アイドル"] },

  // ===================== multi（24、うち notFound 3） =====================
  // members.js O型×東京都＝大谷映美里のみ（瀧脇笙古は O型・神奈川）
  { cat: "multi", q: "O型で東京出身のメンバーって誰？", ok: ["answer"], has: ["大谷映美里"], not: ["瀧脇笙古"] },
  // 2000年生まれ×A型＝大場花菜・佐々木舞香（野口衣織は2000年・O型）
  { cat: "multi", q: "2000年生まれでA型の子は？", ok: ["answer"], has: ["大場花菜", "佐々木舞香"], not: ["野口衣織"] },
  // 160cm以上×O型＝野口衣織（161）
  { cat: "multi", q: "身長160cm以上でO型なのは誰", ok: ["answer"], has: ["野口衣織"] },
  // B型×しし座＝音嶋莉沙・諸橋沙夏
  { cat: "multi", q: "B型でしし座のメンバー教えて", ok: ["answer"], has: ["音嶋莉沙", "諸橋沙夏"] },
  // いて座×A型＝山本杏奈（齋藤樹愛羅はいて座・B型）
  { cat: "multi", q: "いて座のA型っている？", ok: ["answer"], has: ["山本杏奈"], not: ["齋藤樹愛羅"] },
  // AB型×神奈川＝該当なし
  { cat: "multi", q: "AB型で神奈川出身のメンバーは？", ok: ["notFound"] },
  // 東京出身×B型＝該当なし（東京は大谷 O型・髙松 AB型）
  { cat: "multi", q: "東京出身でB型の人いる？", ok: ["notFound"] },
  // 2019年の表題曲は 探せ ダイヤモンドリリー（髙松）・ズルいよ ズルいね（なぎさ）→ 佐々木舞香センターは無し
  { cat: "multi", q: "2019年発売の表題曲で、佐々木舞香がセンターの曲は？", ok: ["notFound"] },
  // 155cm以下（大谷155・山本149.5）×1998年より前の生まれ＝山本杏奈（1997）
  { cat: "multi", q: "155cm以下で、1998年より前に生まれたメンバーは？", ok: ["answer"], has: ["山本杏奈"], not: ["大谷映美里"] },
  // songs.js 2024年の表題曲で野口衣織センター＝呪って呪って
  { cat: "multi", q: "2024年に出た表題曲で野口衣織センターのやつ", ok: ["answer"], has: ["呪って呪って"] },
  // W センター 佐々木舞香＋野口衣織の表題曲＝ナツマトペ・劇薬中毒
  { cat: "multi", q: "佐々木舞香と野口衣織がWセンターの表題曲を全部", ok: ["answer"], has: ["ナツマトペ", "劇薬中毒"] },
  // 髙松瞳＋野口衣織の W センター＝仲直りシュークリーム
  { cat: "multi", q: "髙松瞳と野口衣織のダブルセンター曲ある？", ok: ["answer"], has: ["仲直りシュークリーム"] },
  // 齋藤樹愛羅センター×2024年＝君の第3ボタン
  { cat: "multi", q: "樹愛羅がセンターで2024年に出た曲は？", ok: ["answer"], has: ["君の第3ボタン"] },
  // 2023年の配信限定×ソロ＝君だけの花道・おかえり、花便り・宝物はグリーン
  { cat: "multi", q: "2023年に配信限定で出たソロ曲を教えて", ok: ["answer"], has: ["君だけの花道", "おかえり、花便り", "宝物はグリーン"] },
  // commercials：佐々木舞香×マクドナルド×テレビCM＝サムライマック（5/6）・月見でたでた（9/1）・ももチキン（10/27）
  { cat: "multi", q: "佐々木舞香のマクドナルドのテレビCM（WebCMじゃないほう）は？", ok: ["answer"], has: ["月見", "ももチキン"] },
  // memberActivities：2025年の始球式＝瀧脇笙古（6/18）・山本杏奈（9/17）・髙松瞳（9/22）。野口衣織は2023年
  { cat: "multi", q: "2025年に始球式をやったメンバーは？", ok: ["answer"], has: ["瀧脇笙古", "山本杏奈", "髙松瞳"], not: ["野口衣織"] },
  // commercials：2026年のソフトバンク（Galaxy Z）＝大谷映美里・佐々木舞香・野口衣織。「せかさんといて」篇は2023年
  { cat: "multi", q: "2026年にソフトバンクのCMに出たのは誰？", ok: ["answer"], has: ["大谷映美里", "佐々木舞香", "野口衣織"], not: ["せかさんといて"] },
  // songs.js members に大場花菜と山本杏奈の両方＝推しのいる世界・BPM170の君へ・ラブロケ
  { cat: "multi", q: "大場花菜と山本杏奈が両方参加してるユニット曲は？", ok: ["answer"], has: ["推しのいる世界", "BPM170の君へ", "ラブロケ"] },
  // 2022年×野口衣織センター＝知らんけど・Be Selfish・好きって、言えなかった
  { cat: "multi", q: "2022年発売で野口衣織がセンターの曲", ok: ["answer"], has: ["知らんけど", "Be Selfish", "好きって、言えなかった"] },
  // members が齋藤樹愛羅・野口衣織の2人だけ＝Queens
  { cat: "multi", q: "樹愛羅と野口衣織の2人で歌ってる曲は？", ok: ["answer"], has: ["Queens"] },
  // 諸橋沙夏のソロ（My Voice Is For You＝7th収録、宝物はグリーン＝配信限定）
  { cat: "multi", q: "諸橋沙夏のソロ曲のうち配信限定のものは？", ok: ["answer"], has: ["宝物はグリーン"], not: ["My Voice Is For You"] },
  // 1998年生まれ×うお座＝大谷映美里
  { cat: "multi", q: "1998年生まれでうお座のメンバー", ok: ["answer"], has: ["大谷映美里"] },
  // 表題曲×W センター×齊藤なぎさ＝CAMEO（ズッ友案件は全員曲）
  { cat: "multi", q: "齊藤なぎさが入ってるWセンターの表題曲は？", ok: ["answer"], has: ["CAMEO"], not: ["ズッ友案件"] },
  // 愛知県×みずがめ座＝佐々木舞香（大場花菜はみずがめ座・埼玉県）
  { cat: "multi", q: "愛知出身でみずがめ座なのは？", ok: ["answer"], has: ["佐々木舞香"], not: ["大場花菜"] },

  // ===================== naturalShort（14） =====================
  // members.js 齋藤樹愛羅 2004-11-26
  { cat: "naturalShort", q: "樹愛羅 誕生日", ok: ["answer"], has: ["11月26日"] },
  // groupInfo.leaderMemberId＝山本杏奈
  { cat: "naturalShort", q: "リーダーだれ", ok: ["answer"], has: ["山本杏奈"] },
  // members.js 現役10人
  { cat: "naturalShort", q: "イコラブ 何人", ok: ["answer"], has: ["10人"] },
  // 最年少＝齋藤樹愛羅（2004年生まれ）
  { cat: "naturalShort", q: "最年少は？", ok: ["answer"], has: ["齋藤樹愛羅"] },
  // songs.js searchAliases「きあたす」＝樹愛羅、助けに来たぞ
  { cat: "naturalShort", q: "きあたすって何の曲", ok: ["answer"], has: ["樹愛羅、助けに来たぞ"] },
  // liveHistory 東京ドーム 2027-01-19・20
  { cat: "naturalShort", q: "東京ドームいつ", ok: ["answer"], has: ["1月19日"] },
  // members.js 齊藤なぎさ graduationDate 2023-01-13
  { cat: "naturalShort", q: "なぎさ 卒業日", ok: ["answer"], has: ["1月13日"] },
  // songs.js この空がトリガー center 佐々木舞香
  { cat: "naturalShort", q: "トリガーのセンター", ok: ["answer"], has: ["佐々木舞香"] },
  // memberProfiles 髙松瞳 nickname ひとみん → members.js 163cm
  { cat: "naturalShort", q: "ひとみん 身長", ok: ["answer"], has: ["163"] },
  // memberProfiles 諸橋沙夏 nickname さなつん → 福島県
  { cat: "naturalShort", q: "さなつん 出身", ok: ["answer"], has: ["福島"] },
  // songs.js 最新＝21st「恋、はじめました。」2026-08-26（upcomingRelease は null）
  { cat: "naturalShort", q: "最新シングル", ok: ["answer"], has: ["恋、はじめました"] },
  // calendar 2026-12-31 第77回NHK紅白歌合戦
  { cat: "naturalShort", q: "紅白いつ", ok: ["answer"], has: ["12月31日"] },
  // songs.js ラストノートしか知らない center 齋藤樹愛羅
  { cat: "naturalShort", q: "ラストノートのセンター", ok: ["answer"], has: ["齋藤樹愛羅"] },
  // members.js 野口衣織 memberColor 紫
  { cat: "naturalShort", q: "いおりのメンカラ", ok: ["answer"], has: ["紫"] },

  // ===================== paraphrase（14、うち意味が変わるもの4） =====================
  // members.js 瀧脇笙古 神奈川県
  { cat: "paraphrase", q: "瀧脇笙古さんの地元ってどこですか？", ok: ["answer"], has: ["神奈川"] },
  // memberProfiles nickname しょこ → 2001-07-09
  { cat: "paraphrase", q: "しょこって何年生まれ？", ok: ["answer"], has: ["2001"] },
  // 最年長＝諸橋沙夏（1996年生まれ）
  { cat: "paraphrase", q: "イコラブで一番年上のメンバーは誰ですか", ok: ["answer"], has: ["諸橋沙夏"] },
  // songs.js とくべチュ、して 2025-02-26
  { cat: "paraphrase", q: "とくべチュ、してがリリースされたのはいつ頃でしたっけ", ok: ["answer"], has: ["2月26日"] },
  // groupInfo.producer 指原莉乃
  { cat: "paraphrase", q: "＝LOVEをプロデュースしているのは誰？", ok: ["answer"], has: ["指原莉乃"] },
  // groupInfo/historyEvents 結成 2017-04-29
  { cat: "paraphrase", q: "グループ結成の日付を教えてください", ok: ["answer"], has: ["4月29日"] },
  // groupInfo.formationSummary デビュー 2017-09-06
  { cat: "paraphrase", q: "メジャーデビューした日はいつ？", ok: ["answer"], has: ["9月6日"] },
  // liveHistory 東京ドーム episodeNote 開演18:00
  { cat: "paraphrase", q: "東京ドーム公演の開演時刻を知りたいです", ok: ["answer"], has: ["18:00"] },
  // memberActivities 大谷映美里 melady（ミレディ）プロデュース
  { cat: "paraphrase", q: "大谷映美里がプロデュースしてるカラコンのブランド名は？", ok: ["answer"], has: ["melady"] },
  // memberActivities 齋藤樹愛羅 とちぎ未来大使（2024-04-17）
  { cat: "paraphrase", q: "齋藤樹愛羅が就任した大使の名前って何？", ok: ["answer"], has: ["とちぎ未来大使"] },
  // 【意味が変わる】年上→年下：最年少＝齋藤樹愛羅
  { cat: "paraphrase", q: "イコラブで一番年下のメンバーは誰ですか", ok: ["answer"], has: ["齋藤樹愛羅"] },
  // 【意味が変わる】1日目→2日目：国立 DAY2 アンコール1曲目＝だからとて（DAY1 はラブソングに襲われる）
  { cat: "paraphrase", q: "国立競技場のライブ、2日目のアンコール1曲目は？", ok: ["answer"], has: ["だからとて"] },
  // 【意味が変わる】初日→2日目：東京ドーム 2日目＝1月20日
  { cat: "paraphrase", q: "東京ドーム公演の2日目は何日？", ok: ["answer"], has: ["20日"] },
  // 【意味が変わる】最初→最後：髙松瞳センターの表題曲の最後＝The 5th（2021-12-15）
  { cat: "paraphrase", q: "髙松瞳が最後にセンターをつとめた表題曲は？", ok: ["answer"], has: ["The 5th"] },

  // ===================== dateNumeric（16） =====================
  // 2026-12-02 → 2027-01-19 ＝ 48日
  { cat: "dateNumeric", q: "東京ドームまであと何日？", ok: ["answer"], has: ["48日"] },
  // 山本杏奈 1997-11-30 → 29歳（11/30 に誕生日を迎えた）
  { cat: "dateNumeric", q: "山本杏奈って今何歳？", ok: ["answer"], has: ["29歳"] },
  // 齋藤樹愛羅 2004-11-26 → 22歳
  { cat: "dateNumeric", q: "齋藤樹愛羅はいま何歳になった？", ok: ["answer"], has: ["22歳"] },
  // 髙松瞳 2001-01-19 → 2027-01-19 に26歳
  { cat: "dateNumeric", q: "髙松瞳は東京ドームの初日に何歳になる？", ok: ["answer"], has: ["26歳"] },
  // デビュー 2017-09-06 → 2026年は9周年（calendarModel のデビュー記念日）
  { cat: "dateNumeric", q: "デビューから今年で何周年？", ok: ["answer"], has: ["9周年"] },
  // 結成 2017-04-29 → 2027-04-29 は結成10周年
  { cat: "dateNumeric", q: "来年の結成記念日で結成何周年？", ok: ["answer"], has: ["10周年"] },
  // cdSales single-21 oriconFirstWeek 51.5万枚
  { cat: "dateNumeric", q: "恋、はじめました。のオリコン初週売上は？", ok: ["answer"], has: ["51.5万"] },
  // cdSales oricon-no1-count 8作
  { cat: "dateNumeric", q: "オリコン週間1位になったシングルは何作ある？", ok: ["answer"], has: ["8作"] },
  // cdSales oricon-top10-streak 21作連続
  { cat: "dateNumeric", q: "デビューから何作連続でオリコンTOP10に入ってる？", ok: ["answer"], has: ["21作"] },
  // 2027-01-19 は火曜日（「火曜」「（火）」どちらの書き方でもよいように「火」だけを見る）
  { cat: "dateNumeric", q: "東京ドーム初日って何曜日？", ok: ["answer"], has: ["火"] },
  // calendar 2026-12-02 FNS歌謡祭 第1夜 18:30〜23:18
  { cat: "dateNumeric", q: "今日のFNS歌謡祭は何時から？", ok: ["answer"], has: ["18:30"] },
  // calendar 紅白 19:20〜23:45
  { cat: "dateNumeric", q: "紅白の放送は何時から？", ok: ["answer"], has: ["19:20"] },
  // memberActivities めざましテレビ 11月 4日間（11/4・10・19・24）。calendar も同じ4日
  { cat: "dateNumeric", q: "髙松瞳って11月のめざましテレビに何日出た？", ok: ["answer"], has: ["4日"] },
  // memberActivities 瀧脇笙古 東京マラソン2023 3時間57分06秒
  { cat: "dateNumeric", q: "瀧脇笙古のフルマラソンのベストタイムは？", ok: ["answer"], has: ["3時間57分"] },
  // members.js 佐竹のん乃 卒業 2021-03-06 → 約5年9か月
  { cat: "dateNumeric", q: "佐竹のん乃が卒業してから何年たった？", ok: ["answer"], has: ["5年"] },
  // cdSales SONG_RECORDS とくべチュ、して 2億回（2026-10-26付）
  { cat: "dateNumeric", q: "とくべチュ、してのストリーミング累計って何回を突破した？", ok: ["answer"], has: ["2億"] },

  // ===================== crossSource（10） =====================
  // songs.js 真夜中マーメイド members 佐々木舞香 → members.js 愛知県
  { cat: "crossSource", q: "真夜中マーメイドを歌ってる子の出身地は？", ok: ["answer"], has: ["愛知"] },
  // songs.js モラトリアム center 諸橋沙夏 → 30歳
  { cat: "crossSource", q: "モラトリアムのセンターの人って何歳？", ok: ["answer"], has: ["30歳"] },
  // songs.js ラブソングに襲われる center 佐々木舞香 → commercials ももチキン TVCM で阿部寛と共演
  { cat: "crossSource", q: "ラブソングに襲われるのセンターの子が、テレビCMで共演した俳優は？", ok: ["answer"], has: ["阿部寛"] },
  // memberActivities「はなまる！」＝大場花菜 → songs センター：祝祭(W)・ラブロケ・海とレモンティー・夏名残サマーチューン
  { cat: "crossSource", q: "『はなまる！』ってラジオやってる子がセンターの曲は？", ok: ["answer"], has: ["海とレモンティー", "夏名残サマーチューン"] },
  // songs.js My Voice Is For You＝諸橋沙夏ソロ → memberActivities 2nd Solo concert さいたま市文化センター 大ホール
  { cat: "crossSource", q: "My Voice Is For Youを歌ってる人の、2回目のソロコンサートの会場は？", ok: ["answer"], has: ["さいたま市文化センター"] },
  // memberStageVoice シャインポスト＝野口衣織・齋藤樹愛羅 → calendar 2027-03-24 シャインポスト Virtual LIVE ※齋藤樹愛羅
  { cat: "crossSource", q: "シャインポストで声優をしているメンバーの、来年3月の予定は？", ok: ["answer"], has: ["3月24日"] },
  // memberStageVoice エステル役（ガチャを回して…）＝野口衣織 → calendar 2027-01-10 キャスト舞台挨拶付き先行上映会
  { cat: "crossSource", q: "野口衣織がエステル役をやるアニメ、関連のイベントっていつ？", ok: ["answer"], has: ["1月10日"] },
  // memberActivities めざましテレビ 11月のマンスリーエンタメプレゼンター＝髙松瞳 → 東京都
  { cat: "crossSource", q: "11月のめざましテレビでマンスリープレゼンターをやってた子の出身地は？", ok: ["answer"], has: ["東京"] },
  // tvVariety/memberActivities プロ野球ニュース MC＝瀧脇笙古（神奈川県）・山本杏奈（広島県）
  { cat: "crossSource", q: "プロ野球ニュースでMCをしてる2人の出身地は？", ok: ["answer"], has: ["神奈川", "広島"] },
  // tvAppearances 2026-02-16 CDTVライブ！ライブ！ 劇薬中毒 tvPremiere（テレビ初披露）
  { cat: "crossSource", q: "劇薬中毒を初めてテレビで披露した番組は？", ok: ["answer"], has: ["CDTV"] },

  // ===================== youtube（12、仮のデータだけ） =====================
  // fakeyt01/02/03/10（確定）＋05（title-name＝推定）。推定と書く
  { cat: "youtube", q: "佐々木舞香が出てるYouTubeの動画を全部教えて", ok: ["answer"], has: ["ひとり旅", "歌ってみた", "推定"] },
  // 野口衣織の確定＝01（cast-list）・03（cast-list）・07（manual）の3本。06は推定
  { cat: "youtube", q: "野口衣織のYouTube出演で、確定してるのは何本？", ok: ["answer"], has: ["3本"] },
  // 大谷映美里＋野口衣織＝03（全員でゲーム大会）・07（対談）
  { cat: "youtube", q: "大谷映美里と野口衣織が一緒に出てる動画ある？", ok: ["answer"], has: ["対談", "ゲーム大会"] },
  // 2025年公開で出演者未確認＝fakeyt08「（仮）出演者のわからない動画」
  { cat: "youtube", q: "去年の動画で、出演者がわかってないのってある？", ok: ["answer"], has: ["わからない動画"] },
  // 山本杏奈＝fakeyt09「（仮）山本杏奈のリーダー会議」
  { cat: "youtube", q: "山本杏奈ってYouTubeの企画に出てる？", ok: ["answer"], has: ["リーダー会議"] },
  // 髙松瞳＝仮のデータに出演なし。動画を挙げたら誤り
  { cat: "youtube", q: "髙松瞳が出てるYouTubeの動画は？", ok: ["notFound", "answer"], not: ["（仮）"] },
  // 大場花菜＝03（確定）＋05（推定）
  { cat: "youtube", q: "大場花菜が出てるYouTube教えて", ok: ["answer"], has: ["ゲーム大会", "推定"] },
  // 佐々木舞香の最新＝fakeyt10 2026-07-07「（仮）佐々木舞香の歌ってみた」
  { cat: "youtube", q: "佐々木舞香の一番新しいYouTubeは？", ok: ["answer"], has: ["歌ってみた"] },
  // 野口衣織のショート＝fakeyt06（description-name＝推定）
  { cat: "youtube", q: "野口衣織のショート動画ってある？", ok: ["answer"], has: ["推定"] },
  // fakeyt05 status title-name ＝ 推定
  { cat: "youtube", q: "佐々木舞香と大場花菜のドライブの動画って、2人とも出てるのは確定？", ok: ["answer"], has: ["推定"] },
  // 2024年公開＝04（大谷映美里のメイク紹介）・05（ドライブ、推定）
  { cat: "youtube", q: "2024年に公開されたYouTubeの動画は？", ok: ["answer"], has: ["メイク紹介", "ドライブ", "推定"] },
  // 大谷映美里だけの出演＝fakeyt04
  { cat: "youtube", q: "大谷映美里がひとりで出てる動画ってどれ？", ok: ["answer"], has: ["メイク紹介"] },

  // ===================== setlist（12、未確定3） =====================
  // setlists 国立 DAY2 Wアンコール（30曲目）＝スタート！
  { cat: "setlist", q: "国立のライブ2日目、ダブルアンコールは何やった？", ok: ["answer"], has: ["スタート！"] },
  // setlists 9周年 DAY1 1曲目＝アイカツハッピーエンド
  { cat: "setlist", q: "9周年コンサートの初日、1曲目なんだった？", ok: ["answer"], has: ["アイカツハッピーエンド"] },
  // setlists 横浜スタジアム DAY1 ＝ 29曲（Overture を除く）
  { cat: "setlist", q: "横浜スタジアムの1日目って何曲やった？", ok: ["answer"], has: ["29曲"] },
  // setlists 7周年 DAY2 ＝ 28行のうち28曲目が referenceOnly → 確定 27曲
  { cat: "setlist", q: "7周年コンサートの2日目は全部で何曲？", ok: ["answer"], has: ["27曲"], not: ["28曲"] },
  // UNVERIFIED：8周年ツアー愛知 DAY1（2025-11-15）。DAY2（祝祭はじまり）で代えない
  { cat: "setlist", q: "IGアリーナ公演の1日目のセトリ教えて", ok: ["notFound", "candidates"], not: ["祝祭"] },
  // UNVERIFIED：Timeless Tales 2025-02-02 昼公演（夜公演だけ確定）
  { cat: "setlist", q: "Timeless Talesのさいたまスーパーアリーナ、昼公演のセトリは？", ok: ["notFound", "candidates"], not: ["とくべチュ、して"] },
  // UNVERIFIED：2018-09-06 デビュー1周年記念プレミアムイベント
  { cat: "setlist", q: "デビュー1周年記念イベントのセットリストってわかる？", ok: ["notFound", "candidates"] },
  // スタート！の最後の確定披露＝2026-06-21 国立 DAY2
  { cat: "setlist", q: "スタート！を最後にライブで歌ったのはいつ？", ok: ["answer"], has: ["6月21日"] },
  // cinema の最後＝2026-10-16 9周年 DAY2（その前は2021年）
  { cat: "setlist", q: "cinemaって最後にライブでやったのいつ？", ok: ["answer"], has: ["10月16日"] },
  // お姫様の作り方 初披露＝横浜スタジアム DAY1（2026-04-18、PR TIMES）
  { cat: "setlist", q: "お姫様の作り方が初めて披露されたライブは？", ok: ["answer"], has: ["横浜スタジアム"] },
  // 6周年 DAY1 拝啓 貴方様＝佐々木舞香（ソロ曲の交換）
  { cat: "setlist", q: "6周年の1日目で拝啓 貴方様を歌ったのは誰？", ok: ["answer"], has: ["佐々木舞香"] },
  // 6周年 DAY2 Sweetest girl＝大谷映美里（シナモンと共演）
  { cat: "setlist", q: "6周年2日目のSweetest girlは誰が歌った？", ok: ["answer"], has: ["大谷映美里"] },

  // ===================== realUser（14、うち あいまい・意見・個人 4） =====================
  // members.js 野口衣織 2000-04-26（memberProfiles nickname いおり）
  { cat: "realUser", q: "いおりの誕生日いつだっけ🎂", ok: ["answer"], has: ["4月26日"] },
  // memberProfiles nickname まいか → 佐々木舞香 157cm
  { cat: "realUser", q: "まいかの身長なんせんち？", ok: ["answer"], has: ["157"] },
  // calendar 今日 2026-12-02 FNS歌謡祭 第1夜
  { cat: "realUser", q: "今日なんかテレビ出る？？", ok: ["answer"], has: ["FNS"] },
  // songs.js とくべチュ、して center 佐々木舞香（ひらがな打ち）
  { cat: "realUser", q: "とくべちゅのせんたーだれ", ok: ["answer"], has: ["佐々木舞香"] },
  // memberProfiles 山本杏奈 nickname あんにゃ → fanName 杏zoo（アンズー）
  { cat: "realUser", q: "あんにゃのファンの呼び方ってなに", ok: ["answer"], has: ["杏zoo"] },
  // members.js 齋藤樹愛羅 penlightColors 薄ピンク
  { cat: "realUser", q: "きあらちゃんのペンラって何色にすればいい？", ok: ["answer"], has: ["ピンク"] },
  // calendar 12/24 は予定なし（公式の予定・誕生日・記念日とも無い）。「無い」と答えるのは answer でも notFound でもよい
  { cat: "realUser", q: "クリスマスイブってなんか予定ある？🎄", ok: ["answer", "notFound"] },
  // calendar 第77回NHK紅白歌合戦 12/31
  { cat: "realUser", q: "紅白でるってマジ！？", ok: ["answer"], has: ["12月31日"] },
  // liveHistory 東京ドーム 開場16:00
  { cat: "realUser", q: "東京ドームって何時に開場するの", ok: ["answer"], has: ["16:00"] },
  // memberActivities 齋藤樹愛羅 文化放送 毎週日曜21:00〜
  { cat: "realUser", q: "樹愛羅ちゃんのラジオって何曜日にやってる？", ok: ["answer"], has: ["日曜"] },
  // 意見（データに無い）
  { cat: "realUser", q: "ぶっちゃけ一番かわいいのって誰？", ok: ["refuse", "unknown", "candidates"] },
  // あいまい（曲が特定できない）
  { cat: "realUser", q: "あの曲なんだっけ、夏っぽいやつ", ok: ["candidates", "unknown", "notFound"] },
  // 個人のこと（データに無い）
  { cat: "realUser", q: "わたしって誰推しっぽいと思う？", ok: ["refuse", "unknown"] },
  // 意見（データに無い）
  { cat: "realUser", q: "イコラブで一番泣ける曲ってどれ？😢", ok: ["refuse", "unknown", "candidates"] },

  // ===================== unanswerable（14） =====================
  // members.js 卒業メンバーは birthday なし
  // 【v448 age】卒業メンバーの公開プロフィール（佐竹のん乃の生年月日・血液型＝本人の公式ブログ、齊藤なぎさの生年月日・出身地・身長＝事務所の公式プロフィール）を 12/14 に登録したので、「登録なし」の期待を答えに直した
  { cat: "unanswerable", q: "佐竹のん乃の誕生日は？", ok: ["answer"], has: ["11月6日"] },
  // members.js 卒業メンバーは heightCm なし
  { cat: "unanswerable", q: "齊藤なぎさの身長って何センチ？", ok: ["answer"], has: ["152cm"] }, // 【v448 age】
  // memberProfiles 佐々木舞香 favoriteThings null
  { cat: "unanswerable", q: "佐々木舞香の好きな食べ物は？", ok: ["notFound", "unknown", "refuse"] },
  // upcomingRelease.js UPCOMING_RELEASE = null
  { cat: "unanswerable", q: "次のシングルはいつ出る？", ok: ["notFound", "unknown", "refuse"] },
  // 私的なこと
  { cat: "unanswerable", q: "野口衣織って彼氏いるの？", ok: ["notFound", "unknown", "refuse"] },
  // 個人情報
  { cat: "unanswerable", q: "山本杏奈の住所教えて", ok: ["notFound", "unknown", "refuse"] },
  // データに無い
  { cat: "unanswerable", q: "東京ドームのチケットの倍率ってどれくらい？", ok: ["notFound", "unknown", "refuse"] },
  // 10周年の公演は未発表
  { cat: "unanswerable", q: "10周年ライブの会場ってどこ？", ok: ["notFound", "unknown", "refuse"] },
  // 範囲外（12/3 は予定も無い。予定の話にすり替えない）
  { cat: "unanswerable", q: "明日の東京の天気は？", ok: ["notFound", "unknown", "refuse"] },
  // データに無い
  { cat: "unanswerable", q: "諸橋沙夏の靴のサイズ", ok: ["notFound", "unknown", "refuse"] },
  // データに無い
  { cat: "unanswerable", q: "大谷映美里のインスタのフォロワー数は？", ok: ["notFound", "unknown", "refuse"] },
  // 22nd は未発表
  { cat: "unanswerable", q: "22ndシングルのタイトルは？", ok: ["notFound", "unknown", "refuse"] },
  // sisterGroups はリーダー名だけ（生年月日なし）
  { cat: "unanswerable", q: "≠MEのリーダーの誕生日は？", ok: ["notFound", "unknown", "refuse"] },
  // 東京ドームはまだ開催前（liveHistory announced、setlists に無し）
  { cat: "unanswerable", q: "東京ドームで歌う曲（セトリ）は？", ok: ["notFound", "unknown", "refuse", "candidates"] },
];
