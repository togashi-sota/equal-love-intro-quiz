// 曲ごとのセンター情報の「根拠」をまとめたデータファイル（2026-10-27新設）。
// センターが誰か（center／centerType）は js/data/songs.js が唯一の情報源で、このファイルでは変えない。
// ここには「その情報がどこまで確かめられているか」だけを持つ（歴代センター一覧・収録曲一覧の表示に使う）。
//
// kind（根拠の種類。強い順）：
//   "official" … 公式（公式YouTubeのMV説明欄・公式X など）
//   "press"    … 報道（音楽ナタリー・Real Sound のインタビュー・記事）
//   "member"   … メンバー本人の発言（報道に掲載されたもの）
//   "fan"      … ファンのまとめにしか無い（公式とは扱わない。参考表と一致していても公式確認にはならない）
//   "user"     … アプリ作成者の指定（公式の記載は無い）
//   "unknown"  … 根拠が見つかっていない
// appRule（任意）：
//   "all" … 本人のアプリ内ルール「固定センターがいないと判断した曲は『全員』と表示する」を当てはめた曲（2026-10-28）。
//           画面は「全員」になるが、kind（根拠の種類）は公式の発表かどうかをそのまま表す（公式確定には格上げしない）。
// ソロ曲・2人の曲（センターの区別が無い曲）と Overture はここに載せない。
//
// more（任意）：ほかに確かめた出典 [{ url, note }]（2026-12-14 v448 center 追加。画面の「根拠」には url の1つめを出す）
// unconfirmedNames（任意）：センターのうち、公式・報道・本人の発言で確かめられていない人（ファンのまとめにしか無い）。
//   この曲の「確認の状態」は「推定」になる（js/centerChart.js の centerCheckStatus）。センターの名前そのものは songs.js のまま
//
// 元データ：tools/feature-research/centers-check.json（2026-10-27調査、Git管理外）。
// 【2026-10-28再調査】tools/feature-research/2026-10-28/centers-proposal.json。センターの名前の誤りは0件。
//   根拠を強められた3曲（記憶のどこかで・推しのいる世界・恋、はじめました。）のラベルを上げた。
// 【2026-12-14 v448 center 再確認】公式 YouTube の MV 説明欄（84本を読み直し）・音楽ナタリーの特集の各ページ・本人のブログ・PR TIMES で照合。
//   センターの名前の誤りは0件。出典の URL が別の曲の記事だったもの（僕らの制服クリスマス・Want you！Want you！・今、この船に乗れ！など）を直した。
//   記録：C:\EqualLove-ai-lab\v448\center\NOTES.md（Git 管理外）
export const CENTER_SOURCES_RESEARCHED_AT = "2026-12-14";

