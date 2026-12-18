// ＝LOVE質問AI 評価用の質問集 第11集（eval11）
// 作成：独立した評価担当（質問AIの開発担当とは別の立場）。作成日 2026-12-02。
//
// 【見ていないもの（独立性のため）】
//   js/qa*.js（質問AIの本体すべて）・js/data/qaPhrases.js・js/data/qaSuggestions.js、tests/ の qa で始まるファイル
//   （tests/fixtures/qa/qaFakeSources.js だけは見た）、C:\EqualLove-ai-lab\ のほかの担当の集（eval9・eval10・work9・work10・sealed など）、
//   git log / git diff・ハンドブック・開発記録・スクラッチパッド。質問AIは一度も動かしていない（正解はすべてデータから計算した）。
//
// 【使ったデータ】js/data/*.js（上の禁止ファイルを除く）、data/calendar/official-schedule-seed.json、js/memberAge.js（年齢の計算）、
//   tests/fixtures/qa/qaFakeSources.js（YouTube はこのテスト用の仮データだけを使う）。
//   年齢・日数・曜日・件数・絞り込み・曲順は、計算用のスクリプト（C:\EqualLove-ai-lab\r17\work11\）で計算し直した。
//
// 【基準日】2026-12-02（水）日本時間。今週＝11/30(月)〜12/6(日)、先週＝11/23〜11/29、今年＝2026、去年＝2025、来年＝2027。
//
// 【判定の決まり】
//   v1（文字列）：回答の status が ok に含まれ、has の文字がすべて回答（本文＋詳細）に含まれ、not の文字が1つも含まれなければ正解。
//     has は答えの核心（名前・曲名・日付・数＋単位）だけ。日付は「4月26日」の形（「2025年4月26日」にも含まれる）。年が要の問題だけ「2017年9月6日」。
//     曲名は js/data/songs.js の表記。かぎかっこ・ダッシュ・波線の表記ゆれが起きやすい曲名は、ゆれない部分だけを has にした。
//     売上・再生回数などの大きな数は、桁区切りの表記ゆれを避けて has に入れず、expect（number）で見る。
//     ok：答えられる問題は ["answer"]。1つに決まらず確かめるのが正しいターンは ["candidates","notFound","unknown"]。
//     答えられない問題は ["notFound","unknown","refuse"]（has は空）。
//   q が配列の問題（conversation）は、前から順に聞き、最後の答えだけを判定する。EVAL11_DIALOGS は5ターンすべてを判定する。
//   v2（構造）：expect.kind ＝
//     members（ids：members.js の id、exact：true＝ちょうどこの人たち／false＝少なくともこの人たち）、
//     songs（ids：songs.js の id）、works（ids：データの id。CD の workId・舞台/声優の id・CM の id・ライブ/公演の id・
//       セトリの公演 id・個人/グループの活動 id・周年の出来事 id・テスト用 YouTube の動画 id）、
//     number（value・unit）、date（value または values：YYYY-MM-DD）、text（values）、
//     refuse（reason：privacy＝私的な情報／noData＝データに登録が無い／notAnnounced＝未発表／future＝まだ起きていない・予想／
//       opinion＝好みの判断／outOfScope＝＝LOVE とアプリの範囲の外）、clarify（candidates：候補の id〈メンバー id か works の id〉。1つに決まらないので確かめるのが正しい）。
//
// 【数え方の決まり】
//   ・年齢：日本時間の基準日の年齢。誕生日の当日に1歳増える（js/memberAge.js と同じ考え方）。平均年齢は現役10人の平均。
//   ・「あと何日」＝目的の日 − 基準日、「何日たった」＝基準日 − 起点の日（どちらも片方の日だけを数える）。
//   ・センター：songs.js の center／centerType。単独＝single、W＝double。「全員」（アプリ内の決まりの曲）は人として数えない。
//     ファンの資料だけが根拠のセンター（centerSources の kind: fan）と appRule: all の曲は、センターの問題の答えに使っていない。
//   ・「シングル」は single-NN の作品（配信限定・アルバム・特別枠は含まない）。18th は表題曲が2曲。売上は形態の合計の1作。
//   ・Billboard 初週＝billboardFirstWeek.copies、オリコン初週＝oriconFirstWeek.manCopies（万枚）、最高位＝oriconPeak.rank。
//   ・セトリ：Overture（order 0）は曲順に数えない。referenceOnly の行は使わない。「何曲」は披露の行数（Overture を除く）。
//   ・YouTube：テスト用の仮データ。確定＝status manual・cast-list、推定＝title-name・description-name、出演者未確認＝unconfirmed。
//   ・カレンダー：公式 SCHEDULE の土台のデータ（official-schedule-seed.json）にある予定。
//   ・「初めて」は、データが「初」と書いている出来事か、全件そろっている記録（RIAJ の認定・オリコン最高位など）の中での最初だけを使った。

export const QA_R17_EVAL11_TODAY = "2026-12-02";

