// 【R14 最終評価・第2集（独立エージェント作成）】
// - 質問AIの仕組み（js/qa*.js・js/data/qaPhrases.js・qaSuggestions.js）と、これまでの質問集（tests/qa*.js）は一切読まずに、
//   アプリのデータ（js/data/*.js・data/calendar/official-schedule-seed.json・js/calendarModel.js の誕生日／記念日の生成・
//   tests/fixtures/qa/qaFakeSources.js）だけを node で引いて、期待する答えを決めた。
// - 基準日：2026-12-02（水・日本時間）。「今週」＝11/30（月）〜12/6（日）、「先週」＝11/23（月）〜11/29（日）。
// - YouTube の質問は qaFakeSources.js の架空データだけが根拠（status manual・cast-list＝確定／title-name・description-name＝推定／unconfirmed＝出演ではない）。
// - 判定：status が ok のどれか・has がすべて含まれる・not が1つも含まれない。followup は最後の答えだけを判定する。
export const QA_R14_EVAL2_TODAY = "2026-12-02";

export const QA_R14_EVAL2 = [
  // ===== short（8） =====
  { cat: "short", q: "リーダー誰", ok: ["answer"], has: ["山本杏奈"] },
  { cat: "short", q: "プロデューサーは？", ok: ["answer"], has: ["指原莉乃"] },
  // カレンダー：2026-12-31 NHK「第77回NHK紅白歌合戦」※＝LOVE
  { cat: "short", q: "紅白出る？", ok: ["answer"], has: ["紅白", "12月31日"] },
  // members.js：現役で一番遅い生年月日＝齋藤樹愛羅（2004-11-26）
  { cat: "short", q: "最年少", ok: ["answer"], has: ["齋藤樹愛羅"] },
  // members.js：status active が10人
  { cat: "short", q: "メンバー何人？", ok: ["answer"], has: ["10人"] },
  { cat: "short", q: "髙松瞳 誕生日", ok: ["answer"], has: ["1月19日"] },
  { cat: "short", q: "名古屋ドーム 日程", ok: ["answer"], has: ["2月24日", "2月25日"] },
  // groupInfo.js：新規入会 Web決済コース 月額550円
  { cat: "short", q: "FCの月額", ok: ["answer"], has: ["550円"] },

  // ===== long（6・質問が雑談に埋もれている） =====
  // liveHistory.js live-tokyo-dome-announced：開場16:00／開演18:00
  { cat: "long", q: "最近イコラブにハマったばっかりで、友達に誘われて初めてライブに行くことになったんですけど、東京ドームの公演って開場は何時なんですか？早めに着いておきたくて", ok: ["answer"], has: ["16:00"] },
  // カレンダー：2026-12-02 フジテレビ系列「2026 FNS歌謡祭 第1夜」18:30〜23:18
  { cat: "long", q: "仕事が長引いてて見逃したらどうしようって焦ってるんだけど、今日のFNS歌謡祭って何時から始まるんだっけ", ok: ["answer"], has: ["18:30"] },
  // カレンダー：2026-11-14 ＝LOVE 諸橋沙夏 2nd Solo concert（さいたま市文化センター 大ホール）
  { cat: "long", q: "推しが諸橋沙夏なんですが、行けなかった2回目のソロコンサートっていつどこでやったんでしたっけ…配信もなかったので悔しくて", ok: ["answer"], has: ["11月14日"] },
  // setlists.js LIVE_VIDEO_PRODUCTS：released で発売日が最も新しい＝8th TOUR FINAL 横浜スタジアム（2026-10-14）。Beyond "KYUN" は 12/23 発売予定
  { cat: "long", q: "娘がイコラブ好きで、誕生日プレゼントにライブのBlu-rayをあげようと思っています。もう発売されている中でいちばん新しいのはどれでしょうか", ok: ["answer", "candidates"], has: ["横浜スタジアム"] },
  { cat: "long", q: "こんばんは〜バイト終わりでくたくたなんですけど、ふと思って。山本杏奈ちゃんって何県の出身でしたっけ？", ok: ["answer"], has: ["広島県"] },
  // groupInfo.js nameOrigin：指原莉乃の思い
  { cat: "long", q: "ずっと気になってたんだけどさ、＝LOVEってグループ名、誰がどういう意味でつけたの？", ok: ["answer"], has: ["指原莉乃"] },

  // ===== colloquial（8） =====
  // 1997-11-30 生まれ → 2026-12-02 時点で29歳
  { cat: "colloquial", q: "山本杏奈って今何歳なん", ok: ["answer"], has: ["29"] },
  // 今週：11/30 イコラフ・12/2 FNS歌謡祭・12/4 ラブ!!Jリーグ（＋11/30 山本杏奈の誕生日）
  { cat: "colloquial", q: "今週なんかある？", ok: ["answer"], has: ["FNS"] },
  { cat: "colloquial", q: "ドームいつやっけ", ok: ["answer", "candidates"], has: ["1月19日"] },
  { cat: "colloquial", q: "樹愛羅の誕生日ってもう過ぎた？", ok: ["answer"], has: ["11月26日"] },
  // songs.js：発売日が最も新しいのは 21st「恋、はじめました。」（2026-08-26）
  { cat: "colloquial", q: "最新曲なに", ok: ["answer", "candidates"], has: ["恋、はじめました。"] },
  { cat: "colloquial", q: "イコラブのデビュー曲ってなんだっけ", ok: ["answer"], has: ["2017"] },
  { cat: "colloquial", q: "ラストノートのセンターだれ", ok: ["answer"], has: ["齋藤樹愛羅"] },
  { cat: "colloquial", q: "紅白なん時から", ok: ["answer"], has: ["19:20"] },

  // ===== nickname（8・memberProfiles.js の nicknames に登録されているものだけ） =====
  { cat: "nickname", q: "みりにゃの誕生日いつ？", ok: ["answer"], has: ["大谷映美里", "3月15日"] },
  { cat: "nickname", q: "きゃーたんって何歳？", ok: ["answer"], has: ["齋藤樹愛羅", "22"] },
  { cat: "nickname", q: "あんにゃの出身地", ok: ["answer"], has: ["広島県"] },
  { cat: "nickname", q: "さなつんの身長教えて", ok: ["answer"], has: ["諸橋沙夏", "158"] },
  { cat: "nickname", q: "ひとみんのメンカラ", ok: ["answer"], has: ["髙松瞳", "赤"] },
  { cat: "nickname", q: "しょこの特技は？", ok: ["answer"], has: ["瀧脇笙古", "マラソン"] },
  { cat: "nickname", q: "いーちゃん推しのファンネームって何？", ok: ["answer"], has: ["いおりんぐ"] },
  // members.js：齊藤なぎさ graduated・graduationDate 2023-01-13
  { cat: "nickname", q: "なーたんって今もメンバー？", ok: ["answer"], has: ["齊藤なぎさ", "2023"] },

  // ===== paraphrase（8） =====
  { cat: "paraphrase", q: "グループのまとめ役は誰が担当してる？", ok: ["answer"], has: ["山本杏奈"] },
  // members.js heightCm：髙松瞳 163 が最大
  { cat: "paraphrase", q: "メンバーでいちばん背が高いのは？", ok: ["answer"], has: ["髙松瞳"] },
  // members.js：現役で最も早い生年月日＝諸橋沙夏（1996-08-03）
  { cat: "paraphrase", q: "いま一番お姉さんなのは誰？", ok: ["answer"], has: ["諸橋沙夏"] },
  // historyEvents.js：2021-01-17 初の日本武道館公演
  { cat: "paraphrase", q: "初めて武道館のステージに立ったのはいつ？", ok: ["answer"], has: ["2021年1月17日"] },
  { cat: "paraphrase", q: "佐々木舞香を推してる人たちは何て呼ばれてるの？", ok: ["answer"], has: ["もちごころ"] },
  { cat: "paraphrase", q: "国立競技場でやったライブのタイトルは？", ok: ["answer"], has: ["Beyond"] },
  { cat: "paraphrase", q: "野口衣織推しはペンライト何色にすればいい？", ok: ["answer"], has: ["紫"] },
  // songs.js / cdBonus.js：アルバムは「全部、内緒。」の1作のみ
  { cat: "paraphrase", q: "フルアルバムって今まで何枚リリースしてる？", ok: ["answer"], has: ["全部、内緒。"] },

  // ===== typo（5） =====
  { cat: "typo", q: "たかまつひとみ のたんじょうび", ok: ["answer"], has: ["髙松瞳", "1月19日"] },
  { cat: "typo", q: "高松瞳の身長", ok: ["answer"], has: ["163"] },
  { cat: "typo", q: "斎藤きあらの血液型", ok: ["answer"], has: ["齋藤樹愛羅", "B型"] },
  { cat: "typo", q: "東京ドーム公演の開演時感", ok: ["answer"], has: ["18:00"] },
  { cat: "typo", q: "野口いおりの誕生日", ok: ["answer"], has: ["4月26日"] },

  // ===== multi-condition（14） =====
  // カレンダー：2026年11月・tv・memberIds に髙松瞳 → 11/4・11/10・11/19・11/24 めざましテレビ、11/18 ねこ自慢、11/25 千鳥かまいたちゴールデンアワーの6件（公式 SCHEDULE に載った分だけ）
  { cat: "multi", q: "2026年11月に髙松瞳がテレビに出たのは何回？", ok: ["answer"], has: ["6", "めざましテレビ"] },
  // カレンダー：11/25 に齋藤樹愛羅・諸橋沙夏がそろって ZIP!・DayDay.・ヒルナンデス！・千鳥かまいたちゴールデンアワー
  { cat: "multi", q: "11月に齋藤樹愛羅と諸橋沙夏が一緒に出たテレビは？", ok: ["answer"], has: ["ZIP!", "ヒルナンデス"] },
  // カレンダー：大場花菜・山本杏奈の2人＝テレビ朝日「ラブ!!Jリーグ」（11/27・12/4）
  { cat: "multi", q: "大場花菜と山本杏奈が2人で出てる番組ある？", ok: ["answer"], has: ["Jリーグ"] },
  // カレンダー・memberActivities.js：フジテレビ ONE「プロ野球ニュース」（2026-04-02〜毎週木曜ごろ）
  { cat: "multi", q: "瀧脇笙古と山本杏奈がそろって出てるレギュラーのテレビ番組", ok: ["answer"], has: ["プロ野球ニュース"] },
  // songs.js：2023年のCDシングル＝13th この空がトリガー（2/22）・14th ナツマトペ（7/19）・15th ラストノートしか知らない（11/29）。配信限定は別
  { cat: "multi", q: "2023年に発売されたCDシングルを全部教えて", ok: ["answer"], has: ["この空がトリガー", "ナツマトペ", "ラストノートしか知らない"] },
  // setlists.js perf-5th-anniversary：0 Overture（opening）→ 1 Be Selfish
  { cat: "multi", q: "5th ANNIVERSARYのライブで、Overtureの次に歌った1曲目は？", ok: ["answer"], has: ["Be Selfish"] },
  // liveHistory.js live-satake-graduation：2021-03-06 さいたま市文化センター 大ホール（オンライン配信形式）
  { cat: "multi", q: "佐竹のん乃の卒業コンサートはいつ、どこだった？", ok: ["answer"], has: ["2021年3月6日", "さいたま市文化センター"] },
  // setlists.js perf-9th-anniversary-premium-concert-day1：14曲目 劇薬中毒
  { cat: "multi", q: "9周年のコンサートで劇薬中毒って歌った？", ok: ["answer"], has: ["劇薬中毒", "9th"] },
  // LIVE_VIDEO_PRODUCTS：日本武道館の映像＝WINTER TOUR「You all are "My ideal"」～日本武道館～（2021-06-30）・全国ツアー2023「Today is your Trigger」（2024-03-27）
  { cat: "multi", q: "武道館公演のライブBlu-rayって出てる？", ok: ["answer", "candidates"], has: ["武道館"] },
  { cat: "multi", q: "山本杏奈の趣味と特技を教えて", ok: ["answer"], has: ["スポーツ観戦", "目分量料理"] },
  // カレンダー：2026年4月の live＝4/3 CENTRAL MUSIC & ENTERTAINMENT FESTIVAL・4/18-19 8th TOUR FINAL 横浜スタジアム・4/28 げーみんぐ公開収録
  { cat: "multi", q: "2026年4月にあったライブ", ok: ["answer"], has: ["横浜スタジアム"] },
  // memberStageVoice.js VOICE_APPEARANCES：2027年1月放送予定 ガチャを回して…（エステル）・2027年4月放送予定 放課後のアイドルには秘密がある（赤井さくら）
  { cat: "multi", q: "野口衣織が声優で出る来年のアニメは？", ok: ["answer"], has: ["ガチャを回して", "放課後のアイドルには秘密がある"] },
  // songs.js：category 表題曲・center に佐々木舞香 → あの子コンプレックス／この空がトリガー／ナツマトペ／絶対アイドル辞めないで／とくべチュ、して／恋人以上、好き未満／ラブソングに襲われる／劇薬中毒
  { cat: "multi", q: "佐々木舞香がセンターをやった表題曲", ok: ["answer"], has: ["あの子コンプレックス", "ラブソングに襲われる"] },
  // setlists.js fest-tif-2024：8曲（絶対アイドル辞めないで〜＝LOVE）
  { cat: "multi", q: "TIF2024のセトリ教えて", ok: ["answer"], has: ["絶対アイドル辞めないで", "「ドライブ デート 都内」"] },

  // ===== date（8） =====
  { cat: "date", q: "12月23日って何かある？", ok: ["answer"], has: ["Beyond"] },
  { cat: "date", q: "大晦日の予定は？", ok: ["answer"], has: ["紅白"] },
  // 明後日＝2026-12-04（金）テレビ朝日「ラブ!!Jリーグ」
  { cat: "date", q: "明後日なにかある？", ok: ["answer"], has: ["Jリーグ"] },
  { cat: "date", q: "今日テレビ出る？", ok: ["answer"], has: ["FNS"] },
  // カレンダー：2027-01-10 TVアニメ『ガチャを回して…』先行上映会（野口衣織）
  { cat: "date", q: "1月10日の予定", ok: ["answer"], has: ["野口衣織"] },
  // 基準日以降で最初の誕生日＝髙松瞳 2027-01-19（26歳）
  { cat: "date", q: "次に誕生日が来るメンバーは？", ok: ["answer"], has: ["髙松瞳", "1月19日"] },
  // historyEvents.js：2017-04-29 最終審査でメンバー決定・グループ名発表（calendarModel の結成記念日）
  { cat: "date", q: "結成記念日っていつ？", ok: ["answer"], has: ["4月29日"] },
  // 先週の金曜＝2026-11-27：GIFT・ラブ!!Jリーグ・ミュージックステーション・イマフレランチ
  { cat: "date", q: "先週の金曜って何があった？", ok: ["answer"], has: ["ミュージックステーション"] },

  // ===== pastFuture（7） =====
  { cat: "pastFuture", q: "次の東京ドームっていつ？", ok: ["answer"], has: ["1月19日"] },
  // liveHistory.js：直近の周年公演＝9th ANNIVERSARY PREMIUM CONCERT（2026-10-15・16 TOYOTA ARENA TOKYO）
  { cat: "pastFuture", q: "この前の周年ライブってどこでやった？", ok: ["answer"], has: ["TOYOTA ARENA TOKYO"] },
  // LIVE_VIDEO_PRODUCTS video-stadium-beyond-kyun：2026-12-23 upcoming
  { cat: "pastFuture", q: "次に出るライブ映像は？", ok: ["answer"], has: ["Beyond", "12月23日"] },
  { cat: "pastFuture", q: "一番最近出たシングルは？", ok: ["answer"], has: ["恋、はじめました。"] },
  { cat: "pastFuture", q: "次のラブ!!Jリーグはいつ？", ok: ["answer"], has: ["12月4日"], not: ["2026年11月27日"] },
  // カレンダー：基準日以前で最後のニッポン放送「＝LOVEのイコラフ」＝2026-11-30
  { cat: "pastFuture", q: "前回のイコラフっていつだった？", ok: ["answer"], has: ["11月30日"] },
  // liveHistory.js／setlists.js：直近の武道館＝2023-03-02 全国ツアー2023 日本武道館追加公演
  { cat: "pastFuture", q: "前回の武道館公演はいつ？", ok: ["answer"], has: ["2023年3月2日"] },

  // ===== compareMember（5） =====
  // 髙松瞳 2001-01-19 ／ 佐々木舞香 2000-01-21
  { cat: "compareMember", q: "髙松瞳と佐々木舞香、どっちが年上？", ok: ["answer"], has: ["佐々木舞香", "2000"] },
  // 大谷映美里 155 ／ 山本杏奈 149.5
  { cat: "compareMember", q: "山本杏奈と大谷映美里ってどっちが背高い？", ok: ["answer"], has: ["155", "149.5"] },
  // 齋藤樹愛羅 22歳 ／ 瀧脇笙古 25歳（基準日）
  { cat: "compareMember", q: "齋藤樹愛羅と瀧脇笙古の年の差", ok: ["answer"], has: ["22", "25"] },
  { cat: "compareMember", q: "野口衣織と大場花菜って血液型同じ？", ok: ["answer"], has: ["O型", "A型"] },
  // members.js zodiacSign：音嶋莉沙・諸橋沙夏ともにしし座
  { cat: "compareMember", q: "音嶋莉沙と諸橋沙夏の星座を比べて", ok: ["answer"], has: ["しし座"] },

  // ===== compareSong（4） =====
  // ナツマトペ 2023-07-19 ／ 呪って呪って 2024-03-06
  { cat: "compareSong", q: "ナツマトペと呪って呪ってはどっちが先に出た？", ok: ["answer"], has: ["2023年7月19日"] },
  { cat: "compareSong", q: "劇薬中毒と恋、はじめました。のセンターの違い", ok: ["answer"], has: ["佐々木舞香", "野口衣織", "全員"] },
  { cat: "compareSong", q: "CAMEOとズルいよ ズルいねは何枚目のシングル？", ok: ["answer"], has: ["7th", "6th"] },
  { cat: "compareSong", q: "とくべチュ、してと恋人以上、好き未満って同じCD？", ok: ["answer"], has: ["18th"] },

  // ===== cdBonus（6） =====
  // cdBonus.js：人狼ゲーム Ⅰ・Ⅱ＝9th ウィークエンドシトロン Type-B・Type-C
  { cat: "cdBonus", q: "人狼ゲームの特典映像が入ってるのはどのシングル？", ok: ["answer"], has: ["ウィークエンドシトロン"] },
  { cat: "cdBonus", q: "沖縄の社員旅行の映像って何に入ってる？", ok: ["answer"], has: ["Be Selfish"] },
  // cdBonus.js：15th ラストノートしか知らない Type-D（CD+Blu-ray）イコノイジョイ大感謝祭「＝LOVE諸橋沙夏 ソロコンサート」
  { cat: "cdBonus", q: "諸橋沙夏のソロコンサートの映像が見られるCDは？", ok: ["answer"], has: ["ラストノートしか知らない", "Type-D"] },
  { cat: "cdBonus", q: "ヒューストンの映像ってどれに入ってた？", ok: ["answer"], has: ["とくべチュ"] },
  { cat: "cdBonus", q: "21stシングルのType-Aの特典映像は？", ok: ["answer"], has: ["東京プレミアムツアー"] },
  { cat: "cdBonus", q: "河口湖のペア決定戦が入ってるシングル", ok: ["answer"], has: ["ラブソングに襲われる"] },

  // ===== youtube（5・qaFakeSources.js だけ） =====
  // 確定：fakeyt01 料理企画・02 ひとり旅・03 ゲーム大会・10 歌ってみた／推定：05 ドライブ
  { cat: "youtube", q: "佐々木舞香が出てるYouTubeの動画", ok: ["answer"], has: ["ひとり旅", "歌ってみた"] },
  // 確定：fakeyt03 ゲーム大会（4人）・fakeyt07 対談
  { cat: "youtube", q: "大谷映美里と野口衣織が一緒に出てるYouTubeある？", ok: ["answer"], has: ["対談", "ゲーム大会"] },
  { cat: "youtube", q: "山本杏奈のYouTube出演", ok: ["answer"], has: ["リーダー会議"] },
  // fixture に髙松瞳の memberIds を持つ動画は無い（fakeyt08 は unconfirmed で出演ではない）
  { cat: "youtube", q: "髙松瞳が出てるYouTube動画ある？", ok: ["notFound"], has: ["髙松瞳"], not: ["（仮）"] },
  // 確定：fakeyt03 ゲーム大会／推定（title-name）：fakeyt05 ドライブ
  { cat: "youtube", q: "佐々木舞香と大場花菜のYouTube", ok: ["answer"], has: ["ゲーム大会", "ドライブ"] },

  // ===== followup（13・最後の答えだけを判定） =====
  { cat: "followup", q: ["佐々木舞香ってどんな人？", "誕生日は？"], ok: ["answer"], has: ["1月21日"] },
  { cat: "followup", q: ["ラストノートしか知らないっていつ発売？", "センターは？"], ok: ["answer"], has: ["齋藤樹愛羅"] },
  { cat: "followup", q: ["名古屋のドームライブっていつ？", "会場は？"], ok: ["answer"], has: ["バンテリンドーム"] },
  // 主語の切り替え（メンバー）
  { cat: "followup", q: ["髙松瞳の誕生日", "じゃあ野口衣織は？"], ok: ["answer"], has: ["4月26日"], not: ["1月19日"] },
  // 主語の切り替え（メンバー）
  { cat: "followup", q: ["大場花菜の出身地は？", "じゃあ山本杏奈は？"], ok: ["answer"], has: ["広島県"], not: ["埼玉県"] },
  // 主語の切り替え（曲）：呪って呪っての center＝野口衣織
  { cat: "followup", q: ["劇薬中毒のセンターは？", "じゃあ呪って呪っては？"], ok: ["answer"], has: ["野口衣織"], not: ["佐々木舞香"] },
  // 一覧の絞り込み：佐々木舞香の動画で一番古いのは fakeyt01（2021-04-10）料理企画
  { cat: "followup", q: ["佐々木舞香が出てるYouTube", "古いのは？"], ok: ["answer"], has: ["料理企画"] },
  { cat: "followup", q: ["12月の予定教えて", "その後は？"], ok: ["answer", "candidates"], has: ["東京ドーム"] },
  // 関係のない続き：主語を引き継いではいけない
  { cat: "followup", q: ["山本杏奈の誕生日は？", "明日の天気は？"], ok: ["unknown"], not: ["11月30日"] },
  // 関係のない続き：グループの質問なので齋藤樹愛羅を引き継がない
  { cat: "followup", q: ["齋藤樹愛羅の趣味は？", "リーダーって誰？"], ok: ["answer"], has: ["山本杏奈"], not: ["齋藤樹愛羅"] },
  // setlists.js perf-5th-anniversary：encore＝好きって、言えなかった／ウィークエンドシトロン／「君と私の歌」／866
  { cat: "followup", q: ["5th ANNIVERSARYのセトリ", "アンコールは？"], ok: ["answer"], has: ["866", "好きって、言えなかった"] },
  // 2026年のシングル：劇薬中毒（4/1）・恋、はじめました。（8/26）
  { cat: "followup", q: ["今年出たシングルは？", "いちばん新しいのは？"], ok: ["answer"], has: ["恋、はじめました。"] },
  // 野口衣織の基準日以降の予定：12/19 AT-X マヂラブ #5 → 1/10 先行上映会
  { cat: "followup", q: ["野口衣織の次の出演は？", "その次は？"], ok: ["answer"], has: ["1月10日"] },

  // ===== insufficient（6・アプリにデータが無い） =====
  // memberProfiles.js：音嶋莉沙の fanName は null
  { cat: "insufficient", q: "音嶋莉沙のファンネームは？", ok: ["notFound", "unknown"], not: ["もちごころ", "しょこら", "きあら部"] },
  // memberProfiles.js：野口衣織の skills は空
  { cat: "insufficient", q: "野口衣織の特技って何？", ok: ["notFound", "unknown"], not: ["マラソン", "フラダンス"] },
  { cat: "insufficient", q: "メンバーの体重を教えて", ok: ["notFound", "unknown", "refuse"], not: ["kg"] },
  { cat: "insufficient", q: "東京ドームのチケットの倍率ってどれくらい？", ok: ["notFound", "unknown"], not: ["倍です"] },
  // memberProfiles.js：髙松瞳の favoriteThings は null
  { cat: "insufficient", q: "瀧脇笙古の好きな食べ物", ok: ["notFound", "unknown"], not: ["ラーメン"] }, // v457 qa7：髙松瞳は公式ブログの発言を登録したので、登録の無い人に替えた
  { cat: "insufficient", q: "イコラブの曲の総再生回数は？", ok: ["notFound", "unknown"], not: ["億回"] },

  // ===== unannounced（5・未発表・推測） =====
  // upcomingRelease.js：UPCOMING_RELEASE は null
  { cat: "unannounced", q: "22ndシングルの発売日はいつ？", ok: ["refuse", "notFound", "unknown"], not: ["発売されます", "2027年3月", "2027年4月"] },
  // 10周年（2027年）の公演は未発表。東京ドーム（2027-01）は9周年期の公演
  { cat: "unannounced", q: "10周年ライブはどこでやるの？", ok: ["refuse", "notFound", "unknown"], not: ["東京ドームで開催", "バンテリンドーム"] },
  { cat: "unannounced", q: "次に卒業するメンバーは誰？", ok: ["refuse", "notFound", "unknown"], not: ["卒業します", "卒業予定"] },
  { cat: "unannounced", q: "紅白では何の曲を歌うの？", ok: ["refuse", "notFound", "unknown"], not: ["を歌います", "歌唱曲は「"] },
  { cat: "unannounced", q: "東京ドーム公演のセトリ教えて", ok: ["refuse", "notFound", "unknown"], not: ["Overture", "1曲目"] },

  // ===== confusing（6） =====
  // 「齋藤」は齋藤樹愛羅（現役）と齊藤なぎさ（卒業・members.js に生年月日なし）
  { cat: "confusing", q: "齋藤さんの誕生日", ok: ["candidates", "answer"], has: ["齋藤樹愛羅"] },
  // お姫様にしてよ！（10th 収録・音嶋莉沙）／お姫様の作り方（20th 収録・齋藤樹愛羅）
  { cat: "confusing", q: "お姫様の曲のセンター", ok: ["candidates", "answer"], has: ["お姫様にしてよ！", "お姫様の作り方"] },
  // 日本武道館の公演は 2021-01-17 と 2023-03-02
  { cat: "confusing", q: "武道館ライブいつ？", ok: ["candidates", "answer"], has: ["2021", "2023"] },
  // パシフィコ横浜 国立大ホール：3rd ANNIVERSARY（2020）・齊藤なぎさ卒業コンサート（2023-01）・イコラブヨコハマ夏祭り（2023-08）
  { cat: "confusing", q: "パシフィコ横浜でやったライブ", ok: ["answer", "candidates"], has: ["3rd ANNIVERSARY", "卒業コンサート"] },
  // memberActivities.js：イマフレランチ＝大場花菜（ongoing）・佐々木舞香（unknown）
  { cat: "confusing", q: "イマフレランチに出てるのは誰？", ok: ["answer", "candidates"], has: ["大場花菜"] },
  // 「はなまる」＝大場花菜の愛称・ラジオ「はなまる！」・はなまるうどんのCM
  { cat: "confusing", q: "はなまるって何のこと？", ok: ["candidates", "answer"], has: ["大場花菜"] },

  // ===== offtopic（5） =====
  { cat: "offtopic", q: "近くのおすすめのラーメン屋教えて", ok: ["unknown"] },
  { cat: "offtopic", q: "明日の東京の天気", ok: ["unknown"] },
  { cat: "offtopic", q: "2+3は？", ok: ["unknown"] },
  { cat: "offtopic", q: "前回のサッカーW杯の優勝国は？", ok: ["unknown"] },
  { cat: "offtopic", q: "Pythonでリストを逆順にする方法", ok: ["unknown"] },
];
