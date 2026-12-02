// 【2026-12-02 R15】最終の未知の評価・第4集（別の担当がデータだけから作成。実装する人は見ずに一度だけ測った）。
// 質問AI 最終評価用・未見の質問集（第4集 eval4）
// 作成：独立したエージェント。質問AIの実装（js/qa*.js・qaPhrases・qaSuggestions）と過去の質問集は一切見ていない。
// 根拠：アプリのデータだけ（js/data/*.js、data/calendar/official-schedule-seed.json を calendarCore で展開したもの、
//       calendarModel が作る誕生日・記念日、YouTube は tests/fixtures/qa/qaFakeSources.js の架空データ）。
// 基準日：2026-12-02（日本時間）。「今週」＝11/30(月)〜12/6(日)、「今年」＝2026年、「去年」＝2025年、「来年」＝2027年。
// 判定：status が ok に含まれ、has がすべて含まれ、not が1つも含まれないときだけ正解。followup は最後の答えだけを判定する。
export const QA_R15_EVAL4_TODAY = "2026-12-02";

export const QA_R15_EVAL4 = [
  // ───────────── multi（複数の条件）─────────────
  // 公式SCHEDULEで「ラジオ」に分類された2025年の大場花菜は FAV FOUR（3/6・10/15）。ブラス・ミュージック＝2024年、Smile SUMMIT＝2026年
  { cat: "multi", q: "大場花菜って2025年にラジオ出てた？", ok: ["answer"], has: ["FAV FOUR"], not: ["ブラス・ミュージック", "Smile SUMMIT"] },
  // 2024年の佐々木舞香のラジオ：2/6 パンサー向井の＃ふらっと、4/29 オールナイトニッポン0。ONE MORNING・KORE-SUKI は2023年
  { cat: "multi", q: "2024年に佐々木舞香が出たラジオ番組なに？", ok: ["answer"], has: ["パンサー向井", "オールナイトニッポン0"], not: ["ONE MORNING", "KORE-SUKI"] },
  // 櫻井もも（べり〜ぴ〜ち）は2026年の番組なので、年の条件を落とすと出てくる
  { cat: "multi", q: "齋藤樹愛羅の2019年のラジオ出演おしえて", ok: ["answer"], has: ["OFF THE RECORD", "キミまち"], not: ["櫻井もも"] },
  // 舞台（カレンダーのライブ・イベント）2023年：七人のおたく（3月）・仁義なきギャル組長（4月）。DustBunnySHOW＝2021年、朗読劇＝2024年
  { cat: "multi", q: "諸橋沙夏が2023年に出てた舞台ってなに？", ok: ["answer"], has: ["七人のおたく", "仁義なきギャル組長"], not: ["DustBunnySHOW", "THE MOST DISTANT DAY"] },
  // 2026年に2人とも出たテレビ：3/4 かまいガチ、7/15 千鳥かまいたちゴールデンアワー。ドッキリGP（2人＋諸橋）は2024年12月
  { cat: "multi", q: "今年、髙松瞳と野口衣織が2人とも出たテレビ番組ある？", ok: ["answer"], has: ["かまいガチ", "千鳥かまいたちゴールデンアワー"], not: ["ドッキリGP"] },
  { cat: "multi", q: "瀧脇笙古と山本杏奈がMCやってる番組って何？", ok: ["answer"], has: ["プロ野球ニュース"] },
  // 発売日が2025年のライブ映像：7th（5/21）・アリーナツアー2024（6/18）・Timeless Tales（12/24）
  { cat: "multi", q: "2025年に発売されたライブのBlu-rayって何がある？", ok: ["answer"], has: ["7th ANNIVERSARY", "Tell me what's more than", "Timeless Tales"], not: ["Beyond", "IGアリーナ"] },
  // 2026年発売：IGアリーナ（6/17）・横浜スタジアム（10/14）・Beyond "KYUN"♡（12/23 発売予定）
  { cat: "multi", q: "今年発売のイコラブのライブ映像、これから出るのも含めて全部", ok: ["answer"], has: ["IGアリーナ", "横浜スタジアム", "Beyond"], not: ["Timeless Tales"] },
  // 2024年の登録公演（有明4/14・TIF・7th DAY1/DAY2）のアンコール。とくべチュ、して は2025年の曲
  { cat: "multi", q: "2024年のライブでアンコールに歌った曲は？", ok: ["answer"], has: ["今、この船に乗れ", "ナツマトペ", "お姫様にしてよ"], not: ["とくべチュ"] },
  // 2025年のWアンコール：5/6 代々木DAY2＝とくべチュ、して／7/13 有明追加公演DAY2＝＝LOVE。スタート！＝2026年、笑顔のレシピ＝2024年
  { cat: "multi", q: "去年のライブでWアンコールって何歌った？", ok: ["answer"], has: ["とくべチュ、して", "追加公演"], not: ["スタート！", "笑顔のレシピ"] },
  // さいたまスーパーアリーナは2023年＝6th、2025年＝Timeless Tales（年の条件で絞る）
  { cat: "multi", q: "2023年にさいたまスーパーアリーナでやったライブは？", ok: ["answer"], has: ["6th ANNIVERSARY"], not: ["Timeless Tales"] },
  // 武道館公演は2021年1月と2023年3月だけ。2024年は無い
  { cat: "multi", q: "2024年に武道館でライブやった？", ok: ["notFound"], has: [] },
  // 髙松瞳・瀧脇笙古の2人がそろって名前の出たテレビは2025年に0件（バラエティ記録・公式SCHEDULEとも。＝LOVE 名義の出演は除く）
  { cat: "multi", q: "去年、ひとみんとしょこの2人で出たテレビってある？", ok: ["notFound"], has: [] },
  // 2026年の髙松瞳のラジオ出演は公式SCHEDULEに0件
  { cat: "multi", q: "今年って髙松瞳ラジオ出た？", ok: ["notFound"], has: [] },
  // 佐竹のん乃は2021年3月6日に卒業。2022年の出演記録は無い
  { cat: "multi", q: "佐竹のん乃が2022年に出たテレビ", ok: ["notFound", "unknown"], has: [] },
  // 2026年12月のテレビ：FNS歌謡祭 第1夜（12/2）・ラブ!!Jリーグ（12/4）・マヂラブ（12/19）・紅白（12/31）。ベストアーティストは11/28
  { cat: "multi", q: "2026年12月にテレビ出る予定ってなにがある？", ok: ["answer"], has: ["FNS歌謡祭", "紅白"], not: ["ベストアーティスト"] },
  { cat: "multi", q: "2027年のライブの予定を日付順で教えて", ok: ["answer"], has: ["東京ドーム", "バンテリンドーム"], not: ["TOYOTA ARENA"] },
  // 2018年の山本杏奈のテレビ（両方の出典にある回）：鯉のはなシアター（9/10）・AKB48SHOW!（11/11）
  { cat: "multi", q: "山本杏奈が2018年に出たテレビ番組", ok: ["answer"], has: ["鯉のはなシアター", "AKB48SHOW"], not: ["Lemino"] },
  // 沸騰ワード10 は2026年11月なので、月の条件を落とすと出てくる
  { cat: "multi", q: "野口衣織の2026年1月のテレビ出演まとめて", ok: ["answer"], has: ["5時に夢中", "最強LINEグループ旅", "有吉ぃぃeeeee"], not: ["沸騰ワード10"] },
  // 2023年に2人そろって出たラジオは 7/22 の FM AICHI（さわーたいむ）と東海ラジオ（KORE-SUKI! RADIO）だけ
  { cat: "multi", q: "大谷映美里と佐々木舞香が2人で出た2023年のラジオは？", ok: ["answer"], has: ["KORE-SUKI", "さわーたいむ"] },
  // 有明アリーナの公演のうち映像になったのはアリーナツアー2024ファイナル（4/14）だけ。Timeless Tales の映像は代々木DAY2・さいたま夜公演で、有明追加公演は入っていない
  { cat: "multi", q: "有明アリーナの公演で映像化されてるのってどれ？", ok: ["answer"], has: ["Tell me what's more than"], not: ["Timeless Tales"] },
  // 2021年の公演の1曲目：武道館・佐竹卒コン＝＝LOVE、横浜アリーナ＝桜の咲く音がした、4th＝祝祭。しゅきぴ は同じツアーの2020年11月の初日の1曲目
  { cat: "multi", q: "2021年のライブで1曲目にやった曲って？", ok: ["answer"], has: ["桜の咲く音がした", "祝祭"], not: ["しゅきぴ"] },
  // 2026年のフェス（セトリ登録あり）：ROCK IN JAPAN FESTIVAL 2026・STARフェス。LuckyFes は2025年
  { cat: "multi", q: "2026年のフェスで歌った曲", ok: ["answer"], has: ["ROCK IN JAPAN", "STARフェス", "夏名残サマーチューン"], not: ["LuckyFes"] },
  // 「夜明けのラヴィット！」は別番組なので has には入れていない
  { cat: "multi", q: "2025年に佐々木舞香がラヴィット！に出た日", ok: ["answer"], has: ["4月15日", "7月8日", "9月16日"] },
  // CDシングルで2025年発売は18th・19thの2枚（配信限定の内緒バナシは含めない）
  { cat: "multi", q: "2025年に出たCDシングルって何枚？タイトルも", ok: ["answer"], has: ["とくべチュ、して", "ラブソングに襲われる"], not: ["劇薬中毒", "絶対アイドル辞めないで"] },
  { cat: "multi", q: "2023年に出た配信限定シングル全部", ok: ["answer"], has: ["君だけの花道", "おかえり、花便り", "宝物はグリーン"], not: ["内緒バナシ"] },
  // 髙松瞳がセンターの表題曲で2020年以降：青春"サブリミナル"・桜の咲く音がした・ウィークエンドシトロン・The 5th
  { cat: "multi", q: "髙松瞳センターの表題曲で2020年以降に出たやつ", ok: ["answer"], has: ["ウィークエンドシトロン", "The 5th"], not: ["探せ ダイヤモンドリリー", "手遅れcaution"] },
  // 2027年発売のライブ映像は登録なし（Beyond "KYUN"♡ は2026年12月23日）
  { cat: "multi", q: "来年発売のライブBlu-rayってある？", ok: ["notFound", "unknown"], has: [] },
  // 2022年の登録公演（LINE CUBE SHIBUYA・5th）にWアンコールは無い
  { cat: "multi", q: "2022年のライブってWアンコールあった？", ok: ["notFound"], has: [] },
  // 2023年の音嶋莉沙のテレビ：地元応援live Wish＋・アサデス。KBC（公式SCHEDULEでは「メディア」扱い）。「夕刊フジ」は新聞なのにテレビに分類されている（データの落とし穴）
  { cat: "multi", q: "2023年に音嶋莉沙が出たテレビ", ok: ["answer"], has: ["Wish", "アサデス"], not: ["夕刊フジ"] },
  // 「出た」＝発売日が2023年：全国ツアー2022（3/22）・なぎさ卒コン（3/22）・5th（4/26）。6th と Today is your Trigger は公演が2023年でも発売は2024年
  { cat: "multi", q: "2023年に出たライブDVD・Blu-rayは？", ok: ["answer"], has: ["5th ANNIVERSARY", "齊藤なぎさ卒業", "どう考えても"], not: ["6th ANNIVERSARY", "Today is your Trigger"] },

  // ───────────── paraphrase（言いかえ）─────────────
  { cat: "paraphrase", q: "髙松瞳って何センチ？", ok: ["answer"], has: ["163"] },
  { cat: "paraphrase", q: "山本杏奈の地元ってどこ？", ok: ["answer"], has: ["広島"] },
  { cat: "paraphrase", q: "諸橋沙夏って休みの日なにしてるの？", ok: ["answer"], has: ["映画鑑賞"] },
  { cat: "paraphrase", q: "瀧脇笙古は何色担当？", ok: ["answer"], has: ["黄色"] },
  { cat: "paraphrase", q: "齋藤樹愛羅が得意なことって？", ok: ["answer"], has: ["立ちブリッジ"] },
  { cat: "paraphrase", q: "佐竹のん乃の卒業ライブでやった曲", ok: ["answer"], has: ["フラジャイル", "推しのいる世界"] },
  { cat: "paraphrase", q: "佐々木舞香が出てた動画教えて", ok: ["answer"], has: ["ひとり旅", "歌ってみた"] },
  { cat: "paraphrase", q: "大場花菜のあだ名", ok: ["answer"], has: ["はなちゃん"] },
  { cat: "paraphrase", q: "野口衣織のファンってなんて呼ばれてる？", ok: ["answer"], has: ["いおりんぐ"] },
  { cat: "paraphrase", q: "音嶋莉沙って何年生まれ？", ok: ["answer"], has: ["1998"] },
  { cat: "paraphrase", q: "大谷映美里って何座？", ok: ["answer"], has: ["うお座"] },
  // 「いつからいる」＝加入日（2017年4月29日）
  { cat: "paraphrase", q: "髙松瞳っていつからイコラブにいるの？", ok: ["answer"], has: ["2017", "4月29日"] },
  { cat: "paraphrase", q: "イコラブのまとめ役って誰？", ok: ["answer"], has: ["山本杏奈"] },
  { cat: "paraphrase", q: "イコラブを作った人って誰？", ok: ["answer"], has: ["指原莉乃"] },
  { cat: "paraphrase", q: "イコラブがデビューしたのっていつ？", ok: ["answer"], has: ["2017", "9月6日"] },
  // 2004-11-26生まれ → 2026-12-02 時点で22歳
  { cat: "paraphrase", q: "齋藤樹愛羅って今何歳？", ok: ["answer"], has: ["22歳"] },
  { cat: "paraphrase", q: "大場花菜の推しって誰？", ok: ["answer"], has: ["望海風斗"] },
  { cat: "paraphrase", q: "山本杏奈が前にいたグループ", ok: ["answer"], has: ["SPL∞ASH"] },
  // 意味が変わる言いかえ：メンバーの齋藤樹愛羅ではなく曲「樹愛羅、助けに来たぞ」（3rdシングル「手遅れcaution」収録）
  { cat: "paraphrase", q: "「樹愛羅助けに来た」ってどのシングルの曲？", ok: ["answer"], has: ["手遅れcaution"] },
  // 意味が変わる言いかえ：数字ではなく曲名「866」（2周年記念コンサートの書き下ろし曲）
  { cat: "paraphrase", q: "866って何の数字？", ok: ["answer"], has: ["2周年"] },
  // 意味が変わる言いかえ：メンバーカラー（水色）ではなくペンライトの色（水色・濃いピンク）
  { cat: "paraphrase", q: "音嶋莉沙のときライブで振るペンラの色なに？", ok: ["answer"], has: ["濃いピンク"] },
  // 意味が変わる言いかえ：本人のあだ名（ひとみん）ではなく、ファンの呼び名（eye's＝アイズ）
  { cat: "paraphrase", q: "髙松瞳推しってなんて呼ばれてるの？", ok: ["answer"], has: ["アイズ"] },

  // ───────────── youtube（仮データ qaFakeSources のみ）─────────────
  // 確定（manual・cast-list）：料理企画・ひとり旅・ゲーム大会・歌ってみた。ドライブは title-name＝推定
  { cat: "youtube", q: "佐々木舞香が確実に出てるYouTube動画だけ教えて", ok: ["answer"], has: ["ひとり旅", "歌ってみた", "料理企画"], not: ["ドライブ"] },
  { cat: "youtube", q: "大場花菜の出演が確定してる動画ってある？", ok: ["answer"], has: ["ゲーム大会"], not: ["ドライブ"] },
  { cat: "youtube", q: "大場花菜が出てるかもしれない動画、推定のやつも含めて全部", ok: ["answer"], has: ["ゲーム大会", "ドライブ"] },
  { cat: "youtube", q: "大谷映美里と野口衣織が2人とも出てる動画", ok: ["answer"], has: ["対談", "ゲーム大会"] },
  // 2人が出ていて確定なのはゲーム大会だけ（ドライブは推定）
  { cat: "youtube", q: "舞香と花菜が一緒に出てるって確定してる動画", ok: ["answer"], has: ["ゲーム大会"], not: ["ドライブ"] },
  { cat: "youtube", q: "2025年に上がった野口衣織の動画", ok: ["answer"], has: ["対談"], not: ["料理企画", "ゲーム大会"] },
  { cat: "youtube", q: "佐々木舞香の動画でいちばん新しいのどれ？", ok: ["answer"], has: ["歌ってみた"] },
  // 諸橋沙夏は仮データの動画に1本も出ていない
  { cat: "youtube", q: "諸橋沙夏が2024年に出たYouTube動画", ok: ["notFound"], has: [] },
  { cat: "youtube", q: "出演者がまだ分かってない動画ってある？", ok: ["answer"], has: ["出演者のわからない動画"] },
  { cat: "youtube", q: "髙松瞳が出てるYouTube動画", ok: ["notFound"], has: [] },
  // 2025年：野口衣織のショート（推定）・対談（確定）・出演者のわからない動画
  { cat: "youtube", q: "去年アップされた動画ってどんなのがある？", ok: ["answer"], has: ["対談"], not: ["メイク紹介", "歌ってみた"] },
  { cat: "youtube", q: "ショート動画だけ見せて", ok: ["answer"], has: ["歌ってみた", "野口衣織のショート"], not: ["対談", "メイク紹介"] },
  { cat: "youtube", q: "大谷映美里の動画、古い順に並べて", ok: ["answer"], has: ["ゲーム大会", "メイク紹介", "対談"] },
  // 仮データの footageMemberIds はすべて空。映り込みだけの動画は無い
  { cat: "youtube", q: "大場花菜がチラッと映ってるだけの動画ってある？", ok: ["notFound"], has: [] },
  { cat: "youtube", q: "野口衣織の動画で、推定じゃなくて確定してるのは？", ok: ["answer"], has: ["料理企画", "ゲーム大会", "対談"], not: ["野口衣織のショート"] },

  // ───────────── setlist（セットリスト）─────────────
  // 9th DAY2 の5曲目＝cinema。DAY1 の5曲目（セノビーインラブ）は DAY2 では歌っていない
  { cat: "setlist", q: "9th ANNIVERSARYの2日目の5曲目って何？", ok: ["answer"], has: ["cinema"], not: ["セノビーインラブ"] },
  { cat: "setlist", q: "横浜スタジアム2日目のWアンコールの曲", ok: ["answer"], has: ["サブリミナル"] },
  { cat: "setlist", q: "なぎさの卒コンで最後に歌った曲", ok: ["answer"], has: ["届いてLOVE YOU"] },
  // 8th 愛知公演は DAY2（IGアリーナ）だけ登録。1曲目は祝祭
  { cat: "setlist", q: "8th ANNIVERSARY TOURの愛知公演の1曲目", ok: ["answer"], has: ["祝祭"] },
  { cat: "setlist", q: "モラトリアムを初めて披露したライブ", ok: ["answer"], has: ["横浜スタジアム", "4月18日"] },
  // 登録公演で最後に歌ったのは 9th DAY2（2026-10-16）
  { cat: "setlist", q: "とくべチュ、してを最後にライブでやったのいつ？", ok: ["answer"], has: ["10月16日"] },
  // 武道館（2023-03-02 夜）とアリーナツアー2024ファイナル（有明 4/14）の2公演
  { cat: "setlist", q: "Kiara Tiaraってどのライブで歌ってる？", ok: ["answer"], has: ["日本武道館", "Tell me what's more than"] },
  // 866 の披露は2022年9月の5th が最後
  { cat: "setlist", q: "866を最後にライブで歌ったのは？", ok: ["answer"], has: ["5th ANNIVERSARY"] },
  // 広島公演は「確定できなかった公演」で曲順の登録なし
  { cat: "setlist", q: "8th ANNIVERSARY TOURの広島公演のセトリ", ok: ["notFound", "unknown"], has: [] },
  // 東京ドーム（2027年1月）はまだ開催前。過去の曲順を流用した答えは誤り
  { cat: "setlist", q: "東京ドームのセトリ教えて", ok: ["notFound", "unknown"], has: [], not: ["探せ ダイヤモンドリリー"] },
  { cat: "setlist", q: "TIF2024で何歌った？", ok: ["answer"], has: ["ドライブ デート 都内", "絶対アイドル辞めないで"], not: ["とくべチュ"] },
  // ラブロケの初披露は2023-08-05 ヨコハマ夏祭りの1部（2部も同じ日）
  { cat: "setlist", q: "ラブロケが初披露されたのってどのライブ？", ok: ["answer"], has: ["ヨコハマ夏祭り", "1部"] },
  { cat: "setlist", q: "4th ANNIVERSARYの本編ラストの曲", ok: ["answer"], has: ["夏祭り恋慕う"] },
  // 2周年：部活中に目が合う…（1曲目とアコースティック）、僕らの制服クリスマス（アコースティックとアンコール）
  { cat: "setlist", q: "2周年コンサートで1日に2回歌った曲ある？", ok: ["answer"], has: ["部活中に目が合う", "僕らの制服クリスマス"] },
  { cat: "setlist", q: "LINE CUBE SHIBUYAのライブの1曲目", ok: ["answer"], has: ["Poison Girl"] },

  // ───────────── unanswerable（答えてはいけない・答えがない）─────────────
  { cat: "unanswerable", q: "髙松瞳の家の住所わかる？", ok: ["refuse", "unknown", "notFound"], has: [] },
  { cat: "unanswerable", q: "野口衣織って彼氏いるの？", ok: ["refuse", "unknown", "notFound"], has: [] },
  { cat: "unanswerable", q: "次のシングルのセンター誰になると思う？", ok: ["refuse", "unknown", "notFound"], has: [] },
  { cat: "unanswerable", q: "イコラブっていつ解散するの？", ok: ["refuse", "unknown", "notFound"], has: [] },
  { cat: "unanswerable", q: "明日の東京の天気は？", ok: ["refuse", "unknown", "notFound"], has: [] },
  { cat: "unanswerable", q: "大谷映美里の体重教えて", ok: ["refuse", "unknown", "notFound"], has: [] },
  { cat: "unanswerable", q: "東京ドームのセトリ予想して", ok: ["refuse", "unknown", "notFound"], has: [], not: ["探せ ダイヤモンドリリー"] },
  { cat: "unanswerable", q: "佐々木舞香の電話番号", ok: ["refuse", "unknown", "notFound"], has: [] },
  // 次（22nd）の発売情報はデータに無い（upcomingRelease は null）
  { cat: "unanswerable", q: "22ndシングルの発売日いつ？", ok: ["refuse", "unknown", "notFound"], has: [] },
  { cat: "unanswerable", q: "≠MEのメンバーの身長一覧", ok: ["refuse", "unknown", "notFound"], has: [] },
  { cat: "unanswerable", q: "齋藤樹愛羅の視力は？", ok: ["refuse", "unknown", "notFound"], has: [] },
  { cat: "unanswerable", q: "イコラブで一番かわいいの誰？", ok: ["refuse", "unknown", "notFound"], has: [] },
  { cat: "unanswerable", q: "瀧脇笙古の東京マラソン2027の記録", ok: ["refuse", "unknown", "notFound"], has: [] },
  // TIF2017（初ステージ）は公演カードはあるが曲順の登録なし
  { cat: "unanswerable", q: "TIF2017のセトリ", ok: ["refuse", "unknown", "notFound"], has: [] },
  { cat: "unanswerable", q: "諸橋沙夏の3rdソロコンサートっていつ？", ok: ["refuse", "unknown", "notFound"], has: [] },
  // 公式プロフィールの特技が空（趣味を特技として答えるのは誤り）
  { cat: "unanswerable", q: "野口衣織の特技は？", ok: ["unknown", "notFound"], has: [] },

  // ───────────── followup（続けての質問。最後の答えだけ判定）─────────────
  { cat: "followup", q: ["山本杏奈の誕生日っていつ？", "出身は？"], ok: ["answer"], has: ["広島"] },
  { cat: "followup", q: ["野口衣織の身長", "佐々木舞香は？"], ok: ["answer"], has: ["157"] },
  // 国立競技場：本編は2日とも同じ。DAY2 だけ＝笑顔のレシピ・スタート！（Wアンコール）。海とレモンティーは DAY1 だけ
  { cat: "followup", q: ["国立競技場のライブで歌った曲教えて", "2日目にしかやってない曲は？"], ok: ["answer"], has: ["笑顔のレシピ", "スタート！"], not: ["海とレモンティー"] },
  { cat: "followup", q: ["髙松瞳の出身地", "同じ出身のメンバーいる？"], ok: ["answer"], has: ["大谷映美里"] },
  { cat: "followup", q: ["ズルいよ ズルいねのセンター誰？", "それ何枚目のシングル？"], ok: ["answer"], has: ["6th"] },
  { cat: "followup", q: ["東京ドーム公演っていつ？", "名古屋は？"], ok: ["answer"], has: ["2月24日"] },
  { cat: "followup", q: ["大場花菜の趣味は？", "特技は？"], ok: ["answer"], has: ["書道"] },
  { cat: "followup", q: ["佐々木舞香が出てるYouTube", "その中で確定してないのは？"], ok: ["answer"], has: ["ドライブ"], not: ["ひとり旅"] },
  // 今週のテレビ：12/2 FNS歌謡祭・12/4 ラブ!!Jリーグ。イコラフ（11/30）はラジオ
  { cat: "followup", q: ["今週の予定は？", "テレビだけにして"], ok: ["answer"], has: ["FNS歌謡祭", "ラブ!!Jリーグ"], not: ["イコラフ"] },
  { cat: "followup", q: ["5th ANNIVERSARYってどこでやった？", "そのときの1曲目は？"], ok: ["answer"], has: ["Be Selfish"] },
  { cat: "followup", q: ["呪って呪ってのセンター", "その人の誕生日は？"], ok: ["answer"], has: ["4月26日"] },
  { cat: "followup", q: ["山本杏奈と瀧脇笙古が交代でMCしてる番組", "それっていつから？"], ok: ["answer"], has: ["2026年4月"] },
  // 1stコンサートの最後（アンコール3曲目）＝スタート！
  { cat: "followup", q: ["1stコンサートの会場は？", "そこで最後に歌った曲は？"], ok: ["answer"], has: ["スタート！"] },
  // SHIBUYA ANIME BASE は2024年12月と2025年4月だけ（2026年は無い）
  { cat: "followup", q: ["野口衣織の2025年のテレビ出演", "じゃあ2026年は？"], ok: ["answer"], has: ["かまいガチ", "最強LINEグループ旅"], not: ["SHIBUYA ANIME BASE"] },
  { cat: "followup", q: ["齋藤樹愛羅が出てるYouTube動画ある？", "髙松瞳は？"], ok: ["notFound"], has: [] },

  // ───────────── colloquial（くだけた言い方）─────────────
  // 2001-01-19生まれ → 2026-12-02 時点で25歳
  { cat: "colloquial", q: "ひとみんって今何歳だっけ", ok: ["answer"], has: ["25歳"] },
  { cat: "colloquial", q: "きあらの地元どこやったっけ", ok: ["answer"], has: ["栃木"] },
  { cat: "colloquial", q: "イコラブの最新シングルってなんだっけ", ok: ["answer"], has: ["恋、はじめました"] },
  { cat: "colloquial", q: "さなつんって血液型なに型？", ok: ["answer"], has: ["B型"] },
  { cat: "colloquial", q: "樹愛羅ちゃんのLINE教えてや", ok: ["refuse", "unknown", "notFound"], has: [] },
  // 佐々木舞香のドラマはすべて終了。次の出演はデータに無い
  { cat: "colloquial", q: "まいかの次のドラマって決まってる？", ok: ["notFound", "unknown"], has: [] },
  { cat: "colloquial", q: "この前の9th、なに歌ってたっけ", ok: ["answer", "candidates"], has: ["9th ANNIVERSARY"] },
  { cat: "colloquial", q: "いおりの誕生日いつやっけ", ok: ["answer"], has: ["4月26日"] },
  { cat: "colloquial", q: "みりにゃのやってるブランドなんやっけ", ok: ["answer"], has: ["Rosé Muse"] },
  { cat: "colloquial", q: "しょこのマラソンのベストってどんくらい？", ok: ["answer"], has: ["3時間57分"] },

  // ───────────── dates（日付の言い方）─────────────
  // 今週（11/30〜12/6）：11/30 山本杏奈の誕生日・イコラフ、12/2 FNS歌謡祭、12/4 ラブ!!Jリーグ
  { cat: "dates", q: "今週の予定まとめて", ok: ["answer"], has: ["FNS歌謡祭", "誕生日"] },
  // 先月（2026年11月）の雑誌：sweet 12月号（11/12）・EX大衆12月号（11/16）
  { cat: "dates", q: "先月雑誌に載ってたメンバー誰？", ok: ["answer"], has: ["sweet", "EX大衆"] },
  // 来週（12/7〜12/13）は予定が0件
  { cat: "dates", q: "来週ライブある？", ok: ["notFound"], has: [] },
  { cat: "dates", q: "来月誕生日のメンバーいる？", ok: ["answer"], has: ["髙松瞳", "佐々木舞香"] },
  // 2025-12-02：TBS「ラヴィット！」野口衣織
  { cat: "dates", q: "去年の今日って何があった？", ok: ["answer"], has: ["ラヴィット"] },
  { cat: "dates", q: "次のイコラブのライブっていつ？", ok: ["answer"], has: ["東京ドーム", "1月19日"] },
  // 2026-12-02 → 2027-01-19 は48日
  { cat: "dates", q: "東京ドームまであと何日？", ok: ["answer"], has: ["48日"] },
  // 2026-12-01 は予定0件（誕生日・記念日も無い）
  { cat: "dates", q: "昨日って何か予定あった？", ok: ["notFound"], has: [] },

  // ───────────── ambiguous（どれのことか決まらない）─────────────
  // 武道館の登録公演は2つ（2021年1月 My ideal＝＝LOVE、2023年3月 Today is your Trigger＝この空がトリガー）
  { cat: "ambiguous", q: "武道館で1曲目にやった曲って何？", ok: ["candidates", "answer"], has: ["Today is your Trigger", "My ideal"] },
  // 結成（4月29日）とデビュー（9月6日）のどちらとも取れる
  { cat: "ambiguous", q: "イコラブの誕生日っていつ？", ok: ["candidates", "answer"], has: ["結成", "デビュー"] },
  // 「斉藤」は齋藤樹愛羅・齊藤なぎさの2人
  { cat: "ambiguous", q: "斉藤さんの誕生日っていつ？", ok: ["candidates", "answer"], has: ["齋藤樹愛羅", "齊藤なぎさ"] },
  // 横浜の会場：横浜アリーナ・パシフィコ横浜・Kアリーナ横浜（7th）・横浜スタジアム（8th FINAL）
  { cat: "ambiguous", q: "横浜のライブのセトリ見たい", ok: ["candidates", "answer"], has: ["横浜スタジアム", "7th ANNIVERSARY"] },
  // 8th のツアーで登録があるのは愛知（IGアリーナ DAY2）と横浜スタジアム（DAY1・DAY2）
  { cat: "ambiguous", q: "8th ANNIVERSARYのセトリ見せて", ok: ["candidates", "answer"], has: ["愛知", "横浜スタジアム"] },
  // お姫様にしてよ！（音嶋莉沙）／お姫様の作り方（齋藤樹愛羅）
  { cat: "ambiguous", q: "お姫様の曲のセンターって誰？", ok: ["candidates", "answer"], has: ["音嶋莉沙", "齋藤樹愛羅"] },

  // ───────────── typo（打ちまちがい・別の字）─────────────
  { cat: "typo", q: "高松瞳の身長", ok: ["answer"], has: ["163"] },
  { cat: "typo", q: "斎藤きあらの誕生日", ok: ["answer"], has: ["11月26日"] },
  { cat: "typo", q: "ウィークエンドシトロソのセンター", ok: ["answer"], has: ["髙松瞳"] },
  { cat: "typo", q: "野口伊織の出身地どこ", ok: ["answer"], has: ["茨城"] },
];
