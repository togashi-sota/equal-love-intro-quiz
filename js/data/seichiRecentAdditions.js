// 聖地巡礼に「最近足した場所・登場」の控え（2026-12-23 v460 qa9 新設。v461 seichi10 から tools/seichi/build-recent-additions.mjs が作る。手で直さない）。
//
// 【何のためか】
// 質問AI の「最近追加された聖地は？」に答えるため（聖地のデータ本体を読まずに答える。軽さのため）。
// 【元のデータ】場所（js/data/seichiSpots.js）・登場（js/data/seichiAppearances.js）の addedOn・addedIn。
//   - addedOn は「アプリのデータに入った日」（本線に入った日・日本時間）。公式の発表の日・メンバーが訪れた日・公開の日ではない。
//   - addedIn はその場所・登場が初めて公開された版。v460 より前の分は git の本線の履歴（tools/seichi/added-dates-from-git.mjs）で調べた。
//   - addedOn・addedIn の無いものは入れない（足した日を推測で作らない）。
// 【形】新しい版が先頭。spotIds はその版で新しく入った場所、appearances はすでにあった場所に足した登場（題は質問AI 用の写し）。
//   placeTypes：場所ごとに collab（期間限定のコラボ・展示。メンバーの来場とは限らない）／upcoming（これから開催の予定）／other（それ以外）。
//   期間限定のコラボ・これからの会場を「メンバーが訪れた聖地」と言わないために使う。
// 【作り直し方】データを直したら：node tools/seichi/build-recent-additions.mjs（tests/seichiV461.test.js がデータと同じかを確かめる）
export const SEICHI_RECENT_ADDITIONS = Object.freeze([
  Object.freeze({
    version: "v471",
    addedOn: "2026-12-28",
    note: "メンバー本人・施設・放送局の公式Xの投稿で会場が分かる催し（うたコンの NHK大阪ホール、芝公園のクリスマスマーケットの点灯式、東京ドームシティのイルミネーション点灯式、ボートレース浜名湖のボイス機・等身大パネル）。v471 data 係の追加調査",
    spotIds: Object.freeze([
      "nhk-osaka-hall",
    ]),
    appearances: Object.freeze([
      Object.freeze({ id: "shiba-park--tokyo-christmas-market-2025-opening", spotId: "shiba-park", title: "東京クリスマスマーケット 2025 in 芝公園（御成門駅前広場）オープニングセレモニー（点灯式・トークショー）" }),
      Object.freeze({ id: "tokyo-dome-city-collab--snow-dome-city-lighting-2026", spotId: "tokyo-dome-city-collab", title: "東京ドームシティ ウィンターイルミネーション『TOKYO SNOW DOME CITY』点灯式" }),
      Object.freeze({ id: "boat-race-hamanako--takamatsu-voice-2025", spotId: "boat-race-hamanako", title: "髙松瞳ボイス機の設置（舟券の購入時・的中券の払い戻し時の音声）" }),
      Object.freeze({ id: "boat-race-hamanako--takamatsu-panel-2025-01", spotId: "boat-race-hamanako", title: "レディース戦盛り上げ大使 髙松瞳の等身大パネル（6号艇の版）" }),
    ]),
    placeTypes: Object.freeze({
      "nhk-osaka-hall": "other",
      "shiba-park": "other",
      "tokyo-dome-city-collab": "other",
      "boat-race-hamanako": "collab",
    }),
  }),
  Object.freeze({
    version: "v470",
    addedOn: "2026-12-27",
    note: "公式スケジュールに会場がある催し（野口衣織の舞台挨拶・朗読劇、ラジオの公開収録、リリースイベントなど）の会場と、メンバー本人の公式Xの投稿（観戦・ライブのお礼）。v470 係D の追加調査",
    spotIds: Object.freeze([
      "tohocinemas-hibiya",
      "ginza-base-granbell",
      "emiterrace-tokorozawa",
      "kitazawa-town-hall",
      "suntory-hall",
      "theater-alpha-tokyo",
      "nagoya-fukiage-hall",
      "yunika-vision",
    ]),
    appearances: Object.freeze([
      Object.freeze({ id: "cool-japan-park-osaka-tt-hall--plus-live-2025-03", spotId: "cool-japan-park-osaka-tt-hall", title: "『＋LIVE ～＝LOVE＆芸人ゲームバトル～』" }),
      Object.freeze({ id: "cool-japan-park-osaka-tt-hall--plus-live2-2025-08", spotId: "cool-japan-park-osaka-tt-hall", title: "『＋LIVE2 ～＝LOVE＆芸人 MUSIC DAY～』（真夏のラフフェスin森ノ宮2025）" }),
      Object.freeze({ id: "zendentsu-hall--matte-muri-fes-2026", spotId: "zendentsu-hall", title: "「まって、ムリ！Fes」公開収録 Vol.3" }),
      Object.freeze({ id: "united-cinema-aquacity-odaiba--yuukawa-senkou-2026", spotId: "united-cinema-aquacity-odaiba", title: "TVアニメ「勇者パーティーにかわいい子がいたので、告白してみた。」キャスト舞台挨拶付き先行上映会" }),
      Object.freeze({ id: "kyocera-dome-osaka--kankore-2025aw", spotId: "kyocera-dome-osaka", title: "KANSAI COLLECTION 2025 AUTUMN & WINTER" }),
      Object.freeze({ id: "k-arena-yokohama--cdtv-haru-2026", spotId: "k-arena-yokohama", title: "CDTVライブ！ライブ！春の大感謝祭2026（出演）" }),
      Object.freeze({ id: "k-arena-yokohama--beat-ax-summer-2026", spotId: "k-arena-yokohama", title: "BEAT AX -SUMMER EDITION 2026-（出演）" }),
      Object.freeze({ id: "nippon-budokan--momoiro-utagassen-2024", spotId: "nippon-budokan", title: "第8回 ももいろ歌合戦 ～愛の大晦日～（出演）" }),
      Object.freeze({ id: "makuhari-event-hall--girlsaward-2025aw", spotId: "makuhari-event-hall", title: "Rakuten GirlsAward 2025 AUTUMN/WINTER（幕張メッセ 国際展示場 9〜11ホール）" }),
      Object.freeze({ id: "pacifico-yokohama-national-convention-hall--music-verse-fes-2024", spotId: "pacifico-yokohama-national-convention-hall", title: "MUSIC VERSE Fes.（日本テレビ「MUSIC VERSE」1周年記念）" }),
      Object.freeze({ id: "lala-arena-tokyo-bay--sasuke-idol-2025", spotId: "lala-arena-tokyo-bay", title: "SASUKE アイドル予選会2025―出場権争奪バトル―" }),
      Object.freeze({ id: "japan-national-stadium--stanaka-menu-2026", spotId: "japan-national-stadium", title: "STADIUM LIVE「Beyond \"KYUN\"♡」開催記念 スーベニアミニタオル付き限定メニュー" }),
      Object.freeze({ id: "saitama-super-arena--release-event-2026-02", spotId: "saitama-super-arena", title: "20thシングル『劇薬中毒』発売記念スペシャルリリースイベント（展示ホール）" }),
      Object.freeze({ id: "matsushita-imp-hall--release-event-2026-08", spotId: "matsushita-imp-hall", title: "21stシングル『恋、はじめました。』発売記念スペシャルリリースイベント（大阪）" }),
      Object.freeze({ id: "lalaport-nagoya-minato-aquls--release-event-2026-08", spotId: "lalaport-nagoya-minato-aquls", title: "21stシングル『恋、はじめました。』発売記念スペシャルリリースイベント（名古屋）" }),
      Object.freeze({ id: "sumida-sangyo-kaikan--release-event-2026-08", spotId: "sumida-sangyo-kaikan", title: "21stシングル『恋、はじめました。』発売記念スペシャルリリースイベント（東京）" }),
      Object.freeze({ id: "shinagawa-the-grand-hall--release-event-2026-08", spotId: "shinagawa-the-grand-hall", title: "21stシングル『恋、はじめました。』発売記念スペシャルリリースイベント（品川）" }),
      Object.freeze({ id: "mazda-stadium--yamamoto-carp-ouen-2026-08", spotId: "mazda-stadium", title: "山本杏奈 公式X（2日間マツダスタジアムでカープを応援した報告）" }),
    ]),
    placeTypes: Object.freeze({
      "tohocinemas-hibiya": "other",
      "ginza-base-granbell": "other",
      "emiterrace-tokorozawa": "other",
      "kitazawa-town-hall": "other",
      "suntory-hall": "other",
      "theater-alpha-tokyo": "other",
      "nagoya-fukiage-hall": "other",
      "yunika-vision": "collab",
      "cool-japan-park-osaka-tt-hall": "other",
      "zendentsu-hall": "other",
      "united-cinema-aquacity-odaiba": "other",
      "kyocera-dome-osaka": "other",
      "k-arena-yokohama": "other",
      "nippon-budokan": "other",
      "makuhari-event-hall": "other",
      "pacifico-yokohama-national-convention-hall": "other",
      "lala-arena-tokyo-bay": "other",
      "japan-national-stadium": "collab",
      "saitama-super-arena": "other",
      "matsushita-imp-hall": "other",
      "lalaport-nagoya-minato-aquls": "other",
      "sumida-sangyo-kaikan": "other",
      "shinagawa-the-grand-hall": "other",
      "mazda-stadium": "other",
    }),
  }),
  Object.freeze({
    version: "v465",
    addedOn: "2026-12-25",
    note: "東京ドーム公演の開催記念コラボの最後の施設（カラフルタウン岐阜。施設のイベントページに詳しい内容が出た）。v465 info12 の追加",
    spotIds: Object.freeze([
      "colorful-town-gifu",
    ]),
    appearances: Object.freeze([]),
    placeTypes: Object.freeze({
      "colorful-town-gifu": "collab",
    }),
  }),
  Object.freeze({
    version: "v461",
    addedOn: "2026-12-23",
    note: "東京ドーム公演の開催記念コラボの残りの施設（三井アウトレットパーク・ステラタウン・ラブラ万代・トレッサ横浜）と東京ドームシティのコラボ、公式 YouTube・MV のロケ地（ファンの調査による推定）など。v461 seichi10 の追加調査",
    spotIds: Object.freeze([
      "mitsui-outlet-park-iruma",
      "mitsui-outlet-park-tama-minami-osawa",
      "mitsui-outlet-park-okazaki",
      "mitsui-outlet-park-shiga-ryuo",
      "mitsui-outlet-park-kurashiki",
      "stellar-town-omiya",
      "lovela-bandai",
      "tressa-yokohama",
      "tokyo-dome-city-collab",
      "united-cinema-aquacity-odaiba",
      "purikura-land-noa-harajuku",
      "tokyo-station-granroof",
    ]),
    appearances: Object.freeze([]),
    placeTypes: Object.freeze({
      "mitsui-outlet-park-iruma": "collab",
      "mitsui-outlet-park-tama-minami-osawa": "collab",
      "mitsui-outlet-park-okazaki": "collab",
      "mitsui-outlet-park-shiga-ryuo": "collab",
      "mitsui-outlet-park-kurashiki": "collab",
      "stellar-town-omiya": "collab",
      "lovela-bandai": "collab",
      "tressa-yokohama": "collab",
      "tokyo-dome-city-collab": "collab",
      "united-cinema-aquacity-odaiba": "upcoming",
      "purikura-land-noa-harajuku": "other",
      "tokyo-station-granroof": "other",
    }),
  }),
]);
