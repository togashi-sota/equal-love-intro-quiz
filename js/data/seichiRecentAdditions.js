// 聖地巡礼に「最近足した場所・登場」の控え（2026-12-23 v460 qa9 新設）。人が書く小さなデータ。
//
// 【何のためか】
// 質問AI の「最近追加された聖地は？」に答えるため。聖地のデータ（js/data/seichiSpots.js・seichiAppearances.js）には
// 「足した日」の項目が無く、古い場所の足した日は記録に残っていない。そこで、日付が分かる回の分だけをここに書く。
//   - 古い場所の日付は作らない（推測で足した日を書かない）。ここに無い場所は「足した日の記録が無い」として扱う。
//   - addedOn は「アプリのデータに足した日」（作業の日）。公開の日・公式の発表の日ではない。
//   - version はその回のアプリの版の名前（公開前でも、その回の名前を書く）。
// 【足し方】新しい回の分を、配列の先頭に1件足す。spotIds は seichiSpots.js の id、appearances は seichiAppearances.js の appearanceId と題
//   （題は質問AI がデータ本体を読まずに答えるための写し。tests/qaV460.test.js でデータ本体と同じかを確かめる）。
export const SEICHI_RECENT_ADDITIONS = Object.freeze([
  Object.freeze({
    version: "v460",
    addedOn: "2026-12-23",
    note: "東京ドーム公演の開催記念コラボの会場（三井アウトレットパーク・ららぽーと）など。v460 seichi9 の追加調査",
    // 新しい場所（11か所）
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
    // すでにある場所に足した登場（新しい場所の登場は spotIds で数えるので、ここには書かない）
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
  }),
]);
