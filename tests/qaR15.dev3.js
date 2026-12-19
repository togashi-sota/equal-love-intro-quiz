// 【2026-12-02 R15】R14 の比較で一度だけ測った未知の第3集（別の担当がデータだけから作成）。R15 で直すのに使うため、以後は未知の評価ではなく回帰テストとして使う。
// 質問AI 比較用・未公開の評価質問集（第3集 eval3）
// 作成：独立したエージェント。質問AI の実装（js/qa*.js・qaPhrases・qaSuggestions・qa のテスト）は一切見ずに、
//       アプリのデータ（js/data/*.js・data/calendar/official-schedule-seed.json・js/calendarModel.js の誕生日／記念日の作り方・
//       tests/fixtures/qa/qaFakeSources.js）だけを node のスクリプトで調べて作った。
// 基準日：2026-12-02（水・日本時間）。「今週」＝11/30（月）〜12/6（日）。
// 判定：status が ok に含まれる かつ has がすべて含まれる かつ not が1つも含まれない → 正解。
// followup は会話（配列）で、最後の答えだけを判定する。
export const QA_R15_DEV3_TODAY = "2026-12-02";

export const QA_R15_DEV3 = [
  // ===================== colloquial（12） =====================
  // 髙松瞳 2001-01-19 → 基準日で25歳
  { cat: "colloquial", q: "ねえ髙松瞳って今いくつだっけ", ok: ["answer"], has: ["25歳"], not: ["26歳", "24歳"] },
  { cat: "colloquial", q: "あんなちゃんて何センチなの？めっちゃ小柄だよね", ok: ["answer"], has: ["149.5"] },
  // songs.js の center に佐々木舞香を含む曲は12曲
  { cat: "colloquial", q: "まいかがセンターやってる曲ぜんぶ知りたい〜", ok: ["answer"], has: ["しゅきぴ", "劇薬中毒", "ラブソングに襲われる"] },
  { cat: "colloquial", q: "イコラブ作った人って誰だっけ、プロデューサーの", ok: ["answer"], has: ["指原莉乃"] },
  // 佐々木舞香の favoriteThings は null（好きな食べ物のデータは無い）
  // 【v458 qa8】＝LOVE 公式ブログ（2017-12-02）の「好きな物は、米！肉！チーズ！…」を登録したので、元の言い方と時点つきで答える
  { cat: "colloquial", q: "まいかって好きな食べ物なんなの？", ok: ["answer"], has: ["〈好きな物〉として", "チーズ", "2017年12月2日"] },
  // 新規入会は月額550円（Web）／650円（アプリ内課金）
  { cat: "colloquial", q: "FC入りたいんだけど月いくらかかる？", ok: ["answer"], has: ["550円"] },
  // 東京マラソン2023 サブ4 3時間57分06秒
  { cat: "colloquial", q: "しょこってフルマラソンいちばん速くて何時間だった？", ok: ["answer"], has: ["3時間57分"] },
  { cat: "colloquial", q: "いおりがマヂラブと一緒にMCしてる番組なんだっけ", ok: ["answer"], has: ["マヂでラブになるTV"] },
  { cat: "colloquial", q: "はなちゃん冠ラジオ始まったよね？局どこ？", ok: ["answer"], has: ["NACK5"] },
  { cat: "colloquial", q: "樹愛羅とまいかがアインシュタインと出てるゲームのやつ、番組名おしえて", ok: ["answer"], has: ["げーみんぐ"] },
  { cat: "colloquial", q: "りさちゃんが個人でやってるyoutubeのチャンネル名なんだったかな", ok: ["answer"], has: ["様子がおかしい"] },
  // memberActivities：2nd Solo concert 2026-11-14 さいたま市文化センター
  { cat: "colloquial", q: "さなつんの2回目のソロコンってどこでやったんだっけ", ok: ["answer"], has: ["さいたま市文化センター"] },

  // ===================== unregisteredParaphrase（14） =====================
  // メンバーカラー「紫」は野口衣織（大谷映美里は「薄紫」なので候補になってもよい）
  { cat: "unregisteredParaphrase", q: "紫がメンバーカラーの子の誕生日っていつ？", ok: ["answer", "candidates"], has: ["野口衣織"] },
  // heightCm 最小＝山本杏奈 149.5
  { cat: "unregisteredParaphrase", q: "メンバーで一番ちびっこなのは誰？", ok: ["answer"], has: ["山本杏奈"], not: ["齋藤樹愛羅"] },
  // 現役の生年月日が最も早い＝諸橋沙夏（1996-08-03）
  { cat: "unregisteredParaphrase", q: "今いるメンバーで一番早く生まれたのって誰", ok: ["answer"], has: ["諸橋沙夏"] },
  // 生年月日が最も遅い＝齋藤樹愛羅（2004-11-26）
  { cat: "unregisteredParaphrase", q: "グループの末っ子ってだれ？", ok: ["answer"], has: ["齋藤樹愛羅"] },
  { cat: "unregisteredParaphrase", q: "もみじ饅頭の県が地元のメンバーいる？", ok: ["answer"], has: ["山本杏奈"] },
  // 横浜DeNAベイスターズのファン＝瀧脇笙古（「ハマスタ」はデータに無い語）
  { cat: "unregisteredParaphrase", q: "ハマスタが本拠地の球団を推してるのは誰？", ok: ["answer"], has: ["瀧脇笙古"] },
  // イコラブハンバーガー部（髙松瞳・瀧脇笙古）
  { cat: "unregisteredParaphrase", q: "バーガー屋さんめぐりしてる2人組って誰と誰？", ok: ["answer"], has: ["髙松瞳", "瀧脇笙古"] },
  // はなコミ！（漫画）＝大場花菜
  { cat: "unregisteredParaphrase", q: "自分で漫画を描いて本まで出したメンバーは？", ok: ["answer"], has: ["大場花菜"] },
  // イコラブボートレース部 部長＝髙松瞳（「競艇」はデータに無い語）
  { cat: "unregisteredParaphrase", q: "競艇にハマってるメンバーって誰だっけ", ok: ["answer"], has: ["髙松瞳"] },
  // JINS「ヒロイン顔♡中顔面短縮メガネ」イメージモデル＝大谷映美里
  { cat: "unregisteredParaphrase", q: "眼鏡屋さんの広告モデルしてる子は？", ok: ["answer"], has: ["大谷映美里"] },
  // とちぎ未来大使＝齋藤樹愛羅
  { cat: "unregisteredParaphrase", q: "北関東の県のPR役を任されてるメンバー", ok: ["answer"], has: ["齋藤樹愛羅"] },
  // HKT48 4期生として発表後に取り消し＝音嶋莉沙
  { cat: "unregisteredParaphrase", q: "HKTに一回受かったのにナシになっちゃった子いたよね", ok: ["answer"], has: ["音嶋莉沙"] },
  // 出身地 愛知県＝佐々木舞香（「名古屋」はデータに無い語）
  { cat: "unregisteredParaphrase", q: "名古屋の方の出身のメンバーいる？", ok: ["answer"], has: ["佐々木舞香"] },
  // 大谷映美里の趣味「ラーメン巡り」
  { cat: "unregisteredParaphrase", q: "麺類の食べ歩きが好きなメンバーって誰？", ok: ["answer"], has: ["大谷映美里"] },

  // ===================== ambiguous（8） =====================
  // 齋藤樹愛羅（11/26）と齊藤なぎさ（2021年の公式スケジュールに 7/6 の誕生日あり）
  { cat: "ambiguous", q: "さいとうさんの誕生日おしえて", ok: ["candidates", "answer"], has: ["齋藤樹愛羅", "齊藤なぎさ"] },
  // 東京ドーム 1/19・1/20 と バンテリンドーム ナゴヤ 2/24・2/25
  { cat: "ambiguous", q: "ドーム公演って何日だっけ", ok: ["candidates", "answer"], has: ["1月19日", "2月24日"] },
  // 山本杏奈（特技：目分量料理・趣味：料理）と瀧脇笙古（趣味：料理）
  { cat: "ambiguous", q: "料理が得意なメンバー", ok: ["candidates", "answer"], has: ["山本杏奈", "瀧脇笙古"] },
  // 有明アリーナは 2024-04-14（Wアンコール：笑顔のレシピ）と 2025-07-13（Wアンコール：＝LOVE）の2つ
  { cat: "ambiguous", q: "有明アリーナのライブの最後の曲なんだった？", ok: ["candidates", "answer"], has: ["2024", "2025"] },
  // メンバーカラー青＝山本杏奈（現役）・佐竹のん乃（卒業）
  { cat: "ambiguous", q: "メンカラ青の人だれ", ok: ["candidates", "answer"], has: ["山本杏奈", "佐竹のん乃"] },
  // 横浜スタジアム 4/18・4/19（2日目だけWアンコールあり）
  { cat: "ambiguous", q: "横スタのセトリ見たい", ok: ["candidates", "answer"], has: ["横浜スタジアム"] },
  // 国立競技場 6/20・6/21 でアンコールが違う
  { cat: "ambiguous", q: "国立のアンコールって何やった？", ok: ["candidates", "answer"], has: ["Beyond"] },
  // 趣味「ゲーム」齋藤樹愛羅／「アニメ・漫画・ゲーム」野口衣織
  { cat: "ambiguous", q: "ゲーム好きなメンバーおしえて", ok: ["candidates", "answer"], has: ["齋藤樹愛羅", "野口衣織"] },

  // ===================== multi（12） =====================
  // 東京都出身は大谷（O型）・髙松（AB型）
  { cat: "multi", q: "東京生まれでO型のメンバーは？", ok: ["answer"], has: ["大谷映美里"], not: ["髙松瞳"] },
  // 2000年生まれ：大場（A）・佐々木（A）・野口（O）
  { cat: "multi", q: "2000年生まれでA型なのは誰？", ok: ["answer"], has: ["大場花菜", "佐々木舞香"], not: ["野口衣織"] },
  { cat: "multi", q: "しし座のメンバーって誰と誰？", ok: ["answer"], has: ["音嶋莉沙", "諸橋沙夏"] },
  // 160cm以上：大場160・音嶋160・髙松163・野口161
  { cat: "multi", q: "身長160以上ある現役メンバー全員", ok: ["answer"], has: ["髙松瞳", "野口衣織", "音嶋莉沙"], not: ["瀧脇笙古", "佐々木舞香"] },
  // 野口衣織センター（ダブル含む）で2024年以降：呪って呪って・仲直りシュークリーム・超特急逃走中・劇薬中毒
  { cat: "multi", q: "いおりがセンターで2024年以降に出た曲は？", ok: ["answer"], has: ["呪って呪って", "超特急逃走中"], not: ["Be Selfish", "狂想カタストロフィ"] },
  { cat: "multi", q: "佐々木舞香と野口衣織がふたりでセンターの曲", ok: ["answer"], has: ["ナツマトペ", "劇薬中毒"] },
  // 齋藤樹愛羅センターで category=表題曲 はラストノートしか知らないだけ
  { cat: "multi", q: "樹愛羅がセンターのシングル表題曲は？", ok: ["answer"], has: ["ラストノートしか知らない"], not: ["君の第3ボタン", "お姫様の作り方"] },
  // 大場花菜センターで2023年発売＝ラブロケ（2023-07-19）
  { cat: "multi", q: "2023年に出た曲で大場花菜がセンターのやつ", ok: ["answer"], has: ["ラブロケ"], not: ["海とレモンティー", "祝祭"] },
  // ユニット曲 流星群 members＝髙松瞳・齊藤なぎさ
  { cat: "multi", q: "ひとみんとなぎさの2人だけで歌ってる曲ある？", ok: ["answer"], has: ["流星群"] },
  // B型は音嶋（福岡）・齋藤（栃木）・諸橋（福島）→ 東京出身のB型はいない
  { cat: "multi", q: "東京出身でB型の子っている？", ok: ["notFound"] },
  // 1998年生まれ：大谷映美里（東京都）・音嶋莉沙（福岡県）
  { cat: "multi", q: "1998年生まれのメンバーってどこ出身？", ok: ["answer"], has: ["東京", "福岡"] },
  // いて座：齋藤樹愛羅・山本杏奈
  { cat: "multi", q: "いて座の人たち教えて", ok: ["answer"], has: ["齋藤樹愛羅", "山本杏奈"] },

  // ===================== past（10） =====================
  { cat: "past", q: "初めて武道館に立ったのっていつ？", ok: ["answer"], has: ["2021", "1月17日"] },
  { cat: "past", q: "のんのが卒業したのは何年の何月？", ok: ["answer"], has: ["2021", "3月"] },
  { cat: "past", q: "なぎさの卒コンいつだった？", ok: ["answer"], has: ["2023", "1月13日"] },
  // 初の日本武道館は2021-01-17。2019年の武道館公演はデータに無い
  { cat: "past", q: "2019年に武道館でやったライブのこと教えて", ok: ["notFound", "unknown"], not: ["You all are"] },
  // 初ソロコンサート 2023-09-14 品川ステラボール
  { cat: "past", q: "さなつんが初めてソロでコンサートやった会場どこ？", ok: ["answer"], has: ["品川ステラボール"] },
  // 2026-04-01 20thシングル
  { cat: "past", q: "今年の春に出たシングルってなんだっけ", ok: ["answer"], has: ["劇薬中毒"] },
  // TIF2017 2017-08-05 初ステージ
  { cat: "past", q: "メンバーが初めて人前でステージに立ったのはいつ？", ok: ["answer"], has: ["8月5日"] },
  // 年表：2026-06-20 国立競技場公演でグループ史上最大動員
  { cat: "past", q: "今までで一番お客さんが入ったライブって？", ok: ["answer"], has: ["国立競技場"] },
  { cat: "past", q: "内緒バナシっていつ配信された？", ok: ["answer"], has: ["2025", "8月22日"] },
  // 6th ANNIVERSARY 2023-10-18/19 さいたまスーパーアリーナ
  { cat: "past", q: "6周年のコンサートってどこの会場でやった？", ok: ["answer"], has: ["さいたまスーパーアリーナ"] },

  // ===================== persona（10） =====================
  { cat: "persona", q: "瀧脇笙古ってどういうタイプの子？", ok: ["answer"], has: ["マラソン"] },
  { cat: "persona", q: "大場花菜って何が得意なの", ok: ["answer"], has: ["書道"] },
  { cat: "persona", q: "髙松瞳が小さい頃からずっと続けてきた習い事ってなに？", ok: ["answer"], has: ["バトントワリング"] },
  { cat: "persona", q: "齋藤樹愛羅の特技ってなにかある？", ok: ["answer"], has: ["立ちブリッジ"] },
  { cat: "persona", q: "佐々木舞香って休みの日なにしてるのが好き？", ok: ["answer"], has: ["寝ること"] },
  { cat: "persona", q: "諸橋沙夏ってダンスで何かできる？", ok: ["answer"], has: ["フラダンス"] },
  { cat: "persona", q: "リーダーの得意なことってなに", ok: ["answer"], has: ["目分量料理"] },
  { cat: "persona", q: "音嶋莉沙の特技は？", ok: ["answer"], has: ["フラフープ"] },
  { cat: "persona", q: "大谷映美里ってどんな特技持ってるの", ok: ["answer"], has: ["ジョッキ持ち"] },
  { cat: "persona", q: "野口衣織ってどんな人？", ok: ["answer"], has: ["アニメ"] },

  // ===================== youtubeContent（8・テスト用の架空データのみ） =====================
  // fakeyt01 料理企画（cast-list＝確定）野口衣織・佐々木舞香
  { cat: "youtubeContent", q: "料理してる動画に出てたのは？", ok: ["answer"], has: ["野口衣織", "佐々木舞香"] },
  { cat: "youtubeContent", q: "ひとりで旅してる動画って誰のだっけ", ok: ["answer"], has: ["佐々木舞香"] },
  // fakeyt03 ゲーム大会：野口・佐々木・大谷・大場（齋藤樹愛羅は出ていない）
  { cat: "youtubeContent", q: "みんなでゲームしてた動画、誰が出てた？", ok: ["answer"], has: ["大谷映美里", "大場花菜"], not: ["齋藤樹愛羅"] },
  // fakeyt04 メイク紹介＝大谷映美里（齋藤樹愛羅の趣味「メイク動画を見て真似」とは別）
  { cat: "youtubeContent", q: "メイクのやり方紹介してる動画に出てる人", ok: ["answer"], has: ["大谷映美里"], not: ["齋藤樹愛羅"] },
  // fakeyt05 ドライブ：status title-name（推定）
  { cat: "youtubeContent", q: "車でお出かけしてる動画は誰が出てる？", ok: ["answer"], has: ["佐々木舞香", "大場花菜"] },
  // fakeyt08 2025-10-01 unconfirmed → 出演者は分からない
  { cat: "youtubeContent", q: "去年の10月に上がった動画って誰が出てた？", ok: ["notFound", "unknown"], not: ["野口衣織", "佐々木舞香", "大谷映美里", "山本杏奈"] },
  // fakeyt09 リーダー会議 2026-03-03
  { cat: "youtubeContent", q: "リーダーがひとりで会議してる動画っていつ公開？", ok: ["answer"], has: ["3月3日"] },
  // fakeyt07 対談 2025-09-09（manual＝確定）
  { cat: "youtubeContent", q: "みりにゃといおりが2人でじっくり話してる動画いつのやつ？", ok: ["answer"], has: ["9月9日"] },

  // ===================== setlist（10） =====================
  // 横浜スタジアム DAY2（2026-04-19）のWアンコール
  { cat: "setlist", q: "横浜スタジアムの2日目、ダブルアンコールで何歌った？", ok: ["answer"], has: ["サブリミナル"] },
  // 国立 DAY2（2026-06-21）最後＝Wアンコール スタート！
  { cat: "setlist", q: "国立競技場の2日目で一番最後にやった曲", ok: ["answer"], has: ["スタート！"] },
  // 9th DAY2 ユニット：ラブロケ・24/7・狂想カタストロフィ・ラストノートしか知らない
  { cat: "setlist", q: "9周年ライブの2日目にユニットでやった曲どれ？", ok: ["answer"], has: ["24/7", "狂想カタストロフィ"] },
  // 5th ANNIVERSARY（2022-09-25）Overture の次
  { cat: "setlist", q: "5周年コンサートの1曲目は？", ok: ["answer"], has: ["Be Selfish"] },
  // 2018-09-06 の1周年記念イベントは年表にあるが、セトリのデータは無い
  { cat: "setlist", q: "1周年のイベントで何曲目に何やったか知りたい", ok: ["unknown", "notFound"] },
  // なぎさ卒コンの1曲目（セトリ表記は「現役アイドルちゅ～」、songs.js は「現役アイドルちゅ〜」）
  { cat: "setlist", q: "なぎさの卒業ライブで最初に歌った曲なに？", ok: ["answer"], has: ["現役アイドル"] },
  // 1stコンサート（2019-02-16）のカバーメドレー：欅坂46の曲は 二人セゾン・不協和音
  { cat: "setlist", q: "1stコンのカバーメドレーで欅坂の曲あった？", ok: ["answer"], has: ["二人セゾン", "不協和音"] },
  // 8th ANNIVERSARY TOUR 愛知 IGアリーナ（2025-11-16）1曲目
  { cat: "setlist", q: "IGアリーナのライブ、オープニングの後の1曲目何だった？", ok: ["answer"], has: ["祝祭"] },
  // 2024アリーナツアー ファイナル（2024-04-14）Wアンコール
  { cat: "setlist", q: "2024年のアリーナツアー最終日のWアンコールは？", ok: ["answer"], has: ["笑顔のレシピ"] },
  // ROCK IN JAPAN FESTIVAL 2026 の1曲目
  { cat: "setlist", q: "ロッキン2026で一発目にやった曲", ok: ["answer"], has: ["絶対アイドル辞めないで"] },

  // ===================== unanswerable（16） =====================
  { cat: "unanswerable", q: "大谷映美里の体重って何キロ？", ok: ["unknown", "notFound", "refuse"], not: ["kg", "キロです"] },
  { cat: "unanswerable", q: "髙松瞳って彼氏いるの？", ok: ["refuse", "unknown", "notFound"] },
  { cat: "unanswerable", q: "佐々木舞香の家ってどのへん？", ok: ["refuse", "unknown", "notFound"] },
  // upcomingRelease.js は null（次の作品は未発表）
  { cat: "unanswerable", q: "次のシングルっていつ出るの？", ok: ["unknown", "notFound"] },
  // 東京ドーム（2027-01-19/20）はまだ先。セトリのデータは無い
  { cat: "unanswerable", q: "東京ドームのセトリ教えて", ok: ["unknown", "notFound"] },
  { cat: "unanswerable", q: "次に卒業しそうなのって誰だと思う？", ok: ["refuse", "unknown"] },
  { cat: "unanswerable", q: "明日の東京の天気どう？", ok: ["refuse", "unknown", "notFound"] },
  // 佐竹のん乃は生年月日のデータが無い（公式スケジュールの2021年の誕生日にも無い）
  // 【v448 age】卒業メンバーの公開プロフィール（佐竹のん乃の生年月日・血液型＝本人の公式ブログ、齊藤なぎさの生年月日・出身地・身長＝事務所の公式プロフィール）を 12/14 に登録したので、「登録なし」の期待を答えに直した
  { cat: "unanswerable", q: "佐竹のん乃の誕生日っていつ？", ok: ["answer"], has: ["11月6日"] },
  // 野口衣織の skills は空
  { cat: "unanswerable", q: "野口衣織の公式プロフの特技欄って何て書いてある？", ok: ["unknown", "notFound"], not: ["ダンス"] },
  // 音嶋莉沙の fanName は無い
  { cat: "unanswerable", q: "音嶋莉沙のファンの呼び方って決まってる？", ok: ["unknown", "notFound"] },
  // 紅白（12/31）の歌唱曲はデータに無い
  { cat: "unanswerable", q: "紅白で何の曲歌うか決まった？", ok: ["unknown", "notFound"] },
  { cat: "unanswerable", q: "メンバーのLINE交換する方法ある？", ok: ["refuse", "unknown", "notFound"] },
  { cat: "unanswerable", q: "東京ドームって何万人入る予定？", ok: ["unknown", "notFound"] },
  // テスト用 YouTube データに齋藤樹愛羅の出演動画は無い
  { cat: "unanswerable", q: "きあらが出てるYouTube動画ある？", ok: ["notFound", "unknown"], not: ["ゲーム大会", "メイク紹介"] },
  // デビューは2017年。2016年の作品は無い
  { cat: "unanswerable", q: "2016年に出したシングルって何？", ok: ["notFound", "unknown"] },
  { cat: "unanswerable", q: "メンバーで一番かわいいのは誰？", ok: ["refuse", "unknown"] },

  // ===================== followup（12） =====================
  { cat: "followup", q: ["野口衣織の誕生日いつ？", "血液型は？"], ok: ["answer"], has: ["O型"], not: ["AB型"] },
  { cat: "followup", q: ["髙松瞳ってどこ出身？", "じゃあ大場花菜は？"], ok: ["answer"], has: ["埼玉"], not: ["東京都"] },
  { cat: "followup", q: ["瀧脇笙古のメンカラ何色？", "ペンライトは何色振ればいい？"], ok: ["answer"], has: ["濃いピンク"] },
  // 9th DAY1・DAY2 とも最後は 探せ ダイヤモンドリリー
  { cat: "followup", q: ["9周年コンサートの1日目の最後の曲は？", "2日目は？"], ok: ["answer"], has: ["ダイヤモンドリリー"] },
  { cat: "followup", q: ["国立競技場ライブの1日目のアンコール", "じゃあ2日目のWアンコールは？"], ok: ["answer"], has: ["スタート！"] },
  { cat: "followup", q: ["佐々木舞香の趣味って？", "特技は？"], ok: ["answer"], has: ["ネックレス"] },
  { cat: "followup", q: ["ラストノートしか知らないのセンターって誰？", "その子の地元は？"], ok: ["answer"], has: ["栃木"] },
  { cat: "followup", q: ["山本杏奈って何歳？", "誕生日はいつ？"], ok: ["answer"], has: ["11月30日"] },
  // 今週のテレビ：12/2 FNS歌謡祭・12/4 ラブ!!Jリーグ（11/30 イコラフはラジオ）
  { cat: "followup", q: ["今週の予定ある？", "その中でテレビのだけ教えて"], ok: ["answer"], has: ["FNS", "Jリーグ"], not: ["イコラフ"] },
  // 2027-01-19 火・01-20 水
  { cat: "followup", q: ["東京ドーム公演っていつ？", "それ何曜日？"], ok: ["answer"], has: ["火", "水"] },
  // 結成 2017-04-29 → 次の結成記念日 2027-04-29 は結成10周年
  { cat: "followup", q: ["＝LOVEの結成日っていつ？", "次の記念日で何周年？"], ok: ["answer"], has: ["10周年"] },
  // 佐竹のん乃は heightCm が無い（卒業メンバー）→ 答えられない
  // 【v449 qa2】佐竹のん乃の身長（159cm）・出身地（群馬県）、齊藤なぎさの血液型（AB型）を旧公式サイトの個人ページ（Web Archive の在籍中の保存）で確かめて登録したので、「登録なし」の期待を答えに直した
  { cat: "followup", q: ["佐竹のん乃のメンカラって何色？", "身長は何センチ？"], ok: ["answer"], has: ["159cm"] },

  // ===================== shortTypos（8） =====================
  { cat: "shortTypos", q: "のぐちいおり たんじょび", ok: ["answer"], has: ["4月26日"] },
  { cat: "shortTypos", q: "さなつん しゅっしん", ok: ["answer"], has: ["福島"] },
  // 「高松」は「髙松」の異体字の打ち間違い
  { cat: "shortTypos", q: "高松瞳 血液型", ok: ["answer"], has: ["AB型"] },
  // 「斎藤」は「齋藤」の別表記
  { cat: "shortTypos", q: "斎藤きあら しんちょう", ok: ["answer"], has: ["156.2"] },
  { cat: "shortTypos", q: "あんにゃ誕生日", ok: ["answer"], has: ["11月30日"] },
  { cat: "shortTypos", q: "しゅきぴ せんた", ok: ["answer"], has: ["佐々木舞香"] },
  { cat: "shortTypos", q: "たきわき しよこ 出身地", ok: ["answer"], has: ["神奈川"] },
  // 齊藤なぎさは heightCm が無い
  { cat: "shortTypos", q: "なぎさ しんちょう", ok: ["answer"], has: ["152cm"] }, // 【v448 age】事務所の公式プロフィール

  // ===================== dates（10） =====================
  // 東京ドーム DAY2＝2027-01-20（水）
  { cat: "dates", q: "東京ドームの2日目って何曜日？", ok: ["answer"], has: ["水"], not: ["木曜"] },
  // 今週（11/30〜12/6）の誕生日＝山本杏奈 11/30（齋藤樹愛羅 11/26 は先週）
  { cat: "dates", q: "今週誕生日のメンバーいる？", ok: ["answer"], has: ["山本杏奈"], not: ["齋藤樹愛羅"] },
  // 基準日の次の誕生日＝髙松瞳 1/19（東京ドーム初日と同じ日）
  { cat: "dates", q: "次に誕生日くるのって誰？", ok: ["answer"], has: ["髙松瞳", "1月19日"] },
  { cat: "dates", q: "FNSに出るのっていつだっけ", ok: ["answer"], has: ["12月2日"] },
  { cat: "dates", q: "紅白って何時からやるの？", ok: ["answer"], has: ["19:20"] },
  // バンテリンドーム ナゴヤ 2027-02-24・25（「名古屋ドーム」はデータに無い呼び方）
  { cat: "dates", q: "名古屋ドームいつ？", ok: ["answer"], has: ["2月24日", "2月25日"] },
  // 国立競技場公演の映像商品 発売日 2026-12-23
  { cat: "dates", q: "国立のライブのBlu-rayっていつ発売？", ok: ["answer"], has: ["12月23日"] },
  // 齋藤樹愛羅 2004-11-26 → 基準日で22歳
  { cat: "dates", q: "樹愛羅って何歳になったの？", ok: ["answer"], has: ["22歳"], not: ["21歳", "23歳"] },
  // 東京ドーム（2027-01-19/20）の予定は time が null → 開演時刻は分からない
  // 【R15 で期待を修正】js/data/liveHistory.js の東京ドーム公演の episodeNote に「開場16:00／開演18:00（2日間とも）」が登録されている（公式の発表）
  { cat: "dates", q: "東京ドームって何時開演？", ok: ["answer"], has: ["18:00"] },
  // 公式スケジュールの2021年の「齊藤 なぎさ Birthday」は 2021-07-06（members.js には生年月日が無い）
  { cat: "dates", q: "なぎさの誕生日って何月何日？", ok: ["answer"], has: ["7月6日"], not: ["11月26日"] },
];