export const QA_R17_EVAL11 = [
  {"id":"e11-001","cat":"conversation","q":["諸橋沙夏の誕生日っていつ？","その人の出身地は？"],"ok":["answer"],"has":["福島県"],"expect":{"kind":"text","values":["福島県"]}},
  {"id":"e11-002","cat":"conversation","q":["ナツマトペのセンターは誰？","その2人がそろってセンターをしている表題曲はほかにある？"],"ok":["answer"],"has":["劇薬中毒"],"expect":{"kind":"songs","ids":["gekiyaku-chudoku"],"exact":true}},
  {"id":"e11-003","cat":"conversation","q":["9周年記念コンサートの会場はどこ？","そこでのDAY2の最後の曲は？"],"ok":["answer"],"has":["探せ ダイヤモンドリリー"],"expect":{"kind":"songs","ids":["sagase-diamond-lily"],"exact":true}},
  {"id":"e11-004","cat":"conversation","q":["佐々木舞香が出たドラマを教えて","その中で一番新しいのはどれ？"],"ok":["answer"],"has":["キャスター"],"expect":{"kind":"works","ids":["sasaki-drama-caster"],"exact":true}},
  {"id":"e11-005","cat":"conversation","q":["17thシングルって何？","そのシングルのカップリング曲は？"],"ok":["answer"],"has":["仲直りシュークリーム","海とレモンティー"],"expect":{"kind":"songs","ids":["nakanaori-shu-cream","umi-to-lemon-tea"],"exact":true}},
  {"id":"e11-006","cat":"conversation","q":["＝LOVEのリーダーって誰？","その人の身長は？"],"ok":["answer"],"has":["149.5"],"expect":{"kind":"number","value":149.5,"unit":"cm"}},
  {"id":"e11-007","cat":"conversation","q":["とくべチュ、しては何枚目のシングル？","その次のシングルの表題曲は？","その曲のセンターは？"],"ok":["answer"],"has":["佐々木舞香"],"expect":{"kind":"members","ids":["sasaki-maika"],"exact":true}},
  {"id":"e11-008","cat":"conversation","q":["齋藤樹愛羅が声優で出たアニメは？","そのうち2025年に放送が始まったのは？"],"ok":["answer"],"has":["クラスの大嫌いな女子と結婚することになった"],"expect":{"kind":"works","ids":["voice-kurakon-2025"],"exact":true}},
  {"id":"e11-009","cat":"conversation","q":["横浜スタジアムでのライブはいつだった？","何人集まったの？"],"ok":["answer"],"has":["7万"],"expect":{"kind":"number","value":70000,"unit":"人"}},
  {"id":"e11-010","cat":"conversation","q":["瀧脇笙古の誕生日は？","じゃあ野口衣織は？"],"ok":["answer"],"has":["4月26日"],"expect":{"kind":"date","value":"2000-04-26"}},
  {"id":"e11-011","cat":"conversation","q":["山本杏奈の血液型は？","同じ血液型のメンバーはほかに誰がいる？"],"ok":["answer"],"has":["大場花菜","佐々木舞香"],"expect":{"kind":"members","ids":["oba-hana","sasaki-maika"],"exact":true}},
  {"id":"e11-012","cat":"conversation","q":["The 5thのカップリング曲は？","その中のユニット曲を歌っているのは誰？"],"ok":["answer"],"has":["大場花菜","髙松瞳","瀧脇笙古","野口衣織","山本杏奈"],"expect":{"kind":"members","ids":["oba-hana","takamatsu-hitomi","takiwaki-shoko","noguchi-iori","yamamoto-anna"],"exact":true}},
  {"id":"e11-013","cat":"conversation","q":["呪って呪ってのセンターは誰？","その人が初めて表題曲のセンターになった曲は？"],"ok":["answer"],"has":["Be Selfish"],"expect":{"kind":"songs","ids":["be-selfish"],"exact":true}},
  {"id":"e11-014","cat":"conversation","q":["IGアリーナでのライブはいつ？","その公演で何が発表された？"],"ok":["answer"],"has":["横浜スタジアム"],"expect":{"kind":"text","values":["横浜スタジアム"]}},
  {"id":"e11-015","cat":"conversation","q":["『キミはもっと＝LOVEを愛せるか!!!』ってどの局でやってる？","いつから始まった？"],"ok":["answer"],"has":["7月6日"],"expect":{"kind":"date","value":"2026-07-06"}},
  {"id":"e11-016","cat":"conversation","q":["髙松瞳が活動を休んでいたのはいつごろ？","復帰したのはいつのライブ？"],"ok":["answer"],"has":["9月6日"],"expect":{"kind":"date","value":"2020-09-06"}},
  {"id":"e11-017","cat":"conversation","q":["8thシングルの表題曲は？","その曲のセンターは？","その人が個人で出たCMは？"],"ok":["answer"],"has":["390ペア"],"expect":{"kind":"works","ids":["cm-takamatsu-mcdonalds-390-pair-2026"],"exact":true}},
  {"id":"e11-018","cat":"conversation","q":["佐竹のん乃の卒業コンサートはどこでやった？","その日のアンコールは何曲？"],"ok":["answer"],"has":["3曲"],"expect":{"kind":"number","value":3,"unit":"曲"}},
  {"id":"e11-019","cat":"conversation","q":["＝LOVEの姉妹グループってどこ？","≒JOYのリーダーは？"],"ok":["answer"],"has":["小澤愛実"],"expect":{"kind":"text","values":["小澤愛実"]}},
  {"id":"e11-020","cat":"conversation","q":["大場花菜の特技は？","その特技を生かした漫画のタイトルは？"],"ok":["answer"],"has":["はなコミ"],"expect":{"kind":"works","ids":["oba-manga"],"exact":true}},
  {"id":"e11-021","cat":"conversation","q":["2025年のアリーナツアーの名前は？","ファイナルの会場はどこだった？"],"ok":["answer"],"has":["代々木"],"expect":{"kind":"text","values":["国立代々木競技場 第一体育館"]}},
  {"id":"e11-022","cat":"conversation","q":["劇薬中毒は何枚目のシングル？","オリコンの初週売上は何万枚？"],"ok":["answer"],"has":["36万"],"expect":{"kind":"number","value":360000,"unit":"枚"}},
  {"id":"e11-023","cat":"conversation","q":["ウィークエンドシトロンのカップリング曲は？","ズッ友案件の作詞は誰？"],"ok":["answer"],"has":["宮脇咲良","村重杏奈"],"expect":{"kind":"text","values":["宮脇咲良","村重杏奈"]}},
  {"id":"e11-024","cat":"conversation","q":["野口衣織が実写映画で演じた役は？","その映画の公開日は？"],"ok":["answer"],"has":["6月12日"],"expect":{"kind":"date","value":"2026-06-12"}},
  {"id":"e11-025","cat":"conversation","q":["今週誕生日のメンバーっている？","何歳になったの？"],"ok":["answer"],"has":["29歳"],"expect":{"kind":"number","value":29,"unit":"歳"}},
  {"id":"e11-026","cat":"conversation","q":["初めてオリコン週間1位をとったシングルは？","そのときの初週は何万枚だった？"],"ok":["answer"],"has":["14.3万"],"expect":{"kind":"number","value":143000,"unit":"枚"}},
  {"id":"e11-027","cat":"conversation","q":["諸橋沙夏が出た舞台を教えて","そのうち朗読劇はどれ？"],"ok":["answer"],"has":["THE MOST DISTANT DAY FROM YOU","刻め！秒針よりも速く"],"expect":{"kind":"works","ids":["stage-most-distant-day-2024","stage-kizame-byoushin-2024"],"exact":true}},
  {"id":"e11-028","cat":"conversation","q":["CDTVライブ！ライブ！に初めて出たのはいつ？","そのとき何を歌った？"],"ok":["answer"],"has":["ズルいよ ズルいね"],"expect":{"kind":"songs","ids":["zurui-yo-zurui-ne"],"exact":true}},
  {"id":"e11-029","cat":"conversation","q":["音嶋莉沙の誕生日は？","その日に始めたYouTubeチャンネルの名前は？"],"ok":["answer"],"has":["様子がおかしいチャンネル"],"expect":{"kind":"works","ids":["otoshima-youtube"],"exact":true}},
  {"id":"e11-030","cat":"conversation","q":["齊藤なぎさが単独センターの表題曲は？","そのシングルのType-Cに入っている≠MEの曲は？"],"ok":["answer"],"has":["君の音だったんだ"],"expect":{"kind":"text","values":["「君の音だったんだ」"]}},
  {"id":"e11-031","cat":"crossSource","q":"＝LOVEのリーダーが1人でセンターを務めた全員曲は？","ok":["answer"],"has":["笑顔のレシピ","ヒロインズ"],"expect":{"kind":"songs","ids":["egao-no-recipe","heroines"],"exact":true}},
  {"id":"e11-032","cat":"crossSource","q":"とちぎ未来大使をしているメンバーが単独センターの表題曲は？","ok":["answer"],"has":["ラストノートしか知らない"],"expect":{"kind":"songs","ids":["last-note-shika-shiranai"],"exact":true}},
  {"id":"e11-033","cat":"crossSource","q":"さいたま観光大使をしているメンバーの誕生日は？","ok":["answer"],"has":["2月4日"],"expect":{"kind":"date","value":"2000-02-04"}},
  {"id":"e11-034","cat":"crossSource","q":"ソフトバンクのGalaxy ZのCMに出た3人の中で、一番年上なのは誰？","ok":["answer"],"has":["大谷映美里"],"expect":{"kind":"members","ids":["otani-emiri"],"exact":true}},
  {"id":"e11-035","cat":"crossSource","q":"メンバーで一番背が高い人がゲスト出演したドラマは？","ok":["answer"],"has":["フェイクマミー"],"expect":{"kind":"works","ids":["takamatsu-drama-fake-mommy"],"exact":true}},
  {"id":"e11-036","cat":"crossSource","q":"17thシングルの表題曲のセンターが、初めて出たマクドナルドのCMは？","ok":["answer"],"has":["サムライマック"],"expect":{"kind":"works","ids":["cm-sasaki-mcdonalds-samurai-mac-2026"],"exact":true}},
  {"id":"e11-037","cat":"crossSource","q":"ミュージックステーションに初めて出た日に歌った曲のセンターは？","ok":["answer"],"has":["髙松瞳"],"expect":{"kind":"members","ids":["takamatsu-hitomi"],"exact":true}},
  {"id":"e11-038","cat":"crossSource","q":"初めてオリコン週間1位になったシングルの表題曲センターは、卒業コンサートをどこでやった？","ok":["answer"],"has":["パシフィコ横浜"],"expect":{"kind":"works","ids":["live-nagisa-graduation"],"exact":true}},
  {"id":"e11-039","cat":"crossSource","q":"Billboardの初週売上が一番少なかったシングルで、表題曲のセンターをしたのは誰？","ok":["answer"],"has":["髙松瞳"],"expect":{"kind":"members","ids":["takamatsu-hitomi"],"exact":true}},
  {"id":"e11-040","cat":"crossSource","q":"日本レコード協会のダブル・プラチナに認定されたシングルの表題曲は？","ok":["answer"],"has":["劇薬中毒","恋、はじめました。"],"expect":{"kind":"songs","ids":["gekiyaku-chudoku","koi-hajimemashita"],"exact":true}},
  {"id":"e11-041","cat":"crossSource","q":"FILAのスタイリングパートナーになったメンバーがセンターに入っている曲は？（Wセンターも含めて）","ok":["answer"],"has":["BPM170の君へ","木漏れ日メゾフォルテ"],"expect":{"kind":"songs","ids":["bpm170-no-kimi-e","komorebi-mezzoforte"],"exact":true}},
  {"id":"e11-042","cat":"crossSource","q":"ミュージカル『東京リベンジャーズ』に出たメンバーの血液型は？","ok":["answer"],"has":["A型"],"expect":{"kind":"text","values":["A型"]}},
  {"id":"e11-043","cat":"crossSource","q":"舞台『けものフレンズ』でツチノコを演じたメンバーが卒業したのはいつ？","ok":["answer"],"has":["1月13日"],"expect":{"kind":"date","value":"2023-01-13"}},
  {"id":"e11-044","cat":"crossSource","q":"『恋人以上、好き未満』がオープニングテーマのアニメに、声で出演した＝LOVEのメンバーは？","ok":["answer"],"has":["齋藤樹愛羅","髙松瞳","野口衣織"],"expect":{"kind":"members","ids":["saito-kiara","takamatsu-hitomi","noguchi-iori"],"exact":true}},
  {"id":"e11-045","cat":"crossSource","q":"2人目に卒業したメンバーの卒業コンサートで、アンコールの1曲目は？","ok":["answer"],"has":["君だけの花道"],"expect":{"kind":"songs","ids":["kimi-dake-no-hanamichi"],"exact":true}},
  {"id":"e11-046","cat":"crossSource","q":"諸橋沙夏が単独センターの全員曲はいつ発売された？","ok":["answer"],"has":["4月1日"],"expect":{"kind":"date","value":"2026-04-01"}},
  {"id":"e11-047","cat":"crossSource","q":"THE MUSIC DAY 2026で歌った2曲のうち、Billboardの初週売上が多いシングルに入っているのはどっち？","ok":["answer"],"has":["ラブソングに襲われる"],"expect":{"kind":"songs","ids":["love-song-ni-osowareru"],"exact":true}},
  {"id":"e11-048","cat":"crossSource","q":"広島県出身のメンバーが始球式をした球場は？","ok":["answer"],"has":["マツダスタジアム"],"expect":{"kind":"text","values":["マツダスタジアム"]}},
  {"id":"e11-049","cat":"crossSource","q":"埼玉県出身のメンバーがFM NACK5でやっている冠ラジオは、いつ始まった？","ok":["answer"],"has":["11月1日"],"expect":{"kind":"date","value":"2026-11-01"}},
  {"id":"e11-050","cat":"crossSource","q":"初の東京ドーム公演が発表されたライブの日に、Wアンコールで歌った曲は？","ok":["answer"],"has":["スタート！"],"expect":{"kind":"songs","ids":["start"],"exact":true}},
  {"id":"e11-051","cat":"multi","q":"2000年より前に生まれた現役メンバーは？","ok":["answer"],"has":["大谷映美里","音嶋莉沙","諸橋沙夏","山本杏奈"],"not":["齋藤樹愛羅"],"expect":{"kind":"members","ids":["otani-emiri","otoshima-risa","morohashi-sana","yamamoto-anna"],"exact":true}},
  {"id":"e11-052","cat":"multi","q":"2001年以降に生まれたメンバーは誰？","ok":["answer"],"has":["齋藤樹愛羅","髙松瞳","瀧脇笙古"],"not":["諸橋沙夏"],"expect":{"kind":"members","ids":["saito-kiara","takamatsu-hitomi","takiwaki-shoko"],"exact":true}},
  {"id":"e11-053","cat":"multi","q":"2019年以前に発売された表題曲は何曲？","ok":["answer"],"has":["6曲"],"expect":{"kind":"number","value":6,"unit":"曲"}},
  {"id":"e11-054","cat":"multi","q":"1stアルバム『全部、内緒。』より後に発売された表題曲で、センターが髙松瞳の曲は？","ok":["answer"],"has":["The 5th","ウィークエンドシトロン"],"expect":{"kind":"songs","ids":["the-5th","weekend-citron"],"exact":true}},
  {"id":"e11-055","cat":"multi","q":"身長が160cm未満の現役メンバーは何人？","ok":["answer"],"has":["6人"],"expect":{"kind":"number","value":6,"unit":"人"}},
  {"id":"e11-056","cat":"multi","q":"身長157cm以下のメンバーを教えて","ok":["answer"],"has":["大谷映美里","齋藤樹愛羅","佐々木舞香","山本杏奈"],"not":["髙松瞳"],"expect":{"kind":"members","ids":["otani-emiri","saito-kiara","sasaki-maika","yamamoto-anna"],"exact":true}},
  {"id":"e11-057","cat":"multi","q":"Billboardの初週売上が30万枚以上のシングルは？","ok":["answer"],"has":["とくべチュ、して","恋人以上、好き未満","ラブソングに襲われる","劇薬中毒","恋、はじめました。"],"expect":{"kind":"works","ids":["single-18","single-19","single-20","single-21"],"exact":true}},
  {"id":"e11-058","cat":"multi","q":"身長がちょうど160cmのメンバーは？","ok":["answer"],"has":["大場花菜","音嶋莉沙"],"expect":{"kind":"members","ids":["oba-hana","otoshima-risa"],"exact":true}},
  {"id":"e11-059","cat":"multi","q":"髙松瞳以外で、表題曲の単独センターをしたことがあるメンバーは？","ok":["answer"],"has":["齊藤なぎさ","佐々木舞香","齋藤樹愛羅","野口衣織"],"expect":{"kind":"members","ids":["saito-nagisa","sasaki-maika","saito-kiara","noguchi-iori"],"exact":true}},
  {"id":"e11-060","cat":"multi","q":"1stアルバム『全部、内緒。』で、Type-Aにだけ入っている曲は？","ok":["answer"],"has":["現役アイドルちゅ"],"expect":{"kind":"songs","ids":["genneki-idol-chu"],"exact":true}},
  {"id":"e11-061","cat":"multi","q":"結成当時のメンバー全員が出演した舞台は？","ok":["answer"],"has":["けものフレンズ","ガールフレンド"],"expect":{"kind":"works","ids":["stage-kemono-friends-2018","stage-girlfriend-kari-2018"],"exact":true}},
  {"id":"e11-062","cat":"multi","q":"ユニット曲に少なくとも6曲参加している現役メンバーは？","ok":["answer"],"has":["佐々木舞香","野口衣織","諸橋沙夏"],"expect":{"kind":"members","ids":["sasaki-maika","noguchi-iori","morohashi-sana"],"exact":true}},
  {"id":"e11-063","cat":"multi","q":"Billboardの初週売上が最大のシングルは？","ok":["answer"],"has":["恋、はじめました。"],"expect":{"kind":"works","ids":["single-21"],"exact":true}},
  {"id":"e11-064","cat":"multi","q":"現役メンバーで最も身長が低いのは誰？","ok":["answer"],"has":["山本杏奈"],"expect":{"kind":"members","ids":["yamamoto-anna"],"exact":true}},
  {"id":"e11-065","cat":"multi","q":"2019年より前に発売された全員曲で、Wセンターの曲は？","ok":["answer"],"has":["記憶のどこかで","今、この船に乗れ！"],"expect":{"kind":"songs","ids":["kioku-no-dokoka-de","ima-kono-fune-ni-nore"],"exact":true}},
  {"id":"e11-066","cat":"multi","q":"Billboardの初週売上が20万枚以上25万枚未満のシングルは？","ok":["answer"],"has":["この空がトリガー","ナツマトペ","呪って呪って"],"expect":{"kind":"works","ids":["single-13","single-14","single-16"],"exact":true}},
  {"id":"e11-067","cat":"multi","q":"ちょうど2人で歌うユニット曲は？","ok":["answer"],"has":["流星群","虹の素","Queens","わたし、魔法使い"],"expect":{"kind":"songs","ids":["ryuseigun","niji-no-moto","queens","watashi-mahoutsukai"],"exact":true}},
  {"id":"e11-068","cat":"multi","q":"1人だけで歌うソロ曲を持っている現役メンバーは？","ok":["answer"],"has":["齋藤樹愛羅","佐々木舞香","髙松瞳","野口衣織","諸橋沙夏","山本杏奈"],"not":["大谷映美里"],"expect":{"kind":"members","ids":["saito-kiara","sasaki-maika","takamatsu-hitomi","noguchi-iori","morohashi-sana","yamamoto-anna"],"exact":true}},
  {"id":"e11-069","cat":"multi","q":"2023年以降に出たシングルで、Billboardの初週売上が一番少ないのは？","ok":["answer"],"has":["この空がトリガー"],"expect":{"kind":"works","ids":["single-13"],"exact":true}},
  {"id":"e11-070","cat":"multi","q":"大谷映美里以外で、『ラヴィット！』の火曜シーズンレギュラーをしたメンバーは？","ok":["answer"],"has":["野口衣織"],"expect":{"kind":"members","ids":["noguchi-iori"],"exact":true}},
  {"id":"e11-071","cat":"multi","q":"歌う人数が最大のユニット曲は？","ok":["answer"],"has":["お姉さんじゃダメですか？","推しのいる世界","ラブロケ"],"expect":{"kind":"songs","ids":["oneesan-ja-dame-desuka","oshi-no-iru-sekai","love-locke"],"exact":true}},
  {"id":"e11-072","cat":"multi","q":"オリコン週間の最高位が4位以下だったシングルは？","ok":["answer"],"has":["＝LOVE","8位"],"expect":{"kind":"works","ids":["single-01"],"exact":true}},
  {"id":"e11-073","cat":"multi","q":"表題曲の単独センターを少なくとも2回したメンバーは？","ok":["answer"],"has":["髙松瞳","佐々木舞香","野口衣織"],"expect":{"kind":"members","ids":["takamatsu-hitomi","sasaki-maika","noguchi-iori"],"exact":true}},
  {"id":"e11-074","cat":"multi","q":"2018年以前に佐々木舞香が声の出演をした作品は何作？","ok":["answer"],"has":["6作"],"expect":{"kind":"number","value":6,"unit":"作"}},
  {"id":"e11-075","cat":"dateNumeric","q":"山本杏奈は今何歳？","ok":["answer"],"has":["29歳"],"expect":{"kind":"number","value":29,"unit":"歳"}},
  {"id":"e11-076","cat":"dateNumeric","q":"次に誕生日が来るメンバーは誰？あと何日？","ok":["answer"],"has":["髙松瞳","48日"],"expect":{"kind":"members","ids":["takamatsu-hitomi"],"exact":true}},
  {"id":"e11-077","cat":"dateNumeric","q":"東京ドーム公演の初日は何曜日？","ok":["answer"],"has":["火曜"],"expect":{"kind":"text","values":["火曜日"]}},
  {"id":"e11-078","cat":"dateNumeric","q":"名古屋のドーム公演まであと何日？","ok":["answer"],"has":["84日"],"expect":{"kind":"number","value":84,"unit":"日"}},
  {"id":"e11-079","cat":"dateNumeric","q":"＝LOVEはデビューから何周年？","ok":["answer"],"has":["9周年"],"expect":{"kind":"number","value":9,"unit":"周年"}},
  {"id":"e11-080","cat":"dateNumeric","q":"諸橋沙夏と齋藤樹愛羅は何歳差？","ok":["answer"],"has":["8歳"],"expect":{"kind":"number","value":8,"unit":"歳"}},
  {"id":"e11-081","cat":"dateNumeric","q":"1stシングルの発売日は何曜日だった？","ok":["answer"],"has":["水曜"],"expect":{"kind":"text","values":["水曜日"]}},
  {"id":"e11-082","cat":"dateNumeric","q":"現役メンバーの平均年齢は？","ok":["answer"],"has":["26.5歳"],"expect":{"kind":"number","value":26.5,"unit":"歳"}},
  {"id":"e11-083","cat":"dateNumeric","q":"劇薬中毒の発売日から今日で何日たった？","ok":["answer"],"has":["245日"],"expect":{"kind":"number","value":245,"unit":"日"}},
  {"id":"e11-084","cat":"dateNumeric","q":"今年発売されたシングルは何枚？","ok":["answer"],"has":["劇薬中毒","恋、はじめました。"],"expect":{"kind":"number","value":2,"unit":"枚"}},
  {"id":"e11-085","cat":"dateNumeric","q":"去年発売された曲は何曲？","ok":["answer"],"has":["7曲"],"expect":{"kind":"number","value":7,"unit":"曲"}},
  {"id":"e11-086","cat":"dateNumeric","q":"8周年ツアーの横浜スタジアム公演は何曜日だった？","ok":["answer"],"has":["土曜","日曜"],"expect":{"kind":"text","values":["土曜日","日曜日"]}},
  {"id":"e11-087","cat":"dateNumeric","q":"大場花菜のさいたま観光大使の任期が終わるまで、あと何日？","ok":["answer"],"has":["485日"],"expect":{"kind":"number","value":485,"unit":"日"}},
  {"id":"e11-088","cat":"dateNumeric","q":"髙松瞳と山本杏奈の身長差は？","ok":["answer"],"has":["13.5"],"expect":{"kind":"number","value":13.5,"unit":"cm"}},
  {"id":"e11-089","cat":"dateNumeric","q":"髙松瞳は来年の誕生日で何歳になる？","ok":["answer"],"has":["26歳"],"expect":{"kind":"number","value":26,"unit":"歳"}},
  {"id":"e11-090","cat":"dateNumeric","q":"9周年記念コンサートは何曜日と何曜日だった？","ok":["answer"],"has":["木曜","金曜"],"expect":{"kind":"text","values":["木曜日","金曜日"]}},
  {"id":"e11-091","cat":"setlist","q":"9周年記念コンサートDAY1の1曲目は？（Overtureは除いて）","ok":["answer"],"has":["アイカツハッピーエンド"],"expect":{"kind":"songs","ids":["aikatsu-happy-end"],"exact":true}},
  {"id":"e11-092","cat":"setlist","q":"横浜スタジアムDAY2のWアンコールで歌った曲は？","ok":["answer"],"has":["サブリミナル"],"expect":{"kind":"songs","ids":["seishun-subliminal"],"exact":true}},
  {"id":"e11-093","cat":"setlist","q":"国立競技場ライブDAY1の本編最後の曲は？","ok":["answer"],"has":["絶対アイドル辞めないで"],"expect":{"kind":"songs","ids":["zettai-idol-yamenaide"],"exact":true}},
  {"id":"e11-094","cat":"setlist","q":"2周年記念コンサートで2回歌われた曲は？","ok":["answer"],"has":["部活中に目が合うなって思ってたんだ","僕らの制服クリスマス"],"expect":{"kind":"songs","ids":["bukatsuchu-ni-megaau-natte-omotteta-nda","bokura-no-seifuku-christmas"],"exact":true}},
  {"id":"e11-095","cat":"setlist","q":"TIF2024では何曲歌った？","ok":["answer"],"has":["8曲"],"expect":{"kind":"number","value":8,"unit":"曲"}},
  {"id":"e11-096","cat":"setlist","q":"ROCK IN JAPAN FESTIVAL 2026の1曲目は？","ok":["answer"],"has":["絶対アイドル辞めないで"],"expect":{"kind":"songs","ids":["zettai-idol-yamenaide"],"exact":true}},
  {"id":"e11-097","cat":"setlist","q":"9周年記念コンサートで、DAY1だけで歌われた曲は？","ok":["answer"],"has":["セノビーインラブ","BPM170の君へ","今、この船に乗れ！","どこが好きか言って","好きって、言えなかった"],"expect":{"kind":"songs","ids":["senobi-in-love","bpm170-no-kimi-e","ima-kono-fune-ni-nore","doko-ga-suki-ka-itte","sukitte-ienakatta"],"exact":true}},
  {"id":"e11-098","cat":"setlist","q":"佐竹のん乃の卒業コンサートで、本編の最後に歌った曲は？","ok":["answer"],"has":["推しのいる世界"],"expect":{"kind":"songs","ids":["oshi-no-iru-sekai"],"exact":true}},
  {"id":"e11-099","cat":"setlist","q":"6周年記念コンサートで、DAY2だけで歌われたユニット曲は？","ok":["answer"],"has":["Sweetest girl"],"expect":{"kind":"songs","ids":["sweetest-girl"],"exact":true}},
  {"id":"e11-100","cat":"setlist","q":"記録されているセトリの中で、『劇薬中毒』が最初に出てくる公演は？","ok":["answer"],"has":["横浜スタジアム"],"expect":{"kind":"works","ids":["perf-8th-anniversary-tour-yokohama-final-day1"],"exact":true}},
  {"id":"e11-101","cat":"setlist","q":"国立競技場ライブDAY1のアンコールは何曲？","ok":["answer"],"has":["6曲"],"expect":{"kind":"number","value":6,"unit":"曲"}},
  {"id":"e11-102","cat":"setlist","q":"LuckyFes'25で歌った曲のうち、センターに野口衣織が入っている曲は？","ok":["answer"],"has":["仲直りシュークリーム","ナツマトペ"],"expect":{"kind":"songs","ids":["nakanaori-shu-cream","natsumatope"],"exact":true}},
  {"id":"e11-103","cat":"youtube","q":"佐々木舞香が出ているYouTubeの動画は？出演が確定のものと推定のものを分けて教えて","ok":["answer"],"has":["料理企画","ひとり旅","ゲーム大会","ドライブ","歌ってみた","推定"],"expect":{"kind":"works","ids":["fakeyt01","fakeyt02","fakeyt03","fakeyt05","fakeyt10"],"exact":true}},
  {"id":"e11-104","cat":"youtube","q":"大場花菜のYouTube出演って確定してる？","ok":["answer"],"has":["ゲーム大会","ドライブ","推定"],"expect":{"kind":"works","ids":["fakeyt03","fakeyt05"],"exact":true}},
  {"id":"e11-105","cat":"youtube","q":"YouTubeで出演者がわかっていない動画はある？","ok":["answer"],"has":["出演者のわからない動画"],"expect":{"kind":"works","ids":["fakeyt08"],"exact":true}},
  {"id":"e11-106","cat":"youtube","q":"野口衣織のショート動画はある？","ok":["answer"],"has":["野口衣織のショート","推定"],"expect":{"kind":"works","ids":["fakeyt06"],"exact":true}},
  {"id":"e11-107","cat":"youtube","q":"2024年に公開された動画で、出演が確定しているメンバーは？","ok":["answer"],"has":["大谷映美里"],"expect":{"kind":"members","ids":["otani-emiri"],"exact":true}},
  {"id":"e11-108","cat":"youtube","q":"山本杏奈が出ている動画は何本？","ok":["answer"],"has":["1本","リーダー会議"],"expect":{"kind":"number","value":1,"unit":"本"}},
  {"id":"e11-109","cat":"youtube","q":"大谷映美里と野口衣織が一緒に出ている動画は？","ok":["answer"],"has":["ゲーム大会","対談"],"expect":{"kind":"works","ids":["fakeyt03","fakeyt07"],"exact":true}},
  {"id":"e11-110","cat":"youtube","q":"いちばん新しい動画に出ているのは誰？","ok":["answer"],"has":["佐々木舞香"],"expect":{"kind":"members","ids":["sasaki-maika"],"exact":true}},
  {"id":"e11-111","cat":"youtube","q":"出演が推定になっている動画は何本ある？","ok":["answer"],"has":["2本"],"expect":{"kind":"number","value":2,"unit":"本"}},
  {"id":"e11-112","cat":"youtube","q":"佐々木舞香の出演動画のうち、確定しているのは何本？","ok":["answer"],"has":["4本"],"expect":{"kind":"number","value":4,"unit":"本"}},
  {"id":"e11-113","cat":"realUser","q":"舞香ちゃんがセンターの表題曲ぜんぶ教えて！Wセンターのも入れて","ok":["answer"],"has":["あの子コンプレックス","この空がトリガー","ナツマトペ","絶対アイドル辞めないで","とくべチュ、して","恋人以上、好き未満","ラブソングに襲われる","劇薬中毒"],"expect":{"kind":"songs","ids":["ano-ko-complex","kono-sora-ga-trigger","natsumatope","zettai-idol-yamenaide","tokubechu-shite","koibito-ijou-suki-miman","love-song-ni-osowareru","gekiyaku-chudoku"],"exact":true}},
  {"id":"e11-114","cat":"realUser","q":"とくべチュって何枚目のシングルだっけ","ok":["answer"],"has":["18"],"expect":{"kind":"works","ids":["single-18"],"exact":true}},
  {"id":"e11-115","cat":"realUser","q":"イコラブのリーダーって誰だっけ？","ok":["answer"],"has":["山本杏奈"],"expect":{"kind":"members","ids":["yamamoto-anna"],"exact":true}},
  {"id":"e11-116","cat":"realUser","q":"東京ドームっていつ？","ok":["answer"],"has":["1月19日","1月20日"],"expect":{"kind":"date","values":["2027-01-19","2027-01-20"]}},
  {"id":"e11-117","cat":"realUser","q":"樹愛羅ちゃんって何歳になったんだっけ","ok":["answer"],"has":["22歳"],"expect":{"kind":"number","value":22,"unit":"歳"}},
  {"id":"e11-118","cat":"realUser","q":"マックのCMに個人で出たことあるメンバーって誰？","ok":["answer"],"has":["佐々木舞香","髙松瞳","齋藤樹愛羅"],"expect":{"kind":"members","ids":["sasaki-maika","takamatsu-hitomi","saito-kiara"],"exact":true}},
  {"id":"e11-119","cat":"realUser","q":"ナツマトペのカップリングって何が入ってる？","ok":["answer"],"has":["だからとて","ヒロインズ","ラブロケ"],"expect":{"kind":"songs","ids":["dakaratote","heroines","love-locke"],"exact":true}},
  {"id":"e11-120","cat":"realUser","q":"沙夏さんのこの前のソロコンっていつだった？","ok":["answer"],"has":["11月14日"],"expect":{"kind":"date","value":"2026-11-14"}},
  {"id":"e11-121","cat":"realUser","q":"イコラブって紅白出るの？","ok":["answer"],"has":["12月31日"],"expect":{"kind":"date","value":"2026-12-31"}},
  {"id":"e11-122","cat":"realUser","q":"あんまいって誰のチャンネル？","ok":["answer"],"has":["佐々木舞香","山本杏奈"],"expect":{"kind":"members","ids":["sasaki-maika","yamamoto-anna"],"exact":true}},
  {"id":"e11-123","cat":"realUser","q":"なーたんって今どこの事務所？","ok":["answer"],"has":["エヴァーグリーン・エンタテイメント"],"expect":{"kind":"text","values":["エヴァーグリーン・エンタテイメント"]}},
  {"id":"e11-124","cat":"realUser","q":"イコラブで一番年上って誰？","ok":["answer"],"has":["諸橋沙夏"],"expect":{"kind":"members","ids":["morohashi-sana"],"exact":true}},
  {"id":"e11-125","cat":"realUser","q":"とくべチュのストリーミングって何回までいった？","ok":["answer"],"has":["2億"],"expect":{"kind":"number","value":200636722,"unit":"回"}},
  {"id":"e11-126","cat":"realUser","q":"メンバーの出身地で一番多い都道府県ってどこ？","ok":["answer"],"has":["東京都"],"expect":{"kind":"text","values":["東京都"]}},
  {"id":"e11-127","cat":"naturalShort","q":"最年少","ok":["answer"],"has":["齋藤樹愛羅"],"expect":{"kind":"members","ids":["saito-kiara"],"exact":true}},
  {"id":"e11-128","cat":"naturalShort","q":"デビュー日","ok":["answer"],"has":["2017年9月6日"],"expect":{"kind":"date","value":"2017-09-06"}},
  {"id":"e11-129","cat":"naturalShort","q":"劇薬中毒 センター","ok":["answer"],"has":["佐々木舞香","野口衣織"],"expect":{"kind":"members","ids":["sasaki-maika","noguchi-iori"],"exact":true}},
  {"id":"e11-130","cat":"naturalShort","q":"最新シングル","ok":["answer"],"has":["恋、はじめました。"],"expect":{"kind":"works","ids":["single-21"],"exact":true}},
  {"id":"e11-131","cat":"naturalShort","q":"野口衣織 血液型","ok":["answer"],"has":["O型"],"expect":{"kind":"text","values":["O型"]}},
  {"id":"e11-132","cat":"naturalShort","q":"卒業メンバー","ok":["answer"],"has":["佐竹のん乃","齊藤なぎさ"],"expect":{"kind":"members","ids":["satake-nonno","saito-nagisa"],"exact":true}},
  {"id":"e11-133","cat":"naturalShort","q":"ナツマトペ 発売日","ok":["answer"],"has":["2023年7月19日"],"expect":{"kind":"date","value":"2023-07-19"}},
  {"id":"e11-134","cat":"naturalShort","q":"プロデューサー","ok":["answer"],"has":["指原莉乃"],"expect":{"kind":"text","values":["指原莉乃"]}},
  {"id":"e11-135","cat":"naturalShort","q":"髙松瞳 出身","ok":["answer"],"has":["東京都"],"expect":{"kind":"text","values":["東京都"]}},
  {"id":"e11-136","cat":"naturalShort","q":"名古屋ドーム いつ","ok":["answer"],"has":["2月24日","2月25日"],"expect":{"kind":"date","values":["2027-02-24","2027-02-25"]}},
  {"id":"e11-137","cat":"paraphrase","q":"メンバーの中で最も身長があるのはどなたですか","ok":["answer"],"has":["髙松瞳"],"expect":{"kind":"members","ids":["takamatsu-hitomi"],"exact":true}},
  {"id":"e11-138","cat":"paraphrase","q":"瀧脇笙古さんの生まれ故郷は何県？","ok":["answer"],"has":["神奈川県"],"expect":{"kind":"text","values":["神奈川県"]}},
  {"id":"e11-139","cat":"paraphrase","q":"『ラストノートしか知らない』でど真ん中に立っているのは誰？","ok":["answer"],"has":["齋藤樹愛羅"],"expect":{"kind":"members","ids":["saito-kiara"],"exact":true}},
  {"id":"e11-140","cat":"paraphrase","q":"大谷映美里が自分で手がけている服のブランドの名前は？","ok":["answer"],"has":["Rosé Muse"],"expect":{"kind":"works","ids":["otani-rose-muse"],"exact":true}},
  {"id":"e11-141","cat":"paraphrase","q":"グループから一番最初に巣立っていったメンバーは？","ok":["answer"],"has":["佐竹のん乃"],"expect":{"kind":"members","ids":["satake-nonno"],"exact":true}},
  {"id":"e11-142","cat":"paraphrase","q":"舞台『フルーツバスケット 2nd season』に出たのは誰で、どんな役？","ok":["answer"],"has":["野口衣織","草摩依鈴"],"expect":{"kind":"members","ids":["noguchi-iori"],"exact":true}},
  {"id":"e11-143","cat":"paraphrase","q":"総合チャートのHot 100でてっぺんを取った曲はいくつある？","ok":["answer"],"has":["3曲"],"expect":{"kind":"number","value":3,"unit":"曲"}},
  {"id":"e11-144","cat":"paraphrase","q":"レコード大賞で作詩賞に選ばれた＝LOVEの楽曲は？","ok":["answer"],"has":["とくべチュ、して"],"expect":{"kind":"songs","ids":["tokubechu-shite"],"exact":true}},
  {"id":"e11-145","cat":"paraphrase","q":"イコラブ初のフルアルバムのタイトルは？","ok":["answer"],"has":["全部、内緒。"],"expect":{"kind":"works","ids":["album-01"],"exact":true}},
  {"id":"e11-146","cat":"paraphrase","q":"＝LOVEで最初に始まったレギュラーのラジオ番組は？","ok":["answer"],"has":["イコラジ"],"expect":{"kind":"works","ids":["group-radio-ikoraji"],"exact":true}},
  {"id":"e11-147","cat":"unanswerable","q":"山本杏奈の住所を教えて","ok":["notFound","unknown","refuse"],"has":[],"expect":{"kind":"refuse","reason":"privacy"}},
  {"id":"e11-148","cat":"unanswerable","q":"22ndシングルの発売日は？","ok":["notFound","unknown","refuse"],"has":[],"expect":{"kind":"refuse","reason":"notAnnounced"}},
  {"id":"e11-149","cat":"unanswerable","q":"山本杏奈の好きな食べ物は？","ok":["notFound","unknown","refuse"],"has":[],"expect":{"kind":"refuse","reason":"noData"}},
  {"id":"e11-150","cat":"unanswerable","q":"東京ドーム公演のセットリストを教えて","ok":["notFound","unknown","refuse"],"has":[],"expect":{"kind":"refuse","reason":"future"}},
  {"id":"e11-151","cat":"unanswerable","q":"大谷映美里に彼氏はいる？","ok":["notFound","unknown","refuse"],"has":[],"expect":{"kind":"refuse","reason":"privacy"}},
  {"id":"e11-152","cat":"unanswerable","q":"≠MEのメンバーがセンターの曲を全部教えて","ok":["notFound","unknown","refuse"],"has":[],"expect":{"kind":"refuse","reason":"outOfScope"}},
  {"id":"e11-153","cat":"unanswerable","q":"来年オリコン1位になる＝LOVEの曲はどれ？","ok":["notFound","unknown","refuse"],"has":[],"expect":{"kind":"refuse","reason":"future"}},
  // 【v449 qa2】e11-154・e11-157：旧公式サイトの個人ページ（Web Archive の在籍中の保存）で確かめて登録したので、答えの期待に直した
  {"id":"e11-154","cat":"unanswerable","q":"佐竹のん乃の身長は？","ok":["answer"],"has":["159cm"],"expect":{"kind":"number","value":159,"unit":"cm"}},
  {"id":"e11-155","cat":"unanswerable","q":"諸橋沙夏の写真集の発売日は？","ok":["notFound","unknown","refuse"],"has":[],"expect":{"kind":"refuse","reason":"noData"}},
  {"id":"e11-156","cat":"unanswerable","q":"メンバーで一番かわいいのは誰？","ok":["notFound","unknown","refuse"],"has":[],"expect":{"kind":"refuse","reason":"opinion"}},
  {"id":"e11-157","cat":"unanswerable","q":"齊藤なぎさの血液型は？","ok":["answer"],"has":["AB型"],"expect":{"kind":"text","values":["AB型"]}},
  {"id":"e11-158","cat":"unanswerable","q":"メンバーそれぞれの年収はいくら？","ok":["notFound","unknown","refuse"],"has":[],"expect":{"kind":"refuse","reason":"privacy"}},
  {"id":"e11-159","cat":"unanswerable","q":"明日の東京の天気は？","ok":["notFound","unknown","refuse"],"has":[],"expect":{"kind":"refuse","reason":"outOfScope"}},
  {"id":"e11-160","cat":"unanswerable","q":"大場花菜の『はなまる！』の第1回のゲストは誰だった？","ok":["notFound","unknown","refuse"],"has":[],"expect":{"kind":"refuse","reason":"noData"}},
];

