// 聖地巡礼モードの「MV の台帳」：＝LOVE の曲ごとに、公式 MV の有無と、撮影地の調べの状態を持つ（≠ME・≒JOY の曲は入れない）。
// 【作り方】調査担当 S1・S2 の下書きの ledger を検証役が確かめて書いた（C:\EqualLove-seichi-research\v2\verify\merge.mjs・ledger.json）。
// 【海外の直し（2026-12-05）】海外の撮影地を聖地のデータに足した曲（natsumatope・be-selfish）の locationResearch・checkedAt・note を、検証役の版のとおりに直した（tools/seichi/merge-overseas.mjs）。
// 【v5 の直し（2026-12-05）】ヒロインズを not-found → found（御殿場市フィルムコミッションのロケ支援実績。C:\EqualLove-seichi-research\v5-verify\VERIFY.md）。確認日（checkedAt）は v4 と同じく変えていない。
// 【v438 mv6 の直し（2026-12-06）】撮影協力の欄に名前があるだけの場所（weekend-citron の農園・natsumatope の空港）を撮影地と断定しない note に直した（C:/EqualLove-ai-lab/v438/mv6verify/NOTES.md）。確認日（checkedAt）は変えていない。
// 【v441 seichi-sns の直し（2026-12-07）】ファンのロケ地ブログの具体的な根拠で一般に訪問できる場面の場所を足した3曲（boku-no-heroine 本須賀海水浴場・
//   doko-ga-suki-ka-itte 天空橋駅・darenimo-barezuni 四街道市文化センター）を not-found → partial に。式場とされる komorebi-mezzoforte・ohimesama-no-tsukurikata は今までどおり載せない
// 【v442 seichi-research（2026-12-07）】調査中だった候補の見直しで、一般に訪問できる場面の場所を足した2曲（iranai-twintail みらい館大明・
//   oshi-no-iru-sekai モディス渋谷店のカラオケの部屋）を not-found → partial に（ファンの調査による推定）
// mv            : "official"＝公式 YouTube に MV がある／"none"＝MV が無い（根拠のあるときだけ）／"unknown"＝分からない・公式 YouTube に無い
// locationResearch : "found"＝データに入れた撮影地がある／"partial"＝一部の場面だけ／"not-found"＝調べたが分からない／"not-applicable"＝実写の撮影地が無い（アニメなど）・MV が無い
// note          : 利用者に見せてよい短い文（推測を事実のように書かない）
// 【v461 seichi10（2026-12-23）】koi-hajimemashita を not-found → partial に（冒頭 0:13 ごろのビルの外観＝みなとみらいグランドセントラルタワー。ファンのロケ地ブログの推定。
//   スタジオ・屋上・式場の場面は載せない）。ほかの曲の locationResearch は変えていない（動画の項目は mvdata10 の持ち分なので触っていない）
// 【v463 seichi11（2026-12-24）】koi-hajimemashita を partial → not-found に戻した（根拠の見直し：ファンの調査どうしで確かさが食い違い、場面とされる屋上は
//   一般の人が入れない。みなとみらいグランドセントラルタワーは一覧から外し、元の記録を tools/seichi/held-spots.json〈確認候補〉に移した。C:\EqualLove-ai-lab\v463\seichi11\NOTES.md）
export const SEICHI_MV_LEDGER_CHECKED_AT = "2026-12-03";