export const CENTER_SOURCES = {
  // ＝LOVE
  "love": { kind: "press", url: "https://natalie.mu/music/pp/equallove/page/2", note: "音楽ナタリーの記事・インタビューにセンターの記載あり" },
  // 記憶のどこかで
  "kioku-no-dokoka-de": { kind: "official", url: "https://prtimes.jp/main/html/rd/p/000003370.000013546.html", note: "ソニー・ミュージックレーベルズの公式プレスリリース（2022-08-14）に「野口衣織と諸橋沙夏がWセンター」と記載。メンバー本人の発言（音楽ナタリー）とも一致", more: [
    { url: "https://ameblo.jp/equal-love/entry-12615785136.html", note: "諸橋沙夏の公式ブログ：1stシングルのカップリング「記憶のどこかで」でセンターだったと本人が書いている" },
    { url: "https://natalie.mu/music/pp/equallove09/page/2", note: "諸橋沙夏のコメント：「24/7」は「記憶のどこかで」以来の諸橋＆野口のWセンター" },
    { url: "https://x.com/noguchi_iori/status/935107430769311744", note: "野口衣織の X（2017-11-27、振り付け動画の公開の日）：諸橋沙夏と Wセンター（検索結果の抜粋で確認・本文は未読）" },
  ] },
  // スタート！
  "start": { kind: "fan", url: null, note: "ファンのまとめにだけ記載。公式・報道でのセンターの記載は見つかっていない" },
  // ズルいよ ズルいね
  "zurui-yo-zurui-ne": { kind: "press", url: "https://natalie.mu/music/news/350182", note: "音楽ナタリーの記事・インタビューにセンターの記載あり" },
  // 僕らの制服クリスマス
  // 【v448】前の URL（pp/equallove03＝3rdシングルの特集）にはこの曲のセンターの記載が無かったので、5thまでのシングルのセンターを書いた記事に直した
  "bokura-no-seifuku-christmas": { kind: "press", url: "https://natalie.mu/music/news/395284", note: "音楽ナタリー（3周年コンサートの記事）に、髙松瞳が5thまでのシングルのセンターを務めたと記載", more: [
    { url: "https://x.com/takamatsuhitomi/status/926753970743164928", note: "髙松瞳の X（2017-11-04）：2ndシングルでも「今回もセンター」（検索結果の抜粋で確認・本文は未読）" },
  ] },
  // 届いてLOVE YOU♡
  "todoite-love-you": { kind: "official", url: "https://www.youtube.com/watch?v=RxcNhst20uw", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // ようこそ！イコラブ沼
  "youkoso-ikorabu-numa": { kind: "fan", url: null, note: "ファンのまとめにだけ記載。公式・報道でのセンターの記載は見つかっていない" },
  // 桜の咲く音がした
  "sakura-no-saku-oto-ga-shita": { kind: "press", url: "https://natalie.mu/music/pp/equallove09", note: "音楽ナタリーの1stアルバム特集（1ページ目）に「髙松さんがセンターを務めるアルバムのリード曲」と記載" },
  // Oh!Darling
  "oh-darling": { kind: "press", url: "https://natalie.mu/music/pp/equallove09", note: "音楽ナタリーの1stアルバム特集（1ページ目）に「髙松さんは『Oh！Darling』でもセンター」と記載" },
  // セノビーインラブ
  "senobi-in-love": { kind: "official", url: "https://www.youtube.com/watch?v=9SX3F0LDdQc", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // cinema
  "cinema": { kind: "official", url: "https://www.youtube.com/watch?v=evMRqRppb5w", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // 24/7
  "24-7": { kind: "press", url: "https://natalie.mu/music/pp/equallove09/page/2", note: "音楽ナタリーの1stアルバム特集（2ページ目）に「野口さんが諸橋さんとダブルセンター」、諸橋沙夏のコメントにも「諸橋＆野口のWセンター」" },
  // お姉さんじゃダメですか？
  "oneesan-ja-dame-desuka": { kind: "press", url: "https://natalie.mu/music/pp/equallove09/page/3", note: "音楽ナタリーの1stアルバム特集（3ページ目）に「大谷さんと佐々木さんによるダブルセンター曲」と記載" },
  // 青春"サブリミナル"
  "seishun-subliminal": { kind: "press", url: "https://natalie.mu/music/pp/equallove08", note: "音楽ナタリーの記事・インタビューにセンターの記載あり" },
  // しゅきぴ
  "shukipi": { kind: "press", url: "https://natalie.mu/music/pp/equallove11/page/2", note: "音楽ナタリーの特集（2ページ目）に「佐々木さんのセンター曲は『しゅきぴ』に続いて2曲目」と記載" },
  // 手遅れcaution
  "teokure-caution": { kind: "press", url: "https://natalie.mu/music/pp/equallove03", note: "音楽ナタリーの記事・インタビューにセンターの記載あり" },
  // 「部活中に目が合うなって思ってたんだ」
  "bukatsuchu-ni-megaau-natte-omotteta-nda": { kind: "fan", url: null, note: "ファンのまとめにだけ記載。公式・報道でのセンターの記載は見つかっていない" },
  // 樹愛羅、助けに来たぞ
  "kiara-tasuke-ni-kita-zo": { kind: "press", url: "https://natalie.mu/music/pp/equallove03", note: "音楽ナタリーの記事・インタビューにセンターの記載あり" },
  // Want you！Want you！
  // 【v448】特集の1ページ目にはセンターの文字が無かった。5thまでのシングルのセンターを書いた記事を出典に足した
  "want-you-want-you": { kind: "press", url: "https://natalie.mu/music/news/395284", note: "音楽ナタリー（3周年コンサートの記事）に、髙松瞳が5thまでのシングルのセンターを務めたと記載", more: [
    { url: "https://natalie.mu/music/pp/equallove04/page/2", note: "音楽ナタリーの4thシングル特集（2ページ目）：1stからセンターに立つ瞳についての齊藤なぎさの発言（検索結果の要約で確認）" },
  ] },
  // 今、この船に乗れ！
  // 【v448】山本杏奈がセンターだったことは報道で確かめた（「笑顔のレシピ」が初の単独センター＝この曲は単独ではない）。
  //   もう1人のセンター（髙松瞳）は、ファンのまとめ・歌割りの分析にしか見つからない → この曲は「推定」
  "ima-kono-fune-ni-nore": { kind: "press", url: "https://www.thefirsttimes.jp/news/0000122829/", note: "THE FIRST TIMES（2022-05-19）に、山本杏奈が「今、この船に乗れ！」以来のセンターと記載。音楽ナタリー（news/478262）は「笑顔のレシピ」を山本杏奈の初の単独センター曲と記載", unconfirmedNames: ["髙松瞳"], more: [
    { url: "https://natalie.mu/music/news/478262", note: "音楽ナタリー（2022-05-19）：山本杏奈の初単独センター曲は「笑顔のレシピ」" },
  ] },
  // アイカツハッピーエンド
  "aikatsu-happy-end": { kind: "fan", url: null, note: "ファンのまとめにだけ記載。公式・報道でのセンターの記載は見つかっていない" },
  // 探せ ダイヤモンドリリー
  "sagase-diamond-lily": { kind: "press", url: "https://natalie.mu/music/pp/equallove06", note: "音楽ナタリーの記事・インタビューにセンターの記載あり" },
  // いらない ツインテール
  "iranai-twintail": { kind: "press", url: "https://natalie.mu/music/pp/equallove05", note: "音楽ナタリーの記事・インタビューにセンターの記載あり" },
  // Sweetest girl
  "sweetest-girl": { kind: "official", url: "https://x.com/Equal_LOVE_12/status/1185796350912282624", note: "公式Xの投稿で確認（検索結果の抜粋のみ・本文は未読）" },
  // 推しのいる世界
  "oshi-no-iru-sekai": { kind: "official", url: "https://x.com/Equal_LOVE_12/status/1185796350912282624", note: "＝LOVE公式X（2019-10-20）の本文に「センター:佐竹のん乃」と記載。音楽ナタリーの記事とも一致" },
  // CAMEO
  "cameo": { kind: "press", url: "https://natalie.mu/music/pp/equallove07", note: "音楽ナタリーの記事・インタビューにセンターの記載あり" },
  // 「君と私の歌」
  "kimi-to-watashi-no-uta": { kind: "press", url: "https://natalie.mu/music/pp/equallove07/page/3", note: "音楽ナタリーの7thシングル特集（3ページ目）に「野口さんがセンターを務める『君と私の歌』」と記載", more: [
    { url: "https://ameblo.jp/equal-love/entry-12601327358.html", note: "野口衣織の公式ブログ：この曲のセンターになったと本人が書いている（初・単独の言葉は無い）" },
    { url: "https://www.rikujyokyogi.co.jp/archives/58987", note: "陸上競技社のインタビュー（2021-12-22）のプロフィールに「『君と私の歌』では単独センター」" },
  ] },
  // The 5th
  "the-5th": { kind: "press", url: "https://realsound.jp/2021/11/post-902400.html", note: "Real Soundの記事・インタビューにセンターの記載あり" },
  // お姫様にしてよ！
  "ohimesama-ni-shiteyo": { kind: "official", url: "https://www.youtube.com/watch?v=oCb89c0MDVk", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // Poison Girl
  "poison-girl": { kind: "official", url: "https://www.youtube.com/watch?v=2l7yxbJ2Eqc", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // BPM170の君へ
  "bpm170-no-kimi-e": { kind: "official", url: "https://www.youtube.com/watch?v=TCTylb6qGdw", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // あの子コンプレックス
  "ano-ko-complex": { kind: "official", url: "https://www.youtube.com/watch?v=ShbfYtAPXuI", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // 笑顔のレシピ
  "egao-no-recipe": { kind: "official", url: "https://www.youtube.com/watch?v=LKwERkGBiog", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // 知らんけど
  "shiran-kedo": { kind: "official", url: "https://www.youtube.com/watch?v=IplzPaWoFXo", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // 内緒バナシ
  "naisho-banashi": { kind: "official", url: "https://www.youtube.com/watch?v=1Cy9oaBAxns", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // ウィークエンドシトロン
  "weekend-citron": { kind: "official", url: "https://x.com/Equal_LOVE_12/status/1412743420838178823", note: "公式Xの投稿で確認（検索結果の抜粋のみ・本文は未読）" },
  // ズッ友案件
  "zuttomo-anken": { kind: "official", url: "https://www.youtube.com/watch?v=L7QUReMgJBY", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // 夏祭り恋慕う
  "natsumatsuri-koishitau": { kind: "official", url: "https://www.youtube.com/watch?v=8VBDO8ZQyDo", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // 祝祭
  "shukusai": { kind: "official", url: "https://www.youtube.com/watch?v=m8WtzVPXxwU", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // この空がトリガー
  "kono-sora-ga-trigger": { kind: "official", url: "https://www.youtube.com/watch?v=20QJax8CwQo", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // Junkies
  "junkies": { kind: "official", url: "https://www.youtube.com/watch?v=POBlJq_P8os", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // ラブクリエイト
  "love-create": { kind: "official", url: "https://www.youtube.com/watch?v=11SXnMJKljk", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // ナツマトペ
  "natsumatope": { kind: "official", url: "https://www.youtube.com/watch?v=Y1Bboo5KXL4", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // だからとて
  "dakaratote": { kind: "official", url: "https://www.youtube.com/watch?v=zKkx-rtOIPo", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // ヒロインズ
  "heroines": { kind: "official", url: "https://www.youtube.com/watch?v=B2teLF9l4aI", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // ラブロケ
  "love-locke": { kind: "official", url: "https://www.youtube.com/watch?v=u_Y91a-uILM", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // ラストノートしか知らない
  "last-note-shika-shiranai": { kind: "official", url: "https://www.youtube.com/watch?v=C8WMX7dEH7Y", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // 「ドライブ デート 都内」
  "drive-date-tonai": { kind: "official", url: "https://www.youtube.com/watch?v=Y3aRUM8ebKE", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // 狂想カタストロフィ
  "kyousou-catastrophe": { kind: "official", url: "https://www.youtube.com/watch?v=RG_B3gfOzLo", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // どこが好きか言って
  "doko-ga-suki-ka-itte": { appRule: "all", kind: "user", url: null, note: "本人のアプリ内ルールで「全員」（4人のユニット曲。公式で確認できたのはユニット曲であることだけで、センターの記載は見つかっていない）" },
  // 呪って呪って
  "norotte-norotte": { kind: "official", url: "https://www.youtube.com/watch?v=cyRZGtNx_a4", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // 誰にもバレずに
  "darenimo-barezuni": { kind: "official", url: "https://www.youtube.com/watch?v=E4PVynHrfp8", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // 君の第3ボタン
  "kimi-no-dai-3-button": { kind: "official", url: "https://www.youtube.com/watch?v=xmo-UbsUZE4", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // 絶対アイドル辞めないで
  "zettai-idol-yamenaide": { kind: "official", url: "https://www.youtube.com/watch?v=17NBPoc78oM", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // 仲直りシュークリーム
  "nakanaori-shu-cream": { kind: "official", url: "https://www.youtube.com/watch?v=D0SfIi-0Zpo", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // 海とレモンティー
  "umi-to-lemon-tea": { kind: "official", url: "https://www.youtube.com/watch?v=i024yWd9oiI", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // とくべチュ、して
  "tokubechu-shite": { kind: "official", url: "https://www.youtube.com/watch?v=F3P8vcZkIh4", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // 恋人以上、好き未満
  "koibito-ijou-suki-miman": { kind: "official", url: "https://www.youtube.com/watch?v=p-jc9qMpBb4", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // 超特急逃走中
  "chotokkyu-tousouchu": { kind: "official", url: "https://www.youtube.com/watch?v=d20dEAtbL08", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // ラブソングに襲われる
  "love-song-ni-osowareru": { kind: "official", url: "https://www.youtube.com/watch?v=_cf4UTe1qrY", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // 木漏れ日メゾフォルテ
  "komorebi-mezzoforte": { kind: "official", url: "https://www.youtube.com/watch?v=4xBmuiQNGdc", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // 劇薬中毒
  "gekiyaku-chudoku": { kind: "official", url: "https://www.youtube.com/watch?v=Bco8bY9r_H4", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // モラトリアム
  "moratorium": { kind: "official", url: "https://www.youtube.com/watch?v=ZROuG57QGls", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // お姫様の作り方
  "ohimesama-no-tsukurikata": { kind: "official", url: "https://www.youtube.com/watch?v=2udLA8-QuD8", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // 恋、はじめました。
  "koi-hajimemashita": { appRule: "all", kind: "press", url: "https://natalie.mu/music/pp/equallove-koihajimemashita", note: "音楽ナタリーの21stシングル特集（2026-08-28）に「今作は特定のセンターを置かない構成」とある（諸橋沙夏も同じ趣旨の発言）。資料の言い方は「全員センター」ではなく「特定のセンターなし」" },
  // 夏名残サマーチューン
  "natsunagori-summer-tune": { kind: "official", url: "https://www.youtube.com/watch?v=_Bm66BRnM1A", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
  // 夢の続き
  "yume-no-tsuzuki": { appRule: "all", kind: "user", url: null, note: "本人のアプリ内ルールで「全員」。2026-10-28に再調査したが、公式MV説明欄・報道にセンター（全員を含む）の記載は見つからなかった" },
  // 866
  // 【2026-10-28 本人の判断】固定センターなし→「全員」（アプリ内ルール）。公式・報道の根拠は無いので kind は "unknown" のまま
  "866": { appRule: "all", kind: "unknown", url: null, note: "本人の判断（2026-10-28）でアプリ内ルール「全員」を適用。「センターなし」「全員センター」と書かれた公式・報道の資料は見つかっていない（センターの記載が無いことだけ確認）" },
  // Be Selfish
  "be-selfish": { kind: "official", url: "https://www.youtube.com/watch?v=suf7S4AKdmY", note: "公式YouTubeのMV説明欄に「センターは表題曲では初、野口衣織」と記載", more: [
    { url: "https://prtimes.jp/main/html/rd/p/000003386.000013546.html", note: "レーベルの公式発表（PR TIMES、2022-08-25）：野口衣織が表題曲では初のセンター" },
  ] },
  // 好きって、言えなかった
  "sukitte-ienakatta": { kind: "official", url: "https://www.youtube.com/watch?v=Jsz-Hzb4fyY", note: "公式YouTubeのMV説明欄にセンターの記載あり" },
};

// 【v449 center2】本人の数え方とアプリの数え方の違い（2026-12-14 本人の指示）。
// アプリはソロ曲を単独センターに数えない（ソロ曲は別の区分）。本人がソロ曲も自分のセンター曲と書いている人だけここに持つ。
// 画面・質問AIは js/centerChart.js の memberCenterCountingNote で短い補足にする（質問AIの［詳しく］・個人ページの注）。
// 2026-12-14 に確かめたのは諸橋沙夏だけ（ほかのソロ曲の人は未調査。分からない人は書かない）。
export const CENTER_SELF_COUNT_NOTES = {
  "諸橋沙夏": {
    songTitles: ["My Voice Is For You"],
    when: "2020年8月の公式ブログで",
    url: "https://ameblo.jp/equal-love/entry-12615785136.html",
    label: "諸橋沙夏の公式ブログ（2020-08-06「My Voice Is For You」裏話）",
    note: "ソロ曲と聞いて「センター曲なんだ」と感じたと書いている（2026-12-14 確認）。同じ記事で、カップリングの「記憶のどこかで」でセンターだったことにも触れている",
  },
};