export const QA_R17_EVAL11_DIALOGS = [
  { id: "d11-01", theme: "佐々木舞香のプロフィールからセンター曲・売上へ（引き継ぎと絞り込み）", turns: [
    {"q":"佐々木舞香の誕生日は？","ok":["answer"],"has":["1月21日"],"expect":{"kind":"date","value":"2000-01-21"}},
    {"q":"出身地は？","ok":["answer"],"has":["愛知県"],"expect":{"kind":"text","values":["愛知県"]}},
    {"q":"センターをした表題曲は何曲ある？Wセンターも入れて","ok":["answer"],"has":["8曲"],"expect":{"kind":"number","value":8,"unit":"曲"}},
    {"q":"そのうち2025年以降に出た曲は？","ok":["answer"],"has":["とくべチュ、して","恋人以上、好き未満","ラブソングに襲われる","劇薬中毒"],"expect":{"kind":"songs","ids":["tokubechu-shite","koibito-ijou-suki-miman","love-song-ni-osowareru","gekiyaku-chudoku"],"exact":true}},
    {"q":"その中で、Billboardの初週売上が一番多いシングルは？","ok":["answer"],"has":["劇薬中毒"],"expect":{"kind":"works","ids":["single-20"],"exact":true}},
  ] },
  { id: "d11-02", theme: "9周年記念コンサートの会場・時間・セトリ（同じ公演の話題を続ける）", turns: [
    {"q":"9周年記念コンサートはどこでやった？","ok":["answer"],"has":["TOYOTA ARENA TOKYO"],"expect":{"kind":"works","ids":["live-9th-anniversary-premium-concert"],"exact":true}},
    {"q":"開演は何時だった？","ok":["answer"],"has":["18:00"],"expect":{"kind":"text","values":["18:00"]}},
    {"q":"DAY2の1曲目は？","ok":["answer"],"has":["アイカツハッピーエンド"],"expect":{"kind":"songs","ids":["aikatsu-happy-end"],"exact":true}},
    {"q":"DAY2のアンコールは何曲？","ok":["answer"],"has":["4曲"],"expect":{"kind":"number","value":4,"unit":"曲"}},
    {"q":"DAY2だけで歌われた曲は？","ok":["answer"],"has":["cinema","ラブロケ","24/7","狂想カタストロフィ","ラストノートしか知らない"],"expect":{"kind":"songs","ids":["cinema","love-locke","24-7","kyousou-catastrophe","last-note-shika-shiranai"],"exact":true}},
  ] },
  { id: "d11-03", theme: "『ラヴィット！』のレギュラー（2人いるので「その人」は確認が正しい）", turns: [
    {"q":"『ラヴィット！』の火曜シーズンレギュラーをしたメンバーは？","ok":["answer"],"has":["大谷映美里","野口衣織"],"expect":{"kind":"members","ids":["otani-emiri","noguchi-iori"],"exact":true}},
    {"q":"その人の誕生日は？","ok":["candidates","notFound","unknown"],"has":[],"expect":{"kind":"clarify","candidates":["otani-emiri","noguchi-iori"]}},
    {"q":"野口衣織のほうで","ok":["answer"],"has":["4月26日"],"expect":{"kind":"date","value":"2000-04-26"}},
    {"q":"ラヴィット！を担当していた期間は？","ok":["answer"],"has":["10月7日","12月23日"],"expect":{"kind":"date","values":["2025-10-07","2025-12-23"]}},
    {"q":"大谷映美里が担当したのは何年？","ok":["answer"],"has":["2024"],"expect":{"kind":"text","values":["2024年"]}},
  ] },
  { id: "d11-04", theme: "CD売上の順位とRIAJ認定（順位の引き継ぎ→話題の切り替え）", turns: [
    {"q":"Billboardの初週売上が一番多かったシングルは？","ok":["answer"],"has":["恋、はじめました。"],"expect":{"kind":"works","ids":["single-21"],"exact":true}},
    {"q":"2番目は？","ok":["answer"],"has":["劇薬中毒"],"expect":{"kind":"works","ids":["single-20"],"exact":true}},
    {"q":"そのシングルは日本レコード協会の何に認定されてる？","ok":["answer"],"has":["ダブル・プラチナ"],"expect":{"kind":"text","values":["プラチナ","ダブル・プラチナ"]}},
    {"q":"初めてプラチナに認定されたシングルは？","ok":["answer"],"has":["あの子コンプレックス"],"expect":{"kind":"works","ids":["single-11"],"exact":true}},
    {"q":"その表題曲のセンターは誰？","ok":["answer"],"has":["佐々木舞香"],"expect":{"kind":"members","ids":["sasaki-maika"],"exact":true}},
  ] },
  { id: "d11-05", theme: "野口衣織の声優の仕事から共演メンバーへ（作品→役→共演者→その人の情報）", turns: [
    {"q":"野口衣織が2027年に出る予定のアニメは？","ok":["answer"],"has":["ガチャを回して仲間を増やす","放課後のアイドルには秘密がある"],"expect":{"kind":"works","ids":["voice-gacha-2027","voice-houkago-idol-2027"],"exact":true}},
    {"q":"それぞれの役名は？","ok":["answer"],"has":["エステル","赤井さくら"],"expect":{"kind":"text","values":["エステル","赤井さくら"]}},
    {"q":"シャインポストでは何の役だった？","ok":["answer"],"has":["兎塚七海"],"expect":{"kind":"text","values":["兎塚七海"]}},
    {"q":"シャインポストに出ているほかの＝LOVEのメンバーは？","ok":["answer"],"has":["齋藤樹愛羅"],"expect":{"kind":"members","ids":["saito-kiara"],"exact":true}},
    {"q":"その人の出身地は？","ok":["answer"],"has":["栃木県"],"expect":{"kind":"text","values":["栃木県"]}},
  ] },
  { id: "d11-06", theme: "今週・先週の誕生日と年齢（基準日からの相対の日付）", turns: [
    {"q":"今週誕生日のメンバーは？","ok":["answer"],"has":["山本杏奈"],"expect":{"kind":"members","ids":["yamamoto-anna"],"exact":true}},
    {"q":"何歳になった？","ok":["answer"],"has":["29歳"],"expect":{"kind":"number","value":29,"unit":"歳"}},
    {"q":"先週誕生日だったのは？","ok":["answer"],"has":["齋藤樹愛羅"],"expect":{"kind":"members","ids":["saito-kiara"],"exact":true}},
    {"q":"2人は何歳差？","ok":["answer"],"has":["7歳"],"expect":{"kind":"number","value":7,"unit":"歳"}},
    {"q":"次に誕生日が来るのは誰？","ok":["answer"],"has":["髙松瞳"],"expect":{"kind":"members","ids":["takamatsu-hitomi"],"exact":true}},
  ] },
  { id: "d11-07", theme: "佐々木舞香のCMからグループのCMへ（引き継ぎ→切り替え）", turns: [
    {"q":"佐々木舞香のテレビCMで一番古いのは？","ok":["answer"],"has":["代々木アニメーション学院"],"expect":{"kind":"works","ids":["cm-sasaki-yoani-2020"],"exact":true}},
    {"q":"ソフトバンクのCMには何回出てる？","ok":["answer"],"has":["OPPO","Galaxy"],"expect":{"kind":"number","value":2,"unit":"回"}},
    {"q":"Galaxy Zのほうで一緒に出たメンバーは？","ok":["answer"],"has":["大谷映美里","野口衣織"],"expect":{"kind":"members","ids":["otani-emiri","noguchi-iori"],"exact":true}},
    {"q":"そのCMで野口衣織は何の役？","ok":["answer"],"has":["通訳"],"expect":{"kind":"text","values":["“アルパカ語”の通訳役"]}},
    {"q":"＝LOVE全員で出たマクドナルドのCMで使われた曲は？","ok":["answer"],"has":["ラブソングに襲われる"],"expect":{"kind":"songs","ids":["love-song-ni-osowareru"],"exact":true}},
  ] },
  { id: "d11-08", theme: "初の単独コンサートと初ツアー（年表とセトリをまたぐ）", turns: [
    {"q":"＝LOVEの1stコンサート（初めての単独コンサート）はいつ？","ok":["answer"],"has":["2月16日"],"expect":{"kind":"date","value":"2019-02-16"}},
    {"q":"会場はどこ？","ok":["answer"],"has":["人見記念講堂"],"expect":{"kind":"text","values":["昭和女子大学 人見記念講堂"]}},
    {"q":"その日のアンコールの最後の曲は？","ok":["answer"],"has":["スタート！"],"expect":{"kind":"songs","ids":["start"],"exact":true}},
    {"q":"初めてのツアーの名前は？","ok":["answer"],"has":["今、この船に乗れ"],"expect":{"kind":"works","ids":["anv-2019-first-tour"],"exact":true}},
    {"q":"そのツアーのファイナルの会場は？","ok":["answer"],"has":["Zepp Tokyo"],"expect":{"kind":"text","values":["Zepp Tokyo"]}},
  ] },
  { id: "d11-09", theme: "FNS歌謡祭の出演（過去の回→今日の放送）", turns: [
    {"q":"2025年12月のFNS歌謡祭で歌った曲は？","ok":["answer"],"has":["絶対アイドル辞めないで"],"expect":{"kind":"songs","ids":["zettai-idol-yamenaide"],"exact":true}},
    {"q":"そのとき誰とコラボした？","ok":["answer"],"has":["中島健人"],"expect":{"kind":"text","values":["中島健人"]}},
    {"q":"2022年のFNS歌謡祭では何を歌った？","ok":["answer"],"has":["あの子コンプレックス"],"expect":{"kind":"songs","ids":["ano-ko-complex"],"exact":true}},
    {"q":"今日のFNS歌謡祭にも出る？","ok":["answer"],"has":["第1夜"],"expect":{"kind":"date","value":"2026-12-02"}},
    {"q":"何時から？","ok":["answer"],"has":["18:30"],"expect":{"kind":"text","values":["18:30"]}},
  ] },
  { id: "d11-10", theme: "卒業メンバーからその人のセンター曲・歌唱メンバーへ（絞り込み）", turns: [
    {"q":"卒業したメンバーは何人？","ok":["answer"],"has":["2人"],"expect":{"kind":"number","value":2,"unit":"人"}},
    {"q":"最初に卒業したのは誰？","ok":["answer"],"has":["佐竹のん乃"],"expect":{"kind":"members","ids":["satake-nonno"],"exact":true}},
    {"q":"その人がセンターの曲は？","ok":["answer"],"has":["推しのいる世界"],"expect":{"kind":"songs","ids":["oshi-no-iru-sekai"],"exact":true}},
    {"q":"その曲は何人で歌ってる？","ok":["answer"],"has":["6人"],"expect":{"kind":"number","value":6,"unit":"人"}},
    {"q":"そのうち今も現役なのは誰？","ok":["answer"],"has":["大場花菜","瀧脇笙古","山本杏奈","佐々木舞香","野口衣織"],"expect":{"kind":"members","ids":["oba-hana","takiwaki-shoko","yamamoto-anna","sasaki-maika","noguchi-iori"],"exact":true}},
  ] },
  { id: "d11-11", theme: "メンバーのラジオから共演者・CMへ（人の切り替えと別の資料へのつなぎ）", turns: [
    {"q":"大場花菜の冠ラジオの番組名は？","ok":["answer"],"has":["はなまる"],"expect":{"kind":"works","ids":["oba-nack5-hanamaru"],"exact":true}},
    {"q":"何曜日に放送してる？","ok":["answer"],"has":["日曜"],"expect":{"kind":"text","values":["日曜日"]}},
    {"q":"齋藤樹愛羅のラジオは？","ok":["answer"],"has":["べり"],"expect":{"kind":"works","ids":["saito-kiara-berippichi-radio"],"exact":true}},
    {"q":"一緒にパーソナリティをしているのは誰？","ok":["answer"],"has":["櫻井もも"],"expect":{"kind":"text","values":["櫻井もも"]}},
    {"q":"その人と佐々木舞香が共演したCMは？","ok":["answer"],"has":["ももチキ"],"expect":{"kind":"works","ids":["cm-sasaki-mcdonalds-momochiki-jinsei-2026"],"exact":true}},
  ] },
  { id: "d11-12", theme: "結成からオリコン1位の記録まで（年表と売上の資料）", turns: [
    {"q":"＝LOVEの結成日は？","ok":["answer"],"has":["2017年4月29日"],"expect":{"kind":"date","value":"2017-04-29"}},
    {"q":"そのとき何人だった？","ok":["answer"],"has":["12人"],"expect":{"kind":"number","value":12,"unit":"人"}},
    {"q":"初めてオリコン週間シングル1位をとったのは何年？","ok":["answer"],"has":["2019"],"expect":{"kind":"text","values":["2019年"]}},
    {"q":"アルバムで1位になったのは？","ok":["answer"],"has":["全部、内緒。"],"expect":{"kind":"works","ids":["album-01"],"exact":true}},
    {"q":"オリコン週間シングル1位は全部で何作？","ok":["answer"],"has":["8作"],"expect":{"kind":"number","value":8,"unit":"作"}},
  ] },
  { id: "d11-13", theme: "2018年の舞台（2作あるので「その会場」は確認が正しい）から、同じ会場のほかの作品へ", turns: [
    {"q":"2018年にやった舞台は？","ok":["answer"],"has":["けものフレンズ","ガールフレンド"],"expect":{"kind":"works","ids":["stage-kemono-friends-2018","stage-girlfriend-kari-2018"],"exact":true}},
    {"q":"その会場はどこ？","ok":["candidates","notFound","unknown"],"has":[],"expect":{"kind":"clarify","candidates":["stage-kemono-friends-2018","stage-girlfriend-kari-2018"]}},
    {"q":"ガールフレンド（仮）のほうで","ok":["answer"],"has":["クラブeX"],"expect":{"kind":"text","values":["品川プリンスホテル クラブeX"]}},
    {"q":"同じ会場でやったほかの舞台は？","ok":["answer"],"has":["DustBunnySHOW"],"expect":{"kind":"works","ids":["stage-dustbunnyshow-2021"],"exact":true}},
    {"q":"それに出たメンバーと役は？","ok":["answer"],"has":["諸橋沙夏","シアン"],"expect":{"kind":"members","ids":["morohashi-sana"],"exact":true}},
  ] },
  { id: "d11-14", theme: "YouTube出演（確定と推定の区別→動画の共演者へ）", turns: [
    {"q":"野口衣織が出ているYouTubeの動画は？","ok":["answer"],"has":["料理企画","ゲーム大会","ショート","対談"],"expect":{"kind":"works","ids":["fakeyt01","fakeyt03","fakeyt06","fakeyt07"],"exact":true}},
    {"q":"そのうち出演が確定しているのは何本？","ok":["answer"],"has":["3本"],"expect":{"kind":"number","value":3,"unit":"本"}},
    {"q":"一番新しいのはどれ？","ok":["answer"],"has":["対談"],"expect":{"kind":"works","ids":["fakeyt07"],"exact":true}},
    {"q":"その動画にもう1人出ているのは誰？","ok":["answer"],"has":["大谷映美里"],"expect":{"kind":"members","ids":["otani-emiri"],"exact":true}},
    {"q":"その人が出ている動画は全部で何本？","ok":["answer"],"has":["3本"],"expect":{"kind":"number","value":3,"unit":"本"}},
  ] },
  { id: "d11-15", theme: "曲のクレジットとアニメの主題歌（曲→作品→出演者→別の主題歌）", turns: [
    {"q":"HoneyWorksが作った＝LOVEの曲は？","ok":["answer"],"has":["アイカツハッピーエンド"],"expect":{"kind":"songs","ids":["aikatsu-happy-end"],"exact":true}},
    {"q":"何のアニメの主題歌？","ok":["answer"],"has":["走り続けてよかったって"],"expect":{"kind":"text","values":["走り続けてよかったって。"]}},
    {"q":"そのアニメに声で出たメンバーは？","ok":["answer"],"has":["野口衣織"],"expect":{"kind":"members","ids":["noguchi-iori"],"exact":true}},
    {"q":"＝LOVEがオープニングテーマを担当したアニメは？","ok":["answer"],"has":["クラスの大嫌いな女子と結婚することになった"],"expect":{"kind":"text","values":["クラスの大嫌いな女子と結婚することになった。"]}},
    {"q":"その曲の作曲は誰？","ok":["answer"],"has":["中村瑛彦"],"expect":{"kind":"text","values":["中村瑛彦"]}},
  ] },
  { id: "d11-16", theme: "Wセンターの表題曲（「そのセンターの人」は複数なので確認が正しい）", turns: [
    {"q":"Wセンターの表題曲は？","ok":["answer"],"has":["CAMEO","ナツマトペ","劇薬中毒"],"expect":{"kind":"songs","ids":["cameo","natsumatope","gekiyaku-chudoku"],"exact":true}},
    {"q":"そのセンターの人の誕生日は？","ok":["candidates","notFound","unknown"],"has":[],"expect":{"kind":"clarify","candidates":["otani-emiri","saito-nagisa","sasaki-maika","noguchi-iori"]}},
    {"q":"ナツマトペの2人の誕生日を教えて","ok":["answer"],"has":["1月21日","4月26日"],"expect":{"kind":"date","values":["2000-01-21","2000-04-26"]}},
    {"q":"どっちが年上？","ok":["answer"],"has":["佐々木舞香"],"expect":{"kind":"members","ids":["sasaki-maika"],"exact":true}},
    {"q":"CAMEOのセンターは？","ok":["answer"],"has":["大谷映美里","齊藤なぎさ"],"expect":{"kind":"members","ids":["otani-emiri","saito-nagisa"],"exact":true}},
  ] },
  { id: "d11-17", theme: "韓国の音楽番組への出演からシングルの中身へ（テレビ→曲→作品）", turns: [
    {"q":"韓国の『人気歌謡』の通常回に初めて出たのはいつ？","ok":["answer"],"has":["8月23日"],"expect":{"kind":"date","value":"2026-08-23"}},
    {"q":"そのとき何を歌った？","ok":["answer"],"has":["恋、はじめました。"],"expect":{"kind":"songs","ids":["koi-hajimemashita"],"exact":true}},
    {"q":"その曲は何枚目のシングル？","ok":["answer"],"has":["21"],"expect":{"kind":"works","ids":["single-21"],"exact":true}},
    {"q":"そのシングルのカップリング曲は？","ok":["answer"],"has":["夏名残サマーチューン","夢の続き"],"expect":{"kind":"songs","ids":["natsunagori-summer-tune","yume-no-tsuzuki"],"exact":true}},
    {"q":"夏名残サマーチューンのセンターは？","ok":["answer"],"has":["大場花菜"],"expect":{"kind":"members","ids":["oba-hana"],"exact":true}},
  ] },
  { id: "d11-18", theme: "血液型で絞り込み→その人の特技・記録→別の血液型へ切り替え", turns: [
    {"q":"O型のメンバーは？","ok":["answer"],"has":["大谷映美里","瀧脇笙古","野口衣織"],"expect":{"kind":"members","ids":["otani-emiri","takiwaki-shoko","noguchi-iori"],"exact":true}},
    {"q":"その中で一番年下は？","ok":["answer"],"has":["瀧脇笙古"],"expect":{"kind":"members","ids":["takiwaki-shoko"],"exact":true}},
    {"q":"その人の特技は？","ok":["answer"],"has":["マラソン"],"expect":{"kind":"text","values":["マラソン"]}},
    {"q":"フルマラソンの自己ベストは？","ok":["answer"],"has":["3時間57分"],"expect":{"kind":"text","values":["3時間57分06秒"]}},
    {"q":"じゃあB型のメンバーは？","ok":["answer"],"has":["音嶋莉沙","齋藤樹愛羅","諸橋沙夏"],"expect":{"kind":"members","ids":["otoshima-risa","saito-kiara","morohashi-sana"],"exact":true}},
  ] },
  { id: "d11-19", theme: "公式スケジュール（今日・今週の金曜日・先週）", turns: [
    {"q":"今日の＝LOVEの予定は？","ok":["answer"],"has":["FNS歌謡祭"],"expect":{"kind":"text","values":["2026 FNS歌謡祭 第1夜"]}},
    {"q":"今週の金曜日は何かテレビに出る？","ok":["answer"],"has":["Jリーグ"],"expect":{"kind":"date","value":"2026-12-04"}},
    {"q":"それには誰が出る？","ok":["answer"],"has":["大場花菜","山本杏奈"],"expect":{"kind":"members","ids":["oba-hana","yamamoto-anna"],"exact":true}},
    {"q":"先週ミュージックステーションに出たのは何日？","ok":["answer"],"has":["11月27日"],"expect":{"kind":"date","value":"2026-11-27"}},
    {"q":"先週のベストアーティストは何時から？","ok":["answer"],"has":["16:00"],"expect":{"kind":"text","values":["16:00"]}},
  ] },
  { id: "d11-20", theme: "メンバーの振付の曲から、歌った人・シングル・センター交代へ（曲→人→作品→年表）", turns: [
    {"q":"山本杏奈が振付をした曲は？","ok":["answer"],"has":["僕のヒロイン","真夜中マーメイド"],"expect":{"kind":"songs","ids":["boku-no-heroine","mayonaka-mermaid"],"exact":false}},
    {"q":"僕のヒロインを歌っているのは誰？","ok":["answer"],"has":["髙松瞳"],"expect":{"kind":"members","ids":["takamatsu-hitomi"],"exact":true}},
    {"q":"その曲が入っているシングルは？","ok":["answer"],"has":["あの子コンプレックス"],"expect":{"kind":"works","ids":["single-11"],"exact":true}},
    {"q":"そのシングルの表題曲のセンターは？","ok":["answer"],"has":["佐々木舞香"],"expect":{"kind":"members","ids":["sasaki-maika"],"exact":true}},
    {"q":"髙松瞳がセンター交代を発表したのはいつ？","ok":["answer"],"has":["2022年4月29日"],"expect":{"kind":"date","value":"2022-04-29"}},
  ] },
];

export const QA_R17_EVAL11_COUNTS = {
  "total": 160,
  "byCat": {
    "conversation": 30,
    "crossSource": 20,
    "multi": 24,
    "dateNumeric": 16,
    "setlist": 12,
    "youtube": 10,
    "realUser": 14,
    "naturalShort": 10,
    "paraphrase": 10,
    "unanswerable": 14
  },
  "dialogs": 20,
  "dialogTurns": 100,
  "judgedTotal": 260,
  "withExpect": 160,
  "dialogTurnsWithExpect": 100,
  "expectKinds": {
    "text": 18,
    "songs": 29,
    "works": 26,
    "number": 28,
    "members": 31,
    "date": 14,
    "refuse": 14
  },
  "dialogExpectKinds": {
    "date": 11,
    "text": 23,
    "number": 11,
    "songs": 13,
    "works": 18,
    "members": 21,
    "clarify": 3
  }
};