export const SEICHI_MV_LEDGER = [
  {
    "songId": "love",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=xOAaBsPaPpY",
    "publishedAt": "2017-08-18",
    "locationResearch": "found",
    "checkedAt": "2026-12-03",
    "note": "ファンの調査による推定の撮影地です（公式の発表はありません）"
  },
  {
    "songId": "kioku-no-dokoka-de",
    "mv": "none",
    "videoUrl": null,
    "publishedAt": null,
    "locationResearch": "not-applicable",
    "checkedAt": "2026-12-03",
    "note": "MV はありません（公式の音源・振り付け動画などだけ）"
  },
  {
    "songId": "start",
    "mv": "unknown",
    "videoUrl": null,
    "publishedAt": null,
    "locationResearch": "not-found",
    "checkedAt": "2026-12-04",
    "note": "MV は DVD の特典だけに入っています（公式 YouTube にはありません）。撮影地は確かめていません"
  },
  {
    "songId": "zurui-yo-zurui-ne",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=J5eTB_0SEeg",
    "publishedAt": "2019-10-04",
    "locationResearch": "found",
    "checkedAt": "2026-12-03",
    "note": "ファンの調査による推定の撮影地です（公式の発表はありません）"
  },
  {
    "songId": "bokura-no-seifuku-christmas",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=YIjPbF-dKQA",
    "publishedAt": "2017-11-06",
    "locationResearch": "found",
    "checkedAt": "2026-12-03",
    "note": "公式の情報で確かめた撮影地です"
  },
  {
    "songId": "todoite-love-you",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=RxcNhst20uw",
    "publishedAt": "2017-11-20",
    "locationResearch": "not-found",
    "checkedAt": "2026-12-04",
    "note": "撮影地はまだ確認できていません"
  },
  {
    "songId": "youkoso-ikorabu-numa",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=z858cLcnaJo",
    "publishedAt": "2021-03-03",
    "locationResearch": "found",
    "checkedAt": "2026-12-03",
    "note": "ファンの調査による推定の撮影地です（公式の発表はありません）"
  },
  {
    "songId": "sakura-no-saku-oto-ga-shita",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=0ImFNEs7P_Q",
    "publishedAt": "2021-03-23",
    "locationResearch": "found",
    "checkedAt": "2026-12-03",
    "note": "ファンの調査による推定の撮影地です（公式の発表はありません）"
  },
  {
    "songId": "oh-darling",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=E-mJ15dJ3Fg",
    "publishedAt": "2021-04-28",
    "locationResearch": "found",
    "checkedAt": "2026-12-03",
    "note": "公式の情報で確かめた撮影地です"
  },
  {
    "songId": "senobi-in-love",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=9SX3F0LDdQc",
    "publishedAt": "2021-05-03",
    "locationResearch": "not-found",
    "checkedAt": "2026-12-04",
    "note": "スタジオ・セットでの撮影と見られます（撮影地は載せていません）"
  },
  {
    "songId": "cinema",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=evMRqRppb5w",
    "publishedAt": "2021-04-21",
    "locationResearch": "not-found",
    "checkedAt": "2026-12-04",
    "note": "スタジオ・セットでの撮影と見られます（撮影地は載せていません）"
  },
  {
    "songId": "genneki-idol-chu",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=j0m03h8KD2U",
    "publishedAt": "2021-05-05",
    "locationResearch": "not-found",
    "checkedAt": "2026-12-04",
    "note": "スタジオ・セットでの撮影と見られます（撮影地は載せていません）"
  },
  {
    "songId": "haikei-anata-sama",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=PFBhWKdjBTQ",
    "publishedAt": "2021-05-08",
    "locationResearch": "not-found",
    "checkedAt": "2026-12-04",
    "note": "スタジオ・セットでの撮影と見られます（撮影地は載せていません）"
  },
  {
    "songId": "24-7",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=aEZJGY4_aQo",
    "publishedAt": "2021-07-05",
    "locationResearch": "not-found",
    "checkedAt": "2026-12-04",
    "note": "スタジオ・セットでの撮影と見られます（撮影地は載せていません）"
  },
  {
    "songId": "oneesan-ja-dame-desuka",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=NbEMIGOK3pA",
    "publishedAt": "2021-05-26",
    "locationResearch": "not-found",
    "checkedAt": "2026-12-04",
    "note": "スタジオ・セットでの撮影と見られます（撮影地は載せていません）"
  },
  {
    "songId": "seishun-subliminal",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=8id6i_QeNJM",
    "publishedAt": "2020-10-24",
    "locationResearch": "found",
    "checkedAt": "2026-12-03",
    "note": "公式の情報で確かめた撮影地です"
  },
  {
    "songId": "shukipi",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=hTu7a1kRXYQ",
    "publishedAt": "2020-11-24",
    "locationResearch": "not-found",
    "checkedAt": "2026-12-04",
    "note": "スタジオ・セットでの撮影と見られます（撮影地は載せていません）"
  },
  {
    "songId": "ryuseigun",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=FbMXfjeUXXA",
    "publishedAt": "2020-12-07",
    "locationResearch": "found",
    "checkedAt": "2026-12-03",
    "note": "ファンの調査による推定の撮影地です（公式の発表はありません）"
  },
  {
    "songId": "teokure-caution",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=w0N0TiOlAY0",
    "publishedAt": "2018-04-09",
    "locationResearch": "partial",
    "checkedAt": "2026-12-04",
    "note": "一部の場面の撮影地だけを載せています。ファンの調査による推定の撮影地です（公式の発表はありません）"
  },
  {
    "songId": "bukatsuchu-ni-megaau-natte-omotteta-nda",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=vJIPN_iZnIU",
    "publishedAt": "2018-05-07",
    "locationResearch": "not-found",
    "checkedAt": "2026-12-04",
    "note": "撮影地はまだ確認できていません"
  },
  {
    "songId": "kiara-tasuke-ni-kita-zo",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=Qg9344QHJDU",
    "publishedAt": "2018-05-16",
    "locationResearch": "not-found",
    "checkedAt": "2026-12-04",
    "note": "撮影地はまだ確認できていません"
  },
  {
    "songId": "want-you-want-you",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=Bot92Nn-ozk",
    "publishedAt": "2018-09-06",
    "locationResearch": "not-found",
    "checkedAt": "2026-12-04",
    "note": "撮影地は一般公開されていない施設（学校・式場・貸しスペースなど）とされるため、載せていません"
  },
  {
    "songId": "ima-kono-fune-ni-nore",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=canxm5HHHQc",
    "publishedAt": "2018-10-13",
    "locationResearch": "not-found",
    "checkedAt": "2026-12-04",
    "note": "撮影地はまだ確認できていません"
  },
  {
    "songId": "aikatsu-happy-end",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=SrqqHpWIN9M",
    "publishedAt": "2018-10-09",
    "locationResearch": "not-applicable",
    "checkedAt": "2026-12-03",
    "note": "アニメーションの MV で、実在の撮影地はありません"
  },
  {
    "songId": "sagase-diamond-lily",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=t5r0rNwjXQU",
    "publishedAt": "2019-03-25",
    "locationResearch": "found",
    "checkedAt": "2026-12-03",
    "note": "公式の情報で確かめた場所と、ファンの調査による推定の場所があります"
  },
  {
    "songId": "iranai-twintail",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=hRdSH41gjx0",
    "publishedAt": "2019-05-01",
    "locationResearch": "partial",
    "checkedAt": "2026-12-07",
    "note": "一部の場面の撮影地だけを載せています。ファンの調査による推定の撮影地です（公式の発表はありません）"
  },
  {
    "songId": "niji-no-moto",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=qoPqgiQVhok",
    "publishedAt": "2019-05-11",
    "locationResearch": "found",
    "checkedAt": "2026-12-03",
    "note": "ファンの調査による推定の撮影地です（公式の発表はありません）"
  },
  {
    "songId": "sweetest-girl",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=TA0oDNGCFHQ",
    "publishedAt": "2019-11-08",
    "locationResearch": "not-found",
    "checkedAt": "2026-12-04",
    "note": "スタジオ・セットでの撮影と見られます（撮影地は載せていません）"
  },
  {
    "songId": "oshi-no-iru-sekai",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=E8OqOUTLesg",
    "publishedAt": "2019-11-16",
    "locationResearch": "partial",
    "checkedAt": "2026-12-07",
    "note": "一部の場面の撮影地だけを載せています。ファンの調査による推定の撮影地です（公式の発表はありません）"
  },
  {
    "songId": "cameo",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=iEYwHScdJFQ",
    "publishedAt": "2020-03-28",
    "locationResearch": "not-found",
    "checkedAt": "2026-12-04",
    "note": "スタジオ・セットでの撮影と見られます（撮影地は載せていません）"
  },
  {
    "songId": "kimi-to-watashi-no-uta",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=juImxVpogRY",
    "publishedAt": "2020-04-16",
    "locationResearch": "not-found",
    "checkedAt": "2026-12-04",
    "note": "撮影地は一般公開されていない施設（学校・式場・貸しスペースなど）とされるため、載せていません"
  },
  {
    "songId": "my-voice-is-for-you",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=v3wVAbAWrE0",
    "publishedAt": "2022-08-03",
    "locationResearch": "found",
    "checkedAt": "2026-12-03",
    "note": "ファンの調査による推定の撮影地です（公式の発表はありません）"
  },
  {
    "songId": "the-5th",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=Q1-yYjZqk7o",
    "publishedAt": "2021-11-12",
    "locationResearch": "found",
    "checkedAt": "2026-12-03",
    "note": "公式の情報で確かめた場所と、ファンの調査による推定の場所があります"
  },
  {
    "songId": "ohimesama-ni-shiteyo",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=oCb89c0MDVk",
    "publishedAt": "2021-12-15",
    "locationResearch": "not-found",
    "checkedAt": "2026-12-04",
    "note": "スタジオ・セットでの撮影と見られます（撮影地は載せていません）"
  },
  {
    "songId": "poison-girl",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=2l7yxbJ2Eqc",
    "publishedAt": "2021-12-13",
    "locationResearch": "not-found",
    "checkedAt": "2026-12-04",
    "note": "スタジオ・セットでの撮影と見られます（撮影地は載せていません）"
  },
  {
    "songId": "bpm170-no-kimi-e",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=TCTylb6qGdw",
    "publishedAt": "2021-12-17",
    "locationResearch": "partial",
    "checkedAt": "2026-12-04",
    "note": "一部の場面の撮影地だけを載せています。ファンの調査による推定の撮影地です（公式の発表はありません）"
  },
  {
    "songId": "ano-ko-complex",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=ShbfYtAPXuI",
    "publishedAt": "2022-04-30",
    "locationResearch": "found",
    "checkedAt": "2026-12-03",
    "note": "公式の情報で確かめた撮影地です"
  },
  {
    "songId": "egao-no-recipe",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=LKwERkGBiog",
    "publishedAt": "2022-05-19",
    "locationResearch": "found",
    "checkedAt": "2026-12-03",
    "note": "公式の情報で確かめた場所と、ファンの調査による推定の場所があります"
  },
  {
    "songId": "shiran-kedo",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=IplzPaWoFXo",
    "publishedAt": "2022-05-25",
    "locationResearch": "not-found",
    "checkedAt": "2026-12-04",
    "note": "撮影地の店舗は営業形態が変わったため掲載していません"
  },
  {
    "songId": "boku-no-heroine",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=AJ1GQ-iLyEM",
    "publishedAt": "2022-05-24",
    "locationResearch": "partial",
    "checkedAt": "2026-12-07",
    "note": "一部の場面の撮影地だけを載せています。ファンの調査による推定の撮影地です（公式の発表はありません）"
  },
  {
    "songId": "takaramono-wa-green",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=mxKcIpKgwP0",
    "publishedAt": "2023-12-02",
    "locationResearch": "found",
    "checkedAt": "2026-12-03",
    "note": "ソロコンサートの映像を使った MV と見られます（会場は公式の公演情報との照合による推定）"
  },
  {
    "songId": "kimi-dake-no-hanamichi",
    "mv": "none",
    "videoUrl": null,
    "publishedAt": null,
    "locationResearch": "not-applicable",
    "checkedAt": "2026-12-03",
    "note": "MV はありません（公式の音源・振り付け動画などだけ）"
  },
  {
    "songId": "okaeri-hanadayori",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=3qUaLsDj__M",
    "publishedAt": "2023-03-27",
    "locationResearch": "found",
    "checkedAt": "2026-12-03",
    "note": "公式の情報で確かめた場所と、ファンの調査による推定の場所があります"
  },
  {
    "songId": "naisho-banashi",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=1Cy9oaBAxns",
    "publishedAt": "2025-08-10",
    "locationResearch": "found",
    "checkedAt": "2026-12-03",
    "note": "ファンの調査による推定の撮影地です（公式の発表はありません）"
  },
  {
    "songId": "weekend-citron",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=skgh3juWdFU",
    "publishedAt": "2021-07-07",
    "locationResearch": "found",
    "checkedAt": "2026-12-03",
    "note": "撮影協力（説明欄の Special Thanks）に名前のある農園です。どの場面をここで撮ったかは公式には書かれていません"
  },
  {
    "songId": "zuttomo-anken",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=L7QUReMgJBY",
    "publishedAt": "2021-08-22",
    "locationResearch": "not-found",
    "checkedAt": "2026-12-04",
    "note": "撮影地とされる施設は営業を終えているため、載せていません"
  },
  {
    "songId": "natsumatsuri-koishitau",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=8VBDO8ZQyDo",
    "publishedAt": "2021-08-23",
    "locationResearch": "found",
    "checkedAt": "2026-12-03",
    "note": "ファンの調査による推定の撮影地です（公式の発表はありません）"
  },
  {
    "songId": "shukusai",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=m8WtzVPXxwU",
    "publishedAt": "2021-08-26",
    "locationResearch": "found",
    "checkedAt": "2026-12-03",
    "note": "公式の情報で確かめた撮影地です"
  },
  {
    "songId": "kono-sora-ga-trigger",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=20QJax8CwQo",
    "publishedAt": "2023-01-27",
    "locationResearch": "found",
    "checkedAt": "2026-12-03",
    "note": "公式の情報で確かめた場所と、ファンの調査による推定の場所があります"
  },
  {
    "songId": "junkies",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=POBlJq_P8os",
    "publishedAt": "2023-02-25",
    "locationResearch": "not-found",
    "checkedAt": "2026-12-04",
    "note": "撮影地は一般公開されていない施設（学校・式場・貸しスペースなど）とされるため、載せていません"
  },
  {
    "songId": "love-create",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=11SXnMJKljk",
    "publishedAt": "2023-02-27",
    "locationResearch": "not-found",
    "checkedAt": "2026-12-04",
    "note": "スタジオ・セットでの撮影と見られます（撮影地は載せていません）"
  },
  {
    "songId": "kiara-tiara",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=WB30LnBxwfk",
    "publishedAt": "2023-02-21",
    "locationResearch": "not-found",
    "checkedAt": "2026-12-04",
    "note": "スタジオ・セットでの撮影と見られます（撮影地は載せていません）"
  },
  {
    "songId": "natsumatope",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=Y1Bboo5KXL4",
    "publishedAt": "2023-06-19",
    "locationResearch": "found",
    "checkedAt": "2026-12-05",
    "note": "セブ島・マクタン島・ナルスアン島・カオハガン島で撮影された MV です（公式の説明欄）。撮影協力にマクタン・セブ国際空港などの名前がありますが、空港の場面がこの空港かは確かめられていません。島の中の場所も公式には書かれていません"
  },
  {
    "songId": "dakaratote",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=zKkx-rtOIPo",
    "publishedAt": "2023-07-10",
    "locationResearch": "found",
    "checkedAt": "2026-12-03",
    "note": "ファンの調査による推定の撮影地です（公式の発表はありません）"
  },
  {
    "songId": "heroines",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=B2teLF9l4aI",
    "publishedAt": "2023-07-08",
    "locationResearch": "found",
    "checkedAt": "2026-12-05",
    "note": "公式の情報（御殿場市フィルムコミッション）で確かめた撮影地です（学校の場面は訪問をおすすめしません）"
  },
  {
    "songId": "love-locke",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=u_Y91a-uILM",
    "publishedAt": "2023-07-12",
    "locationResearch": "not-found",
    "checkedAt": "2026-12-04",
    "note": "撮影地は一般公開されていない施設（学校・式場・貸しスペースなど）とされるため、載せていません"
  },
  {
    "songId": "last-note-shika-shiranai",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=C8WMX7dEH7Y",
    "publishedAt": "2023-10-18",
    "locationResearch": "found",
    "checkedAt": "2026-12-03",
    "note": "公式の情報で確かめた場所と、ファンの調査による推定の場所があります"
  },
  {
    "songId": "drive-date-tonai",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=Y3aRUM8ebKE",
    "publishedAt": "2023-11-23",
    "locationResearch": "found",
    "checkedAt": "2026-12-03",
    "note": "ファンの調査による推定の撮影地です（公式の発表はありません）"
  },
  {
    "songId": "kyousou-catastrophe",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=RG_B3gfOzLo",
    "publishedAt": "2023-11-25",
    "locationResearch": "not-found",
    "checkedAt": "2026-12-04",
    "note": "撮影地は一般公開されていない施設（学校・式場・貸しスペースなど）とされるため、載せていません"
  },
  {
    "songId": "doko-ga-suki-ka-itte",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=Mdsq8dUNvrI",
    "publishedAt": "2023-11-27",
    "locationResearch": "partial",
    "checkedAt": "2026-12-07",
    "note": "一部の場面の撮影地だけを載せています。ファンの調査による推定の撮影地です（公式の発表はありません）"
  },
  {
    "songId": "norotte-norotte",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=cyRZGtNx_a4",
    "publishedAt": "2024-02-03",
    "locationResearch": "found",
    "checkedAt": "2026-12-03",
    "note": "ファンの調査による推定の撮影地です（公式の発表はありません）"
  },
  {
    "songId": "darenimo-barezuni",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=E4PVynHrfp8",
    "publishedAt": "2024-03-04",
    "locationResearch": "partial",
    "checkedAt": "2026-12-07",
    "note": "一部の場面の撮影地だけを載せています。ファンの調査による推定の撮影地です（公式の発表はありません）"
  },
  {
    "songId": "kimi-no-dai-3-button",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=xmo-UbsUZE4",
    "publishedAt": "2024-03-05",
    "locationResearch": "found",
    "checkedAt": "2026-12-03",
    "note": "公式の情報で確かめた撮影地です（学校の校内のため訪問はおすすめしません）"
  },
  {
    "songId": "zettai-idol-yamenaide",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=17NBPoc78oM",
    "publishedAt": "2024-06-22",
    "locationResearch": "not-found",
    "checkedAt": "2026-12-04",
    "note": "MV はスタジオでの撮影とされます。ジャケット写真の撮影地を載せています"
  },
  {
    "songId": "nakanaori-shu-cream",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=D0SfIi-0Zpo",
    "publishedAt": "2024-07-24",
    "locationResearch": "found",
    "checkedAt": "2026-12-03",
    "note": "公式の情報で確かめた撮影地です"
  },
  {
    "songId": "umi-to-lemon-tea",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=i024yWd9oiI",
    "publishedAt": "2024-07-29",
    "locationResearch": "found",
    "checkedAt": "2026-12-03",
    "note": "ファンの調査による推定の撮影地です（公式の発表はありません）"
  },
  {
    "songId": "tokubechu-shite",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=F3P8vcZkIh4",
    "publishedAt": "2025-02-02",
    "locationResearch": "not-found",
    "checkedAt": "2026-12-04",
    "note": "スタジオ・セットでの撮影と見られます（撮影地は載せていません）"
  },
  {
    "songId": "koibito-ijou-suki-miman",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=p-jc9qMpBb4",
    "publishedAt": "2025-01-28",
    "locationResearch": "found",
    "checkedAt": "2026-12-03",
    "note": "公式の情報で確かめた撮影地です（大学の構内のため訪問はおすすめしません）"
  },
  {
    "songId": "chotokkyu-tousouchu",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=d20dEAtbL08",
    "publishedAt": "2025-02-27",
    "locationResearch": "found",
    "checkedAt": "2026-12-03",
    "note": "公式の情報で確かめた撮影地です（大学の構内のため訪問はおすすめしません）"
  },
  {
    "songId": "love-song-ni-osowareru",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=_cf4UTe1qrY",
    "publishedAt": "2025-09-06",
    "locationResearch": "not-found",
    "checkedAt": "2026-12-04",
    "note": "撮影地は一般公開されていない施設（学校・式場・貸しスペースなど）とされるため、載せていません"
  },
  {
    "songId": "komorebi-mezzoforte",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=4xBmuiQNGdc",
    "publishedAt": "2025-09-27",
    "locationResearch": "not-found",
    "checkedAt": "2026-12-04",
    "note": "撮影地は一般公開されていない施設（学校・式場・貸しスペースなど）とされるため、載せていません"
  },
  {
    "songId": "queens",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=Pyts1pc0u1A",
    "publishedAt": "2025-10-03",
    "locationResearch": "found",
    "checkedAt": "2026-12-03",
    "note": "公式の情報で確かめた撮影地です"
  },
  {
    "songId": "gekiyaku-chudoku",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=Bco8bY9r_H4",
    "publishedAt": "2026-03-01",
    "locationResearch": "found",
    "checkedAt": "2026-12-03",
    "note": "ファンの調査による推定の撮影地です（公式の発表はありません）"
  },
  {
    "songId": "moratorium",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=ZROuG57QGls",
    "publishedAt": "2026-03-24",
    "locationResearch": "found",
    "checkedAt": "2026-12-03",
    "note": "ファンの調査による推定の撮影地です（公式の発表はありません）"
  },
  {
    "songId": "ohimesama-no-tsukurikata",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=2udLA8-QuD8",
    "publishedAt": "2026-03-31",
    "locationResearch": "not-found",
    "checkedAt": "2026-12-04",
    "note": "撮影地は一般公開されていない施設（学校・式場・貸しスペースなど）とされるため、載せていません"
  },
  {
    "songId": "koi-hajimemashita",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=ikFaEAlO5N0",
    "publishedAt": "2026-08-14",
    "locationResearch": "not-found",
    "checkedAt": "2026-12-24",
    "note": "撮影地の候補（みなとみらいのビルの屋上とするファンの調査）はありますが、確かな根拠が無く、屋上は一般の人が入れないため載せていません"
  },
  {
    "songId": "natsunagori-summer-tune",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=_Bm66BRnM1A",
    "publishedAt": "2026-08-24",
    "locationResearch": "found",
    "checkedAt": "2026-12-03",
    "note": "ファンの調査による推定の撮影地です（公式の発表はありません）"
  },
  {
    "songId": "yume-no-tsuzuki",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=RjHjQlEjs_E",
    "publishedAt": "2026-08-25",
    "locationResearch": "found",
    "checkedAt": "2026-12-03",
    "note": "公式の情報で確かめた場所と、ファンの調査による推定の場所があります"
  },
  {
    "songId": "866",
    "mv": "unknown",
    "videoUrl": null,
    "publishedAt": null,
    "locationResearch": "not-found",
    "checkedAt": "2026-12-04",
    "note": "MV は映像商品・配信だけとされます（公式 YouTube にはありません）。撮影地は確かめていません"
  },
  {
    "songId": "overture",
    "mv": "none",
    "videoUrl": null,
    "publishedAt": null,
    "locationResearch": "not-applicable",
    "checkedAt": "2026-12-03",
    "note": "MV はありません（公式の音源・振り付け動画などだけ）"
  },
  {
    "songId": "be-selfish",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=suf7S4AKdmY",
    "publishedAt": "2022-08-25",
    "locationResearch": "found",
    "checkedAt": "2026-12-05",
    "note": "韓国で2日間撮影された MV です（公式の説明欄）。撮影した都市・スタジオは公表されていません"
  },
  {
    "songId": "sukitte-ienakatta",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=Jsz-Hzb4fyY",
    "publishedAt": "2022-09-17",
    "locationResearch": "not-found",
    "checkedAt": "2026-12-04",
    "note": "撮影地は一般公開されていない施設（学校・式場・貸しスペースなど）とされるため、載せていません"
  },
  {
    "songId": "watashi-mahoutsukai",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=nqgFDf46MZI",
    "publishedAt": "2022-09-23",
    "locationResearch": "not-found",
    "checkedAt": "2026-12-04",
    "note": "撮影地は一般公開されていない施設（学校・式場・貸しスペースなど）とされるため、載せていません"
  },
  {
    "songId": "mayonaka-mermaid",
    "mv": "official",
    "videoUrl": "https://www.youtube.com/watch?v=qzFBzJ2KWwY",
    "publishedAt": "2022-09-25",
    "locationResearch": "found",
    "checkedAt": "2026-12-03",
    "note": "ファンの調査による推定の撮影地です（公式の発表はありません）"
  }
];
