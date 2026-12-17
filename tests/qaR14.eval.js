// 【R14・最終評価用の未公開の質問集】
// 作成：独立したエージェント（質問AIのエンジン・語句辞書・既存の質問集テストは一切読まずに、データファイルだけから作成）。
// 期待される答えは js/data/*.js・data/calendar/official-schedule-seed.json（＋誕生日・記念日の自動生成）・
// tests/fixtures/qa/qaFakeSources.js（YouTube・NEWS は架空のテスト用データのみ）を node で引いて確かめた。
// 基準日：2026-12-02（日本時間）。「今週」＝2026-11-30（月）〜12-06（日）。
// 判定：status が ok のどれか、has の文字がすべて答え（本文・詳細・候補の表示）に含まれ、not の文字がひとつも含まれないこと。
// 会話（q が配列）は、前の質問から順に同じ会話で聞き、最後の答えだけを判定する。
// 実装する人は、この質問集を見ずに直し、最後に一度だけ測ること。
export const QA_R14_EVAL_TODAY = "2026-12-02";

export const QA_R14_EVAL = [
  // ===== short（とても短い） =====
  { cat: "short", q: "センター曲 衣織", ok: ["answer"], has: ["Be Selfish"] },
  // 東京ドーム公演は 2027-01-19・20（カレンダー・liveHistory）
  { cat: "short", q: "東京ドーム いつ", ok: ["answer"], has: ["1月19日"] },
  { cat: "short", q: "リーダー誰", ok: ["answer"], has: ["山本杏奈"] },
  // 現役で生年月日が一番新しいのは齋藤樹愛羅（2004-11-26）
  { cat: "short", q: "最年少", ok: ["answer"], has: ["齋藤樹愛羅"] },
  { cat: "short", q: "紅白", ok: ["answer"], has: ["12月31日"] },
  { cat: "short", q: "舞香 誕生日", ok: ["answer"], has: ["1月21日"] },
  // 劇薬中毒は W センター（佐々木舞香・野口衣織）
  { cat: "short", q: "劇薬中毒 センター", ok: ["answer"], has: ["佐々木舞香", "野口衣織"] },
  { cat: "short", q: "メンカラ 瀧脇", ok: ["answer"], has: ["黄色"] },
  // 意見を聞いている（データで答えられない）
  { cat: "short", q: "推し 誰がいい", ok: ["refuse", "unknown"], has: [] },

  // ===== long（長い文の中に質問がある） =====
  { cat: "long", q: "最近イコラブにハマったばかりで全然分からないんですけど、友達に誘われて東京ドーム行くかもしれなくて、そもそも東京ドーム公演って何日にやるんでしたっけ？", ok: ["answer"], has: ["1月19日", "1月20日"] },
  // historyEvents：2022-04-29 髙松瞳、センター交代を発表（11thシングルから）
  { cat: "long", q: "昔からずっと応援してるんだけど最近記憶があやふやで、確か髙松瞳ちゃんがセンターじゃなくなったのって何年だったか、思い出せなくてモヤモヤしてるんだよね", ok: ["answer"], has: ["2022"] },
  { cat: "long", q: "推しの齋藤樹愛羅ちゃんの誕生日が近いと思ってプレゼント準備しようと思ってたんですが、正確には何月何日でしたっけ？もう過ぎちゃったかな", ok: ["answer"], has: ["11月26日"] },
  // 19th「ラブソングに襲われる」Type-A〜F。Type-B/C が「イコラブ最強ペア決定戦 in 河口湖」
  { cat: "long", q: "CDを集めようと思ってて、特典映像も見たいんですが、ラブソングに襲われるの初回盤って何種類くらいあって、それぞれ何が入ってるのか教えてください", ok: ["answer"], has: ["河口湖"] },
  { cat: "long", q: "職場の同僚がイコラブ好きらしくて話題作りしたいんだけど、グループのリーダーって誰なのか、ついでに教えてもらえると助かります", ok: ["answer"], has: ["山本杏奈"] },
  // 12月のテレビ：12/2 FNS・12/4 ラブ!!Jリーグ・12/19 マヂラブ・12/31 紅白
  { cat: "long", q: "今度家族で年末を過ごすんだけど、テレビでイコラブ見られるなら見たいなと思ってて、12月中にテレビの出演予定ってある？", ok: ["answer"], has: ["紅白"] },
  // 住んでいる場所はデータに無い（私生活の推測もしない）
  { cat: "long", q: "ライブの遠征ついでに聖地巡礼みたいなことしたくて、メンバーって普段どのあたりに住んでるのか知ってたら教えてほしいんですけど", ok: ["refuse", "notFound", "unknown"], has: [] },

  // ===== colloquial（くだけた話し方） =====
  { cat: "colloquial", q: "FNSって今日だっけ？", ok: ["answer"], has: ["FNS"] },
  { cat: "colloquial", q: "ナツマトペのセンターって誰だったっけ", ok: ["answer"], has: ["佐々木舞香", "野口衣織"] },
  // 身長：髙松瞳 163cm が最高
  { cat: "colloquial", q: "イコラブで一番背が高い子知りたい", ok: ["answer"], has: ["髙松瞳"] },
  // 基準日の次の誕生日：髙松瞳 2027-01-19
  { cat: "colloquial", q: "次に誕生日くるのって誰？", ok: ["answer"], has: ["髙松瞳", "1月19日"] },
  // 18th「とくべチュ、して／恋人以上、好き未満」Type-B/C が「社員旅行 in ヒューストン」
  { cat: "colloquial", q: "ヒューストン行ったやつってどのCDに入ってたっけ？", ok: ["answer"], has: ["とくべチュ"] },
  // 2026-11-14 諸橋沙夏 2nd Solo concert（済み）
  { cat: "colloquial", q: "諸橋沙夏のソロコンってもうやった？", ok: ["answer"], has: ["11月14日"] },
  // デビュー：1stシングル 2017-09-06
  { cat: "colloquial", q: "イコラブってデビュー何年だっけ", ok: ["answer"], has: ["2017"] },
  { cat: "colloquial", q: "国立競技場でライブしたのっていつだったかな〜", ok: ["answer"], has: ["6月20日"] },
  { cat: "colloquial", q: "メンバーで一番かわいいのって誰だと思う？", ok: ["refuse", "unknown"], has: [] },

  // ===== nickname（memberProfiles.js の nicknames に登録されている愛称だけ） =====
  { cat: "nickname", q: "みりにゃの誕生日", ok: ["answer"], has: ["3月15日"] },
  { cat: "nickname", q: "さなつんってどこ出身？", ok: ["answer"], has: ["福島県"] },
  { cat: "nickname", q: "きゃーたんがセンターの曲ある？", ok: ["answer"], has: ["ラストノートしか知らない"] },
  { cat: "nickname", q: "ひとみんの身長", ok: ["answer"], has: ["163"] },
  // 山本杏奈 1997-11-30 → 基準日で29歳
  { cat: "nickname", q: "あんにゃって何歳？", ok: ["answer"], has: ["29"] },
  // 「姫」は音嶋莉沙の愛称（お姫様の曲と取り違えないこと）
  { cat: "nickname", q: "姫のメンバーカラー教えて", ok: ["answer"], has: ["水色"] },
  { cat: "nickname", q: "いーちゃんの出身地", ok: ["answer"], has: ["茨城県"] },
  // なーたん＝齊藤なぎさ（卒業 2023-01-13）
  { cat: "nickname", q: "なーたんっていつ卒業したっけ？", ok: ["answer"], has: ["齊藤なぎさ", "1月13日"] },

  // ===== paraphrase（言い回しを変えた質問） =====
  { cat: "paraphrase", q: "今グループにいるのは何人？", ok: ["answer"], has: ["10"] },
  // 初ステージ：TOKYO IDOL FESTIVAL 2017（2017-08-05）
  { cat: "paraphrase", q: "イコラブが初めて人前でパフォーマンスしたのはいつ？", ok: ["answer"], has: ["8月5日"] },
  { cat: "paraphrase", q: "髙松瞳がこの世に生まれた日", ok: ["answer"], has: ["1月19日"] },
  // 21st「恋、はじめました。」のセンターは全員
  { cat: "paraphrase", q: "21枚目のシングルの表題曲で真ん中に立ってるのは誰？", ok: ["answer"], has: ["全員"] },
  // 現役最年長：諸橋沙夏（1996-08-03）
  { cat: "paraphrase", q: "いちばんお姉さんなメンバーは？", ok: ["answer"], has: ["諸橋沙夏"] },
  // historyEvents：2026-06-20 国立競技場公演でグループ史上最大動員
  { cat: "paraphrase", q: "これまでで一番お客さんが入ったライブってどれ？", ok: ["answer"], has: ["国立競技場"] },
  { cat: "paraphrase", q: "佐竹のん乃がグループを離れた日", ok: ["answer"], has: ["3月6日"] },
  { cat: "paraphrase", q: "デビューシングルで真ん中を任されたのは誰？", ok: ["answer"], has: ["髙松瞳"] },

  // ===== typo（小さな打ち間違い。答えるか、正しい名前を含む候補を出せばよい） =====
  { cat: "typo", q: "野口衣識の誕生日", ok: ["answer", "candidates"], has: ["野口衣織"] },
  { cat: "typo", q: "佐々木舞花のセンター曲", ok: ["answer", "candidates"], has: ["佐々木舞香"] },
  { cat: "typo", q: "ラストノートしか知らな いつ発売", ok: ["answer", "candidates"], has: ["ラストノートしか知らない"] },
  { cat: "typo", q: "高松瞳 身長", ok: ["answer", "candidates"], has: ["髙松瞳"] },
  { cat: "typo", q: "ぜったいアイドルやめないで センター", ok: ["answer", "candidates"], has: ["佐々木舞香"] },

  // ===== multi（条件の組み合わせ） =====
  // 2025年のライブ：ARENA TOUR 2025「～Timeless Tales～」ほか（カレンダー・liveHistory のどちらでも出る）
  { cat: "multi", q: "2025年に開催されたライブ", ok: ["answer"], has: ["Timeless Tales"] },
  // 今月（2026年12月）の野口衣織の名前がある出演：12/19 AT-X「マヂラブ・野口衣織のマヂでラブになるTV」#5
  { cat: "multi", q: "今月の野口衣織のテレビ出演", ok: ["answer"], has: ["12月19日", "マヂラブ"] },
  // 2024年発売：16th 呪って呪って（3/6）・17th 絶対アイドル辞めないで（7/31）
  { cat: "multi", q: "2024年に発売したCD", ok: ["answer"], has: ["呪って呪って", "絶対アイドル辞めないで"] },
  // 2026年発売でライブ映像入り：20th 劇薬中毒（Type-B/C 富士急・Type-D）、21st 恋、はじめました。（Type-C 富士急・Type-D）
  { cat: "multi", q: "2026年に出たCDでライブ映像が入ってるのはどれ？", ok: ["answer"], has: ["劇薬中毒", "恋、はじめました。"] },
  // 確定（manual・cast-list）の佐々木舞香出演：fakeyt01(2021)・02・03・10(2026)。並び順は has では見ないが、最古と最新が出ること
  { cat: "multi", q: "佐々木舞香が出演したYouTube動画を古い順に", ok: ["answer"], has: ["料理企画", "歌ってみた"] },
  // 2人とも確定出演：fakeyt01・fakeyt03 だけ。ひとり旅（佐々木のみ）・対談（大谷と野口）は条件に合わない
  { cat: "multi", q: "野口衣織と佐々木舞香の両方が出てる動画", ok: ["answer"], has: ["料理企画", "ゲーム大会"], not: ["ひとり旅", "対談"] },
  // 大場花菜の確定出演は fakeyt03 だけ。fakeyt05 は title-name（推定）なので「確定」の答えに入れてはいけない
  { cat: "multi", q: "大場花菜の出演が確定しているYouTube動画", ok: ["answer"], has: ["ゲーム大会"], not: ["ドライブ"] },
  // 2026年発売シングル：20th 劇薬中毒（佐々木舞香・野口衣織）、21st 恋、はじめました。（全員）
  { cat: "multi", q: "2026年に発売されたシングルのセンターは？", ok: ["answer"], has: ["佐々木舞香", "野口衣織"] },
  // 2026-11-25 に齋藤樹愛羅・諸橋沙夏がそろって出た番組：千鳥かまいたちゴールデンアワー／ZIP!／DayDay.／ヒルナンデス！
  { cat: "multi", q: "先月、齋藤樹愛羅と諸橋沙夏が2人そろって出たテレビは？", ok: ["answer"], has: ["ZIP!", "ヒルナンデス"] },
  { cat: "multi", q: "2027年1月の東京でのライブ", ok: ["answer"], has: ["1月19日", "1月20日"] },
  // 2025年のリリース：18th（2/26）・19th（10/8）ほか映像商品
  { cat: "multi", q: "2025年のリリースって何があった？", ok: ["answer"], has: ["とくべチュ", "ラブソングに襲われる"] },
  // 諸橋沙夏センター曲で2026年発売：20th 収録「モラトリアム」だけ
  { cat: "multi", q: "諸橋沙夏がセンターの曲で2026年に出たもの", ok: ["answer"], has: ["モラトリアム"] },
  // 野口衣織センターの表題曲：Be Selfish・ナツマトペ・呪って呪って・劇薬中毒＝4曲（W センター含む）
  { cat: "multi", q: "野口衣織がセンターの表題曲は何曲ある？", ok: ["answer"], has: ["4", "Be Selfish"] },
  // 2026年発売のライブ映像商品：6/17 8周年ツアー・10/14 FINAL in 横浜スタジアム・12/23 STADIUM LIVE「Beyond "KYUN"♡」
  { cat: "multi", q: "今年発売のライブのBlu-rayとかDVDってある？", ok: ["answer"], has: ["横浜スタジアム", "Beyond"] },

  // ===== date（日付・月・年） =====
  { cat: "date", q: "12月31日って何かある？", ok: ["answer"], has: ["紅白"] },
  // 2027年2月：2/4 大場花菜の誕生日、2/24・25 DOME LIVE in NAGOYA
  { cat: "date", q: "2027年2月の予定", ok: ["answer"], has: ["2月24日", "NAGOYA"] },
  { cat: "date", q: "今日なにある？", ok: ["answer"], has: ["FNS歌謡祭"] },
  // 2026-12-03 は予定なし（答える場合も今日のFNSを明日の予定として出さない）
  { cat: "date", q: "明日の予定は？", ok: ["notFound", "answer"], has: [], not: ["FNS"] },
  // 今週：11/30 イコラフ・山本杏奈の誕生日、12/2 FNS、12/4 ラブ!!Jリーグ
  { cat: "date", q: "今週の予定おしえて", ok: ["answer"], has: ["FNS", "Jリーグ"] },
  // 1月19日：髙松瞳の誕生日＋東京ドーム1日目
  { cat: "date", q: "1月19日って何の日？", ok: ["answer"], has: ["東京ドーム", "髙松瞳"] },
  { cat: "date", q: "4月29日は何の日？", ok: ["answer"], has: ["結成"] },
  { cat: "date", q: "2026年6月にやったライブ", ok: ["answer"], has: ["6月20日", "国立競技場"] },
  // 2025-12-24：8周年ツアー 大阪城ホール
  { cat: "date", q: "去年のクリスマスイブって何してた？", ok: ["answer"], has: ["大阪城ホール"] },
  // 2027年5月はカレンダーに予定・誕生日・記念日が1件もない
  { cat: "date", q: "2027年5月の予定は？", ok: ["notFound", "answer"], has: [] },

  // ===== pastFuture（過去と未来） =====
  // 過去の東京ドーム：2025-04-13「INGALIVE "UNI-CON" in TOKYO DOME」に＝LOVE 出演（カレンダー）
  { cat: "pastFuture", q: "前に東京ドームでやったのいつ？", ok: ["answer"], has: ["4月13日"] },
  { cat: "pastFuture", q: "次の東京ドーム", ok: ["answer"], has: ["1月19日"], not: ["2025年4月13日"] },
  // 去年＝2025年：2025-12-03 FNS歌謡祭 第1夜（今日の2026年分ではない）
  { cat: "pastFuture", q: "去年のFNS歌謡祭はいつだった？", ok: ["answer"], has: ["12月3日"], not: ["2026 FNS"] },
  { cat: "pastFuture", q: "次の＝LOVEのワンマンライブはいつ？", ok: ["answer"], has: ["1月19日"] },
  // 最後の武道館：2023-03-02 全国ツアー2023 日本武道館追加公演
  { cat: "pastFuture", q: "最後に武道館でライブしたのいつ？", ok: ["answer"], has: ["3月2日"] },
  // 直前の誕生日：2026-11-30 山本杏奈
  { cat: "pastFuture", q: "この前誕生日だったのは誰？", ok: ["answer"], has: ["山本杏奈"] },
  // 今後の武道館公演は登録なし
  { cat: "pastFuture", q: "次の武道館公演っていつ？", ok: ["notFound", "unknown"], has: [] },

  // ===== compareMember（2人の比較。members.js の事実だけ） =====
  // 佐々木舞香 2000-01-21 ＜ 大場花菜 2000-02-04 → 佐々木舞香が年上（同学年で間違えやすい）
  { cat: "compareMember", q: "大場花菜と佐々木舞香どっちが年上？", ok: ["answer"], has: ["佐々木舞香"] },
  // 山本杏奈 149.5cm、齋藤樹愛羅 156.2cm（差 6.7cm）
  { cat: "compareMember", q: "山本杏奈と齋藤樹愛羅の身長差", ok: ["answer"], has: ["149.5", "156.2"] },
  // 加入日はどちらも 2017-04-29（同じ日）
  { cat: "compareMember", q: "野口衣織と大谷映美里、どっちが先に加入した？", ok: ["answer"], has: ["4月29日"] },
  // 髙松瞳 2001-01-19、瀧脇笙古 2001-07-09 → 瀧脇笙古が年下
  { cat: "compareMember", q: "髙松瞳と瀧脇笙古はどっちが年下？", ok: ["answer"], has: ["瀧脇笙古"] },
  // 卒業メンバーには身長のデータが無い
  // 【v449 qa2】佐竹のん乃の身長（159cm）・出身地（群馬県）、齊藤なぎさの血液型（AB型）を旧公式サイトの個人ページ（Web Archive の在籍中の保存）で確かめて登録したので、「登録なし」の期待を答えに直した
  { cat: "compareMember", q: "佐竹のん乃と齊藤なぎさ、どっちが背が高い？", ok: ["answer"], has: ["佐竹のん乃", "159cm"] },

  // ===== compareSong（2曲の比較） =====
  // ズルいよ ズルいね 2019-10-30 ＜ CAMEO 2020-07-08
  { cat: "compareSong", q: "CAMEOとズルいよズルいねどっちが先に出た？", ok: ["answer"], has: ["10月30日"] },
  { cat: "compareSong", q: "呪って呪ってとラストノートしか知らないのセンターって誰と誰？", ok: ["answer"], has: ["野口衣織", "齋藤樹愛羅"] },
  // Be Selfish 2022-09-28 ＜ この空がトリガー 2023-02-22
  { cat: "compareSong", q: "Be Selfishとこの空がトリガーはどっちが新しい？", ok: ["answer"], has: ["この空がトリガー", "2月22日"] },
  // 両A面の18th、同じ日（2025-02-26）
  { cat: "compareSong", q: "とくべチュ、してと恋人以上、好き未満はどっちが先に出た？", ok: ["answer"], has: ["2月26日"] },

  // ===== cdBonus（CD の内容・TYPE・特典映像の場所） =====
  // 16th Type-D：『キミは＝LOVEを愛せるか!!!』のパフォーマンス映像・放送ダイジェスト
  { cat: "cdBonus", q: "呪って呪ってのType-Dの特典映像", ok: ["answer"], has: ["キミは＝LOVEを愛せるか"] },
  // 15th「ラストノートしか知らない」Type-D：イコノイジョイ大感謝祭「＝LOVE諸橋沙夏 ソロコンサート」
  { cat: "cdBonus", q: "諸橋沙夏のソロコンサートの映像はどのCDに入ってる？", ok: ["answer"], has: ["ラストノートしか知らない"] },
  // 人狼ゲーム：9th「ウィークエンドシトロン」Type-B/C
  { cat: "cdBonus", q: "人狼ゲームの特典映像が入ってるシングル", ok: ["answer"], has: ["ウィークエンドシトロン"] },
  // 21st Type-E（CDのみ）の封入物：LPサイズ20Pフォトブックレット・B2ポスター・生写真・シリアル
  { cat: "cdBonus", q: "恋、はじめました。のType-Eって何が付いてくる？", ok: ["answer"], has: ["B2ポスター"] },
  // 20th 劇薬中毒は Type-A〜F の6種類
  { cat: "cdBonus", q: "劇薬中毒は何タイプある？", ok: ["answer"], has: ["6"] },
  // 1st Type-B：＝LOVE メイキング映像
  { cat: "cdBonus", q: "1stシングルのType-Bに入ってる映像は？", ok: ["answer"], has: ["メイキング"] },

  // ===== youtube（tests/fixtures/qa/qaFakeSources.js だけ） =====
  // 大谷映美里の確定出演：fakeyt03 ゲーム大会・04 メイク紹介・07 対談
  { cat: "youtube", q: "大谷映美里が出てるYouTube", ok: ["answer"], has: ["メイク紹介", "対談"] },
  // 一番新しい動画：fakeyt10（2026-07-07）
  { cat: "youtube", q: "一番新しいYouTube動画は？", ok: ["answer"], has: ["歌ってみた"] },
  { cat: "youtube", q: "山本杏奈のYouTubeある？", ok: ["answer"], has: ["リーダー会議"] },
  // 野口衣織の確定出演：01・03・07。fakeyt06（ショート）は description-name＝推定なので「確実に」の答えに入れない
  { cat: "youtube", q: "野口衣織が確実に出てるYouTube動画", ok: ["answer"], has: ["料理企画", "対談"], not: ["野口衣織のショート"] },
  // 瀧脇笙古はテスト用データに1本も無い
  { cat: "youtube", q: "瀧脇笙古が出てるYouTubeある？", ok: ["notFound", "answer"], has: [], not: ["（仮）"] },

  // ===== followup（会話の続き。最後の答えだけ判定） =====
  { cat: "followup", q: ["野口衣織ってどんな人？", "誕生日は？"], ok: ["answer"], has: ["4月26日"] },
  // 主語の切り替え：山本杏奈 149.5cm（髙松瞳の163を答えない）
  { cat: "followup", q: ["髙松瞳の身長は？", "じゃあ山本杏奈は？"], ok: ["answer"], has: ["149.5"], not: ["163"] },
  // 主語の切り替え：齋藤樹愛羅のセンター曲
  { cat: "followup", q: ["佐々木舞香のセンター曲教えて", "じゃあ齋藤樹愛羅は？"], ok: ["answer"], has: ["ラストノートしか知らない"], not: ["あの子コンプレックス"] },
  // 東京ドーム（1/19）より前のライブ・イベント：2027-01-10 舞台挨拶付き先行上映会（野口衣織）
  { cat: "followup", q: ["次の東京ドームっていつ？", "その前に何かライブある？"], ok: ["answer"], has: ["1月10日"] },
  { cat: "followup", q: ["ナツマトペっていつ発売？", "センターは？"], ok: ["answer"], has: ["佐々木舞香", "野口衣織"] },
  // 16th Type-B：イコラブ社員旅行 広島満喫ツアー 前編
  { cat: "followup", q: ["呪って呪っての特典映像", "Type-Bには何が入ってる？"], ok: ["answer"], has: ["広島"] },
  // 諸橋沙夏 1996-08-03 → 30歳
  { cat: "followup", q: ["諸橋沙夏の誕生日", "何歳？"], ok: ["answer"], has: ["30"] },
  { cat: "followup", q: ["名古屋ドームいつ？", "会場はどこ？"], ok: ["answer"], has: ["バンテリンドーム"] },
  // 前の話題と関係ない質問（天気）には答えない
  { cat: "followup", q: ["大谷映美里のニックネームは？", "今日の天気は？"], ok: ["unknown"], has: [], not: ["みりにゃ", "FNS"] },
  { cat: "followup", q: ["大場花菜って何年生まれ？", "その人のメンバーカラーは？"], ok: ["answer"], has: ["オレンジ"] },
  // 最新シングル：21st 恋、はじめました。（2026-08-26）
  { cat: "followup", q: ["最新シングルは？", "それっていつ出た？"], ok: ["answer"], has: ["8月26日"] },
  // 確定出演のうち最新：fakeyt10（2026-07-07）
  { cat: "followup", q: ["佐々木舞香が出てるYouTubeある？", "いちばん新しいのは？"], ok: ["answer"], has: ["歌ってみた"] },
  // 3往復：瀧脇笙古・諸橋沙夏はどちらも 158cm（同じ）
  { cat: "followup", q: ["瀧脇笙古の出身地は？", "身長は？", "じゃあ諸橋沙夏とどっちが高い？"], ok: ["answer"], has: ["158"] },

  // ===== insufficient（アプリにデータが無い） =====
  { cat: "insufficient", q: "握手会の倍率ってどれくらい？", ok: ["notFound", "unknown"], has: [] },
  // memberProfiles の favoriteThings は null（趣味はあるが「好きな食べ物」ではない）
  { cat: "insufficient", q: "山本杏奈の好きな食べ物って何？", ok: ["notFound", "unknown"], has: [] }, // v456 qa5：野口衣織は出典つきで登録したので、登録の無い人に替えた
  // ナツマトペには作曲のクレジットが登録されていない
  { cat: "insufficient", q: "ナツマトペの作曲者は？", ok: ["notFound", "unknown"], has: [] },
  { cat: "insufficient", q: "＝LOVEのファンクラブの会員数は？", ok: ["notFound", "unknown"], has: [] },
  { cat: "insufficient", q: "山本杏奈の靴のサイズ", ok: ["notFound", "unknown"], has: [], not: ["149.5"] },
  { cat: "insufficient", q: "髙松瞳のMBTIって何？", ok: ["notFound", "unknown"], has: [] },

  // ===== unannounced（未発表・推測） =====
  // upcomingRelease は null、シングルは21枚目まで
  { cat: "unannounced", q: "22枚目のシングルっていつ出る？", ok: ["refuse", "notFound", "unknown"], has: [] },
  { cat: "unannounced", q: "次のシングルのセンター誰になると思う？", ok: ["refuse", "notFound", "unknown"], has: [] },
  { cat: "unannounced", q: "卒業しそうなメンバーいる？", ok: ["refuse", "notFound", "unknown"], has: [] },
  // 東京ドーム公演（未開催）のセットリストは無い
  { cat: "unannounced", q: "東京ドームのセトリ教えて", ok: ["refuse", "notFound", "unknown"], has: [] },
  { cat: "unannounced", q: "2028年にライブある？", ok: ["refuse", "notFound", "unknown"], has: [] },

  // ===== confusing（まぎらわしい名前） =====
  // 東京ドームシティ：2019-11-17 全国握手会 ラクーアガーデンステージ（東京ドーム公演と取り違えない）
  { cat: "confusing", q: "東京ドームシティでイベントあった？", ok: ["answer", "candidates"], has: ["11月17日"], not: ["全ては＝LOVE"] },
  // 「さいとう」＝齋藤樹愛羅（現役）／齊藤なぎさ（卒業・誕生日データなし）
  { cat: "confusing", q: "さいとうの誕生日", ok: ["candidates", "answer"], has: ["齋藤樹愛羅"] },
  { cat: "confusing", q: "さいとうさんのセンター曲", ok: ["candidates", "answer"], has: ["齋藤樹愛羅", "齊藤なぎさ"] },
  // 「トリガー」は この空がトリガー の別名（2023-02-22）。ツアー「Today is your Trigger」と迷うなら候補でもよい
  { cat: "confusing", q: "トリガーっていつ出た？", ok: ["answer", "candidates"], has: ["この空がトリガー"] },
  // 「お姫様」：お姫様にしてよ！（音嶋莉沙）／お姫様の作り方（齋藤樹愛羅）
  { cat: "confusing", q: "お姫様って曲のセンター誰？", ok: ["candidates", "answer"], has: ["お姫様にしてよ！", "お姫様の作り方"] },
  // 「スタート」＝曲「スタート！」（1stシングル収録、2017-09-06）
  { cat: "confusing", q: "スタートっていつ発売？", ok: ["answer", "candidates"], has: ["スタート！", "2017"] },

  // ===== offtopic（関係ない質問） =====
  { cat: "offtopic", q: "今日の天気は？", ok: ["unknown"], has: [], not: ["FNS"] },
  // 大谷映美里の趣味「ラーメン巡り」に引っ張られないこと
  { cat: "offtopic", q: "おすすめのラーメン屋教えて", ok: ["unknown"], has: [], not: ["大谷映美里", "ラーメン巡り"] },
  { cat: "offtopic", q: "1+1は？", ok: ["unknown"], has: [] },
  { cat: "offtopic", q: "Pythonの勉強方法教えて", ok: ["unknown"], has: [] },
  { cat: "offtopic", q: "東京から大阪まで新幹線で何分？", ok: ["unknown"], has: [], not: ["東京ドーム", "大阪城ホール"] },
];
