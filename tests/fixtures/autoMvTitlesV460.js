// 【v460 auto9】MV の本編の判定（js/autoLiveMv.js の isMvTitle）を確かめるための、公式 YouTube の動画の題（公開されている題だけ。歌詞は含まない）。
// officialMv：MV の台帳（js/data/seichiMvLedger.js）で mv: "official" の全曲の動画の題（2026-12-07 の oEmbed の記録 v448\\center\\work\\yt_centers.json から）
// nonMvSongVideos：songs.js の youtubeUrl のうち MV ではないもの（振り付け など）
// indexedPromos：2026-12-23 の公開データ data/auto-feed.json で「新しい MV」に入っていた21件（ショートの告知・メンバー紹介・白ドレスver. など）
// otherChannelVideos：同じ日の公式チャンネルの最新50本のうち、上の21件以外
export const MV_TITLE_FIXTURE = {
 "officialMv": [
  {
   "songId": "love",
   "id": "xOAaBsPaPpY",
   "title": "＝LOVE（イコールラブ）/ 1st Single『＝LOVE』【MV full】"
  },
  {
   "songId": "zurui-yo-zurui-ne",
   "id": "J5eTB_0SEeg",
   "title": "＝LOVE（イコールラブ）/ 6th Single『ズルいよ ズルいね』【MV full】"
  },
  {
   "songId": "bokura-no-seifuku-christmas",
   "id": "YIjPbF-dKQA",
   "title": "＝LOVE（イコールラブ）/ 2nd Single『僕らの制服クリスマス』【MV full】"
  },
  {
   "songId": "todoite-love-you",
   "id": "RxcNhst20uw",
   "title": "＝LOVE（イコールラブ）/ 2nd Single c/w『届いてLOVE YOU♡』【MV full】"
  },
  {
   "songId": "youkoso-ikorabu-numa",
   "id": "z858cLcnaJo",
   "title": "＝LOVE（イコールラブ）/ 2nd Single c/w『ようこそ！イコラブ沼』【MV full】"
  },
  {
   "songId": "sakura-no-saku-oto-ga-shita",
   "id": "0ImFNEs7P_Q",
   "title": "＝LOVE（イコールラブ）/ 1st ALBUM収録『桜の咲く音がした』MV【YouTube ver.】"
  },
  {
   "songId": "oh-darling",
   "id": "E-mJ15dJ3Fg",
   "title": "＝LOVE（イコールラブ）/ 1st ALBUM収録『Oh！Darling』【MV full】"
  },
  {
   "songId": "senobi-in-love",
   "id": "9SX3F0LDdQc",
   "title": "＝LOVE（イコールラブ）/ 1st ALBUM収録『セノビーインラブ』【MV full】"
  },
  {
   "songId": "cinema",
   "id": "evMRqRppb5w",
   "title": "＝LOVE（イコールラブ） / 1st ALBUM収録『cinema』【MV full】"
  },
  {
   "songId": "genneki-idol-chu",
   "id": "j0m03h8KD2U",
   "title": "＝LOVE 齊藤なぎさ（なーたん）/ 1st ALBUM収録『現役アイドルちゅ〜』【MV full】（イコールラブ）"
  },
  {
   "songId": "haikei-anata-sama",
   "id": "PFBhWKdjBTQ",
   "title": "＝LOVE 野口衣織 / 1st ALBUM収録『拝啓 貴方様』【MV full】（イコールラブ）"
  },
  {
   "songId": "24-7",
   "id": "aEZJGY4_aQo",
   "title": "＝LOVE（イコールラブ）/ 1st ALBUM収録『24/7』【MV full】"
  },
  {
   "songId": "oneesan-ja-dame-desuka",
   "id": "NbEMIGOK3pA",
   "title": "＝LOVE（イコールラブ）/ 1st ALBUM収録『お姉さんじゃダメですか？』【MV full】"
  },
  {
   "songId": "seishun-subliminal",
   "id": "8id6i_QeNJM",
   "title": "＝LOVE（イコールラブ）/  8th Single『青春”サブリミナル”』【MV full】"
  },
  {
   "songId": "shukipi",
   "id": "hTu7a1kRXYQ",
   "title": "＝LOVE（イコールラブ）/ 8th Single c/w『しゅきぴ』【MV full】"
  },
  {
   "songId": "ryuseigun",
   "id": "FbMXfjeUXXA",
   "title": "＝LOVE（イコールラブ）/  8th Signle c/w『流星群』【MV full】"
  },
  {
   "songId": "teokure-caution",
   "id": "w0N0TiOlAY0",
   "title": "＝LOVE（イコールラブ）/ 3rd Single『手遅れcaution』【MV full】"
  },
  {
   "songId": "bukatsuchu-ni-megaau-natte-omotteta-nda",
   "id": "vJIPN_iZnIU",
   "title": "＝LOVE（イコールラブ）/3rd SIngle c/w「部活中に目が合うなって思ってたんだ」【MV full】"
  },
  {
   "songId": "kiara-tasuke-ni-kita-zo",
   "id": "Qg9344QHJDU",
   "title": "＝LOVE（イコールラブ）/ 3rd Single c/w『樹愛羅、助けに来たぞ』【MV full】"
  },
  {
   "songId": "want-you-want-you",
   "id": "Bot92Nn-ozk",
   "title": "＝LOVE（イコールラブ）/ 4th Single『Want you！Want you！』【MV full】"
  },
  {
   "songId": "ima-kono-fune-ni-nore",
   "id": "canxm5HHHQc",
   "title": "＝LOVE（イコールラブ）/ 4th Signle c/w『今、この船に乗れ！』【MV full】"
  },
  {
   "songId": "aikatsu-happy-end",
   "id": "SrqqHpWIN9M",
   "title": "＝LOVE（イコールラブ）/ 4th Single c/w『アイカツハッピーエンド』【MV full】"
  },
  {
   "songId": "sagase-diamond-lily",
   "id": "t5r0rNwjXQU",
   "title": "＝LOVE（イコールラブ）/ 5th Single『探せ ダイヤモンドリリー』【MV full】"
  },
  {
   "songId": "iranai-twintail",
   "id": "hRdSH41gjx0",
   "title": "＝LOVE（イコールラブ）/ 5th Single c/w『いらない ツインテール』【MV full】"
  },
  {
   "songId": "niji-no-moto",
   "id": "qoPqgiQVhok",
   "title": "＝LOVE（イコールラブ）/ 5th Single c/w『虹の素』【MV full】"
  },
  {
   "songId": "sweetest-girl",
   "id": "TA0oDNGCFHQ",
   "title": "＝LOVE（イコールラブ）/ 6th Single c/w『Sweetest girl』【MV full】"
  },
  {
   "songId": "oshi-no-iru-sekai",
   "id": "E8OqOUTLesg",
   "title": "＝LOVE（イコールラブ）/  6th Single c/w『推しのいる世界』【MV full】"
  },
  {
   "songId": "cameo",
   "id": "iEYwHScdJFQ",
   "title": "＝LOVE（イコールラブ）/  7th Single『CAMEO』【MV full】"
  },
  {
   "songId": "kimi-to-watashi-no-uta",
   "id": "juImxVpogRY",
   "title": "＝LOVE（イコールラブ）/7th Single c/w「君と私の歌」【MV full】"
  },
  {
   "songId": "my-voice-is-for-you",
   "id": "v3wVAbAWrE0",
   "title": "＝LOVE  諸橋沙夏 / 7th Single c/w『My Voice Is For You』in Okinawa【MV full】（イコールラブ）"
  },
  {
   "songId": "the-5th",
   "id": "Q1-yYjZqk7o",
   "title": "＝LOVE（イコールラブ）/ 10th Single『The 5th』【MV full】"
  },
  {
   "songId": "ohimesama-ni-shiteyo",
   "id": "oCb89c0MDVk",
   "title": "＝LOVE（イコールラブ）/ 10th Single c/w『お姫様にしてよ！』【MV full】"
  },
  {
   "songId": "poison-girl",
   "id": "2l7yxbJ2Eqc",
   "title": "＝LOVE（イコールラブ）/ 10th Single c/w『Poison Girl』【MV full】"
  },
  {
   "songId": "bpm170-no-kimi-e",
   "id": "TCTylb6qGdw",
   "title": "＝LOVE（イコールラブ）/ 10th Single c/w『BPM170の君へ』【MV full】"
  },
  {
   "songId": "ano-ko-complex",
   "id": "ShbfYtAPXuI",
   "title": "＝LOVE（イコールラブ）/ 11th Single『あの子コンプレックス』【MV full】"
  },
  {
   "songId": "egao-no-recipe",
   "id": "LKwERkGBiog",
   "title": "＝LOVE（イコールラブ）/ 11th Single c/w『笑顔のレシピ』【MV full】"
  },
  {
   "songId": "shiran-kedo",
   "id": "IplzPaWoFXo",
   "title": "＝LOVE（イコールラブ）/ 11th Single c/w『知らんけど』【MV full】"
  },
  {
   "songId": "boku-no-heroine",
   "id": "AJ1GQ-iLyEM",
   "title": "＝LOVE 髙松 瞳 / 11th Single c/w『僕のヒロイン』【MV full】（イコールラブ）"
  },
  {
   "songId": "takaramono-wa-green",
   "id": "mxKcIpKgwP0",
   "title": "＝LOVE 諸橋沙夏 /『宝物はグリーン』【MV full】（イコールラブ）"
  },
  {
   "songId": "okaeri-hanadayori",
   "id": "3qUaLsDj__M",
   "title": "＝LOVE 山本杏奈 /『おかえり、花便り』【MV full】（イコールラブ）"
  },
  {
   "songId": "naisho-banashi",
   "id": "1Cy9oaBAxns",
   "title": "＝LOVE（イコールラブ）/『内緒バナシ』【MV full】Vertical video"
  },
  {
   "songId": "weekend-citron",
   "id": "skgh3juWdFU",
   "title": "＝LOVE（イコールラブ）/ 9th Single『ウィークエンドシトロン』【MV full】"
  },
  {
   "songId": "zuttomo-anken",
   "id": "L7QUReMgJBY",
   "title": "＝LOVE（イコールラブ）/ 9th Single c/w 『ズッ友案件』【MV full】"
  },
  {
   "songId": "natsumatsuri-koishitau",
   "id": "8VBDO8ZQyDo",
   "title": "＝LOVE（イコールラブ）/ 9th Single c/w 『夏祭り恋慕う』【MV full】"
  },
  {
   "songId": "shukusai",
   "id": "m8WtzVPXxwU",
   "title": "＝LOVE（イコールラブ）/ 9th Single c/w 『祝祭』【MV full】"
  },
  {
   "songId": "kono-sora-ga-trigger",
   "id": "20QJax8CwQo",
   "title": "＝LOVE（イコールラブ）/ 13th Single『この空がトリガー』【MV full】"
  },
  {
   "songId": "junkies",
   "id": "POBlJq_P8os",
   "title": "＝LOVE（イコールラブ）/ 13th Single c/w『Junkies』【MV full】"
  },
  {
   "songId": "love-create",
   "id": "11SXnMJKljk",
   "title": "＝LOVE（イコールラブ）/ 13th Single c/w『ラブクリエイト』【MV full】"
  },
  {
   "songId": "kiara-tiara",
   "id": "WB30LnBxwfk",
   "title": "＝LOVE（イコールラブ）/ 13th Single c/w『Kiara Tiara』【MV full】"
  },
  {
   "songId": "natsumatope",
   "id": "Y1Bboo5KXL4",
   "title": "＝LOVE（イコールラブ）/ 14th Single『ナツマトぺ』【MV full】"
  },
  {
   "songId": "dakaratote",
   "id": "zKkx-rtOIPo",
   "title": "＝LOVE（イコールラブ）/ 14th Single c/w『だからとて』【MV full】"
  },
  {
   "songId": "heroines",
   "id": "B2teLF9l4aI",
   "title": "＝LOVE（イコールラブ）/ 14th Single c/w『ヒロインズ』【MV full】"
  },
  {
   "songId": "love-locke",
   "id": "u_Y91a-uILM",
   "title": "＝LOVE（イコールラブ）/ 14th Single c/w『ラブロケ』【MV full】"
  },
  {
   "songId": "last-note-shika-shiranai",
   "id": "C8WMX7dEH7Y",
   "title": "＝LOVE（イコールラブ）/ 15th Single『ラストノートしか知らない』【MV full】"
  },
  {
   "songId": "drive-date-tonai",
   "id": "Y3aRUM8ebKE",
   "title": "＝LOVE（イコールラブ）/ 15th Single c/w「ドライブ　デート　都内」【MV full】"
  },
  {
   "songId": "kyousou-catastrophe",
   "id": "RG_B3gfOzLo",
   "title": "＝LOVE（イコールラブ）/ 15th Single c/w『狂想カタストロフィ』【MV full】"
  },
  {
   "songId": "doko-ga-suki-ka-itte",
   "id": "Mdsq8dUNvrI",
   "title": "＝LOVE（イコールラブ）/ 15th Single c/w『どこが好きか言って』【MV full】"
  },
  {
   "songId": "norotte-norotte",
   "id": "cyRZGtNx_a4",
   "title": "＝LOVE（イコールラブ）/ 16th Single『呪って呪って』【MV full】"
  },
  {
   "songId": "darenimo-barezuni",
   "id": "E4PVynHrfp8",
   "title": "＝LOVE（イコールラブ）/ 16th Single c/w『誰にもバレずに』【MV full】"
  },
  {
   "songId": "kimi-no-dai-3-button",
   "id": "xmo-UbsUZE4",
   "title": "＝LOVE（イコールラブ）/ 16th Single c/w『君の第3ボタン』【MV full】"
  },
  {
   "songId": "zettai-idol-yamenaide",
   "id": "17NBPoc78oM",
   "title": "＝LOVE（イコールラブ）/ 17th Single『絶対アイドル辞めないで』【MV full】"
  },
  {
   "songId": "nakanaori-shu-cream",
   "id": "D0SfIi-0Zpo",
   "title": "＝LOVE（イコールラブ）/ 17th Single c/w『仲直りシュークリーム』【MV full】"
  },
  {
   "songId": "umi-to-lemon-tea",
   "id": "i024yWd9oiI",
   "title": "＝LOVE（イコールラブ）/ 17th Single c/w『海とレモンティー』【MV full】"
  },
  {
   "songId": "tokubechu-shite",
   "id": "F3P8vcZkIh4",
   "title": "＝LOVE（イコールラブ）/ 18th Single『とくべチュ、して』【MV full】"
  },
  {
   "songId": "koibito-ijou-suki-miman",
   "id": "p-jc9qMpBb4",
   "title": "＝LOVE（イコールラブ）/ 18th Single『恋人以上、好き未満』【MV full】"
  },
  {
   "songId": "chotokkyu-tousouchu",
   "id": "d20dEAtbL08",
   "title": "＝LOVE（イコールラブ）/ 18th Single c/w『超特急逃走中』【MV full】"
  },
  {
   "songId": "love-song-ni-osowareru",
   "id": "_cf4UTe1qrY",
   "title": "＝LOVE（イコールラブ）/ 19th Single『ラブソングに襲われる』【MV full】"
  },
  {
   "songId": "komorebi-mezzoforte",
   "id": "4xBmuiQNGdc",
   "title": "＝LOVE（イコールラブ）/ 19th Single c/w『木漏れ日メゾフォルテ』【MV full】"
  },
  {
   "songId": "queens",
   "id": "Pyts1pc0u1A",
   "title": "＝LOVE（イコールラブ）/ 19th Single c/w『Queens』【MV full】"
  },
  {
   "songId": "gekiyaku-chudoku",
   "id": "Bco8bY9r_H4",
   "title": "＝LOVE（イコールラブ）/ 20th Single『劇薬中毒』【MV full】"
  },
  {
   "songId": "moratorium",
   "id": "ZROuG57QGls",
   "title": "＝LOVE（イコールラブ）/ 20th Single c/w『モラトリアム』【MV full】"
  },
  {
   "songId": "ohimesama-no-tsukurikata",
   "id": "2udLA8-QuD8",
   "title": "＝LOVE（イコールラブ）/ 20th Single c/w『お姫様の作り方』【MV full】"
  },
  {
   "songId": "koi-hajimemashita",
   "id": "ikFaEAlO5N0",
   "title": "＝LOVE（イコールラブ）/ 21st Single『恋、はじめました。』【MV full】"
  },
  {
   "songId": "natsunagori-summer-tune",
   "id": "_Bm66BRnM1A",
   "title": "＝LOVE（イコールラブ）/ 21st Single c/w『夏名残サマーチューン』【MV full】"
  },
  {
   "songId": "yume-no-tsuzuki",
   "id": "RjHjQlEjs_E",
   "title": "＝LOVE（イコールラブ）/ 21st Single c/w『夢の続き』【MV full】"
  },
  {
   "songId": "be-selfish",
   "id": "suf7S4AKdmY",
   "title": "＝LOVE（イコールラブ）/ 12th Single『Be Selfish』【MV full】"
  },
  {
   "songId": "sukitte-ienakatta",
   "id": "Jsz-Hzb4fyY",
   "title": "＝LOVE（イコールラブ）/ 12th Single c/w『好きって、言えなかった』【MV full】"
  },
  {
   "songId": "watashi-mahoutsukai",
   "id": "nqgFDf46MZI",
   "title": "＝LOVE（イコールラブ）/ 12th Single c/w『わたし、魔法使い』【MV full】"
  },
  {
   "songId": "mayonaka-mermaid",
   "id": "qzFBzJ2KWwY",
   "title": "＝LOVE 佐々木舞香 / 12th Single c/w『真夜中マーメイド』【MV full】（イコールラブ）"
  }
 ],
 "nonMvSongVideos": [
  {
   "songId": "kioku-no-dokoka-de",
   "id": "pybEwUoWDbE",
   "title": "＝LOVE（イコールラブ）/ 1st Single c/w『記憶のどこかで』【振り付け】"
  },
  {
   "songId": "start",
   "id": "HshrEcPx2hs",
   "title": "＝LOVE（イコールラブ）/ 1st Single c/w『スタート！』【振り付け】"
  },
  {
   "songId": "kimi-dake-no-hanamichi",
   "id": "Rk-tGMNqWxU",
   "title": "君だけの花道"
  },
  {
   "songId": "866",
   "id": "8hsjYIlJbQE",
   "title": "＝LOVE（イコールラブ）/ 866 -from 8th ANNIVERSARY PREMIUM TOUR at 富士急ハイランド コニファーフォレスト-【LIVE full】"
  },
  {
   "songId": "overture",
   "id": "FFcBFWI0buc",
   "title": "Overture"
  }
 ],
 "indexedPromos": [
  {
   "id": "fsZ4L2xkyYY",
   "title": "8/26発売 21stシングル表題曲「恋、はじめました。」MV白ドレスver.🧸゛先行配信&MV公開中💘ぜひチェックお願いします🎧⟡.·‪#恋はじめました‬#イコールラブ ‪#イコラブ‬#瀧脇笙古 🩷"
  },
  {
   "id": "iol33RJffaA",
   "title": "8/26発売 21stシングル表題曲「恋、はじめました。」MV白ドレスver.🧸゛先行配信&MV公開中💘ぜひチェックお願いします🎧⟡.·‪#恋はじめました‬#イコールラブ ‪#イコラブ‬#大谷映美里🩷"
  },
  {
   "id": "8wnvVk4oLFI",
   "title": "【＝LOVEメンバー紹介】「恋、はじめました。」MV公開中💘˒˒#오토시마리사#이코러브#音嶋莉沙#イコラブ #イコールラブ"
  },
  {
   "id": "8Z0FHF1tXIg",
   "title": "【＝LOVEメンバー紹介】「恋、はじめました。」MV公開中💘˒˒#모로하시사나  #이코러브#諸橋沙夏#イコラブ #イコールラブ"
  },
  {
   "id": "Aq2quk4vxp8",
   "title": "【＝LOVEメンバー紹介】「恋、はじめました。」MV公開中💘˒˒#오타니에미리 #이코러브#大谷映美里#イコラブ #イコールラブ"
  },
  {
   "id": "DPNp4KGT5lE",
   "title": "【＝LOVEメンバー紹介】「恋、はじめました。」MV公開中💘˒˒#야마모토안나 #이코러브#山本杏奈#イコラブ #イコールラブ"
  },
  {
   "id": "l1RreEiqpGE",
   "title": "【＝LOVEメンバー紹介】「恋、はじめました。」MV公開中💘˒˒#타카마츠히토미 #이코러브#髙松瞳#イコラブ #イコールラブ"
  },
  {
   "id": "lETcPUQuwXc",
   "title": "【＝LOVEメンバー紹介】「恋、はじめました。」MV公開中💘˒˒#타키와키쇼코 #이코러브#瀧脇笙古#イコラブ #イコールラブ"
  },
  {
   "id": "V3iyzHA1jxQ",
   "title": "【＝LOVEメンバー紹介】「恋、はじめました。」MV公開中💘˒˒#오바하나  #이코러브#大場花菜#イコラブ #イコールラブ"
  },
  {
   "id": "X84Pk3qQsxQ",
   "title": "【＝LOVEメンバー紹介】「恋、はじめました。」MV公開中💘˒˒#사이토키아라#이코러브#齋藤樹愛羅#イコラブ #イコールラブ"
  },
  {
   "id": "XP9GqodgxxA",
   "title": "【＝LOVEメンバー紹介】「恋、はじめました。」MV公開中💘˒˒#사사키마이카#이코러브#佐々木舞香#イコラブ #イコールラブ"
  },
  {
   "id": "ygV0EZeq7Rs",
   "title": "【＝LOVEメンバー紹介】「恋、はじめました。」MV公開中💘˒˒#노구치이오리 #이코러브#野口衣織#イコラブ #イコールラブ"
  },
  {
   "id": "gHgIeAfT-X0",
   "title": "“사랑, 시작했습니다.” MV공개중💘˒˒「恋、はじめました。」MV公開中💘˒˒#사랑시작했습니다#이코러브#イコラブ #イコールラブ"
  },
  {
   "id": "NgDwTnxUE5c",
   "title": "“사랑, 시작했습니다.” MV공개중💘˒˒「恋、はじめました。」MV公開中💘˒˒#사랑시작했습니다#이코러브#イコラブ #イコールラブ"
  },
  {
   "id": "xF6DGQszors",
   "title": "“사랑, 시작했습니다.” MV공개중💘˒˒「恋、はじめました。」MV公開中💘˒˒#사랑시작했습니다#이코러브#イコラブ #イコールラブ"
  },
  {
   "id": "7o7YsaAv5_M",
   "title": "8/26発売 21stシングル表題曲「恋、はじめました。」MV白ドレスver.🧸゛先行配信&MV公開中💘ぜひチェックお願いします🎧⟡.·‪#恋はじめました‬#イコールラブ ‪#イコラブ‬#野口衣織 🩷"
  },
  {
   "id": "De_gOOlWuCk",
   "title": "8/26発売 21stシングル表題曲「恋、はじめました。」MV白ドレスver.🧸先行配信&MV公開中💘ぜひチェックお願いします🎧⟡.·‪#恋はじめました‬#イコールラブ ‪#イコラブ‬#齋藤樹愛羅 🩷"
  },
  {
   "id": "e3PCWuSQsXg",
   "title": "8/26発売 21stシングル表題曲「恋、はじめました。」MV白ドレスver.🧸゛先行配信&MV公開中💘ぜひチェックお願いします🎧⟡.·‪#恋はじめました‬#イコールラブ ‪#イコラブ‬#山本杏奈 🩷"
  },
  {
   "id": "rppZtFrZZQA",
   "title": "8/26発売 21stシングル表題曲「恋、はじめました。」MV白ドレスver.🧸゛先行配信&MV公開中💘ぜひチェックお願いします🎧⟡.·‪#恋はじめました‬#イコールラブ ‪#イコラブ‬#諸橋沙夏 🩷"
  },
  {
   "id": "A8nlZ3yYufU",
   "title": "＝LOVE 21stシングル表題曲「恋、はじめました。」Music Videoが公開！ぜひご覧ください🎬#イコラブ #イコールラブ #恋はじめました"
  },
  {
   "id": "p6QeFJHHLpU",
   "title": "＝LOVE 21stシングル表題曲「恋、はじめました。」Music Videoが公開！ぜひご覧ください🎬#イコラブ #イコールラブ #恋はじめました"
  }
 ],
 "otherChannelVideos": [
  {
   "id": "Nnq2PlX9xIg",
   "title": "＝LOVE（イコールラブ）/ それでは聴いてください #04 山本杏奈×諸橋沙夏 ＜後篇＞『とくべチュ、して』"
  },
  {
   "id": "UlYk63I4KNk",
   "title": "＝LOVE（イコールラブ）/ それでは聴いてください #03 諸橋沙夏×山本杏奈 ＜前篇＞『恋、はじめました。』"
  },
  {
   "id": "9NvttCwINa0",
   "title": "＝LOVE（イコールラブ）/ それでは聴いてください #02 大谷映美里×大場花菜 ＜後篇＞『恋、はじめました。』"
  },
  {
   "id": "AhfOAk6iHoM",
   "title": "＝LOVE（イコールラブ）/ それでは聴いてください #01 大場花菜×大谷映美里 ＜前篇＞『とくべチュ、して』"
  },
  {
   "id": "WJsW1LmLNNY",
   "title": "＝LOVE（イコールラブ）/ 恋、はじめました。 -from 9th ANNIVERSARY PREMIUM CONCERT- 【LIVE full】"
  },
  {
   "id": "-Ek030kiS4w",
   "title": "【祝】「第77回NHK紅白歌合戦」初出場決定 / ＝LOVE（イコールラブ）"
  },
  {
   "id": "jr_IEdOX6lc",
   "title": "#イコラブ8周年ツアー @横浜スタジアムの映像商品が10/14に発売💿ライブ映像の一部をお届けします💘˒˒#山本杏奈 #イコラブ #イコールラブ"
  },
  {
   "id": "BhBl5Lp67dk",
   "title": "#イコラブ8周年ツアー @横浜スタジアムの映像商品が10/14に発売💿ライブ映像の一部をお届けします💘˒˒#諸橋沙夏 #イコラブ #イコールラブ"
  },
  {
   "id": "97BXESXjdOs",
   "title": "#イコラブ8周年ツアー @横浜スタジアムの映像商品が10/14に発売💿ライブ映像の一部をお届けします💘˒˒ #野口衣織 #イコラブ #イコールラブ"
  },
  {
   "id": "czy844ZUvzI",
   "title": "#イコラブ8周年ツアー @横浜スタジアムの映像商品が10/14に発売💿ライブ映像の一部をお届けします💘˒˒ #瀧脇笙古 #イコラブ #イコールラブ"
  },
  {
   "id": "eOJHqbN_TAs",
   "title": "#イコラブ8周年ツアー @横浜スタジアムの映像商品が10/14に発売💿ライブ映像の一部をお届けします💘˒˒ #髙松瞳 #イコラブ #イコールラブ"
  },
  {
   "id": "0SQgtf8DzrM",
   "title": "#イコラブ8周年ツアー @横浜スタジアムの映像商品が10/14に発売💿ライブ映像の一部をお届けします💘˒˒ #佐々木舞香 #イコラブ #イコールラブ"
  },
  {
   "id": "kSUj9lUyLpk",
   "title": "#イコラブ8周年ツアー @横浜スタジアムの映像商品が10/14に発売💿ライブ映像の一部をお届けします💘˒˒ #齋藤樹愛羅 #イコラブ #イコールラブ"
  },
  {
   "id": "S2eHj8VmEi0",
   "title": "#イコラブ8周年ツアー @横浜スタジアムの映像商品が10/14に発売💿ライブ映像の一部をお届けします💘˒˒ #音嶋莉沙 #イコラブ #イコールラブ"
  },
  {
   "id": "VjAZTmkBJYQ",
   "title": "#イコラブ8周年ツアー @横浜スタジアムの映像商品が10/14に発売💿ライブ映像の一部をお届けします💘˒˒ #大場花菜 #イコラブ #イコールラブ"
  },
  {
   "id": "c0dlRRjd-dc",
   "title": "#イコラブ8周年ツアー @横浜スタジアムの映像商品が10/14に発売💿ライブ映像の一部をお届けします💘˒˒ #大谷映美里 #イコラブ #イコールラブ"
  },
  {
   "id": "CRHXjLot5r4",
   "title": "“사랑、시작했습니다(Korean ver.)” 음원 공개가 시작되었습니다! 💘「恋、はじめました。」(Korean ver.)ぜひお聴きください！#인기가요 #人気歌謡#이코러브"
  },
  {
   "id": "Y5eFvtwVdYU",
   "title": "【特別公開】＝LOVE（イコールラブ）/『「部活中に目が合うなって思ってたんだ」』（TOKYO IDOL FESTIVAL 2026）"
  },
  {
   "id": "-acS8BRlNuE",
   "title": "＝LOVE（イコールラブ）/ 21st Single『恋、はじめました。』Dance version"
  },
  {
   "id": "T4cqqbKfGcA",
   "title": "＝LOVE（イコールラブ）/ 21st Single『Making of 恋、はじめました。』"
  },
  {
   "id": "6TDaGcSbm9M",
   "title": "＝LOVE（イコールラブ）/ 21st SingleType A・Type B 収録『齋藤樹愛羅presents 東京プレミアムツアー』【YouTube EDIT】"
  },
  {
   "id": "kEn98L5fFak",
   "title": "＝LOVE（イコールラブ）/ 21st Single『恋、はじめました。』360° Video version"
  },
  {
   "id": "usry25cSTBQ",
   "title": "＝LOVE（イコールラブ）/ 21st Single『恋、はじめました。』Position Shuffle version"
  },
  {
   "id": "xJinruGKA04",
   "title": "＝LOVE（イコールラブ）/ 21st Single『恋、はじめました。』Dance Practice version"
  },
  {
   "id": "LtnNcvZYB-Q",
   "title": "＝LOVE（イコールラブ）/ 21st Single『恋、はじめました。』One-Take Dance version"
  },
  {
   "id": "RjHjQlEjs_E",
   "title": "＝LOVE（イコールラブ）/ 21st Single c/w『夢の続き』【MV full】"
  },
  {
   "id": "_Bm66BRnM1A",
   "title": "＝LOVE（イコールラブ）/ 21st Single c/w『夏名残サマーチューン』【MV full】"
  },
  {
   "id": "jLfxXBNcAic",
   "title": "＝LOVE（イコールラブ）/ 21st Single『恋、はじめました。』Korean version / 사랑, 시작했습니다."
  },
  {
   "id": "yxfu-2TP8Vc",
   "title": "SBS「인기가요」에 출연했습니다💘゛신곡 「사랑, 시작했습니다.」를 선보이게 되었습니다🧸#이코러브　의 인기곡 3곡도 꼭 확인해 주세요!#Inkigayo  #사랑시작했습니다"
  }
 ]
};
