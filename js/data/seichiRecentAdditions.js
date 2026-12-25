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
  Object.freeze({
    version: "v460",
    addedOn: "2026-12-23",
    note: "東京ドーム公演の開催記念コラボの会場（三井アウトレットパーク・ららぽーと）など。v460 seichi9 の追加調査",
    spotIds: Object.freeze([
      "mitsui-outlet-park-sapporo-kitahiroshima",
      "mitsui-outlet-park-sendai-port",
      "mitsui-outlet-park-makuhari",
      "mitsui-outlet-park-yokohama-bayside",
      "mitsui-outlet-park-hokuriku-oyabe",
      "mitsui-outlet-park-jazz-dream-nagashima",
      "mitsui-outlet-park-osaka-kadoma",
      "mitsui-outlet-park-marinpia-kobe",
      "lalaport-anjo",
      "lalaport-fukuoka",
      "lalaport-fujimi",
    ]),
    appearances: Object.freeze([
      Object.freeze({ id: "mitsui-outlet-park-kisarazu--tokyo-dome-collab-2027", spotId: "mitsui-outlet-park-kisarazu", title: "東京ドーム公演 開催記念" }),
      Object.freeze({ id: "lalaport-toyosu--tokyo-dome-collab-2027", spotId: "lalaport-toyosu", title: "東京ドーム公演 開催記念" }),
      Object.freeze({ id: "tokyo-dream-park--gift-2026", spotId: "tokyo-dream-park", title: "GIFT 〜Girls Idol Festival Tokyo〜 2026（DAY-1 に出演）" }),
      Object.freeze({ id: "edion-peace-wing-hiroshima--love-j-league-2026", spotId: "edion-peace-wing-hiroshima", title: "テレビ朝日「ラブ!!Jリーグ」はじめてのJリーグ" }),
      Object.freeze({ id: "nhk-hall--kouhaku-77-2026", spotId: "nhk-hall", title: "第77回NHK紅白歌合戦（初出場・出場予定）" }),
      Object.freeze({ id: "shibuya-modi--beyond-kyun-pop-2026", spotId: "shibuya-modi", title: "映像作品『STADIUM LIVE「Beyond \"KYUN\"♡」』発売記念 直筆POPパネル展示" }),
      Object.freeze({ id: "shibuya-tsutaya--beyond-kyun-pop-2026", spotId: "shibuya-tsutaya", title: "映像作品『STADIUM LIVE「Beyond \"KYUN\"♡」』発売記念 直筆POPパネル展示" }),
      Object.freeze({ id: "tower-records-shibuya--beyond-kyun-pop-2026", spotId: "tower-records-shibuya", title: "映像作品『STADIUM LIVE「Beyond \"KYUN\"♡」』発売記念 直筆POPパネル展示" }),
    ]),
    placeTypes: Object.freeze({
      "mitsui-outlet-park-sapporo-kitahiroshima": "collab",
      "mitsui-outlet-park-sendai-port": "collab",
      "mitsui-outlet-park-makuhari": "collab",
      "mitsui-outlet-park-yokohama-bayside": "collab",
      "mitsui-outlet-park-hokuriku-oyabe": "collab",
      "mitsui-outlet-park-jazz-dream-nagashima": "collab",
      "mitsui-outlet-park-osaka-kadoma": "collab",
      "mitsui-outlet-park-marinpia-kobe": "collab",
      "lalaport-anjo": "collab",
      "lalaport-fukuoka": "collab",
      "lalaport-fujimi": "collab",
      "mitsui-outlet-park-kisarazu": "collab",
      "lalaport-toyosu": "collab",
      "tokyo-dream-park": "other",
      "edion-peace-wing-hiroshima": "other",
      "nhk-hall": "upcoming",
      "shibuya-modi": "collab",
      "shibuya-tsutaya": "collab",
      "tower-records-shibuya": "collab",
    }),
  }),
  Object.freeze({
    version: "v450",
    addedOn: "2026-12-15",
    note: "新しい場所 1か所・すでにある場所に足した登場 0件",
    spotIds: Object.freeze([
      "kawagoe-hikawa-shrine",
    ]),
    appearances: Object.freeze([]),
    placeTypes: Object.freeze({
      "kawagoe-hikawa-shrine": "other",
    }),
  }),
]);
