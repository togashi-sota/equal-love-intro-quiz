// 聖地巡礼モードの「作品の中の登場」のデータ（spotId で js/data/seichiSpots.js の場所につなぐ）。
// 【このファイルは tools/seichi/import-research.mjs が作る。手で直さない】
//   元：調査担当のデータ（C:\EqualLove-seichi-research\data\seichiAppearances.js）
// 決まった値の意味は js/seichiSchema.js。
//
// 【件数】登場 815 件（tv 149・event 144・youtube 132・live 118・mv 100・collab 62・bonus-video 41・photobook 18・magazine 17・exhibition 14・radio 7・sns 7・ad 3・drama 3）
// 【データの直し（2027-01-01）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v473 data 係：新しい聖地 1 か所（新国立劇場：日本レコード大賞の会場）・登場 2 件（2025・2026 のレコード大賞）、紅白の登場の予定を済みに直す）。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-28）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v471 data 係：新しい聖地 1 か所（NHK大阪ホール）・登場 5 件（公式スケジュール・施設の発表・本人と施設の公式X）、今ある場所 2 か所の直し、グループの登場 4 件に本人の X 投稿を根拠として足す）。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-27）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v470 係D：新しい聖地 8 か所・登場 26 件（公式スケジュール・お知らせの会場、本人の公式Xの投稿）と、今ある登場 7 件への本人の投稿 12 件）。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-26）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v466 info13：種類と確かさの取り違えの直し（木更津のアウトレットは公式のコラボの実施施設なので確認済み・来訪の動画は推定のまま／西武園ゆうえんちの分類を撮影地の遊園地に／渋谷の直筆POPパネルの展示に終わりの日））。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-25）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v465 info12：カラフルタウン岐阜（東京ドーム公演の開催記念コラボ。施設のイベントページの詳細が公開された））。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-24）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v463 seichi11：根拠の足りないみなとみらいグランドセントラルタワーを一覧から外し、元の記録を tools/seichi/held-spots.json へ（名前は js/data/seichiHeldSpots.js））。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-24）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v463 seichi11：推定の3か所の根拠の見直し（2か所は推定のまま根拠・不確かな理由を書き直し、みなとみらいグランドセントラルタワーは確認候補へ）・しょこりさんぽの出演者・握手会のあった店の確認の範囲）。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-23）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v461 seichi10：東京ドーム公演の開催記念コラボの残り（8か所）・東京ドームシティのコラボ・アクアシティお台場の上映会（予定）・公式 YouTube と MV のロケ地（推定 3か所）・登場の公開日と URL の直し・施設のリンクの見直し）。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-23）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・場所・登場の addedOn（アプリのデータに入った日）を git の履歴から入れる（v461 seichi10））。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-23）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v460 seichi9：コラボの題を短く）。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-23）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v460 seichi9：東京ドーム開催記念コラボ（三井 13 施設）・TOKYO DREAM PARK の GIFT・エディオンピースウイング広島・紅白・渋谷の直筆POP）。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-15）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v451 seichi2：ゼロイチ（2021-05-15）の川越氷川神社（推定））。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-15）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v450 seichi 第2回のレビューの直し）。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-15）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v450 seichi 追加調査：テレビの単発ロケ（TVでた蔵の放送記録・保存版で店名とメンバーの名前を確かめた店）・MTV VMAJ 2026・TIF 2018〜2023）。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-15）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v450 seichi：足した番組の登場の題名から日付を外す（作品の行で切れないように））。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-15）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v450 seichi：テレビの単発ロケ（番組の放送記録・お店の公式発表で確かめた店）・2025〜2026 のフェス出演・公式 TikTok のお礼の投稿リンク）。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-14）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v447 seichi：公式の活動（CD 店への来店・サイン）を「本人SNS・訪問地」の種類から外す）。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-11）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v445 seichi：2018〜2019 のラジオの公開生放送の会場（＝LOVE 公式サイトのスケジュールに会場の名前がある 3 か所：ソラリアプラザのサテライトスタジオ・天神きらめき通りスタジオ・ユアエルム八千代台店の屋上））。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-11）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v445 seichi：イベンターノートの 2017〜2019-03 と 2019 の公開放送から、公式・主催者の告知で確かめた 2 か所（キラリナ京王吉祥寺の屋上・サカエチカのクリスタル広場））。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-08）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v444 seichi：ファンのロケ地ブログの未登録の2か所（MV の場面と施設の写真を並べた調査。公式の発表はない））。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-07）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v443 seichi-research（その2）：公式のお知らせで確かめた上映会の会場）。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-07）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v443 seichi-research：公式のスペシャルプレゼント告知（8th・9th・13th）と、公式のお知らせ・スケジュールで確かめたフェス・公開イベントの会場（2020〜2026））。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-07）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v442 tiktok-sns：公式 TikTok・Instagram の投稿のリンクを既存の登場に足す（場所・登場は増やさない））。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-07）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v442 根拠の文から調査の内部のメモを外す（利用者向けの言葉に））。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-07）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v442 seichi-research 調査中の候補の見直し・未調査の情報源（判断と理由 C:/EqualLove-ai-lab/v442/seichi-research/NOTES.md））。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-07）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v442 番組公式の本文で確かめたヒルナンデスの登場を確認済みに・閉館・重複の直し）。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-07）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v441 取り込みの見直し：誌面の題に名前がある卒業メンバーを関連メンバーに足す）。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-07）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v441 取り込みの見直し：同じ MV・同じ場所の登場の重複をまとめる。MV の台帳で「一般公開されていない施設（式場）」とした場所は載せない）。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-07）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v441 CD の特典映像の登場の種類を bonus-video に）。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-07）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v441 ファン調査・公式情報の聖地（調査 A〜D と fan-research-1/2。判断と理由 C:/EqualLove-ai-lab/v441/seichi-sns/NOTES.md））。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-07）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v441 掲載基準の見直し：私的な外出の近況投稿（移動履歴の収集に当たる）を外す。公開作品（本人の YouTube の回など）は残す）。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-06）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v440 R-18 私的な場所の見直し（家族・宿泊・日常の行きつけ・私的な旅行・地元の生活圏））。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-06）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v440 SNS：取材記事・取材レポートの登場の根拠の種類を interview に（撮影地にしない決まり））。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-06）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v440 SNS・公式企画由来の場所（調査5担当＋検証役。判断と理由 C:/EqualLove-ai-lab/v440/sns/NOTES.md））。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-06）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・MV の撮影地 第6回（v438・mv6）：検証役が公式 MV と独立した参照で確かめた再生位置 3件・撮影ガイド 3件・撮影協力だけの場所の場面の書き方・荒川橋梁の架け替え工事（判断と理由 C:/EqualLove-ai-lab/v438/mv6verify/NOTES.md））。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-05）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v438 データの正確さ：根拠の種類・日付の精度・施設の今の状態・撮影協力だけの場所の分類（判断の表 C:EqualLove-ai-lab438dataedits_v438.json））。既存の spotId・appearanceId は変えていない。
// 【海外の追加（2026-12-05）】海外の聖地の下書きを独立の検証役が確かめたものだけを足した（tools/seichi/merge-overseas.mjs・判断と理由は C:\EqualLove-seichi-research\overseas-verify\VERIFY.md）。既存の spotId は変えていない。
// 【v5 の追加（2026-12-05）】MV の撮影地の第5回の調査の下書きを検証役が確かめ直し（ok・fix のものだけ）、取り込んだ（C:\EqualLove-ai-lab\v437\mvdata\merge5.mjs・判断と理由は C:\EqualLove-seichi-research\v5-verify\VERIFY.md）。既存の spotId は変えていない。
// 【v4 の追加（2026-12-04）】調査担当 S4 の下書きを検証役が1件ずつ確かめ直し、通ったものだけを足した（C:\EqualLove-seichi-research\v4\verify\merge4.mjs・判断と理由は v4\VERIFY_LOG_V4.md）。既存の spotId は変えていない。
// 【v2 の追加（2026-12-03）】調査担当 S1・S2・S3 の下書きを検証役が1件ずつ確かめ直し、通ったものだけを足した
//   （C:\EqualLove-seichi-research\v2\verify\merge.mjs ・判断と理由は v2\VERIFY_LOG.md）。既存の spotId は変えていない。
//
// 【決まり】
// - songIds は js/data/songs.js、memberIds は js/data/members.js、liveId は js/data/liveHistory.js の id（無ければ [] ／ null）
//   memberIds が空 [] の登場は「グループ全体」（メンバー別の検索では「グループ全体の場所も表示」を選んだときだけ出す）
// - timeSeconds（動画の再生位置）は、公式の動画の画面を見て、参照の写真と一致を確かめたときだけ数を入れる。推測で作らない（確かめ方：C:EqualLove-seichi-researchMV_TIMES_LOG.md）
// - SNS の投稿は post: { url, author, postedAt, platform, accessible } を付ける。本文・写真は写さない。
//   ログインが要るなどで投稿を開けなかったときは accessible: false（URL が分からなければ url: null）
// - scene・shotHint・evidence は自分の言葉で短く（他サイトの文を写さない）
export const SEICHI_APPEARANCES = [
  {
    "appearanceId": "mt-moiwa--ryuseigun",
    "spotId": "mt-moiwa",
    "kind": "mv",
    "title": "髙松瞳・齊藤なぎさ「流星群」MV",
    "date": null,
    "songIds": [
      "ryuseigun"
    ],
    "memberIds": [
      "takamatsu-hitomi",
      "saito-nagisa"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=FbMXfjeUXXA",
    "timeSeconds": 262,
    "scene": "2 人の旅の終わりに、山の上の展望台で夜景を見る場面がある、とされる",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地まとめ 2 件が一致",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（流星群）",
        "url": "https://miruwz7.blog.jp/archives/20787560.html"
      },
      {
        "label": "イコラブ＠プレス（流星群 ロケ地まとめ）",
        "url": "https://equallove-2017.blog.jp/archives/24976800.html"
      }
    ],
    "sceneTitle": "展望台で夜景を見る場面",
    "recreate": {
      "timeOfDay": "night",
      "standHint": "光る三角すいの塔の中に2人で立ち、正面から撮る",
      "frameHint": "青白く光る三角すいの塔と鐘、手すり、夜空",
      "difficulty": 2
    },
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "hokkai-kitayell--8th-tour",
    "spotId": "hokkai-kitayell",
    "kind": "live",
    "title": "＝LOVE 8th ANNIVERSARY PREMIUM TOUR 北海道公演",
    "date": "2025-11-22",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/feature/specialsite_8thconcert",
    "timeSeconds": null,
    "scene": "8周年ツアーの北海道公演（11月22日・23日の2日間）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式特設サイトの SCHEDULE",
    "sources": [
      {
        "label": "＝LOVE 公式 8周年ツアー特設サイト（SCHEDULE）",
        "url": "https://equal-love.jp/feature/specialsite_8thconcert"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "old-temiya-line--ryuseigun",
    "spotId": "old-temiya-line",
    "kind": "mv",
    "title": "髙松瞳・齊藤なぎさ「流星群」MV",
    "date": null,
    "songIds": [
      "ryuseigun"
    ],
    "memberIds": [
      "takamatsu-hitomi",
      "saito-nagisa"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=FbMXfjeUXXA",
    "timeSeconds": 38,
    "scene": "2 人が小樽の街を旅する場面がある、とされる",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地まとめ 2 件が一致",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（流星群）",
        "url": "https://miruwz7.blog.jp/archives/20787560.html"
      },
      {
        "label": "イコラブ＠プレス（流星群 ロケ地まとめ）",
        "url": "https://equallove-2017.blog.jp/archives/24976800.html"
      }
    ],
    "sceneTitle": "線路跡を歩く2人",
    "recreate": {
      "timeOfDay": "day",
      "standHint": "線路に沿って低い位置から、線路の上を歩く人物を撮る",
      "frameHint": "足元にさびた線路と草、右に青い壁の建物、奥に街の建物",
      "difficulty": 1
    },
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "otaru-canal--ryuseigun",
    "spotId": "otaru-canal",
    "kind": "mv",
    "title": "髙松瞳・齊藤なぎさ「流星群」MV",
    "date": null,
    "songIds": [
      "ryuseigun"
    ],
    "memberIds": [
      "takamatsu-hitomi",
      "saito-nagisa"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=FbMXfjeUXXA",
    "timeSeconds": 47,
    "scene": "2 人が小樽の街を旅する場面がある、とされる（ファンの調査では、運河沿いの遊歩道・中央橋のほか、運河クルーズの船の上の場面もある）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地まとめ 2 件が一致",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（流星群）",
        "url": "https://miruwz7.blog.jp/archives/20787560.html"
      },
      {
        "label": "イコラブ＠プレス（流星群 ロケ地まとめ）",
        "url": "https://equallove-2017.blog.jp/archives/24976800.html"
      }
    ],
    "sceneTitle": "夜の運河を歩く場面",
    "recreate": {
      "timeOfDay": "night",
      "standHint": "運河を左に見ながら遊歩道に立ち、運河の先へ向かって撮る",
      "frameHint": "左に青い電飾の手すりと運河・石造りの倉庫、奥に街の明かり",
      "difficulty": 1
    },
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "chitose-outlet-mall-rera--hokkaido-tabi-2022",
    "spotId": "chitose-outlet-mall-rera",
    "kind": "youtube",
    "title": "Vlog）全国ツアー初日翌日！２人で北海道を満喫しました♡【北海道旅#1】",
    "date": "2022-04-17",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "sasaki-maika"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=tSU-TMf1mE0",
    "timeSeconds": null,
    "scene": "全国ツアー北海道公演の翌日、大谷映美里と佐々木舞香が千歳のアウトレットで買い物",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "目次の「千歳のアウトレット」から施設を推定",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=tSU-TMf1mE0"
      }
    ],
    "sceneTitle": "アウトレットで買い物",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "tomakomai-civic-hall--tour-2022-opening",
    "spotId": "tomakomai-civic-hall",
    "kind": "live",
    "title": "全国ツアー2022「どう考えても、君ってイコラブのこと好きじゃん」北海道公演（ツアー初日）",
    "date": "2022-04-03",
    "songIds": [],
    "memberIds": [],
    "liveId": "live-nationwide-tour-2022",
    "url": "https://equal-love.jp/news/detail/4971",
    "timeSeconds": null,
    "scene": "全国ツアー2022の初日",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー2022 開催決定）",
        "url": "https://equal-love.jp/news/detail/4971"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "es-con-field-hokkaido--first-pitch-mini-live-2025",
    "spotId": "es-con-field-hokkaido",
    "kind": "event",
    "title": "北海道日本ハムファイターズ×千葉ロッテ戦 ＝LOVE スペシャルミニライブ・ファーストピッチ（髙松瞳）",
    "date": "2025-09-22",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi",
      "takiwaki-shoko",
      "sasaki-maika"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/9983",
    "timeSeconds": null,
    "scene": "＝LOVE のミニライブと、髙松瞳のファーストピッチ（球団の呼び方）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式ニュース",
    "sources": [
      {
        "label": "＝LOVE 公式ニュース",
        "url": "https://equal-love.jp/news/detail/9983"
      },
      {
        "label": "＝LOVE 公式TikTok（2025-09-22）：ファイターズ対ロッテ戦の出演とファーストピッチのお礼",
        "url": "https://www.tiktok.com/@equal_love_12/video/7552862090214575367",
        "kind": "official"
      },
      {
        "label": "髙松瞳 公式X（2025-09-22：ミニライブとファーストピッチのお礼）",
        "url": "https://x.com/takamatsuhitomi/status/1970091766327165066",
        "kind": "member"
      },
      {
        "label": "瀧脇笙古 公式X（2025-09-22：エスコンでのライブの報告）",
        "url": "https://x.com/shoko_takiwaki/status/1970072864864051230",
        "kind": "member"
      },
      {
        "label": "佐々木舞香 公式X（2025-09-22：出演とライブのお礼）",
        "url": "https://x.com/sasaki_maika/status/1970086726971650554",
        "kind": "member"
      }
    ],
    "sceneTitle": "ミニライブとファーストピッチ",
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://www.tiktok.com/@equal_love_12/video/7552862090214575367",
      "author": "＝LOVE 公式TikTok",
      "postedAt": "2025-09-22",
      "platform": "tiktok",
      "accessible": true
    },
    "addedOn": "2026-12-03",
    "addedIn": "v428",
    "posts": [
      {
        "url": "https://x.com/takamatsuhitomi/status/1970091766327165066",
        "author": "髙松瞳 公式X",
        "postedAt": "2025-09-22",
        "platform": "x",
        "accessible": true
      },
      {
        "url": "https://x.com/shoko_takiwaki/status/1970072864864051230",
        "author": "瀧脇笙古 公式X",
        "postedAt": "2025-09-22",
        "platform": "x",
        "accessible": true
      },
      {
        "url": "https://x.com/sasaki_maika/status/1970086726971650554",
        "author": "佐々木舞香 公式X",
        "postedAt": "2025-09-22",
        "platform": "x",
        "accessible": true
      }
    ]
  },
  {
    "appearanceId": "sendai-sunplaza-hall--tour-2022",
    "spotId": "sendai-sunplaza-hall",
    "kind": "live",
    "title": "全国ツアー2022「どう考えても、君ってイコラブのこと好きじゃん」宮城公演",
    "date": "2022-04-16",
    "songIds": [],
    "memberIds": [],
    "liveId": "live-nationwide-tour-2022",
    "url": "https://equal-love.jp/news/detail/4971",
    "timeSeconds": null,
    "scene": "全国ツアー2022の宮城公演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー2022 開催決定）",
        "url": "https://equal-love.jp/news/detail/4971"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "sendai-sunplaza-hall--trigger-tour-2023",
    "spotId": "sendai-sunplaza-hall",
    "kind": "live",
    "title": "全国ツアー2023「Today is your Trigger」宮城公演",
    "date": "2023-02-04",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://prtimes.jp/main/html/rd/p/000003595.000013546.html",
    "timeSeconds": null,
    "scene": "全国ツアー2023の宮城公演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "ツアー初日のプレスリリースに日程と会場（開催の報告記事は未確認）",
    "sources": [
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ）全国ツアー2023 福岡公演スタート",
        "url": "https://prtimes.jp/main/html/rd/p/000003595.000013546.html"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "rensa-sendai--866-tour",
    "spotId": "rensa-sendai",
    "kind": "live",
    "title": "冬の全国ツアー「866」仙台公演（ツアー初日）",
    "date": "2019-12-25",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/2322",
    "timeSeconds": null,
    "scene": "冬の全国ツアー「866」の初日",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS の公演スケジュール",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（冬の全国ツアー「866」公演スケジュール）",
        "url": "https://equal-love.jp/news/detail/2322"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "xebio-arena-sendai--8th-tour",
    "spotId": "xebio-arena-sendai",
    "kind": "live",
    "title": "＝LOVE 8th ANNIVERSARY PREMIUM TOUR 宮城公演",
    "date": "2025-10-11",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/feature/specialsite_8thconcert",
    "timeSeconds": null,
    "scene": "8周年ツアーの宮城公演（10月11日・12日の2日間）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式特設サイトの SCHEDULE",
    "sources": [
      {
        "label": "＝LOVE 公式 8周年ツアー特設サイト（SCHEDULE）",
        "url": "https://equal-love.jp/feature/specialsite_8thconcert"
      },
      {
        "label": "＝LOVE 公式TikTok（2025-10-11）：ゼビオアリーナ仙台公演1日目の終了報告",
        "url": "https://www.tiktok.com/@equal_love_12/video/7559906182484348168",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式TikTok（2025-10-12）：8周年ツアー 仙台公演のお礼",
        "url": "https://www.tiktok.com/@equal_love_12/video/7560262466324778258",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://www.tiktok.com/@equal_love_12/video/7559906182484348168",
      "author": "＝LOVE 公式TikTok",
      "postedAt": "2025-10-11",
      "platform": "tiktok",
      "accessible": true
    },
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "latov-iwaki--morohashi-birthday-2026",
    "spotId": "latov-iwaki",
    "kind": "event",
    "title": "ラトブでの諸橋沙夏 生誕祭（特設会場）",
    "date": "2026-08-03",
    "songIds": [],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "館内に生誕祭の特設会場ができ、＝LOVE の曲も流れていた",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "地域ニュースサイトの記事",
    "sources": [
      {
        "label": "号外NET いわき市（2026-08-03）",
        "url": "https://iwaki.goguynet.jp/2026/08/03/latov-11/"
      }
    ],
    "sceneTitle": "生誕祭の特設会場",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "hayate-cycle-yotsukura--hand-in-hand",
    "spotId": "hayate-cycle-yotsukura",
    "kind": "radio",
    "title": "復興支援プログラム「Hand in Hand」（TOKYO FM） 颯サイクル編",
    "date": "2026-11-04",
    "songIds": [],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=EhuKH-BEw5o",
    "timeSeconds": null,
    "scene": "ふくしま浜通りサイクルルートの魅力を伝えるレンタサイクル店を取材",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "復興庁の公式動画の説明文に店名（日付は動画の公開日）",
    "sources": [
      {
        "label": "復興庁 公式 YouTube（Hand in Hand 颯サイクル・いわきFC 編）",
        "url": "https://www.youtube.com/watch?v=EhuKH-BEw5o"
      }
    ],
    "sceneTitle": "レンタサイクル店を取材",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "asaka-history-museum--sagase-diamond-lily",
    "spotId": "asaka-history-museum",
    "kind": "mv",
    "title": "＝LOVE「探せ ダイヤモンドリリー」MV",
    "date": "2019-03-25",
    "songIds": [
      "sagase-diamond-lily"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=t5r0rNwjXQU",
    "timeSeconds": 67,
    "scene": "明治時代の校舎の中で、メンバーが踊る場面がある、とされる",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "施設側のロケ撮影協力の告知",
    "sources": [
      {
        "label": "安積歴史博物館 お知らせ（ロケ撮影協力）",
        "url": "https://anrekihaku.or.jp/news/1364.html"
      },
      {
        "label": "＝LOVE 公式 YouTube「探せ ダイヤモンドリリー」（説明欄）",
        "url": "https://www.youtube.com/watch?v=t5r0rNwjXQU"
      }
    ],
    "sceneTitle": "古い校舎で踊る場面",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "fun-eat-makers-okuma--hand-in-hand",
    "spotId": "fun-eat-makers-okuma",
    "kind": "radio",
    "title": "復興支援プログラム「Hand in Hand」（TOKYO FM） 大熊町・農業の6次化複合施設",
    "date": "2026-01-26",
    "songIds": [],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=o8r2rh5TETA",
    "timeSeconds": null,
    "scene": "野菜の栽培・加工・レストランをまとめた施設を取材",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "復興庁の公式動画の説明文に施設名（日付は動画の公開日）",
    "sources": [
      {
        "label": "復興庁 公式 YouTube（Hand in Hand 大熊町 FUN EAT MAKERS 編）",
        "url": "https://www.youtube.com/watch?v=o8r2rh5TETA"
      }
    ],
    "sceneTitle": "食の複合施設を取材",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "shokujidokoro-ikedaya-okuma--hand-in-hand",
    "spotId": "shokujidokoro-ikedaya-okuma",
    "kind": "radio",
    "title": "復興支援プログラム「Hand in Hand」（TOKYO FM） 相馬・大熊・浪江の復興ストーリー",
    "date": "2024-09-26",
    "songIds": [],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=UpNjY7lK6xU",
    "timeSeconds": null,
    "scene": "大熊町の特定復興再生拠点区域にできた食事処の店主を取材",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "復興庁の公式動画の説明文に店名（日付は動画の公開日）",
    "sources": [
      {
        "label": "復興庁 公式 YouTube（Hand in Hand 相馬・大熊・浪江編）",
        "url": "https://www.youtube.com/watch?v=UpNjY7lK6xU"
      }
    ],
    "sceneTitle": "食事処の店主を取材",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "baum-house-yonomori--hand-in-hand",
    "spotId": "baum-house-yonomori",
    "kind": "radio",
    "title": "復興支援プログラム「Hand in Hand」（TOKYO FM） 富岡町・夜の森 復興を支えるバウムクーヘン",
    "date": "2025-10-24",
    "songIds": [],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=wjt0wrzUg4k",
    "timeSeconds": null,
    "scene": "地元の米粉を使ったバウムクーヘンのお店の代表を取材",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "復興庁の公式動画の説明文に店名（日付は動画の公開日）",
    "sources": [
      {
        "label": "復興庁 公式 YouTube（Hand in Hand 富岡町・夜の森編）",
        "url": "https://www.youtube.com/watch?v=wjt0wrzUg4k"
      }
    ],
    "sceneTitle": "バウムクーヘン店を取材",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "tougei-no-mori-obori--hand-in-hand",
    "spotId": "tougei-no-mori-obori",
    "kind": "radio",
    "title": "復興支援プログラム「Hand in Hand」（TOKYO FM） 相馬・大熊・浪江の復興ストーリー",
    "date": "2024-09-26",
    "songIds": [],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=UpNjY7lK6xU",
    "timeSeconds": null,
    "scene": "大堀相馬焼の窯元・春山窯の小野田利治さんの案内で、再開した陶芸の杜おおぼりを訪ねた（陶芸体験の写真もある）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "復興庁の公式動画の説明文に窯元の名前（日付は動画の公開日）",
    "sources": [
      {
        "label": "復興庁 公式 YouTube（Hand in Hand 相馬・大熊・浪江編）",
        "url": "https://www.youtube.com/watch?v=UpNjY7lK6xU"
      }
    ],
    "sceneTitle": "陶芸の杜を訪ねる",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "michi-no-eki-namie--hand-in-hand",
    "spotId": "michi-no-eki-namie",
    "kind": "radio",
    "title": "復興支援プログラム「Hand in Hand」（TOKYO FM） 浪江町編・日本代表チームを“食”で支えた料理人",
    "date": "2026-09-17",
    "songIds": [],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=hA8Dn-PKlno",
    "timeSeconds": null,
    "scene": "道の駅のフードテラスの総料理長を取材",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "復興庁の公式動画の説明文に施設名（日付は動画の公開日）",
    "sources": [
      {
        "label": "復興庁 公式 YouTube（Hand in Hand 浪江町・富岡町編）",
        "url": "https://www.youtube.com/watch?v=hA8Dn-PKlno"
      }
    ],
    "sceneTitle": "道の駅の料理長を取材",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "fukuso-shokuhin-odaka--hand-in-hand",
    "spotId": "fukuso-shokuhin-odaka",
    "kind": "radio",
    "title": "復興支援プログラム「Hand in Hand」（TOKYO FM） 南相馬市小高区・伝統の小高ハム",
    "date": "2026-03-21",
    "songIds": [],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=bUwz2z6cIa8",
    "timeSeconds": null,
    "scene": "創業160年のハム工場を訪ね、震災からの再建の話を取材",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "復興庁の公式動画の説明文に施設名（日付は動画の公開日）",
    "sources": [
      {
        "label": "復興庁 公式 YouTube（Hand in Hand 南相馬市小高区編）",
        "url": "https://www.youtube.com/watch?v=bUwz2z6cIa8"
      }
    ],
    "sceneTitle": "ハム工場を取材",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "fukushima-prefectural-cultural-center--zenbu-naisho-tour",
    "spotId": "fukushima-prefectural-cultural-center",
    "kind": "live",
    "title": "全国ツアー「全部、内緒。」福島公演",
    "date": "2021-06-26",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/3931",
    "timeSeconds": null,
    "scene": "全国ツアー「全部、内緒。」の福島公演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー「全部、内緒。」開催決定）",
        "url": "https://equal-love.jp/news/detail/3931"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "hitachi-seaside-park--luckyfes-2025",
    "spotId": "hitachi-seaside-park",
    "kind": "live",
    "title": "LuckyFes'25（初日・RAINBOW STAGE に出演）",
    "date": "2025-08-09",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://barks.jp/news/1006490/",
    "timeSeconds": null,
    "scene": "初出場の夏フェス",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "BARKS の速報レポートと、会場を記したフェスの告知記事",
    "sources": [
      {
        "label": "BARKS（LuckyFes'25 ＝LOVE 速レポ）",
        "url": "https://barks.jp/news/1006490/"
      },
      {
        "label": "Skream!（LuckyFes'25 タイムテーブル・会場）",
        "url": "https://skream.jp/news/2025/06/luckyfes25_timetable.php"
      },
      {
        "label": "＝LOVE 公式TikTok（2025-08-09）：LuckyFes'25 RAINBOW STAGE 出演のお礼",
        "url": "https://www.tiktok.com/@equal_love_12/video/7536490601345207559",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://www.tiktok.com/@equal_love_12/video/7536490601345207559",
      "author": "＝LOVE 公式TikTok",
      "postedAt": "2025-08-09",
      "platform": "tiktok",
      "accessible": true
    },
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "yuki-across--zenbu-naisho-tour",
    "spotId": "yuki-across",
    "kind": "live",
    "title": "全国ツアー「全部、内緒。」茨城公演（ツアー初日）",
    "date": "2021-05-08",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/3931",
    "timeSeconds": null,
    "scene": "全国ツアー「全部、内緒。」の初日（大ホール）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー「全部、内緒。」開催決定）",
        "url": "https://equal-love.jp/news/detail/3931"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "otajiri-coast--love",
    "spotId": "otajiri-coast",
    "kind": "mv",
    "title": "＝LOVE「＝LOVE」MV",
    "date": null,
    "songIds": [
      "love"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=xOAaBsPaPpY",
    "timeSeconds": 199,
    "scene": "海岸でのダンスやラストの場面がある、とされる",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "旅行サイトの記事・ファンのブログ・Wikipedia が一致",
    "sources": [
      {
        "label": "トラベルjp（うのしまヴィラ前の海岸の記事）",
        "url": "https://www.travel.co.jp/guide/article/29623/"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（＝LOVE）",
        "url": "https://miruwz7.blog.jp/archives/20780508.html"
      },
      {
        "label": "Wikipedia「=LOVE (曲)」（MV の撮影地の記載）",
        "url": "https://ja.wikipedia.org/wiki/=LOVE_(曲)"
      }
    ],
    "sceneTitle": "海岸でのダンス",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "utsunomiya-zoo--tochibura-2024-11",
    "spotId": "utsunomiya-zoo",
    "kind": "tv",
    "title": "魅せます！とちブラ（とちぎテレビ・栃木県広報番組） 2024 #11「動物たちと触れ合おう！」",
    "date": "2024-06-29",
    "songIds": [],
    "memberIds": [
      "saito-kiara"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "動物たちと触れ合うロケ",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "本人の公式Xで施設名を公表（栃木県公式 YouTube の動画は現在非公開）",
    "post": {
      "url": "https://x.com/saitou_kiara/status/1810280955506229472",
      "author": "齋藤樹愛羅 公式X",
      "postedAt": "2024-07-08",
      "platform": "x",
      "accessible": true
    },
    "sources": [
      {
        "label": "齋藤樹愛羅 公式X（2024-07-08）",
        "url": "https://x.com/saitou_kiara/status/1810280955506229472"
      }
    ],
    "sceneTitle": "動物たちと触れ合う",
    "evidenceKind": "member-post",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "wakatake-no-mori-wakayama-farm--tochibura-2025-3",
    "spotId": "wakatake-no-mori-wakayama-farm",
    "kind": "tv",
    "title": "魅せます！とちブラ（とちぎテレビ・栃木県広報番組） 2025 #3「若竹の杜」",
    "date": "2025-04-19",
    "songIds": [],
    "memberIds": [
      "saito-kiara"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "竹林を散歩して竹の種類や使い方を学ぶ",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "栃木県公式Xの告知（YouTube の動画は現在非公開）",
    "sources": [
      {
        "label": "栃木県 公式X（とちブラ「若竹の杜」告知、2025-04-18）",
        "url": "https://twitter.com/pref_tochigi/status/1913140442167988700"
      }
    ],
    "sceneTitle": "竹林を散歩する",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "oya-history-museum--ano-ko-complex",
    "spotId": "oya-history-museum",
    "kind": "mv",
    "title": "＝LOVE「あの子コンプレックス」MV",
    "date": "2022-04-30",
    "songIds": [
      "ano-ko-complex"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=ShbfYtAPXuI",
    "timeSeconds": 41,
    "scene": "石の採掘場跡とみられる空間で、メンバーが歌う場面がある、とされる",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "施設の撮影実績に作品名が載っている。0:41 の階段状に削られた石の壁・横筋の入った壁は、Commons の資料館の中の写真（2025年）と形が合う",
    "sources": [
      {
        "label": "大谷資料館 撮影実績",
        "url": "https://www.oya909.co.jp/as-studio/"
      }
    ],
    "sceneTitle": "採掘場跡で歌う場面",
    "evidenceKind": "official-statement",
    "recreate": {
      "timeOfDay": null,
      "standHint": "公開されている見学の通路から、階段状に削られた高い石の壁が入るよう少し引いて撮る（MV の場所は普段は非公開のエリアの可能性。ロープの内側に入らない）",
      "frameHint": "階段状に削られた石の壁、横筋の入った壁、青い照明",
      "difficulty": 2
    },
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "tochigi-prefectural-cultural-center--zenbu-naisho-tour",
    "spotId": "tochigi-prefectural-cultural-center",
    "kind": "live",
    "title": "全国ツアー「全部、内緒。」栃木公演",
    "date": "2021-06-15",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/3931",
    "timeSeconds": null,
    "scene": "全国ツアー「全部、内緒。」の栃木公演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー「全部、内緒。」開催決定）",
        "url": "https://equal-love.jp/news/detail/3931"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "tempyo-no-oka-park--tochibura-2026-3",
    "spotId": "tempyo-no-oka-park",
    "kind": "tv",
    "title": "魅せます！とちブラ（とちぎテレビ・栃木県広報番組） 2026 #3「とちぎでお花見」",
    "date": "2026-04-18",
    "songIds": [],
    "memberIds": [
      "saito-kiara"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=w568Qw-pOE0",
    "timeSeconds": null,
    "scene": "次々と咲く桜のリレーを楽しむお花見",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "栃木県公式 YouTube の説明文",
    "sources": [
      {
        "label": "栃木県公式 YouTube「15Tube」（とちブラ 2026 #3 の説明文）",
        "url": "https://www.youtube.com/watch?v=w568Qw-pOE0"
      }
    ],
    "sceneTitle": "桜のお花見",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "imoya-kaneki--tochibura-2024-34",
    "spotId": "imoya-kaneki",
    "kind": "tv",
    "title": "魅せます！とちブラ（とちぎテレビ・栃木県広報番組） 2024 #34「芋スイーツを食べつくせ！」",
    "date": "2024-12-14",
    "songIds": [],
    "memberIds": [
      "saito-kiara"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "県内の芋スイーツを食べ比べ、このお店の芋キューブシューがお気に入りと紹介",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "栃木県公式Xの投稿（YouTube の動画は現在非公開）",
    "sources": [
      {
        "label": "栃木県 公式X（とちブラ「芋スイーツ」配信告知、2024-12-23）",
        "url": "https://twitter.com/pref_tochigi/status/1870982655119897020"
      }
    ],
    "sceneTitle": "芋スイーツの食べ比べ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "nasu-animal-kingdom--tochibura-2024-11",
    "spotId": "nasu-animal-kingdom",
    "kind": "tv",
    "title": "魅せます！とちブラ（とちぎテレビ・栃木県広報番組） 2024 #11「動物たちと触れ合おう！」",
    "date": "2024-06-29",
    "songIds": [],
    "memberIds": [
      "saito-kiara"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "動物たちと触れ合うロケ",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "本人の公式Xで施設名を公表（栃木県公式 YouTube の動画は現在非公開）",
    "post": {
      "url": "https://x.com/saitou_kiara/status/1810280955506229472",
      "author": "齋藤樹愛羅 公式X",
      "postedAt": "2024-07-08",
      "platform": "x",
      "accessible": true
    },
    "sources": [
      {
        "label": "齋藤樹愛羅 公式X（2024-07-08）",
        "url": "https://x.com/saitou_kiara/status/1810280955506229472"
      }
    ],
    "sceneTitle": "動物たちと触れ合う",
    "evidenceKind": "member-post",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "nasu-highland-park--nakanaori-shu-cream",
    "spotId": "nasu-highland-park",
    "kind": "mv",
    "title": "＝LOVE「仲直りシュークリーム」MV",
    "date": "2024-07-24",
    "songIds": [
      "nakanaori-shu-cream"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=D0SfIi-0Zpo",
    "timeSeconds": 18,
    "scene": "アメリカのダイナー風の店で、メンバーがウエイトレス姿で歌い踊る場面がある、とされる",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "施設の公式 X の投稿（報道記事で確認）",
    "sources": [
      {
        "label": "リアルサウンド（那須ハイランドパークのロケ地記事）",
        "url": "https://realsound.jp/2024/08/post-1742452.html"
      }
    ],
    "sceneTitle": "レストランで歌い踊る場面",
    "recreate": {
      "timeOfDay": null,
      "standHint": "オレンジの壁の看板を背に、トレーを持って正面を向く（胸から上）",
      "frameHint": "オレンジの壁と光る看板、赤いボックス席と白黒の床（2:58）",
      "difficulty": 2
    },
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "nikko-okaki-kobo--tochibura-2025-45",
    "spotId": "nikko-okaki-kobo",
    "kind": "tv",
    "title": "魅せます！とちブラ（とちぎテレビ・栃木県広報番組） 2025 #45「とちぎの煎餅」",
    "date": "2026-03-14",
    "songIds": [],
    "memberIds": [
      "saito-kiara"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=aGdvxsZJBo8",
    "timeSeconds": null,
    "scene": "世界に一つだけのお煎餅づくり（手焼き体験）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "お店の公式の告知と、栃木県公式 YouTube の説明文",
    "sources": [
      {
        "label": "名水の郷 日光おかき工房 公式（とちブラ出演のお知らせ、2026-03-12）",
        "url": "https://nikkookaki.com/info/6676518"
      },
      {
        "label": "栃木県公式 YouTube「15Tube」（とちブラ 2025 #45 の説明文）",
        "url": "https://www.youtube.com/watch?v=aGdvxsZJBo8"
      }
    ],
    "sceneTitle": "お煎餅の手焼き体験",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "ichikai-shibazakura-park--tochibura-2026-3",
    "spotId": "ichikai-shibazakura-park",
    "kind": "tv",
    "title": "魅せます！とちブラ（とちぎテレビ・栃木県広報番組） 2026 #3「とちぎでお花見」",
    "date": "2026-04-18",
    "songIds": [],
    "memberIds": [
      "saito-kiara"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=w568Qw-pOE0",
    "timeSeconds": null,
    "scene": "丘一面の芝ざくらを楽しむ",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "栃木県公式 YouTube の説明文",
    "sources": [
      {
        "label": "栃木県公式 YouTube「15Tube」（とちブラ 2026 #3 の説明文）",
        "url": "https://www.youtube.com/watch?v=w568Qw-pOE0"
      }
    ],
    "sceneTitle": "芝ざくらを楽しむ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "motegi-showakan--tochibura-2025-22",
    "spotId": "motegi-showakan",
    "kind": "tv",
    "title": "魅せます！とちブラ（とちぎテレビ・栃木県広報番組） 2025 #22「とちぎでレトロ体験」",
    "date": "2025-09-13",
    "songIds": [],
    "memberIds": [
      "saito-kiara"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "昔懐かしの物や駄菓子などの昭和レトロを満喫",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "栃木県公式 YouTube の説明文（現在は非公開）・県公式X",
    "sources": [
      {
        "label": "栃木県 公式X（とちブラ「とちぎでレトロ体験」告知、2025-09-22）",
        "url": "https://twitter.com/pref_tochigi/status/1969974943124488488"
      },
      {
        "label": "イコラブ＠プレス（とちブラ 2025 #22 のまとめ）",
        "url": "https://equallove-2017.blog.jp/archives/39344289.html"
      }
    ],
    "sceneTitle": "昭和レトロを満喫",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "showa-furusato-mura--tochibura-2025-22",
    "spotId": "showa-furusato-mura",
    "kind": "tv",
    "title": "魅せます！とちブラ（とちぎテレビ・栃木県広報番組） 2025 #22「とちぎでレトロ体験」",
    "date": "2025-09-13",
    "songIds": [],
    "memberIds": [
      "saito-kiara"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "昭和レトロの給食などを体験",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "栃木県公式 YouTube の説明文（現在は非公開）・県公式X",
    "sources": [
      {
        "label": "栃木県 公式X（とちブラ「とちぎでレトロ体験」告知、2025-09-22）",
        "url": "https://twitter.com/pref_tochigi/status/1969974943124488488"
      },
      {
        "label": "イコラブ＠プレス（とちブラ 2025 #22 のまとめ）",
        "url": "https://equallove-2017.blog.jp/archives/39344289.html"
      }
    ],
    "sceneTitle": "昭和レトロの給食を体験",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "mentai-park-gunma--mirinya-yt-2026",
    "spotId": "mentai-park-gunma",
    "kind": "youtube",
    "title": "みりにゃと申します。「サファリパークの後のペヤングって最高【夏休み】」",
    "date": "2026-08-16",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=qZHV-0OGKxQ",
    "timeSeconds": null,
    "scene": "サファリパークの帰りに寄り道しためんたいパーク",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "説明文に「めんたいパーク」。どの店舗かは本人が書いておらず、サファリパークとの位置関係からの推定",
    "sources": [
      {
        "label": "大谷映美里 YouTube「みりにゃと申します。」（説明文）",
        "url": "https://www.youtube.com/watch?v=qZHV-0OGKxQ"
      },
      {
        "label": "群馬サファリパーク公式（周辺スポット：めんたいパーク群馬。住所・地図）",
        "url": "https://safari.co.jp/spot/mentai-park-gunma/"
      }
    ],
    "sceneTitle": "めんたいパークに寄り道",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "lockhart-castle--shukusai",
    "spotId": "lockhart-castle",
    "kind": "mv",
    "title": "＝LOVE「祝祭」MV",
    "date": "2021-08-26",
    "songIds": [
      "shukusai"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=m8WtzVPXxwU",
    "timeSeconds": 41,
    "scene": "中世のお城を舞台に、演技とダンスが続く",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "メンバー本人の公式ブログ。0:41 の夜の城館（切妻屋根・縦長の出窓）と左の石段は、Commons の城の写真（2009年）と配置が合う",
    "sources": [
      {
        "label": "大場花菜 公式ブログ「はなまるきぶん」",
        "url": "https://ameblo.jp/equal-oba/entry-12695538822.html"
      }
    ],
    "sceneTitle": "お城での演技とダンス",
    "evidenceKind": "member-post",
    "recreate": {
      "timeOfDay": null,
      "standHint": "営業時間内に、城の前の芝生の側の園路から、左の石段と石垣ごしに城館を見上げて撮る",
      "frameHint": "切妻屋根と縦長の出窓の城館、石段、飾りのある石垣（MV は夜の照明の場面）",
      "difficulty": 2
    },
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "royal-chester-maebashi--queens",
    "spotId": "royal-chester-maebashi",
    "kind": "mv",
    "title": "＝LOVE「Queens」MV",
    "date": "2025-10-03",
    "songIds": [
      "queens"
    ],
    "memberIds": [
      "saito-kiara",
      "noguchi-iori"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=Pyts1pc0u1A",
    "timeSeconds": 14,
    "scene": "大聖堂のような建物の中で 2 人が歌い踊る場面がある、とされる",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "施設の運営会社の告知",
    "sources": [
      {
        "label": "メモリードグループ お知らせ（Queens MV のロケ地）",
        "url": "https://kanto.memolead.co.jp/info/media/002729.html"
      }
    ],
    "sceneTitle": "大聖堂風の建物で歌う場面",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "gunma-safari-park--mirinya-yt-2026",
    "spotId": "gunma-safari-park",
    "kind": "youtube",
    "title": "みりにゃと申します。「サファリパークの後のペヤングって最高【夏休み】」",
    "date": "2026-08-16",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=qZHV-0OGKxQ",
    "timeSeconds": null,
    "scene": "念願のサファリパークへ行った休日の動画",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "動画の説明文は「サファリパーク」とだけ書いているが、同じ日の本人の Instagram で群馬サファリパークと分かる",
    "sources": [
      {
        "label": "大谷映美里 YouTube「みりにゃと申します。」（説明文）",
        "url": "https://www.youtube.com/watch?v=qZHV-0OGKxQ"
      },
      {
        "label": "WEBザテレビジョン（Yahoo!ニュース。大谷映美里の Instagram 投稿を紹介、2026-08-17）",
        "url": "https://news.yahoo.co.jp/articles/62129c3a09dcc8bf5bf3cea63d38c561a879b377"
      }
    ],
    "sceneTitle": "サファリパークの休日",
    "evidenceKind": "member-post",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "saitama-city-hall--oba-ambassador-2026",
    "spotId": "saitama-city-hall",
    "kind": "event",
    "title": "さいたま観光大使 委嘱式",
    "date": "2026-10-01",
    "songIds": [],
    "memberIds": [
      "oba-hana"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "市長から観光大使を委嘱され、観光国際課や議会棟もまわった",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "ASCII.jp の委嘱式の記事",
    "sources": [
      {
        "label": "ASCII.jp（さいたま観光大使の委嘱式の記事、2026-10-31）",
        "url": "https://ascii.jp/elem/000/004/447/4447144/"
      },
      {
        "label": "大場花菜 公式TikTok（2026-10-01）：さいたま観光大使の就任の報告",
        "url": "https://www.tiktok.com/@equal_love_hana_/video/7691640048709651720",
        "kind": "member"
      }
    ],
    "sceneTitle": "観光大使の委嘱式",
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://www.tiktok.com/@equal_love_hana_/video/7691640048709651720",
      "author": "大場花菜 公式TikTok",
      "postedAt": "2026-10-01",
      "platform": "tiktok",
      "accessible": true
    },
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "anniversaire-omiya--the-5th",
    "spotId": "anniversaire-omiya",
    "kind": "mv",
    "title": "＝LOVE「The 5th」MV",
    "date": "2021-11-12",
    "songIds": [
      "the-5th"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=Q1-yYjZqk7o",
    "timeSeconds": 6,
    "scene": "イルミネーションに彩られた街並みでのダンスの場面がある、とされる",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 MV の説明欄のロケーション協力の記載",
    "sources": [
      {
        "label": "＝LOVE 公式 YouTube「The 5th」（説明欄）",
        "url": "https://www.youtube.com/watch?v=Q1-yYjZqk7o"
      },
      {
        "label": "アニヴェルセル omotte magazine（大宮・柏のロケ地紹介）",
        "url": "https://www.anniversaire.co.jp/brand/omotte/magazine/life/11347/"
      }
    ],
    "sceneTitle": "イルミネーションの街でダンス",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "cafe-cervin-omiya--oba-tsunagu-2026",
    "spotId": "cafe-cervin-omiya",
    "kind": "magazine",
    "title": "つなぐ旅〜東日本〜 絶品カフェご飯＆東日本の特産ショッピングの旅（cafe CERVIN＆まるまるひがしにほん編）",
    "date": "2026-02-13",
    "songIds": [],
    "memberIds": [
      "oba-hana"
    ],
    "liveId": null,
    "url": "https://www.experienceeastjapan.jp/other/2602002.html",
    "timeSeconds": null,
    "scene": "カフェで人気のランチを味わった",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "記事で店名と訪問を明記",
    "sources": [
      {
        "label": "つなぐ旅〜東日本〜（cafe CERVIN＆まるまるひがしにほん編、2026-02-13）",
        "url": "https://www.experienceeastjapan.jp/other/2602002.html"
      }
    ],
    "sceneTitle": "カフェで人気のランチ",
    "evidenceKind": "interview",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "saitama-city-museum--oba-tsunagu-2026",
    "spotId": "saitama-city-museum",
    "kind": "magazine",
    "title": "つなぐ旅〜東日本〜 大場花菜さんと一緒にさいたま市で時間旅行！（さいたま市立博物館編）",
    "date": "2026-02-06",
    "songIds": [],
    "memberIds": [
      "oba-hana"
    ],
    "liveId": null,
    "url": "https://www.experienceeastjapan.jp/other/2602001.html",
    "timeSeconds": null,
    "scene": "さいたま市の歴史と文化の展示を見てまわった",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "記事で施設名と訪問を明記",
    "sources": [
      {
        "label": "つなぐ旅〜東日本〜（さいたま市立博物館編、2026-02-06）",
        "url": "https://www.experienceeastjapan.jp/other/2602001.html"
      }
    ],
    "sceneTitle": "歴史と文化の展示を見る",
    "evidenceKind": "interview",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "marumaru-higashinihon--oba-tsunagu-2026",
    "spotId": "marumaru-higashinihon",
    "kind": "magazine",
    "title": "つなぐ旅〜東日本〜 絶品カフェご飯＆東日本の特産ショッピングの旅（cafe CERVIN＆まるまるひがしにほん編）",
    "date": "2026-02-13",
    "songIds": [],
    "memberIds": [
      "oba-hana"
    ],
    "liveId": null,
    "url": "https://www.experienceeastjapan.jp/other/2602002.html",
    "timeSeconds": null,
    "scene": "大宮駅前で東日本各地の特産品を買い物した",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "記事で施設名と訪問を明記",
    "sources": [
      {
        "label": "つなぐ旅〜東日本〜（cafe CERVIN＆まるまるひがしにほん編、2026-02-13）",
        "url": "https://www.experienceeastjapan.jp/other/2602002.html"
      }
    ],
    "sceneTitle": "東日本の特産品の買い物",
    "evidenceKind": "interview",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "omiya-sonic-city--winter-tour-2020",
    "spotId": "omiya-sonic-city",
    "kind": "live",
    "title": "WINTER TOUR『You all are \"My ideal\"』埼玉公演",
    "date": "2020-12-04",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/3382",
    "timeSeconds": null,
    "scene": "冬のツアーの埼玉公演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（WINTER TOUR『You all are \"My ideal\"』開催決定）",
        "url": "https://equal-love.jp/news/detail/3382"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "saitama-super-arena--6th-anniversary",
    "spotId": "saitama-super-arena",
    "kind": "live",
    "title": "＝LOVE 6th ANNIVERSARY PREMIUM CONCERT",
    "date": "2023-10-18",
    "songIds": [],
    "memberIds": [],
    "liveId": "live-6th-anniversary",
    "url": "https://equal-love.jp/feature/specialsite_6thconcert",
    "timeSeconds": null,
    "scene": "デビュー6周年の記念コンサート（10月18日・19日の2日間）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式の6周年コンサート特設サイト",
    "sources": [
      {
        "label": "＝LOVE 公式 6周年コンサート特設サイト",
        "url": "https://equal-love.jp/feature/specialsite_6thconcert"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "saitama-super-arena--timeless-tales-opening",
    "spotId": "saitama-super-arena",
    "kind": "live",
    "title": "ARENA TOUR 2025「～Timeless Tales～」埼玉公演（ツアー初日）",
    "date": "2025-02-02",
    "songIds": [],
    "memberIds": [],
    "liveId": "live-arena-tour-2025",
    "url": "https://equal-love.jp/schedule/detail/8924",
    "timeSeconds": null,
    "scene": "アリーナツアー2025の初日（昼・夜の2公演）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式スケジュールの日程一覧",
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE（ARENA TOUR 2025「～Timeless Tales～」日程一覧）",
        "url": "https://equal-love.jp/schedule/detail/8924"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "saitama-city-cultural-center--satake-graduation",
    "spotId": "saitama-city-cultural-center",
    "kind": "live",
    "title": "＝LOVE 佐竹のん乃卒業コンサート〜君のいる世界〜（大ホール）",
    "date": "2021-03-06",
    "songIds": [],
    "memberIds": [
      "satake-nonno"
    ],
    "liveId": "live-satake-graduation",
    "url": "https://natalie.mu/music/news/419121",
    "timeSeconds": null,
    "scene": "グループ初の卒業となった佐竹のん乃の卒業コンサート（アプリの公演データでは配信形式の公演）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "音楽ナタリーのライブレポート",
    "sources": [
      {
        "label": "音楽ナタリー（佐竹のん乃 卒業コンサート）",
        "url": "https://natalie.mu/music/news/419121"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "saitama-city-cultural-center--zenbu-naisho-tour",
    "spotId": "saitama-city-cultural-center",
    "kind": "live",
    "title": "全国ツアー「全部、内緒。」埼玉公演",
    "date": "2021-05-21",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/3931",
    "timeSeconds": null,
    "scene": "全国ツアー「全部、内緒。」の埼玉公演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー「全部、内緒。」開催決定）",
        "url": "https://equal-love.jp/news/detail/3931"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "saitama-city-cultural-center--morohashi-2nd-solo",
    "spotId": "saitama-city-cultural-center",
    "kind": "live",
    "title": "＝LOVE 諸橋沙夏 2nd Solo concert ～ Serenade For You ～（大ホール）",
    "date": "2026-11-14",
    "songIds": [],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/12171",
    "timeSeconds": null,
    "scene": "諸橋沙夏の2回目のソロコンサート",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS の開催決定告知",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（諸橋沙夏 2nd Solo concert 開催決定）",
        "url": "https://equal-love.jp/news/detail/12171"
      },
      {
        "label": "諸橋沙夏 公式X（2026-11-14：ソロコンサートのお礼）",
        "url": "https://x.com/morohashi_sana/status/2121561712067514784",
        "kind": "member"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428",
    "post": {
      "url": "https://x.com/morohashi_sana/status/2121561712067514784",
      "author": "諸橋沙夏 公式X",
      "postedAt": "2026-11-14",
      "platform": "x",
      "accessible": true
    }
  },
  {
    "appearanceId": "omiya-bonsai-art-museum--oba-tsunagu-2025",
    "spotId": "omiya-bonsai-art-museum",
    "kind": "magazine",
    "title": "つなぐ旅〜東日本〜「盆栽の聖地」で癒やされまくりの旅（大宮盆栽美術館・イベント編）",
    "date": "2025-11-07",
    "songIds": [],
    "memberIds": [
      "oba-hana"
    ],
    "liveId": null,
    "url": "https://www.experienceeastjapan.jp/other/2511001.html",
    "timeSeconds": null,
    "scene": "盆栽を初めて間近で見て、盆栽の基本を教わった",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "記事で施設名と訪問を明記",
    "sources": [
      {
        "label": "つなぐ旅〜東日本〜（さいたま市大宮盆栽美術館編、2025-11-07）",
        "url": "https://www.experienceeastjapan.jp/other/2511001.html"
      }
    ],
    "sceneTitle": "盆栽の基本を教わる",
    "evidenceKind": "interview",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "shimin-no-mori-risu-no-ie--oba-ambassador-2026",
    "spotId": "shimin-no-mori-risu-no-ie",
    "kind": "event",
    "title": "さいたま観光大使 委嘱式（囲み取材）",
    "date": "2026-10-01",
    "songIds": [],
    "memberIds": [
      "oba-hana"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "子どものころからよく行っていた場所として紹介した（この日に訪れたわけではない）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "ASCII.jp の記事で本人の話として紹介",
    "sources": [
      {
        "label": "ASCII.jp（さいたま観光大使の委嘱式の記事、2026-10-31）",
        "url": "https://ascii.jp/elem/000/004/447/4447144/"
      }
    ],
    "sceneTitle": "観光大使の取材で紹介した場所",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "seikouen-bonsai--oba-tsunagu-2025",
    "spotId": "seikouen-bonsai",
    "kind": "magazine",
    "title": "つなぐ旅〜東日本〜 自分だけの推し鉢を手に入れる大宮「盆栽」の旅（清香園、盆栽レストラン大宮編）",
    "date": "2025-11-14",
    "songIds": [],
    "memberIds": [
      "oba-hana"
    ],
    "liveId": null,
    "url": "https://www.experienceeastjapan.jp/other/2511002.html",
    "timeSeconds": null,
    "scene": "ミニ盆栽の鉢を選んだ",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "記事で施設名と訪問を明記",
    "sources": [
      {
        "label": "つなぐ旅〜東日本〜（清香園・盆栽レストラン大宮編、2025-11-14）",
        "url": "https://www.experienceeastjapan.jp/other/2511002.html"
      }
    ],
    "sceneTitle": "ミニ盆栽の鉢を選ぶ",
    "evidenceKind": "interview",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "bonsai-restaurant-omiya--oba-tsunagu-2025",
    "spotId": "bonsai-restaurant-omiya",
    "kind": "magazine",
    "title": "つなぐ旅〜東日本〜 自分だけの推し鉢を手に入れる大宮「盆栽」の旅（清香園、盆栽レストラン大宮編）",
    "date": "2025-11-14",
    "songIds": [],
    "memberIds": [
      "oba-hana"
    ],
    "liveId": null,
    "url": "https://www.experienceeastjapan.jp/other/2511002.html",
    "timeSeconds": null,
    "scene": "盆栽にちなんだ料理とスイーツを味わった",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "記事で店名と訪問を明記",
    "sources": [
      {
        "label": "つなぐ旅〜東日本〜（清香園・盆栽レストラン大宮編、2025-11-14）",
        "url": "https://www.experienceeastjapan.jp/other/2511002.html"
      }
    ],
    "sceneTitle": "盆栽にちなんだ料理",
    "evidenceKind": "interview",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "aeon-laketown--fukushima-event-2024",
    "spotId": "aeon-laketown",
    "kind": "event",
    "title": "復興庁イベント「知って、学んで、行ってみよう！ふくしま」",
    "date": "2024-12-07",
    "songIds": [],
    "memberIds": [
      "morohashi-sana",
      "oba-hana"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "福島の復興のいまを伝えるイベントに出演（12月7日・8日）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "イベントを伝える記事",
    "sources": [
      {
        "label": "gzn.tokyo（復興庁イベントの記事、2024-12-11）",
        "url": "https://gzn.tokyo/25084"
      }
    ],
    "sceneTitle": "復興を伝えるイベント",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "koshigaya-golf-club--otoshima-golf-2021",
    "spotId": "koshigaya-golf-club",
    "kind": "magazine",
    "title": "Pop'n'Roll 連載「＝LOVE 音嶋莉沙 ゴルフはじめました！」第11回 ゴルフコースデビュー編",
    "date": "2021-10-28",
    "songIds": [],
    "memberIds": [
      "otoshima-risa"
    ],
    "liveId": null,
    "url": "https://popnroll.tv/articles/21211",
    "timeSeconds": null,
    "scene": "念願のゴルフコースデビューをしたラウンド",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "連載記事でゴルフ場名を明記",
    "sources": [
      {
        "label": "Pop'n'Roll 連載「＝LOVE 音嶋莉沙 ゴルフはじめました！」第11回（2021-10-28）",
        "url": "https://popnroll.tv/articles/21211"
      }
    ],
    "sceneTitle": "ゴルフコースデビュー",
    "evidenceKind": "interview",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "boat-race-toda--boatrace-club-2023-1",
    "spotId": "boat-race-toda",
    "kind": "youtube",
    "title": "ボートレース戸田を大満喫！VR体験でガチレース🔥競艇グルメも堪能しました！【イコラブボートレース部】",
    "date": "2023-07-02",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi",
      "takiwaki-shoko"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=N8QKi65-cXA",
    "timeSeconds": null,
    "scene": "髙松瞳・瀧脇笙古が場内のグルメと VR 体験を楽しむ（前編）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄の撮影協力",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=N8QKi65-cXA"
      }
    ],
    "sceneTitle": "場内グルメとVR体験",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "boat-race-toda--boatrace-club-2023-2",
    "spotId": "boat-race-toda",
    "kind": "youtube",
    "title": "【神回】イコラブボートレース部がついにやりました🚤！！！ボートレース戸田で大絶叫！",
    "date": "2023-07-20",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi",
      "takiwaki-shoko"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=3uVkIQk5rnI",
    "timeSeconds": null,
    "scene": "戸田での舟券予想（後編）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "動画の題名と説明欄に戸田と明記",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=3uVkIQk5rnI"
      }
    ],
    "sceneTitle": "舟券予想（後編）",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "tokorozawa-shinmeisha--natsumatsuri-koishitau",
    "spotId": "tokorozawa-shinmeisha",
    "kind": "mv",
    "title": "＝LOVE「夏祭り恋慕う」MV",
    "date": "2021-08-23",
    "songIds": [
      "natsumatsuri-koishitau"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=8VBDO8ZQyDo",
    "timeSeconds": 282,
    "scene": "神社の鳥居と階段で、夏祭りの夜を思わせる場面がある、とされる",
    "shotHint": "鳥居から拝殿に向かう階段のあたり、とファンのブログにある",
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ 2 件が一致",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（夏祭り恋慕う）",
        "url": "https://miruwz7.blog.jp/archives/20793769.html"
      },
      {
        "label": "ファンのロケ地巡りブログ（夏祭り恋慕う）",
        "url": "https://ameblo.jp/hkt48dena/entry-12712567652.html"
      }
    ],
    "sceneTitle": "夏祭りの夜の石段",
    "recreate": {
      "timeOfDay": "night",
      "standHint": "石段の下から、上の社殿を背にした人物を少し見上げて撮る",
      "frameHint": "上に明かりのついた社殿、広い石段",
      "difficulty": 2
    },
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "taito-beach--umi-to-lemon-tea",
    "spotId": "taito-beach",
    "kind": "mv",
    "title": "＝LOVE「海とレモンティー」MV",
    "date": "2024-07-29",
    "songIds": [
      "umi-to-lemon-tea"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=i024yWd9oiI",
    "timeSeconds": 12,
    "scene": "青空の下の砂浜でメンバーが踊る場面がある、とされる",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ 2 件が一致",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（海とレモンティー）",
        "url": "https://miruwz7.blog.jp/archives/25154574.html"
      },
      {
        "label": "ロケ地調査ブログ mqa（海とレモンティー）",
        "url": "https://mqa.jp/equallove-sealemontea-mv-filminglocation-where/"
      }
    ],
    "sceneTitle": "砂浜で踊る場面",
    "recreate": {
      "timeOfDay": "day",
      "standHint": "遊歩道の真ん中を、海を左に見ながらカメラの方へ歩く（正面から）",
      "frameHint": "右にヤシの木、左奥に海、足元にれんが色の遊歩道",
      "difficulty": 1
    },
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "mori-no-hall-21--winter-tour-2020",
    "spotId": "mori-no-hall-21",
    "kind": "live",
    "title": "WINTER TOUR『You all are \"My ideal\"』千葉公演",
    "date": "2020-12-19",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/3382",
    "timeSeconds": null,
    "scene": "冬のツアーの千葉公演（12月19日・20日の2日間）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（WINTER TOUR『You all are \"My ideal\"』開催決定）",
        "url": "https://equal-love.jp/news/detail/3382"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "festival-walk-soga--drive-date-tonai",
    "spotId": "festival-walk-soga",
    "kind": "mv",
    "title": "＝LOVE「ドライブ デート 都内」MV",
    "date": "2023-11-23",
    "songIds": [
      "drive-date-tonai"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=Y3aRUM8ebKE",
    "timeSeconds": 6,
    "scene": "ドライブの途中で立ち寄る商業施設の場面がある、とされる",
    "shotHint": "海側の広場や 2 階のテラス席のあたり、とファンのブログにある",
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ 2 件が一致",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（ドライブ デート 都内）",
        "url": "https://miruwz7.blog.jp/archives/22612563.html"
      },
      {
        "label": "ファンの歌割・ロケ地ブログ（ドライブ デート 都内）",
        "url": "https://ameblo.jp/tanmen2021/entry-12829922574.html"
      }
    ],
    "sceneTitle": "商業施設に立ち寄る場面",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "soga-sports-park--rijf-2026",
    "spotId": "soga-sports-park",
    "kind": "live",
    "title": "ROCK IN JAPAN FESTIVAL 2026（出演）",
    "date": "2026-09-19",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://mikiki.tokyo.jp/articles/-/46165",
    "timeSeconds": null,
    "scene": "大型ロックフェスに出演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式 SCHEDULE で出演日は 2026年9月19日（土）。Mikiki のオフィシャルレポートには「9月20日」とあるが、公式の日付を採った（2026-12-05 直した）",
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE（ROCK IN JAPAN FESTIVAL 2026・09.19 SAT）",
        "url": "https://equal-love.jp/schedule/detail/11495"
      },
      {
        "label": "Mikiki（ROCK IN JAPAN FESTIVAL 2026 ＝LOVE レポート）",
        "url": "https://mikiki.tokyo.jp/articles/-/46165"
      },
      {
        "label": "山本杏奈 公式TikTok（2026-09-19）：ロッキン（ROCK IN JAPAN FESTIVAL）出演のお礼",
        "url": "https://www.tiktok.com/@equal_love_anna/video/7687223639069986069",
        "kind": "member"
      }
    ],
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://www.tiktok.com/@equal_love_anna/video/7687223639069986069",
      "author": "山本杏奈 公式TikTok",
      "postedAt": "2026-09-19",
      "platform": "tiktok",
      "accessible": true
    },
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "zozo-marine-stadium--noguchi-first-pitch",
    "spotId": "zozo-marine-stadium",
    "kind": "event",
    "title": "始球式（千葉ロッテマリーンズ 対 福岡ソフトバンクホークス）",
    "date": "2023-09-25",
    "songIds": [],
    "memberIds": [
      "noguchi-iori"
    ],
    "liveId": null,
    "url": "https://pacificleague.com/en/news/2023/9/10024203",
    "timeSeconds": null,
    "scene": "プロ野球の試合前に始球式を担当",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "パ・リーグ公式の記事",
    "sources": [
      {
        "label": "パ・リーグ公式（始球式の記事）",
        "url": "https://pacificleague.com/en/news/2023/9/10024203"
      }
    ],
    "sceneTitle": "試合前の始球式",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "makuhari-event-hall--4th-anniversary",
    "spotId": "makuhari-event-hall",
    "kind": "live",
    "title": "＝LOVE 4th ANNIVERSARY PREMIUM CONCERT",
    "date": "2021-09-20",
    "songIds": [],
    "memberIds": [],
    "liveId": "live-4th-anniversary",
    "url": "https://equal-love.jp/news/detail/4518",
    "timeSeconds": null,
    "scene": "デビュー4周年の記念コンサート",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS（物販情報）に日付と会場",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（4th ANNIVERSARY 物販情報・会場）",
        "url": "https://equal-love.jp/news/detail/4518"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "makuhari-event-hall--ikonoijoy-undokai-2022",
    "spotId": "makuhari-event-hall",
    "kind": "event",
    "title": "イコノイジョイ大運動会 2022",
    "date": "2022-10-15",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://natalie.mu/music/news/484094",
    "timeSeconds": null,
    "scene": "＝LOVE・≠ME・≒JOY の3グループによる運動会イベント",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "音楽ナタリーの記事で日程と会場の発表を確認",
    "sources": [
      {
        "label": "音楽ナタリー（イコノイジョイ 2022 レポート）",
        "url": "https://natalie.mu/music/news/484094"
      }
    ],
    "sceneTitle": "3グループの運動会",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "lala-arena-tokyo-bay--timeless-tales",
    "spotId": "lala-arena-tokyo-bay",
    "kind": "live",
    "title": "ARENA TOUR 2025「～Timeless Tales～」千葉公演",
    "date": "2025-02-22",
    "songIds": [],
    "memberIds": [],
    "liveId": "live-arena-tour-2025",
    "url": "https://equal-love.jp/schedule/detail/8924",
    "timeSeconds": null,
    "scene": "アリーナツアー2025の千葉公演（2月22日・23日の2日間）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式スケジュールの日程一覧",
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE（ARENA TOUR 2025「～Timeless Tales～」日程一覧）",
        "url": "https://equal-love.jp/schedule/detail/8924"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "lala-arena-tokyo-bay--8th-tour",
    "spotId": "lala-arena-tokyo-bay",
    "kind": "live",
    "title": "＝LOVE 8th ANNIVERSARY PREMIUM TOUR 千葉公演",
    "date": "2025-11-01",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/feature/specialsite_8thconcert",
    "timeSeconds": null,
    "scene": "8周年ツアーの千葉公演（11月1日・2日の2日間）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式特設サイトの SCHEDULE",
    "sources": [
      {
        "label": "＝LOVE 公式 8周年ツアー特設サイト（SCHEDULE）",
        "url": "https://equal-love.jp/feature/specialsite_8thconcert"
      },
      {
        "label": "＝LOVE 公式TikTok（2025-11-02）：LaLa arena TOKYO-BAY 公演2日目の終了報告",
        "url": "https://www.tiktok.com/@equal_love_12/video/7568060127304027400",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://www.tiktok.com/@equal_love_12/video/7568060127304027400",
      "author": "＝LOVE 公式TikTok",
      "postedAt": "2025-11-02",
      "platform": "tiktok",
      "accessible": true
    },
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "sodegaura-seaside-park--natsunagori-summer-tune",
    "spotId": "sodegaura-seaside-park",
    "kind": "mv",
    "title": "＝LOVE「夏名残サマーチューン」MV",
    "date": "2026-08-24",
    "songIds": [
      "natsunagori-summer-tune"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=_Bm66BRnM1A",
    "timeSeconds": null,
    "scene": "海沿いの公園の場面がある、とされる",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地サイト 2 件が一致",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（夏名残サマーチューン）",
        "url": "https://miruwz7.blog.jp/archives/30686554.html"
      },
      {
        "label": "ロケ地紹介サイト（夏名残サマーチューン）",
        "url": "https://filminglocation-star.com/natsunagori/"
      }
    ],
    "sceneTitle": "海沿いの公園の場面",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "haraoka-pier--mayonaka-mermaid",
    "spotId": "haraoka-pier",
    "kind": "mv",
    "title": "佐々木舞香「真夜中マーメイド」MV",
    "date": "2022-09-25",
    "songIds": [
      "mayonaka-mermaid"
    ],
    "memberIds": [
      "sasaki-maika"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=qzFBzJ2KWwY",
    "timeSeconds": 198,
    "scene": "終盤、夜の桟橋に立って歌う場面がある、とされる",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ 2 件が一致",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（真夜中マーメイド）",
        "url": "https://miruwz7.blog.jp/archives/20794177.html"
      },
      {
        "label": "ファンの聖地巡礼記（真夜中マーメイド）",
        "url": "https://ameblo.jp/nukuida/entry-12769415354.html"
      }
    ],
    "sceneTitle": "夜の桟橋で歌う場面",
    "recreate": {
      "timeOfDay": "night",
      "standHint": "桟橋のつけ根の近くから、海へ延びる桟橋を斜めに見て、人物は手前の街灯のそばに",
      "frameHint": "海へまっすぐ延びる低い桟橋と等間隔の街灯、暗い海",
      "difficulty": 3
    },
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "kazusaminato-beach--mayonaka-mermaid",
    "spotId": "kazusaminato-beach",
    "kind": "mv",
    "title": "佐々木舞香「真夜中マーメイド」MV",
    "date": "2022-09-25",
    "songIds": [
      "mayonaka-mermaid"
    ],
    "memberIds": [
      "sasaki-maika"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=qzFBzJ2KWwY",
    "timeSeconds": 52,
    "scene": "夕方の海辺をランタンを持って歩く場面などがある、とされる",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ 2 件が一致",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（真夜中マーメイド）",
        "url": "https://miruwz7.blog.jp/archives/20794177.html"
      },
      {
        "label": "ファンの聖地巡礼記（真夜中マーメイド）",
        "url": "https://ameblo.jp/nukuida/entry-12769415354.html"
      }
    ],
    "sceneTitle": "夕方の海辺を歩く場面",
    "recreate": {
      "timeOfDay": null,
      "standHint": "階段の上から、海へ下りていく後ろ姿を撮る",
      "frameHint": "両側に茂み、正面にコンクリートの階段とその先の海、夕焼けの空",
      "difficulty": 1
    },
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "mitsui-outlet-park-kisarazu--vlog-2021",
    "spotId": "mitsui-outlet-park-kisarazu",
    "kind": "youtube",
    "title": "【VLOG】木更津のアウトレットでお買い物してきました！",
    "date": "2021-08-28",
    "songIds": [],
    "memberIds": [
      "oba-hana",
      "saito-kiara",
      "noguchi-iori",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=q2Z_6VpPb0g",
    "timeSeconds": null,
    "scene": "大場花菜・齋藤樹愛羅・野口衣織・山本杏奈がペアで買い物",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "題名の「木更津のアウトレット」から施設を推定",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=q2Z_6VpPb0g"
      }
    ],
    "sceneTitle": "ペアで買い物",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "boat-race-edogawa--boatrace-club-2023",
    "spotId": "boat-race-edogawa",
    "kind": "youtube",
    "title": "【指原P参戦】遂に３連単的中！イコラブボートレース部が奇跡を起こす！！",
    "date": "2023-02-17",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi",
      "oba-hana"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=gYQzD0hFPvI",
    "timeSeconds": null,
    "scene": "髙松瞳・大場花菜と指原莉乃が舟券予想",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄の撮影協力",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=gYQzD0hFPvI"
      }
    ],
    "sceneTitle": "舟券予想",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "toyota-arena-tokyo--9th-anniversary",
    "spotId": "toyota-arena-tokyo",
    "kind": "live",
    "title": "＝LOVE 9th ANNIVERSARY PREMIUM CONCERT",
    "date": "2026-10-15",
    "songIds": [],
    "memberIds": [],
    "liveId": "live-9th-anniversary-premium-concert",
    "url": "https://equal-love.jp/news/detail/11612",
    "timeSeconds": null,
    "scene": "デビュー9周年の記念コンサート（10月15日・16日の2日間）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS の開催決定告知に日程と会場",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（9周年コンサート 開催決定）",
        "url": "https://equal-love.jp/news/detail/11612"
      },
      {
        "label": "＝LOVE 公式TikTok（2026-10-16）：9周年コンサート 2日間の終了報告",
        "url": "https://www.tiktok.com/@equal_love_12/video/7697247140950691088",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://www.tiktok.com/@equal_love_12/video/7697247140950691088",
      "author": "＝LOVE 公式TikTok",
      "postedAt": "2026-10-16",
      "platform": "tiktok",
      "accessible": true
    },
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "zepp-divercity-tokyo--1st-anniversary-event",
    "spotId": "zepp-divercity-tokyo",
    "kind": "event",
    "title": "＝LOVE デビュー1周年記念プレミアムイベント",
    "date": "2018-09-06",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/776",
    "timeSeconds": null,
    "scene": "デビュー1周年の記念イベント",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS のイベント告知に日時と会場",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（デビュー1周年記念プレミアムイベント）",
        "url": "https://equal-love.jp/news/detail/776"
      }
    ],
    "sceneTitle": "1周年の記念イベント",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "zepp-tokyo--first-tour-2019",
    "spotId": "zepp-tokyo",
    "kind": "live",
    "title": "ファーストツアー「今、この船に乗れ！」東京公演",
    "date": "2019-04-19",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/1358",
    "timeSeconds": null,
    "scene": "初めてのツアー（3都市）の東京公演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（ファーストツアー「今、この船に乗れ！」）",
        "url": "https://equal-love.jp/news/detail/1358"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "zepp-tokyo--866-tour-final",
    "spotId": "zepp-tokyo",
    "kind": "live",
    "title": "冬の全国ツアー「866」東京公演（最終公演）",
    "date": "2020-01-17",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/2322",
    "timeSeconds": null,
    "scene": "冬の全国ツアー「866」（5都市）の最終公演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS の公演スケジュール",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（冬の全国ツアー「866」公演スケジュール）",
        "url": "https://equal-love.jp/news/detail/2322"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "tokyo-teleport-station--drive-date-tonai",
    "spotId": "tokyo-teleport-station",
    "kind": "mv",
    "title": "＝LOVE「ドライブ デート 都内」MV",
    "date": "2023-11-23",
    "songIds": [
      "drive-date-tonai"
    ],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=Y3aRUM8ebKE",
    "timeSeconds": 35,
    "scene": "MV の冒頭、待ち合わせの場面で駅前が出てくる、とされる",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ 2 件が一致",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（ドライブ デート 都内）",
        "url": "https://miruwz7.blog.jp/archives/22612563.html"
      },
      {
        "label": "ファンの歌割・ロケ地ブログ（ドライブ デート 都内）",
        "url": "https://ameblo.jp/tanmen2021/entry-12829922574.html"
      }
    ],
    "sceneTitle": "駅前の待ち合わせ",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "ariake-arena--arena-tour-2024-final",
    "spotId": "ariake-arena",
    "kind": "live",
    "title": "アリーナツアー2024「Tell me what's more than \"LOVE\"」ファイナル",
    "date": "2024-04-13",
    "songIds": [],
    "memberIds": [],
    "liveId": "live-arena-tour-2024",
    "url": "https://prtimes.jp/main/html/rd/p/000004153.000013546.html",
    "timeSeconds": null,
    "scene": "初のアリーナツアーの最終会場（4月13日・14日の2日間）。7周年コンサートの開催が発表された",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程とレーベルのプレスリリース",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（アリーナツアー2024 開催決定・日程）",
        "url": "https://equal-love.jp/news/detail/7413"
      },
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ）アリーナツアー2024 ファイナル",
        "url": "https://prtimes.jp/main/html/rd/p/000004153.000013546.html"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "ariake-arena--timeless-tales-extra",
    "spotId": "ariake-arena",
    "kind": "live",
    "title": "ARENA TOUR 2025「～Timeless Tales～」追加公演",
    "date": "2025-07-12",
    "songIds": [],
    "memberIds": [],
    "liveId": "live-arena-tour-2025",
    "url": "https://prtimes.jp/main/html/rd/p/000004526.000013546.html",
    "timeSeconds": null,
    "scene": "アリーナツアー2025の追加公演（7月12日・13日の2日間）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "代々木公演のプレスリリースに追加公演の日程と会場",
    "sources": [
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ）ARENA TOUR 2025 ファイナル・追加公演発表",
        "url": "https://prtimes.jp/main/html/rd/p/000004526.000013546.html"
      },
      {
        "label": "＝LOVE 公式TikTok（2025-07-12）：ARENA TOUR 2025 有明アリーナ公演1日目の終了報告",
        "url": "https://www.tiktok.com/@equal_love_12/video/7526161804989418760",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://www.tiktok.com/@equal_love_12/video/7526161804989418760",
      "author": "＝LOVE 公式TikTok",
      "postedAt": "2025-07-12",
      "platform": "tiktok",
      "accessible": true
    },
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "akasaka-sauna--noguchi-sauna-2024",
    "spotId": "akasaka-sauna",
    "kind": "youtube",
    "title": "【サウナ】衣織、はじめての一人サウナデビュー🧖大緊張の水風呂でした",
    "date": "2024-11-14",
    "songIds": [],
    "memberIds": [
      "noguchi-iori"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=8qjA3g5OpAo",
    "timeSeconds": null,
    "scene": "野口衣織が初めての一人個室サウナ",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄の撮影協力",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=8qjA3g5OpAo"
      }
    ],
    "sceneTitle": "初めての個室サウナ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "fcg-building-odaiba--odaiba-dino-2024",
    "spotId": "fcg-building-odaiba",
    "kind": "youtube",
    "title": "大迫力の恐竜とのご対面に終始大はしゃぎのイコラブ🦖🎶【オダイバ恐竜博覧会2024】",
    "date": "2024-04-27",
    "songIds": [],
    "memberIds": [
      "saito-kiara",
      "takamatsu-hitomi",
      "noguchi-iori",
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=aHO9nNp2I-c",
    "timeSeconds": null,
    "scene": "『呪って呪って』がタイアップソングだった期間限定の展示（2024年5月6日まで・終了）を4人で見学",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=aHO9nNp2I-c"
      }
    ],
    "sceneTitle": "期間限定の展示を見学",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "tokyo-tower--drive-in-obakeyashiki-2021",
    "spotId": "tokyo-tower",
    "kind": "youtube",
    "title": "【トラウマ級】アイドルが恐怖のドライブに行ってきたら・・・【リアクション女王】",
    "date": "2021-01-23",
    "songIds": [],
    "memberIds": [
      "saito-kiara",
      "satake-nonno",
      "noguchi-iori",
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=f7P0TY-Cin4",
    "timeSeconds": null,
    "scene": "期間限定イベント「ドライブインお化け屋敷 in 東京タワー」に4人で挑戦（イベントは終了）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄の撮影協力",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=f7P0TY-Cin4"
      }
    ],
    "sceneTitle": "ドライブインお化け屋敷",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "shinagawa-stellar-ball--kanshasai-2023",
    "spotId": "shinagawa-stellar-ball",
    "kind": "event",
    "title": "イコノイジョイ大感謝祭（2023）＝LOVE の公演日",
    "date": "2023-09-13",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/7012",
    "timeSeconds": null,
    "scene": "3グループ合同の感謝祭。＝LOVE は9月13日・14日・18日に出演（パジャマゲームパーティー・カラオケ大会など）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS の開催決定告知に会場と公演スケジュール",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（イコノイジョイ大感謝祭 開催決定）",
        "url": "https://equal-love.jp/news/detail/7012"
      }
    ],
    "sceneTitle": "合同の感謝祭",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "shinagawa-stellar-ball--morohashi-solo-2023",
    "spotId": "shinagawa-stellar-ball",
    "kind": "live",
    "title": "＝LOVE 諸橋沙夏 ソロコンサート（イコノイジョイ大感謝祭 3日目）",
    "date": "2023-09-14",
    "songIds": [],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.thefirsttimes.jp/report/0000326233/",
    "timeSeconds": null,
    "scene": "諸橋沙夏の初めてのソロコンサート",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS の公演スケジュールとライブレポート",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（イコノイジョイ大感謝祭 開催決定）",
        "url": "https://equal-love.jp/news/detail/7012"
      },
      {
        "label": "THE FIRST TIMES（諸橋沙夏 ソロコンサート レポート）",
        "url": "https://www.thefirsttimes.jp/report/0000326233/"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "roppongi-hills--hamburger-club-2024",
    "spotId": "roppongi-hills",
    "kind": "youtube",
    "title": "【感動】おいしすぎて衝撃のハンバーガーに出会ってしまいました🥹🍔【イコラブハンバーガー部】",
    "date": "2024-09-25",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi",
      "takiwaki-shoko"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=LXebPFtWQhE",
    "timeSeconds": null,
    "scene": "「六本木グルメバーガーグランプリ 2024」（期間限定・終了）で「オービカ モッツァレラバー」「37 ステーキハウス & バー」の2軒を回った",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄の撮影協力",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=LXebPFtWQhE"
      }
    ],
    "sceneTitle": "バーガーグランプリ巡り",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "tokyo-idol-festival-odaiba-aomi-area--tif-2017",
    "spotId": "tokyo-idol-festival-odaiba-aomi-area",
    "kind": "live",
    "title": "TOKYO IDOL FESTIVAL 2017（＝LOVE 初ステージ）",
    "date": "2017-08-05",
    "songIds": [],
    "memberIds": [],
    "liveId": "live-tif2017-first-stage",
    "url": "https://natalie.mu/music/news/241232",
    "timeSeconds": null,
    "scene": "グループとして初めて立ったステージ（HOT STAGE）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "音楽ナタリーの出演告知（会場：お台場・青海周辺エリア）",
    "sources": [
      {
        "label": "音楽ナタリー（TOKYO IDOL FESTIVAL 2017 出演）",
        "url": "https://natalie.mu/music/news/241232"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "tokyo-idol-festival-odaiba-aomi-area--tif-2024",
    "spotId": "tokyo-idol-festival-odaiba-aomi-area",
    "kind": "live",
    "title": "TOKYO IDOL FESTIVAL 2024 supported by にしたんクリニック",
    "date": "2024-08-04",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.thefirsttimes.jp/report/0000464059/",
    "timeSeconds": null,
    "scene": "野外のメインステージ HOT STAGE に出演（8年連続の TIF 出演）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "THE FIRST TIMES のライブレポート",
    "sources": [
      {
        "label": "THE FIRST TIMES（TIF2024 ＝LOVE ライブレポート）",
        "url": "https://www.thefirsttimes.jp/report/0000464059/"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "line-cube-shibuya--tour-2022",
    "spotId": "line-cube-shibuya",
    "kind": "live",
    "title": "全国ツアー2022「どう考えても、君ってイコラブのこと好きじゃん」東京公演",
    "date": "2022-04-30",
    "songIds": [],
    "memberIds": [],
    "liveId": "live-nationwide-tour-2022",
    "url": "https://equal-love.jp/news/detail/4971",
    "timeSeconds": null,
    "scene": "全国ツアー2022の東京公演（映像商品に収録された公演）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー2022 開催決定）",
        "url": "https://equal-love.jp/news/detail/4971"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "miyashita-park--zettai-idol-yamenaide-jacket",
    "spotId": "miyashita-park",
    "kind": "ad",
    "title": "＝LOVE「絶対アイドル辞めないで」CD ジャケット写真",
    "date": "2024-07-31",
    "songIds": [
      "zettai-idol-yamenaide"
    ],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "公園の階段まわりで撮られたジャケット写真がある、とされる",
    "shotHint": "公園の階段のあたり、とファンのブログにある（どの盤のジャケットかはブログ間で食い違う）",
    "status": "fan-probable",
    "evidence": "ファンのブログ 2 件が一致",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（絶対アイドル辞めないで ジャケ写）",
        "url": "https://miruwz7.blog.jp/archives/24811015.html"
      },
      {
        "label": "ファンの聖地巡礼ブログ（絶対アイドル辞めないで ジャケ写）",
        "url": "https://ameblo.jp/jeyayu/entry-12863168456.html"
      }
    ],
    "sceneTitle": "ジャケット写真の撮影",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "shibuya-109--cinnamoroll-popup-2020",
    "spotId": "shibuya-109",
    "kind": "collab",
    "title": "CINNAMOROLL=LOVE POP UP STORE（SHIBUYA109 渋谷店 B1F）",
    "date": "2020-07-28",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "2020年7月28日〜8月10日のシナモロール×＝LOVE のポップアップ（終了）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "コラボ情報サイトの記事（公式ページは閉鎖）",
    "sources": [
      {
        "label": "コラボカフェ（情報サイトの記事）",
        "url": "https://collabo-cafe.com/events/collabo/cinnamoroll-equal-love-pop-up-store-shibuya109-2020/"
      }
    ],
    "sceneTitle": "シナモロールのポップアップ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "balconiwa-sendagaya--bbq-2023",
    "spotId": "balconiwa-sendagaya",
    "kind": "youtube",
    "title": "【BBQ】さなつん舞台お疲れ様パーティー！🍻お肉食べてお酒も飲んでワイワイしてきた❣️",
    "date": "2023-04-22",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "morohashi-sana",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=Ev-wsPc9Q68",
    "timeSeconds": null,
    "scene": "諸橋沙夏の舞台お疲れさま会を3人でバーベキュー",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄の撮影協力",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=Ev-wsPc9Q68"
      }
    ],
    "sceneTitle": "お疲れさまバーベキュー",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "adores-shibuya--crane-game-2023",
    "spotId": "adores-shibuya",
    "kind": "youtube",
    "title": "【クレーンゲーム対決】どっちのチームが担当カラーの景品を多く取れるかガチ勝負👊❣️【イコラブ】",
    "date": "2023-11-02",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "saito-kiara",
      "takiwaki-shoko",
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=UWWD5Q1m7yk",
    "timeSeconds": null,
    "scene": "2チームに分かれて30分のクレーンゲーム対決",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄の撮影協力",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=UWWD5Q1m7yk"
      }
    ],
    "sceneTitle": "クレーンゲーム対決",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "ishigamaya-goku-burger--hamburger-club-2024",
    "spotId": "ishigamaya-goku-burger",
    "kind": "youtube",
    "title": "【爆食】ずっと食べたかったハンバーガーとついに対面しました、最高🤤🍔【イコラブハンバーガー部】",
    "date": "2024-05-18",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi",
      "takiwaki-shoko"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=evDdxOemuh8",
    "timeSeconds": null,
    "scene": "イコラブハンバーガー部の初めての動画。髙松瞳・瀧脇笙古がハンバーガーを食べる",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄の撮影協力",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=evDdxOemuh8"
      }
    ],
    "sceneTitle": "ハンバーガーを食べる",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "laforet-harajuku--popup-shop-2023",
    "spotId": "laforet-harajuku",
    "kind": "collab",
    "title": "「＝LOVE POPUP SHOP」（ラフォーレ原宿 5階 MAKE THE STAGE）",
    "date": "2023-12-26",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/7682",
    "timeSeconds": null,
    "scene": "2023年12月26日〜2024年1月8日の公式ポップアップショップ（終了）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式ニュース",
    "sources": [
      {
        "label": "＝LOVE 公式ニュース",
        "url": "https://equal-love.jp/news/detail/7682"
      }
    ],
    "sceneTitle": "公式ポップアップショップ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "yoyogi-national-gymnasium--5th-anniversary",
    "spotId": "yoyogi-national-gymnasium",
    "kind": "live",
    "title": "＝LOVE 5th ANNIVERSARY PREMIUM CONCERT",
    "date": "2022-09-25",
    "songIds": [],
    "memberIds": [],
    "liveId": "live-5th-anniversary",
    "url": "https://equal-love.jp/feature/specialsite_5thconcert",
    "timeSeconds": null,
    "scene": "デビュー5周年の記念コンサート。当時の最大規模の会場",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式の5周年コンサート特設サイトに日程と会場",
    "sources": [
      {
        "label": "＝LOVE 公式 5周年コンサート特設サイト",
        "url": "https://equal-love.jp/feature/specialsite_5thconcert"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "yoyogi-national-gymnasium--timeless-tales-final",
    "spotId": "yoyogi-national-gymnasium",
    "kind": "live",
    "title": "ARENA TOUR 2025「～Timeless Tales～」東京公演（ツアーファイナル）",
    "date": "2025-05-05",
    "songIds": [],
    "memberIds": [],
    "liveId": "live-arena-tour-2025",
    "url": "https://prtimes.jp/main/html/rd/p/000004526.000013546.html",
    "timeSeconds": null,
    "scene": "アリーナツアー2025の東京公演（5月5日・6日の2日間）。6日がツアーファイナルで、有明アリーナの追加公演が発表された",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式スケジュールの日程一覧とレーベルのプレスリリース",
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE（ARENA TOUR 2025「～Timeless Tales～」日程一覧）",
        "url": "https://equal-love.jp/schedule/detail/8924"
      },
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ）ARENA TOUR 2025 ファイナル・追加公演発表",
        "url": "https://prtimes.jp/main/html/rd/p/000004526.000013546.html"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "harajuku-takeshita-dori--harajuku-loke-1-2020",
    "spotId": "harajuku-takeshita-dori",
    "kind": "youtube",
    "title": "【WEGO】1万円であざとカワイイを作れ！ファッションコーディネート対決！原宿ロケ#1",
    "date": "2020-11-28",
    "songIds": [],
    "memberIds": [
      "otoshima-risa",
      "satake-nonno",
      "noguchi-iori",
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=KFN1BkBzQ88",
    "timeSeconds": null,
    "scene": "「WEGO 原宿竹下通り店」でコーデ対決（店はその後に名前・業態が変わった可能性があり、今の店は未確認）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄の撮影協力",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=KFN1BkBzQ88"
      }
    ],
    "sceneTitle": "コーデ対決",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "harajuku-takeshita-dori--harajuku-loke-2-2020",
    "spotId": "harajuku-takeshita-dori",
    "kind": "youtube",
    "title": "【結果発表〜〜！】あざとカワイイ初デート服センスNo.1は誰！？原宿ロケ#2",
    "date": "2020-12-01",
    "songIds": [],
    "memberIds": [
      "otoshima-risa",
      "satake-nonno",
      "noguchi-iori",
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=IGsa9tjcw80",
    "timeSeconds": null,
    "scene": "コーデ対決の結果発表（前の回の続き）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄の撮影協力",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=IGsa9tjcw80"
      }
    ],
    "sceneTitle": "コーデ対決の結果発表",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "harajuku-takeshita-dori--harajuku-loke-3-2020",
    "spotId": "harajuku-takeshita-dori",
    "kind": "youtube",
    "title": "【原宿お散歩ロケ】休日の竹下通りで食べまくる！原宿ロケ#3",
    "date": "2020-12-05",
    "songIds": [],
    "memberIds": [
      "otoshima-risa",
      "satake-nonno",
      "noguchi-iori",
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=JCPvDX7y3-k",
    "timeSeconds": null,
    "scene": "竹下通りで食べ歩き（店名は説明欄に無い）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "題名",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=JCPvDX7y3-k"
      }
    ],
    "sceneTitle": "竹下通りで食べ歩き",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "neko-cafe-mocha-shibuya-koen-dori--hatsu-baito-2022",
    "spotId": "neko-cafe-mocha-shibuya-koen-dori",
    "kind": "youtube",
    "title": "【初バイト】猫カフェの店員さんになってみたら・・・",
    "date": "2022-03-30",
    "songIds": [],
    "memberIds": [
      "saito-kiara",
      "takamatsu-hitomi",
      "noguchi-iori"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=uHpPxEV3Qss",
    "timeSeconds": null,
    "scene": "3人が猫カフェの店員を体験",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄の撮影協力",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=uHpPxEV3Qss"
      }
    ],
    "sceneTitle": "猫カフェの店員体験",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "rose-muse-lumine-est-shinjuku--otani-brand-shop-2026",
    "spotId": "rose-muse-lumine-est-shinjuku",
    "kind": "collab",
    "title": "Rosé Muse 初の常設店（ルミネエスト新宿 B1F）グランドオープン",
    "date": "2026-09-01",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": "https://x.com/otani_emiri/status/2083469801931096467",
    "timeSeconds": null,
    "scene": "大谷映美里がプロデュースするアパレルブランドの常設店。本人は以前から通い、ポップアップも開いた場所だと紹介",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "本人の X（店の場所と開店日）",
    "post": {
      "url": "https://x.com/otani_emiri/status/2083469801931096467",
      "author": "大谷映美里",
      "postedAt": "2026-08-01",
      "platform": "x",
      "accessible": false
    },
    "sources": [
      {
        "label": "大谷映美里の X",
        "url": "https://x.com/otani_emiri/status/2083469801931096467"
      }
    ],
    "sceneTitle": "ブランドの常設店",
    "evidenceKind": "member-post",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "sushiro-shinjuku-nishiguchi--menu-bingo-2025",
    "spotId": "sushiro-shinjuku-nishiguchi",
    "kind": "youtube",
    "title": "【スシロー】人気メニュービンゴ！達成するまで帰れません🙅‍♀️！！",
    "date": "2025-12-17",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "sasaki-maika",
      "takamatsu-hitomi",
      "takiwaki-shoko"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=B0h_2YZ99B8",
    "timeSeconds": null,
    "scene": "4人で人気メニュー TOP30 のビンゴに挑戦",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄の撮影協力",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=B0h_2YZ99B8"
      }
    ],
    "sceneTitle": "人気メニューのビンゴ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "donki-shin-okubo-ekimae--ioan-2026",
    "spotId": "donki-shin-okubo-ekimae",
    "kind": "youtube",
    "title": "【ドンキ購入品】１人１万円分好きなものをお買い物！【いおあん】",
    "date": "2026-02-18",
    "songIds": [],
    "memberIds": [
      "noguchi-iori",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=bNTw0e36P28",
    "timeSeconds": null,
    "scene": "野口衣織・山本杏奈が1人1万円で買い物",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄の撮影協力",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=bNTw0e36P28"
      }
    ],
    "sceneTitle": "1人1万円の買い物",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "kurukuru-wanko--ogui-taikai-2022",
    "spotId": "kurukuru-wanko",
    "kind": "youtube",
    "title": "【イコラブ大食い大会】早朝から大食い！アイドルの限界に挑戦！【わんこそば】",
    "date": "2022-09-11",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "saito-kiara",
      "takiwaki-shoko"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=r57aY-wm1k8",
    "timeSeconds": null,
    "scene": "開店前の店を借りて回転わんこそばの大食い対決",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄の撮影協力",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=r57aY-wm1k8"
      }
    ],
    "sceneTitle": "わんこそば大食い対決",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "japan-national-stadium--beyond-kyun",
    "spotId": "japan-national-stadium",
    "kind": "live",
    "title": "＝LOVE STADIUM LIVE「Beyond \"KYUN\"♡」",
    "date": "2026-06-20",
    "songIds": [],
    "memberIds": [],
    "liveId": "live-stadium-beyond-kyun",
    "url": "https://prtimes.jp/main/html/rd/p/000004904.000013546.html",
    "timeSeconds": null,
    "scene": "国立競技場での2日間（6月20日・21日）。グループ史上最大の動員で、東京ドーム公演が発表された",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "レーベルのプレスリリース",
    "sources": [
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ）STADIUM LIVE「Beyond \"KYUN\"♡」",
        "url": "https://prtimes.jp/main/html/rd/p/000004904.000013546.html"
      },
      {
        "label": "髙松瞳 公式X（2026-06-20：スタジアムライブ1日目のお礼）",
        "url": "https://x.com/takamatsuhitomi/status/2068313763531599964",
        "kind": "member"
      },
      {
        "label": "野口衣織 公式X（2026-06-20：1日目のお礼）",
        "url": "https://x.com/noguchi_iori/status/2068331267687686469",
        "kind": "member"
      },
      {
        "label": "野口衣織 公式X（2026-06-21：2日間のお礼）",
        "url": "https://x.com/noguchi_iori/status/2068690523368673398",
        "kind": "member"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428",
    "post": {
      "url": "https://x.com/takamatsuhitomi/status/2068313763531599964",
      "author": "髙松瞳 公式X",
      "postedAt": "2026-06-20",
      "platform": "x",
      "accessible": true
    },
    "posts": [
      {
        "url": "https://x.com/noguchi_iori/status/2068331267687686469",
        "author": "野口衣織 公式X",
        "postedAt": "2026-06-20",
        "platform": "x",
        "accessible": true
      },
      {
        "url": "https://x.com/noguchi_iori/status/2068690523368673398",
        "author": "野口衣織 公式X",
        "postedAt": "2026-06-21",
        "platform": "x",
        "accessible": true
      }
    ]
  },
  {
    "appearanceId": "japan-national-stadium--yume-no-tsuzuki",
    "spotId": "japan-national-stadium",
    "kind": "mv",
    "title": "＝LOVE「夢の続き」MV",
    "date": "2026-08-25",
    "songIds": [
      "yume-no-tsuzuki"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=RjHjQlEjs_E",
    "timeSeconds": 6,
    "scene": "初のスタジアム公演を行った競技場でのダンスの場面",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "レーベルのプレスリリース",
    "sources": [
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ）「夢の続き」MV公開",
        "url": "https://prtimes.jp/main/html/rd/p/000004979.000013546.html"
      },
      {
        "label": "＝LOVE 公式 YouTube「夢の続き」（説明欄）",
        "url": "https://www.youtube.com/watch?v=RjHjQlEjs_E"
      }
    ],
    "sceneTitle": "競技場でのダンス",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "shinjuku-copa-bowl--bowling-2026",
    "spotId": "shinjuku-copa-bowl",
    "kind": "youtube",
    "title": "【騒】イコラブ真剣ボウリング対決🎳！負けたら罰ゲームだよ【泥試合】",
    "date": "2026-08-18",
    "songIds": [],
    "memberIds": [
      "oba-hana",
      "otoshima-risa",
      "takiwaki-shoko",
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=T9kq0EVZgzY",
    "timeSeconds": null,
    "scene": "4人でボウリングのチーム対決（店はこの後に閉店）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄の撮影協力",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=T9kq0EVZgzY"
      }
    ],
    "sceneTitle": "ボウリング対決",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "showa-womens-university-hitomi-memorial-hall--1st-concert",
    "spotId": "showa-womens-university-hitomi-memorial-hall",
    "kind": "live",
    "title": "＝LOVE 1stコンサート「初めまして、＝LOVEです。」",
    "date": "2019-02-16",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://natalie.mu/music/news/320299",
    "timeSeconds": null,
    "scene": "初めての単独コンサート（昼夜2部）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "音楽ナタリーのライブレポート",
    "sources": [
      {
        "label": "音楽ナタリー（1stコンサート「初めまして、＝LOVEです。」）",
        "url": "https://natalie.mu/music/news/320299"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "yakiniku-king-komazawa-koen--tabehoudai-2025",
    "spotId": "yakiniku-king-komazawa-koen",
    "kind": "youtube",
    "title": "【焼肉きんぐ】イコラブが本気で食べ放題で爆食したら元を取ることはできるのか検証してみた",
    "date": "2025-09-16",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "oba-hana",
      "takamatsu-hitomi",
      "takiwaki-shoko"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=c8ca4ir4Q_c",
    "timeSeconds": null,
    "scene": "4人で食べ放題に挑戦",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄の撮影協力",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=c8ca4ir4Q_c"
      }
    ],
    "sceneTitle": "食べ放題に挑戦",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "active-akiba-batting-center--yamamoto-batting-2026",
    "spotId": "active-akiba-batting-center",
    "kind": "youtube",
    "title": "球速130キロを打ちたいイコラブの山本⚾️【それ行けカープ】",
    "date": "2026-03-27",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=-dtP-C6YcHI",
    "timeSeconds": null,
    "scene": "山本杏奈がバッティングセンターに挑戦",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄の撮影協力",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=-dtP-C6YcHI"
      }
    ],
    "sceneTitle": "バッティングに挑戦",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "palace-side-building--dakaratote",
    "spotId": "palace-side-building",
    "kind": "mv",
    "title": "＝LOVE「だからとて」MV",
    "date": "2023-07-10",
    "songIds": [
      "dakaratote"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=zKkx-rtOIPo",
    "timeSeconds": 109,
    "scene": "ビル群に囲まれた屋上で、空の下で歌い踊る場面がある、とされる",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ・投稿が一致",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（だからとて）",
        "url": "https://miruwz7.blog.jp/archives/20794769.html"
      },
      {
        "label": "イコラブ＠プレス（だからとて ロケ地）",
        "url": "https://equallove-2017.blog.jp/archives/32771542.html"
      }
    ],
    "sceneTitle": "屋上で歌い踊る場面",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "hibiya-open-air-concert-hall--24girls-2019",
    "spotId": "hibiya-open-air-concert-hall",
    "kind": "live",
    "title": "＝LOVE ≠ME スペシャルコンサート『24 girls』",
    "date": "2019-08-17",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://natalie.mu/music/news/344008",
    "timeSeconds": null,
    "scene": "＝LOVE と ≠ME の初めての合同コンサート（野外）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "音楽ナタリーのライブレポート",
    "sources": [
      {
        "label": "音楽ナタリー（＝LOVE ≠ME 合同コンサート「24 girls」）",
        "url": "https://natalie.mu/music/news/344008"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "nippon-budokan--winter-tour-2021",
    "spotId": "nippon-budokan",
    "kind": "live",
    "title": "WINTER TOUR『You all are \"My ideal\"』～日本武道館～",
    "date": "2021-01-16",
    "songIds": [],
    "memberIds": [],
    "liveId": "live-winter-tour-2021-budokan",
    "url": "https://equal-love.jp/news/detail/3382",
    "timeSeconds": null,
    "scene": "初めての日本武道館公演（2021年1月16日・17日の2日間）。冬のツアーの最終公演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程に「2021年1月16日・17日 日本武道館」",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（WINTER TOUR『You all are \"My ideal\"』開催決定）",
        "url": "https://equal-love.jp/news/detail/3382"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "nippon-budokan--trigger-tour-2023",
    "spotId": "nippon-budokan",
    "kind": "live",
    "title": "全国ツアー2023「Today is your Trigger」日本武道館追加公演",
    "date": "2023-03-02",
    "songIds": [],
    "memberIds": [],
    "liveId": "live-nationwide-tour-2023-budokan",
    "url": "https://prtimes.jp/main/html/rd/p/000003632.000013546.html",
    "timeSeconds": null,
    "scene": "2年ぶりの武道館。福岡公演でサプライズ発表された追加公演（昼・夜の2公演）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "レーベルのプレスリリースで追加公演の日程と会場を確認",
    "sources": [
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ）全国ツアー2023 福岡公演スタート",
        "url": "https://prtimes.jp/main/html/rd/p/000003595.000013546.html"
      },
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ）全国ツアー2023 武道館追加公演・イコノイジョイ 2023 発表",
        "url": "https://prtimes.jp/main/html/rd/p/000003632.000013546.html"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "sanrio-puroland--mirinyatan-2022",
    "spotId": "sanrio-puroland",
    "kind": "youtube",
    "title": "【サンリオ】大谷映美里と齊藤なぎさが全力で楽しむピューロランドVlog💖【みりにゃーたん】",
    "date": "2022-03-09",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "saito-nagisa"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=2Sm9yOFAsWg",
    "timeSeconds": null,
    "scene": "大谷映美里と齊藤なぎさ（当時メンバー）がショッピング・カフェ・アトラクションを楽しむ",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄の撮影協力",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=2Sm9yOFAsWg"
      }
    ],
    "sceneTitle": "買い物とアトラクション",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "asakusa-hoppy-dori--tsunhashigo-4",
    "spotId": "asakusa-hoppy-dori",
    "kind": "youtube",
    "title": "【はしご酒】現役アイドルが浅草ホッピー通りでガチ飲みしたら素で楽しみ過ぎてしまいました。",
    "date": "2025-04-09",
    "songIds": [],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=tvUBTJDvKQI",
    "timeSeconds": 56,
    "scene": "「つんはしご」第4回。浅草ホッピー通りではしご酒（1軒目は通りから一本入った「金華園」、2軒目は通り沿いの「酒処 えびす」。動画の字幕による）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "イコノイジョイ公式チャンネルの動画の題名・説明文と、動画内の店名の字幕",
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（はしご酒 第4回の説明文に「浅草」「ホッピー通り」）",
        "url": "https://www.youtube.com/watch?v=tvUBTJDvKQI"
      }
    ],
    "sceneTitle": "ホッピー通りではしご酒",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "tenkubashi-station--last-note",
    "spotId": "tenkubashi-station",
    "kind": "mv",
    "title": "＝LOVE「ラストノートしか知らない」MV",
    "date": "2023-10-18",
    "songIds": [
      "last-note-shika-shiranai"
    ],
    "memberIds": [
      "saito-kiara"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=C8WMX7dEH7Y",
    "timeSeconds": 33,
    "scene": "駅で相手を見送る場面がある、とされる",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ 2 件が一致（1 件は一部を推測としている）",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（ラストノートしか知らない）",
        "url": "https://miruwz7.blog.jp/archives/22133777.html"
      },
      {
        "label": "ファンの歌割・ロケ地ブログ（ラストノートしか知らない）",
        "url": "https://ameblo.jp/tanmen2021/entry-12827191577.html"
      }
    ],
    "sceneTitle": "駅で見送る場面",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "nakano-sunplaza--2nd-anniversary",
    "spotId": "nakano-sunplaza",
    "kind": "live",
    "title": "＝LOVE デビュー2周年記念コンサート（中野サンプラザホール）",
    "date": "2019-09-12",
    "songIds": [],
    "memberIds": [],
    "liveId": "live-2nd-anniversary",
    "url": "https://natalie.mu/music/news/347277",
    "timeSeconds": null,
    "scene": "デビュー2周年の記念コンサート。グループにとって初の中野サンプラザホール公演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "音楽ナタリーのライブレポート",
    "sources": [
      {
        "label": "音楽ナタリー（デビュー2周年記念コンサート）",
        "url": "https://natalie.mu/music/news/347277"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "nakano-sunplaza--zenbu-naisho-tour",
    "spotId": "nakano-sunplaza",
    "kind": "live",
    "title": "全国ツアー「全部、内緒。」東京公演",
    "date": "2021-06-22",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/3931",
    "timeSeconds": null,
    "scene": "1stアルバムを掲げた全国ツアーの東京公演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー「全部、内緒。」開催決定）",
        "url": "https://equal-love.jp/news/detail/3931"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "musashino-forest-sport-plaza--arena-tour-2024",
    "spotId": "musashino-forest-sport-plaza",
    "kind": "live",
    "title": "アリーナツアー2024「Tell me what's more than \"LOVE\"」東京・武蔵野公演",
    "date": "2024-03-02",
    "songIds": [],
    "memberIds": [],
    "liveId": "live-arena-tour-2024",
    "url": "https://equal-love.jp/news/detail/7413",
    "timeSeconds": null,
    "scene": "初のアリーナツアーの2会場目（昼・夜の2公演）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（アリーナツアー2024 開催決定・日程）",
        "url": "https://equal-love.jp/news/detail/7413"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "theater-h--kanshasai-2025",
    "spotId": "theater-h",
    "kind": "event",
    "title": "イコノイジョイ大感謝祭 2025（＝LOVE の日）",
    "date": "2025-09-19",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/10259",
    "timeSeconds": null,
    "scene": "3グループが日替わりで出演した感謝祭のうち、＝LOVE の日（2部制）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS のチケット告知に日時・会場・出演",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（イコノイジョイ大感謝祭 2025 FC限定2次受付）",
        "url": "https://equal-love.jp/news/detail/10259"
      }
    ],
    "sceneTitle": "感謝祭の＝LOVEの日",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "tennozu-ginga-theater--youkoso-ikorabu-numa",
    "spotId": "tennozu-ginga-theater",
    "kind": "mv",
    "title": "＝LOVE「ようこそ！イコラブ沼」MV",
    "date": null,
    "songIds": [
      "youkoso-ikorabu-numa"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=z858cLcnaJo",
    "timeSeconds": null,
    "scene": "歴代の衣装を着たメンバーが劇場で歌い踊る場面がある、とされる",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのブログ 2 件が一致",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（ようこそ！イコラブ沼）",
        "url": "https://miruwz7.blog.jp/archives/20780599.html"
      },
      {
        "label": "ファンブログ（ようこそ！イコラブ沼 MV の雑記）",
        "url": "https://ameblo.jp/nix52/entry-12660496336.html"
      }
    ],
    "sceneTitle": "劇場で歌い踊る場面",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "tennozu-ginga-theater--ginga-2019",
    "spotId": "tennozu-ginga-theater",
    "kind": "live",
    "title": "＝LOVE 天王洲 銀河劇場公演（ファンクラブ先行の単独公演）",
    "date": "2019-02-23",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/1318",
    "timeSeconds": null,
    "scene": "劇場での単独公演（1日2公演）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式スケジュールの公演告知",
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE（天王洲 銀河劇場公演 2019-02-23）",
        "url": "https://equal-love.jp/schedule/detail/1318"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "tennozu-ginga-theater--seishun-subliminal-live",
    "spotId": "tennozu-ginga-theater",
    "kind": "live",
    "title": "8thシングル『青春\"サブリミナル\"』発売記念スペシャルライブ＠銀河劇場",
    "date": "2021-02-07",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/3550",
    "timeSeconds": null,
    "scene": "8thシングルの発売記念ライブ（2部制）。前日 2021-02-06 の行こラブ会 vol.8 も同じ会場",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式スケジュールの公演告知（会場の所在地も記載）",
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE（青春\"サブリミナル\"発売記念スペシャルライブ＠銀河劇場）",
        "url": "https://equal-love.jp/schedule/detail/3550"
      },
      {
        "label": "＝LOVE 公式 NEWS「8thシングル『青春サブリミナル』発売記念スペシャルライブ会場決定のお知らせ」（2020-11-26）",
        "url": "https://equal-love.jp/news/detail/3493",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "boat-race-tamagawa--boatrace-club-debut-2022",
    "spotId": "boat-race-tamagawa",
    "kind": "youtube",
    "title": "指原さんとボートレースに！衝撃の結末を見逃すな！【イコラブボートレース部】",
    "date": "2022-11-13",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=di8A63EpojM",
    "timeSeconds": null,
    "scene": "イコラブボートレース部の初陣。髙松瞳がゲストの指原莉乃と舟券予想",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄の撮影協力",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=di8A63EpojM"
      }
    ],
    "sceneTitle": "初陣の舟券予想",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "fuchu-keiba-seimon-mae-station--zurui-yo-zurui-ne",
    "spotId": "fuchu-keiba-seimon-mae-station",
    "kind": "mv",
    "title": "＝LOVE「ズルいよ ズルいね」MV",
    "date": null,
    "songIds": [
      "zurui-yo-zurui-ne"
    ],
    "memberIds": [
      "saito-nagisa"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=J5eTB_0SEeg",
    "timeSeconds": 12,
    "scene": "駅のホームで齊藤なぎさが泣く演技をする場面がある、とされる",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "Wikipedia の記載とファンのロケ地ブログが一致",
    "sources": [
      {
        "label": "Wikipedia「府中競馬正門前駅」（座標・ロケ作品の一覧に MV の記載）",
        "url": "https://ja.wikipedia.org/wiki/府中競馬正門前駅"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（ズルいよ ズルいね）",
        "url": "https://miruwz7.blog.jp/archives/20786682.html"
      }
    ],
    "sceneTitle": "駅のホームで泣く場面",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "tokyo-dome-city-hall--winter-tour-2020",
    "spotId": "tokyo-dome-city-hall",
    "kind": "live",
    "title": "WINTER TOUR『You all are \"My ideal\"』東京公演（ツアー初日）",
    "date": "2020-11-27",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/3382",
    "timeSeconds": null,
    "scene": "冬のツアーの初日公演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程に「11月27日 TDCホール」",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（WINTER TOUR『You all are \"My ideal\"』開催決定）",
        "url": "https://equal-love.jp/news/detail/3382"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "tokyo-dome-city-hall--kanshasai-2024",
    "spotId": "tokyo-dome-city-hall",
    "kind": "event",
    "title": "イコノイジョイ大感謝祭 2024（＝LOVE の日）",
    "date": "2024-10-23",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/8911",
    "timeSeconds": null,
    "scene": "≠ME・≒JOY と日替わりで開いた感謝祭のうち、＝LOVE が出演した日",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS のチケット告知に日時・会場・出演",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（イコノイジョイ大感謝祭 2024 FC先行）",
        "url": "https://equal-love.jp/news/detail/8911"
      }
    ],
    "sceneTitle": "感謝祭の＝LOVEの日",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "tokyo-dome--egao-no-recipe",
    "spotId": "tokyo-dome",
    "kind": "mv",
    "title": "＝LOVE「笑顔のレシピ」MV",
    "date": "2022-05-19",
    "songIds": [
      "egao-no-recipe"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=LKwERkGBiog",
    "timeSeconds": 206,
    "scene": "最後に東京ドームを背にして、メンバーがそろって踊る場面",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "レーベルのプレスリリース",
    "sources": [
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ）「笑顔のレシピ」MV公開",
        "url": "https://prtimes.jp/main/html/rd/p/000003232.000013546.html"
      }
    ],
    "sceneTitle": "ドームを背に踊る場面",
    "recreate": {
      "timeOfDay": "night",
      "standHint": "「TOKYO DOME」の文字を背に、広場に横一列に並ぶ（正面から、目の高さより少し低め）",
      "frameHint": "光る「TOKYO DOME」の文字の屋根、タイル敷きの広場",
      "difficulty": 3
    },
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "tokyo-dome--uni-con-2025",
    "spotId": "tokyo-dome",
    "kind": "live",
    "title": "INGALIVE \"UNI-CON\" in TOKYO DOME powered by SBS INKIGAYO（出演）",
    "date": "2025-04-13",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/9789",
    "timeSeconds": null,
    "scene": "韓国の音楽番組系イベントに出演した東京ドームのステージ（複数組が出演するイベント）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式スケジュールの出演告知（＝LOVE は4月13日に出演）",
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE（INGALIVE \"UNI-CON\" in TOKYO DOME）",
        "url": "https://equal-love.jp/schedule/detail/9789"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "tokyo-dome--yume-no-tsuzuki",
    "spotId": "tokyo-dome",
    "kind": "mv",
    "title": "＝LOVE「夢の続き」MV",
    "date": "2026-08-25",
    "songIds": [
      "yume-no-tsuzuki"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=RjHjQlEjs_E",
    "timeSeconds": 174,
    "scene": "旅の行き着く先として東京ドームが出てくる、とされる",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "プレスリリースは物語の行き先として東京ドームを挙げる。映像の場面がドームだとするのはファンのロケ地ブログ",
    "sources": [
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ）「夢の続き」MV公開",
        "url": "https://prtimes.jp/main/html/rd/p/000004979.000013546.html"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（夢の続き）",
        "url": "https://miruwz7.blog.jp/archives/30692132.html"
      }
    ],
    "sceneTitle": "旅の先の東京ドーム",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "tokyo-dome--tokyo-dome-2027",
    "spotId": "tokyo-dome",
    "kind": "live",
    "title": "＝LOVE in TOKYO DOME「全ては＝LOVE」（開催予定）",
    "date": "2027-01-19",
    "songIds": [],
    "memberIds": [],
    "liveId": "live-tokyo-dome-announced",
    "url": "https://equal-love.jp/news/detail/11613",
    "timeSeconds": null,
    "scene": "初の東京ドーム単独公演（2027年1月19日・20日の予定）。まだ開催前の発表済み公演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS の開催決定告知",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（＝LOVE in TOKYO DOME 開催決定）",
        "url": "https://equal-love.jp/news/detail/11613"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "laqua-tokyo-dome-city--ioki-2026",
    "spotId": "laqua-tokyo-dome-city",
    "kind": "youtube",
    "title": "【爆食】2人でたくさん食べてたくさんはしゃぎました❣️inラクーア🎡",
    "date": "2026-03-20",
    "songIds": [],
    "memberIds": [
      "saito-kiara",
      "noguchi-iori"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=vj9XVEydBW4",
    "timeSeconds": null,
    "scene": "齋藤樹愛羅と野口衣織が思い出のラクーアで食べ歩き（1階フードゾーン DELI&DISH など）",
    "shotHint": "ラクーア1階のフードゾーン「DELI&DISH」",
    "status": "confirmed",
    "evidence": "説明欄",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=vj9XVEydBW4"
      }
    ],
    "sceneTitle": "ラクーアで食べ歩き",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "ikebukuro-p-parco--cinnamoroll-popup-2021",
    "spotId": "ikebukuro-p-parco",
    "kind": "collab",
    "title": "「＝LOVE×シナモロール」POP UP SHOP（P'PARCO 3F A3Store）",
    "date": "2021-11-19",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/4624",
    "timeSeconds": null,
    "scene": "2021年11月19日〜12月1日のコラボポップアップ（終了）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式ニュース",
    "sources": [
      {
        "label": "＝LOVE 公式ニュース",
        "url": "https://equal-love.jp/news/detail/4624"
      }
    ],
    "sceneTitle": "シナモロールのポップアップ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "sunshine-aquarium--iomiri-2023",
    "spotId": "sunshine-aquarium",
    "kind": "youtube",
    "title": "【癒し】いおみりで水族館デートに行ってきたよ🐠【Vlog】",
    "date": "2023-08-09",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "noguchi-iori"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=hpGlWurQEKU",
    "timeSeconds": null,
    "scene": "大谷映美里と野口衣織の水族館 Vlog",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄に施設名",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=hpGlWurQEKU"
      }
    ],
    "sceneTitle": "水族館を巡る",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "seibu-ikebukuro--sanrio-valentine-popup-2020",
    "spotId": "seibu-ikebukuro",
    "kind": "collab",
    "title": "サンリオ バレンタイン POP-UP ショップ（シナモロール×＝LOVE グッズ）",
    "date": "2020-01-29",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/2594",
    "timeSeconds": null,
    "scene": "2020年1月29日〜2月14日、シナモロール×＝LOVE の限定グッズを販売（終了）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式ニュース",
    "sources": [
      {
        "label": "＝LOVE 公式ニュース",
        "url": "https://equal-love.jp/news/detail/2594"
      }
    ],
    "sceneTitle": "バレンタインのポップアップ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "yakiton-daio-akabane--hashigo-zake-akabane-2024",
    "spotId": "yakiton-daio-akabane",
    "kind": "youtube",
    "title": "【赤羽】昼飲みで念願のはしご酒してきました🍻🤍最高！！！",
    "date": "2024-06-08",
    "songIds": [],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=sn9-GWZQ5ps",
    "timeSeconds": null,
    "scene": "諸橋沙夏のはしご酒シリーズの第1回。2軒目の店",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄の撮影協力",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=sn9-GWZQ5ps"
      }
    ],
    "sceneTitle": "はしご酒の2軒目",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "akabane-motsuyaki-nonki--hashigo-zake-akabane-2024",
    "spotId": "akabane-motsuyaki-nonki",
    "kind": "youtube",
    "title": "【赤羽】昼飲みで念願のはしご酒してきました🍻🤍最高！！！",
    "date": "2024-06-08",
    "songIds": [],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=sn9-GWZQ5ps",
    "timeSeconds": null,
    "scene": "諸橋沙夏のはしご酒シリーズの第1回。1軒目の店",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄の撮影協力",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=sn9-GWZQ5ps"
      }
    ],
    "sceneTitle": "はしご酒の1軒目",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "sumida-aquarium--kyujitsu-vlog-2021",
    "spotId": "sumida-aquarium",
    "kind": "youtube",
    "title": "【デート風】水族館に行ってきた！ペンギン可愛すぎた...【休日VLOG】",
    "date": "2021-11-20",
    "songIds": [],
    "memberIds": [
      "saito-kiara",
      "takiwaki-shoko",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=1IY3x8mSbtE",
    "timeSeconds": null,
    "scene": "齋藤樹愛羅・瀧脇笙古・山本杏奈の水族館 Vlog",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄の撮影協力",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=1IY3x8mSbtE"
      }
    ],
    "sceneTitle": "水族館を巡る",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "jingisukan-fujiya-nakameguro--mirinya-yt-2026",
    "spotId": "jingisukan-fujiya-nakameguro",
    "kind": "youtube",
    "title": "みりにゃと申します。「加藤浩次さんの「ツケでいいよ」を信じて本当に食べに行ってみた」",
    "date": "2026-11-20",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=yme2aPIPDDU",
    "timeSeconds": null,
    "scene": "ラジオ共演者の知り合いのジンギスカン店で食事をした動画",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "動画の説明文に店名",
    "sources": [
      {
        "label": "大谷映美里 YouTube「みりにゃと申します。」（説明文に店名）",
        "url": "https://www.youtube.com/watch?v=yme2aPIPDDU"
      }
    ],
    "sceneTitle": "ジンギスカンの食事",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "yokohama-arena--zenbu-naisho-final",
    "spotId": "yokohama-arena",
    "kind": "live",
    "title": "全国ツアー「全部、内緒。」～横浜アリーナ～（ツアーファイナル）",
    "date": "2021-07-07",
    "songIds": [],
    "memberIds": [],
    "liveId": "live-zenbu-naisho-tour-2021",
    "url": "https://equal-love.jp/news/detail/3931",
    "timeSeconds": null,
    "scene": "全国ツアー「全部、内緒。」の最終公演。初の横浜アリーナ単独公演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー「全部、内緒。」開催決定）",
        "url": "https://equal-love.jp/news/detail/3931"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "k-arena-yokohama--7th-anniversary",
    "spotId": "k-arena-yokohama",
    "kind": "live",
    "title": "＝LOVE 7th ANNIVERSARY PREMIUM CONCERT",
    "date": "2024-09-07",
    "songIds": [],
    "memberIds": [],
    "liveId": "live-7th-anniversary",
    "url": "https://ototoy.jp/news/119585",
    "timeSeconds": null,
    "scene": "デビュー7周年の記念コンサート（9月7日・8日の2日間）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "OTOTOY のライブレポート",
    "sources": [
      {
        "label": "OTOTOY（7th ANNIVERSARY PREMIUM CONCERT レポート）",
        "url": "https://ototoy.jp/news/119585"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "k-arena-yokohama--lawson-50th-special-live",
    "spotId": "k-arena-yokohama",
    "kind": "live",
    "title": "LAWSON 50th Anniversary presents ＝LOVE・≠ME・≒JOY Special LIVE",
    "date": "2026-01-24",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/10308",
    "timeSeconds": null,
    "scene": "ローソン創業50周年を記念した3グループ合同のライブ",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式スケジュールの公演告知",
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE（LAWSON 50th Anniversary presents Special LIVE）",
        "url": "https://equal-love.jp/schedule/detail/10308"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "pacifico-yokohama-national-convention-hall--3rd-anniversary",
    "spotId": "pacifico-yokohama-national-convention-hall",
    "kind": "live",
    "title": "＝LOVE 3rd ANNIVERSARY PREMIUM CONCERT",
    "date": "2020-09-06",
    "songIds": [],
    "memberIds": [],
    "liveId": "live-3rd-anniversary",
    "url": "https://equal-love.jp/schedule/detail/3249",
    "timeSeconds": null,
    "scene": "デビュー3周年の記念コンサート。髙松瞳が活動に復帰した公演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式スケジュールの公演告知に日時と会場",
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE（3rd ANNIVERSARY PREMIUM CONCERT）",
        "url": "https://equal-love.jp/schedule/detail/3249"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "pacifico-yokohama-national-convention-hall--nagisa-graduation",
    "spotId": "pacifico-yokohama-national-convention-hall",
    "kind": "live",
    "title": "＝LOVE ～齊藤なぎさ卒業コンサート～ 現役アイドルちゅ～ みんなのこと大好きだよ♡",
    "date": "2023-01-13",
    "songIds": [],
    "memberIds": [
      "saito-nagisa"
    ],
    "liveId": "live-nagisa-graduation",
    "url": "https://natalie.mu/music/news/508688",
    "timeSeconds": null,
    "scene": "齊藤なぎさの卒業コンサート",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "音楽ナタリーのライブレポート",
    "sources": [
      {
        "label": "音楽ナタリー（齊藤なぎさ 卒業コンサート）",
        "url": "https://natalie.mu/music/news/508688"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "pacifico-yokohama-national-convention-hall--yokohama-natsumatsuri-2023",
    "spotId": "pacifico-yokohama-national-convention-hall",
    "kind": "live",
    "title": "イコラブヨコハマ夏祭り Presented by Rakuten Optimism",
    "date": "2023-08-05",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://prtimes.jp/main/html/rd/p/000003826.000013546.html",
    "timeSeconds": null,
    "scene": "浴衣・和風のステージで行った夏祭り公演（2公演）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "レーベルのプレスリリース",
    "sources": [
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ）イコラブヨコハマ夏祭り",
        "url": "https://prtimes.jp/main/html/rd/p/000003826.000013546.html"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "pia-arena-mm--24girls-2020",
    "spotId": "pia-arena-mm",
    "kind": "live",
    "title": "＝LOVE ≠ME スペシャルコンサート『24girls 2020』",
    "date": "2020-10-24",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://music.fanplus.co.jp/liveReport/2020101614181b955",
    "timeSeconds": null,
    "scene": "＝LOVE と ≠ME の2回目の合同コンサート。＝LOVE の日本武道館公演が発表された",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "Fanplus のライブレポート",
    "sources": [
      {
        "label": "Fanplus Music ライブレポート（24girls 2020）",
        "url": "https://music.fanplus.co.jp/liveReport/2020101614181b955"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "pia-arena-mm--starfes-2026",
    "spotId": "pia-arena-mm",
    "kind": "live",
    "title": "フジテレビ「STARフェス」（出演）",
    "date": "2026-10-10",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.idol-culture.jp/geinou/227913/",
    "timeSeconds": null,
    "scene": "音楽番組「STAR」の大型ライブイベントに出演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "BUBKA Web の出演レポート",
    "sources": [
      {
        "label": "BUBKA Web（STARフェス ＝LOVE）",
        "url": "https://www.idol-culture.jp/geinou/227913/"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "yokohama-stadium--kansen-vlog-2022",
    "spotId": "yokohama-stadium",
    "kind": "youtube",
    "title": "【イコラブ】野球女子の現地観戦ルーティーン💓⚾【Vlog】【DeNA vs 広島】",
    "date": "2022-08-13",
    "songIds": [],
    "memberIds": [
      "takiwaki-shoko",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=9AfTyMg5W-0",
    "timeSeconds": null,
    "scene": "瀧脇笙古・山本杏奈が横浜スタジアムで野球観戦（観戦前に J SPORTS の中継にも出演）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式チャンネルの説明欄に横浜スタジアムと明記",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=9AfTyMg5W-0"
      }
    ],
    "sceneTitle": "球場で野球観戦",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "yokohama-stadium--hamburger-collab-2025",
    "spotId": "yokohama-stadium",
    "kind": "collab",
    "title": "BALLPARK BURGER &9 × イコラブハンバーガー部「クアトロフォルマッジバーガー」",
    "date": "2025-06-10",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi",
      "takiwaki-shoko"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=xUoPnF8uUXY",
    "timeSeconds": null,
    "scene": "球場内の店「BALLPARK BURGER &9」で、イコラブハンバーガー部とのコラボバーガーを販売（2025年6月10日〜29日の期間限定。今は販売していない）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式チャンネルのお知らせ動画の説明欄に店名・場所・販売期間が明記",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=xUoPnF8uUXY"
      },
      {
        "label": "BALLPARK BURGER &9（球団の店舗ページ）",
        "url": "https://www.baystars.co.jp/foods/shops/ballpark-burger/"
      }
    ],
    "sceneTitle": "コラボバーガーの販売",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "yokohama-stadium--oshioshi-idol-series-2025",
    "spotId": "yokohama-stadium",
    "kind": "event",
    "title": "『推せ推せ！YOKOHAMA☆IDOL SERIES 2025』第2戦（横浜DeNA×埼玉西武）",
    "date": "2025-06-18",
    "songIds": [],
    "memberIds": [
      "takiwaki-shoko",
      "otani-emiri"
    ],
    "liveId": null,
    "url": "https://www.baystars.co.jp/news/2025/06/0605_03.php",
    "timeSeconds": null,
    "scene": "瀧脇笙古のセレモニアルピッチ、試合前のミニライブ、イニング間イベント、試合後のライブに＝LOVE が出演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "ベイスターズ公式サイトの出演詳細",
    "sources": [
      {
        "label": "横浜DeNAベイスターズ 公式ニュース",
        "url": "https://www.baystars.co.jp/news/2025/06/0605_03.php"
      },
      {
        "label": "Full-Count（セレモニアルピッチの記事、2025-06-18）",
        "url": "https://full-count.jp/2025/06/18/post1776532"
      },
      {
        "label": "＝LOVE 公式TikTok（2025-06-18）：推せ推せ！YOKOHAMA☆IDOL SERIES 2025 出演と瀧脇笙古のセレモニアルピッチのお礼",
        "url": "https://www.tiktok.com/@equal_love_12/video/7517291321229413639",
        "kind": "official"
      },
      {
        "label": "瀧脇笙古 公式X（2025-06-18：セレモニアルピッチとパフォーマンスの報告）",
        "url": "https://x.com/shoko_takiwaki/status/1935345758196351226",
        "kind": "member"
      },
      {
        "label": "大谷映美里 公式X（2025-06-18：出演の報告）",
        "url": "https://x.com/otani_emiri/status/1935334595677012428",
        "kind": "member"
      }
    ],
    "sceneTitle": "球場のセレモニーとライブ",
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://www.tiktok.com/@equal_love_12/video/7517291321229413639",
      "author": "＝LOVE 公式TikTok",
      "postedAt": "2025-06-18",
      "platform": "tiktok",
      "accessible": true
    },
    "addedOn": "2026-12-03",
    "addedIn": "v428",
    "posts": [
      {
        "url": "https://x.com/shoko_takiwaki/status/1935345758196351226",
        "author": "瀧脇笙古 公式X",
        "postedAt": "2025-06-18",
        "platform": "x",
        "accessible": true
      },
      {
        "url": "https://x.com/otani_emiri/status/1935334595677012428",
        "author": "大谷映美里 公式X",
        "postedAt": "2025-06-18",
        "platform": "x",
        "accessible": true
      }
    ]
  },
  {
    "appearanceId": "yokohama-stadium--hamasuta-micchaku-2025",
    "spotId": "yokohama-stadium",
    "kind": "youtube",
    "title": "【感動】ハマスタでのイコラブの1日に密着📹瀧脇のセレモニアルピッチ＆ライブパフォーマンスも！",
    "date": "2025-07-01",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=LNyRws9Wkx0",
    "timeSeconds": null,
    "scene": "6/18 のハマスタ出演の1日に密着した動画",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式チャンネルの説明欄に横浜スタジアムと明記",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=LNyRws9Wkx0"
      }
    ],
    "sceneTitle": "ハマスタ出演の密着",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "yokohama-stadium--8th-tour-final",
    "spotId": "yokohama-stadium",
    "kind": "live",
    "title": "＝LOVE 8th ANNIVERSARY PREMIUM TOUR FINAL in 横浜スタジアム",
    "date": "2026-04-18",
    "songIds": [],
    "memberIds": [],
    "liveId": "live-8th-anniversary-tour-yokohama-final",
    "url": "https://equal-love.jp/feature/specialsite_8thconcert",
    "timeSeconds": null,
    "scene": "8周年ツアーのファイナル（4月18日・19日の2日間）。グループ初のスタジアム公演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式特設サイトの SCHEDULE",
    "sources": [
      {
        "label": "＝LOVE 公式 8周年ツアー特設サイト（SCHEDULE）",
        "url": "https://equal-love.jp/feature/specialsite_8thconcert"
      },
      {
        "label": "瀧脇笙古 公式X（2026-04-18：ツアーファイナル1日目のお礼）",
        "url": "https://x.com/shoko_takiwaki/status/2045499090038120626",
        "kind": "member"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428",
    "post": {
      "url": "https://x.com/shoko_takiwaki/status/2045499090038120626",
      "author": "瀧脇笙古 公式X",
      "postedAt": "2026-04-18",
      "platform": "x",
      "accessible": true
    }
  },
  {
    "appearanceId": "yokohama-chinatown--kiamai-2023-1",
    "spotId": "yokohama-chinatown",
    "kind": "youtube",
    "title": "【きあまい】2人で念願の中華街に食べ歩きに行ってきたよ〜♡【中華街旅#1】",
    "date": "2023-06-17",
    "songIds": [],
    "memberIds": [
      "saito-kiara",
      "sasaki-maika"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=UT4dNcRffPY",
    "timeSeconds": null,
    "scene": "齋藤樹愛羅と佐々木舞香が中華街で食べ歩き",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=UT4dNcRffPY"
      }
    ],
    "sceneTitle": "中華街で食べ歩き",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "yokohama-chinatown--kiamai-2023-2",
    "spotId": "yokohama-chinatown",
    "kind": "youtube",
    "title": "【日常】中華街のカフェでひたすらお喋り♡占いにも行ったよー🔮！！【中華街旅#2】",
    "date": "2023-06-23",
    "songIds": [],
    "memberIds": [
      "saito-kiara",
      "sasaki-maika"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=Dp0KTso3Suw",
    "timeSeconds": null,
    "scene": "中華街のカフェと占い（店名は説明欄に無い）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "題名・説明欄",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=Dp0KTso3Suw"
      }
    ],
    "sceneTitle": "中華街のカフェと占い",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "culttz-kawasaki--winter-tour-2020",
    "spotId": "culttz-kawasaki",
    "kind": "live",
    "title": "WINTER TOUR『You all are \"My ideal\"』神奈川公演",
    "date": "2020-12-17",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/3382",
    "timeSeconds": null,
    "scene": "冬のツアーの神奈川公演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（WINTER TOUR『You all are \"My ideal\"』開催決定）",
        "url": "https://equal-love.jp/news/detail/3382"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "culttz-kawasaki--tour-2022",
    "spotId": "culttz-kawasaki",
    "kind": "live",
    "title": "全国ツアー2022「どう考えても、君ってイコラブのこと好きじゃん」神奈川公演",
    "date": "2022-04-08",
    "songIds": [],
    "memberIds": [],
    "liveId": "live-nationwide-tour-2022",
    "url": "https://equal-love.jp/news/detail/4971",
    "timeSeconds": null,
    "scene": "全国ツアー2022の神奈川公演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー2022 開催決定）",
        "url": "https://equal-love.jp/news/detail/4971"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "niigata-terrsa--tour-2022",
    "spotId": "niigata-terrsa",
    "kind": "live",
    "title": "全国ツアー2022「どう考えても、君ってイコラブのこと好きじゃん」新潟公演",
    "date": "2022-04-22",
    "songIds": [],
    "memberIds": [],
    "liveId": "live-nationwide-tour-2022",
    "url": "https://equal-love.jp/news/detail/4971",
    "timeSeconds": null,
    "scene": "全国ツアー2022の新潟公演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー2022 開催決定）",
        "url": "https://equal-love.jp/news/detail/4971"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "kawaguchiko-music-forest--last-note",
    "spotId": "kawaguchiko-music-forest",
    "kind": "mv",
    "title": "＝LOVE「ラストノートしか知らない」MV",
    "date": "2023-10-18",
    "songIds": [
      "last-note-shika-shiranai"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=C8WMX7dEH7Y",
    "timeSeconds": 120,
    "scene": "大きな自動演奏オルガンの前でメンバーが踊る場面がある、とされる",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "施設の撮影実績に作品名が載っている（場面の位置はファンの情報）",
    "sources": [
      {
        "label": "河口湖音楽と森の美術館 施設利用・撮影のご案内（撮影実績）",
        "url": "https://kawaguchikomusicforest.jp/facility/"
      },
      {
        "label": "ファンの歌割・ロケ地ブログ（ラストノートしか知らない）",
        "url": "https://ameblo.jp/tanmen2021/entry-12827191577.html"
      }
    ],
    "sceneTitle": "オルガンの前で踊る場面",
    "recreate": {
      "timeOfDay": null,
      "standHint": "広間の中央からオルガンの正面に向けて撮る",
      "frameHint": "左右のシャンデリア、壁の燭台型の照明、正面のオルガン",
      "difficulty": 2
    },
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "fuji-q-highland--oh-darling",
    "spotId": "fuji-q-highland",
    "kind": "mv",
    "title": "＝LOVE「Oh!Darling」MV",
    "date": null,
    "songIds": [
      "oh-darling"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=E-mJ15dJ3Fg",
    "timeSeconds": 56,
    "scene": "メンバーが遊園地で遊び回る場面が続く",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 MV の説明欄の特別協力の記載",
    "sources": [
      {
        "label": "＝LOVE 公式 YouTube「Oh!Darling」（説明欄）",
        "url": "https://www.youtube.com/watch?v=E-mJ15dJ3Fg"
      }
    ],
    "sceneTitle": "遊園地で遊ぶ場面",
    "evidenceKind": "on-screen",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "fujiq-highland-conifer-forest--ikonoi-fes-2021",
    "spotId": "fujiq-highland-conifer-forest",
    "kind": "live",
    "title": "イコノイフェス2021（＝LOVE・≠ME 合同）",
    "date": "2021-10-09",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://natalie.mu/music/news/484094",
    "timeSeconds": null,
    "scene": "＝LOVE と ≠ME の2組による野外の合同フェス",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "音楽ナタリーの記事に「昨年10月に同会場で」開催と記載（日付はアプリの公式スケジュール取り込みデータ）",
    "sources": [
      {
        "label": "音楽ナタリー（イコノイジョイ 2022 レポート）",
        "url": "https://natalie.mu/music/news/484094"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "fujiq-highland-conifer-forest--ikonoijoy-2022",
    "spotId": "fujiq-highland-conifer-forest",
    "kind": "live",
    "title": "イコノイジョイ 2022",
    "date": "2022-07-03",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://natalie.mu/music/news/484094",
    "timeSeconds": null,
    "scene": "≒JOY が加わった3グループ初の合同フェス（昼・夜の2公演）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "音楽ナタリーのライブレポート",
    "sources": [
      {
        "label": "音楽ナタリー（イコノイジョイ 2022 レポート）",
        "url": "https://natalie.mu/music/news/484094"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "fujiq-highland-conifer-forest--ikonoijoy-2023",
    "spotId": "fujiq-highland-conifer-forest",
    "kind": "live",
    "title": "イコノイジョイ 2023",
    "date": "2023-07-29",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://prtimes.jp/main/html/rd/p/000003632.000013546.html",
    "timeSeconds": null,
    "scene": "3グループ合同フェス（7月29日・30日の2日間）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "武道館公演のプレスリリースで開催発表、夏祭りのプレスリリースで開催済みを確認",
    "sources": [
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ）全国ツアー2023 武道館追加公演・イコノイジョイ 2023 発表",
        "url": "https://prtimes.jp/main/html/rd/p/000003632.000013546.html"
      },
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ）イコラブヨコハマ夏祭り",
        "url": "https://prtimes.jp/main/html/rd/p/000003826.000013546.html"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "fujiq-highland-conifer-forest--ikonoijoy-2024",
    "spotId": "fujiq-highland-conifer-forest",
    "kind": "live",
    "title": "イコノイジョイ 2024",
    "date": "2024-09-28",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://prtimes.jp/main/html/rd/p/000004325.000013546.html",
    "timeSeconds": null,
    "scene": "3グループ合同コンサート（昼・夜の2公演）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "レーベルのプレスリリース",
    "sources": [
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ）イコノイジョイ 2024",
        "url": "https://prtimes.jp/main/html/rd/p/000004325.000013546.html"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "fujiq-highland-conifer-forest--8th-tour",
    "spotId": "fujiq-highland-conifer-forest",
    "kind": "live",
    "title": "＝LOVE 8th ANNIVERSARY PREMIUM TOUR 山梨公演",
    "date": "2025-09-27",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/feature/specialsite_8thconcert",
    "timeSeconds": null,
    "scene": "8周年ツアーの山梨公演（9月27日・28日の2日間）。映像がシングルの特典に収録",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式特設サイトの SCHEDULE",
    "sources": [
      {
        "label": "＝LOVE 公式 8周年ツアー特設サイト（SCHEDULE）",
        "url": "https://equal-love.jp/feature/specialsite_8thconcert"
      },
      {
        "label": "＝LOVE 公式TikTok（2025-09-27）：富士急ハイランドコニファーフォレスト公演1日目のお礼",
        "url": "https://www.tiktok.com/@equal_love_12/video/7554721419687382290",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式TikTok（2025-09-28）：同 2日目のお礼",
        "url": "https://www.tiktok.com/@equal_love_12/video/7555140176238988562",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://www.tiktok.com/@equal_love_12/video/7554721419687382290",
      "author": "＝LOVE 公式TikTok",
      "postedAt": "2025-09-27",
      "platform": "tiktok",
      "accessible": true
    },
    "posts": [
      {
        "url": "https://www.tiktok.com/@equal_love_12/video/7555140176238988562",
        "author": "＝LOVE 公式TikTok",
        "postedAt": "2025-09-28",
        "platform": "tiktok",
        "accessible": true
      }
    ],
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "izukogen-station--sakura-no-saku-oto-ga-shita",
    "spotId": "izukogen-station",
    "kind": "mv",
    "title": "＝LOVE「桜の咲く音がした」MV",
    "date": null,
    "songIds": [
      "sakura-no-saku-oto-ga-shita"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=0ImFNEs7P_Q",
    "timeSeconds": 252,
    "scene": "駅のホームや桜並木をメンバーが歩く場面がある、とされる",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ 2 件が一致",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（桜の咲く音がした）",
        "url": "https://miruwz7.blog.jp/archives/20787673.html"
      },
      {
        "label": "ファンの聖地巡礼ブログ（桜の咲く音がした）",
        "url": "https://ameblo.jp/jeyayu/entry-12730869074.html"
      }
    ],
    "sceneTitle": "駅と桜並木の場面",
    "recreate": {
      "timeOfDay": "day",
      "standHint": "ホームに立つ2人を後ろから、ホームの奥へ向かって撮る",
      "frameHint": "左に青い帯の電車、上に鉄骨の屋根、右にベンチ",
      "difficulty": 2
    },
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "boat-race-hamanako--boatrace-club-2023-09",
    "spotId": "boat-race-hamanako",
    "kind": "youtube",
    "title": "【ガチ神回】活動史上最高額的中！？ボートレース浜名湖でレディース戦勝負🚤！",
    "date": "2023-09-20",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi",
      "otani-emiri"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=PITkU-psxk4",
    "timeSeconds": null,
    "scene": "髙松瞳と大谷映美里が浜名湖でレディース戦を予想（前編）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式チャンネルの説明欄（提供・プロモーション：ボートレース浜名湖、題名に浜名湖）",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=PITkU-psxk4"
      }
    ],
    "sceneTitle": "レディース戦の予想",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "boat-race-hamanako--boatrace-club-2023-10",
    "spotId": "boat-race-hamanako",
    "kind": "youtube",
    "title": "【神回後編】イコラブボートレース部が浜名湖でまたしても奇跡を引き起こす...！？",
    "date": "2023-10-08",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi",
      "otani-emiri"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=Iaa3Ay0h0KI",
    "timeSeconds": null,
    "scene": "前の回の続き（後編）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式チャンネルの説明欄（提供・プロモーション：ボートレース浜名湖、題名に浜名湖）",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=Iaa3Ay0h0KI"
      }
    ],
    "sceneTitle": "レディース戦の予想（後編）",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "boat-race-hamanako--boatrace-club-2023-11",
    "spotId": "boat-race-hamanako",
    "kind": "youtube",
    "title": "【神回再更新】指原監督参戦！イコラブボートレース部が浜名湖で遂に大奇跡を起こしました。",
    "date": "2023-11-23",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi",
      "otani-emiri"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=NeBuUoxGTM4",
    "timeSeconds": null,
    "scene": "ボートレース浜名湖とのコラボ企画。髙松瞳・大谷映美里と指原莉乃",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式チャンネルの説明欄（提供・プロモーション：ボートレース浜名湖、題名に浜名湖）",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=NeBuUoxGTM4"
      }
    ],
    "sceneTitle": "浜名湖とのコラボ企画",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "boat-race-hamanako--collab-kouhen-2023-12",
    "spotId": "boat-race-hamanako",
    "kind": "youtube",
    "title": "【コラボ後編】イコラブボートレース部が浜名湖に！🚤再び奇跡の的中なるか！？【指原監督参戦】",
    "date": "2023-12-13",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi",
      "otani-emiri"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=tlp6jsqXfMg",
    "timeSeconds": null,
    "scene": "コラボ企画の後編（ボートレース浜名湖の公式チャンネルで公開）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "ボートレース浜名湖の公式チャンネルの動画",
    "sources": [
      {
        "label": "ボートレース浜名湖 公式 YouTube（説明欄）",
        "url": "https://www.youtube.com/watch?v=tlp6jsqXfMg"
      }
    ],
    "sceneTitle": "指原監督参戦のコラボ（後編）",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "boat-race-hamanako--boatrace-club-2024-01",
    "spotId": "boat-race-hamanako",
    "kind": "youtube",
    "title": "【大興奮】再び奇跡を起こしに浜名湖にやってきました！🔥憧れの選手との女子会も...",
    "date": "2024-01-06",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi",
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=awu4tx4bAeE",
    "timeSeconds": null,
    "scene": "髙松瞳・諸橋沙夏が再び浜名湖へ。女子選手との対談も",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式チャンネルの説明欄（提供・プロモーション：ボートレース浜名湖、題名に浜名湖）",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=awu4tx4bAeE"
      }
    ],
    "sceneTitle": "女子選手との対談",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "boat-race-hamanako--collab-kouhen-2024-01",
    "spotId": "boat-race-hamanako",
    "kind": "youtube",
    "title": "【コラボ後編】イコラブボートレース部が再び浜名湖へ！🚤憧れの女子選手との女子会も...",
    "date": "2024-01-15",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi",
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=uDaf-fMvH0A",
    "timeSeconds": null,
    "scene": "コラボ企画の後編（ボートレース浜名湖の公式チャンネルで公開）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "ボートレース浜名湖の公式チャンネルの動画",
    "sources": [
      {
        "label": "ボートレース浜名湖 公式 YouTube（説明欄）",
        "url": "https://www.youtube.com/watch?v=uDaf-fMvH0A"
      }
    ],
    "sceneTitle": "女子選手との女子会（後編）",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "boat-race-hamanako--takamatsu-2024",
    "spotId": "boat-race-hamanako",
    "kind": "event",
    "title": "ヴィーナスシリーズ第8戦 マンスリーBOATRACE杯 オープニングセレモニー",
    "date": "2024-07-08",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/8611",
    "timeSeconds": null,
    "scene": "サンホールでのオープニングセレモニーに出演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式スケジュール",
    "sources": [
      {
        "label": "＝LOVE 公式スケジュール（ボートレース浜名湖）",
        "url": "https://equal-love.jp/schedule/detail/8611"
      }
    ],
    "sceneTitle": "オープニングセレモニー",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "boat-race-hamanako--boatrace-club-2024-08",
    "spotId": "boat-race-hamanako",
    "kind": "youtube",
    "title": "【大絶叫再来】イコラブボートレース部がレディース戦で勝負！【レディース戦盛り上げ大使奮闘記】",
    "date": "2024-08-16",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi",
      "otoshima-risa",
      "noguchi-iori"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=_NLJSkoyGw4",
    "timeSeconds": null,
    "scene": "盛り上げ大使の髙松瞳が音嶋莉沙・野口衣織と浜名湖でレディース戦を予想",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式チャンネルの説明欄（提供・プロモーション：ボートレース浜名湖、題名に浜名湖）",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=_NLJSkoyGw4"
      }
    ],
    "sceneTitle": "レディース戦の予想",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "boat-race-hamanako--boatrace-club-2024-12",
    "spotId": "boat-race-hamanako",
    "kind": "youtube",
    "title": "【ガチ勝負】記者予想に全乗っかりしたらイコラブボートレース部 部長に勝てるのか！？G1浜名湖賞",
    "date": "2024-12-18",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi",
      "otoshima-risa"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=n2fJpHfNV5I",
    "timeSeconds": null,
    "scene": "G1浜名湖賞で髙松瞳と音嶋莉沙が舟券対決",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式チャンネルの説明欄（提供・プロモーション：ボートレース浜名湖、題名に浜名湖）",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=n2fJpHfNV5I"
      }
    ],
    "sceneTitle": "G1の舟券対決",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "boat-race-hamanako--boatrace-club-2025-02",
    "spotId": "boat-race-hamanako",
    "kind": "youtube",
    "title": "【念願】大活躍中の川井萌選手登場！髙松部長がピットでペラ叩き＆宿舎探索🚤！",
    "date": "2025-02-16",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=ZjAo9NAjBa4",
    "timeSeconds": null,
    "scene": "髙松瞳が選手と1日ロケ。場内の裏側を紹介",
    "shotHint": "ピット・選手宿舎は一般には入れない場所。一般の観覧エリアから楽しむ",
    "status": "confirmed",
    "evidence": "公式チャンネルの説明欄（提供・プロモーション：ボートレース浜名湖、題名に浜名湖）",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=ZjAo9NAjBa4"
      }
    ],
    "sceneTitle": "選手と1日ロケ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "boat-race-hamanako--boatrace-club-2025-08",
    "spotId": "boat-race-hamanako",
    "kind": "youtube",
    "title": "【⚠️大声祭り⚠️】レディース戦で真剣勝負🚤こんなに的中するイコラブボートレース部は初めてです！！！",
    "date": "2025-08-02",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=7GtrlUspx_I",
    "timeSeconds": null,
    "scene": "2025年6月14日のレディース戦を髙松瞳・山本杏奈が予想（山本は初参加）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式チャンネルの説明欄（提供・プロモーション：ボートレース浜名湖、題名に浜名湖）",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=7GtrlUspx_I"
      }
    ],
    "sceneTitle": "レディース戦の予想",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "boat-race-hamanako--boatrace-club-2025-10",
    "spotId": "boat-race-hamanako",
    "kind": "youtube",
    "title": "【激ムズ】舟券的中するまでボートレース浜名湖から帰れません！【超盛り上げ大使】",
    "date": "2025-10-31",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=tstkViHr5tI",
    "timeSeconds": null,
    "scene": "超盛り上げ大使の髙松瞳が4点縛りの予想に挑戦",
    "shotHint": "説明欄によると、髙松瞳の声が流れる券売機が1階の大時計付近の投票所にあった（期間限定の企画。今もあるかは未確認）",
    "status": "confirmed",
    "evidence": "公式チャンネルの説明欄（提供・プロモーション：ボートレース浜名湖、題名に浜名湖）",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=tstkViHr5tI"
      }
    ],
    "sceneTitle": "4点縛りの予想",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "gotemba-premium-outlets--puchi-ryoko-2024",
    "spotId": "gotemba-premium-outlets",
    "kind": "youtube",
    "title": "【プチ旅行】御殿場プレミアムアウトレットでお買い物🛍️🎶お互いにプレゼントも買いました🤍",
    "date": "2024-05-29",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "saito-kiara",
      "takiwaki-shoko"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=jtuw4evVaaM",
    "timeSeconds": null,
    "scene": "わんこそば企画のご褒美ロケ。大谷映美里・齋藤樹愛羅・瀧脇笙古が買い物",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "動画の題名に施設名",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=jtuw4evVaaM"
      }
    ],
    "sceneTitle": "ご褒美の買い物",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "gotemba-premium-outlets--mirinya-yt-2026",
    "spotId": "gotemba-premium-outlets",
    "kind": "youtube",
    "title": "みりにゃと申します。「御殿場アウトレットで爆買い予定のみりにゃ【購入品紹介も🛍️】」",
    "date": "2026-07-12",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=nokQuZzWZPk",
    "timeSeconds": null,
    "scene": "国立競技場公演のごほうびにアウトレットで買い物をした動画",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "動画の説明文に施設名",
    "sources": [
      {
        "label": "大谷映美里 YouTube「みりにゃと申します。」（説明文）",
        "url": "https://www.youtube.com/watch?v=nokQuZzWZPk"
      }
    ],
    "sceneTitle": "ご褒美の買い物",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "gotemba-premium-outlets--iorisa-2026",
    "spotId": "gotemba-premium-outlets",
    "kind": "youtube",
    "title": "【爆買い】アウトレットで大量にお買い物🛍️🎶購入品紹介します！【イコラブ】",
    "date": "2026-10-10",
    "songIds": [],
    "memberIds": [
      "otoshima-risa",
      "noguchi-iori"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=q7efh7bAl0I",
    "timeSeconds": null,
    "scene": "音嶋莉沙・野口衣織が買い物と食事（場内の「瓢六亭 御殿場プレミアム・アウトレット店」）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄の撮影協力",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=q7efh7bAl0I"
      }
    ],
    "sceneTitle": "買い物と食事",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "fujisan-messe--gekiyaku-chudoku",
    "spotId": "fujisan-messe",
    "kind": "mv",
    "title": "＝LOVE「劇薬中毒」MV",
    "date": "2026-03-01",
    "songIds": [
      "gekiyaku-chudoku"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=Bco8bY9r_H4",
    "timeSeconds": null,
    "scene": "屋外の広い場所でのダンスの場面がある、とされる（背景の山や大きなリボンは合成とする説もある）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地サイト 2 件が一致（どちらも推定と書いている）",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（劇薬中毒）",
        "url": "https://miruwz7.blog.jp/archives/29610540.html"
      },
      {
        "label": "ロケ地紹介ブログ（劇薬中毒）",
        "url": "https://seichi-shioricho.com/gekyaku-chudoku-mv-location/"
      }
    ],
    "sceneTitle": "屋外の広場でダンス",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "aichi-sky-expo--arena-tour-2024",
    "spotId": "aichi-sky-expo",
    "kind": "live",
    "title": "アリーナツアー2024「Tell me what's more than \"LOVE\"」愛知公演",
    "date": "2024-03-23",
    "songIds": [],
    "memberIds": [],
    "liveId": "live-arena-tour-2024",
    "url": "https://equal-love.jp/news/detail/7413",
    "timeSeconds": null,
    "scene": "初のアリーナツアーの愛知公演（昼・夜の2公演）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（アリーナツアー2024 開催決定・日程）",
        "url": "https://equal-love.jp/news/detail/7413"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "kanko-noen-hana-hiroba--weekend-citron",
    "spotId": "kanko-noen-hana-hiroba",
    "kind": "mv",
    "title": "＝LOVE「ウィークエンドシトロン」MV",
    "date": "2021-07-07",
    "songIds": [
      "weekend-citron"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=skgh3juWdFU",
    "timeSeconds": null,
    "scene": "MV に一面のひまわり畑の場面がある。説明欄の Special Thanks に農園の名前があるが、この場面をここで撮ったかは公式に書かれていない",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 MV の説明欄の Special Thanks",
    "sources": [
      {
        "label": "＝LOVE 公式 YouTube「ウィークエンドシトロン」（説明欄）",
        "url": "https://www.youtube.com/watch?v=skgh3juWdFU"
      }
    ],
    "evidenceKind": "credit-only",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "aichi-prefectural-gymnasium--timeless-tales",
    "spotId": "aichi-prefectural-gymnasium",
    "kind": "live",
    "title": "ARENA TOUR 2025「～Timeless Tales～」愛知公演",
    "date": "2025-03-08",
    "songIds": [],
    "memberIds": [],
    "liveId": "live-arena-tour-2025",
    "url": "https://equal-love.jp/schedule/detail/8924",
    "timeSeconds": null,
    "scene": "アリーナツアー2025の愛知公演（昼・夜の2公演）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式スケジュールの日程一覧",
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE（ARENA TOUR 2025「～Timeless Tales～」日程一覧）",
        "url": "https://equal-love.jp/schedule/detail/8924"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "nagoya-civic-assembly-hall--zenbu-naisho-tour",
    "spotId": "nagoya-civic-assembly-hall",
    "kind": "live",
    "title": "全国ツアー「全部、内緒。」愛知公演",
    "date": "2021-05-23",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/3931",
    "timeSeconds": null,
    "scene": "全国ツアー「全部、内緒。」の愛知公演（当時の名称：日本特殊陶業市民会館フォレストホール）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー「全部、内緒。」開催決定）",
        "url": "https://equal-love.jp/news/detail/3931"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "nagoya-civic-assembly-hall--trigger-tour-2023",
    "spotId": "nagoya-civic-assembly-hall",
    "kind": "live",
    "title": "全国ツアー2023「Today is your Trigger」愛知公演",
    "date": "2023-02-12",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://prtimes.jp/main/html/rd/p/000003595.000013546.html",
    "timeSeconds": null,
    "scene": "全国ツアー2023の愛知公演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "ツアー初日のプレスリリースに日程と会場",
    "sources": [
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ）全国ツアー2023 福岡公演スタート",
        "url": "https://prtimes.jp/main/html/rd/p/000003595.000013546.html"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "zepp-nagoya--first-tour-2019",
    "spotId": "zepp-nagoya",
    "kind": "live",
    "title": "ファーストツアー「今、この船に乗れ！」名古屋公演（ツアー初日）",
    "date": "2019-04-11",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/1358",
    "timeSeconds": null,
    "scene": "初めてのツアーの初日",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（ファーストツアー「今、この船に乗れ！」）",
        "url": "https://equal-love.jp/news/detail/1358"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "zepp-nagoya--866-tour",
    "spotId": "zepp-nagoya",
    "kind": "live",
    "title": "冬の全国ツアー「866」名古屋公演",
    "date": "2020-01-10",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/2322",
    "timeSeconds": null,
    "scene": "冬の全国ツアー「866」の名古屋公演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS の公演スケジュール",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（冬の全国ツアー「866」公演スケジュール）",
        "url": "https://equal-love.jp/news/detail/2322"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "vantelin-dome-nagoya--dome-live-2027",
    "spotId": "vantelin-dome-nagoya",
    "kind": "live",
    "title": "＝LOVE DOME LIVE in NAGOYA「全ては＝LOVE」（開催予定）",
    "date": "2027-02-24",
    "songIds": [],
    "memberIds": [],
    "liveId": "live-nagoya-dome-announced",
    "url": "https://equal-love.jp/news/detail/12275",
    "timeSeconds": null,
    "scene": "東京ドーム公演に続くドーム公演（2027年2月24日・25日の予定）。まだ開催前の発表済み公演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS の開催決定告知",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（DOME LIVE in NAGOYA 開催決定）",
        "url": "https://equal-love.jp/news/detail/12275"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "nagoya-congress-center--tour-2022",
    "spotId": "nagoya-congress-center",
    "kind": "live",
    "title": "全国ツアー2022「どう考えても、君ってイコラブのこと好きじゃん」愛知公演",
    "date": "2022-05-04",
    "songIds": [],
    "memberIds": [],
    "liveId": "live-nationwide-tour-2022",
    "url": "https://equal-love.jp/news/detail/4971",
    "timeSeconds": null,
    "scene": "全国ツアー2022の愛知公演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー2022 開催決定）",
        "url": "https://equal-love.jp/news/detail/4971"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "ig-arena--8th-tour",
    "spotId": "ig-arena",
    "kind": "live",
    "title": "＝LOVE 8th ANNIVERSARY PREMIUM TOUR 愛知公演",
    "date": "2025-11-15",
    "songIds": [],
    "memberIds": [],
    "liveId": "live-8th-anniversary-tour-ig-arena",
    "url": "https://equal-love.jp/feature/specialsite_8thconcert",
    "timeSeconds": null,
    "scene": "8周年ツアーの愛知公演（11月15日・16日の2日間）。16日に横浜スタジアム公演が発表された",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式特設サイトの SCHEDULE",
    "sources": [
      {
        "label": "＝LOVE 公式 8周年ツアー特設サイト（SCHEDULE）",
        "url": "https://equal-love.jp/feature/specialsite_8thconcert"
      },
      {
        "label": "＝LOVE 公式TikTok（2025-11-15）：IGアリーナ公演1日目の終了報告",
        "url": "https://www.tiktok.com/@equal_love_12/video/7572910532127182098",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式TikTok（2025-11-16）：IGアリーナ公演2日目のお礼",
        "url": "https://www.tiktok.com/@equal_love_12/video/7573272991392337170",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://www.tiktok.com/@equal_love_12/video/7572910532127182098",
      "author": "＝LOVE 公式TikTok",
      "postedAt": "2025-11-15",
      "platform": "tiktok",
      "accessible": true
    },
    "posts": [
      {
        "url": "https://www.tiktok.com/@equal_love_12/video/7573272991392337170",
        "author": "＝LOVE 公式TikTok",
        "postedAt": "2025-11-16",
        "platform": "tiktok",
        "accessible": true
      }
    ],
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "boat-race-biwako--boatrace-club-2024-02",
    "spotId": "boat-race-biwako",
    "kind": "youtube",
    "title": "【大大大絶叫】イコラブボートレース部がびわこで今回も奇跡を起こしました🚤【佐々木舞香初参戦】",
    "date": "2024-02-22",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi",
      "sasaki-maika"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=JtBbhZrdjzk",
    "timeSeconds": null,
    "scene": "髙松瞳・佐々木舞香がびわこでレディースオールスターを予想",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄の提供・所在地",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=JtBbhZrdjzk"
      }
    ],
    "sceneTitle": "オールスターの予想",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "boat-race-biwako--vr-splash-battle-2024",
    "spotId": "boat-race-biwako",
    "kind": "youtube",
    "title": "VRでボートレース対決🚤🔥！ガチすぎてもちろん大絶叫！絶品の近江牛すき焼きに大感動...",
    "date": "2024-03-09",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi",
      "sasaki-maika"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=NcDizNoUVMs",
    "timeSeconds": null,
    "scene": "前の回の続きで「BOATRACE VR スプラッシュバトル」に挑戦",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "提供はボートレースびわこで前編の続きだが、VR 体験をした場所は説明欄に明記がない",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=NcDizNoUVMs"
      }
    ],
    "sceneTitle": "VRスプラッシュバトル",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "omigyu-kanekichi--boatrace-club-sukiyaki-2024",
    "spotId": "omigyu-kanekichi",
    "kind": "youtube",
    "title": "VRでボートレース対決🚤🔥！…絶品の近江牛すき焼きに大感動...【イコラブボートレース部】",
    "date": "2024-03-09",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi",
      "sasaki-maika"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=NcDizNoUVMs",
    "timeSeconds": null,
    "scene": "髙松瞳・佐々木舞香が近江牛のすき焼きを食べる",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄の撮影協力",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=NcDizNoUVMs"
      }
    ],
    "sceneTitle": "近江牛のすき焼き",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "orix-theater--tour-2022",
    "spotId": "orix-theater",
    "kind": "live",
    "title": "全国ツアー2022「どう考えても、君ってイコラブのこと好きじゃん」大阪公演",
    "date": "2022-04-19",
    "songIds": [],
    "memberIds": [],
    "liveId": "live-nationwide-tour-2022",
    "url": "https://equal-love.jp/news/detail/4971",
    "timeSeconds": null,
    "scene": "全国ツアー2022の大阪公演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー2022 開催決定）",
        "url": "https://equal-love.jp/news/detail/4971"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "orix-theater--trigger-tour-2023",
    "spotId": "orix-theater",
    "kind": "live",
    "title": "全国ツアー2023「Today is your Trigger」大阪公演",
    "date": "2023-02-10",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://prtimes.jp/main/html/rd/p/000003595.000013546.html",
    "timeSeconds": null,
    "scene": "全国ツアー2023の大阪公演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "ツアー初日のプレスリリースに日程と会場",
    "sources": [
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ）全国ツアー2023 福岡公演スタート",
        "url": "https://prtimes.jp/main/html/rd/p/000003595.000013546.html"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "bigcat-osaka--first-tour-2019",
    "spotId": "bigcat-osaka",
    "kind": "live",
    "title": "ファーストツアー「今、この船に乗れ！」大阪公演",
    "date": "2019-04-13",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/1358",
    "timeSeconds": null,
    "scene": "初めてのツアーの大阪公演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（ファーストツアー「今、この船に乗れ！」）",
        "url": "https://equal-love.jp/news/detail/1358"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "osaka-jo-hall--8th-tour",
    "spotId": "osaka-jo-hall",
    "kind": "live",
    "title": "＝LOVE 8th ANNIVERSARY PREMIUM TOUR 大阪公演",
    "date": "2025-12-23",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/feature/specialsite_8thconcert",
    "timeSeconds": null,
    "scene": "8周年ツアーの大阪公演（12月23日・24日の2日間）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式特設サイトの SCHEDULE",
    "sources": [
      {
        "label": "＝LOVE 公式 8周年ツアー特設サイト（SCHEDULE）",
        "url": "https://equal-love.jp/feature/specialsite_8thconcert"
      },
      {
        "label": "＝LOVE 公式TikTok（2025-12-23）：大阪城ホール公演1日目のお礼",
        "url": "https://www.tiktok.com/@equal_love_12/video/7587036971155901714",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式TikTok（2025-12-24）：大阪城ホール公演2日目のお礼",
        "url": "https://www.tiktok.com/@equal_love_12/video/7587404329603042567",
        "kind": "official"
      },
      {
        "label": "大谷映美里 公式X（2025-12-24：大阪城ホール公演のアンコールに参加したお礼）",
        "url": "https://x.com/otani_emiri/status/2003812871353036836",
        "kind": "member"
      }
    ],
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://www.tiktok.com/@equal_love_12/video/7587036971155901714",
      "author": "＝LOVE 公式TikTok",
      "postedAt": "2025-12-23",
      "platform": "tiktok",
      "accessible": true
    },
    "posts": [
      {
        "url": "https://www.tiktok.com/@equal_love_12/video/7587404329603042567",
        "author": "＝LOVE 公式TikTok",
        "postedAt": "2025-12-24",
        "platform": "tiktok",
        "accessible": true
      }
    ],
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "zepp-namba--866-tour",
    "spotId": "zepp-namba",
    "kind": "live",
    "title": "冬の全国ツアー「866」大阪公演",
    "date": "2020-01-12",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/2322",
    "timeSeconds": null,
    "scene": "冬の全国ツアー「866」の大阪公演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS の公演スケジュール",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（冬の全国ツアー「866」公演スケジュール）",
        "url": "https://equal-love.jp/news/detail/2322"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "kobe-world-memorial-hall--arena-tour-2024-opening",
    "spotId": "kobe-world-memorial-hall",
    "kind": "live",
    "title": "アリーナツアー2024「Tell me what's more than \"LOVE\"」兵庫公演（ツアー初日）",
    "date": "2024-02-03",
    "songIds": [],
    "memberIds": [],
    "liveId": "live-arena-tour-2024",
    "url": "https://equal-love.jp/news/detail/7413",
    "timeSeconds": null,
    "scene": "グループ初のアリーナツアーの初日（昼・夜の2公演）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程とレーベルのプレスリリース",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（アリーナツアー2024 開催決定・日程）",
        "url": "https://equal-love.jp/news/detail/7413"
      },
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ）アリーナツアー2024 ファイナル",
        "url": "https://prtimes.jp/main/html/rd/p/000004153.000013546.html"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "kure-renga-dori--tabiran-kure-2024",
    "spotId": "kure-renga-dori",
    "kind": "tv",
    "title": "旅ランTV 第8弾（呉）",
    "date": "2024-09-30",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://newscast.jp/news/3989508",
    "timeSeconds": null,
    "scene": "山本杏奈が出演する広島ホームテレビの旅とランニングの番組。れんがどおりで合流し、近くのスイーツ自販機などのお題に挑戦",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "広島ホームテレビのプレスリリース",
    "sources": [
      {
        "label": "広島ホームテレビ プレスリリース（NewsCast）",
        "url": "https://newscast.jp/news/3989508"
      }
    ],
    "sceneTitle": "れんがどおりで合流",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "kure-museum-tetsunokujira--tabiran-kure-2024",
    "spotId": "kure-museum-tetsunokujira",
    "kind": "tv",
    "title": "旅ランTV 第8弾（呉）",
    "date": "2024-09-30",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://newscast.jp/news/3989508",
    "timeSeconds": null,
    "scene": "山本杏奈が出演する広島ホームテレビの旅とランニングの番組。共演者の組が「てつのくじら館」前からスタートした（山本杏奈の組は呉駅前から）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "広島ホームテレビのプレスリリース",
    "sources": [
      {
        "label": "広島ホームテレビ プレスリリース（NewsCast）",
        "url": "https://newscast.jp/news/3989508"
      }
    ],
    "sceneTitle": "共演者の組のスタート地点",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "hiroshima-sunplaza-hall--8th-tour-opening",
    "spotId": "hiroshima-sunplaza-hall",
    "kind": "live",
    "title": "＝LOVE 8th ANNIVERSARY PREMIUM TOUR 広島公演（ツアー初日）",
    "date": "2025-09-06",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/feature/specialsite_8thconcert",
    "timeSeconds": null,
    "scene": "8周年ツアーの開幕公演（9月6日・7日の2日間）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式特設サイトの SCHEDULE",
    "sources": [
      {
        "label": "＝LOVE 公式 8周年ツアー特設サイト（SCHEDULE）",
        "url": "https://equal-love.jp/feature/specialsite_8thconcert"
      },
      {
        "label": "＝LOVE 公式TikTok（2025-09-07）：8周年ツアー 2日間の広島サンプラザ公演の終了報告",
        "url": "https://www.tiktok.com/@equal_love_12/video/7547269300000705800",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://www.tiktok.com/@equal_love_12/video/7547269300000705800",
      "author": "＝LOVE 公式TikTok",
      "postedAt": "2025-09-07",
      "platform": "tiktok",
      "accessible": true
    },
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "alice-garden-hiroshima--okaeri-hanadayori",
    "spotId": "alice-garden-hiroshima",
    "kind": "mv",
    "title": "山本杏奈「おかえり、花便り」MV",
    "date": "2023-03-27",
    "songIds": [
      "okaeri-hanadayori"
    ],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=3qUaLsDj__M",
    "timeSeconds": 14,
    "scene": "地元・広島の思い出の場所をスタンプラリーのように巡る MV の 1 か所としてアリスガーデンが出てくる",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 MV の説明欄（広島で撮影）と MV 公開時の記事の撮影場所の紹介",
    "sources": [
      {
        "label": "THE FIRST TIMES「おかえり、花便り」MV公開",
        "url": "https://www.thefirsttimes.jp/news/0000262027/"
      },
      {
        "label": "＝LOVE 公式 YouTube「おかえり、花便り」（説明欄）",
        "url": "https://www.youtube.com/watch?v=3qUaLsDj__M"
      }
    ],
    "sceneTitle": "赤いオブジェの広場",
    "recreate": {
      "timeOfDay": "day",
      "standHint": "赤い鉄骨のオブジェの前を歩く人物を正面から",
      "frameHint": "赤い鉄骨のオブジェ、まわりのビル",
      "difficulty": 1
    },
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "orizuru-tower--tabiran-hiroshima-2025",
    "spotId": "orizuru-tower",
    "kind": "tv",
    "title": "旅ランTV 広島市編",
    "date": "2025-02-25",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://www.atpress.ne.jp/news/3028211",
    "timeSeconds": null,
    "scene": "山本杏奈が出演する広島ホームテレビの番組。おりづるタワーがゴール地点",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "広島ホームテレビのプレスリリース",
    "sources": [
      {
        "label": "広島ホームテレビ プレスリリース（@Press）",
        "url": "https://www.atpress.ne.jp/news/3028211"
      }
    ],
    "sceneTitle": "旅ランのゴール地点",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "hiroshima-prefectural-cultural-arts-hall--zenbu-naisho-tour",
    "spotId": "hiroshima-prefectural-cultural-arts-hall",
    "kind": "live",
    "title": "全国ツアー「全部、内緒。」広島公演",
    "date": "2021-05-29",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/3931",
    "timeSeconds": null,
    "scene": "全国ツアー「全部、内緒。」の広島公演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー「全部、内緒。」開催決定）",
        "url": "https://equal-love.jp/news/detail/3931"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "mazda-stadium--okaeri-hanadayori",
    "spotId": "mazda-stadium",
    "kind": "mv",
    "title": "山本杏奈「おかえり、花便り」MV",
    "date": "2023-03-27",
    "songIds": [
      "okaeri-hanadayori"
    ],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=3qUaLsDj__M",
    "timeSeconds": 46,
    "scene": "地元・広島の思い出の場所をスタンプラリーのように巡る MV の 1 か所としてMAZDA Zoom-Zoom スタジアム広島が出てくる",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 MV の説明欄（広島で撮影）と MV 公開時の記事の撮影場所の紹介",
    "sources": [
      {
        "label": "THE FIRST TIMES「おかえり、花便り」MV公開",
        "url": "https://www.thefirsttimes.jp/news/0000262027/"
      },
      {
        "label": "＝LOVE 公式 YouTube「おかえり、花便り」（説明欄）",
        "url": "https://www.youtube.com/watch?v=3qUaLsDj__M"
      }
    ],
    "sceneTitle": "スタジアムの前の場面",
    "recreate": {
      "timeOfDay": "day",
      "standHint": "スタジアムの赤い外壁に向かって立つ後ろ姿を、肩越しに撮る",
      "frameHint": "赤い外壁のスタジアム、右に木",
      "difficulty": 1
    },
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "mazda-stadium--vlog-2024",
    "spotId": "mazda-stadium",
    "kind": "youtube",
    "title": "【Vlog】ふたりで山本杏奈の地元 広島に行ってきました！【マツダ スタジアム】",
    "date": "2024-06-25",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=gOJ_jjaT__4",
    "timeSeconds": null,
    "scene": "髙松瞳と山本杏奈がマツダスタジアムへ行った日の Vlog",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式チャンネルの動画の題名・説明欄にマツダスタジアムと明記",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=gOJ_jjaT__4"
      }
    ],
    "sceneTitle": "スタジアムへ行った日",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "mazda-stadium--yamamoto-first-pitch",
    "spotId": "mazda-stadium",
    "kind": "event",
    "title": "始球式（広島東洋カープ 対 阪神タイガース）",
    "date": "2025-09-17",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/10286",
    "timeSeconds": null,
    "scene": "地元・広島の球場で始球式を担当",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのお知らせ",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（始球式のお知らせ）",
        "url": "https://equal-love.jp/news/detail/10286"
      },
      {
        "label": "山本杏奈 公式X（2025-09-17：始球式の報告）",
        "url": "https://x.com/yamamoto_anna_/status/1968317513789542789",
        "kind": "member"
      }
    ],
    "sceneTitle": "地元の球場で始球式",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428",
    "post": {
      "url": "https://x.com/yamamoto_anna_/status/1968317513789542789",
      "author": "山本杏奈 公式X",
      "postedAt": "2025-09-17",
      "platform": "x",
      "accessible": true
    }
  },
  {
    "appearanceId": "hiroshima-ujina-port--tabiran-ujina-2022",
    "spotId": "hiroshima-ujina-port",
    "kind": "tv",
    "title": "旅ランTV 第3弾（宇品編）",
    "date": "2022-07-12",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://newscast.jp/news/4510051",
    "timeSeconds": null,
    "scene": "広島市の海の玄関・宇品エリアを海沿いや路面電車沿いに走る回",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "広島ホームテレビのプレスリリース",
    "sources": [
      {
        "label": "広島ホームテレビ プレスリリース（NewsCast）",
        "url": "https://newscast.jp/news/4510051"
      }
    ],
    "sceneTitle": "宇品の海沿いを走る",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "hiroshima-station-minamoa--tabiran-hiroshima-2025",
    "spotId": "hiroshima-station-minamoa",
    "kind": "tv",
    "title": "旅ランTV 広島市編",
    "date": "2025-02-25",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://www.atpress.ne.jp/news/3028211",
    "timeSeconds": null,
    "scene": "山本杏奈が出演する広島ホームテレビの番組。新しい広島駅ビル「ミナモア」がスタート地点",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "広島ホームテレビのプレスリリース",
    "sources": [
      {
        "label": "広島ホームテレビ プレスリリース（@Press）",
        "url": "https://www.atpress.ne.jp/news/3028211"
      }
    ],
    "sceneTitle": "旅ランのスタート地点",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "miyajima-itsukushima--yamamoto-suumo-2019",
    "spotId": "miyajima-itsukushima",
    "kind": "magazine",
    "title": "SUUMOタウン「私が育った街の魅力」山本杏奈インタビュー",
    "date": "2019-01-24",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://suumo.jp/town/entry/hiroshima-yamamotoanna/",
    "timeSeconds": null,
    "scene": "宮島を訪れたときの写真を本人が提供",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "本人のインタビュー記事（本人提供の写真）",
    "sources": [
      {
        "label": "SUUMOタウン（山本杏奈インタビュー、2019-01-24）",
        "url": "https://suumo.jp/town/entry/hiroshima-yamamotoanna/"
      }
    ],
    "sceneTitle": "宮島を訪れたときの写真",
    "evidenceKind": "interview",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "mirai-shin-no-oka--okaeri-hanadayori",
    "spotId": "mirai-shin-no-oka",
    "kind": "mv",
    "title": "山本杏奈「おかえり、花便り」MV",
    "date": "2023-03-27",
    "songIds": [
      "okaeri-hanadayori"
    ],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=3qUaLsDj__M",
    "timeSeconds": 254,
    "scene": "地元・広島の思い出の場所をスタンプラリーのように巡る MV の 1 か所として未来心の丘が出てくる",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 MV の説明欄（広島で撮影）と MV 公開時の記事の撮影場所の紹介",
    "sources": [
      {
        "label": "THE FIRST TIMES「おかえり、花便り」MV公開",
        "url": "https://www.thefirsttimes.jp/news/0000262027/"
      },
      {
        "label": "＝LOVE 公式 YouTube「おかえり、花便り」（説明欄）",
        "url": "https://www.youtube.com/watch?v=3qUaLsDj__M"
      }
    ],
    "sceneTitle": "白い大理石の丘の場面",
    "recreate": {
      "timeOfDay": "day",
      "standHint": "白い大理石の階段を背に、胸から上のアップ",
      "frameHint": "後ろに白い大理石の階段",
      "difficulty": 2
    },
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "tsunoshima-ohashi--seishun-subliminal",
    "spotId": "tsunoshima-ohashi",
    "kind": "mv",
    "title": "＝LOVE「青春\"サブリミナル\"」MV",
    "date": null,
    "songIds": [
      "seishun-subliminal"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=8id6i_QeNJM",
    "timeSeconds": 307,
    "scene": "角島大橋が見える海辺でメンバーが踊る場面（場面の特定はファンの調査による）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "町の観光協会の公式 Instagram が豊北町での撮影を伝え、#ロケ地 #角島大橋 #赤田海水浴場 を挙げている。場面の特定はファンの調査",
    "sources": [
      {
        "label": "豊北町観光協会 公式 Instagram（2020-10-28）",
        "url": "https://www.instagram.com/p/CG4zZ3urI9g/"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（青春\"サブリミナル\"）",
        "url": "https://miruwz7.blog.jp/archives/20787449.html"
      }
    ],
    "sceneTitle": "橋の見える海辺で踊る",
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://www.instagram.com/p/CG4zZ3urI9g/",
      "author": "豊北町観光協会 公式Instagram",
      "postedAt": "2020-10-28",
      "platform": "instagram",
      "accessible": true
    },
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "shunan-cultural-hall--tour-2022",
    "spotId": "shunan-cultural-hall",
    "kind": "live",
    "title": "全国ツアー2022「どう考えても、君ってイコラブのこと好きじゃん」山口公演",
    "date": "2022-04-10",
    "songIds": [],
    "memberIds": [],
    "liveId": "live-nationwide-tour-2022",
    "url": "https://equal-love.jp/news/detail/4971",
    "timeSeconds": null,
    "scene": "全国ツアー2022の山口公演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー2022 開催決定）",
        "url": "https://equal-love.jp/news/detail/4971"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "fukuoka-tower--fukuoka-tabi-2021",
    "spotId": "fukuoka-tower",
    "kind": "youtube",
    "title": "【博多Vlog】全国ツアー福岡公演前日に実は二人で遊びに行ってました・・！【福岡旅#1】",
    "date": "2021-07-03",
    "songIds": [],
    "memberIds": [
      "otoshima-risa",
      "sasaki-maika"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=8njgVWW_8YA",
    "timeSeconds": null,
    "scene": "全国ツアー福岡公演の前日に、音嶋莉沙と佐々木舞香が博多・福岡を巡ったロケ",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄の撮影協力",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=8njgVWW_8YA"
      }
    ],
    "sceneTitle": "博多・福岡めぐり",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "boss-e-zo-fukuoka--fukuoka-tabi-2021",
    "spotId": "boss-e-zo-fukuoka",
    "kind": "youtube",
    "title": "【博多Vlog】全国ツアー福岡公演前日に実は二人で遊びに行ってました・・！【福岡旅#1】",
    "date": "2021-07-03",
    "songIds": [],
    "memberIds": [
      "otoshima-risa",
      "sasaki-maika"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=8njgVWW_8YA",
    "timeSeconds": null,
    "scene": "全国ツアー福岡公演の前日に、音嶋莉沙と佐々木舞香が博多・福岡を巡ったロケ",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄の撮影協力",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=8njgVWW_8YA"
      }
    ],
    "sceneTitle": "博多・福岡めぐり",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "drum-logos-fukuoka--866-tour",
    "spotId": "drum-logos-fukuoka",
    "kind": "live",
    "title": "冬の全国ツアー「866」福岡公演",
    "date": "2019-12-27",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/2322",
    "timeSeconds": null,
    "scene": "冬の全国ツアー「866」の福岡公演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS の公演スケジュール",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（冬の全国ツアー「866」公演スケジュール）",
        "url": "https://equal-love.jp/news/detail/2322"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "boat-race-fukuoka--boatrace-club-2023",
    "spotId": "boat-race-fukuoka",
    "kind": "youtube",
    "title": "【ボートレース部】指原監督と福岡に初遠征！遂に激アツ３連単的中！？",
    "date": "2023-05-03",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=BJl7NwQuiQA",
    "timeSeconds": null,
    "scene": "髙松瞳と指原莉乃が初の遠征で舟券予想",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄の撮影協力",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=BJl7NwQuiQA"
      }
    ],
    "sceneTitle": "初遠征の舟券予想",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "fukuoka-civic-hall--zenbu-naisho-tour",
    "spotId": "fukuoka-civic-hall",
    "kind": "live",
    "title": "全国ツアー「全部、内緒。」福岡公演",
    "date": "2021-05-15",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/3931",
    "timeSeconds": null,
    "scene": "全国ツアー「全部、内緒。」の福岡公演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー「全部、内緒。」開催決定）",
        "url": "https://equal-love.jp/news/detail/3931"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "fukuoka-civic-hall--trigger-tour-2023-opening",
    "spotId": "fukuoka-civic-hall",
    "kind": "live",
    "title": "全国ツアー2023「Today is your Trigger」福岡公演（ツアー初日）",
    "date": "2023-01-28",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://prtimes.jp/main/html/rd/p/000003595.000013546.html",
    "timeSeconds": null,
    "scene": "全国ツアー2023の初日。夜の部で日本武道館の追加公演がサプライズ発表された",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "レーベルのプレスリリース",
    "sources": [
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ）全国ツアー2023 福岡公演スタート",
        "url": "https://prtimes.jp/main/html/rd/p/000003595.000013546.html"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "marine-messe-fukuoka--timeless-tales",
    "spotId": "marine-messe-fukuoka",
    "kind": "live",
    "title": "ARENA TOUR 2025「～Timeless Tales～」福岡公演",
    "date": "2025-04-12",
    "songIds": [],
    "memberIds": [],
    "liveId": "live-arena-tour-2025",
    "url": "https://equal-love.jp/schedule/detail/8924",
    "timeSeconds": null,
    "scene": "アリーナツアー2025の福岡公演（昼・夜の2公演）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式スケジュールの日程一覧",
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE（ARENA TOUR 2025「～Timeless Tales～」日程一覧）",
        "url": "https://equal-love.jp/schedule/detail/8924"
      },
      {
        "label": "＝LOVE 公式TikTok（2025-04-12）：ARENA TOUR 2025 福岡公演のお礼（本番前の円陣）",
        "url": "https://www.tiktok.com/@equal_love_12/video/7492391949475925266",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://www.tiktok.com/@equal_love_12/video/7492391949475925266",
      "author": "＝LOVE 公式TikTok",
      "postedAt": "2025-04-12",
      "platform": "tiktok",
      "accessible": true
    },
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "kitakyushu-soleil-hall--tour-2022",
    "spotId": "kitakyushu-soleil-hall",
    "kind": "live",
    "title": "全国ツアー2022「どう考えても、君ってイコラブのこと好きじゃん」福岡公演",
    "date": "2022-05-14",
    "songIds": [],
    "memberIds": [],
    "liveId": "live-nationwide-tour-2022",
    "url": "https://equal-love.jp/news/detail/4971",
    "timeSeconds": null,
    "scene": "全国ツアー2022の福岡（北九州）公演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー2022 開催決定）",
        "url": "https://equal-love.jp/news/detail/4971"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "amu-plaza-oita--datte-oita-love-2018",
    "spotId": "amu-plaza-oita",
    "kind": "event",
    "title": "「だって、大分LOVE」キャンペーン アミュグランドリニューアル記念イベント",
    "date": "2018-03-18",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/473",
    "timeSeconds": null,
    "scene": "キャンペーンキャラクターとしてライブとトークショーに出演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式ニュース",
    "sources": [
      {
        "label": "＝LOVE 公式ニュース",
        "url": "https://equal-love.jp/news/detail/473"
      }
    ],
    "sceneTitle": "ライブとトークショー",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "okinawa-convention-center--8th-tour",
    "spotId": "okinawa-convention-center",
    "kind": "live",
    "title": "＝LOVE 8th ANNIVERSARY PREMIUM TOUR 沖縄公演",
    "date": "2025-10-03",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/feature/specialsite_8thconcert",
    "timeSeconds": null,
    "scene": "8周年ツアーの沖縄公演（10月3日・4日の2日間）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式特設サイトの SCHEDULE",
    "sources": [
      {
        "label": "＝LOVE 公式 8周年ツアー特設サイト（SCHEDULE）",
        "url": "https://equal-love.jp/feature/specialsite_8thconcert"
      },
      {
        "label": "＝LOVE 公式TikTok（2025-10-03）：沖縄公演1日目のお礼",
        "url": "https://www.tiktok.com/@equal_love_12/video/7556945346606222599",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式TikTok（2025-10-04）：沖縄公演2日目のお礼",
        "url": "https://www.tiktok.com/@equal_love_12/video/7557274193776102664",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://www.tiktok.com/@equal_love_12/video/7556945346606222599",
      "author": "＝LOVE 公式TikTok",
      "postedAt": "2025-10-03",
      "platform": "tiktok",
      "accessible": true
    },
    "posts": [
      {
        "url": "https://www.tiktok.com/@equal_love_12/video/7557274193776102664",
        "author": "＝LOVE 公式TikTok",
        "postedAt": "2025-10-04",
        "platform": "tiktok",
        "accessible": true
      }
    ],
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "daisekirinzan--my-voice-is-for-you",
    "spotId": "daisekirinzan",
    "kind": "mv",
    "title": "諸橋沙夏「My Voice Is For You」in Okinawa MV",
    "date": "2022-08-03",
    "songIds": [
      "my-voice-is-for-you"
    ],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=v3wVAbAWrE0",
    "timeSeconds": 79,
    "scene": "沖縄の自然の中を巡る場面がある、とされる",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "公式（沖縄で撮影）＋ファンのブログ 2 件",
    "sources": [
      {
        "label": "＝LOVE 公式 YouTube「My Voice Is For You」（説明欄）",
        "url": "https://www.youtube.com/watch?v=v3wVAbAWrE0"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（My Voice Is For You）",
        "url": "https://miruwz7.blog.jp/archives/20793965.html"
      },
      {
        "label": "ファンの聖地巡礼ブログ（My Voice Is For You 沖縄）",
        "url": "https://aitanidollife.com/%E3%82%A4%E3%82%B3%E3%83%A9%E3%83%96%E8%81%96%E5%9C%B0%E5%B7%A1%E7%A4%BC%E2%99%A1%E6%B2%96%E7%B8%84%E8%A1%8C%E3%81%A3%E3%81%9F%E3%82%89%E3%81%93%E3%81%93%E3%82%88%E3%81%A3%E3%81%A6%EF%BC%81%E8%AB%B8/"
      }
    ],
    "sceneTitle": "沖縄の自然を巡る場面",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "naha-cultural-arts-theater-nahart--tour-2022-final",
    "spotId": "naha-cultural-arts-theater-nahart",
    "kind": "live",
    "title": "全国ツアー2022「どう考えても、君ってイコラブのこと好きじゃん」沖縄公演（ツアー最終公演）",
    "date": "2022-05-21",
    "songIds": [],
    "memberIds": [],
    "liveId": "live-nationwide-tour-2022",
    "url": "https://equal-love.jp/news/detail/4971",
    "timeSeconds": null,
    "scene": "全国ツアー2022の最終公演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー2022 開催決定）",
        "url": "https://equal-love.jp/news/detail/4971"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "appearanceId": "yamanashi-eiwa-university--bokura-no-seifuku-christmas",
    "spotId": "yamanashi-eiwa-university",
    "kind": "mv",
    "title": "＝LOVE「僕らの制服クリスマス」MV",
    "date": "2017-11-06",
    "songIds": [
      "bokura-no-seifuku-christmas"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=YIjPbF-dKQA",
    "timeSeconds": null,
    "scene": "制服姿のメンバーが、クリスマスツリーのある中庭など学内のあちこちで歌い踊る",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "大学の公式サイトの発表（2017-12-09）",
    "sources": [
      {
        "label": "山梨英和大学「＝LOVE『僕らの制服クリスマス』MV撮影が行われました」",
        "url": "https://www.yamanashi-eiwa.ac.jp/post-6199/"
      }
    ],
    "sceneTitle": "中庭で歌い踊る場面",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "cafe-meursault-asakusa--the-5th",
    "spotId": "cafe-meursault-asakusa",
    "kind": "mv",
    "title": "＝LOVE「The 5th」MV",
    "date": "2021-11-12",
    "songIds": [
      "the-5th"
    ],
    "memberIds": [
      "noguchi-iori"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=Q1-yYjZqk7o",
    "timeSeconds": null,
    "scene": "窓辺の席でケーキを前にくつろぐ野口衣織の場面（ファンの調査による）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地調査 3 件が一致（公式の発表は無い）",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（The 5th）※ファンの調査・出発点",
        "url": "https://miruwz7.blog.jp/archives/20793784.html"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その20」",
        "url": "https://ameblo.jp/hayabusa1043/entry-12710478962.html"
      },
      {
        "label": "おしたび「The 5th」MV のロケ地ガイド",
        "url": "https://oshitabi.net/guides/equal-love-the-5th-mv-locations"
      }
    ],
    "sceneTitle": "窓辺の席の場面",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "books-cafe-bousingot-sendagi--the-5th",
    "spotId": "books-cafe-bousingot-sendagi",
    "kind": "mv",
    "title": "＝LOVE「The 5th」MV",
    "date": "2021-11-12",
    "songIds": [
      "the-5th"
    ],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=Q1-yYjZqk7o",
    "timeSeconds": null,
    "scene": "本棚に囲まれ、クリスマスの飾りつけをした店内での山本杏奈の場面（ファンの調査による）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地調査 3 件が一致（公式の発表は無い）",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（The 5th）※ファンの調査・出発点",
        "url": "https://miruwz7.blog.jp/archives/20793784.html"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その20」",
        "url": "https://ameblo.jp/hayabusa1043/entry-12710478962.html"
      },
      {
        "label": "おしたび「The 5th」MV のロケ地ガイド",
        "url": "https://oshitabi.net/guides/equal-love-the-5th-mv-locations"
      }
    ],
    "sceneTitle": "本棚に囲まれた店内",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "konan-ryokusui-park--the-5th",
    "spotId": "konan-ryokusui-park",
    "kind": "mv",
    "title": "＝LOVE「The 5th」MV",
    "date": "2021-11-12",
    "songIds": [
      "the-5th"
    ],
    "memberIds": [
      "oba-hana"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=Q1-yYjZqk7o",
    "timeSeconds": 79,
    "scene": "夜の公園で、赤い枠のぶらんこに座る大場花菜の場面（ファンの調査による）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地調査 3 件が一致（公式の発表は無い）",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（The 5th）※ファンの調査・出発点",
        "url": "https://miruwz7.blog.jp/archives/20793784.html"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その20」",
        "url": "https://ameblo.jp/hayabusa1043/entry-12710478962.html"
      },
      {
        "label": "おしたび「The 5th」MV のロケ地ガイド",
        "url": "https://oshitabi.net/guides/equal-love-the-5th-mv-locations"
      }
    ],
    "sceneTitle": "夜のぶらんこの場面",
    "recreate": {
      "timeOfDay": "night",
      "standHint": "ぶらんこから少し離れた正面やや左に立ち、赤いぶらんこの柱と右奥の遊具を入れて撮る（子ども用の遊具なので座らない。子どもが遊んでいるときは撮らない）",
      "frameHint": "赤いぶらんこの柱、右奥の木の遊具と赤い滑り台、背後の高層マンションの明かり",
      "difficulty": 2
    },
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "otaru-sakaimachi-dori--ryuseigun",
    "spotId": "otaru-sakaimachi-dori",
    "kind": "mv",
    "title": "髙松瞳・齊藤なぎさ「流星群」MV",
    "date": "2020-12-07",
    "songIds": [
      "ryuseigun"
    ],
    "memberIds": [
      "takamatsu-hitomi",
      "saito-nagisa"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=FbMXfjeUXXA",
    "timeSeconds": 67,
    "scene": "雪の残る商店街を 2 人で歩き、店に入ったり店先をのぞいたりする場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地まとめ 3 件が一致。MV の 1:07 に「□○堂」の看板の店の入口が映る（公式の発表は無い）",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（流星群）※ファンの調査・出発点",
        "url": "https://miruwz7.blog.jp/archives/20787560.html"
      },
      {
        "label": "イコラブ＠プレス（流星群 ロケ地まとめ）",
        "url": "https://equallove-2017.blog.jp/archives/24976800.html"
      },
      {
        "label": "＝LOVE 公式 YouTube「流星群」（題名・説明欄）",
        "url": "https://www.youtube.com/watch?v=FbMXfjeUXXA"
      }
    ],
    "sceneTitle": "商店街の店に入る場面",
    "recreate": {
      "timeOfDay": null,
      "standHint": "店の入口の正面から、店を出てくるところを外から撮る",
      "frameHint": "ガラス戸の店の入口、左に黒板の立て看板",
      "difficulty": 2
    },
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "kotakizawa-campground--love",
    "spotId": "kotakizawa-campground",
    "kind": "mv",
    "title": "＝LOVE「＝LOVE」MV",
    "date": "2017-08-18",
    "songIds": [
      "love"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=xOAaBsPaPpY",
    "timeSeconds": null,
    "scene": "制服風の衣装のメンバーが、森の中の浅い沢を飛び石づたいに渡る場面（ファンの調査による）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地調査 2 件（1 件は推定の書き方）",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（＝LOVE）",
        "url": "https://miruwz7.blog.jp/archives/20780508.html"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その1」",
        "url": "https://ameblo.jp/hayabusa1043/entry-12643099773.html"
      }
    ],
    "sceneTitle": "森の沢を渡る場面",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "restaurant-monnalisa-ebisu--teokure-caution",
    "spotId": "restaurant-monnalisa-ebisu",
    "kind": "mv",
    "title": "＝LOVE「手遅れcaution」MV",
    "date": "2018-04-09",
    "songIds": [
      "teokure-caution"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=w0N0TiOlAY0",
    "timeSeconds": null,
    "scene": "恵比寿の街の場面のうち、レストランの入口の前の場面（ファンの調査による）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地調査 2 件が一致（1 件はメイキング映像から）",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（手遅れcaution）",
        "url": "https://miruwz7.blog.jp/archives/20786143.html"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その3」",
        "url": "https://ameblo.jp/hayabusa1043/entry-12643887130.html"
      }
    ],
    "sceneTitle": "レストランの入口の前",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "koriyama-culture-park--sagase-diamond-lily",
    "spotId": "koriyama-culture-park",
    "kind": "mv",
    "title": "＝LOVE「探せ ダイヤモンドリリー」MV",
    "date": "2019-03-25",
    "songIds": [
      "sagase-diamond-lily"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=t5r0rNwjXQU",
    "timeSeconds": null,
    "scene": "バス停でバスを待つ・バスが来る場面（ファンの調査による）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地調査 2 件が一致",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（探せ ダイヤモンドリリー）",
        "url": "https://miruwz7.blog.jp/archives/20786314.html"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その5」",
        "url": "https://ameblo.jp/hayabusa1043/entry-12644670681.html"
      }
    ],
    "sceneTitle": "バス停の場面",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "shibuya-station-east-exit-footbridge--niji-no-moto",
    "spotId": "shibuya-station-east-exit-footbridge",
    "kind": "mv",
    "title": "佐々木舞香・野口衣織「虹の素」MV",
    "date": "2019-05-11",
    "songIds": [
      "niji-no-moto"
    ],
    "memberIds": [
      "sasaki-maika",
      "noguchi-iori"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=qoPqgiQVhok",
    "timeSeconds": null,
    "scene": "大人になった 2 人が夜の歩道橋で向き合う場面（曲の中の数か所と、曲の後の再会の場面。ファンの調査による）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地調査とファンのブログ・投稿が一致",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（虹の素）",
        "url": "https://miruwz7.blog.jp/archives/20786540.html"
      },
      {
        "label": "ファンのブログ（イコラブのドラマ的MVあれこれ）",
        "url": "https://ameblo.jp/nix52/entry-12958771320.html"
      }
    ],
    "sceneTitle": "夜の歩道橋で向き合う",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "keisei-arakawa-bridge-riverside--zurui-yo-zurui-ne",
    "spotId": "keisei-arakawa-bridge-riverside",
    "kind": "mv",
    "title": "＝LOVE「ズルいよ ズルいね」MV",
    "date": "2019-10-04",
    "songIds": [
      "zurui-yo-zurui-ne"
    ],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=J5eTB_0SEeg",
    "timeSeconds": null,
    "scene": "諸橋沙夏が鉄橋の下の河川敷で泣く場面（ファンの調査による）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地調査 2 件が一致",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（ズルいよ ズルいね）",
        "url": "https://miruwz7.blog.jp/archives/20786682.html"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その8」",
        "url": "https://ameblo.jp/hayabusa1043/entry-12645339139.html"
      }
    ],
    "sceneTitle": "鉄橋の下で泣く場面",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "ikebukuro-ohashi--zurui-yo-zurui-ne",
    "spotId": "ikebukuro-ohashi",
    "kind": "mv",
    "title": "＝LOVE「ズルいよ ズルいね」MV",
    "date": "2019-10-04",
    "songIds": [
      "zurui-yo-zurui-ne"
    ],
    "memberIds": [
      "sasaki-maika"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=J5eTB_0SEeg",
    "timeSeconds": null,
    "scene": "佐々木舞香が線路をまたぐ橋の上で泣く場面（ファンの調査による）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地調査 2 件が一致",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（ズルいよ ズルいね）",
        "url": "https://miruwz7.blog.jp/archives/20786682.html"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その7」",
        "url": "https://ameblo.jp/hayabusa1043/entry-12645245210.html"
      }
    ],
    "sceneTitle": "橋の上で泣く場面",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "doigahama-beach--seishun-subliminal",
    "spotId": "doigahama-beach",
    "kind": "mv",
    "title": "＝LOVE「青春\"サブリミナル\"」MV",
    "date": "2020-10-24",
    "songIds": [
      "seishun-subliminal"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=8id6i_QeNJM",
    "timeSeconds": null,
    "scene": "夕暮れの浜辺の場面や、メンバーが浜へ駆け込む場面（場面の特定はファンの調査による）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "豊北町観光協会の公式 Instagram に撮影地として名前（ハッシュタグ）。場面の特定はファンの調査",
    "sources": [
      {
        "label": "豊北町観光協会 公式 Instagram（2020-10-28）",
        "url": "https://www.instagram.com/p/CG4zZ3urI9g/"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（青春\"サブリミナル\"）",
        "url": "https://miruwz7.blog.jp/archives/20787449.html"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その11」",
        "url": "https://ameblo.jp/hayabusa1043/entry-12646747146.html"
      },
      {
        "label": "べるしぃ note「青春\"サブリミナル\" MVロケ地探訪記」",
        "url": "https://note.com/bellcy23/n/n312b5c8d8b22"
      }
    ],
    "sceneTitle": "夕暮れの浜辺の場面",
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://www.instagram.com/p/CG4zZ3urI9g/",
      "author": "豊北町観光協会 公式Instagram",
      "postedAt": "2020-10-28",
      "platform": "instagram",
      "accessible": true
    },
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "yumesakinami-park--seishun-subliminal",
    "spotId": "yumesakinami-park",
    "kind": "mv",
    "title": "＝LOVE「青春\"サブリミナル\"」MV",
    "date": "2020-10-24",
    "songIds": [
      "seishun-subliminal"
    ],
    "memberIds": [
      "oba-hana"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=8id6i_QeNJM",
    "timeSeconds": null,
    "scene": "海の見える花壇のそばの場面（場面の特定はファンの調査による）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "豊北町観光協会の公式 Instagram に撮影地として名前（ハッシュタグ）。場面の特定はファンの調査",
    "sources": [
      {
        "label": "豊北町観光協会 公式 Instagram（2020-10-28）",
        "url": "https://www.instagram.com/p/CG4zZ3urI9g/"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（青春\"サブリミナル\"）",
        "url": "https://miruwz7.blog.jp/archives/20787449.html"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その11」",
        "url": "https://ameblo.jp/hayabusa1043/entry-12646747146.html"
      },
      {
        "label": "べるしぃ note「青春\"サブリミナル\" MVロケ地探訪記」",
        "url": "https://note.com/bellcy23/n/n312b5c8d8b22"
      }
    ],
    "sceneTitle": "海の見える花壇の場面",
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://www.instagram.com/p/CG4zZ3urI9g/",
      "author": "豊北町観光協会 公式Instagram",
      "postedAt": "2020-10-28",
      "platform": "instagram",
      "accessible": true
    },
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "tsunoshima-lighthouse-park--seishun-subliminal",
    "spotId": "tsunoshima-lighthouse-park",
    "kind": "mv",
    "title": "＝LOVE「青春\"サブリミナル\"」MV",
    "date": "2020-10-24",
    "songIds": [
      "seishun-subliminal"
    ],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=8id6i_QeNJM",
    "timeSeconds": 54,
    "scene": "灯台公園の東屋風の建物での場面（場面の特定はファンの調査による）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "豊北町観光協会の公式 Instagram に撮影地として名前（ハッシュタグ）。場面の特定はファンの調査。0:54 の東屋（釣り鐘形の屋根の八角形）は、山口県観光サイトの「角島灯台／角島灯台公園」の写真と＝LOVE と関係のない旅行ブログの写真で同じ形と確かめた",
    "sources": [
      {
        "label": "豊北町観光協会 公式 Instagram（2020-10-28）",
        "url": "https://www.instagram.com/p/CG4zZ3urI9g/"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その11」",
        "url": "https://ameblo.jp/hayabusa1043/entry-12646747146.html"
      },
      {
        "label": "べるしぃ note「青春\"サブリミナル\" MVロケ地探訪記」",
        "url": "https://note.com/bellcy23/n/n312b5c8d8b22"
      }
    ],
    "sceneTitle": "海辺の東屋の場面",
    "evidenceKind": "official-statement",
    "recreate": {
      "timeOfDay": "day",
      "standHint": "東屋の正面の園路から少し離れて、海を背にした東屋をまっすぐ撮る（植え込み・柵の中に入らない）",
      "frameHint": "釣り鐘形の屋根の八角形の東屋、柱の上の格子の飾り、アーチ形の手すり、奥の海",
      "difficulty": 1
    },
    "post": {
      "url": "https://www.instagram.com/p/CG4zZ3urI9g/",
      "author": "豊北町観光協会 公式Instagram",
      "postedAt": "2020-10-28",
      "platform": "instagram",
      "accessible": true
    },
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "makizaki-kaze-no-koen--seishun-subliminal",
    "spotId": "makizaki-kaze-no-koen",
    "kind": "mv",
    "title": "＝LOVE「青春\"サブリミナル\"」MV",
    "date": "2020-10-24",
    "songIds": [
      "seishun-subliminal"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=8id6i_QeNJM",
    "timeSeconds": null,
    "scene": "メンバーが牧崎へ向かう坂道を駆け抜ける場面（場面の特定はファンの調査による）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "豊北町観光協会の公式 Instagram に撮影地として名前（ハッシュタグ）。場面の特定はファンの調査",
    "sources": [
      {
        "label": "豊北町観光協会 公式 Instagram（2020-10-28）",
        "url": "https://www.instagram.com/p/CG4zZ3urI9g/"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（青春\"サブリミナル\"）",
        "url": "https://miruwz7.blog.jp/archives/20787449.html"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その11」",
        "url": "https://ameblo.jp/hayabusa1043/entry-12646747146.html"
      },
      {
        "label": "べるしぃ note「青春\"サブリミナル\" MVロケ地探訪記」",
        "url": "https://note.com/bellcy23/n/n312b5c8d8b22"
      }
    ],
    "sceneTitle": "坂道を駆け抜ける場面",
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://www.instagram.com/p/CG4zZ3urI9g/",
      "author": "豊北町観光協会 公式Instagram",
      "postedAt": "2020-10-28",
      "platform": "instagram",
      "accessible": true
    },
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "hotel-nishinagato-resort--seishun-subliminal",
    "spotId": "hotel-nishinagato-resort",
    "kind": "mv",
    "title": "＝LOVE「青春\"サブリミナル\"」MV",
    "date": "2020-10-24",
    "songIds": [
      "seishun-subliminal"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=8id6i_QeNJM",
    "timeSeconds": null,
    "scene": "ホテルのチャペル・プール・海辺のテラスでの場面、夜の花火の場面（場面の特定はファンの調査による）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "豊北町観光協会の公式 Instagram に撮影地として名前（ハッシュタグ）。場面の特定はファンの調査",
    "sources": [
      {
        "label": "豊北町観光協会 公式 Instagram（2020-10-28）",
        "url": "https://www.instagram.com/p/CG4zZ3urI9g/"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（青春\"サブリミナル\"）",
        "url": "https://miruwz7.blog.jp/archives/20787449.html"
      },
      {
        "label": "べるしぃ note「青春\"サブリミナル\" MVロケ地探訪記」",
        "url": "https://note.com/bellcy23/n/n312b5c8d8b22"
      }
    ],
    "sceneTitle": "チャペルとプールの場面",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "former-tsunoshima-schools--seishun-subliminal",
    "spotId": "former-tsunoshima-schools",
    "kind": "mv",
    "title": "＝LOVE「青春\"サブリミナル\"」MV",
    "date": "2020-10-24",
    "songIds": [
      "seishun-subliminal"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=8id6i_QeNJM",
    "timeSeconds": null,
    "scene": "校庭・校舎での場面（場面の特定はファンの調査による）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "豊北町観光協会の公式 Instagram に撮影地として名前（ハッシュタグ）。場面の特定はファンの調査",
    "sources": [
      {
        "label": "豊北町観光協会 公式 Instagram（2020-10-28）",
        "url": "https://www.instagram.com/p/CG4zZ3urI9g/"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（青春\"サブリミナル\"）",
        "url": "https://miruwz7.blog.jp/archives/20787449.html"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その11」",
        "url": "https://ameblo.jp/hayabusa1043/entry-12646747146.html"
      }
    ],
    "sceneTitle": "校庭と校舎の場面",
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://www.instagram.com/p/CG4zZ3urI9g/",
      "author": "豊北町観光協会 公式Instagram",
      "postedAt": "2020-10-28",
      "platform": "instagram",
      "accessible": true
    },
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "harumibashi-park-toyosu-park--bpm170-no-kimi-e",
    "spotId": "harumibashi-park-toyosu-park",
    "kind": "mv",
    "title": "＝LOVE「BPM170の君へ」MV",
    "date": "2021-12-17",
    "songIds": [
      "bpm170-no-kimi-e"
    ],
    "memberIds": [
      "oba-hana",
      "takamatsu-hitomi",
      "takiwaki-shoko",
      "noguchi-iori",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=TCTylb6qGdw",
    "timeSeconds": null,
    "scene": "メンバーが水辺の公園を走る場面（ファンの調査による）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地調査 3 件が一致（ほかに検索で見たロケ地まとめサイトも同じ）",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（BPM170の君へ）",
        "url": "https://miruwz7.blog.jp/archives/20793782.html"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その20」",
        "url": "https://ameblo.jp/hayabusa1043/entry-12710478962.html"
      }
    ],
    "sceneTitle": "水辺の公園を走る場面",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "iwaki-akaoni--hashigo-iwaki-2024",
    "spotId": "iwaki-akaoni",
    "kind": "youtube",
    "title": "【念願】地元ではしご酒、最高に楽しみすぎてしまいました🍶（はしご酒 第2弾・いわき）",
    "date": "2024-07-25",
    "songIds": [],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=YEfEA3jOgwE",
    "timeSeconds": 57,
    "scene": "地元いわきでのはしご酒の1軒目。夜明け市場の門を映したあと、店の前で店名の字幕が出る",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "動画内のテロップ「1軒目 赤鬼さん」と店の看板（0:57。自分で再生して確認）",
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（はしご酒 いわき編）",
        "url": "https://www.youtube.com/watch?v=YEfEA3jOgwE"
      }
    ],
    "sceneTitle": "はしご酒の1軒目",
    "recreate": {
      "timeOfDay": "day",
      "standHint": "店の前の道から、看板のある店の外観を撮る",
      "frameHint": "縦長の赤い字の看板の建物",
      "difficulty": 2
    },
    "evidenceKind": "on-screen",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "koenji-yakiton-nagara--tsunhashigo-koenji-2024",
    "spotId": "koenji-yakiton-nagara",
    "kind": "youtube",
    "title": "【はしご酒】高円寺で飲むお酒がとにかく最高すぎました（つんはしご vol.3）",
    "date": "2024-12-15",
    "songIds": [],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=BPvNgGIKoeU",
    "timeSeconds": 734,
    "scene": "はしご酒の2軒目。店の外の席で飲む場面",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "動画内の字幕「2軒目「やきとん長良」」（12:14。自分で再生して確認）と、終わりの3店へのお礼の字幕（20:22）",
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（はしご酒 高円寺編）",
        "url": "https://www.youtube.com/watch?v=BPvNgGIKoeU"
      }
    ],
    "sceneTitle": "はしご酒の2軒目",
    "evidenceKind": "on-screen",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "koenji-manma-jiima--tsunhashigo-koenji-2024",
    "spotId": "koenji-manma-jiima",
    "kind": "youtube",
    "title": "【はしご酒】高円寺で飲むお酒がとにかく最高すぎました（つんはしご vol.3）",
    "date": "2024-12-15",
    "songIds": [],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=BPvNgGIKoeU",
    "timeSeconds": 1160,
    "scene": "はしご酒の3軒目。カツオのわら焼きを食べる場面",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "動画内の字幕「3軒目「まんまじぃま」」（19:20。自分で再生して確認）と、終わりの3店へのお礼の字幕（20:22）",
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（はしご酒 高円寺編）",
        "url": "https://www.youtube.com/watch?v=BPvNgGIKoeU"
      }
    ],
    "sceneTitle": "はしご酒の3軒目",
    "evidenceKind": "on-screen",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "numazuko-kaisho-zero-ueno--tsunhashigo-ueno-2025",
    "spotId": "numazuko-kaisho-zero-ueno",
    "kind": "youtube",
    "title": "【はしご酒】さなつんが上野に上陸🍻楽しく好きなだけ飲みました！！！【重大発表あり】",
    "date": "2025-11-14",
    "songIds": [],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=Hj0HB_c5yKw",
    "timeSeconds": 30,
    "scene": "上野でのはしご酒の1軒目。ガード下に近い店の外の席で生ビールを飲む",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "動画内の字幕「1軒目「沼津港海将zero」」（0:30 から画面の隅に表示。自分で再生して確認）",
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（はしご酒 上野編）",
        "url": "https://www.youtube.com/watch?v=Hj0HB_c5yKw"
      }
    ],
    "sceneTitle": "はしご酒の1軒目",
    "evidenceKind": "on-screen",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "hareruya-shinbashi--tsunhashigo-shinbashi-2026",
    "spotId": "hareruya-shinbashi",
    "kind": "youtube",
    "title": "【祝初ゲスト】元AKB48村山彩希×イコラブ諸橋沙夏の新橋はしご酒！仲良すぎてもはやカメラを忘れてほぼプライベート動画です【マブ】",
    "date": "2026-02-07",
    "songIds": [],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=K7CCROY8Xm4",
    "timeSeconds": 120,
    "scene": "ゲストの村山彩希（元AKB48）と、障子のある個室でメニューを見ながら乾杯する1軒目",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "動画内の字幕「一軒目「晴れる屋」」（2:00 ごろから画面の隅に表示。自分で再生して確認）",
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（つんはしご 新橋編）",
        "url": "https://www.youtube.com/watch?v=K7CCROY8Xm4"
      }
    ],
    "sceneTitle": "個室で乾杯する1軒目",
    "evidenceKind": "on-screen",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "fukuenya-shinbashi--tsunhashigo-shinbashi-2026",
    "spotId": "fukuenya-shinbashi",
    "kind": "youtube",
    "title": "【祝初ゲスト】元AKB48村山彩希×イコラブ諸橋沙夏の新橋はしご酒！仲良すぎてもはやカメラを忘れてほぼプライベート動画です【マブ】",
    "date": "2026-02-07",
    "songIds": [],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=K7CCROY8Xm4",
    "timeSeconds": 1140,
    "scene": "新橋の夜道を歩いて移った2軒目。暗めの個室で話し込む",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "動画内の字幕「二軒目「福炎や」」（18:30 ごろから画面の隅に表示。自分で再生して確認）",
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（つんはしご 新橋編）",
        "url": "https://www.youtube.com/watch?v=K7CCROY8Xm4"
      }
    ],
    "sceneTitle": "はしご酒の2軒目",
    "evidenceKind": "on-screen",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "asakusa-kaminarimon-nakamise--hatsumode-asakusa-2021",
    "spotId": "asakusa-kaminarimon-nakamise",
    "kind": "youtube",
    "title": "【初詣】お寺にたどり着かない初詣動画 in 浅草",
    "date": "2021-01-03",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi",
      "takiwaki-shoko",
      "noguchi-iori",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=YRwk6TmnUmU",
    "timeSeconds": 4,
    "scene": "雷門の大ちょうちんの下で4人が並んであいさつし、そのまま仲見世通りのお店をのぞきながら食べ歩きをする（撮影は2020年11月）",
    "shotHint": "冒頭は雷門の大ちょうちんの真下で、4人が横に並んだ構図",
    "status": "confirmed",
    "evidence": "動画の冒頭（0:04）に雷門の大ちょうちんの前で4人の名前の字幕、1:50 に「早速 仲見世通りに来ています♪」の字幕（自分で再生して確認）",
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（浅草の初詣ロケ）",
        "url": "https://www.youtube.com/watch?v=YRwk6TmnUmU"
      }
    ],
    "sceneTitle": "雷門の前であいさつ",
    "recreate": {
      "timeOfDay": "day",
      "standHint": "大ちょうちんの下に横に並び、正面から撮る",
      "frameHint": "上に雷門の赤い大ちょうちん",
      "difficulty": 3
    },
    "evidenceKind": "on-screen",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "yomiuriland--the-5th-special-movie",
    "spotId": "yomiuriland",
    "kind": "youtube",
    "title": "【=LOVE】The 5th Special Movie【踊ってみた】",
    "date": "2021-12-28",
    "songIds": [
      "the-5th"
    ],
    "memberIds": [
      "otani-emiri",
      "takamatsu-hitomi",
      "noguchi-iori"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=fvVnvK12ZAE",
    "timeSeconds": 19,
    "scene": "10thシングル「The 5th」の特別版ダンス動画。光るツリーや建物のイルミネーションの前で3人が踊る",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄に「ロケーション協力：よみうりランド」（夜のイルミネーションの場面は 0:19 から。自分で再生して確認）",
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（The 5th Special Movie の説明欄）",
        "url": "https://www.youtube.com/watch?v=fvVnvK12ZAE"
      }
    ],
    "sceneTitle": "イルミネーションで踊る",
    "evidenceKind": "on-screen",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "ikazuchi-kitamatsudo-honten--mirinya-202306",
    "spotId": "ikazuchi-kitamatsudo-honten",
    "kind": "youtube",
    "title": "みりにゃと申します。「【ラー活】この二郎系ラーメン、本当にやばい。【雷本店】」",
    "date": "2023-06-09",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=MYDcp3vSmxI",
    "timeSeconds": null,
    "scene": "一番好きと話すラーメン店で、ひとりでラーメンを食べる",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "本人のチャンネルの説明文に店名（説明文の「撮影協力」に「雷 北松戸本店」）",
    "sources": [
      {
        "label": "大谷映美里 YouTube「みりにゃと申します。」（説明文）",
        "url": "https://www.youtube.com/watch?v=MYDcp3vSmxI"
      }
    ],
    "sceneTitle": "ラーメンを食べる",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "edomondo-nakano--mirinya-202502",
    "spotId": "edomondo-nakano",
    "kind": "youtube",
    "title": "みりにゃと申します。「【二郎系ラーメン】ニンニクアブラは魔法の呪文♪【えどもんど】」",
    "date": "2025-02-15",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=1QLZfSE6X3Q",
    "timeSeconds": null,
    "scene": "すすめられて念願だった店を訪れ、ラーメンを食べる",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "本人のチャンネルの説明文に店名（説明文の「撮影協力」に「えどもんど 中野」）",
    "sources": [
      {
        "label": "大谷映美里 YouTube「みりにゃと申します。」（説明文）",
        "url": "https://www.youtube.com/watch?v=1QLZfSE6X3Q"
      }
    ],
    "sceneTitle": "念願のラーメン",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "moko-tanmen-nakamoto-kamiitabashi--mirinya-202501",
    "spotId": "moko-tanmen-nakamoto-kamiitabashi",
    "kind": "youtube",
    "title": "みりにゃと申します。「【激辛】中本で北極やさいシャキシャキ食べてきた」",
    "date": "2025-01-31",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=B-BrYhxEh9I",
    "timeSeconds": null,
    "scene": "激辛のラーメンを食べる",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "本人のチャンネルの説明文に店名（説明文の「撮影協力」に「蒙古タンメン中本 本店」）",
    "sources": [
      {
        "label": "大谷映美里 YouTube「みりにゃと申します。」（説明文）",
        "url": "https://www.youtube.com/watch?v=B-BrYhxEh9I"
      }
    ],
    "sceneTitle": "激辛ラーメンを食べる",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "tokyo-tower--mirinya-202508",
    "spotId": "tokyo-tower",
    "kind": "youtube",
    "title": "みりにゃと申します。「アフヌンの後のお散歩は最高⭐」",
    "date": "2025-08-01",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=OpcGTqxhxcg",
    "timeSeconds": null,
    "scene": "指原莉乃とのアフタヌーンティーの帰りに、近くの東京タワーに登る",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "本人のチャンネルの説明文に「近くの東京タワーを登ってきました」",
    "sources": [
      {
        "label": "大谷映美里 YouTube「みりにゃと申します。」（説明文）",
        "url": "https://www.youtube.com/watch?v=OpcGTqxhxcg"
      }
    ],
    "sceneTitle": "東京タワーに登る",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "hankyu-umeda-main-store--rose-muse-popup-2024",
    "spotId": "hankyu-umeda-main-store",
    "kind": "collab",
    "title": "みりにゃと申します。「【Rosé Muse】プロデュースしているブランドが大阪に進出しました🐈♡お寿司も食べてきたよ🍣」",
    "date": "2024-03-24",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=4ZQll47SZno",
    "timeSeconds": null,
    "scene": "【過去の催し】プロデュースブランド Rosé Muse の大阪で初めてのポップアップ（2024 年 3 月、阪急うめだ本店 3 階）を訪れる",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "本人のチャンネルの説明文に「阪急うめだ pop up store」と会場の住所",
    "sources": [
      {
        "label": "大谷映美里 YouTube「みりにゃと申します。」（説明文）",
        "url": "https://www.youtube.com/watch?v=4ZQll47SZno"
      }
    ],
    "sceneTitle": "ポップアップを訪れる",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "showa-kinen-park--mirinya-picnic-2026",
    "spotId": "showa-kinen-park",
    "kind": "youtube",
    "title": "みりにゃと申します。「チャリで来た」",
    "date": "2026-05-13",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=vy9tysVJFvQ",
    "timeSeconds": 194,
    "scene": "自転車で広い公園の中を走り、大きな芝生の原っぱで手作りのお弁当のピクニックをする",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "動画の説明文・字幕に公園の名前は無い。8日前の本人の Instagram（#国営昭和記念公園）と同じ時期で、広い原っぱ・園内の自転車の様子が一致する（3:14 から園内。自分で再生して確認）",
    "sources": [
      {
        "label": "大谷映美里 YouTube「みりにゃと申します。」（チャリで来た）",
        "url": "https://www.youtube.com/watch?v=vy9tysVJFvQ"
      },
      {
        "label": "大谷映美里 公式 Instagram（2026-05-05）",
        "url": "https://www.instagram.com/p/DX9QrjPiSai/"
      },
      {
        "label": "イコラブ＠プレス（投稿のまとめ。候補の手がかり）",
        "url": "https://equallove-2017.blog.jp/archives/40368090.html"
      }
    ],
    "sceneTitle": "芝生でピクニック",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "omicho-market--mirinya-kanazawa-2023",
    "spotId": "omicho-market",
    "kind": "youtube",
    "title": "みりにゃと申します。「【休日Vlog】金沢でおいしいものをひたすら食べまくりました🍣🍢🍜」",
    "date": "2023-12-29",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=6loT5JM_yQo",
    "timeSeconds": 70,
    "scene": "初めての金沢で、市場の通路を歩いて海鮮や揚げ物を食べ歩く（1:10 に鮮魚の店が並ぶ通路）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明文のハッシュタグ「#近江町市場」「#金沢」と、市場の通路の映像（自分で再生して確認）。入ったお店の名前は説明文に無い",
    "sources": [
      {
        "label": "大谷映美里 YouTube「みりにゃと申します。」（説明文）",
        "url": "https://www.youtube.com/watch?v=6loT5JM_yQo"
      }
    ],
    "sceneTitle": "市場で食べ歩き",
    "evidenceKind": "on-screen",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "umihotaru-pa--mirinya-kisarazu-2024",
    "spotId": "umihotaru-pa",
    "kind": "youtube",
    "title": "みりにゃと申します。「【Vlog】木更津アウトレットとコストコと海ほたるに行ってきたよ👜♡【購入品紹介】」",
    "date": "2024-11-29",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=JxiV1tdmbgQ",
    "timeSeconds": null,
    "scene": "木更津でお買い物をした日のお出かけで、海ほたるにも立ち寄る",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "動画の題名に「海ほたる」と明記（場面の時刻は確かめていない）",
    "sources": [
      {
        "label": "大谷映美里 YouTube「みりにゃと申します。」（題名）",
        "url": "https://www.youtube.com/watch?v=JxiV1tdmbgQ"
      }
    ],
    "sceneTitle": "海ほたるに立ち寄る",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "mitsui-outlet-park-kisarazu--mirinya-2024",
    "spotId": "mitsui-outlet-park-kisarazu",
    "kind": "youtube",
    "title": "みりにゃと申します。「【Vlog】木更津アウトレットとコストコと海ほたるに行ってきたよ👜♡【購入品紹介】」",
    "date": "2024-11-29",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=JxiV1tdmbgQ",
    "timeSeconds": null,
    "scene": "木更津のアウトレットでお買い物をし、購入品を紹介する",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "題名と説明文のハッシュタグは「木更津アウトレット」「#木更津 #アウトレット」まで。木更津のアウトレットはここだけなので施設を推定（既存スポットと同じ判断）",
    "sources": [
      {
        "label": "大谷映美里 YouTube「みりにゃと申します。」（題名・説明文）",
        "url": "https://www.youtube.com/watch?v=JxiV1tdmbgQ"
      }
    ],
    "sceneTitle": "アウトレットで買い物",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "karuizawa-prince-shopping-plaza--mirinya-2025",
    "spotId": "karuizawa-prince-shopping-plaza",
    "kind": "youtube",
    "title": "みりにゃと申します。「ご褒美デイin軽井沢アウトレット【購入品紹介もしたよ】」",
    "date": "2025-05-30",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=_TClQ4Pf4sg",
    "timeSeconds": null,
    "scene": "ご褒美の日として軽井沢のアウトレットで食事と買い物をする",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "題名・説明文は「軽井沢アウトレット」まで（施設名は推定）",
    "sources": [
      {
        "label": "大谷映美里 YouTube「みりにゃと申します。」（題名・説明文）",
        "url": "https://www.youtube.com/watch?v=_TClQ4Pf4sg"
      }
    ],
    "sceneTitle": "アウトレットで食事と買い物",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "universal-studios-japan--osaka-kyoto-trip-2023",
    "spotId": "universal-studios-japan",
    "kind": "youtube",
    "title": "メンバーだけで旅行に行ってきました！！！【大阪&京都旅】",
    "date": "2023-01-05",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=YgOd8ZpFaUU",
    "timeSeconds": 86,
    "scene": "旅行の1日目に訪れたパークの様子を、映像ではなく写真で紹介する",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "動画内の字幕「USJの様子は写真でお伝えします!」（1:26。自分で再生して確認）。イコノイジョイ大運動会の優勝特典として当時のメンバー11人全員で行った旅行",
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（大阪＆京都旅。動画内の字幕）",
        "url": "https://www.youtube.com/watch?v=YgOd8ZpFaUU"
      }
    ],
    "sceneTitle": "パークの思い出（写真）",
    "evidenceKind": "on-screen",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "kiyomizu-dera--osaka-kyoto-trip-2023",
    "spotId": "kiyomizu-dera",
    "kind": "youtube",
    "title": "メンバーだけで旅行に行ってきました！！！【大阪&京都旅】",
    "date": "2023-01-05",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=YgOd8ZpFaUU",
    "timeSeconds": 760,
    "scene": "着物姿で清水坂の参道を食べ歩きし、清水寺の仁王門の前に到着する",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "動画内の字幕「#清水寺参道で食べ歩き」（7:21）と「#清水寺」（12:40。仁王門の前。自分で再生して確認）。イコノイジョイ大運動会の優勝特典として当時のメンバー11人全員で行った旅行",
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（大阪＆京都旅。動画内の字幕）",
        "url": "https://www.youtube.com/watch?v=YgOd8ZpFaUU"
      }
    ],
    "sceneTitle": "仁王門の前に到着",
    "recreate": {
      "timeOfDay": "day",
      "standHint": "仁王門を背に、自撮りの近さで並ぶ",
      "frameHint": "朱色の仁王門と石段",
      "difficulty": 3
    },
    "evidenceKind": "on-screen",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "yasaka-koshindo--osaka-kyoto-trip-2023",
    "spotId": "yasaka-koshindo",
    "kind": "youtube",
    "title": "メンバーだけで旅行に行ってきました！！！【大阪&京都旅】",
    "date": "2023-01-05",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=YgOd8ZpFaUU",
    "timeSeconds": 740,
    "scene": "着物姿のメンバーが、色とりどりのくくり猿の前で写る",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "動画内の字幕「#八坂庚申堂」（12:20。自分で再生して確認）。イコノイジョイ大運動会の優勝特典として当時のメンバー11人全員で行った旅行",
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（大阪＆京都旅。動画内の字幕）",
        "url": "https://www.youtube.com/watch?v=YgOd8ZpFaUU"
      }
    ],
    "sceneTitle": "くくり猿の前で写る",
    "recreate": {
      "timeOfDay": "day",
      "standHint": "色とりどりのくくり猿を背に、自撮りの近さで並ぶ",
      "frameHint": "後ろ一面に色とりどりのくくり猿",
      "difficulty": 3
    },
    "evidenceKind": "on-screen",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "nishiki-market--osaka-kyoto-trip-2023",
    "spotId": "nishiki-market",
    "kind": "youtube",
    "title": "メンバーだけで旅行に行ってきました！！！【大阪&京都旅】",
    "date": "2023-01-05",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=YgOd8ZpFaUU",
    "timeSeconds": 654,
    "scene": "錦市場の通りを食べ歩きし、市場の中の甘味処（Sweet Memories。今は閉店）でかき氷とうどんを食べる",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "動画内の字幕「#錦市場で食べ歩き」（10:54）と「#Sweet Memoriesさん」（13:05。自分で再生して確認）。イコノイジョイ大運動会の優勝特典として当時のメンバー11人全員で行った旅行",
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（大阪＆京都旅。動画内の字幕）",
        "url": "https://www.youtube.com/watch?v=YgOd8ZpFaUU"
      }
    ],
    "sceneTitle": "錦市場で食べ歩き",
    "evidenceKind": "on-screen",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "gigo-shinjuku-kabukicho--crane-present-2022",
    "spotId": "gigo-shinjuku-kabukicho",
    "kind": "youtube",
    "title": "【クレーンゲーム】メンバーの欲しいものを予想して景品プレゼント交換🎁髙松瞳が奇跡を起こす！",
    "date": "2022-10-22",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "saito-kiara",
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=4prgY9pFZ4Q",
    "timeSeconds": null,
    "scene": "3人がクレーンゲームで、ほかのメンバーが欲しそうな景品を予想して取り合う",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄の「撮影協力：GiGO 新宿歌舞伎町店」",
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（説明欄）",
        "url": "https://www.youtube.com/watch?v=4prgY9pFZ4Q"
      }
    ],
    "sceneTitle": "クレーンゲームで景品取り",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "noborock-shibuya--anna-miyuki-bouldering-2022",
    "spotId": "noborock-shibuya",
    "kind": "youtube",
    "title": "みるてんは杏奈さんとボルダリングに行ってきたようです",
    "date": "2022-02-09",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=8BbSwBPmchs",
    "timeSeconds": null,
    "scene": "＝LOVE の山本杏奈が ≠ME の本田珠由記とボルダリングに挑戦する（イコノイ合同企画の第1回）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄の「撮影協力：NOBOROCK 渋谷店」",
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（説明欄）",
        "url": "https://www.youtube.com/watch?v=8BbSwBPmchs"
      }
    ],
    "sceneTitle": "ボルダリングに挑戦",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "tokyo-skytree-town--mugan-obakeyashiki-2021",
    "spotId": "tokyo-skytree-town",
    "kind": "youtube",
    "title": "【絶叫】スカイツリーで衝撃の恐怖体験をしました・・・",
    "date": "2021-10-27",
    "songIds": [],
    "memberIds": [
      "saito-kiara",
      "takiwaki-shoko",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=SjXTQs_-wZQ",
    "timeSeconds": null,
    "scene": "【過去の企画・今は無い】山本杏奈の「真夜中Labo」とのコラボで、ソラマチ広場で 2021 年 10 月まで開かれていた期間限定のお化け屋敷に 3 人で入る",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄の「撮影協力：無顔／MUGAN」と、ソラマチ広場での開催の告知",
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（説明欄）",
        "url": "https://www.youtube.com/watch?v=SjXTQs_-wZQ"
      }
    ],
    "sceneTitle": "期間限定のお化け屋敷",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "fuji-q-highland--senritsu-meikyu-2026",
    "spotId": "fuji-q-highland",
    "kind": "youtube",
    "title": "【大ビビり】戦慄迷宮にチャレンジしてみたら本当に色々やばかった",
    "date": "2026-11-06",
    "songIds": [],
    "memberIds": [
      "otoshima-risa",
      "noguchi-iori"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=rSZOCabKYyU",
    "timeSeconds": null,
    "scene": "野口衣織のリクエストで、アウトレットのあとに富士急ハイランドのお化け屋敷「戦慄迷宮」に挑戦する",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄の「撮影協力：富士急ハイランド」と戦慄迷宮の名前",
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（説明欄）",
        "url": "https://www.youtube.com/watch?v=rSZOCabKYyU"
      }
    ],
    "sceneTitle": "お化け屋敷に挑戦",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "hamarikyu-gardens--shokorisanpo-tsukiji-2026",
    "spotId": "hamarikyu-gardens",
    "kind": "youtube",
    "title": "【雨】築地でイコラブしょこりさんぽ🚶雨でもずっと楽しいです。【尺が大ボリューム】",
    "date": "2026-07-31",
    "songIds": [],
    "memberIds": [
      "otoshima-risa",
      "takiwaki-shoko"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=BIXts2VKfd4",
    "timeSeconds": null,
    "scene": "雨の日に築地の近くを散歩する企画で、庭園を歩く",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄の撮影協力（浜離宮恩賜庭園・築地魚河岸・築地魚河岸 浜焼きBBQテラス）",
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（説明欄）",
        "url": "https://www.youtube.com/watch?v=BIXts2VKfd4"
      }
    ],
    "sceneTitle": "雨の庭園を散歩",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "tsukiji-uogashi--shokorisanpo-tsukiji-2026",
    "spotId": "tsukiji-uogashi",
    "kind": "youtube",
    "title": "【雨】築地でイコラブしょこりさんぽ🚶雨でもずっと楽しいです。【尺が大ボリューム】",
    "date": "2026-07-31",
    "songIds": [],
    "memberIds": [
      "otoshima-risa",
      "takiwaki-shoko"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=BIXts2VKfd4",
    "timeSeconds": null,
    "scene": "雨の日に築地の近くを散歩する企画で、市場の施設と屋上の浜焼きのテラスを訪れる",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄の撮影協力（浜離宮恩賜庭園・築地魚河岸・築地魚河岸 浜焼きBBQテラス）",
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（説明欄）",
        "url": "https://www.youtube.com/watch?v=BIXts2VKfd4"
      }
    ],
    "sceneTitle": "市場と浜焼きテラス",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "ginowan-stadium--baystars-camp-2025",
    "spotId": "ginowan-stadium",
    "kind": "event",
    "title": "横浜DeNAベイスターズ『2025 SPRING CAMP Supported by マルハニチロ』トークショー・シーサー絵付け体験",
    "date": "2025-02-15",
    "songIds": [],
    "memberIds": [
      "takiwaki-shoko"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/9613",
    "timeSeconds": null,
    "scene": "春季キャンプのイベントで、スタジアムの広場のステージでトークショーをし、トロピカルビーチでシーサーの絵付けを体験",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式と球団公式のお知らせに日時・会場（ユニオンですからスタジアム宜野湾）",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（出演情報）",
        "url": "https://equal-love.jp/news/detail/9613"
      },
      {
        "label": "横浜DeNAベイスターズ 公式（来場のお知らせ）",
        "url": "https://www.baystars.co.jp/news/2025/02/0207_04.php"
      }
    ],
    "sceneTitle": "キャンプのトークショー",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "ginowan-stadium--takiwaki-camp-vlog-2025",
    "spotId": "ginowan-stadium",
    "kind": "youtube",
    "title": "【in沖縄】瀧脇、横浜DeNAベイスターズの春季キャンプに行ってきました⚾️！練習試合観戦も👀ハンバーガーも大満喫！",
    "date": "2025-03-17",
    "songIds": [],
    "memberIds": [
      "takiwaki-shoko"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=pKRW2fHU764",
    "timeSeconds": null,
    "scene": "春季キャンプのイベント出演の日の様子と、練習試合の観戦",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄に DeNA の春季キャンプのイベントに参加したと明記（会場は公式のお知らせで確認）",
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（説明欄）",
        "url": "https://www.youtube.com/watch?v=pKRW2fHU764"
      },
      {
        "label": "＝LOVE 公式サイト（出演情報）",
        "url": "https://equal-love.jp/news/detail/9613"
      }
    ],
    "sceneTitle": "春季キャンプの1日",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "universal-studios-japan--unihaaru-live-2024",
    "spotId": "universal-studios-japan",
    "kind": "youtube",
    "title": "【裏側密着🎥】イコラブがUSJでライブをしてきました！【ユニ春！ライブ2024】",
    "date": "2024-04-12",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=L8mZa1izUWI",
    "timeSeconds": null,
    "scene": "2024年3月10日にパークで行われた「ユニ春！ライブ2024」に出演した日の舞台裏",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄に「2024年3月10日にユニバーサル・スタジオ・ジャパンで行われた『ユニ春！ライブ2024』」と明記",
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（説明欄）",
        "url": "https://www.youtube.com/watch?v=L8mZa1izUWI"
      }
    ],
    "sceneTitle": "ライブの舞台裏",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "zozo-marine-stadium--ceremonial-pitch-vlog-2023",
    "spotId": "zozo-marine-stadium",
    "kind": "youtube",
    "title": "【1日密着】=LOVEが「千葉ロッテマリーンズ 福岡ソフトバンク戦」に出演！野口衣織のセレモニアルピッチの様子も大公開⚾",
    "date": "2023-10-10",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=73Mm5rzQ52A",
    "timeSeconds": null,
    "scene": "千葉ロッテ対福岡ソフトバンク戦に出演した日の密着。野口衣織の投球の様子も映る",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式の発表・動画の説明欄などに、場所の名前があります。",
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（題名・説明欄）",
        "url": "https://www.youtube.com/watch?v=73Mm5rzQ52A"
      }
    ],
    "sceneTitle": "出演した日の密着",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "shibuya-modi--ikonoijoy-ishouten-2023",
    "spotId": "shibuya-modi",
    "kind": "exhibition",
    "title": "イコノイジョイ衣装展（渋谷MODI 2F 東京アニメセンター）",
    "date": "2023-01-06",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=8aA6Bz7SjfE",
    "timeSeconds": null,
    "scene": "3グループがこれまでに着た衣装を集めた展示（2023年1月6〜10日）。＝LOVE の山本杏奈と ≠ME の蟹沢萌子のリーダー2人が展示を見て回る動画がある",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせと東京アニメセンターのページに会期・会場。メンバーの訪問はイコノイジョイチャンネルの動画（2023-02-06 公開）",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（衣装展のお知らせ）",
        "url": "https://equal-love.jp/news/detail/6130"
      },
      {
        "label": "東京アニメセンター（イコノイジョイ衣装展）",
        "url": "https://tokyoanimecenter.jp/event/ikonoijoy/"
      },
      {
        "label": "イコノイジョイ公式 YouTube（説明欄）",
        "url": "https://www.youtube.com/watch?v=8aA6Bz7SjfE"
      }
    ],
    "sceneTitle": "衣装展を見て回る",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "shibuya-modi--ikonoijoy-museum-2023",
    "spotId": "shibuya-modi",
    "kind": "exhibition",
    "title": "イコノイジョイミュージアム 東京会場（hmv museum 渋谷・HMV&BOOKS SHIBUYA）",
    "date": "2023-07-15",
    "songIds": [],
    "memberIds": [
      "oba-hana",
      "otoshima-risa",
      "takiwaki-shoko",
      "noguchi-iori",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=3IgaFhE3uys",
    "timeSeconds": null,
    "scene": "3グループの歴史をたどる展示（東京会場は2023年7月15日〜8月13日）。＝LOVE の5人が展示を見て、落書きコーナーに書き込む",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "イコノイジョイチャンネルの説明欄に東京会場（hmv museum 渋谷、HMV&BOOKS SHIBUYA）と会期。動画は2023-07-26 公開",
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（説明欄）",
        "url": "https://www.youtube.com/watch?v=3IgaFhE3uys"
      }
    ],
    "sceneTitle": "ミュージアムで落書き",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "fcg-building-odaiba--dokkiri-gp-museum-2024",
    "spotId": "fcg-building-odaiba",
    "kind": "exhibition",
    "title": "【想像以上】ドッキリGP博物館に展示されている大絶叫髙松瞳を本人が見に行ってみたら・・・（お台場冒険王2024）",
    "date": "2024-08-15",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=CIkTHjt07sY",
    "timeSeconds": null,
    "scene": "フジテレビのイベント「お台場冒険王2024」の「ドッキリGP博物館」に自分の驚いた顔と声が展示され、本人が見に行く",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "説明欄にイベント名と場所（フジテレビ本社屋およびお台場・青海周辺エリア、2024年7月20日〜8月25日）",
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（説明欄）",
        "url": "https://www.youtube.com/watch?v=CIkTHjt07sY"
      }
    ],
    "sceneTitle": "自分の展示を見に行く",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "okonomimura-hiroshima--ioan-hiroshima-2024",
    "spotId": "okonomimura-hiroshima",
    "kind": "youtube",
    "title": "【Vlog】杏奈の地元広島で遊び尽くしました🎶たくさん食べてイルミネーションも見たよ🍜🌟【いおあん超自由旅】",
    "date": "2024-03-24",
    "songIds": [],
    "memberIds": [
      "noguchi-iori",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=FFILw3D41B8",
    "timeSeconds": 922,
    "scene": "お好み焼き店が並ぶビルで店を選び、「てつ」さんでお好み焼きを食べてサインを書く",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "字幕「いろんなお好み焼き屋さんが」（15:22）「てつさん」（15:40ごろ）と、サイン色紙の「てつさん」（17:54）。ビルの名前（お好み村）は動画では確かめていない（自分で再生して確認）",
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（説明欄）",
        "url": "https://www.youtube.com/watch?v=FFILw3D41B8"
      },
      {
        "label": "Retty（てつ お好み村）",
        "url": "https://retty.me/area/PRE34/ARE152/SUB56605/100001685618/"
      }
    ],
    "sceneTitle": "お好み焼きを食べる",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "enoshima-aquarium--kurage-no-soudan-2019",
    "spotId": "enoshima-aquarium",
    "kind": "collab",
    "title": "えのしまんず SPINOFF「クラゲの相談」（新江ノ島水族館×mysta のコラボアニメ。野口衣織が声優）館内上映",
    "date": "2019-03-01",
    "songIds": [],
    "memberIds": [
      "noguchi-iori"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/1437",
    "timeSeconds": null,
    "scene": "野口衣織が声を担当した水族館のコラボアニメが、館内で1か月上映された",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせに上映の場所（新江ノ島水族館）と期間（3月1日から1か月）",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（出演情報）",
        "url": "https://equal-love.jp/news/detail/1437"
      }
    ],
    "sceneTitle": "コラボアニメの上映",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "myojinyu-minamiyukigaya--norotte-norotte",
    "spotId": "myojinyu-minamiyukigaya",
    "kind": "mv",
    "title": "＝LOVE「呪って呪って」MV",
    "date": "2024-02-03",
    "songIds": [
      "norotte-norotte"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=cyRZGtNx_a4",
    "timeSeconds": null,
    "scene": "富士山の壁画のある銭湯の浴室で、セーラー服のメンバーが立つ場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地調査2件が一致。0:13・0:21 に富士山の壁画の銭湯が映ることは自分で確認したが、施設の公式写真とは壁画の構図は似るものの扉の位置が違う（反対側の浴室の可能性）ので、時刻は入れていない",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（呪って呪って）",
        "url": "https://miruwz7.blog.jp/archives/23388975.html"
      },
      {
        "label": "ファンの聖地巡礼記 その37（呪って呪って）",
        "url": "https://ameblo.jp/hayabusa1043/entry-12839747697.html"
      }
    ],
    "sceneTitle": "銭湯の浴室の場面",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "konno-hachimangu--norotte-norotte",
    "spotId": "konno-hachimangu",
    "kind": "mv",
    "title": "＝LOVE「呪って呪って」MV",
    "date": "2024-02-03",
    "songIds": [
      "norotte-norotte"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=cyRZGtNx_a4",
    "timeSeconds": 22,
    "scene": "神社の神楽殿の前の場面がある、とされる",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地調査2件が一致（ちょうちんの文字から特定したとされる）。公式 MV の 0:22・0:33 に神楽殿の舞台の場面（2026-12-05 写真の検証役が見て確かめた）",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（呪って呪って）",
        "url": "https://miruwz7.blog.jp/archives/23388975.html"
      },
      {
        "label": "ファンの聖地巡礼記 その37（呪って呪って）",
        "url": "https://ameblo.jp/hayabusa1043/entry-12839747697.html"
      }
    ],
    "sceneTitle": "神楽殿の前の場面",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "yoyogi-nohbutai--norotte-norotte",
    "spotId": "yoyogi-nohbutai",
    "kind": "mv",
    "title": "＝LOVE「呪って呪って」MV",
    "date": "2024-02-03",
    "songIds": [
      "norotte-norotte"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=cyRZGtNx_a4",
    "timeSeconds": null,
    "scene": "松の絵のある能舞台の場面がある、とされる",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地調査2件が一致（能舞台の松の絵から特定したとされる。松の絵はどの能舞台にもあるので、決め手は弱め）",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（呪って呪って）",
        "url": "https://miruwz7.blog.jp/archives/23388975.html"
      },
      {
        "label": "ファンの聖地巡礼記 その37（呪って呪って）",
        "url": "https://ameblo.jp/hayabusa1043/entry-12839747697.html"
      }
    ],
    "sceneTitle": "能舞台の場面",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "tokyo-budokan-ayase--norotte-norotte",
    "spotId": "tokyo-budokan-ayase",
    "kind": "mv",
    "title": "＝LOVE「呪って呪って」MV",
    "date": "2024-02-03",
    "songIds": [
      "norotte-norotte"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=cyRZGtNx_a4",
    "timeSeconds": null,
    "scene": "大きな屋根の弓道場で弓を引く場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地調査2件が一致。0:10 ごろに屋内の弓道場の場面が映ることは自分で確認したが、施設の写真とは見比べていないので時刻は入れていない",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（呪って呪って）",
        "url": "https://miruwz7.blog.jp/archives/23388975.html"
      },
      {
        "label": "ファンの聖地巡礼記 その37（呪って呪って）",
        "url": "https://ameblo.jp/hayabusa1043/entry-12839747697.html"
      }
    ],
    "sceneTitle": "弓道場で弓を引く場面",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "fujun-kissa-dope-ueno-okachimachi--norotte-norotte",
    "spotId": "fujun-kissa-dope-ueno-okachimachi",
    "kind": "mv",
    "title": "＝LOVE「呪って呪って」MV",
    "date": "2024-02-03",
    "songIds": [
      "norotte-norotte"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=cyRZGtNx_a4",
    "timeSeconds": 35,
    "scene": "夜の喫茶店の前の場面（入口の上と立て看板に店の名前が映る）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "0:35 に「不純喫茶ドープ」の看板の店の前が映ることを自分で確認。どの店舗かはファンの調査（外観の比較）による",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（呪って呪って）",
        "url": "https://miruwz7.blog.jp/archives/23388975.html"
      },
      {
        "label": "ファンの聖地巡礼記 その37（呪って呪って）",
        "url": "https://ameblo.jp/hayabusa1043/entry-12839747697.html"
      },
      {
        "label": "＝LOVE 公式 YouTube「呪って呪って」MV",
        "url": "https://www.youtube.com/watch?v=cyRZGtNx_a4"
      }
    ],
    "sceneTitle": "夜の喫茶店の前",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "toyosu-gururi-park--kono-sora-ga-trigger",
    "spotId": "toyosu-gururi-park",
    "kind": "mv",
    "title": "＝LOVE「この空がトリガー」MV",
    "date": "2023-01-27",
    "songIds": [
      "kono-sora-ga-trigger"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=20QJax8CwQo",
    "timeSeconds": null,
    "scene": "レインボーブリッジを望む水辺の遊歩道を走る場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地調査2件が一致（ロケ地ブログの画面番号は 1:42、聖地巡礼記は瀧脇笙古の場面とする）。1:38 ごろにレインボーブリッジを背に走る場面を自分で確認したが、晴海・芝浦など同じ橋が見える水辺はほかにもあり決め手が弱いので、時刻は入れていない",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（この空がトリガー）",
        "url": "https://miruwz7.blog.jp/archives/20794308.html"
      },
      {
        "label": "ファンの聖地巡礼記 その28（この空がトリガー）",
        "url": "https://ameblo.jp/hayabusa1043/entry-12786543615.html"
      }
    ],
    "sceneTitle": "水辺の遊歩道を走る",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "tamagawa-sengen-jinja--naisho-banashi",
    "spotId": "tamagawa-sengen-jinja",
    "kind": "mv",
    "title": "＝LOVE「内緒バナシ」MV（縦型）",
    "date": "2025-08-10",
    "songIds": [
      "naisho-banashi"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=1Cy9oaBAxns",
    "timeSeconds": null,
    "scene": "浴衣のメンバーが神社の夏祭りで過ごす場面がある、とされる",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地調査2件が一致（ロケ地ブログの画面番号は 1:50。自分では場所を決められる場面を確認できていない）",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（内緒バナシ）",
        "url": "https://miruwz7.blog.jp/archives/28261978.html"
      },
      {
        "label": "ファンの聖地巡礼記 その40（内緒バナシ）",
        "url": "https://ameblo.jp/hayabusa1043/entry-12924543312.html"
      }
    ],
    "sceneTitle": "神社の夏祭りの場面",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "makuhari-messe-mall--egao-no-recipe",
    "spotId": "makuhari-messe-mall",
    "kind": "mv",
    "title": "＝LOVE「笑顔のレシピ」MV",
    "date": "2022-05-19",
    "songIds": [
      "egao-no-recipe"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=LKwERkGBiog",
    "timeSeconds": null,
    "scene": "いなくなったメンバーを探して幕張の街を歩く場面と、幕張メッセ前の歩道橋（ペデストリアンデッキ）でのダンスの場面がある、とされる",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ、現地を訪ねたファンの訪問記、聖地巡礼記その22の3件が幕張メッセ周辺で一致",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（笑顔のレシピ）",
        "url": "https://miruwz7.blog.jp/archives/20793789.html"
      },
      {
        "label": "ファンの訪問記（笑顔のレシピ）",
        "url": "https://ameblo.jp/nukuida/entry-12745333534.html"
      },
      {
        "label": "ファンの聖地巡礼記 その22",
        "url": "https://ameblo.jp/hayabusa1043/entry-12743709137.html"
      }
    ],
    "sceneTitle": "歩道橋でのダンス",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "makuhari-messe-mall--moratorium",
    "spotId": "makuhari-messe-mall",
    "kind": "mv",
    "title": "＝LOVE「モラトリアム」MV",
    "date": "2026-03-24",
    "songIds": [
      "moratorium"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=ZROuG57QGls",
    "timeSeconds": null,
    "scene": "幕張の歩道・歩道橋を歩く場面と、遊歩道の広場（友好広場）の彫刻の前に立つ場面がある、とされる",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地調査2件が一致（広場の彫刻の場面の時刻は、2件で 0:47 と 1:45 に分かれる。自分では未確認）",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（モラトリアム）",
        "url": "https://miruwz7.blog.jp/archives/29739293.html"
      },
      {
        "label": "ロケ地紹介ブログ（モラトリアム）",
        "url": "https://seichi-shioricho.com/moratorium-mv-location/"
      }
    ],
    "sceneTitle": "広場の彫刻の前の場面",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "motoyasu-bridge--okaeri-hanadayori",
    "spotId": "motoyasu-bridge",
    "kind": "mv",
    "title": "＝LOVE 山本杏奈「おかえり、花便り」MV",
    "date": "2023-03-27",
    "songIds": [
      "okaeri-hanadayori"
    ],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=3qUaLsDj__M",
    "timeSeconds": 132,
    "scene": "石の親柱と黒い鉄の欄干の橋の上を歩く場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ・聖地サイトが一致。2:12 の映像の親柱・街灯・欄干の形を Commons の写真と見比べて一致を確認",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（おかえり、花便り）",
        "url": "https://miruwz7.blog.jp/archives/20794469.html"
      }
    ],
    "sceneTitle": "橋の上を歩く場面",
    "recreate": {
      "timeOfDay": "day",
      "standHint": "橋の歩道を歩く人物を正面から。石の親柱を人物の後ろに入れる",
      "frameHint": "石の親柱と黒い鉄の欄干、奥にビル",
      "difficulty": 1
    },
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "shimanami-beach-innoshima--okaeri-hanadayori",
    "spotId": "shimanami-beach-innoshima",
    "kind": "mv",
    "title": "＝LOVE 山本杏奈「おかえり、花便り」MV",
    "date": "2023-03-27",
    "songIds": [
      "okaeri-hanadayori"
    ],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=3qUaLsDj__M",
    "timeSeconds": 289,
    "scene": "夕方の浜辺で衣装姿で歌う場面（奥に因島大橋とみられる吊り橋の塔）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログと訪問記が一致（公式の発表は無い）。4:49 ごろ（4:40 も）の浜辺の奥に因島大橋の塔が見えることを、Commons の写真と見比べて確かめた。浜そのものを決める物は映っておらず、場所は推定のまま",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（おかえり、花便り）",
        "url": "https://miruwz7.blog.jp/archives/20794469.html"
      },
      {
        "label": "ファンの訪問記（僕らの街、君の故郷）",
        "url": "https://ameblo.jp/nukuida/entry-12795760351.html"
      }
    ],
    "sceneTitle": "夕方の浜辺で歌う場面",
    "recreate": {
      "timeOfDay": null,
      "standHint": "浜に立つ人物を正面から。吊り橋の塔を右奥に入れる",
      "frameHint": "右奥に吊り橋の塔、低い山並み、曇り空",
      "difficulty": 1
    },
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "hiroshima-hondori--okaeri-hanadayori",
    "spotId": "hiroshima-hondori",
    "kind": "mv",
    "title": "＝LOVE 山本杏奈「おかえり、花便り」MV",
    "date": "2023-03-27",
    "songIds": [
      "okaeri-hanadayori"
    ],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=3qUaLsDj__M",
    "timeSeconds": 39,
    "scene": "アーケードの商店街で話しかける場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ（1件）が本通商店街とする。0:39 のアーケードの高いアーチ形の骨組みの屋根が、Commons の本通の写真と一致",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（おかえり、花便り）",
        "url": "https://miruwz7.blog.jp/archives/20794469.html"
      }
    ],
    "sceneTitle": "アーケードの商店街",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "shinko-chuo-hiroba--last-note",
    "spotId": "shinko-chuo-hiroba",
    "kind": "mv",
    "title": "＝LOVE「ラストノートしか知らない」MV",
    "date": "2023-10-18",
    "songIds": [
      "last-note-shika-shiranai"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=C8WMX7dEH7Y",
    "timeSeconds": 225,
    "scene": "海辺の広場と円形の歩道橋のあたりを歩く場面がある、とされる",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地調査3件以上が一致（公式の発表はない）。MV の 3:45 に JICA横浜のロゴの建物と円形の歩道橋が映ることを検証役が確かめた",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（ラストノートしか知らない）",
        "url": "https://miruwz7.blog.jp/archives/22133777.html"
      },
      {
        "label": "ファンの聖地巡礼記 その35",
        "url": "https://ameblo.jp/hayabusa1043/entry-12827051163.html"
      },
      {
        "label": "おしたび「新港中央広場」",
        "url": "https://oshitabi.net/spots/75TmEXVAt3imqEfVuOjw"
      }
    ],
    "sceneTitle": "海辺の広場を歩く場面",
    "recreate": {
      "timeOfDay": "day",
      "standHint": "広場から円形の歩道橋の方を向き、人物の肩越しに撮る",
      "frameHint": "階段の付いた鉄骨の歩道橋、奥の赤れんが色の高い建物（JICA横浜）と白い低い建物",
      "difficulty": 1
    },
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "tomigaya-hodokyo--last-note",
    "spotId": "tomigaya-hodokyo",
    "kind": "mv",
    "title": "＝LOVE「ラストノートしか知らない」MV",
    "date": "2023-10-18",
    "songIds": [
      "last-note-shika-shiranai"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=C8WMX7dEH7Y",
    "timeSeconds": 38,
    "scene": "歩道橋の場面がある、とされる",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地調査2件が一致（公式 MV の 0:37〜0:38 に歩道橋を横から見た場面。2026-12-05 写真の検証役が見て確かめた）",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（ラストノートしか知らない）",
        "url": "https://miruwz7.blog.jp/archives/22133777.html"
      },
      {
        "label": "ファンの聖地巡礼記 その35",
        "url": "https://ameblo.jp/hayabusa1043/entry-12827051163.html"
      }
    ],
    "sceneTitle": "歩道橋の場面",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "saigo-bashi-shibuya--last-note",
    "spotId": "saigo-bashi-shibuya",
    "kind": "mv",
    "title": "＝LOVE「ラストノートしか知らない」MV",
    "date": "2023-10-18",
    "songIds": [
      "last-note-shika-shiranai"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=C8WMX7dEH7Y",
    "timeSeconds": 124,
    "scene": "橋の上の場面がある、とされる",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地調査2件が一致（公式の発表はない）。MV の 2:04 に灯りの付いた石の親柱と欄干の歩道が映ることを検証役が確かめた",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（ラストノートしか知らない）",
        "url": "https://miruwz7.blog.jp/archives/22133777.html"
      },
      {
        "label": "ファンの聖地巡礼記 その35",
        "url": "https://ameblo.jp/hayabusa1043/entry-12827051163.html"
      }
    ],
    "sceneTitle": "夜の橋の歩道を歩く場面",
    "recreate": {
      "timeOfDay": "night",
      "standHint": "橋の歩道を歩く人を、後ろから歩道に沿って撮る",
      "frameHint": "左の緑の格子の欄干、右の灯りの付いた石の親柱",
      "difficulty": 2
    },
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "nakagawa-station-plaza--last-note",
    "spotId": "nakagawa-station-plaza",
    "kind": "mv",
    "title": "＝LOVE「ラストノートしか知らない」MV",
    "date": "2023-10-18",
    "songIds": [
      "last-note-shika-shiranai"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=C8WMX7dEH7Y",
    "timeSeconds": 146,
    "scene": "駅前のバス停と歩道橋の場面がある、とされる",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地調査3件が一致（公式の発表はない）。MV の 2:26 に中川歩道橋のガラスのドーム屋根が映ることを検証役が確かめた",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（ラストノートしか知らない）",
        "url": "https://miruwz7.blog.jp/archives/22133777.html"
      },
      {
        "label": "ファンの聖地巡礼記 その35",
        "url": "https://ameblo.jp/hayabusa1043/entry-12827051163.html"
      },
      {
        "label": "おしたび「中川駅前みんなの広場」",
        "url": "https://oshitabi.net/spots/umotGAN11RolTCSbRXAt"
      }
    ],
    "sceneTitle": "ガラス屋根の歩道橋の場面",
    "recreate": {
      "timeOfDay": "night",
      "standHint": "歩道橋のガラスのドーム屋根の下で、少し見上げて撮る（通る人の妨げにならないよう短い時間で）",
      "frameHint": "ドーム屋根の鉄骨、輪になった梁の小さなアーチ形の飾り、照明",
      "difficulty": 1
    },
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "ariake-kita-ryokudo-park--last-note-jacket",
    "spotId": "ariake-kita-ryokudo-park",
    "kind": "ad",
    "title": "＝LOVE 15th シングル「ラストノートしか知らない」ジャケット写真",
    "date": "2023-11-29",
    "songIds": [
      "last-note-shika-shiranai"
    ],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "ジャケット写真・アーティスト写真を撮った場所とされる",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンの調査3件以上が一致（公式の発表はない）",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（アー写・ジャケ写）",
        "url": "https://miruwz7.blog.jp/archives/22134428.html"
      },
      {
        "label": "ファンの聖地巡礼記 その35",
        "url": "https://ameblo.jp/hayabusa1043/entry-12827051163.html"
      },
      {
        "label": "おしたび「有明北緑道公園」",
        "url": "https://oshitabi.net/spots/e7VKsjxjs5kCKl1Z9ezv"
      }
    ],
    "sceneTitle": "ジャケット写真の撮影",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "toyosu-gururi-park--drive-date-tonai",
    "spotId": "toyosu-gururi-park",
    "kind": "mv",
    "title": "＝LOVE「ドライブ デート 都内」MV",
    "date": "2023-11-23",
    "songIds": [
      "drive-date-tonai"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=Y3aRUM8ebKE",
    "timeSeconds": null,
    "scene": "冒頭のレインボーブリッジのあとの、水辺の公園の場面がある、とされる",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地調査2件が一致（ロケ地ブログは画面5枚ぶん、聖地巡礼記は「と思われる」）。前回は C（ファン1件）だったが、聖地巡礼記その36で2件目を確認",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（ドライブ デート 都内）",
        "url": "https://miruwz7.blog.jp/archives/22612563.html"
      },
      {
        "label": "ファンの聖地巡礼記 その36",
        "url": "https://ameblo.jp/hayabusa1043/entry-12830382345.html"
      }
    ],
    "sceneTitle": "水辺の公園の場面",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "okonomimura-hiroshima--okaeri-hanadayori",
    "spotId": "okonomimura-hiroshima",
    "kind": "mv",
    "title": "＝LOVE 山本杏奈「おかえり、花便り」MV",
    "date": "2023-03-27",
    "songIds": [
      "okaeri-hanadayori"
    ],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=3qUaLsDj__M",
    "timeSeconds": 20,
    "scene": "ビルの入口の「お好み村」の看板を見上げる、広島の街の場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "MV の 0:20 に「お好み村」の看板が映る（検証役が公式の MV で確認）。公式の撮影地の発表は無い（説明欄は「地元の広島県で撮影」まで）",
    "sources": [
      {
        "label": "＝LOVE 公式 YouTube「おかえり、花便り」MV（説明欄：地元の広島県で撮影）",
        "url": "https://www.youtube.com/watch?v=3qUaLsDj__M"
      }
    ],
    "sceneTitle": "「お好み村」の看板",
    "recreate": {
      "timeOfDay": "day",
      "standHint": "ビルの入口の下から看板を見上げて撮る",
      "frameHint": "「お好み村」の大きな看板とビルの外壁、空",
      "difficulty": 1
    },
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "tokyo-disneysea--best-artist-2026",
    "spotId": "tokyo-disneysea",
    "kind": "tv",
    "title": "ベストアーティスト 2026（日本テレビ系）東京ディズニーシー 25 周年特別企画",
    "date": "2026-11-28",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "東京ディズニーシー 25 周年の特別企画で、映画『アナと雪の女王』の「雪だるまつくろう」を歌う（生放送の 20 時台）。放送の画面では、アナと雪の女王のエリアのそりの前で歌っている",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトの出演情報（曲名と特別企画）と、東京ディズニーリゾート PR の公式 X（東京ディズニーシーでのパフォーマンス）。エリアの名前は公式の文に無い",
    "sources": [
      {
        "label": "東京ディズニーリゾートPR 公式 X（2026-11-27：ベストアーティスト2026 は東京ディズニーシーで一夜限りのパフォーマンス、25周年の特別企画は20時台）",
        "url": "https://x.com/TDR_PR/status/2126119204952912342"
      },
      {
        "label": "＝LOVE 公式サイト「【出演情報】日本テレビ系『ベストアーティスト 2026』」（20時台に東京ディズニーシー 25 周年特別企画で『雪だるまつくろう』）",
        "url": "https://equal-love.jp/news/detail/12486"
      },
      {
        "label": "MANTANWEB（ベストアーティスト2026 第2部のタイムテーブル：東京ディズニーシー特別企画の出演者と曲名）",
        "url": "https://mantan-web.jp/article/20261128dog00m200020000a.html"
      },
      {
        "label": "＝LOVE 公式TikTok（2026-11-28）：ベストアーティスト2026 出演のお礼（説明文に場所の名前は無い）",
        "url": "https://www.tiktok.com/@equal_love_12/video/7713197530028313864",
        "kind": "official"
      }
    ],
    "sceneTitle": "25周年の特別企画で歌う",
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://www.tiktok.com/@equal_love_12/video/7713197530028313864",
      "author": "＝LOVE 公式TikTok",
      "postedAt": "2026-11-28",
      "platform": "tiktok",
      "accessible": true
    },
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "appearanceId": "nihon-univ-cst-funabashi-campus--koibito-ijou-suki-miman",
    "spotId": "nihon-univ-cst-funabashi-campus",
    "kind": "mv",
    "title": "＝LOVE「恋人以上、好き未満」MV",
    "date": "2025-01-28",
    "songIds": [
      "koibito-ijou-suki-miman"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=p-jc9qMpBb4",
    "timeSeconds": null,
    "scene": "大学のキャンパスを舞台にした場面（大学の構内のため場所の細部は出さない）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "日本大学理工学部の公式 X（2025-02-14）が「ロケ地として撮影協力」と投稿。MV の説明欄の Special thanks にも大学名。キャンパスが船橋であることは、同じシングルの「超特急逃走中」の大学の投稿と、ファンのロケ地調査による",
    "sources": [
      {
        "label": "日本大学理工学部 公式 X（2025-02-14）",
        "url": "https://x.com/NihonUniv_CST/status/1890242098500366806"
      },
      {
        "label": "＝LOVE 公式 YouTube「恋人以上、好き未満」（説明欄）",
        "url": "https://www.youtube.com/watch?v=p-jc9qMpBb4"
      }
    ],
    "sceneTitle": "キャンパスでの場面",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "appearanceId": "nihon-univ-cst-funabashi-campus--chotokkyu-tousouchu",
    "spotId": "nihon-univ-cst-funabashi-campus",
    "kind": "mv",
    "title": "＝LOVE「超特急逃走中」MV",
    "date": "2025-02-27",
    "songIds": [
      "chotokkyu-tousouchu"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=d20dEAtbL08",
    "timeSeconds": null,
    "scene": "キャンパスの中を逃げ回る場面（大学の構内のため場所の細部は出さない）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "日本大学理工学部の公式 X（2025-02-28）が「船橋キャンパスが撮影協力」と投稿。MV の説明欄の Special thanks にも大学名",
    "sources": [
      {
        "label": "日本大学理工学部 公式 X（2025-02-28）",
        "url": "https://x.com/NihonUniv_CST/status/1895310748022427863"
      },
      {
        "label": "＝LOVE 公式 YouTube「超特急逃走中」（説明欄）",
        "url": "https://www.youtube.com/watch?v=d20dEAtbL08"
      }
    ],
    "sceneTitle": "キャンパスを逃げ回る場面",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "appearanceId": "koei-veritas-school--kimi-no-dai-3-button",
    "spotId": "koei-veritas-school",
    "kind": "mv",
    "title": "＝LOVE「君の第3ボタン」MV",
    "date": "2024-03-05",
    "songIds": [
      "kimi-no-dai-3-button"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=xmo-UbsUZE4",
    "timeSeconds": null,
    "scene": "卒業式の日の学校を舞台にした MV（学校によると、全編を校内で撮影）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "学校の公式ブログ（2024-04-05）が MV 撮影への協力と、使った場所・全編を校内で撮ったことを書いている",
    "sources": [
      {
        "label": "光英VERITAS中学校・高等学校 公式ブログ（2024-04-05）",
        "url": "https://www.veritas.ed.jp/blog/2024/04/post-329.html"
      }
    ],
    "sceneTitle": "卒業式の日の学校",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "appearanceId": "kait-hiroba--kono-sora-ga-trigger",
    "spotId": "kait-hiroba",
    "kind": "mv",
    "title": "＝LOVE「この空がトリガー」MV",
    "date": "2023-01-27",
    "songIds": [
      "kono-sora-ga-trigger"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=20QJax8CwQo",
    "timeSeconds": null,
    "scene": "大学の広場でのダンスの場面（説明欄の Location cooperation による。どの場面かは公式の文に無い）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "MV の説明欄に「Location cooperation：神奈川工科大学 KAIT広場」",
    "sources": [
      {
        "label": "＝LOVE 公式 YouTube「この空がトリガー」（説明欄）",
        "url": "https://www.youtube.com/watch?v=20QJax8CwQo"
      }
    ],
    "sceneTitle": "大学の広場でのダンス",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "appearanceId": "king-seimen-oji--ramen-walker-tv2-242",
    "spotId": "king-seimen-oji",
    "kind": "tv",
    "title": "ラーメンWalkerTV2 第242回「キング製麺」（CS フジテレビ）",
    "date": null,
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "番組に初めて出演した回で、スペシャルゲストとして店を訪れる（2019 年 9 月ごろの放送。正確な放送日は確かめていない）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "ラーメンWalker 公式の番組ページに、王子の「キング製麺」の回のスペシャルゲストとして大谷映美里",
    "sources": [
      {
        "label": "ラーメンWalker 公式（ラーメンWalkerTV2 第242回）",
        "url": "https://ramen.walkerplus.com/tv/242"
      }
    ],
    "sceneTitle": "番組でラーメンを味わう",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "appearanceId": "ramen-maikagura-chitosefunabashi--ramen-wo-taberu-5",
    "spotId": "ramen-maikagura-chitosefunabashi",
    "kind": "tv",
    "title": "ラーメンを食べる。#5 らーめん MAIKAGURA（BS-TBS）",
    "date": "2024-01-03",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "店の一日に密着した最後に、出来たての一杯を黙々と味わう",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "BS-TBS の番組公式ページの放送一覧に店名と大谷映美里",
    "sources": [
      {
        "label": "BS-TBS「ラーメンを食べる。」公式ページ",
        "url": "https://bs.tbs.co.jp/entertainment/ramenwotaberu/"
      },
      {
        "label": "TV LIFE（2023-12-27 の放送告知）",
        "url": "https://www.tvlife.jp/variety/648667"
      }
    ],
    "sceneTitle": "密着の最後に一杯を味わう",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "appearanceId": "aeon-laketown--hirunandesu-2026-10-27",
    "spotId": "aeon-laketown",
    "kind": "tv",
    "title": "ヒルナンデス！（日本テレビ）ランキングだらけツアー in イオンレイクタウン",
    "date": "2026-10-27",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "大きなショッピングモールを、人気ランキングを頼りに食べ歩き・買い物して回るロケ（VTR 出演）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した店・場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "sources": [
      {
        "label": "日本テレビ「ヒルナンデス！」公式（10月27日の放送内容の題名）",
        "url": "https://www.ntv.co.jp/hirunan/articles/3081z8kacqtsppgk6ws9.html"
      },
      {
        "label": "＝LOVE 公式 X（2026-10-23：大谷映美里の VTR 出演の告知）",
        "url": "https://x.com/Equal_LOVE_12/status/2113496890788773915"
      },
      {
        "label": "大谷映美里 公式 X（2026-10-26：越谷でのロケ）",
        "url": "https://x.com/otani_emiri/status/2114587543018807802"
      },
      {
        "label": "＝LOVE 公式サイト（出演情報）",
        "url": "https://equal-love.jp/news/detail/12297"
      }
    ],
    "post": {
      "url": "https://x.com/otani_emiri/status/2114587543018807802",
      "author": "大谷映美里 公式X",
      "postedAt": "2026-10-26",
      "platform": "x",
      "accessible": true
    },
    "sceneTitle": "ランキングを頼りに食べ歩き",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "appearanceId": "universal-studios-japan--unihalo-webcm-2026",
    "spotId": "universal-studios-japan",
    "kind": "ad",
    "title": "ユニバーサル・スタジオ・ジャパン「ユニハロ」新 Web CM（キャンペーンソング「地獄の底でズッ友 feat.齋藤樹愛羅」）",
    "date": "2026-09-04",
    "songIds": [],
    "memberIds": [
      "saito-kiara"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "ハロウィーン・ホラー・ナイトの学生向けキャンペーン「ユニハロ」の Web CM に出演し、キャンペーンソングを歌う（CM の撮影場所は公式の文に無い）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイト・公式 X（2026-09-04）が新 Web CM への出演を告知。本人の X（同日）もキャンペーンソングを歌っていると投稿（X の埋め込み用の公開データで確認）",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（2026-09-04 の出演情報）",
        "url": "https://equal-love.jp/news/detail/11918"
      },
      {
        "label": "＝LOVE 公式 X（2026-09-04）",
        "url": "https://x.com/Equal_LOVE_12/status/2095815728612229450"
      },
      {
        "label": "齋藤樹愛羅 公式 X（2026-09-04）",
        "url": "https://x.com/saitou_kiara/status/2095802357347123678"
      }
    ],
    "sceneTitle": "ハロウィーンの Web CM",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "appearanceId": "miyajima-itsukushima--tabiran-tv-10",
    "spotId": "miyajima-itsukushima",
    "kind": "tv",
    "title": "広島ホームテレビ開局55周年特番「旅ランTV」#10 宮島編",
    "date": "2025-11-25",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "桟橋前から商店街を通って厳島神社まで走る。人力車・もみじ饅頭の手焼き体験・潮が引いたときの大鳥居の下など（放送は 11/25 深夜＝11/26 午前 0 時 15 分から）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "広島ホームテレビの発表（2025-11-18）に宮島編の行程と出演者。＝LOVE 公式サイトにも出演情報",
    "sources": [
      {
        "label": "@Press（広島ホームテレビ 2025-11-18）",
        "url": "https://www.atpress.ne.jp/news/2977476"
      },
      {
        "label": "＝LOVE 公式サイト（出演情報）",
        "url": "https://equal-love.jp/news/detail/10911"
      }
    ],
    "sceneTitle": "宮島を走る",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "appearanceId": "kokyo-run-course--tabiran-tv-10",
    "spotId": "kokyo-run-course",
    "kind": "tv",
    "title": "広島ホームテレビ開局55周年特番「旅ランTV」#10 東京編（皇居ラン）",
    "date": "2025-11-25",
    "songIds": [],
    "memberIds": [
      "takiwaki-shoko"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "皇居のランコース（約 5km）を走る。途中で＝LOVE の思い出の場所にも立ち寄る、とされる",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "広島ホームテレビの発表（2025-11-18）に「東京では皇居ランも」と瀧脇笙古の出演。＝LOVE 公式 X も瀧脇笙古の追加出演を告知",
    "sources": [
      {
        "label": "@Press（広島ホームテレビ 2025-11-18）",
        "url": "https://www.atpress.ne.jp/news/2977476"
      },
      {
        "label": "＝LOVE 公式 X（2025-11-18）",
        "url": "https://x.com/Equal_LOVE_12/status/1990615957484847200"
      }
    ],
    "sceneTitle": "皇居の周りを走る",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "appearanceId": "shuzenji-onsen--izu-no-tabi-chuhen",
    "spotId": "shuzenji-onsen",
    "kind": "tv",
    "title": "=LOVEの夏休み！伊豆の旅【中編】（CS TBSチャンネル1）",
    "date": "2020-08-30",
    "songIds": [],
    "memberIds": [
      "oba-hana",
      "otoshima-risa",
      "noguchi-iori"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "浴衣を借りて温泉街を散策し、修善寺で 3 人そろって同じ願いをする。射的・わさびの名物・滝の場面もある（店・滝の名前は公式の文に無い）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "TBS・MBS 公式オンラインストアの番組紹介に修善寺・温泉街。＝LOVE 公式サイトに中編のメンバーと放送日（2020-08-30）",
    "sources": [
      {
        "label": "アニまるっ！【特設】=LOVEの夏休み！伊豆の旅",
        "url": "https://animaru.jp/anmr/shop/prg/ikolove"
      },
      {
        "label": "＝LOVE 公式サイト（2020-07-17 のお知らせ）",
        "url": "https://equal-love.jp/news/detail/3093"
      }
    ],
    "sceneTitle": "浴衣で温泉街を散策",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "appearanceId": "brave-point-odaiba--hatsutaiken-challenge",
    "spotId": "brave-point-odaiba",
    "kind": "youtube",
    "title": "1st Album「全部、内緒。」Type B 特典映像「イコラブ初体験チャレンジ」ダイジェスト",
    "date": "2021-04-14",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=7mgKF3fSUBo",
    "timeSeconds": 31,
    "scene": "迷彩服でサバイバルゲームに挑戦する場面。壁のポスターに「…POINT」「サバゲー体験」の文字（本編は CD 特典の約 90 分の映像）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地まとめ 2 件が BRAVE POINT 台場店とする。0:31 のポスターの文字は自分で確認（店舗名の全部は読めない）。公式の発表は無い",
    "sources": [
      {
        "label": "＝LOVE 公式 YouTube（ダイジェスト）",
        "url": "https://www.youtube.com/watch?v=7mgKF3fSUBo"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（イコラブ初体験チャレンジ）",
        "url": "https://miruwz7.blog.jp/archives/25196527.html"
      }
    ],
    "sceneTitle": "サバイバルゲームに挑戦",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "appearanceId": "yomiuriland--hatsutaiken-challenge",
    "spotId": "yomiuriland",
    "kind": "youtube",
    "title": "1st Album「全部、内緒。」Type B 特典映像「イコラブ初体験チャレンジ」ダイジェスト",
    "date": "2021-04-14",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=7mgKF3fSUBo",
    "timeSeconds": 62,
    "scene": "夜のバンジージャンプの塔（下にサメの絵のプール）に挑む場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地まとめ 2 件がよみうりランドとする。1:02 ごろの夜のバンジーの塔と下のプールは自分で確認し、よみうりランドが都内で唯一の常設のバンジージャンプとされることと合う。公式の発表は無い",
    "sources": [
      {
        "label": "＝LOVE 公式 YouTube（ダイジェスト）",
        "url": "https://www.youtube.com/watch?v=7mgKF3fSUBo"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（イコラブ初体験チャレンジ）",
        "url": "https://miruwz7.blog.jp/archives/25196527.html"
      },
      {
        "label": "よみうりランド（報道発表 2024-12-17：二十歳の入園・観覧車・バンジージャンプ無料。バンジーの常設を確認）",
        "url": "https://yomiuriland.co.jp/news/wp-content/uploads/2024/12/release_241217.pdf"
      }
    ],
    "sceneTitle": "夜のバンジージャンプ",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "appearanceId": "hitachinaka-kaihin-railway-minato-line--hirunandesu-2026-02-10",
    "spotId": "hitachinaka-kaihin-railway-minato-line",
    "kind": "tv",
    "title": "ヒルナンデス！（日本テレビ）ローカル線ぶらり旅inひたちなか海浜鉄道（前半）",
    "date": "2026-02-10",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "勝田駅を出発し、湊線の駅で降りてご当地の名物を探す旅（マドンナとして出演。VTR）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した店・場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "sources": [
      {
        "label": "２月１０日（火）のヒルナンデス！は・・・ローカル線ぶらり旅inひたちなか海浜鉄道＆密着in CaSy（番組公式の放送内容に名前あり）",
        "url": "https://www.ntv.co.jp/hirunan/articles/3081d4xj26a1s1u0of4o.html",
        "kind": "tv"
      },
      {
        "label": "＝LOVE 公式サイト スケジュール（2026-02-10）",
        "url": "https://equal-love.jp/schedule/detail/11209"
      },
      {
        "label": "TVでた蔵（2026-02-10 の放送内容）",
        "url": "https://datazoo.jp/tv/%E3%83%92%E3%83%AB%E3%83%8A%E3%83%B3%E3%83%87%E3%82%B9%EF%BC%81/1847649"
      }
    ],
    "sceneTitle": "ローカル線で名物探し",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "appearanceId": "hitachinaka-kaihin-railway-minato-line--hirunandesu-2026-02-17",
    "spotId": "hitachinaka-kaihin-railway-minato-line",
    "kind": "tv",
    "title": "ヒルナンデス！（日本テレビ）ローカル線ぶらり旅inひたちなか海浜鉄道（後半）",
    "date": "2026-02-17",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "後半戦。海沿いの温泉が多い阿字ヶ浦駅を目指して名物を探す（VTR）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "日本テレビ「ヒルナンデス！」公式ページの紹介文に、マドンナは「ローカル線」2 度目の登場の＝LOVE の髙松瞳さん",
    "sources": [
      {
        "label": "日本テレビ「ヒルナンデス！」公式（2026-02-17 の放送内容）",
        "url": "https://www.ntv.co.jp/hirunan/articles/3081foa73y3fijntvt7k.html"
      },
      {
        "label": "＝LOVE 公式サイト スケジュール（2026-02-17）",
        "url": "https://equal-love.jp/schedule/detail/11211"
      }
    ],
    "sceneTitle": "阿字ヶ浦駅を目指す旅",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "appearanceId": "maxell-aqua-park-shinagawa--moshitale-2025",
    "spotId": "maxell-aqua-park-shinagawa",
    "kind": "tv",
    "title": "キッズが見てる！もしもタレントじゃなかったら #14 水族館の飼育員（TOKYO MX）",
    "date": "2025-07-06",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "水族館の飼育員の仕事（水槽の掃除・えさ作り・イルカとハンドサインでの交流）に一日挑戦する",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "本人の Instagram の施設へのお礼をスポーツ報知が報道。番組の公式 YouTube の予告と本人の X で番組の内容（水族館の飼育員）を確認",
    "sources": [
      {
        "label": "スポーツ報知（2025-07-07）",
        "url": "https://hochi.news/articles/20250706-OHT1T51143.html"
      },
      {
        "label": "番組公式 YouTube（第14回の予告）",
        "url": "https://www.youtube.com/watch?v=E-uHFzycoBY"
      }
    ],
    "post": {
      "url": null,
      "author": "大谷映美里 公式Instagram",
      "postedAt": null,
      "platform": "instagram",
      "accessible": false
    },
    "sceneTitle": "飼育員の仕事に挑戦",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "appearanceId": "universal-studios-japan--donani-2026-09-19",
    "spotId": "universal-studios-japan",
    "kind": "tv",
    "title": "土曜はナニする！？（関西テレビ・フジテレビ系）USJ ハロウィーン完全攻略SP",
    "date": "2026-09-19",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "ハロウィーンの時期のパークで、アトラクション・グッズ・限定グルメなどを紹介する特集（VTR 出演）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "関西テレビの番組公式ページ（2026-09-19）の出演者に髙松瞳（＝LOVE）、内容は USJ のハロウィーンの特集で、紹介した場所としてユニバーサル・スタジオ・ジャパンの住所。＝LOVE 公式スケジュールに髙松瞳の VTR 出演",
    "sources": [
      {
        "label": "関西テレビ「土曜はナニする！？」公式（2026-09-19 の放送）",
        "url": "https://www.ktv.jp/donani/260919.html"
      },
      {
        "label": "＝LOVE 公式サイト スケジュール（2026-09-19）",
        "url": "https://equal-love.jp/schedule/detail/11941"
      }
    ],
    "sceneTitle": "ハロウィーンの特集",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "appearanceId": "shinagawa-stellar-ball--takaramono-wa-green",
    "spotId": "shinagawa-stellar-ball",
    "kind": "mv",
    "title": "＝LOVE 諸橋沙夏「宝物はグリーン」MV",
    "date": "2023-12-02",
    "songIds": [
      "takaramono-wa-green"
    ],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=mxKcIpKgwP0",
    "timeSeconds": 90,
    "scene": "2023 年 9 月 14 日のソロコンサートの映像を中心にした MV。緑のペンライトで埋まった客席（1:30 ごろ）やステージ（3:20 ごろ）が映る",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "sources": [
      {
        "label": "＝LOVE 公式 YouTube「宝物はグリーン」（説明欄）",
        "url": "https://www.youtube.com/watch?v=mxKcIpKgwP0"
      },
      {
        "label": "＝LOVE 公式 NEWS（イコノイジョイ大感謝祭 開催決定：会場）",
        "url": "https://equal-love.jp/news/detail/7012"
      },
      {
        "label": "音楽ナタリー（2023-12-02：ソロコンサートで初披露した『宝物はグリーン』の MV 公開）",
        "url": "https://natalie.mu/music/news/551541"
      }
    ],
    "sceneTitle": "ソロコンサートの映像",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "appearanceId": "pacific-drive-in-shichirigahama--shokorisa-kamakura-2",
    "spotId": "pacific-drive-in-shichirigahama",
    "kind": "youtube",
    "title": "【自由】しょこりさ鎌倉旅！海沿いのカフェでひたすらおしゃべりしたよ【鎌倉旅#2】",
    "date": "2023-05-15",
    "songIds": [],
    "memberIds": [
      "otoshima-risa",
      "takiwaki-shoko"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=dX1BJYop8aQ",
    "timeSeconds": 200,
    "scene": "江ノ電で七里ヶ浜へ行き、海沿いのカフェに入って料理を食べながら 2 人で話す",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "動画の 3:20 ごろに「パシフィックドライブインさんへ入店」の字幕、その直前に店の看板（自分で再生して確認）",
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube「しょこりさ鎌倉旅#2」",
        "url": "https://www.youtube.com/watch?v=dX1BJYop8aQ"
      }
    ],
    "sceneTitle": "海沿いのカフェで食事",
    "evidenceKind": "on-screen",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "appearanceId": "tokyo-garden-theater--cdtv-festival-2023",
    "spotId": "tokyo-garden-theater",
    "kind": "event",
    "title": "CDTVライブ！ライブ！フェスティバル！2023（Day1）",
    "date": "2023-09-16",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "TBS の音楽番組の公開ライブに初出演し、「あの子コンプレックス」「青春“サブリミナル”」「＝LOVE」など 11 曲を歌った（CS で 2023-10-28 に放送）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "レーベルの発表（PR TIMES）に会場・日付・曲目",
    "sources": [
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ 2023-09-17）",
        "url": "https://prtimes.jp/main/html/rd/p/000003888.000013546.html"
      },
      {
        "label": "＝LOVE 公式サイト（放送の出演情報）",
        "url": "https://equal-love.jp/news/detail/7381"
      }
    ],
    "sceneTitle": "公開ライブに初出演",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "appearanceId": "nhk-hall--venue101-extra-2026",
    "spotId": "nhk-hall",
    "kind": "event",
    "title": "NHK「Venue101 EXTRA」公開収録",
    "date": "2026-06-27",
    "songIds": [
      "gekiyaku-chudoku"
    ],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "NHK の音楽番組の公開収録に出演し、新曲「劇薬中毒」を歌う（2026-07-04 放送）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトの告知に会場（NHKホール）・日時・披露曲",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（2026-05-25）",
        "url": "https://equal-love.jp/news/detail/11517"
      }
    ],
    "sceneTitle": "公開収録で新曲を披露",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "appearanceId": "nhk-hall--ragazze-2020",
    "spotId": "nhk-hall",
    "kind": "tv",
    "title": "RAGAZZE！～少女たちよ！～（NHK総合・BSプレミアム）",
    "date": "2020-03-28",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "ガールズグループが集まる NHK の音楽番組で、NHKホールのステージで「ズルいよ ズルいね」「手遅れcaution」を歌う",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトの出演情報（番組・放送日）と、Billboard JAPAN の記事（NHKホールでのステージ・曲目）",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（2020-02-29 の出演情報）",
        "url": "https://equal-love.jp/news/detail/2706"
      },
      {
        "label": "Billboard JAPAN（2020-03-27）",
        "url": "https://www.billboard-japan.com/d_news/detail/86411/2"
      }
    ],
    "sceneTitle": "音楽番組のステージ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "appearanceId": "hiroshima-international-conference-center--inochi-no-uta-fes-2025",
    "spotId": "hiroshima-international-conference-center",
    "kind": "event",
    "title": "いのちのうたフェス２０２５ 平和がいいに決まっている！（NHK 公開収録）",
    "date": "2025-07-18",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "NHK 広島の音楽特番の公開収録に出演（2025-08-01 に中国地方で、のちに全国でも放送）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトの告知に会場・公開収録の日付",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（2025-05-22）",
        "url": "https://equal-love.jp/news/detail/9968"
      }
    ],
    "sceneTitle": "音楽特番の公開収録",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "appearanceId": "yokohama-arena--jam-expo-2019",
    "spotId": "yokohama-arena",
    "kind": "event",
    "title": "@JAM EXPO 2019（DAY2）",
    "date": "2019-08-25",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "アイドルフェスのストロベリーステージに出演（CS 日テレプラスで 2019-10-19 に放送）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのお知らせに「8/25 横浜アリーナにて開催『@JAM EXPO 2019』」に出演したとある",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（2019-10-18 の出演情報）",
        "url": "https://equal-love.jp/news/detail/2248"
      }
    ],
    "sceneTitle": "アイドルフェスに出演",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "appearanceId": "roppongi-hills--summer-station-2019",
    "spotId": "roppongi-hills",
    "kind": "event",
    "title": "テレビ朝日・六本木ヒルズ夏祭り SUMMER STATION 音楽LIVE",
    "date": "2019-08-10",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "六本木ヒルズアリーナ（SUMMER STATION LIVE アリーナ）での＝LOVE のステージ（CS テレビ朝日で 2019-10-19 に放送）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式スケジュールに場所「SUMMER STATION LIVE アリーナ（六本木ヒルズアリーナ）」と出演日",
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（2019-08-10）",
        "url": "https://equal-love.jp/schedule/detail/1825"
      },
      {
        "label": "＝LOVE 公式サイト（2019-09-10：放送の出演情報）",
        "url": "https://equal-love.jp/news/detail/2071"
      }
    ],
    "sceneTitle": "夏祭りのステージ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "appearanceId": "edion-peace-wing-hiroshima--tabiran-tv-7",
    "spotId": "edion-peace-wing-hiroshima",
    "kind": "tv",
    "title": "旅ランTV 第7弾 広島市編（広島ホームテレビ）",
    "date": "2024-05-27",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "広島市の中心を走る回で、新しいサッカースタジアムの周りを走る（放送は 5/27 深夜＝5/28 午前 0 時 55 分から）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "広島ホームテレビの発表と局の公式 X にスタジアムの名前と山本杏奈の出演",
    "sources": [
      {
        "label": "NEWSCAST（広島ホームテレビ 2024-05-20）",
        "url": "https://newscast.jp/news/3112543"
      },
      {
        "label": "広島ホームテレビ 公式 X（2024-05-27）",
        "url": "https://x.com/HOMETV_PR/status/1795107703716450587"
      }
    ],
    "sceneTitle": "スタジアムの周りを走る",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "appearanceId": "mazda-stadium--tabiran-tv-7",
    "spotId": "mazda-stadium",
    "kind": "tv",
    "title": "旅ランTV 第7弾 広島市編（広島ホームテレビ）",
    "date": "2024-05-27",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "広島市の中心を走る回で、マツダスタジアムの周りも走る",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "広島ホームテレビの発表と局の公式 X に「マツダスタジアム周辺」と山本杏奈の出演",
    "sources": [
      {
        "label": "NEWSCAST（広島ホームテレビ 2024-05-20）",
        "url": "https://newscast.jp/news/3112543"
      },
      {
        "label": "広島ホームテレビ 公式 X（2024-05-27）",
        "url": "https://x.com/HOMETV_PR/status/1795107703716450587"
      }
    ],
    "sceneTitle": "スタジアムの周りを走る",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "appearanceId": "es-con-field-hokkaido--hokkaido-live-field-2024",
    "spotId": "es-con-field-hokkaido",
    "kind": "event",
    "title": "HOKKAIDO LIVE FIELD（エスコンフィールドHOKKAIDO）",
    "date": "2024-11-23",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "球場で開かれた音楽とトークのライブに出演し、8 曲を歌った",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトの出演情報に会場・日時。主催の球場側の開催レポート（PR TIMES）にも＝LOVE の出演",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（2024-10-18：HOKKAIDO LIVE FIELD 出演決定）",
        "url": "https://equal-love.jp/news/detail/9053"
      },
      {
        "label": "PR TIMES（開催レポート：エスコンフィールドHOKKAIDO の HOKKAIDO LIVE FIELD）",
        "url": "https://prtimes.jp/main/html/rd/p/000000292.000079562.html"
      }
    ],
    "sceneTitle": "球場のライブに出演",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "appearanceId": "gotemba-shimin-kaikan--heroines",
    "spotId": "gotemba-shimin-kaikan",
    "kind": "mv",
    "title": "＝LOVE「ヒロインズ」MV",
    "date": "2023-07-08",
    "songIds": [
      "heroines"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=B2teLF9l4aI",
    "timeSeconds": null,
    "scene": "撮影に使われた施設（市の撮影実績による）。会館の中のどの場面かは、市の一覧にも書かれておらず分かっていない",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "御殿場市フィルムコミッションのロケ支援実績（2023年度）に MV と会館の名前（市の公式ページの本文で確認）。場面の対応は書かれていない",
    "sources": [
      {
        "label": "御殿場市フィルムコミッション ロケ支援実績（2023年度：MV「ヒロインズ」(=LOVE) 撮影地：加藤学園御殿場キャンパス、御殿場市民会館）",
        "url": "https://www.city.gotemba.lg.jp/appeal/appeal-1/53.html"
      },
      {
        "label": "＝LOVE 公式 YouTube「ヒロインズ」MV",
        "url": "https://www.youtube.com/watch?v=B2teLF9l4aI"
      }
    ],
    "sceneTitle": "撮影に使われた会館",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "appearanceId": "kato-gakuen-gotemba-campus--heroines",
    "spotId": "kato-gakuen-gotemba-campus",
    "kind": "mv",
    "title": "＝LOVE「ヒロインズ」MV",
    "date": "2023-07-08",
    "songIds": [
      "heroines"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=B2teLF9l4aI",
    "timeSeconds": null,
    "scene": "撮影に使われた学校（市の撮影実績による。学校の敷地のため場所の細部は出さない）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "御殿場市フィルムコミッションのロケ支援実績（2023年度）に MV と学校の名前（市の公式ページの本文で確認）",
    "sources": [
      {
        "label": "御殿場市フィルムコミッション ロケ支援実績（2023年度：MV「ヒロインズ」(=LOVE) 撮影地：加藤学園御殿場キャンパス、御殿場市民会館）",
        "url": "https://www.city.gotemba.lg.jp/appeal/appeal-1/53.html"
      },
      {
        "label": "＝LOVE 公式 YouTube「ヒロインズ」MV",
        "url": "https://www.youtube.com/watch?v=B2teLF9l4aI"
      }
    ],
    "sceneTitle": "学校での場面",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "appearanceId": "pier2-art-center--megaport-2018",
    "spotId": "pier2-art-center",
    "kind": "live",
    "title": "大港開唱 Megaport Festival 2018（＝LOVE 初の海外のステージ）",
    "date": "2018-03-24",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/446",
    "timeSeconds": null,
    "scene": "台湾・高雄の音楽フェス「大港開唱」に出演（11:40〜12:20、「海龍王」ステージ）。＝LOVE の初めての海外での公演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 SCHEDULE・NEWS、高雄市政府文化局の案内（出演者に =LOVE(JP)）、台湾の報道",
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE「メガポートフェス」",
        "url": "https://equal-love.jp/schedule/detail/446"
      },
      {
        "label": "高雄市政府文化局「2018大港開唱」",
        "url": "https://khcc.kcg.gov.tw/rwd_home03.aspx?ID=%246102&IDK=2&EXEC=D&DATA=743"
      },
      {
        "label": "KEEDAN 起點搜查線（2018 MEGAPORT 日本勢の特集）",
        "url": "https://keedan.com/track/2018/03/21/2018-megaport-japanese-special/"
      },
      {
        "label": "中國時報（2018-02-25：大港開唱に招かれた）",
        "url": "https://www.chinatimes.com/realtimenews/20180225000598-260507"
      }
    ],
    "sceneTitle": "初めての海外のフェス",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "appearanceId": "syntrend-creative-park--taipei-special-live-2018",
    "spotId": "syntrend-creative-park",
    "kind": "live",
    "title": "＝LOVE×#きっと君だ！presents =LOVEスペシャルライブ in 台湾",
    "date": "2018-03-25",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/443",
    "timeSeconds": null,
    "scene": "海外で初めての単独ライブ（開演18:00）。公式のレポートでは、アンコールまで70分・物販でのお渡し会・ハイタッチでのお見送り",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 SCHEDULE・NEWS に日時と会場。公式 X のレポート（埋め込み用の公開ページで本文を確認）。ABEMA TIMES は 350 人を動員と報道",
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE「=LOVEスペシャルライブ in 台湾」",
        "url": "https://equal-love.jp/schedule/detail/443"
      },
      {
        "label": "＝LOVE 公式X「3月25日台湾レポート」",
        "url": "https://x.com/Equal_LOVE_12/status/977888736338833409"
      },
      {
        "label": "ABEMA TIMES（海外初の単独ライブを FRESH! で放送）",
        "url": "https://times.abema.tv/articles/-/4046601"
      }
    ],
    "sceneTitle": "海外で初めての単独ライブ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "appearanceId": "taipei-101--dingxian-dinner-2018",
    "spotId": "taipei-101",
    "kind": "sns",
    "title": "＝LOVE 公式X「3月24日台湾レポート」（台北101 の86階で夕食）",
    "date": "2018-03-24",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://x.com/Equal_LOVE_12/status/977548342841393152",
    "timeSeconds": null,
    "scene": "台湾遠征の2日目、高雄のフェスのあとの夜に、メンバー全員で86階の台湾料理店「頂鮮101」で夕食。夜景を見ながら食事をした（店は2021年末に閉店）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 X の投稿の本文（埋め込み用の公開データで確認）と、大場花菜の公式ブログ「高級なイコラブ」（台湾2日目の夜ご飯）",
    "sources": [
      {
        "label": "＝LOVE 公式X「3月24日台湾レポート」（2018-03-24）",
        "url": "https://x.com/Equal_LOVE_12/status/977548342841393152"
      },
      {
        "label": "大場花菜 公式ブログ「高級なイコラブ」（2018-03-28）",
        "url": "https://ameblo.jp/equal-oba/entry-12363843491.html"
      }
    ],
    "post": {
      "url": "https://x.com/Equal_LOVE_12/status/977548342841393152",
      "author": "＝LOVE 公式X",
      "postedAt": "2018-03-24",
      "platform": "x",
      "accessible": true
    },
    "sceneTitle": "86階の夜景と夕食",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "appearanceId": "paris-nord-villepinte--japan-expo-2018",
    "spotId": "paris-nord-villepinte",
    "kind": "event",
    "title": "JAPAN EXPO 2018（サイン会・ライブ）",
    "date": "2018-07-06",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/758",
    "timeSeconds": null,
    "scene": "7月6日にサイン会（スミレステージ）とライブ（イチゴステージ）、7月7日にライブ（カラスステージ）。ヨーロッパで初めての公演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS に日時・ステージ・会場。主催者の出演者ページ（保存版）も同じ日時。モデルプレスは台湾に続く2度目の海外ライブ・ヨーロッパ初と報道",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS「【フランス】JAPAN EXPO 2018 出演情報決定」",
        "url": "https://equal-love.jp/news/detail/758"
      },
      {
        "label": "Japan Expo 公式 出演者ページ =LOVE（Wayback Machine の保存版）",
        "url": "https://web.archive.org/web/20191206233448/https://www.japan-expo-paris.com/en/invites/love_915.htm"
      },
      {
        "label": "モデルプレス（2018-07-09：ヨーロッパ初パフォーマンス）",
        "url": "https://mdpr.jp/music/detail/1778489"
      },
      {
        "label": "Bonjour Idol（Japan Expo 2018 の写真レポート）",
        "url": "https://www.bonjouridol.com/articles/180705-08-je2018-report"
      }
    ],
    "sceneTitle": "ヨーロッパで初めてのステージ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "appearanceId": "eiffel-tower--france-trip-2018",
    "spotId": "eiffel-tower",
    "kind": "sns",
    "title": "大場花菜 公式ブログ「フランスに現る！！」（フランス遠征でエッフェル塔へ）",
    "date": "2018-07",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://ameblo.jp/equal-oba/entry-12389864756.html",
    "timeSeconds": null,
    "scene": "フランス遠征の2日目（2018年7月）に、メンバーで最初に向かった場所。諸橋沙夏が塔を抱き寄せるようなポーズで写った（何日かは本人のブログに書かれていない）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "本人の公式ブログで場所の名前を確認。記事に日付は無い。出発の記事（2018-07-04）と JAPAN EXPO（7/6・7/7）の流れから 2018年7月の遠征中と分かる（日にちは書かれていないので月までにした）",
    "sources": [
      {
        "label": "大場花菜 公式ブログ「フランスに現る！！」（2018-07-10）",
        "url": "https://ameblo.jp/equal-oba/entry-12389864756.html"
      },
      {
        "label": "大場花菜 公式ブログ「飛ぶぞ！おフランス！」（2018-07-04、出発の日）",
        "url": "https://ameblo.jp/equal-oba/entry-12388519205.html"
      }
    ],
    "post": {
      "url": "https://ameblo.jp/equal-oba/entry-12389864756.html",
      "author": "大場花菜 公式ブログ",
      "postedAt": "2018-07-10",
      "platform": "blog",
      "accessible": true
    },
    "sceneTitle": "遠征の2日目にエッフェル塔へ",
    "evidenceKind": "member-post",
    "datePrecision": "month",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "appearanceId": "paris-city--seine-2018",
    "spotId": "paris-city",
    "kind": "sns",
    "title": "大場花菜 公式ブログ（セーヌ川沿いの撮影・ディナークルーズ）",
    "date": "2018-07",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://ameblo.jp/equal-oba/entry-12390133395.html",
    "timeSeconds": null,
    "scene": "エッフェル塔へ行った日（2018年7月）に、セーヌ川沿いで写真の撮影をし、撮影のあとは船でセーヌ川を一周するディナークルーズ（どの河岸・どの船か、何日かはブログに書かれていない）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "本人の公式ブログ 2 本（2018-07-10・07-11）で確認。エッフェル塔と同じ日の出来事。記事に日付は無いので月まで（2018年7月）",
    "sources": [
      {
        "label": "大場花菜 公式ブログ「フランスに現る！！」（2018-07-10）",
        "url": "https://ameblo.jp/equal-oba/entry-12389864756.html"
      },
      {
        "label": "大場花菜 公式ブログ「セーヌ川専属カメラマン」（2018-07-11）",
        "url": "https://ameblo.jp/equal-oba/entry-12390133395.html"
      }
    ],
    "post": {
      "url": "https://ameblo.jp/equal-oba/entry-12390133395.html",
      "author": "大場花菜 公式ブログ",
      "postedAt": "2018-07-11",
      "platform": "blog",
      "accessible": true
    },
    "sceneTitle": "セーヌ川のディナークルーズ",
    "evidenceKind": "member-post",
    "datePrecision": "month",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "appearanceId": "shanghai-cross-border-procurement-center--c3-2019",
    "spotId": "shanghai-cross-border-procurement-center",
    "kind": "event",
    "title": "C3 in Shanghai 2019「=LOVE」スペシャルステージ",
    "date": "2019-04-05",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/1506",
    "timeSeconds": null,
    "scene": "上海のアニメ・ゲームのイベントで、13:00 から ＝LOVE のスペシャルステージ。メンバーにとって初めての中国大陸での公演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS・SCHEDULE に日時と会場。上海の地域情報サイトに C3 の日程・会場、中国の取材記事に初めての中国大陸",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS「【出演情報】C3 in Shanghai 2019「=LOVE」スペシャルステージ」",
        "url": "https://equal-love.jp/news/detail/1506"
      },
      {
        "label": "上海本地宝（2019：C3 の日本のステージの案内）",
        "url": "https://m.sh.bendibao.com/tour/203963.html"
      },
      {
        "label": "贯通日本（178.com の転載、2019-04-24：上海 C3 での ＝LOVE の取材）",
        "url": "https://dm.kantsuu.com/201904/20190424161330_746299.shtml"
      }
    ],
    "sceneTitle": "初めての中国大陸のステージ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "appearanceId": "shanghai-disney-resort--c3-trip-2019",
    "spotId": "shanghai-disney-resort",
    "kind": "magazine",
    "title": "上海 C3 での取材（179動漫／贯通日本、2019-04-24）",
    "date": null,
    "songIds": [],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://dm.kantsuu.com/201904/20190424161330_746299.shtml",
    "timeSeconds": null,
    "scene": "上海での公演の取材で、諸橋沙夏が「昨日みんなでディズニーへ行った。時間は少なかったけれど楽しかった」という趣旨を話した",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "中国の取材記事の本文（中国語）で発言を確認。行った日は「取材の前日」としか分からない",
    "sources": [
      {
        "label": "贯通日本（178.com の転載、2019-04-24）",
        "url": "https://dm.kantsuu.com/201904/20190424161330_746299.shtml"
      }
    ],
    "sceneTitle": "上海の公演の合間にディズニーへ",
    "evidenceKind": "interview",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "appearanceId": "george-r-brown-convention-center--anime-matsuri-2024",
    "spotId": "george-r-brown-convention-center",
    "kind": "live",
    "title": "Anime Matsuri 2024（北米で初めての公演）",
    "date": "2024-08-10",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/8341",
    "timeSeconds": null,
    "scene": "8月10日の夜（現地時間 21:00〜）のライブ。前日の8月9日にはファンパネル・サイン会・撮影会",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS・SCHEDULE、現地の報道（FOX 26 Houston）、日本の報道（Billboard JAPAN・THE FIRST TIMES・Pop'n'Roll・BUBKA）",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS「Anime Matsuri 2024 に ＝LOVE出演決定！」",
        "url": "https://equal-love.jp/news/detail/8341"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE「Anime Matsuri 2024」特典会（8/9）",
        "url": "https://equal-love.jp/schedule/detail/8342"
      },
      {
        "label": "Billboard JAPAN（2024-08-12）",
        "url": "https://www.billboard-japan.com/d_news/detail/140510"
      },
      {
        "label": "BUBKA Web（現地の詳細リポート）",
        "url": "https://www.idol-culture.jp/geinou/135614/"
      }
    ],
    "sceneTitle": "北米で初めてのライブ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "appearanceId": "george-r-brown-convention-center--houston-tokuten",
    "spotId": "george-r-brown-convention-center",
    "kind": "youtube",
    "title": "18th Single 特典映像『イコラブ社員旅行 in ヒューストン』ダイジェスト",
    "date": "2025-02-26",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=eSUqX-h2gCU",
    "timeSeconds": null,
    "scene": "Type C は Anime Matsuri のライブに密着、Type B はイベントの様子を収録（公式の説明欄）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 YouTube の説明欄（日付はダイジェストの公開日）",
    "sources": [
      {
        "label": "＝LOVE 公式 YouTube『イコラブ社員旅行 in ヒューストン』ダイジェスト",
        "url": "https://www.youtube.com/watch?v=eSUqX-h2gCU"
      },
      {
        "label": "＝LOVE 公式 NEWS（18th シングル収録内容：特典映像『イコラブ社員旅行 in ヒューストン』）",
        "url": "https://equal-love.jp/news/detail/9668"
      }
    ],
    "sceneTitle": "特典映像のライブ密着",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "appearanceId": "space-center-houston--houston-tokuten",
    "spotId": "space-center-houston",
    "kind": "youtube",
    "title": "18th Single 特典映像『イコラブ社員旅行 in ヒューストン』ダイジェスト",
    "date": "2025-02-26",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=eSUqX-h2gCU",
    "timeSeconds": 40,
    "scene": "「NASAジョンソン宇宙センターへ行ったり」の字幕とともに、メンバーが入口の前に並ぶ。屋内の展示を見学する場面もある",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式のダイジェストの字幕。0:40 ごろの入口（NASA の印・「Back to the Moon」の看板）は再生バーの見本画像で確認",
    "sources": [
      {
        "label": "＝LOVE 公式 YouTube『イコラブ社員旅行 in ヒューストン』ダイジェスト",
        "url": "https://www.youtube.com/watch?v=eSUqX-h2gCU"
      }
    ],
    "sceneTitle": "宇宙センターの入口に並ぶ",
    "recreate": {
      "timeOfDay": "day",
      "standHint": "入口の前に横一列に並ぶ",
      "frameHint": "NASA の印と「Back to the Moon」の看板（看板は変わることがある）",
      "difficulty": 2
    },
    "evidenceKind": "on-screen",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "appearanceId": "space-center-houston--oba-x-2024",
    "spotId": "space-center-houston",
    "kind": "sns",
    "title": "大場花菜 公式X「NASAでラブロケしたよ」",
    "date": "2024-08-15",
    "songIds": [],
    "memberIds": [
      "oba-hana"
    ],
    "liveId": null,
    "url": "https://x.com/hana_oba/status/1824065716905271417",
    "timeSeconds": null,
    "scene": "横たえたサターンV ロケットの屋内展示の前などで撮った写真。瀧脇笙古・諸橋沙夏も Instagram に「NASA」と投稿",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "投稿の本文（埋め込み用の公開ページ）と写真のサターンV の展示を確認。瀧脇笙古・諸橋沙夏の Instagram の本文も確認",
    "sources": [
      {
        "label": "大場花菜 公式X（2024-08-15）",
        "url": "https://x.com/hana_oba/status/1824065716905271417"
      },
      {
        "label": "瀧脇笙古 公式Instagram「NASA」（2024-08-24）",
        "url": "https://www.instagram.com/p/C_DUmWmvlKv/"
      },
      {
        "label": "諸橋沙夏 公式Instagram「NASA！！！！！」（2024-08-23）",
        "url": "https://www.instagram.com/p/C_A2KUhvdFY/"
      }
    ],
    "post": {
      "url": "https://x.com/hana_oba/status/1824065716905271417",
      "author": "大場花菜 公式X",
      "postedAt": "2024-08-15",
      "platform": "x",
      "accessible": true
    },
    "sceneTitle": "サターンV の前で",
    "evidenceKind": "member-post",
    "posts": [
      {
        "url": "https://www.instagram.com/p/C_DUmWmvlKv/",
        "author": "瀧脇笙古 公式Instagram",
        "postedAt": "2024-08-24",
        "platform": "instagram",
        "accessible": true
      },
      {
        "url": "https://www.instagram.com/p/C_A2KUhvdFY/",
        "author": "諸橋沙夏 公式Instagram",
        "postedAt": "2024-08-23",
        "platform": "instagram",
        "accessible": true
      }
    ],
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "appearanceId": "rakkan-ramen-houston-heights--otani-ig-2024",
    "spotId": "rakkan-ramen-houston-heights",
    "kind": "sns",
    "title": "大谷映美里 公式Instagram（ヒューストンでラーメン）",
    "date": "2024-08-13",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": "https://www.instagram.com/p/C-nFzs-yg1p/",
    "timeSeconds": null,
    "scene": "ヒューストンでの私服の写真とともに、ラーメンを食べに行ったと店名つきで紹介",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "投稿の本文（公開の埋め込みページ）に店名。日付は投稿日",
    "sources": [
      {
        "label": "大谷映美里 公式Instagram（2024-08-13）",
        "url": "https://www.instagram.com/p/C-nFzs-yg1p/"
      }
    ],
    "post": {
      "url": "https://www.instagram.com/p/C-nFzs-yg1p/",
      "author": "大谷映美里 公式Instagram",
      "postedAt": "2024-08-13",
      "platform": "instagram",
      "accessible": true
    },
    "sceneTitle": "ヒューストンでラーメン",
    "evidenceKind": "member-post",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "appearanceId": "houston-city--oba-ig-2024",
    "spotId": "houston-city",
    "kind": "sns",
    "title": "大場花菜 公式Instagram（ヒューストンの街並みとラーメン）",
    "date": "2024-09-05",
    "songIds": [],
    "memberIds": [
      "oba-hana"
    ],
    "liveId": null,
    "url": "https://www.instagram.com/p/C_iXHpsz0P8/",
    "timeSeconds": null,
    "scene": "ヒューストンの街並みの写真とともに、指原莉乃さんのおすすめの「楽観」で醤油らーめんを食べたと紹介（どの店舗かは書かれていない）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "投稿の本文（公開の埋め込みページ）で確認。ヒューストンには同じ名前の店が4つあり、店舗が書かれていないので、店のスポットではなく市内につないだ。日付は投稿日",
    "sources": [
      {
        "label": "大場花菜 公式Instagram（2024-09-05）",
        "url": "https://www.instagram.com/p/C_iXHpsz0P8/"
      }
    ],
    "post": {
      "url": "https://www.instagram.com/p/C_iXHpsz0P8/",
      "author": "大場花菜 公式Instagram",
      "postedAt": "2024-09-05",
      "platform": "instagram",
      "accessible": true
    },
    "sceneTitle": "ヒューストンの街並み",
    "evidenceKind": "member-post",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "appearanceId": "houston-city--houston-tokuten",
    "spotId": "houston-city",
    "kind": "youtube",
    "title": "18th Single 特典映像『イコラブ社員旅行 in ヒューストン』ダイジェスト",
    "date": "2025-02-26",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=eSUqX-h2gCU",
    "timeSeconds": null,
    "scene": "Anime Matsuri の遠征の4日間のヒューストン観光の様子（Type B に収録）。宇宙センターのほかの場所の名前は公式に無い",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 YouTube の説明欄・字幕（日付はダイジェストの公開日）",
    "sources": [
      {
        "label": "＝LOVE 公式 YouTube『イコラブ社員旅行 in ヒューストン』ダイジェスト",
        "url": "https://www.youtube.com/watch?v=eSUqX-h2gCU"
      },
      {
        "label": "＝LOVE 公式 NEWS（18th シングル収録内容：特典映像『イコラブ社員旅行 in ヒューストン』）",
        "url": "https://equal-love.jp/news/detail/9668"
      }
    ],
    "sceneTitle": "ヒューストン観光",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "appearanceId": "misari-boat-racing-park--ikonoijoy-boat-2023",
    "spotId": "misari-boat-racing-park",
    "kind": "youtube",
    "title": "【韓国ボート初挑戦】イコラブボートレース部海外進出！（イコラブ ノイミー ニアジョイ チャンネル）",
    "date": "2023-11-18",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=lC15DDe3jug",
    "timeSeconds": 30,
    "scene": "髙松瞳が韓国の競艇（KBOAT）を初体験。0:30 ごろに KSPO・KBOAT の看板（顧客相談室）が映り、そのあと水面に面したスタンドで予想する",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式の動画の説明欄（「韓国のボートレース場」「撮影協力：KBOAT」）。0:30 ごろの看板と 1:30 ごろからの水面のコース・スタンドは再生バーの見本画像で確認。日付は動画の公開日",
    "sources": [
      {
        "label": "イコラブ ノイミー ニアジョイ チャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=lC15DDe3jug"
      },
      {
        "label": "K-Motorboat（KSPO）公式（競走の会場はミサリ）",
        "url": "https://eng.krace.or.kr/kboat/guide/about/basic"
      }
    ],
    "sceneTitle": "韓国のボートレースを初体験",
    "evidenceKind": "on-screen",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "appearanceId": "myeongdong--ikonoijoy-coordinate-2023",
    "spotId": "myeongdong",
    "kind": "youtube",
    "title": "【コーデ対決】明洞でイチオシ秋コーデショッピング♡（イコラブ ノイミー ニアジョイ チャンネル）",
    "date": "2023-11-16",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=Se6_2-wsCUU",
    "timeSeconds": null,
    "scene": "髙松瞳と ≠ME・≒JOY のメンバー（蟹沢萌子・谷崎早耶・小澤愛実）が、明洞で秋のコーデの買い物で対決（店の名前は書かれていない）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式の動画の題名・説明欄。日付は動画の公開日",
    "sources": [
      {
        "label": "イコラブ ノイミー ニアジョイ チャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=Se6_2-wsCUU"
      }
    ],
    "sceneTitle": "明洞で秋コーデ対決",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "appearanceId": "seoul-city--inkigayo-2026",
    "spotId": "seoul-city",
    "kind": "tv",
    "title": "SBS「人気歌謡（인기가요）」（『恋、はじめました。』Korean ver. を初披露）",
    "date": "2026-08-23",
    "songIds": [
      "koi-hajimemashita"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/11871",
    "timeSeconds": null,
    "scene": "韓国の音楽番組に初めて出演し、21st シングルの韓国語版を初披露。前日に金浦空港に到着（ソニー・ミュージックレーベルズの発表）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 SCHEDULE・公式 X・山本杏奈の X・公式 YouTube の韓国語版の説明欄・SBS の公式クリップ",
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE SBS「인기가요(人気歌謡)」",
        "url": "https://equal-love.jp/schedule/detail/11871"
      },
      {
        "label": "山本杏奈 公式X（2026-08-23：韓国におじゃましています）",
        "url": "https://x.com/yamamoto_anna_/status/2091360132047487331"
      },
      {
        "label": "＝LOVE 公式 YouTube『恋、はじめました。』Korean version（説明欄）",
        "url": "https://www.youtube.com/watch?v=jLfxXBNcAic"
      },
      {
        "label": "SBS 인기가요 公式クリップ「사랑, 시작했습니다. - ＝LOVE (이퀄러브)」",
        "url": "https://m.programs.sbs.co.kr/enter/gayo/clip/54768/OC481181637"
      },
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ、2026-08-22：金浦空港に到着）",
        "url": "https://prtimes.jp/main/html/rd/p/000004975.000013546.html"
      }
    ],
    "sceneTitle": "韓国の音楽番組に初出演",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "appearanceId": "south-korea--be-selfish",
    "spotId": "south-korea",
    "kind": "mv",
    "title": "＝LOVE 12th Single『Be Selfish』MV",
    "date": null,
    "songIds": [
      "be-selfish"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=suf7S4AKdmY",
    "timeSeconds": null,
    "scene": "韓国で2日間撮影した MV（指原莉乃プロデュースのグループで初めての海外での撮影）。監督は韓国の制作会社 DESERTBEAGLE の Oroshi",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 MV の説明欄と報道。都市・スタジオの名前はどこにも無い",
    "sources": [
      {
        "label": "＝LOVE 公式 YouTube「Be Selfish」MV（説明欄）",
        "url": "https://www.youtube.com/watch?v=suf7S4AKdmY"
      },
      {
        "label": "VOIS（2022-08-26）",
        "url": "https://voisjp.me/news/234942/"
      }
    ],
    "sceneTitle": "韓国で撮った MV",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "appearanceId": "cebu-island--natsumatope",
    "spotId": "cebu-island",
    "kind": "mv",
    "title": "＝LOVE 14th Single『ナツマトぺ』MV",
    "date": null,
    "songIds": [
      "natsumatope"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=Y1Bboo5KXL4",
    "timeSeconds": null,
    "scene": "公式の説明欄の「Location：Cebu Island」。佐々木舞香は「MVはセブ島で撮影しました」とコメント。インタビューでは、夜のナイトマーケット・プール・砂浜で踊る場面が語られている。どの場面がこの島かは公式には書かれていない",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 MV の説明欄・ソニー・ミュージックレーベルズの発表（PR TIMES）",
    "sources": [
      {
        "label": "＝LOVE 公式 YouTube「ナツマトぺ」MV（説明欄に撮影地の4島）",
        "url": "https://www.youtube.com/watch?v=Y1Bboo5KXL4"
      },
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ、2023-06-19：フィリピンの4島で撮影）",
        "url": "https://prtimes.jp/main/html/rd/p/000003766.000013546.html"
      },
      {
        "label": "モデルプレス（2023-07-27：初の海外ロケの MV、セブ島での撮影の話）",
        "url": "https://mdpr.jp/music/detail/3867164"
      },
      {
        "label": "THE FIRST TIMES（2023-07-28：南の島での MV 撮影のインタビュー）",
        "url": "https://www.thefirsttimes.jp/interview/0000307984/"
      }
    ],
    "sceneTitle": "10人で行く女子旅の MV",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "appearanceId": "mactan-island--natsumatope",
    "spotId": "mactan-island",
    "kind": "mv",
    "title": "＝LOVE 14th Single『ナツマトぺ』MV",
    "date": null,
    "songIds": [
      "natsumatope"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=Y1Bboo5KXL4",
    "timeSeconds": null,
    "scene": "公式の説明欄が挙げる4つの島の1つ（セブ島の東どなりの島）。エンドロールの撮影協力にある空港（マクタン・セブ国際空港）はこの島にある。ほかのどの場面がこの島かは公式には書かれていない",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 MV の説明欄・エンドロールの撮影協力・ソニー・ミュージックレーベルズの発表（PR TIMES）",
    "sources": [
      {
        "label": "＝LOVE 公式 YouTube「ナツマトぺ」MV（説明欄に撮影地の4島）",
        "url": "https://www.youtube.com/watch?v=Y1Bboo5KXL4"
      },
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ、2023-06-19：フィリピンの4島で撮影）",
        "url": "https://prtimes.jp/main/html/rd/p/000003766.000013546.html"
      }
    ],
    "sceneTitle": "10人で行く女子旅の MV",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "appearanceId": "nalusuan-island--natsumatope",
    "spotId": "nalusuan-island",
    "kind": "mv",
    "title": "＝LOVE 14th Single『ナツマトぺ』MV",
    "date": null,
    "songIds": [
      "natsumatope"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=Y1Bboo5KXL4",
    "timeSeconds": null,
    "scene": "【島全体】公式の説明欄が挙げる4つの島の1つ（島全体がリゾートの小さな島）。エンドロールの撮影協力に Nalusuan Island Resort and Marine Sanctuary。どの場面がこの島かは公式には書かれていない",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 MV の説明欄・エンドロールの撮影協力・ソニー・ミュージックレーベルズの発表（PR TIMES）",
    "sources": [
      {
        "label": "＝LOVE 公式 YouTube「ナツマトぺ」MV（説明欄に撮影地の4島）",
        "url": "https://www.youtube.com/watch?v=Y1Bboo5KXL4"
      },
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ、2023-06-19：フィリピンの4島で撮影）",
        "url": "https://prtimes.jp/main/html/rd/p/000003766.000013546.html"
      }
    ],
    "sceneTitle": "10人で行く女子旅の MV",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "appearanceId": "caohagan-island--natsumatope",
    "spotId": "caohagan-island",
    "kind": "mv",
    "title": "＝LOVE 14th Single『ナツマトぺ』MV",
    "date": null,
    "songIds": [
      "natsumatope"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=Y1Bboo5KXL4",
    "timeSeconds": null,
    "scene": "公式の説明欄が挙げる4つの島の1つ。エンドロールの撮影協力に Caohagan Island Resort。どの場面がこの島かは公式には書かれていない",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 MV の説明欄・エンドロールの撮影協力・ソニー・ミュージックレーベルズの発表（PR TIMES）",
    "sources": [
      {
        "label": "＝LOVE 公式 YouTube「ナツマトぺ」MV（説明欄に撮影地の4島）",
        "url": "https://www.youtube.com/watch?v=Y1Bboo5KXL4"
      },
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ、2023-06-19：フィリピンの4島で撮影）",
        "url": "https://prtimes.jp/main/html/rd/p/000003766.000013546.html"
      }
    ],
    "sceneTitle": "10人で行く女子旅の MV",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "appearanceId": "nalusuan-island--natsumatope-pier-rooftop",
    "spotId": "nalusuan-island",
    "kind": "mv",
    "title": "＝LOVE 14th Single『ナツマトぺ』MV",
    "date": null,
    "songIds": [
      "natsumatope"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=Y1Bboo5KXL4",
    "timeSeconds": null,
    "scene": "【MV で使った地点（推定）】海の上の長い木の桟橋（エンドロール）と、旗を飾った色とりどりの屋上でのダンスの場面を、ファンの調査はこの島の桟橋とレストランの屋上とする。島のどこかは確かめられていないので、地図にピンは出していない",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ナルスアン島のリゾートで撮影したことは MV のエンドロールの撮影協力で確か。長い桟橋（エンドロール）と、旗を飾った屋上で踊る場面がこの島の桟橋・レストランの屋上だというのは、ファンのロケ地調査 2 件（どちらも判断の理由は書かれていない）による。島の施設の写真との照合はしていない",
    "sources": [
      {
        "label": "＝LOVE 公式 YouTube「ナツマトぺ」MV（エンドロールの撮影協力にナルスアン島のリゾート）",
        "url": "https://www.youtube.com/watch?v=Y1Bboo5KXL4"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（ナツマトぺ MV ロケ地・ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/20794718.html"
      },
      {
        "label": "=LOVE 聖地巡礼 その31（ファンのブログ・ナツマトぺ）",
        "url": "https://ameblo.jp/hayabusa1043/entry-12811504166.html"
      }
    ],
    "sceneTitle": "長い桟橋と屋上のダンス",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "appearanceId": "mactan-cebu-international-airport--natsumatope",
    "spotId": "mactan-cebu-international-airport",
    "kind": "mv",
    "title": "＝LOVE 14th Single『ナツマトぺ』MV",
    "date": null,
    "songIds": [
      "natsumatope"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=Y1Bboo5KXL4",
    "timeSeconds": null,
    "scene": "エンドロールの撮影協力に Mactan International Airport の名前がある。MV の 0:35 ごろに空港のような屋根の下をスーツケースを引いて走る場面があるが、この空港で撮ったと決める物（看板・空港の名前など）は映っていない",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "MV のエンドロールの撮影協力（4:56 ごろ）に名前がある。0:35〜0:37 の場面は白い曲面の屋根・柱・手すりの屋外の通路で、この空港と決める物は映っていない。ファンのロケ地調査 2 件はこの空港とする",
    "sources": [
      {
        "label": "＝LOVE 公式 YouTube「ナツマトぺ」MV（0:35 ごろ空港の場面・エンドロールの撮影協力）",
        "url": "https://www.youtube.com/watch?v=Y1Bboo5KXL4"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（ナツマトぺ MV ロケ地・ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/20794718.html"
      },
      {
        "label": "=LOVE 聖地巡礼 その31（ファンのブログ・ナツマトぺ）",
        "url": "https://ameblo.jp/hayabusa1043/entry-12811504166.html"
      }
    ],
    "evidenceKind": "credit-only",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "appearanceId": "sugbo-mercado--natsumatope",
    "spotId": "sugbo-mercado",
    "kind": "mv",
    "title": "＝LOVE「ナツマトぺ」MV",
    "date": null,
    "songIds": [
      "natsumatope"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=Y1Bboo5KXL4",
    "timeSeconds": null,
    "scene": "エンドロールの撮影協力に Sugbo Mercado の名前がある。どの場面がここかは公式に書かれておらず、撮影したかは確かめられていない",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "MV のエンドロールの撮影協力（4:56 ごろ）に名前がある。ナイトマーケットの場面との対応は確かめていない",
    "sources": [
      {
        "label": "＝LOVE 公式 YouTube「ナツマトぺ」MV（エンドロールの撮影協力）",
        "url": "https://www.youtube.com/watch?v=Y1Bboo5KXL4"
      }
    ],
    "evidenceKind": "credit-only",
    "addedOn": "2026-12-05",
    "addedIn": "v438"
  },
  {
    "appearanceId": "sweets-paradise-solado-harajuku--collab-2018",
    "spotId": "sweets-paradise-solado-harajuku",
    "kind": "collab",
    "title": "＝LOVE×スイパラ コラボカフェ第2弾",
    "date": "2018-12-28",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/1245",
    "timeSeconds": null,
    "scene": "コラボメニューとグッズのコラボカフェ（2019年1月31日まで）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/1245、2018-12-26）",
        "url": "https://equal-love.jp/news/detail/1245"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "sweets-paradise-shinjuku-higashiguchi--collab-2019-04",
    "spotId": "sweets-paradise-shinjuku-higashiguchi",
    "kind": "collab",
    "title": "スイパラ コラボの追加開催",
    "date": "2019-04-08",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.sweets-paradise.jp/collaboration/2019/04/8183/",
    "timeSeconds": null,
    "scene": "コラボカフェの追加開催（4月24日まで）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "店側の発表で店名と期間を確認",
    "sources": [
      {
        "label": "スイーツパラダイス公式（新宿東口店 追加開催）",
        "url": "https://www.sweets-paradise.jp/collaboration/2019/04/8183/"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "sweets-paradise-shinjuku-higashiguchi--collab-2019-12",
    "spotId": "sweets-paradise-shinjuku-higashiguchi",
    "kind": "collab",
    "title": "＝LOVE×スイパラ コラボカフェ第3弾",
    "date": "2019-12-12",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/2427",
    "timeSeconds": null,
    "scene": "コラボカフェ第3弾（2020年1月17日まで）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/2427、2019-12-11）",
        "url": "https://equal-love.jp/news/detail/2427"
      },
      {
        "label": "スイーツパラダイス公式（コラボ第3弾）",
        "url": "https://www.sweets-paradise.jp/collaboration/2019/12/12/"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "sweets-paradise-sendai-parco--collab-2019",
    "spotId": "sweets-paradise-sendai-parco",
    "kind": "collab",
    "title": "＝LOVE×スイパラ コラボカフェ第3弾",
    "date": "2019-12-13",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/2427",
    "timeSeconds": null,
    "scene": "コラボカフェ第3弾（2020年1月9日まで）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/2427、2019-12-11）",
        "url": "https://equal-love.jp/news/detail/2427"
      },
      {
        "label": "スイーツパラダイス公式（コラボ第3弾）",
        "url": "https://www.sweets-paradise.jp/collaboration/2019/12/12/"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "sweets-paradise-hiroshima-parco--collab-2019",
    "spotId": "sweets-paradise-hiroshima-parco",
    "kind": "collab",
    "title": "＝LOVE×スイパラ コラボカフェ第3弾",
    "date": "2019-12-13",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/2427",
    "timeSeconds": null,
    "scene": "コラボカフェ第3弾（2020年1月9日まで）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/2427、2019-12-11）",
        "url": "https://equal-love.jp/news/detail/2427"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "collabo-index-ikebukuro--collab-2019",
    "spotId": "collabo-index-ikebukuro",
    "kind": "collab",
    "title": "5thシングル発売記念「イコールラブカフェ」",
    "date": "2019-04-18",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/1535",
    "timeSeconds": null,
    "scene": "コラボカフェ（5月31日まで）。店の今の営業は確かめていない",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/1535、2019-04-23）",
        "url": "https://equal-love.jp/news/detail/1535"
      },
      {
        "label": "運営会社のプレスリリース（業態変更・住所）",
        "url": "https://prtimes.jp/main/html/rd/p/000000185.000023331.html"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "702-cafe-diner-namba-parks--collab-2019",
    "spotId": "702-cafe-diner-namba-parks",
    "kind": "collab",
    "title": "「イコールラブカフェ」大阪会場",
    "date": "2019-05-21",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/1535",
    "timeSeconds": null,
    "scene": "Collabo_Index のコラボカフェの大阪会場（6月2日まで）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/1535、2019-04-23）",
        "url": "https://equal-love.jp/news/detail/1535"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "cinnamoroll-cafe-shinjuku--collab-2019",
    "spotId": "cinnamoroll-cafe-shinjuku",
    "kind": "collab",
    "title": "イコラブ×シナモロール 初コラボ",
    "date": "2019-09-08",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/2066",
    "timeSeconds": null,
    "scene": "コラボメニューとグッズの初めてのコラボ",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/2066、2019-08-30）",
        "url": "https://equal-love.jp/news/detail/2066"
      },
      {
        "label": "＝LOVE 公式サイト（news/detail/2067）",
        "url": "https://equal-love.jp/news/detail/2067"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "hep-five--cafe-stand-2020",
    "spotId": "hep-five",
    "kind": "collab",
    "title": "＝LOVE×シナモロール 限定カフェスタンド",
    "date": "2020-01-10",
    "songIds": [],
    "memberIds": [
      "takiwaki-shoko",
      "otoshima-risa"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/2520",
    "timeSeconds": null,
    "scene": "瀧脇笙古のレシピのシナモンロール。1月11日に瀧脇が1日店長・音嶋が副店長",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式のお知らせとお店の告知に会場・日付・メンバー",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/2520、2020-01-09）",
        "url": "https://equal-love.jp/news/detail/2520"
      },
      {
        "label": "gourmandise 公式（限定カフェスタンドのお知らせ）",
        "url": "https://www.gourmandise.co.jp/cafe-store/event/200110/"
      },
      {
        "label": "＝LOVE 公式X（2020-01-09）",
        "url": "https://x.com/Equal_LOVE_12/status/1215211772224819201"
      }
    ],
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://x.com/Equal_LOVE_12/status/1215211772224819201",
      "author": "＝LOVE 公式X",
      "postedAt": "2020-01-09",
      "platform": "x",
      "accessible": true
    },
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "season-and-co-links-umeda--cinnamoroll-cafe-2021",
    "spotId": "season-and-co-links-umeda",
    "kind": "collab",
    "title": "シナモロールカフェの考案メニュー",
    "date": "2021-06-03",
    "songIds": [],
    "memberIds": [
      "takiwaki-shoko",
      "otoshima-risa"
    ],
    "liveId": null,
    "url": "https://www.value-press.com/pressrelease/275885",
    "timeSeconds": null,
    "scene": "瀧脇・音嶋の考案メニュー（第1弾7月15日まで、第2弾7月16日〜8月31日）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "お店の発表にメンバー名と考案メニュー（メンバーの来店は確かめていない）",
    "sources": [
      {
        "label": "Season&Co. プレスリリース（第1弾）",
        "url": "https://www.value-press.com/pressrelease/272389"
      },
      {
        "label": "Season&Co. プレスリリース（第2弾、2021-07）",
        "url": "https://www.value-press.com/pressrelease/275885"
      },
      {
        "label": "まいどなニュース 入店レポート（2021-06-23）",
        "url": "https://maidonanews.jp/article/14372477"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "karaoke-tetsujin-shinjuku-ooguard--one-day-manager-2019",
    "spotId": "karaoke-tetsujin-shinjuku-ooguard",
    "kind": "collab",
    "title": "「＝LOVE×カラ鉄」1日店長",
    "date": "2019-04-20",
    "songIds": [],
    "memberIds": [
      "morohashi-sana",
      "satake-nonno",
      "noguchi-iori",
      "oba-hana",
      "takiwaki-shoko",
      "otoshima-risa"
    ],
    "liveId": null,
    "url": "https://www.karatetsu.com/idol/equal-love.shtml",
    "timeSeconds": null,
    "scene": "4月20日（諸橋・佐竹）、6月23日（野口・大場）、7月7日（瀧脇・音嶋）に1日店長",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "お店の公式ページに日付・店舗・メンバー",
    "sources": [
      {
        "label": "カラオケの鉄人 公式（第1弾）（2019-04）",
        "url": "https://www.karatetsu.com/idol/equal-love.shtml"
      },
      {
        "label": "カラオケの鉄人 公式（第3弾）（2019-06）",
        "url": "https://www.karatetsu.com/idol/equal-love3.shtml"
      },
      {
        "label": "カラオケの鉄人 公式（第4弾）（2019-06）",
        "url": "https://www.karatetsu.com/idol/equal-love4.shtml"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "hanamaru-udon-akihabara-showadori--one-day-job-2018",
    "spotId": "hanamaru-udon-akihabara-showadori",
    "kind": "collab",
    "title": "はなまるうどんで1日アルバイト",
    "date": "2018-08-07",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://prtimes.jp/main/html/rd/p/000000060.000019432.html",
    "timeSeconds": null,
    "scene": "「美と健康プロジェクト」で＝LOVE が1日アルバイト（メンバー名は発表に無い）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "企業の発表に店名と日付",
    "sources": [
      {
        "label": "はなまるうどん PR TIMES（1日アルバイト、2018）",
        "url": "https://prtimes.jp/main/html/rd/p/000000060.000019432.html"
      },
      {
        "label": "はなまるうどん PR TIMES（バレンタインうどん、2018）",
        "url": "https://prtimes.jp/main/html/rd/p/000000040.000019432.html"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "aeon-mall-makuhari-shintoshin--free-events",
    "spotId": "aeon-mall-makuhari-shintoshin",
    "kind": "event",
    "title": "グループ初の無料イベント",
    "date": "2017-08-13",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/28",
    "timeSeconds": null,
    "scene": "ミニライブ＆握手会（2017年8月13日）。2019年3月24日にもミニ握手会",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/28、2017-08-08）",
        "url": "https://equal-love.jp/news/detail/28"
      },
      {
        "label": "＝LOVE 公式サイト（news/detail/1508、2019-03-22）",
        "url": "https://equal-love.jp/news/detail/1508"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "twin21-atrium--mini-live-2017",
    "spotId": "twin21-atrium",
    "kind": "event",
    "title": "ミニライブ＆握手会",
    "date": "2017-08-18",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/28",
    "timeSeconds": null,
    "scene": "デビュー直後のミニライブ＆握手会の大阪会場",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/28、2017-08-08）",
        "url": "https://equal-love.jp/news/detail/28"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "aeon-mall-kisogawa--release-event-2017",
    "spotId": "aeon-mall-kisogawa",
    "kind": "event",
    "title": "デビュー曲の発売記念 全国握手会",
    "date": "2017-09-24",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/67",
    "timeSeconds": null,
    "scene": "1F ノースコートでミニライブ付きの握手会",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/67、2017-09）",
        "url": "https://equal-love.jp/news/detail/67"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "abeno-qs-mall--release-event-2017",
    "spotId": "abeno-qs-mall",
    "kind": "event",
    "title": "デビュー曲の発売記念 全国握手会",
    "date": "2017-10-21",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/70",
    "timeSeconds": null,
    "scene": "3F スカイコートでの握手会",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/70、2017-09-04）",
        "url": "https://equal-love.jp/news/detail/70"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "seven-park-ario-kashiwa--release-events",
    "spotId": "seven-park-ario-kashiwa",
    "kind": "event",
    "title": "シングル発売記念イベント",
    "date": "2017-12-10",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/270",
    "timeSeconds": null,
    "scene": "2ndシングルのイベント（2017年12月10日）、5thシングルの握手会（2019年5月2日）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/270、2017-11-30）",
        "url": "https://equal-love.jp/news/detail/270"
      },
      {
        "label": "＝LOVE 公式サイト（news/detail/1508、2019-03-22）",
        "url": "https://equal-love.jp/news/detail/1508"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "airport-walk-nagoya--release-events",
    "spotId": "airport-walk-nagoya",
    "kind": "event",
    "title": "シングル発売記念イベント",
    "date": "2017-12-16",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/270",
    "timeSeconds": null,
    "scene": "3F イベントステージ。2ndシングル（2017年12月16日）と3rdシングル（2018年6月2日）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/270、2017-11-30）",
        "url": "https://equal-love.jp/news/detail/270"
      },
      {
        "label": "＝LOVE 公式サイト（news/detail/615、2018-05）",
        "url": "https://equal-love.jp/news/detail/615"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "ueno-park-outdoor-stage--release-event-2017",
    "spotId": "ueno-park-outdoor-stage",
    "kind": "event",
    "title": "2ndシングル発売記念イベント",
    "date": "2017-12-24",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/270",
    "timeSeconds": null,
    "scene": "『僕らの制服クリスマス』の発売記念イベント（公式の会場名は上野水上音楽堂）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/270、2017-11-30）",
        "url": "https://equal-love.jp/news/detail/270"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "matsushita-imp-hall--release-events",
    "spotId": "matsushita-imp-hall",
    "kind": "event",
    "title": "発売記念イベント・全国握手会",
    "date": "2018-01-07",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/270",
    "timeSeconds": null,
    "scene": "2018年1月7日、2019年5月25日、2019年12月8日の3回",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/270、2017-11-30）",
        "url": "https://equal-love.jp/news/detail/270"
      },
      {
        "label": "＝LOVE 公式サイト（news/detail/1584、2019-05）",
        "url": "https://equal-love.jp/news/detail/1584"
      },
      {
        "label": "＝LOVE 公式サイト（news/detail/2224、2019-10-11）",
        "url": "https://equal-love.jp/news/detail/2224"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "diver-city-tokyo-plaza--release-event-2018",
    "spotId": "diver-city-tokyo-plaza",
    "kind": "event",
    "title": "3rdシングル発売記念 全国握手会",
    "date": "2018-05-20",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/613",
    "timeSeconds": null,
    "scene": "『手遅れcaution』の発売記念の握手会（2F フェスティバル広場）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/613、2018-05-08）",
        "url": "https://equal-love.jp/news/detail/613"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "jr-hakata-city-kyushu-hall--release-event-2019",
    "spotId": "jr-hakata-city-kyushu-hall",
    "kind": "event",
    "title": "5thシングル発売記念イベント",
    "date": "2019-04-07",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/1477",
    "timeSeconds": null,
    "scene": "『探せ ダイヤモンドリリー』の発売記念イベント（9F JR九州ホール）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/1477、2019-03-14）",
        "url": "https://equal-love.jp/news/detail/1477"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "ebeans-sendai--handshake-2019",
    "spotId": "ebeans-sendai",
    "kind": "event",
    "title": "5thシングルのミニ握手会",
    "date": "2019-03-30",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/1508",
    "timeSeconds": null,
    "scene": "10F 屋上の特設ステージでのミニ握手会",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/1508、2019-03-22）",
        "url": "https://equal-love.jp/news/detail/1508"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "kuzuha-mall--handshake-2019",
    "spotId": "kuzuha-mall",
    "kind": "event",
    "title": "5thシングルのミニ握手会",
    "date": "2019-04-14",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/1508",
    "timeSeconds": null,
    "scene": "南館ヒカリノモール 1F SANZEN-HIROBA でのミニ握手会",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/1508、2019-03-22）",
        "url": "https://equal-love.jp/news/detail/1508"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "aeon-mall-hiroshima-gion--handshake-2019",
    "spotId": "aeon-mall-hiroshima-gion",
    "kind": "event",
    "title": "5thシングルのミニ握手会",
    "date": "2019-04-20",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/1508",
    "timeSeconds": null,
    "scene": "専門店1階 スマイルコートでのミニ握手会",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/1508、2019-03-22）",
        "url": "https://equal-love.jp/news/detail/1508"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "coach-and-four-munchen-ohashi--handshake-2019",
    "spotId": "coach-and-four-munchen-ohashi",
    "kind": "event",
    "title": "5thシングルのミニ握手会",
    "date": "2019-04-21",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/1508",
    "timeSeconds": null,
    "scene": "札幌の大型書店でのミニ握手会",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/1508、2019-03-22）",
        "url": "https://equal-love.jp/news/detail/1508"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "lalaport-nagoya-minato-aquls--handshake-2019",
    "spotId": "lalaport-nagoya-minato-aquls",
    "kind": "event",
    "title": "全国握手会",
    "date": "2019-04-27",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/1508",
    "timeSeconds": null,
    "scene": "2019年4月27日と11月2日（屋外デカゴン）の握手会",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/1508、2019-03-22）",
        "url": "https://equal-love.jp/news/detail/1508"
      },
      {
        "label": "＝LOVE 公式サイト（news/detail/2222、2019-10）",
        "url": "https://equal-love.jp/news/detail/2222"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "lalaport-nagoya-minato-aquls--release-event-2026",
    "spotId": "lalaport-nagoya-minato-aquls",
    "kind": "event",
    "title": "20thシングル発売記念イベント",
    "date": "2026-03-04",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "otoshima-risa",
      "morohashi-sana",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/11129",
    "timeSeconds": null,
    "scene": "1F センターコートでのリリースイベント",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/11129、2026-02）",
        "url": "https://equal-love.jp/news/detail/11129"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "scala-espacio--release-event-2019",
    "spotId": "scala-espacio",
    "kind": "event",
    "title": "6thシングル発売記念イベント",
    "date": "2019-10-22",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/2221",
    "timeSeconds": null,
    "scene": "『ズルいよ ズルいね』の発売記念イベント（地下のホール）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/2221、2019-10-11）",
        "url": "https://equal-love.jp/news/detail/2221"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "shinagawa-the-grand-hall--release-event-2025",
    "spotId": "shinagawa-the-grand-hall",
    "kind": "event",
    "title": "スペシャルリリースイベント",
    "date": "2025-01-05",
    "songIds": [],
    "memberIds": [
      "oba-hana",
      "otoshima-risa",
      "takamatsu-hitomi",
      "yamamoto-anna",
      "takiwaki-shoko",
      "noguchi-iori"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/9459",
    "timeSeconds": null,
    "scene": "品川グランドセントラルタワー3Fのホールでのリリースイベント",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/9459、2024-12）",
        "url": "https://equal-love.jp/news/detail/9459"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "yodobashi-umeda-hall--release-events-2025",
    "spotId": "yodobashi-umeda-hall",
    "kind": "event",
    "title": "スペシャルリリースイベント",
    "date": "2025-01-18",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "sasaki-maika",
      "morohashi-sana",
      "saito-kiara",
      "takiwaki-shoko",
      "noguchi-iori"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/9459",
    "timeSeconds": null,
    "scene": "B2F ヨドバシホールで2025年1月18日と9月13日",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/9459、2024-12）",
        "url": "https://equal-love.jp/news/detail/9459"
      },
      {
        "label": "＝LOVE 公式サイト（news/detail/10258、2025-08）",
        "url": "https://equal-love.jp/news/detail/10258"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "chunichi-hall-and-conference--release-event-2025",
    "spotId": "chunichi-hall-and-conference",
    "kind": "event",
    "title": "18thシングル スペシャルリリースイベント",
    "date": "2025-01-25",
    "songIds": [],
    "memberIds": [
      "saito-kiara",
      "takiwaki-shoko",
      "noguchi-iori"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/9459",
    "timeSeconds": null,
    "scene": "中日ビル6Fのホールでのリリースイベント",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/9459、2024-12）",
        "url": "https://equal-love.jp/news/detail/9459"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "aeon-mall-odaka--release-event-2025",
    "spotId": "aeon-mall-odaka",
    "kind": "event",
    "title": "19thシングル スペシャルリリースイベント",
    "date": "2025-09-16",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "oba-hana",
      "otoshima-risa",
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/10258",
    "timeSeconds": null,
    "scene": "1F グリーンコートでのリリースイベント",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/10258、2025-08）",
        "url": "https://equal-love.jp/news/detail/10258"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "sunrise-building-osaka--release-event-2026",
    "spotId": "sunrise-building-osaka",
    "kind": "event",
    "title": "20thシングル発売記念 お見送り会",
    "date": "2026-02-26",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi",
      "takiwaki-shoko",
      "noguchi-iori"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/11129",
    "timeSeconds": null,
    "scene": "3F ホールAでのお見送り会",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/11129、2026-02）",
        "url": "https://equal-love.jp/news/detail/11129"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "youme-town-minami-yukuhashi--one-day-police-chief-2025",
    "spotId": "youme-town-minami-yukuhashi",
    "kind": "event",
    "title": "一日行橋警察署長（音嶋莉沙）",
    "date": "2025-02-14",
    "songIds": [],
    "memberIds": [
      "otoshima-risa"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/9612",
    "timeSeconds": null,
    "scene": "福岡県警のバレンタイン防犯・交通安全キャンペーンに出演（3階）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式スケジュールに会場・日付",
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/9612）",
        "url": "https://equal-love.jp/schedule/detail/9612"
      },
      {
        "label": "＝LOVE 公式X（2025-02-07）",
        "url": "https://x.com/Equal_LOVE_12/status/1887743098035515545"
      },
      {
        "label": "音嶋莉沙 公式X（2025-02-14）",
        "url": "https://x.com/otoshima_risa/status/1890361928297353397"
      }
    ],
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://x.com/Equal_LOVE_12/status/1887743098035515545",
      "author": "＝LOVE 公式X",
      "postedAt": "2025-02-07",
      "platform": "x",
      "accessible": true
    },
    "posts": [
      {
        "url": "https://x.com/otoshima_risa/status/1890361928297353397",
        "author": "音嶋莉沙 公式X",
        "postedAt": "2025-02-14",
        "platform": "x",
        "accessible": true
      }
    ],
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "laguna-ten-bosch-lagunasia--3d-theater-2018",
    "spotId": "laguna-ten-bosch-lagunasia",
    "kind": "event",
    "title": "360°3Dシアター上映開始の記念ライブ",
    "date": "2018-06-30",
    "songIds": [],
    "memberIds": [
      "oba-hana",
      "noguchi-iori",
      "sasaki-maika",
      "saito-kiara",
      "yamamoto-anna",
      "morohashi-sana",
      "takiwaki-shoko"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/609",
    "timeSeconds": null,
    "scene": "＝LOVE が出演するシアターの上映開始を記念したミニライブ（2回）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式のお知らせと施設の発表。メンバーは大場花菜のブログに名前が出た人",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/609、2018-04-28）",
        "url": "https://equal-love.jp/news/detail/609"
      },
      {
        "label": "ラグーナテンボス PR TIMES（360°3Dシアター）",
        "url": "https://prtimes.jp/main/html/rd/p/000000013.000013967.html"
      },
      {
        "label": "大場花菜 公式ブログ（2018-07-01）",
        "url": "https://ameblo.jp/equal-oba/entry-12387639348.html"
      }
    ],
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://ameblo.jp/equal-oba/entry-12387639348.html",
      "author": "大場花菜 公式ブログ",
      "postedAt": "2018-07-01",
      "platform": "blog",
      "accessible": true
    },
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "yokohama-red-brick-warehouse--star-night-run-2019",
    "spotId": "yokohama-red-brick-warehouse",
    "kind": "event",
    "title": "YOKOHAMA STAR☆NIGHT RUN 2019",
    "date": "2019-07-06",
    "songIds": [],
    "memberIds": [
      "takiwaki-shoko"
    ],
    "liveId": null,
    "url": "https://www.walkerplus.com/trend/matome/article/193979/",
    "timeSeconds": null,
    "scene": "横浜ウォーカーのメディアランナーとして参加（メイン会場）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "媒体の記事に会場とメンバー名",
    "sources": [
      {
        "label": "ウォーカープラス（YOKOHAMA STAR☆NIGHT RUN 2019 のメディアランナー）",
        "url": "https://www.walkerplus.com/trend/matome/article/193979/"
      },
      {
        "label": "ウォーカープラス レポート（2019-07-10）",
        "url": "https://www.walkerplus.com/article/196693/"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "musashino-civic-cultural-hall--madilove-tv-2026",
    "spotId": "musashino-civic-cultural-hall",
    "kind": "event",
    "title": "マヂでラブになるTV 公開収録",
    "date": "2026-11-03",
    "songIds": [],
    "memberIds": [
      "noguchi-iori"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/11767",
    "timeSeconds": null,
    "scene": "「マヂラブ・野口衣織のマヂでラブになるTV」の公開収録（大ホール、2部制）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/11767）",
        "url": "https://equal-love.jp/news/detail/11767"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "koto-culture-center--madilove-fes-2025",
    "spotId": "koto-culture-center",
    "kind": "event",
    "title": "マヂラブTV Fes 2025",
    "date": "2025-05-11",
    "songIds": [],
    "memberIds": [
      "noguchi-iori"
    ],
    "liveId": null,
    "url": "https://prtimes.jp/main/html/rd/p/000001965.000002734.html",
    "timeSeconds": null,
    "scene": "番組初のイベントに野口衣織が MC で出演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "番組側の発表に会場・出演",
    "sources": [
      {
        "label": "PR TIMES（マヂラブTV Fes 2025 の発表）",
        "url": "https://prtimes.jp/main/html/rd/p/000001965.000002734.html"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "zendentsu-hall--matte-muri-fes-2024",
    "spotId": "zendentsu-hall",
    "kind": "event",
    "title": "「まって、ムリ！Fes」公開収録",
    "date": "2024-11-14",
    "songIds": [],
    "memberIds": [
      "noguchi-iori"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/8920",
    "timeSeconds": null,
    "scene": "公開収録 Vol.1 に野口衣織が MC で出演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/8920、2024-09-11）",
        "url": "https://equal-love.jp/news/detail/8920"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "hamarikyu-asahi-hall--matte-muri-fes-2025",
    "spotId": "hamarikyu-asahi-hall",
    "kind": "event",
    "title": "「まって、ムリ！Fes」公開収録 Vol.2",
    "date": "2025-06-22",
    "songIds": [],
    "memberIds": [
      "noguchi-iori"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/9814",
    "timeSeconds": null,
    "scene": "公開収録 Vol.2 に野口衣織が MC で出演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/9814）",
        "url": "https://equal-love.jp/news/detail/9814"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "tower-records-shibuya--pr-ambassador-2021",
    "spotId": "tower-records-shibuya",
    "kind": "collab",
    "title": "1stアルバムの渋谷CDショップ応援",
    "date": "2021",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/4078",
    "timeSeconds": null,
    "scene": "1stアルバムの発売記念で、渋谷の CD ショップの PR 大使になった",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ（掲載月は確かめていない）",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/4078、2021）",
        "url": "https://equal-love.jp/news/detail/4078"
      }
    ],
    "evidenceKind": "official-statement",
    "datePrecision": "year",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "tower-records-shibuya--photobook-panel-2021",
    "spotId": "tower-records-shibuya",
    "kind": "exhibition",
    "title": "野口衣織 写真集のパネル展",
    "date": "2021-07",
    "songIds": [],
    "memberIds": [
      "noguchi-iori"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/4207",
    "timeSeconds": null,
    "scene": "写真集の発売記念のパネル展",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/4207、2021-07）",
        "url": "https://equal-love.jp/news/detail/4207"
      }
    ],
    "evidenceKind": "official-statement",
    "datePrecision": "month",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "tower-records-shibuya--shop-campaign-2026",
    "spotId": "tower-records-shibuya",
    "kind": "exhibition",
    "title": "シングル発売に合わせた店舗企画",
    "date": "2026-10",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/12251",
    "timeSeconds": null,
    "scene": "シングルの発売に合わせた店の企画（期間限定）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/12251、2026-10）",
        "url": "https://equal-love.jp/news/detail/12251"
      }
    ],
    "evidenceKind": "official-statement",
    "datePrecision": "month",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "shibuya-tsutaya--photobook-panel-2021",
    "spotId": "shibuya-tsutaya",
    "kind": "exhibition",
    "title": "野口衣織 写真集の衣装・パネル展",
    "date": "2021-07",
    "songIds": [],
    "memberIds": [
      "noguchi-iori"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/4207",
    "timeSeconds": null,
    "scene": "渋谷CDショップ応援のころの、写真集の発売記念の衣装・パネル展",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/4207、2021-07）",
        "url": "https://equal-love.jp/news/detail/4207"
      }
    ],
    "evidenceKind": "official-statement",
    "datePrecision": "month",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "shibuya-tsutaya--pop-campaign-2026",
    "spotId": "shibuya-tsutaya",
    "kind": "exhibition",
    "title": "手書きPOPの抽選などの店舗企画",
    "date": "2026-10",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/12251",
    "timeSeconds": null,
    "scene": "シングルの発売に合わせた手書きPOPの抽選（店はキャッシュレスのみ）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/12251、2026-10）",
        "url": "https://equal-love.jp/news/detail/12251"
      }
    ],
    "evidenceKind": "official-statement",
    "datePrecision": "month",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "jr-shinanomachi-station--train-campaign-2026",
    "spotId": "jr-shinanomachi-station",
    "kind": "collab",
    "title": "TRAINキャンペーン（齋藤樹愛羅の駅放送）",
    "date": "2026-05-19",
    "songIds": [],
    "memberIds": [
      "saito-kiara"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/11477",
    "timeSeconds": null,
    "scene": "＝LOVE×JR東日本の企画で、齋藤樹愛羅の駅の放送（6月21日まで）とスタンプ",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式のお知らせと JR 東日本の発表",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/11477、2026-05-11）",
        "url": "https://equal-love.jp/news/detail/11477"
      },
      {
        "label": "JR東日本のプレスリリース（PR TIMES）",
        "url": "https://prtimes.jp/main/html/rd/p/000001424.000017557.html"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "jr-sendagaya-station--train-campaign-2026",
    "spotId": "jr-sendagaya-station",
    "kind": "collab",
    "title": "TRAINキャンペーン（野口衣織の駅放送）",
    "date": "2026-05-19",
    "songIds": [],
    "memberIds": [
      "noguchi-iori"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/11477",
    "timeSeconds": null,
    "scene": "＝LOVE×JR東日本の企画で、野口衣織の駅の放送（6月21日まで）とスタンプ",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式のお知らせと JR 東日本の発表",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/11477、2026-05-11）",
        "url": "https://equal-love.jp/news/detail/11477"
      },
      {
        "label": "JR東日本のプレスリリース（PR TIMES）",
        "url": "https://prtimes.jp/main/html/rd/p/000001424.000017557.html"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "jr-ebisu-station--train-campaign-2026",
    "spotId": "jr-ebisu-station",
    "kind": "collab",
    "title": "TRAINキャンペーン（佐々木舞香の駅放送）",
    "date": "2026-05-19",
    "songIds": [],
    "memberIds": [
      "sasaki-maika"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/11477",
    "timeSeconds": null,
    "scene": "＝LOVE×JR東日本の企画で、佐々木舞香の駅の放送（6月21日まで）とスタンプ",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式のお知らせと JR 東日本の発表",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/11477、2026-05-11）",
        "url": "https://equal-love.jp/news/detail/11477"
      },
      {
        "label": "JR東日本のプレスリリース（PR TIMES）",
        "url": "https://prtimes.jp/main/html/rd/p/000001424.000017557.html"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "unagi-nakamuraya-urawa--oba-tsunagu-2026",
    "spotId": "unagi-nakamuraya-urawa",
    "kind": "magazine",
    "title": "つなぐ旅〜東日本〜 浦和のうなぎ",
    "date": "2026-11-13",
    "songIds": [],
    "memberIds": [
      "oba-hana"
    ],
    "liveId": null,
    "url": "https://www.experienceeastjapan.jp/other/20261113SP1.html",
    "timeSeconds": null,
    "scene": "さいたま観光大使として初めてのグルメレポート。白焼き・うな重を紹介",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "企画記事に店名と大場花菜の名前",
    "sources": [
      {
        "label": "つなぐ旅〜東日本〜（中村家、2026-11-13）",
        "url": "https://www.experienceeastjapan.jp/other/20261113SP1.html"
      }
    ],
    "evidenceKind": "interview",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "first-airlines--kitto-kimida",
    "spotId": "first-airlines",
    "kind": "tv",
    "title": "＝LOVEのきっと君だ！ ご褒美ロケ",
    "date": null,
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": "https://times.abema.tv/articles/-/4493368",
    "timeSeconds": null,
    "scene": "ご褒美ロケでバーチャルの航空体験。放送は7月4日（年は記事から確定できない）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "番組の記事に施設名",
    "sources": [
      {
        "label": "ABEMA TIMES（「＝LOVEのきっと君だ！」の記事、2019-03-15）",
        "url": "https://times.abema.tv/articles/-/4493368"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "yamato-museum--tabiran-tv-2022",
    "spotId": "yamato-museum",
    "kind": "tv",
    "title": "旅ランTV 呉・江田島篇",
    "date": "2022-03-08",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://www.atpress.ne.jp/news/7439155",
    "timeSeconds": null,
    "scene": "広島ホームテレビの番組で、館の前をランのスタート地点にした",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "局の発表に場所の名前と出演者",
    "sources": [
      {
        "label": "広島ホームテレビ @Press（旅ランTV 呉・江田島篇、2022-03-01）",
        "url": "https://www.atpress.ne.jp/news/7439155"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "onozaki-yacchaba-taira--hand-in-hand",
    "spotId": "onozaki-yacchaba-taira",
    "kind": "magazine",
    "title": "Hand in Hand いわきの老舗鮮魚店",
    "date": "2023-12-15",
    "songIds": [],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.reconstruction.go.jp/fukko-pr/2018/fukushimanoima/shiru/reports/report-67/",
    "timeSeconds": null,
    "scene": "取材レポート Vol.67。いわきの老舗の鮮魚店の社長に話を聞いた",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "復興庁の取材レポートに取材者と場所の名前（日付はレポートの公開日）",
    "sources": [
      {
        "label": "復興庁「Hand in Hand」取材レポート（TOKYO FM の復興支援プログラム）（2023-12-15）",
        "url": "https://www.reconstruction.go.jp/fukko-pr/2018/fukushimanoima/shiru/reports/report-67/"
      }
    ],
    "evidenceKind": "interview",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "saiharu-shoten--hand-in-hand",
    "spotId": "saiharu-shoten",
    "kind": "magazine",
    "title": "Hand in Hand 松川浦の海鮮食堂",
    "date": "2024-01-19",
    "songIds": [],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.reconstruction.go.jp/fukko-pr/2018/fukushimanoima/shiru/reports/report-69/",
    "timeSeconds": null,
    "scene": "取材レポート Vol.69。松川浦の海鮮の食堂を取材（当時は仮設の店）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "復興庁の取材レポートに取材者と場所の名前（日付はレポートの公開日）",
    "sources": [
      {
        "label": "復興庁「Hand in Hand」取材レポート（TOKYO FM の復興支援プログラム）（2024-01-19）",
        "url": "https://www.reconstruction.go.jp/fukko-pr/2018/fukushimanoima/shiru/reports/report-69/"
      }
    ],
    "evidenceKind": "interview",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "hamadori-sakura-mall-tomioka--hand-in-hand",
    "spotId": "hamadori-sakura-mall-tomioka",
    "kind": "magazine",
    "title": "Hand in Hand 富岡町のラーメン店",
    "date": "2024-03-22",
    "songIds": [],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.reconstruction.go.jp/fukko-pr/2018/fukushimanoima/shiru/reports/report-73/",
    "timeSeconds": null,
    "scene": "取材レポート Vol.73・74。鳥藤本店の社長と富岡町のラーメン店を取材",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "復興庁の取材レポートに取材者と場所の名前（日付はレポートの公開日）",
    "sources": [
      {
        "label": "復興庁「Hand in Hand」取材レポート（TOKYO FM の復興支援プログラム）（2024-03-22）",
        "url": "https://www.reconstruction.go.jp/fukko-pr/2018/fukushimanoima/shiru/reports/report-73/"
      },
      {
        "label": "復興庁「Hand in Hand」取材レポート（TOKYO FM の復興支援プログラム）（2024-03-29）",
        "url": "https://www.reconstruction.go.jp/fukko-pr/2018/fukushimanoima/shiru/reports/report-74/"
      }
    ],
    "evidenceKind": "interview",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "glory-surf--hand-in-hand",
    "spotId": "glory-surf",
    "kind": "magazine",
    "title": "Hand in Hand 四倉のサーフショップ",
    "date": "2023-08-18",
    "songIds": [],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.reconstruction.go.jp/fukko-pr/2018/fukushimanoima/shiru/reports/report-59/",
    "timeSeconds": null,
    "scene": "取材レポート Vol.59・60。四倉海岸の前のサーフショップの店主に話を聞いた",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "復興庁の取材レポートに取材者と場所の名前（日付はレポートの公開日）",
    "sources": [
      {
        "label": "復興庁「Hand in Hand」取材レポート（TOKYO FM の復興支援プログラム）（2023-08-18）",
        "url": "https://www.reconstruction.go.jp/fukko-pr/2018/fukushimanoima/shiru/reports/report-59/"
      },
      {
        "label": "復興庁「Hand in Hand」取材レポート（TOKYO FM の復興支援プログラム）（2023-08-25）",
        "url": "https://www.reconstruction.go.jp/fukko-pr/2018/fukushimanoima/shiru/reports/report-60/"
      }
    ],
    "evidenceKind": "interview",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "platto-at-hirono--hand-in-hand",
    "spotId": "platto-at-hirono",
    "kind": "magazine",
    "title": "Hand in Hand 広野町の交流スペース",
    "date": "2025-03-28",
    "songIds": [],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.reconstruction.go.jp/fukko-pr/2018/fukushimanoima/shiru/reports/report-92/",
    "timeSeconds": null,
    "scene": "取材レポート Vol.92。広野駅の近くの、誰でも立ち寄れる交流スペースを取材",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "復興庁の取材レポートに取材者と場所の名前（日付はレポートの公開日）",
    "sources": [
      {
        "label": "復興庁「Hand in Hand」取材レポート（TOKYO FM の復興支援プログラム）（2025-03-28）",
        "url": "https://www.reconstruction.go.jp/fukko-pr/2018/fukushimanoima/shiru/reports/report-92/"
      }
    ],
    "evidenceKind": "interview",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "yonomori-station--hand-in-hand",
    "spotId": "yonomori-station",
    "kind": "magazine",
    "title": "Hand in Hand 夜ノ森駅前の花壇",
    "date": "2026-09-29",
    "songIds": [],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.reconstruction.go.jp/fukko-pr/2018/fukushimanoima/shiru/reports/report-113/",
    "timeSeconds": null,
    "scene": "取材レポート Vol.113。夜ノ森駅前の花壇・つつじの再生の取り組みを取材",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "復興庁の取材レポートに取材者と場所の名前（日付はレポートの公開日）",
    "sources": [
      {
        "label": "復興庁「Hand in Hand」取材レポート（TOKYO FM の復興支援プログラム）（2026-09-29）",
        "url": "https://www.reconstruction.go.jp/fukko-pr/2018/fukushimanoima/shiru/reports/report-113/"
      }
    ],
    "evidenceKind": "interview",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "kusano-jinja-namie--hand-in-hand",
    "spotId": "kusano-jinja-namie",
    "kind": "magazine",
    "title": "Hand in Hand 請戸の田植踊・安波祭",
    "date": "2024-02-16",
    "songIds": [],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.reconstruction.go.jp/fukko-pr/2018/fukushimanoima/shiru/reports/report-71/",
    "timeSeconds": null,
    "scene": "取材レポート Vol.71・72。神社に奉納する請戸の田植踊・安波祭を取材",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "復興庁の取材レポートに取材者と場所の名前（日付はレポートの公開日）",
    "sources": [
      {
        "label": "復興庁「Hand in Hand」取材レポート（TOKYO FM の復興支援プログラム）（2024-02-16）",
        "url": "https://www.reconstruction.go.jp/fukko-pr/2018/fukushimanoima/shiru/reports/report-71/"
      },
      {
        "label": "復興庁「Hand in Hand」取材レポート（TOKYO FM の復興支援プログラム）（2024-02-23）",
        "url": "https://www.reconstruction.go.jp/fukko-pr/2018/fukushimanoima/shiru/reports/report-72/"
      }
    ],
    "evidenceKind": "interview",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "aquamarine-fukushima--fukko-video-2024",
    "spotId": "aquamarine-fukushima",
    "kind": "youtube",
    "title": "復興庁の動画の撮影で訪問",
    "date": "2024-02",
    "songIds": [],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "ふくしまフェア（2月11日）の前に撮った復興庁の動画で訪れた。動画は今は見られない",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "地元紙の記事で訪問を確認（動画は非公開で開いていない）",
    "sources": [
      {
        "label": "いわき民報（2024-02-13）",
        "url": "https://iwaki-minpo.co.jp/news/2024/02/287582/"
      },
      {
        "label": "＝LOVE 公式サイト（news/detail/7858：ふくしまフェア）",
        "url": "https://equal-love.jp/news/detail/7858"
      }
    ],
    "evidenceKind": "interview",
    "datePrecision": "month",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "michinoeki-iwaki-lalamew--fukko-video-2024",
    "spotId": "michinoeki-iwaki-lalamew",
    "kind": "youtube",
    "title": "復興庁の動画の撮影で訪問",
    "date": "2024-02",
    "songIds": [],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "ふくしまフェア（2月11日）の前に撮った復興庁の動画で訪れた。動画は今は見られない",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "地元紙の記事で訪問を確認（動画は非公開で開いていない）",
    "sources": [
      {
        "label": "いわき民報（2024-02-13）",
        "url": "https://iwaki-minpo.co.jp/news/2024/02/287582/"
      },
      {
        "label": "＝LOVE 公式サイト（news/detail/7858：ふくしまフェア）",
        "url": "https://equal-love.jp/news/detail/7858"
      }
    ],
    "evidenceKind": "interview",
    "datePrecision": "month",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "laqua-tokyo-dome-city--release-event-2017",
    "spotId": "laqua-tokyo-dome-city",
    "kind": "event",
    "title": "デビュー曲の発売記念 全国握手会",
    "date": "2017-09-05",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/61",
    "timeSeconds": null,
    "scene": "ラクーアガーデンステージでミニライブ付きの握手会（9月5・6日）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/61）",
        "url": "https://equal-love.jp/news/detail/61"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "aeon-laketown--release-events-2025",
    "spotId": "aeon-laketown",
    "kind": "event",
    "title": "スペシャルリリースイベント",
    "date": "2025-01-26",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/9459",
    "timeSeconds": null,
    "scene": "2025年1月26日（kaze 翼の広場）、2025年10月9日・2026年4月4日（mori 木の広場）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで日付・広場の名前を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/9459、2024-12）",
        "url": "https://equal-love.jp/news/detail/9459"
      },
      {
        "label": "＝LOVE 公式サイト（news/detail/10258、2025-08）",
        "url": "https://equal-love.jp/news/detail/10258"
      },
      {
        "label": "＝LOVE 公式サイト（news/detail/11129、2026-02）",
        "url": "https://equal-love.jp/news/detail/11129"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "aeon-laketown--fukushima-fair-2024",
    "spotId": "aeon-laketown",
    "kind": "event",
    "title": "復興庁 ふくしまフェアのトークショー",
    "date": "2024-02-11",
    "songIds": [],
    "memberIds": [
      "morohashi-sana",
      "oba-hana"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/7858",
    "timeSeconds": null,
    "scene": "「MEETS！三陸・常磐 ふくしまフェア」で福島の観光地・食を紹介",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせと地元紙の記事",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/7858：ふくしまフェア）",
        "url": "https://equal-love.jp/news/detail/7858"
      },
      {
        "label": "いわき民報（2024-02-13）",
        "url": "https://iwaki-minpo.co.jp/news/2024/02/287582/"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "makuhari-event-hall--release-events-2026",
    "spotId": "makuhari-event-hall",
    "kind": "event",
    "title": "リリースイベント（国際展示場のホール）",
    "date": "2026-02-11",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/11133",
    "timeSeconds": null,
    "scene": "2026年2月11日（1ホール）・8月10日（11ホール）・9月13日（3ホール）。イベントホールとは別の棟",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/11133、2026-01）",
        "url": "https://equal-love.jp/news/detail/11133"
      },
      {
        "label": "＝LOVE 公式サイト（news/detail/11630、2026-07）",
        "url": "https://equal-love.jp/news/detail/11630"
      },
      {
        "label": "＝LOVE 公式サイト（news/detail/11652、2026-08）",
        "url": "https://equal-love.jp/news/detail/11652"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "pacifico-yokohama-national-convention-hall--release-event-2026",
    "spotId": "pacifico-yokohama-national-convention-hall",
    "kind": "event",
    "title": "21stシングル発売記念リリースイベント",
    "date": "2026-07-26",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/11630",
    "timeSeconds": null,
    "scene": "展示ホールCで開催（国立大ホールとは別のホール）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/11630、2026-07）",
        "url": "https://equal-love.jp/news/detail/11630"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "yokohama-stadium--baystars-collab-2026",
    "spotId": "yokohama-stadium",
    "kind": "collab",
    "title": "ベイスターズとのコラボグッズ・メニュー",
    "date": "2026-04-18",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/11374",
    "timeSeconds": null,
    "scene": "8周年ツアー FINAL（4月18・19日）に合わせ、球場の外周のワゴンなどでコラボメニュー",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせと球団の公式ニュース",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/11374、2026-04）",
        "url": "https://equal-love.jp/news/detail/11374"
      },
      {
        "label": "横浜DeNAベイスターズ公式ニュース（2026-04-10）",
        "url": "https://www.baystars.co.jp/news/2026/04/0410_08.php"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "amu-plaza-oita--sweets-paradise-2018",
    "spotId": "amu-plaza-oita",
    "kind": "collab",
    "title": "＝LOVE×スイパラ コラボカフェ第2弾",
    "date": "2018-12-28",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/1245",
    "timeSeconds": null,
    "scene": "館内のスイーツパラダイスでコラボカフェ（2019年1月31日まで）。店は今の店舗一覧に無い",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/1245、2018-12-26）",
        "url": "https://equal-love.jp/news/detail/1245"
      },
      {
        "label": "＝LOVE 公式X（第2弾の告知）",
        "url": "https://x.com/Equal_LOVE_12/status/1077766056800731136"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "amu-plaza-oita--oita-cider-2019",
    "spotId": "amu-plaza-oita",
    "kind": "event",
    "title": "「大分サイダー」お披露目イベント",
    "date": "2019-03-31",
    "songIds": [],
    "memberIds": [
      "noguchi-iori",
      "saito-nagisa",
      "takamatsu-hitomi",
      "satake-nonno",
      "saito-kiara"
    ],
    "liveId": null,
    "url": "https://prtimes.jp/main/html/rd/p/000000002.000040714.html",
    "timeSeconds": null,
    "scene": "「だって、大分LOVE」のおみやげ開発の完成品を、開業4周年のステージで披露",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "JR大分シティの発表（PR TIMES）に日付・会場・メンバー",
    "sources": [
      {
        "label": "JR大分シティ PR TIMES（イベントレポート 2019-03-31）",
        "url": "https://prtimes.jp/main/html/rd/p/000000002.000040714.html"
      },
      {
        "label": "JR大分シティ PR TIMES（プロジェクト開始）",
        "url": "https://prtimes.jp/main/html/rd/p/000000001.000040714.html"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "rose-muse-lumine-est-shinjuku--first-popup-2022",
    "spotId": "rose-muse-lumine-est-shinjuku",
    "kind": "collab",
    "title": "Rosé Muse 最初のポップアップ",
    "date": "2022-11-05",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/5974",
    "timeSeconds": null,
    "scene": "ブランドを始めたときの最初のポップアップ（1F、11月13日まで）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/5974、2022-10）",
        "url": "https://equal-love.jp/news/detail/5974"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "hankyu-umeda-main-store--fila-popup-2026",
    "spotId": "hankyu-umeda-main-store",
    "kind": "collab",
    "title": "FILA POP-UP（瀧脇笙古）",
    "date": "2026-08-26",
    "songIds": [],
    "memberIds": [
      "takiwaki-shoko"
    ],
    "liveId": null,
    "url": "https://www.rbbtoday.com/article/2026/08/18/252131.html",
    "timeSeconds": null,
    "scene": "8F コトコトステージ81 の POP-UP（9月1日まで）。購入特典にサイン入りフォトカード",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "記事に会場・期間（本人の来場の記載は無い）",
    "sources": [
      {
        "label": "RBB TODAY（FILA POP-UP、2026-08-18）",
        "url": "https://www.rbbtoday.com/article/2026/08/18/252131.html"
      },
      {
        "label": "JOYSOUND ニュース（FILA スタイリングパートナー）",
        "url": "https://news.joysound.com/article/683863"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "hiroshima-international-conference-center--arena-talk-2026",
    "spotId": "hiroshima-international-conference-center",
    "kind": "event",
    "title": "新アリーナ機運づくりイベントのトーク",
    "date": "2026-03-12",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/11212",
    "timeSeconds": null,
    "scene": "地下2階ヒマワリで開かれたイベント第3弾のトークに登壇",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/11212）",
        "url": "https://equal-love.jp/news/detail/11212"
      },
      {
        "label": "＝LOVE 公式X（2026-02-04）",
        "url": "https://x.com/Equal_LOVE_12/status/2018852003443802234"
      }
    ],
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://x.com/Equal_LOVE_12/status/2018852003443802234",
      "author": "＝LOVE 公式X",
      "postedAt": "2026-02-04",
      "platform": "x",
      "accessible": true
    },
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "nippon-budokan--idol-haku-2018",
    "spotId": "nippon-budokan",
    "kind": "event",
    "title": "武道館アイドル博2018 トークステージ",
    "date": "2018-08-13",
    "songIds": [],
    "memberIds": [
      "satake-nonno"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/789",
    "timeSeconds": null,
    "scene": "トークステージで佐竹のん乃がアシスタント MC（1部〜2部の途中）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式スケジュールに日付・会場・役割",
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/789）",
        "url": "https://equal-love.jp/schedule/detail/789"
      },
      {
        "label": "ローソンチケット（武道館アイドル博2018）",
        "url": "https://l-tike.com/concert/mevent/?mid=361849"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "yomiuriland--music-day-2026",
    "spotId": "yomiuriland",
    "kind": "tv",
    "title": "THE MUSIC DAY 2026（ポケパーク中継）",
    "date": "2026-07-04",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "園内のポケパーク カントーから中継で、ポケモンと2曲を披露",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "番組の出演を伝える記事に場所の名前",
    "sources": [
      {
        "label": "モデルプレス（THE MUSIC DAY 2026 の出演者・ポケパーク カントーからの披露）",
        "url": "https://mdpr.jp/music/detail/4799684"
      },
      {
        "label": "TVLIFE（THE MUSIC DAY 2026 の出演者）",
        "url": "https://www.tvlife.jp/music/792660"
      },
      {
        "label": "野口衣織 公式X（2026-07-04：ポケパーク カントーからの披露のお礼）",
        "url": "https://x.com/noguchi_iori/status/2073343652513149263",
        "kind": "member"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "shibuya-modi--photobook-panel-2021",
    "spotId": "shibuya-modi",
    "kind": "exhibition",
    "title": "野口衣織 写真集の衣装・パネル展",
    "date": "2021-07",
    "songIds": [],
    "memberIds": [
      "noguchi-iori"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/4207",
    "timeSeconds": null,
    "scene": "HMV&BOOKS SHIBUYA で写真集の発売記念の衣装・パネル展",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/4207、2021-07）",
        "url": "https://equal-love.jp/news/detail/4207"
      }
    ],
    "evidenceKind": "official-statement",
    "datePrecision": "month",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "shibuya-modi--hmv-campaign-2026",
    "spotId": "shibuya-modi",
    "kind": "exhibition",
    "title": "HMV&BOOKS SHIBUYA の店舗企画",
    "date": "2026-10",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/12251",
    "timeSeconds": null,
    "scene": "シングルの発売に合わせた手書きPOPの抽選などの店の企画",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/12251、2026-10）",
        "url": "https://equal-love.jp/news/detail/12251"
      }
    ],
    "evidenceKind": "official-statement",
    "datePrecision": "month",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "jr-hakata-city-kyushu-hall--tower-amu-hakata-2021",
    "spotId": "jr-hakata-city-kyushu-hall",
    "kind": "event",
    "title": "タワーレコード アミュプラザ博多店に来店",
    "date": "2021-05-14",
    "songIds": [],
    "memberIds": [
      "otoshima-risa",
      "sasaki-maika"
    ],
    "liveId": null,
    "url": "https://x.com/TOWER_AmuHakata/status/1393377913060225024",
    "timeSeconds": null,
    "scene": "音嶋莉沙・佐々木舞香が来店し、コメントカードとポスターにサイン（店の公式 X が翌日に紹介）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "店の公式 X で来店とサインを確認（公式の埋め込み用ページで投稿の文を確認）",
    "sources": [
      {
        "label": "タワーレコード アミュプラザ博多店 公式X（2021-05-15）",
        "url": "https://x.com/TOWER_AmuHakata/status/1393377913060225024"
      }
    ],
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://x.com/TOWER_AmuHakata/status/1393377913060225024",
      "author": "タワーレコード アミュプラザ博多店 公式X",
      "postedAt": "2021-05-15",
      "platform": "x",
      "accessible": true
    },
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "lucua-osaka--rose-muse-popup-2025",
    "spotId": "lucua-osaka",
    "kind": "collab",
    "title": "Rosé Muse のポップアップ（大阪）",
    "date": "2025-10-24",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": "https://x.com/otani_emiri/status/1982438048945381601",
    "timeSeconds": null,
    "scene": "大谷映美里のブランドのポップアップ（4F・2025年10月28日まで）。本人が X で会場を紹介",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 X で会場と期間を確認",
    "sources": [
      {
        "label": "大谷映美里 公式X（2025-10-26）",
        "url": "https://x.com/otani_emiri/status/1982438048945381601"
      }
    ],
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://x.com/otani_emiri/status/1982438048945381601",
      "author": "大谷映美里 公式X",
      "postedAt": "2025-10-26",
      "platform": "x",
      "accessible": true
    },
    "posts": [
      {
        "url": "https://x.com/otani_emiri/status/1968656234900328671",
        "author": "大谷映美里 公式X",
        "postedAt": "2025-09-18",
        "platform": "x",
        "accessible": true
      }
    ],
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "nagoya-parco--rose-muse-popup-2025",
    "spotId": "nagoya-parco",
    "kind": "collab",
    "title": "Rosé Muse 名古屋初のポップアップ",
    "date": "2025-04-11",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": "https://x.com/rosemuse_/status/1899417921266356428",
    "timeSeconds": null,
    "scene": "大谷映美里のブランドのポップアップ（2025年4月11〜13日）。ブランドの公式 X が会場を発表",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 X で会場と期間を確認",
    "sources": [
      {
        "label": "Rosé Muse 公式X（2025-03-11）",
        "url": "https://x.com/rosemuse_/status/1899417921266356428"
      }
    ],
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://x.com/rosemuse_/status/1899417921266356428",
      "author": "Rosé Muse 公式X",
      "postedAt": "2025-03-11",
      "platform": "x",
      "accessible": true
    },
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "appearanceId": "mamiana-park--fr1-0002",
    "spotId": "mamiana-park",
    "kind": "photobook",
    "title": "大谷映美里 1st写真集『好きな人』（集英社）自宅デート編",
    "date": "2021",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "自宅デート編のブランコ・ベンチ・遊具のカット（公式のオフショット 2021-02-05）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ2件が同じ公園を挙げ、遊具の形が一致するとしている",
    "sources": [
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その13」",
        "url": "https://ameblo.jp/hayabusa1043/entry-12650723514.html",
        "kind": "fan-blog"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（好きな人 撮影地）",
        "url": "https://miruwz7.blog.jp/archives/21027344.html",
        "kind": "fan-blog"
      },
      {
        "label": "港区 狸穴公園",
        "url": "https://www.city.minato.tokyo.jp/shisetsu/koen/azabu/01.html",
        "kind": "facility"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "nakayoshi-shokudo--fr1-0005",
    "spotId": "nakayoshi-shokudo",
    "kind": "photobook",
    "title": "大谷映美里 1st写真集『好きな人』（集英社）南の島デート編",
    "date": "2021",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "ソーキそばを食べる場面（写真集の公式 SNS の動画）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "2つのファンのブログが一致（どちらも公式の動画が根拠）",
    "sources": [
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その13」",
        "url": "https://ameblo.jp/hayabusa1043/entry-12650723514.html",
        "kind": "fan-blog"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（好きな人 撮影地）",
        "url": "https://miruwz7.blog.jp/archives/21027344.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "yotsukaido-bunka-center--fr1-0010",
    "spotId": "yotsukaido-bunka-center",
    "kind": "mv",
    "title": "＝LOVE「誰にもバレずに」MV（16th シングル c/w）",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [
      "darenimo-barezuni"
    ],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "劇場（ホール）の場面。佐々木舞香・瀧脇笙古の2人の場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "はやぶさのブログと、ロケ地ブログ作者の X の投稿（mqa.jp が引用）の2系統が一致。森の場面は未特定。前回は『市の文化センターの説（C、未取得）』",
    "sources": [
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その37」",
        "url": "https://ameblo.jp/hayabusa1043/entry-12839747697.html",
        "kind": "fan-blog"
      },
      {
        "label": "mqa.jp「誰にもバレずに」ロケ地",
        "url": "https://mqa.jp/love-darenimobarezuni-filminglocation-where/",
        "kind": "fan-site"
      },
      {
        "label": "おしたび",
        "url": "https://oshitabi.net/spots/q0HR1tgYlZgt8TbWuXky",
        "kind": "fan-site"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（誰にもバレずに）",
        "url": "https://miruwz7.blog.jp/archives/23699184.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "florist-fujimi--fr1-0011",
    "spotId": "florist-fujimi",
    "kind": "mv",
    "title": "＝LOVE「呪って呪って」MV（16th シングル）",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [
      "norotte-norotte"
    ],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "花屋の店先の音嶋莉沙の場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ2件が一致。同じ MV の明神湯（既存）から近い",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「呪って呪って」MVロケ地",
        "url": "https://miruwz7.blog.jp/archives/23388975.html",
        "kind": "fan-blog"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その37」",
        "url": "https://ameblo.jp/hayabusa1043/entry-12839747697.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "spbs-honten--fr1-0019",
    "spotId": "spbs-honten",
    "kind": "mv",
    "title": "＝LOVE「この空がトリガー」MV（13th シングル）",
    "date": "2023",
    "datePrecision": "year",
    "songIds": [
      "kono-sora-ga-trigger"
    ],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "書店で働く音嶋莉沙の場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ2件が別々に一致（看板・店構え）",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「この空がトリガー」MVロケ地",
        "url": "https://miruwz7.blog.jp/archives/20794308.html",
        "kind": "fan-blog"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その28」",
        "url": "https://ameblo.jp/hayabusa1043/entry-12786543615.html",
        "kind": "fan-blog"
      },
      {
        "label": "おしたび（SPBS本店）",
        "url": "https://oshitabi.net/spots/vbW73nc3rtvJysKb4lE5",
        "kind": "fan-site"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "ladybugs-flower-shop--fr1-0020",
    "spotId": "ladybugs-flower-shop",
    "kind": "mv",
    "title": "＝LOVE「この空がトリガー」MV（13th シングル）",
    "date": "2023",
    "datePrecision": "year",
    "songIds": [
      "kono-sora-ga-trigger"
    ],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "花屋で働く大場花菜の場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ2件が一致",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「この空がトリガー」MVロケ地",
        "url": "https://miruwz7.blog.jp/archives/20794308.html",
        "kind": "fan-blog"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その28」",
        "url": "https://ameblo.jp/hayabusa1043/entry-12786543615.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "hachiman-bashi-yoyogi--fr1-0021",
    "spotId": "hachiman-bashi-yoyogi",
    "kind": "mv",
    "title": "＝LOVE「この空がトリガー」MV（13th シングル）",
    "date": "2023",
    "datePrecision": "year",
    "songIds": [
      "kono-sora-ga-trigger"
    ],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "佐々木舞香が走り去る場面の橋",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ2件が一致",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「この空がトリガー」MVロケ地",
        "url": "https://miruwz7.blog.jp/archives/20794308.html",
        "kind": "fan-blog"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その28」",
        "url": "https://ameblo.jp/hayabusa1043/entry-12786543615.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "miraikan-taimei--fr1-0023",
    "spotId": "miraikan-taimei",
    "kind": "mv",
    "title": "＝LOVE「この空がトリガー」MV（13th シングル）",
    "date": "2023",
    "datePrecision": "year",
    "songIds": [
      "kono-sora-ga-trigger"
    ],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "学校の屋上・教室の場面、齋藤樹愛羅が髪を切る場面（グループの場面）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ2件が一致（屋上の形）",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「この空がトリガー」MVロケ地",
        "url": "https://miruwz7.blog.jp/archives/20794308.html",
        "kind": "fan-blog"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その28」",
        "url": "https://ameblo.jp/hayabusa1043/entry-12786543615.html",
        "kind": "fan-blog"
      },
      {
        "label": "おしたび（みらい館大明）",
        "url": "https://oshitabi.net/spots/bi8WPpmP1eYhCLKjSOgQ",
        "kind": "fan-site"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "asakusa-kaminarimon-nakamise--fr1-0025",
    "spotId": "asakusa-kaminarimon-nakamise",
    "kind": "photobook",
    "title": "＝LOVE 5th Anniversary BOOK『STORYs』（メンバー別の撮影）",
    "date": "2022",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "otoshima-risa"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "音嶋莉沙のページの写真（既存の場所に関連を足す）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ2件が一致（音嶋莉沙のソロ企画『浅草デート日和』の撮影地）",
    "sources": [
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その23」",
        "url": "https://ameblo.jp/hayabusa1043/entry-12763337103.html",
        "kind": "fan-blog"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？「＝LOVE 5th Anniversary BOOK｢STORYs｣」",
        "url": "https://miruwz7.blog.jp/archives/27941389.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "kissa-kishido-yotsuya--fr1-0026",
    "spotId": "kissa-kishido-yotsuya",
    "kind": "photobook",
    "title": "＝LOVE 5th Anniversary BOOK『STORYs』（メンバー別の撮影）",
    "date": "2022",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "oba-hana"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "大場花菜のページの写真",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ2件が一致（大場花菜のソロ企画『レトロな純喫茶にて』）。今の営業は要確認",
    "sources": [
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その23」",
        "url": "https://ameblo.jp/hayabusa1043/entry-12763337103.html",
        "kind": "fan-blog"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？「＝LOVE 5th Anniversary BOOK｢STORYs｣」",
        "url": "https://miruwz7.blog.jp/archives/27941389.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "bar-tambi-ebisu--fr1-0027",
    "spotId": "bar-tambi-ebisu",
    "kind": "photobook",
    "title": "＝LOVE 5th Anniversary BOOK『STORYs』（メンバー別の撮影）",
    "date": "2022",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "大谷映美里のページの写真",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ2件が一致（大谷映美里のソロ企画『大人の嗜みはBARから』）。今の営業は要確認",
    "sources": [
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その23」",
        "url": "https://ameblo.jp/hayabusa1043/entry-12763337103.html",
        "kind": "fan-blog"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？「＝LOVE 5th Anniversary BOOK｢STORYs｣」",
        "url": "https://miruwz7.blog.jp/archives/27941389.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "shibuya-bowling--fr1-0029",
    "spotId": "shibuya-bowling",
    "kind": "bonus-video",
    "title": "＝LOVE 21st シングル『恋、はじめました。』Type A・B 特典映像『齋藤樹愛羅presents 東京プレミアムツアー』",
    "date": "2026",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "saito-kiara"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=6TDaGcSbm9M",
    "timeSeconds": null,
    "scene": "ボウリングの場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログが特典映像の画面と施設を照合（1件）。公式の YouTube EDIT あり",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「齋藤樹愛羅presents 東京プレミアムツアー」",
        "url": "https://miruwz7.blog.jp/archives/30759427.html",
        "kind": "fan-blog"
      },
      {
        "label": "＝LOVE 公式 YouTube（特典映像の YouTube EDIT）",
        "url": "https://www.youtube.com/watch?v=6TDaGcSbm9M",
        "kind": "official"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "tokyo-heliport--fr1-0030",
    "spotId": "tokyo-heliport",
    "kind": "bonus-video",
    "title": "＝LOVE 21st シングル『恋、はじめました。』Type A・B 特典映像『齋藤樹愛羅presents 東京プレミアムツアー』",
    "date": "2026",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "saito-kiara"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=6TDaGcSbm9M",
    "timeSeconds": null,
    "scene": "ヘリコプター遊覧の出発地の場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログが特典映像の画面と施設を照合（1件）。公式の YouTube EDIT あり",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「齋藤樹愛羅presents 東京プレミアムツアー」",
        "url": "https://miruwz7.blog.jp/archives/30759427.html",
        "kind": "fan-blog"
      },
      {
        "label": "＝LOVE 公式 YouTube（特典映像の YouTube EDIT）",
        "url": "https://www.youtube.com/watch?v=6TDaGcSbm9M",
        "kind": "official"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "symphony-cruise-hinode--fr1-0031",
    "spotId": "symphony-cruise-hinode",
    "kind": "bonus-video",
    "title": "＝LOVE 21st シングル『恋、はじめました。』Type A・B 特典映像『齋藤樹愛羅presents 東京プレミアムツアー』",
    "date": "2026",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "saito-kiara"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=6TDaGcSbm9M",
    "timeSeconds": null,
    "scene": "レストラン船のクルーズの場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログが特典映像の画面と施設を照合（1件）。公式の YouTube EDIT あり",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「齋藤樹愛羅presents 東京プレミアムツアー」",
        "url": "https://miruwz7.blog.jp/archives/30759427.html",
        "kind": "fan-blog"
      },
      {
        "label": "＝LOVE 公式 YouTube（特典映像の YouTube EDIT）",
        "url": "https://www.youtube.com/watch?v=6TDaGcSbm9M",
        "kind": "official"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "tokyo-tower--fr1-0032",
    "spotId": "tokyo-tower",
    "kind": "bonus-video",
    "title": "＝LOVE 21st シングル『恋、はじめました。』Type A・B 特典映像『齋藤樹愛羅presents 東京プレミアムツアー』",
    "date": "2026",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "saito-kiara"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=6TDaGcSbm9M",
    "timeSeconds": null,
    "scene": "ツアーの立ち寄り先（既存の場所に関連を足す）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「齋藤樹愛羅presents 東京プレミアムツアー」",
        "url": "https://miruwz7.blog.jp/archives/30759427.html",
        "kind": "fan-blog"
      },
      {
        "label": "＝LOVE 公式 YouTube（特典映像の YouTube EDIT）",
        "url": "https://www.youtube.com/watch?v=6TDaGcSbm9M",
        "kind": "official"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "sapporo-jogai-ichiba--fr1-0033",
    "spotId": "sapporo-jogai-ichiba",
    "kind": "bonus-video",
    "title": "＝LOVE 13th シングル『この空がトリガー』特典映像『イコラブ社員旅行 in 北海道』",
    "date": "2023",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "oba-hana",
      "otoshima-risa",
      "saito-kiara",
      "sasaki-maika",
      "takamatsu-hitomi",
      "takiwaki-shoko",
      "noguchi-iori",
      "morohashi-sana",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "市場を歩く場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件が特典映像の画面と店・施設を照合",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「13th 特典 イコラブ社員旅行 in 北海道」",
        "url": "https://miruwz7.blog.jp/archives/25196601.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "sapporo-jogai-ichiba--fr1-0034",
    "spotId": "sapporo-jogai-ichiba",
    "kind": "bonus-video",
    "title": "＝LOVE 13th シングル『この空がトリガー』特典映像『イコラブ社員旅行 in 北海道』",
    "date": "2023",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "oba-hana",
      "otoshima-risa",
      "saito-kiara",
      "sasaki-maika",
      "takamatsu-hitomi",
      "takiwaki-shoko",
      "noguchi-iori",
      "morohashi-sana",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "海鮮丼を食べる場面（メンバーごとの注文がブログに書かれている）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件が特典映像の画面と店・施設を照合",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「13th 特典 イコラブ社員旅行 in 北海道」",
        "url": "https://miruwz7.blog.jp/archives/25196601.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "sapporo-hitsujigaoka--fr1-0035",
    "spotId": "sapporo-hitsujigaoka",
    "kind": "bonus-video",
    "title": "＝LOVE 13th シングル『この空がトリガー』特典映像『イコラブ社員旅行 in 北海道』",
    "date": "2023",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "oba-hana",
      "otoshima-risa",
      "saito-kiara",
      "sasaki-maika",
      "takamatsu-hitomi",
      "takiwaki-shoko",
      "noguchi-iori",
      "morohashi-sana",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "展望台の場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件が特典映像の画面と店・施設を照合",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「13th 特典 イコラブ社員旅行 in 北海道」",
        "url": "https://miruwz7.blog.jp/archives/25196601.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "fushimi-inari-sapporo--fr1-0036",
    "spotId": "fushimi-inari-sapporo",
    "kind": "bonus-video",
    "title": "＝LOVE 13th シングル『この空がトリガー』特典映像『イコラブ社員旅行 in 北海道』",
    "date": "2023",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "oba-hana",
      "otoshima-risa",
      "saito-kiara",
      "sasaki-maika",
      "takamatsu-hitomi",
      "takiwaki-shoko",
      "noguchi-iori",
      "morohashi-sana",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "神社の場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件が特典映像の画面と店・施設を照合",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「13th 特典 イコラブ社員旅行 in 北海道」",
        "url": "https://miruwz7.blog.jp/archives/25196601.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "shiroi-koibito-park--fr1-0037",
    "spotId": "shiroi-koibito-park",
    "kind": "bonus-video",
    "title": "＝LOVE 13th シングル『この空がトリガー』特典映像『イコラブ社員旅行 in 北海道』",
    "date": "2023",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "oba-hana",
      "otoshima-risa",
      "saito-kiara",
      "sasaki-maika",
      "takamatsu-hitomi",
      "takiwaki-shoko",
      "noguchi-iori",
      "morohashi-sana",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "見学・体験の場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件が特典映像の画面と店・施設を照合",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「13th 特典 イコラブ社員旅行 in 北海道」",
        "url": "https://miruwz7.blog.jp/archives/25196601.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "okami-soup-sapporo--fr1-0038",
    "spotId": "okami-soup-sapporo",
    "kind": "bonus-video",
    "title": "＝LOVE 13th シングル『この空がトリガー』特典映像『イコラブ社員旅行 in 北海道』",
    "date": "2023",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "oba-hana",
      "otoshima-risa",
      "saito-kiara",
      "sasaki-maika",
      "takamatsu-hitomi",
      "takiwaki-shoko",
      "noguchi-iori",
      "morohashi-sana",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "スープカレーを食べる場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件が特典映像の画面と店・施設を照合",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「13th 特典 イコラブ社員旅行 in 北海道」",
        "url": "https://miruwz7.blog.jp/archives/25196601.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "rojiura-cafe-sapporo--fr1-0039",
    "spotId": "rojiura-cafe-sapporo",
    "kind": "bonus-video",
    "title": "＝LOVE 13th シングル『この空がトリガー』特典映像『イコラブ社員旅行 in 北海道』",
    "date": "2023",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "oba-hana",
      "otoshima-risa",
      "saito-kiara",
      "sasaki-maika",
      "takamatsu-hitomi",
      "takiwaki-shoko",
      "noguchi-iori",
      "morohashi-sana",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "カフェの場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件が特典映像の画面と店・施設を照合",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「13th 特典 イコラブ社員旅行 in 北海道」",
        "url": "https://miruwz7.blog.jp/archives/25196601.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "kawagoe-kanetsuki-dori--fr1-0041",
    "spotId": "kawagoe-kanetsuki-dori",
    "kind": "bonus-video",
    "title": "＝LOVE 17th シングル『絶対アイドル辞めないで』特典映像『イコラブ社員旅行 in 埼玉 〜川越・大正ロマン編、西武園・昭和レトロ編』",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "川越の街を歩く場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件が特典映像の画面と照合",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「17th 特典 イコラブ社員旅行 in 埼玉」",
        "url": "https://miruwz7.blog.jp/archives/25196885.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "kawagoe-kashiya-yokocho--fr1-0042",
    "spotId": "kawagoe-kashiya-yokocho",
    "kind": "bonus-video",
    "title": "＝LOVE 17th シングル『絶対アイドル辞めないで』特典映像『イコラブ社員旅行 in 埼玉 〜川越・大正ロマン編、西武園・昭和レトロ編』",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "駄菓子・菓子店を回る場面（ブログは駄菓子江戸屋・菓匠右門などの店を挙げる）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件が特典映像の画面と照合",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「17th 特典 イコラブ社員旅行 in 埼玉」",
        "url": "https://miruwz7.blog.jp/archives/25196885.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "rika-wafuku-kawagoe--fr1-0043",
    "spotId": "rika-wafuku-kawagoe",
    "kind": "bonus-video",
    "title": "＝LOVE 17th シングル『絶対アイドル辞めないで』特典映像『イコラブ社員旅行 in 埼玉 〜川越・大正ロマン編、西武園・昭和レトロ編』",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "着物に着替える場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件が特典映像の画面と照合",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「17th 特典 イコラブ社員旅行 in 埼玉」",
        "url": "https://miruwz7.blog.jp/archives/25196885.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "seibuen-yuenchi--fr1-0044",
    "spotId": "seibuen-yuenchi",
    "kind": "bonus-video",
    "title": "＝LOVE 17th シングル『絶対アイドル辞めないで』特典映像『イコラブ社員旅行 in 埼玉 〜川越・大正ロマン編、西武園・昭和レトロ編』",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "昭和レトロの街並みのエリアの場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件が特典映像の画面と照合",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「17th 特典 イコラブ社員旅行 in 埼玉」",
        "url": "https://miruwz7.blog.jp/archives/25196885.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "seibuen-yuenchi--fr1-0045",
    "spotId": "seibuen-yuenchi",
    "kind": "mv",
    "title": "＝LOVE「夏祭り恋慕う」MV（9th シングル c/w）",
    "date": "2021",
    "datePrecision": "year",
    "songIds": [
      "natsumatsuri-koishitau"
    ],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "花火の場面と、隣の西武園競輪場の駐車場のダンスの場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのブログ1件（＋それを元にしたデータベース）。所澤神明社（既存）と同じ MV",
    "sources": [
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その19」",
        "url": "https://ameblo.jp/hayabusa1043/entry-12693966708.html",
        "kind": "fan-blog"
      },
      {
        "label": "おしたび（西武園ゆうえんち）",
        "url": "https://oshitabi.net/spots/tyN3U8wGnpAxfAf0SWEX",
        "kind": "fan-site"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "miyajima-itsukushima--fr1-0046",
    "spotId": "miyajima-itsukushima",
    "kind": "bonus-video",
    "title": "＝LOVE 16th シングル『呪って呪って』特典映像『イコラブ社員旅行 広島満喫ツアー』",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "oba-hana",
      "otoshima-risa",
      "saito-kiara",
      "sasaki-maika",
      "takamatsu-hitomi",
      "takiwaki-shoko",
      "noguchi-iori",
      "morohashi-sana",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "宮島の表参道商店街・厳島神社・豊国神社の前などを回る場面（既存の場所に関連を足す）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件。宮島は店の名前が多数で一致（宮島伝統産業会館・やまだ屋などに再生位置つきの画面）",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「16th 特典 イコラブ社員旅行 広島満喫ツアー」",
        "url": "https://miruwz7.blog.jp/archives/25196612.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "funasei-kitashinagawa--fr1-0049",
    "spotId": "funasei-kitashinagawa",
    "kind": "bonus-video",
    "title": "＝LOVE 14th シングル『ナツマトぺ』特典映像『イコラブ社員旅行 〜夏先取り！納涼・屋形船party編、流しそうめん編』",
    "date": "2023",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "屋形船のパーティーの場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「14th 特典 納涼・屋形船party編、流しそうめん編」",
        "url": "https://miruwz7.blog.jp/archives/25196608.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "watashi-no-inaka-yato-kobo--fr1-0050",
    "spotId": "watashi-no-inaka-yato-kobo",
    "kind": "bonus-video",
    "title": "＝LOVE 14th シングル『ナツマトぺ』特典映像『イコラブ社員旅行 〜夏先取り！納涼・屋形船party編、流しそうめん編』",
    "date": "2023",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "流しそうめんの場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「14th 特典 納涼・屋形船party編、流しそうめん編」",
        "url": "https://miruwz7.blog.jp/archives/25196608.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "matayoshi-coffee-farm--fr1-0052",
    "spotId": "matayoshi-coffee-farm",
    "kind": "bonus-video",
    "title": "＝LOVE 12th シングル『Be Selfish』特典映像『イコラブ社員旅行 in 沖縄』",
    "date": "2022",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "ジップライン・バギーで遊ぶ場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ2件が一致",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「12th 特典 イコラブ社員旅行 in 沖縄」",
        "url": "https://miruwz7.blog.jp/archives/25196588.html",
        "kind": "fan-blog"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その27」",
        "url": "https://ameblo.jp/hayabusa1043/entry-12767256787.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "senrigan-komaba--fr1-0058",
    "spotId": "senrigan-komaba",
    "kind": "youtube",
    "title": "大谷映美里 YouTube「みりにゃと申します。」【ラー活】大好きな二郎系ラーメンで優勝してきた【千里眼】ほか（千里眼の回 2本）",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "動画の撮影場所（店内）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "動画の題名に店名（店舗は駒場の1か所）。ファンのブログが住所を添える",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「大好きな二郎系ラーメンで優勝してきた【千里眼】」",
        "url": "https://miruwz7.blog.jp/archives/25164468.html",
        "kind": "fan-blog"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？「千里眼で念願のニンニクザンマイ食べてきた」",
        "url": "https://miruwz7.blog.jp/archives/25164645.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "poppoya-suidobashi--fr1-0059",
    "spotId": "poppoya-suidobashi",
    "kind": "youtube",
    "title": "大谷映美里 YouTube「みりにゃと申します。」【二郎系ラーメン】愛してやまないみりにゃの推し麺【ぽっぽっ屋】",
    "date": "2025",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "動画の撮影場所（店内）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "題名に店名。複数店舗のうち水道橋店とするのはファンのブログ1件",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「愛してやまないみりにゃの推し麺【ぽっぽっ屋】」",
        "url": "https://miruwz7.blog.jp/archives/29017970.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "gigo-shinjuku-kabukicho--fr1-0061",
    "spotId": "gigo-shinjuku-kabukicho",
    "kind": "youtube",
    "title": "大谷映美里 YouTube「みりにゃと申します。」念願の火鍋屋さんに来て緊急で動画を回しました",
    "date": "2026",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "動画の撮影場所（店内）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのブログが店舗を特定。おしたびは同じ説（独立は1件）",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「念願の火鍋屋さんに来て緊急で動画を回しました」",
        "url": "https://miruwz7.blog.jp/archives/29761939.html",
        "kind": "fan-blog"
      },
      {
        "label": "おしたび（スポットのデータベース）",
        "url": "https://oshitabi.net/spots/h0YjQy0faSl9g3jIUy0v",
        "kind": "fan-site"
      },
      {
        "label": "みりにゃと申します。（動画）",
        "url": "https://youtu.be/eMXdBOC3YE4",
        "kind": "official"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "misokin-ikebukuro--fr1-0062",
    "spotId": "misokin-ikebukuro",
    "kind": "youtube",
    "title": "大谷映美里 YouTube「みりにゃと申します。」みそきん店主と朝ラー活【ヒカキンさん】",
    "date": "2026",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "動画の撮影場所（店内）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "題名に『みそきん』。店舗の特定はファン（独立は1件）",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「みそきん店主と朝ラー活【ヒカキンさん】」",
        "url": "https://miruwz7.blog.jp/archives/29641624.html",
        "kind": "fan-blog"
      },
      {
        "label": "おしたび（スポットのデータベース）",
        "url": "https://oshitabi.net/spots/Ubec3akSxQ6WMAJv60BS",
        "kind": "fan-site"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "shiba-park--fr1-0067",
    "spotId": "shiba-park",
    "kind": "youtube",
    "title": "大谷映美里 YouTube「みりにゃと申します。」みりにゃ流かわいいクリスマスマーケットの過ごし方",
    "date": "2025",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "クリスマスマーケットを回る場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "題名にクリスマスマーケット。会場を芝公園とするのはファンのブログ1件（東京クリスマスマーケットの公式ページへのリンクつき）",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「みりにゃ流かわいいクリスマスマーケットの過ごし方」",
        "url": "https://miruwz7.blog.jp/archives/29130076.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "setapan-setagaya--fr1-0077",
    "spotId": "setapan-setagaya",
    "kind": "photobook",
    "title": "＝LOVE 5th Anniversary BOOK『STORYs』",
    "date": "2022",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "sasaki-maika"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "佐々木舞香のソロ企画『パン屋 de アルバイト体験!?』",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのブログ1件が店名を特定、もう1件も世田谷の店舗と推測（方向は一致）",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「＝LOVE 5th Anniversary BOOK｢STORYs｣」",
        "url": "https://miruwz7.blog.jp/archives/27941389.html",
        "kind": "fan-blog"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その23」",
        "url": "https://ameblo.jp/hayabusa1043/entry-12763337103.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "murasaki-mura--fr1-0078",
    "spotId": "murasaki-mura",
    "kind": "photobook",
    "title": "＝LOVE 5th Anniversary BOOK『STORYs』",
    "date": "2022",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "oba-hana",
      "noguchi-iori",
      "morohashi-sana"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "沖縄のグループのカット（WHITE PHOTO）。投稿で大場花菜・野口衣織・諸橋沙夏がタグづけ",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのブログ2件が同じ住所の施設を挙げる",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「＝LOVE 5th Anniversary BOOK｢STORYs｣」",
        "url": "https://miruwz7.blog.jp/archives/27941389.html",
        "kind": "fan-blog"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その23」",
        "url": "https://ameblo.jp/hayabusa1043/entry-12763337103.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "mission-beach-onna--fr1-0079",
    "spotId": "mission-beach-onna",
    "kind": "photobook",
    "title": "＝LOVE 5th Anniversary BOOK『STORYs』",
    "date": "2022",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "表紙・冒頭のビーチの写真",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのブログ2件が一致",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「＝LOVE 5th Anniversary BOOK｢STORYs｣」",
        "url": "https://miruwz7.blog.jp/archives/27941389.html",
        "kind": "fan-blog"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その23」",
        "url": "https://ameblo.jp/hayabusa1043/entry-12763337103.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "sunshine-aquarium--fr1-0080",
    "spotId": "sunshine-aquarium",
    "kind": "photobook",
    "title": "声優パラダイスR vol.31（齊藤なぎさ・齋藤樹愛羅の水族館デート企画）",
    "date": "2020",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "saito-nagisa",
      "saito-kiara"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "水族館デートの撮影企画（既存の場所に関連を足す）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのブログ1件。企画の内容（水族館デート）と一致。年は要確認",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「声優パラダイスR vol.31」",
        "url": "https://miruwz7.blog.jp/archives/27942178.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "sakuta-beach--fr1-0083",
    "spotId": "sakuta-beach",
    "kind": "photobook",
    "title": "週刊プレイボーイ 2017年38号（大谷映美里・髙松瞳・野口衣織）",
    "date": "2017",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "takamatsu-hitomi",
      "noguchi-iori"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "海辺のグラビアの撮影地（隣のハウススタジオ SUNDOWNER は除いた）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "同じ海岸が週プレのグラビア（2017）・『僕のヒロイン』MV（2022）・『あの子コンプレックス』ジャケット写真で、別々のファンの調査に出る。近くのハウススタジオを使う撮影の定番の浜",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「週プレ2017年9月18日号No.38」",
        "url": "https://miruwz7.blog.jp/archives/27942398.html",
        "kind": "fan-blog"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その22」",
        "url": "https://ameblo.jp/hayabusa1043/entry-12743709137.html",
        "kind": "fan-blog"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その21」",
        "url": "https://ameblo.jp/hayabusa1043/entry-12740769602.html",
        "kind": "fan-blog"
      },
      {
        "label": "おしたび（作田海水浴場）",
        "url": "https://oshitabi.net/spots/ZxmWBOmEU27CHwiUmj7m",
        "kind": "fan-site"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "cafe-shozo-kuroiso--fr1-0086",
    "spotId": "cafe-shozo-kuroiso",
    "kind": "tv",
    "title": "魅せます！とちブラ（とちぎテレビ・栃木県広報番組）2024 #1「とちぎdeカフェめぐり」",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "saito-kiara"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "カフェめぐりの1軒目のあたり（黒磯の SHOZO の店々。近くの CHUS・SHOZO 04 STORE もブログに）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の動画・告知で作品や出演は確かめられますが、場所の名前は公式に出ていません。",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「【とちブラ 2024 #1】とちぎdeカフェめぐり」",
        "url": "https://miruwz7.blog.jp/archives/26313494.html",
        "kind": "fan-blog"
      },
      {
        "label": "栃木県 公式 X（放送の告知）",
        "url": "https://x.com/pref_tochigi/status/1778697061380346332",
        "kind": "official"
      }
    ],
    "evidenceKind": "fan-research",
    "post": {
      "url": "https://x.com/pref_tochigi/status/1778697061380346332",
      "author": "栃木県 公式 X（放送の告知）",
      "postedAt": null,
      "platform": "x",
      "accessible": true
    },
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "good-news-neighbors--fr1-0087",
    "spotId": "good-news-neighbors",
    "kind": "tv",
    "title": "魅せます！とちブラ（とちぎテレビ・栃木県広報番組）2024 #1「とちぎdeカフェめぐり」",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "saito-kiara"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "カフェめぐり（同じ敷地の Norfolk Gallery・BROWN CHEESE BROTHER もブログに）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "県の公式 X が『バターのいとこ』を出し、ファンのブログが GOOD NEWS NEIGHBORS を挙げる。前回は見送り",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「【とちブラ 2024 #1】とちぎdeカフェめぐり」",
        "url": "https://miruwz7.blog.jp/archives/26313494.html",
        "kind": "fan-blog"
      },
      {
        "label": "栃木県 公式 X（放送の告知）",
        "url": "https://x.com/pref_tochigi/status/1778697061380346332",
        "kind": "official"
      }
    ],
    "evidenceKind": "fan-research",
    "post": {
      "url": "https://x.com/pref_tochigi/status/1778697061380346332",
      "author": "栃木県 公式 X（放送の告知）",
      "postedAt": null,
      "platform": "x",
      "accessible": true
    },
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "mashiko-tsukamoto--fr1-0088",
    "spotId": "mashiko-tsukamoto",
    "kind": "tv",
    "title": "魅せます！とちブラ 2025 #4「とちぎが誇る益子焼」",
    "date": "2025",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "saito-kiara"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=hDkMzCv9seg",
    "timeSeconds": null,
    "scene": "ロクロ体験の場面（とみられる）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "本人の X（ロクロ体験）と公式の放送回。体験の場所をつかもととするのはファンのブログ1件",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「【とちブラ 2025 #4】とちぎが誇る益子焼」",
        "url": "https://miruwz7.blog.jp/archives/27855148.html",
        "kind": "fan-blog"
      },
      {
        "label": "齋藤樹愛羅 公式 X（YouTube 公開の告知）",
        "url": "https://x.com/saitou_kiara/status/1920099092870647998",
        "kind": "official"
      },
      {
        "label": "栃木県公式チャンネル【とちブラ 2025 #4】",
        "url": "https://www.youtube.com/watch?v=hDkMzCv9seg",
        "kind": "official"
      }
    ],
    "evidenceKind": "fan-research",
    "post": {
      "url": "https://x.com/saitou_kiara/status/1920099092870647998",
      "author": "齋藤樹愛羅 公式 X（YouTube 公開の告知）",
      "postedAt": null,
      "platform": "x",
      "accessible": true
    },
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "michinoeki-takanezawa--fr1-0092",
    "spotId": "michinoeki-takanezawa",
    "kind": "tv",
    "title": "魅せます！とちブラ 2024 #29「とちぎの星」（県産米）",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "saito-kiara"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "県産米・米粉パン・米粉ジェラートを食べる場面（県の公式 X の内容とブログの対応）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのブログが県の公式 X（白米・米粉パン・米粉ジェラート）を引き、道の駅の店を挙げる",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「【とちブラ 2024 #29】とちぎの星」",
        "url": "https://miruwz7.blog.jp/archives/26313571.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "nasu-fishland--fr1-0093",
    "spotId": "nasu-fishland",
    "kind": "tv",
    "title": "魅せます！とちブラ 2025 #30「とちぎの自然と暮らし～釣りとゲストハウス～」",
    "date": "2025",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "saito-kiara"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "ニジマス釣り・渓流釣りと食事の場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「【とちブラ 2025 #30】とちぎの自然と暮らし」",
        "url": "https://miruwz7.blog.jp/archives/28871678.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "izu-panorama-park--fr1-0095",
    "spotId": "izu-panorama-park",
    "kind": "tv",
    "title": "=LOVEの夏休み！伊豆の旅【前編】（CS TBSチャンネル1／TBS）",
    "date": "2020",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "ロープウェイで山頂へ。景色を見ながら写真撮影とトーク",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "番組の公式紹介（どの編に誰が出たか・何をしたか）と、放送の紹介情報（価格.com）の店・施設名が合う（前編）。価格.com のページが今は開けないので推定にした",
    "sources": [
      {
        "label": "TBS・MBS 公式オンラインストア（番組紹介）",
        "url": "https://animaru.jp/anmr/shop/prg/ikolove",
        "kind": "official"
      },
      {
        "label": "価格.com テレビ紹介情報「=LOVEの夏休み～伊豆の旅～」",
        "url": "https://kakaku.com/tv/channel=6/programID=104547/",
        "kind": "other"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "leisure-center-yanagawa-shuzenji--fr1-0098",
    "spotId": "leisure-center-yanagawa-shuzenji",
    "kind": "tv",
    "title": "=LOVEの夏休み！伊豆の旅【中編】（CS TBSチャンネル1／TBS）",
    "date": "2020",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "oba-hana",
      "otoshima-risa"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "射的の罰ゲーム勝負（とみられる）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "番組の公式紹介（どの編に誰が出たか・何をしたか）と、放送の紹介情報（価格.com）の店・施設名が合う（中編）。価格.com のページが今は開けないので推定にした",
    "sources": [
      {
        "label": "TBS・MBS 公式オンラインストア（番組紹介）",
        "url": "https://animaru.jp/anmr/shop/prg/ikolove",
        "kind": "official"
      },
      {
        "label": "価格.com テレビ紹介情報「=LOVEの夏休み～伊豆の旅～」",
        "url": "https://kakaku.com/tv/channel=6/programID=104547/",
        "kind": "other"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "naminoue-gu--fr1-0106",
    "spotId": "naminoue-gu",
    "kind": "tv",
    "title": "アナザースカイ（日本テレビ）2026年4月18日 ＝LOVE 沖縄",
    "date": "2026",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "sasaki-maika",
      "noguchi-iori"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "国立競技場のライブの成功を祈願し、メンバーへのお守りを買う",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に神社の名前。ファンのブログも同じ",
    "sources": [
      {
        "label": "TVでた蔵（datazoo）アナザースカイ 2026/04/18 の放送内容",
        "url": "https://datazoo.jp/tv/%E3%82%A2%E3%83%8A%E3%82%B6%E3%83%BC%E3%82%B9%E3%82%AB%E3%82%A4/1861470",
        "kind": "other"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？「日テレ系『アナザースカイ』2026年4月18日放送」",
        "url": "https://miruwz7.blog.jp/archives/29888149.html",
        "kind": "fan-blog"
      },
      {
        "label": "＝LOVE 公式ニュース（アナザースカイ出演）",
        "url": "https://equal-love.jp/news/detail/11355",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "okinawa-convention-center--fr1-0108",
    "spotId": "okinawa-convention-center",
    "kind": "tv",
    "title": "アナザースカイ（日本テレビ）2026年4月18日 ＝LOVE 沖縄",
    "date": "2026",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "sasaki-maika",
      "noguchi-iori"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "前の年のライブ会場を2人で訪ねる（既存の場所に関連を足す）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "放送内容の記録に会場名",
    "sources": [
      {
        "label": "TVでた蔵（datazoo）アナザースカイ 2026/04/18 の放送内容",
        "url": "https://datazoo.jp/tv/%E3%82%A2%E3%83%8A%E3%82%B6%E3%83%BC%E3%82%B9%E3%82%AB%E3%82%A4/1861470",
        "kind": "other"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "nosoko-dake--fr1-0109",
    "spotId": "nosoko-dake",
    "kind": "tv",
    "title": "アナザースカイ（日本テレビ）2026年4月18日 ＝LOVE 沖縄",
    "date": "2026",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "oba-hana",
      "otoshima-risa",
      "saito-kiara",
      "sasaki-maika",
      "takamatsu-hitomi",
      "takiwaki-shoko",
      "noguchi-iori",
      "morohashi-sana",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "10人で登山（デビュー当初の登山企画の再挑戦）し、山頂の『願いが叶う岩』で国立競技場の成功を祈願",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に山の名前。ファンのブログ2件も同じ",
    "sources": [
      {
        "label": "TVでた蔵（datazoo）アナザースカイ 2026/04/18 の放送内容",
        "url": "https://datazoo.jp/tv/%E3%82%A2%E3%83%8A%E3%82%B6%E3%83%BC%E3%82%B9%E3%82%AB%E3%82%A4/1861470",
        "kind": "other"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？「日テレ系『アナザースカイ』2026年4月18日放送」",
        "url": "https://miruwz7.blog.jp/archives/29888149.html",
        "kind": "fan-blog"
      },
      {
        "label": "イコラブが行く石垣島【願いが叶う山】アナザースカイ聖地巡礼",
        "url": "https://wellbe-blog.net/anothersky-ishigaki-equallove-nosoko/",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "hamburg-to-hambagu-shibuya--fr1-0111",
    "spotId": "hamburg-to-hambagu-shibuya",
    "kind": "tv",
    "title": "ラヴィット！（TBS）2024年5月22日「すゑひろがりずの最新東京見聞録」",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "sasaki-maika"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "すゑひろがりず・インディアンスと『渋谷の超バズり映えハンバーグ』を食べるロケ",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に店名。ファンのブログも同じ",
    "sources": [
      {
        "label": "TVでた蔵（datazoo）ラヴィット！2024/05/22",
        "url": "https://datazoo.jp/n/%EF%BC%9DLOVE%E4%BD%90%E3%80%85%E6%9C%A8%E8%88%9E%E9%A6%99%E3%82%A4%E3%83%B3%E3%83%87%E3%82%A3%E3%82%A2%E3%83%B3%E3%82%B9%E5%8F%82%E6%88%A6%EF%BC%81%E3%81%99%E3%82%91%E3%81%B2%E3%82%8D%E3%81%8C%E3%82%8A%E3%81%9A%E3%81%AE%E6%9C%80%E6%96%B0%E6%9D%B1%E4%BA%AC%E8%A6%8B%E8%81%9E%E9%8C%B2/22534607",
        "kind": "other"
      },
      {
        "label": "推しカツハッピーライフ「佐々木舞香ちゃんが訪れたラヴィット！ロケ地を聖地巡礼したい！＠渋谷」",
        "url": "https://aitanidollife.com/%E3%82%A4%E3%82%B3%E3%83%A9%E3%83%96%E4%BD%90%E3%80%85%E6%9C%A8%E8%88%9E%E9%A6%99%E3%81%A1%E3%82%83%E3%82%93%E3%81%8C%E8%A8%AA%E3%82%8C%E3%81%9F%E3%83%A9%E3%83%B4%E3%82%A3%E3%83%83%E3%83%88%EF%BC%81/",
        "kind": "fan-blog"
      },
      {
        "label": "5/22「ラヴィット！」に佐々木舞香がVTR出演（ロケ）",
        "url": "https://ameblo.jp/tanmen2021/entry-12853055862.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "entsuji-zaka--fr2-0001",
    "spotId": "entsuji-zaka",
    "kind": "photobook",
    "title": "野口衣織ファースト写真集『君にしか教えない』（白夜書房）",
    "date": "2021",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "noguchi-iori"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "猫のTシャツ姿のカット・熊のぬいぐるみに目隠しするオフショット（坂のカーブ・T字のポールのあたり）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "独立したファン2人（ロケ地ブログ・note の訪問記）が同じ四谷三丁目〜赤坂の坂を挙げる。特徴のあるポールとカーブの形が一致すると書いている",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（野口衣織ファースト写真集『君にしか教えない』撮影地）",
        "url": "https://miruwz7.blog.jp/archives/21027362.html",
        "kind": "fan-blog"
      },
      {
        "label": "野口衣織1st写真集「君にしか教えない」ロケ地巡り@東京（note）",
        "url": "https://note.com/ioriritrainfi/n/n553732974ea6",
        "kind": "fan-note"
      },
      {
        "label": "白夜書房 『野口衣織ファースト写真集 君にしか教えない』紹介",
        "url": "https://www.byakuya-shobo.co.jp/book/b10024930.html",
        "kind": "official"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "motosuka-beach--fr2-0007",
    "spotId": "motosuka-beach",
    "kind": "mv",
    "title": "＝LOVE 髙松瞳「僕のヒロイン」MV（11th Single c/w）",
    "date": "2022",
    "datePrecision": "year",
    "songIds": [
      "boku-no-heroine"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=AJ1GQ-iLyEM",
    "timeSeconds": null,
    "scene": "海辺の場面（ブログは MV の 2:24・3:48 付近の画面を挙げる）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件が画面と浜を照らし合わせる。検索結果ではほかのファンのブログも九十九里の海辺のハウススタジオ付近と書く（同じ地域。URL は未確認）",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（僕のヒロイン）",
        "url": "https://miruwz7.blog.jp/archives/20793793.html",
        "kind": "fan-blog"
      },
      {
        "label": "＝LOVE 公式 YouTube「僕のヒロイン」MV",
        "url": "https://www.youtube.com/watch?v=AJ1GQ-iLyEM",
        "kind": "official"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "miyajima-itsukushima--fr2-0009",
    "spotId": "miyajima-itsukushima",
    "kind": "bonus-video",
    "title": "＝LOVE 16th Single『呪って呪って』特典映像「イコラブ社員旅行 広島満喫ツアー」",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "宮島の表参道商店街の食べ歩き（焼き牡蠣・あなごめし・揚げもみじ・カレーパンなど）・豊国神社・嚴島神社",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログが特典映像の画面と商店街の店（やまだ屋・紅葉堂・宮島伝統産業会館・勝谷菓子パン舗など）を照らし合わせる",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（16th 特典映像 広島満喫ツアー）",
        "url": "https://miruwz7.blog.jp/archives/25196612.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "sapporo-hitsujigaoka--fr2-0014",
    "spotId": "sapporo-hitsujigaoka",
    "kind": "bonus-video",
    "title": "＝LOVE 13th Single『この空がトリガー』特典映像「イコラブ社員旅行 in 北海道」",
    "date": "2023",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "展望台の場面（ブログは 0:45 の画面）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログが特典映像の画面（クラーク像の展望台）と照らし合わせる",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（13th 特典映像 社員旅行 in 北海道）",
        "url": "https://miruwz7.blog.jp/archives/25196601.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "shiroi-koibito-park--fr2-0015",
    "spotId": "shiroi-koibito-park",
    "kind": "bonus-video",
    "title": "＝LOVE 13th Single『この空がトリガー』特典映像「イコラブ社員旅行 in 北海道」",
    "date": "2023",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "ブログは 0:56 の画面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログが特典映像の画面と照らし合わせる",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（13th 特典映像 社員旅行 in 北海道）",
        "url": "https://miruwz7.blog.jp/archives/25196601.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "sapporo-jogai-ichiba--fr2-0016",
    "spotId": "sapporo-jogai-ichiba",
    "kind": "bonus-video",
    "title": "＝LOVE 13th Single『この空がトリガー』特典映像「イコラブ社員旅行 in 北海道」",
    "date": "2023",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "noguchi-iori",
      "morohashi-sana",
      "takiwaki-shoko",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "海鮮丼を食べる場面（ブログはメンバーごとの丼を書いている）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログが特典映像の画面と店を照らし合わせる",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（13th 特典映像 社員旅行 in 北海道）",
        "url": "https://miruwz7.blog.jp/archives/25196601.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "fushimi-inari-sapporo--fr2-0017",
    "spotId": "fushimi-inari-sapporo",
    "kind": "bonus-video",
    "title": "＝LOVE 13th Single『この空がトリガー』特典映像「イコラブ社員旅行 in 北海道」",
    "date": "2023",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "鳥居の参道の場面（ブログは 0:47・0:49 の画面）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログが特典映像の画面と照らし合わせる",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（13th 特典映像 社員旅行 in 北海道）",
        "url": "https://miruwz7.blog.jp/archives/25196601.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "funasei-kitashinagawa--fr2-0020",
    "spotId": "funasei-kitashinagawa",
    "kind": "bonus-video",
    "title": "＝LOVE 14th Single『ナツマトぺ』特典映像「イコラブ社員旅行 〜夏先取り！納涼・屋形船party編・流しそうめん編」",
    "date": "2023",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "屋形船のパーティーの場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログが特典映像の画面と船宿を照らし合わせる（画面2枚）",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（14th 特典映像 屋形船・流しそうめん）",
        "url": "https://miruwz7.blog.jp/archives/25196608.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "watashi-no-inaka-yato-kobo--fr2-0021",
    "spotId": "watashi-no-inaka-yato-kobo",
    "kind": "bonus-video",
    "title": "＝LOVE 14th Single『ナツマトぺ』特典映像「イコラブ社員旅行 〜夏先取り！納涼・屋形船party編・流しそうめん編」",
    "date": "2023",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "流しそうめんの場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログが特典映像の画面と里山体験の施設を照らし合わせる（画面2枚）",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（14th 特典映像 屋形船・流しそうめん）",
        "url": "https://miruwz7.blog.jp/archives/25196608.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "kawagoe-kashiya-yokocho--fr2-0022",
    "spotId": "kawagoe-kashiya-yokocho",
    "kind": "bonus-video",
    "title": "＝LOVE 17th Single『絶対アイドル辞めないで』特典映像「イコラブ社員旅行 in 埼玉 〜川越・大正ロマン編／西武園・昭和レトロ編」",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "着物で食べ歩きの場面（着物レンタル 梨花和服・駄菓子江戸屋・抹茶あらた・小川藤・glass Art Blue Moon など）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログが特典映像の画面と店を照らし合わせる（店ごとに画面）。川越市のロケーションライブラリーにも鐘つき通りの案内",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（17th 特典映像 埼玉 川越・西武園）",
        "url": "https://miruwz7.blog.jp/archives/25196885.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "kawaguchiko-music-forest--fr2-0024",
    "spotId": "kawaguchiko-music-forest",
    "kind": "bonus-video",
    "title": "＝LOVE 19th Single『ラブソングに襲われる』特典映像「イコラブ最強ペア決定戦 in 河口湖」",
    "date": "2025",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "特典映像の場面（ブログは 52:41 の画面）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "前の調査で、施設の撮影実績に同シングル Type-B の特典映像が載っていると記録（RESEARCH_LOG のラブソングに襲われるの行）＋ファンのブログ",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（19th 特典映像 最強ペア決定戦 in 河口湖）",
        "url": "https://miruwz7.blog.jp/archives/28648460.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "country-lake-systems--fr2-0025",
    "spotId": "country-lake-systems",
    "kind": "bonus-video",
    "title": "＝LOVE 19th Single『ラブソングに襲われる』特典映像「イコラブ最強ペア決定戦 in 河口湖」",
    "date": "2025",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "湖の体験の場面（ブログは 19:58 の画面）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（19th 特典映像 最強ペア決定戦 in 河口湖）",
        "url": "https://miruwz7.blog.jp/archives/28648460.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "houtou-kenkyujo--fr2-0026",
    "spotId": "houtou-kenkyujo",
    "kind": "bonus-video",
    "title": "＝LOVE 19th Single『ラブソングに襲われる』特典映像「イコラブ最強ペア決定戦 in 河口湖」",
    "date": "2025",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "ほうとう作りの場面（ブログは 52:50 の画面）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（19th 特典映像 最強ペア決定戦 in 河口湖）",
        "url": "https://miruwz7.blog.jp/archives/28648460.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "tobu-world-square--fr2-0028",
    "spotId": "tobu-world-square",
    "kind": "bonus-video",
    "title": "＝LOVE 7th Single『CAMEO』特典映像「イコラブ＆ノイミー社員旅行2020 in 雪山」",
    "date": "2020",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "ミニチュアの世界遺産の前の場面（予告編の画面）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログが予告編（冒頭7分の公開分）の画面と照らし合わせる",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（7th 特典映像 社員旅行2020 in 雪山）",
        "url": "https://miruwz7.blog.jp/archives/25196513.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "nikko-yumoto-ski--fr2-0029",
    "spotId": "nikko-yumoto-ski",
    "kind": "bonus-video",
    "title": "＝LOVE 7th Single『CAMEO』特典映像「イコラブ＆ノイミー社員旅行2020 in 雪山」",
    "date": "2020",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "雪山の場面（予告編の画面）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログが予告編の画面と照らし合わせる",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（7th 特典映像 社員旅行2020 in 雪山）",
        "url": "https://miruwz7.blog.jp/archives/25196513.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "hasedera-kamakura--fr2-0032",
    "spotId": "hasedera-kamakura",
    "kind": "bonus-video",
    "title": "＝LOVE 5th Single『探せ ダイヤモンドリリー』特典映像「イコラブ社員旅行2019 〜三浦半島・鎌倉篇〜」",
    "date": "2019",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "鎌倉の観光の場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（5th 特典映像 社員旅行2019 三浦半島・鎌倉）",
        "url": "https://miruwz7.blog.jp/archives/25196506.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "kuzuharaoka-jinja--fr2-0033",
    "spotId": "kuzuharaoka-jinja",
    "kind": "bonus-video",
    "title": "＝LOVE 5th Single『探せ ダイヤモンドリリー』特典映像「イコラブ社員旅行2019 〜三浦半島・鎌倉篇〜」",
    "date": "2019",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "縁結びの神社の場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（5th 特典映像 社員旅行2019 三浦半島・鎌倉）",
        "url": "https://miruwz7.blog.jp/archives/25196506.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "hongakuji-ebisudo--fr2-0034",
    "spotId": "hongakuji-ebisudo",
    "kind": "bonus-video",
    "title": "＝LOVE 5th Single『探せ ダイヤモンドリリー』特典映像「イコラブ社員旅行2019 〜三浦半島・鎌倉篇〜」",
    "date": "2019",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "鎌倉の観光の場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（5th 特典映像 社員旅行2019 三浦半島・鎌倉）",
        "url": "https://miruwz7.blog.jp/archives/25196506.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "shirakobato-suijo-park--fr2-0041",
    "spotId": "shirakobato-suijo-park",
    "kind": "bonus-video",
    "title": "＝LOVE 10th Single『The 5th』特典映像「イコラブ社員研修〜鬼ごっこ激走編・対決編〜」",
    "date": "2021",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "鬼ごっこの場面（ダイジェストの 0:03 の画面）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（ダイジェストの画面と公園を照らし合わせ）",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（10th 特典映像 社員研修 鬼ごっこ）",
        "url": "https://miruwz7.blog.jp/archives/25196534.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "arc-de-triomphe-paris--fr2-0044",
    "spotId": "arc-de-triomphe-paris",
    "kind": "bonus-video",
    "title": "＝LOVE 4th Single『Want you！Want you！』特典映像「イコラブ おフランス旅行記」",
    "date": "2018",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "パリ観光の場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（4th 特典映像 おフランス旅行記）",
        "url": "https://miruwz7.blog.jp/archives/25196416.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "paris-nord-villepinte--fr2-0046",
    "spotId": "paris-nord-villepinte",
    "kind": "bonus-video",
    "title": "＝LOVE 4th Single『Want you！Want you！』特典映像「イコラブ おフランス旅行記」",
    "date": "2018",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "JAPAN EXPO の場面（特典映像）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（4th 特典映像 おフランス旅行記）",
        "url": "https://miruwz7.blog.jp/archives/25196416.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "tenkubashi-station--fr2-0060",
    "spotId": "tenkubashi-station",
    "kind": "mv",
    "title": "＝LOVE「どこが好きか言って」MV（15th Single c/w）",
    "date": "2023",
    "datePrecision": "year",
    "songIds": [
      "doko-ga-suki-ka-itte"
    ],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "駅前のバス停の場面（ブログに画面複数）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（どこが好きか言って）",
        "url": "https://miruwz7.blog.jp/archives/22657005.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "himaneki-hiroba-ondo--fr2-0066",
    "spotId": "himaneki-hiroba-ondo",
    "kind": "tv",
    "title": "旅ランTV #2 呉・江田島編（広島ホームテレビ）",
    "date": "2022",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "ランニング・立ち寄りの場面（ブログは場面を書いていない）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #2 呉・江田島編）",
        "url": "https://miruwz7.blog.jp/archives/28117066.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "iruka-kaigan-etajima--fr2-0067",
    "spotId": "iruka-kaigan-etajima",
    "kind": "tv",
    "title": "旅ランTV #2 呉・江田島編（広島ホームテレビ）",
    "date": "2022",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "ランニング・立ち寄りの場面（ブログは場面を書いていない）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #2 呉・江田島編）",
        "url": "https://miruwz7.blog.jp/archives/28117066.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "minatomachi-coffee-kure--fr2-0069",
    "spotId": "minatomachi-coffee-kure",
    "kind": "tv",
    "title": "旅ランTV #2 呉・江田島編（広島ホームテレビ）",
    "date": "2022",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "カフェの場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #2 呉・江田島編）",
        "url": "https://miruwz7.blog.jp/archives/28117066.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "ujina-hatoba-park--fr2-0070",
    "spotId": "ujina-hatoba-park",
    "kind": "tv",
    "title": "旅ランTV 第3弾 宇品編（広島ホームテレビ）",
    "date": "2022",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "ランニング・立ち寄りの場面（ブログは場面を書いていない）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #3 宇品編）",
        "url": "https://miruwz7.blog.jp/archives/28117069.html",
        "kind": "fan-blog"
      },
      {
        "label": "広島ホームテレビ プレスリリース『旅ランTV』第3弾 宇品編",
        "url": "https://newscast.jp/news/4510051",
        "kind": "official"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "motoujina-park--fr2-0071",
    "spotId": "motoujina-park",
    "kind": "tv",
    "title": "旅ランTV 第3弾 宇品編（広島ホームテレビ）",
    "date": "2022",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "ランニング・立ち寄りの場面（ブログは場面を書いていない）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #3 宇品編）",
        "url": "https://miruwz7.blog.jp/archives/28117069.html",
        "kind": "fan-blog"
      },
      {
        "label": "広島ホームテレビ プレスリリース『旅ランTV』第3弾 宇品編",
        "url": "https://newscast.jp/news/4510051",
        "kind": "official"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "miyuki-sabo-ujina--fr2-0072",
    "spotId": "miyuki-sabo-ujina",
    "kind": "tv",
    "title": "旅ランTV 第3弾 宇品編（広島ホームテレビ）",
    "date": "2022",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "喫茶の場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #3 宇品編）",
        "url": "https://miruwz7.blog.jp/archives/28117069.html",
        "kind": "fan-blog"
      },
      {
        "label": "広島ホームテレビ プレスリリース『旅ランTV』第3弾 宇品編",
        "url": "https://newscast.jp/news/4510051",
        "kind": "official"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "ozekiyama-park-miyoshi--fr2-0073",
    "spotId": "ozekiyama-park-miyoshi",
    "kind": "tv",
    "title": "旅ランTV 第4弾 三次編（広島ホームテレビ）",
    "date": "2022",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "紅葉の名所の場面（ゴールの紅葉スポットの可能性）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #4 三次編）",
        "url": "https://miruwz7.blog.jp/archives/28117078.html",
        "kind": "fan-blog"
      },
      {
        "label": "プレスリリース 旅ランTV 三次編（紅葉のランニング旅）",
        "url": "https://www.atpress.ne.jp/news/9809957",
        "kind": "official"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "mochinoeki-miyoshi--fr2-0074",
    "spotId": "mochinoeki-miyoshi",
    "kind": "tv",
    "title": "旅ランTV 第4弾 三次編（広島ホームテレビ）",
    "date": "2022",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "餅の店の場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #4 三次編）",
        "url": "https://miruwz7.blog.jp/archives/28117078.html",
        "kind": "fan-blog"
      },
      {
        "label": "プレスリリース 旅ランTV 三次編（紅葉のランニング旅）",
        "url": "https://www.atpress.ne.jp/news/9809957",
        "kind": "official"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "senkoji-peak-onomichi--fr2-0076",
    "spotId": "senkoji-peak-onomichi",
    "kind": "tv",
    "title": "旅ランTV 第5弾 尾道編（広島ホームテレビ）",
    "date": "2023",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "高台からの絶景の場面（プレスリリースの「新たな絶景スポット」と合う）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件。プレスリリースの「高台からの絶景」「新たな絶景スポット」とも合う（PEAK は 2022 年に新しくなった展望台）",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #5 尾道編）",
        "url": "https://miruwz7.blog.jp/archives/28117085.html",
        "kind": "fan-blog"
      },
      {
        "label": "プレスリリース『旅ランTV』第5弾 尾道編",
        "url": "https://newscast.jp/news/2507669",
        "kind": "official"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "onomichi-hondori--fr2-0077",
    "spotId": "onomichi-hondori",
    "kind": "tv",
    "title": "旅ランTV 第5弾 尾道編（広島ホームテレビ）",
    "date": "2023",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "レトロな商店街を走る場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件。プレスリリースの「名物商店街」と合う",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #5 尾道編）",
        "url": "https://miruwz7.blog.jp/archives/28117085.html",
        "kind": "fan-blog"
      },
      {
        "label": "プレスリリース『旅ランTV』第5弾 尾道編",
        "url": "https://newscast.jp/news/2507669",
        "kind": "official"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "jikoji-ishidan-onomichi--fr2-0078",
    "spotId": "jikoji-ishidan-onomichi",
    "kind": "tv",
    "title": "旅ランTV 第5弾 尾道編（広島ホームテレビ）",
    "date": "2023",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "石段の場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #5 尾道編）",
        "url": "https://miruwz7.blog.jp/archives/28117085.html",
        "kind": "fan-blog"
      },
      {
        "label": "プレスリリース『旅ランTV』第5弾 尾道編",
        "url": "https://newscast.jp/news/2507669",
        "kind": "official"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "andu-onomichi--fr2-0079",
    "spotId": "andu-onomichi",
    "kind": "tv",
    "title": "旅ランTV 第5弾 尾道編（広島ホームテレビ）",
    "date": "2023",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "季節のスイーツの場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #5 尾道編）",
        "url": "https://miruwz7.blog.jp/archives/28117085.html",
        "kind": "fan-blog"
      },
      {
        "label": "プレスリリース『旅ランTV』第5弾 尾道編",
        "url": "https://newscast.jp/news/2507669",
        "kind": "official"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "hattendo-village--fr2-0080",
    "spotId": "hattendo-village",
    "kind": "tv",
    "title": "旅ランTV 第6弾 三原編（広島ホームテレビ）",
    "date": "2023",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "広島空港近くの施設の場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #6 三原編）",
        "url": "https://miruwz7.blog.jp/archives/28117101.html",
        "kind": "fan-blog"
      },
      {
        "label": "プレスリリース『旅ランTV』第6弾 三原編",
        "url": "https://newscast.jp/news/3249336",
        "kind": "official"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "buttsuji-mihara--fr2-0081",
    "spotId": "buttsuji-mihara",
    "kind": "tv",
    "title": "旅ランTV 第6弾 三原編（広島ホームテレビ）",
    "date": "2023",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "紅葉の名刹の場面（プレスリリースの「名所旧跡」）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #6 三原編）",
        "url": "https://miruwz7.blog.jp/archives/28117101.html",
        "kind": "fan-blog"
      },
      {
        "label": "プレスリリース『旅ランTV』第6弾 三原編",
        "url": "https://newscast.jp/news/3249336",
        "kind": "official"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "oshima-jinja-mihara--fr2-0082",
    "spotId": "oshima-jinja-mihara",
    "kind": "tv",
    "title": "旅ランTV 第6弾 三原編（広島ホームテレビ）",
    "date": "2023",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "ランニング・立ち寄りの場面（ブログは場面を書いていない）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #6 三原編）",
        "url": "https://miruwz7.blog.jp/archives/28117101.html",
        "kind": "fan-blog"
      },
      {
        "label": "プレスリリース『旅ランTV』第6弾 三原編",
        "url": "https://newscast.jp/news/3249336",
        "kind": "official"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "sunami-kaihin-park--fr2-0083",
    "spotId": "sunami-kaihin-park",
    "kind": "tv",
    "title": "旅ランTV 第6弾 三原編（広島ホームテレビ）",
    "date": "2023",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "海の場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #6 三原編）",
        "url": "https://miruwz7.blog.jp/archives/28117101.html",
        "kind": "fan-blog"
      },
      {
        "label": "プレスリリース『旅ランTV』第6弾 三原編",
        "url": "https://newscast.jp/news/3249336",
        "kind": "official"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "fudekageyama-observatory--fr2-0084",
    "spotId": "fudekageyama-observatory",
    "kind": "tv",
    "title": "旅ランTV 第6弾 三原編（広島ホームテレビ）",
    "date": "2023",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "急坂の先の絶景の場面（プレスリリースの表現と合う）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #6 三原編）",
        "url": "https://miruwz7.blog.jp/archives/28117101.html",
        "kind": "fan-blog"
      },
      {
        "label": "プレスリリース『旅ランTV』第6弾 三原編",
        "url": "https://newscast.jp/news/3249336",
        "kind": "official"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "aioi-bashi-hiroshima--fr2-0085",
    "spotId": "aioi-bashi-hiroshima",
    "kind": "tv",
    "title": "旅ランTV 第7弾 広島市編（広島ホームテレビ）",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "ランニング・立ち寄りの場面（ブログは場面を書いていない）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #7 広島市編）",
        "url": "https://miruwz7.blog.jp/archives/28117107.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "ujina-bashi--fr2-0086",
    "spotId": "ujina-bashi",
    "kind": "tv",
    "title": "旅ランTV 第7弾 広島市編（広島ホームテレビ）",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "ランニング・立ち寄りの場面（ブログは場面を書いていない）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #7 広島市編）",
        "url": "https://miruwz7.blog.jp/archives/28117107.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "archive-coffee-roasters--fr2-0087",
    "spotId": "archive-coffee-roasters",
    "kind": "tv",
    "title": "旅ランTV 第7弾 広島市編（広島ホームテレビ）",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "カフェの場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #7 広島市編）",
        "url": "https://miruwz7.blog.jp/archives/28117107.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "irifuneyama-park--fr2-0088",
    "spotId": "irifuneyama-park",
    "kind": "tv",
    "title": "旅ランTV 第8弾 呉編（広島ホームテレビ）",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "ランニング・立ち寄りの場面（ブログは場面を書いていない）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #8 呉市編）",
        "url": "https://miruwz7.blog.jp/archives/28117268.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "rekishi-no-mieru-oka--fr2-0089",
    "spotId": "rekishi-no-mieru-oka",
    "kind": "tv",
    "title": "旅ランTV 第8弾 呉編（広島ホームテレビ）",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "ランニング・立ち寄りの場面（ブログは場面を書いていない）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #8 呉市編）",
        "url": "https://miruwz7.blog.jp/archives/28117268.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "rengatei-kure--fr2-0091",
    "spotId": "rengatei-kure",
    "kind": "tv",
    "title": "旅ランTV 第8弾 呉編（広島ホームテレビ）",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "お好み焼きの場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #8 呉市編）",
        "url": "https://miruwz7.blog.jp/archives/28117268.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "hiroshima-letter-monument--fr2-0092",
    "spotId": "hiroshima-letter-monument",
    "kind": "tv",
    "title": "旅ランTV 第9弾 広島市編（広島ホームテレビ）",
    "date": "2025",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "ランニング・立ち寄りの場面（ブログは場面を書いていない）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #9 広島市編）",
        "url": "https://miruwz7.blog.jp/archives/28117354.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "hashimotocho-itsukushima-jinja--fr2-0093",
    "spotId": "hashimotocho-itsukushima-jinja",
    "kind": "tv",
    "title": "旅ランTV 第9弾 広島市編（広島ホームテレビ）",
    "date": "2025",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "ランニング・立ち寄りの場面（ブログは場面を書いていない）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #9 広島市編）",
        "url": "https://miruwz7.blog.jp/archives/28117354.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "kyobashigawa-promenade--fr2-0094",
    "spotId": "kyobashigawa-promenade",
    "kind": "tv",
    "title": "旅ランTV 第9弾 広島市編（広島ホームテレビ）",
    "date": "2025",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "ランニング・立ち寄りの場面（ブログは場面を書いていない）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #9 広島市編）",
        "url": "https://miruwz7.blog.jp/archives/28117354.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "tea-garden-pulpul--fr2-0095",
    "spotId": "tea-garden-pulpul",
    "kind": "tv",
    "title": "旅ランTV 第9弾 広島市編（広島ホームテレビ）",
    "date": "2025",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "カフェの場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #9 広島市編）",
        "url": "https://miruwz7.blog.jp/archives/28117354.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "neutralworks-hibiya--fr2-0096",
    "spotId": "neutralworks-hibiya",
    "kind": "tv",
    "title": "広島ホームテレビ開局55周年特番「旅ランTV」#10 東京編（皇居ラン）",
    "date": "2025",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "takiwaki-shoko",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "皇居ランの着替え・準備の場面（ランナーズステーションの可能性）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #10 宮島編・東京編）",
        "url": "https://miruwz7.blog.jp/archives/29430798.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "asushoku-kanda--fr2-0098",
    "spotId": "asushoku-kanda",
    "kind": "tv",
    "title": "広島ホームテレビ開局55周年特番「旅ランTV」#10 東京編（皇居ラン）",
    "date": "2025",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "takiwaki-shoko",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "ランの後の食事の場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #10 宮島編・東京編）",
        "url": "https://miruwz7.blog.jp/archives/29430798.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "nosoko-dake--fr2-0099",
    "spotId": "nosoko-dake",
    "kind": "tv",
    "title": "日本テレビ系「Google Pixel presents ANOTHER SKY（アナザースカイ）」＝LOVE 沖縄編",
    "date": "2026",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi",
      "takiwaki-shoko",
      "morohashi-sana",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "10人で登頂して国立競技場ライブの成功を祈願する場面",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "放送の告知記事（ナタリー）が全員で野底岳に登ったと書く。ファンのブログ2件（独立）も同じ",
    "sources": [
      {
        "label": "音楽ナタリー「＝LOVE『アナザースカイ』で沖縄へ」",
        "url": "https://natalie.mu/music/news/668129",
        "kind": "press"
      },
      {
        "label": "イコラブが行く石垣島【願いが叶う山】アナザースカイ聖地巡礼（個人ブログ）",
        "url": "https://wellbe-blog.net/anothersky-ishigaki-equallove-nosoko/",
        "kind": "fan-blog"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（アナザースカイ 2026年4月18日放送）",
        "url": "https://miruwz7.blog.jp/archives/29888149.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "naminoue-gu--fr2-0100",
    "spotId": "naminoue-gu",
    "kind": "tv",
    "title": "日本テレビ系「Google Pixel presents ANOTHER SKY（アナザースカイ）」＝LOVE 沖縄編",
    "date": "2026",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "noguchi-iori"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "佐々木舞香と2人で国立競技場ライブの成功を祈願する場面",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "放送の告知記事（ナタリー）が波上宮での祈願を書く。ファンのロケ地ブログも同じ",
    "sources": [
      {
        "label": "音楽ナタリー「＝LOVE『アナザースカイ』で沖縄へ」",
        "url": "https://natalie.mu/music/news/668129",
        "kind": "press"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（アナザースカイ 2026年4月18日放送）",
        "url": "https://miruwz7.blog.jp/archives/29888149.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "naha-cultural-arts-theater-nahart--fr2-0102",
    "spotId": "naha-cultural-arts-theater-nahart",
    "kind": "tv",
    "title": "日本テレビ系「Google Pixel presents ANOTHER SKY（アナザースカイ）」＝LOVE 沖縄編",
    "date": "2026",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "noguchi-iori"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "2022年の全国ツアー千秋楽の会場に立ち寄る場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ・検索結果の記事の要約",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（アナザースカイ 2026年4月18日放送）",
        "url": "https://miruwz7.blog.jp/archives/29888149.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "futaba-super-zero-mill--fr2-0106",
    "spotId": "futaba-super-zero-mill",
    "kind": "youtube",
    "title": "復興庁公式 YouTube「【MEETS！ふくしま】イコラブが福島の新たな魅力を発見する旅」",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=dioR0rwYuGQ",
    "timeSeconds": null,
    "scene": "タオルの撚糸工場・ショップ・カフェを訪ねる場面",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "復興庁のイベントレポートが動画の訪問先として名前を挙げる（公式）",
    "sources": [
      {
        "label": "復興庁「MEETS！三陸・常磐 ふくしまフェア＠イオンレイクタウンmori」イベントレポート",
        "url": "https://www.reconstruction.go.jp/fukko-pr/2018/fukushimanoima/tanoshimu/event/meets/aeon_er.html",
        "kind": "official"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（【イコノイ】福島県聖地まとめ）",
        "url": "https://miruwz7.blog.jp/archives/24245947.html",
        "kind": "fan-blog"
      },
      {
        "label": "復興庁公式 YouTube【MEETS！ふくしま】イコラブが福島の新たな魅力を発見する旅",
        "url": "https://www.youtube.com/watch?v=dioR0rwYuGQ",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "yumoto-station-iwaki--fr2-0110",
    "spotId": "yumoto-station-iwaki",
    "kind": "tv",
    "title": "KFB 福島放送 特番「イコラブ諸橋＆ノイミー菅波 ふくしまジモト推し！」",
    "date": "2023",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "番組のロケの場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（【イコノイ】福島県聖地まとめ）",
        "url": "https://miruwz7.blog.jp/archives/24245947.html",
        "kind": "fan-blog"
      },
      {
        "label": "SHOWROOM イベント（福島放送制作の地上波ご当地特番の PR）",
        "url": "https://www.showroom-live.com/event/jimoto_oshi1",
        "kind": "official"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "playful-fishing-haneda--fr2-0112",
    "spotId": "playful-fishing-haneda",
    "kind": "youtube",
    "title": "イコノイジョイch「【釣り🎣】東京湾で超巨大タコ釣りに挑む！船上でとある事件も・・・🐙」",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "takiwaki-shoko",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "東京湾へ出る釣り船の乗り場",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "同じブログが別の2本の釣りの動画で同じ釣り船を挙げる（独立は1）",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（東京湾で超巨大タコ釣り）",
        "url": "https://miruwz7.blog.jp/archives/25164238.html",
        "kind": "fan-blog"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（みんなで釣りに行ってきたよ）",
        "url": "https://miruwz7.blog.jp/archives/25164517.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "kamakura-komachi-dori--fr2-0113",
    "spotId": "kamakura-komachi-dori",
    "kind": "youtube",
    "title": "イコノイジョイch「【プライベート】2人で鎌倉に食べ歩き行ってきたよ〜☺︎【#しょこりさの日常】【鎌倉旅#1】」",
    "date": "2023-05-06",
    "songIds": [],
    "memberIds": [
      "takiwaki-shoko"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=Evw3lyphfcM",
    "timeSeconds": null,
    "scene": "小町通りの食べ歩き（さくらの夢見屋・鎌倉壱番屋・ともや・からあげ まこちゃん・鎌倉茶々 など。ブログは 3:10〜9:59 の画面）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（動画の画面と照らし合わせ）。前の調査は公式の説明欄だけを見たため、説明欄に店名のない回は登録していなかった",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（鎌倉旅#1）",
        "url": "https://miruwz7.blog.jp/archives/25160344.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "tokyo-station-marunouchi-plaza--fr2-0114",
    "spotId": "tokyo-station-marunouchi-plaza",
    "kind": "youtube",
    "title": "イコノイジョイch「【密着】瀧脇笙古フルマラソン サブ4達成までの軌跡！【イコラブ】」",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "takiwaki-shoko"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "東京マラソンのゴール付近の場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（動画の画面と照らし合わせ）。前の調査は公式の説明欄だけを見たため、説明欄に店名のない回は登録していなかった",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（瀧脇笙古フルマラソン）",
        "url": "https://miruwz7.blog.jp/archives/25160152.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "tamagawa-daishibashi-ryokuchi--fr2-0115",
    "spotId": "tamagawa-daishibashi-ryokuchi",
    "kind": "youtube",
    "title": "イコノイジョイch「【密着】瀧脇笙古フルマラソン サブ4達成までの軌跡！【イコラブ】」",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "takiwaki-shoko"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "練習で走る場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（動画の画面と照らし合わせ）。前の調査は公式の説明欄だけを見たため、説明欄に店名のない回は登録していなかった",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（瀧脇笙古フルマラソン）",
        "url": "https://miruwz7.blog.jp/archives/25160152.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "jingu-gaien-nanshiki-fountain--fr2-0116",
    "spotId": "jingu-gaien-nanshiki-fountain",
    "kind": "youtube",
    "title": "イコノイジョイch「【密着】瀧脇笙古フルマラソン サブ4達成までの軌跡！【イコラブ】」",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "takiwaki-shoko"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "練習の場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（動画の画面と照らし合わせ）。前の調査は公式の説明欄だけを見たため、説明欄に店名のない回は登録していなかった",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（瀧脇笙古フルマラソン）",
        "url": "https://miruwz7.blog.jp/archives/25160152.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "tokyo-torch-park--fr2-0117",
    "spotId": "tokyo-torch-park",
    "kind": "youtube",
    "title": "イコノイジョイch「【前髪どこ】暴風雨の中、しょこりさんぽ🚶二人のこといっぱい話しました！！！【東京散歩】」",
    "date": "2026-05-01",
    "songIds": [],
    "memberIds": [
      "takiwaki-shoko",
      "otoshima-risa"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=CEES6m9G268",
    "timeSeconds": null,
    "scene": "散歩の場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（動画の画面と照らし合わせ）。前の調査は公式の説明欄だけを見たため、説明欄に店名のない回は登録していなかった",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（しょこりさんぽ 東京散歩）",
        "url": "https://miruwz7.blog.jp/archives/29975984.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "shinminato-kittokito--fr2-0124",
    "spotId": "shinminato-kittokito",
    "kind": "youtube",
    "title": "つんはしご「【蟹旅行】富山に初上陸！🦀地元グルメを食べ飲み歩きで大優勝！！！🍺【珍道中】」",
    "date": "2026",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "蟹・海鮮の市場の場面（食処 海み屋もここ）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（動画の画面と照らし合わせ）。前の調査は公式の説明欄だけを見たため、説明欄に店名のない回は登録していなかった",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（富山 蟹旅行）",
        "url": "https://miruwz7.blog.jp/archives/31172423.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "hanayoriuo-toyama--fr2-0125",
    "spotId": "hanayoriuo-toyama",
    "kind": "youtube",
    "title": "つんはしご「【蟹旅行】富山に初上陸！🦀地元グルメを食べ飲み歩きで大優勝！！！🍺【珍道中】」",
    "date": "2026",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "居酒屋の場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（動画の画面と照らし合わせ）。前の調査は公式の説明欄だけを見たため、説明欄に店名のない回は登録していなかった",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（富山 蟹旅行）",
        "url": "https://miruwz7.blog.jp/archives/31172423.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "katsuissen-norbesa--fr2-0127",
    "spotId": "katsuissen-norbesa",
    "kind": "youtube",
    "title": "みりにゃと申します。「寝起きお寿司デート in北海道【いおみり】」",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "noguchi-iori"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "寿司を食べる場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（動画の画面と照らし合わせ）。前の調査は公式の説明欄だけを見たため、説明欄に店名のない回は登録していなかった",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（寝起きお寿司デート in北海道）",
        "url": "https://miruwz7.blog.jp/archives/25164479.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "miyajima-itsukushima--fr2-0128",
    "spotId": "miyajima-itsukushima",
    "kind": "youtube",
    "title": "YouTube「【ツアー翌日に】るんるん広島旅じゃけん！」（佐々木舞香・山本杏奈）",
    "date": "2025",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "宮島の表参道商店街（ミヤトヨ本店・GEBURA・鳥居屋・紅葉堂 本店・天心閣 など）と大鳥居",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（動画の画面と照らし合わせ）。前の調査は公式の説明欄だけを見たため、説明欄に店名のない回は登録していなかった",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（るんるん広島旅じゃけん！）",
        "url": "https://miruwz7.blog.jp/archives/28481055.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "fuchu-ichigogari--fr2-0129",
    "spotId": "fuchu-ichigogari",
    "kind": "youtube",
    "title": "イコラブのあんまい「【完全プライベート】あんまいでいちごを狩る」",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "いちご狩りの場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（動画の画面と照らし合わせ）。前の調査は公式の説明欄だけを見たため、説明欄に店名のない回は登録していなかった",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（あんまいでいちごを狩る）",
        "url": "https://miruwz7.blog.jp/archives/25164678.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "yakiniku-tetsu-ikebukuro--fr2-0132",
    "spotId": "yakiniku-tetsu-ikebukuro",
    "kind": "youtube",
    "title": "イコノイジョイch「【Vlog】好きなだけお肉を食べて最高すぎました🥩♡【焼肉デート】」",
    "date": "2023-08-16",
    "songIds": [],
    "memberIds": [
      "noguchi-iori"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=FfoCq5L1SRg",
    "timeSeconds": null,
    "scene": "焼肉の場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（動画の画面と照らし合わせ）。前の調査は公式の説明欄だけを見たため、説明欄に店名のない回は登録していなかった",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（焼肉デート）",
        "url": "https://miruwz7.blog.jp/archives/25161562.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "kurosawa-gakki-ikebukuro--fr2-0133",
    "spotId": "kurosawa-gakki-ikebukuro",
    "kind": "youtube",
    "title": "イコノイジョイch「【イコラブ】野口衣織がベースを初披露するまでの舞台裏に密着📹購入シーンからステージ映像まで！」",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "noguchi-iori"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "ベースを買う場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（動画の画面と照らし合わせ）。前の調査は公式の説明欄だけを見たため、説明欄に店名のない回は登録していなかった",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（野口衣織がベースを初披露するまで）",
        "url": "https://miruwz7.blog.jp/archives/25803099.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "minowa-hodokyo--fr2-0140",
    "spotId": "minowa-hodokyo",
    "kind": "photobook",
    "title": "BUBKA 2023年3月号（野口衣織）",
    "date": "2023",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "noguchi-iori"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "歩道橋のグラビア",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件。誌面のどのページかは書いていない",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（BUBKA 2023年3月号）",
        "url": "https://miruwz7.blog.jp/archives/27941536.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "shinsen-station-front--fr2-0141",
    "spotId": "shinsen-station-front",
    "kind": "photobook",
    "title": "BUBKA 2022年1月号増刊（野口衣織）",
    "date": "2021",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "noguchi-iori"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "駅前のグラビア",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件。誌面のどのページかは書いていない",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（BUBKA 2022年1月号増刊）",
        "url": "https://miruwz7.blog.jp/archives/27941270.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "higashigoken-park--fr2-0142",
    "spotId": "higashigoken-park",
    "kind": "photobook",
    "title": "BUBKA 2021年1月号（佐々木舞香・野口衣織）",
    "date": "2020",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "noguchi-iori"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "公園のグラビア",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件。どちらのメンバーのカットかは書いていない",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（BUBKA 2021年1月号）",
        "url": "https://miruwz7.blog.jp/archives/27940942.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "momozonogawa-ryokudo--fr2-0143",
    "spotId": "momozonogawa-ryokudo",
    "kind": "photobook",
    "title": "BRODY 2024年10月号増刊（野口衣織）",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "noguchi-iori"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "緑道のグラビア",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件。誌面のどのページかは書いていない",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（BRODY 2024年10月号増刊）",
        "url": "https://miruwz7.blog.jp/archives/27942316.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "hisui-kaigan--fr2-0145",
    "spotId": "hisui-kaigan",
    "kind": "tv",
    "title": "日本テレビ系「ヒルナンデス！」ローカル線ぶらり旅 in 新潟・日本海ひすいライン（7/30 放送）",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "海岸でヒスイを探す場面",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した店・場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "sources": [
      {
        "label": "７月３０日（火）のヒルナンデス！は…ローカル線ぶらり旅in日本海ひすいライン＆本音ショッピング inコーナン（番組公式の放送内容に名前あり）",
        "url": "https://www.ntv.co.jp/hirunan/articles/3081yid2e4kwwadpnav9.html",
        "kind": "tv"
      },
      {
        "label": "ヒルナンデス！公式 X（日本海ひすいラインのぶらり旅の告知）",
        "url": "https://x.com/hirunandes_4ntv/status/1818209140940161192",
        "kind": "official"
      },
      {
        "label": "テレビ新潟 公式 X（放送の告知）",
        "url": "https://x.com/TeNY4ch/status/1818084024356950484",
        "kind": "official"
      },
      {
        "label": "放送内容のまとめサイト（ヒルナンデス【ローカル線ぶらり旅 in 新潟・日本海ひすいライン】）",
        "url": "https://jksearch.info/%E3%83%92%E3%83%AB%E3%83%8A%E3%83%B3%E3%83%87%E3%82%B9%E3%80%90%E3%83%AD%E3%83%BC%E3%82%AB%E3%83%AB%E7%B7%9A%E3%81%B6%E3%82%89%E3%82%8A%E6%97%85-in-%E6%96%B0%E6%BD%9F%E3%83%BB%E6%97%A5%E6%9C%AC/",
        "kind": "other"
      }
    ],
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://x.com/hirunandes_4ntv/status/1818209140940161192",
      "author": "ヒルナンデス！公式 X（日本海ひすいラインのぶらり旅の告知）",
      "postedAt": "2024-07-30",
      "platform": "x",
      "accessible": true
    },
    "posts": [
      {
        "url": "https://x.com/TeNY4ch/status/1818084024356950484",
        "author": "テレビ新潟 公式 X（放送の告知）",
        "postedAt": "2024-07-30",
        "platform": "x",
        "accessible": true
      }
    ],
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "geo-pal-itoigawa--fr2-0146",
    "spotId": "geo-pal-itoigawa",
    "kind": "tv",
    "title": "日本テレビ系「ヒルナンデス！」ローカル線ぶらり旅 in 新潟・日本海ひすいライン（7/30 放送）",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "途中の駅で降りて立ち寄る場面",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した店・場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "sources": [
      {
        "label": "７月３０日（火）のヒルナンデス！は…ローカル線ぶらり旅in日本海ひすいライン＆本音ショッピング inコーナン（番組公式の放送内容に名前あり）",
        "url": "https://www.ntv.co.jp/hirunan/articles/3081yid2e4kwwadpnav9.html",
        "kind": "tv"
      },
      {
        "label": "ヒルナンデス！公式 X（日本海ひすいラインのぶらり旅の告知）",
        "url": "https://x.com/hirunandes_4ntv/status/1818209140940161192",
        "kind": "official"
      },
      {
        "label": "テレビ新潟 公式 X（放送の告知）",
        "url": "https://x.com/TeNY4ch/status/1818084024356950484",
        "kind": "official"
      },
      {
        "label": "放送内容のまとめサイト（ヒルナンデス【ローカル線ぶらり旅 in 新潟・日本海ひすいライン】）",
        "url": "https://jksearch.info/%E3%83%92%E3%83%AB%E3%83%8A%E3%83%B3%E3%83%87%E3%82%B9%E3%80%90%E3%83%AD%E3%83%BC%E3%82%AB%E3%83%AB%E7%B7%9A%E3%81%B6%E3%82%89%E3%82%8A%E6%97%85-in-%E6%96%B0%E6%BD%9F%E3%83%BB%E6%97%A5%E6%9C%AC/",
        "kind": "other"
      }
    ],
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://x.com/hirunandes_4ntv/status/1818209140940161192",
      "author": "ヒルナンデス！公式 X（日本海ひすいラインのぶらり旅の告知）",
      "postedAt": "2024-07-30",
      "platform": "x",
      "accessible": true
    },
    "posts": [
      {
        "url": "https://x.com/TeNY4ch/status/1818084024356950484",
        "author": "テレビ新潟 公式 X（放送の告知）",
        "postedAt": "2024-07-30",
        "platform": "x",
        "accessible": true
      }
    ],
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "kurohime-food-store--fr2-0147",
    "spotId": "kurohime-food-store",
    "kind": "tv",
    "title": "日本テレビ系「ヒルナンデス！」ローカル線ぶらり旅 in 新潟・日本海ひすいライン（7/30 放送）",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "店に立ち寄る場面",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した店・場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "sources": [
      {
        "label": "７月３０日（火）のヒルナンデス！は…ローカル線ぶらり旅in日本海ひすいライン＆本音ショッピング inコーナン（番組公式の放送内容に名前あり）",
        "url": "https://www.ntv.co.jp/hirunan/articles/3081yid2e4kwwadpnav9.html",
        "kind": "tv"
      },
      {
        "label": "ヒルナンデス！公式 X（日本海ひすいラインのぶらり旅の告知）",
        "url": "https://x.com/hirunandes_4ntv/status/1818209140940161192",
        "kind": "official"
      },
      {
        "label": "テレビ新潟 公式 X（放送の告知）",
        "url": "https://x.com/TeNY4ch/status/1818084024356950484",
        "kind": "official"
      },
      {
        "label": "放送内容のまとめサイト（ヒルナンデス【ローカル線ぶらり旅 in 新潟・日本海ひすいライン】）",
        "url": "https://jksearch.info/%E3%83%92%E3%83%AB%E3%83%8A%E3%83%B3%E3%83%87%E3%82%B9%E3%80%90%E3%83%AD%E3%83%BC%E3%82%AB%E3%83%AB%E7%B7%9A%E3%81%B6%E3%82%89%E3%82%8A%E6%97%85-in-%E6%96%B0%E6%BD%9F%E3%83%BB%E6%97%A5%E6%9C%AC/",
        "kind": "other"
      }
    ],
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://x.com/hirunandes_4ntv/status/1818209140940161192",
      "author": "ヒルナンデス！公式 X（日本海ひすいラインのぶらり旅の告知）",
      "postedAt": "2024-07-30",
      "platform": "x",
      "accessible": true
    },
    "posts": [
      {
        "url": "https://x.com/TeNY4ch/status/1818084024356950484",
        "author": "テレビ新潟 公式 X（放送の告知）",
        "postedAt": "2024-07-30",
        "platform": "x",
        "accessible": true
      }
    ],
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "oshokujidokoro-ose--fr2-0149",
    "spotId": "oshokujidokoro-ose",
    "kind": "tv",
    "title": "日本テレビ系「ヒルナンデス！」ローカル線ぶらり旅 in 新潟・日本海ひすいライン（7/30 放送）",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "食事の場面",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した店・場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "sources": [
      {
        "label": "７月３０日（火）のヒルナンデス！は…ローカル線ぶらり旅in日本海ひすいライン＆本音ショッピング inコーナン（番組公式の放送内容に名前あり）",
        "url": "https://www.ntv.co.jp/hirunan/articles/3081yid2e4kwwadpnav9.html",
        "kind": "tv"
      },
      {
        "label": "ヒルナンデス！公式 X（日本海ひすいラインのぶらり旅の告知）",
        "url": "https://x.com/hirunandes_4ntv/status/1818209140940161192",
        "kind": "official"
      },
      {
        "label": "テレビ新潟 公式 X（放送の告知）",
        "url": "https://x.com/TeNY4ch/status/1818084024356950484",
        "kind": "official"
      },
      {
        "label": "放送内容のまとめサイト（ヒルナンデス【ローカル線ぶらり旅 in 新潟・日本海ひすいライン】）",
        "url": "https://jksearch.info/%E3%83%92%E3%83%AB%E3%83%8A%E3%83%B3%E3%83%87%E3%82%B9%E3%80%90%E3%83%AD%E3%83%BC%E3%82%AB%E3%83%AB%E7%B7%9A%E3%81%B6%E3%82%89%E3%82%8A%E6%97%85-in-%E6%96%B0%E6%BD%9F%E3%83%BB%E6%97%A5%E6%9C%AC/",
        "kind": "other"
      }
    ],
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://x.com/hirunandes_4ntv/status/1818209140940161192",
      "author": "ヒルナンデス！公式 X（日本海ひすいラインのぶらり旅の告知）",
      "postedAt": "2024-07-30",
      "platform": "x",
      "accessible": true
    },
    "posts": [
      {
        "url": "https://x.com/TeNY4ch/status/1818084024356950484",
        "author": "テレビ新潟 公式 X（放送の告知）",
        "postedAt": "2024-07-30",
        "platform": "x",
        "accessible": true
      }
    ],
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "nou-beach--fr2-0151",
    "spotId": "nou-beach",
    "kind": "tv",
    "title": "日本テレビ系「ヒルナンデス！」ローカル線ぶらり旅 in 新潟・日本海ひすいライン（7/30 放送）",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "海の場面",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した店・場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "sources": [
      {
        "label": "７月３０日（火）のヒルナンデス！は…ローカル線ぶらり旅in日本海ひすいライン＆本音ショッピング inコーナン（番組公式の放送内容に名前あり）",
        "url": "https://www.ntv.co.jp/hirunan/articles/3081yid2e4kwwadpnav9.html",
        "kind": "tv"
      },
      {
        "label": "ヒルナンデス！公式 X（日本海ひすいラインのぶらり旅の告知）",
        "url": "https://x.com/hirunandes_4ntv/status/1818209140940161192",
        "kind": "official"
      },
      {
        "label": "テレビ新潟 公式 X（放送の告知）",
        "url": "https://x.com/TeNY4ch/status/1818084024356950484",
        "kind": "official"
      },
      {
        "label": "放送内容のまとめサイト（ヒルナンデス【ローカル線ぶらり旅 in 新潟・日本海ひすいライン】）",
        "url": "https://jksearch.info/%E3%83%92%E3%83%AB%E3%83%8A%E3%83%B3%E3%83%87%E3%82%B9%E3%80%90%E3%83%AD%E3%83%BC%E3%82%AB%E3%83%AB%E7%B7%9A%E3%81%B6%E3%82%89%E3%82%8A%E6%97%85-in-%E6%96%B0%E6%BD%9F%E3%83%BB%E6%97%A5%E6%9C%AC/",
        "kind": "other"
      }
    ],
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://x.com/hirunandes_4ntv/status/1818209140940161192",
      "author": "ヒルナンデス！公式 X（日本海ひすいラインのぶらり旅の告知）",
      "postedAt": "2024-07-30",
      "platform": "x",
      "accessible": true
    },
    "posts": [
      {
        "url": "https://x.com/TeNY4ch/status/1818084024356950484",
        "author": "テレビ新潟 公式 X（放送の告知）",
        "postedAt": "2024-07-30",
        "platform": "x",
        "accessible": true
      }
    ],
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "marine-dream-nou--fr2-0152",
    "spotId": "marine-dream-nou",
    "kind": "tv",
    "title": "日本テレビ系「ヒルナンデス！」ローカル線ぶらり旅 in 新潟・日本海ひすいライン（7/30 放送）",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "道の駅に立ち寄る場面",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した店・場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "sources": [
      {
        "label": "７月３０日（火）のヒルナンデス！は…ローカル線ぶらり旅in日本海ひすいライン＆本音ショッピング inコーナン（番組公式の放送内容に名前あり）",
        "url": "https://www.ntv.co.jp/hirunan/articles/3081yid2e4kwwadpnav9.html",
        "kind": "tv"
      },
      {
        "label": "ヒルナンデス！公式 X（日本海ひすいラインのぶらり旅の告知）",
        "url": "https://x.com/hirunandes_4ntv/status/1818209140940161192",
        "kind": "official"
      },
      {
        "label": "テレビ新潟 公式 X（放送の告知）",
        "url": "https://x.com/TeNY4ch/status/1818084024356950484",
        "kind": "official"
      },
      {
        "label": "放送内容のまとめサイト（ヒルナンデス【ローカル線ぶらり旅 in 新潟・日本海ひすいライン】）",
        "url": "https://jksearch.info/%E3%83%92%E3%83%AB%E3%83%8A%E3%83%B3%E3%83%87%E3%82%B9%E3%80%90%E3%83%AD%E3%83%BC%E3%82%AB%E3%83%AB%E7%B7%9A%E3%81%B6%E3%82%89%E3%82%8A%E6%97%85-in-%E6%96%B0%E6%BD%9F%E3%83%BB%E6%97%A5%E6%9C%AC/",
        "kind": "other"
      }
    ],
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://x.com/hirunandes_4ntv/status/1818209140940161192",
      "author": "ヒルナンデス！公式 X（日本海ひすいラインのぶらり旅の告知）",
      "postedAt": "2024-07-30",
      "platform": "x",
      "accessible": true
    },
    "posts": [
      {
        "url": "https://x.com/TeNY4ch/status/1818084024356950484",
        "author": "テレビ新潟 公式 X（放送の告知）",
        "postedAt": "2024-07-30",
        "platform": "x",
        "accessible": true
      }
    ],
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "okakin-kashiten--fr2-0154",
    "spotId": "okakin-kashiten",
    "kind": "tv",
    "title": "日本テレビ系「ヒルナンデス！」ローカル線ぶらり旅 in 新潟・日本海ひすいライン（8/6 放送）",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "菓子店に立ち寄る場面",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した店・場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "sources": [
      {
        "label": "８月６日（火）のヒルナンデス！は…ローカル線ぶらり旅in日本海ひすいライン＆リフォーム達人のお宅覗くンデス（番組公式の放送内容に名前あり）",
        "url": "https://www.ntv.co.jp/hirunan/articles/3081yztlnqmqxegw8krz.html",
        "kind": "tv"
      },
      {
        "label": "ヒルナンデス！公式 X（日本海ひすいラインのぶらり旅の告知）",
        "url": "https://x.com/hirunandes_4ntv/status/1818209140940161192",
        "kind": "official"
      },
      {
        "label": "テレビ新潟 公式 X（放送の告知）",
        "url": "https://x.com/TeNY4ch/status/1818084024356950484",
        "kind": "official"
      },
      {
        "label": "放送内容のまとめサイト（ヒルナンデス【ローカル線ぶらり旅 in 新潟・日本海ひすいライン】）",
        "url": "https://jksearch.info/%E3%83%92%E3%83%AB%E3%83%8A%E3%83%B3%E3%83%87%E3%82%B9%E3%80%90%E3%83%AD%E3%83%BC%E3%82%AB%E3%83%AB%E7%B7%9A%E3%81%B6%E3%82%89%E3%82%8A%E6%97%85-in-%E6%96%B0%E6%BD%9F%E3%83%BB%E6%97%A5%E6%9C%AC/",
        "kind": "other"
      }
    ],
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://x.com/hirunandes_4ntv/status/1818209140940161192",
      "author": "ヒルナンデス！公式 X（日本海ひすいラインのぶらり旅の告知）",
      "postedAt": "2024-07-30",
      "platform": "x",
      "accessible": true
    },
    "posts": [
      {
        "url": "https://x.com/TeNY4ch/status/1818084024356950484",
        "author": "テレビ新潟 公式 X（放送の告知）",
        "postedAt": "2024-07-30",
        "platform": "x",
        "accessible": true
      }
    ],
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "tanaka-shuzo-tanihama--fr2-0156",
    "spotId": "tanaka-shuzo-tanihama",
    "kind": "tv",
    "title": "日本テレビ系「ヒルナンデス！」ローカル線ぶらり旅 in 新潟・日本海ひすいライン（8/6 放送）",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "酒蔵に立ち寄る場面",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した店・場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "sources": [
      {
        "label": "８月６日（火）のヒルナンデス！は…ローカル線ぶらり旅in日本海ひすいライン＆リフォーム達人のお宅覗くンデス（番組公式の放送内容に名前あり）",
        "url": "https://www.ntv.co.jp/hirunan/articles/3081yztlnqmqxegw8krz.html",
        "kind": "tv"
      },
      {
        "label": "ヒルナンデス！公式 X（日本海ひすいラインのぶらり旅の告知）",
        "url": "https://x.com/hirunandes_4ntv/status/1818209140940161192",
        "kind": "official"
      },
      {
        "label": "テレビ新潟 公式 X（放送の告知）",
        "url": "https://x.com/TeNY4ch/status/1818084024356950484",
        "kind": "official"
      },
      {
        "label": "放送内容のまとめサイト（ヒルナンデス【ローカル線ぶらり旅 in 新潟・日本海ひすいライン】）",
        "url": "https://jksearch.info/%E3%83%92%E3%83%AB%E3%83%8A%E3%83%B3%E3%83%87%E3%82%B9%E3%80%90%E3%83%AD%E3%83%BC%E3%82%AB%E3%83%AB%E7%B7%9A%E3%81%B6%E3%82%89%E3%82%8A%E6%97%85-in-%E6%96%B0%E6%BD%9F%E3%83%BB%E6%97%A5%E6%9C%AC/",
        "kind": "other"
      }
    ],
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://x.com/hirunandes_4ntv/status/1818209140940161192",
      "author": "ヒルナンデス！公式 X（日本海ひすいラインのぶらり旅の告知）",
      "postedAt": "2024-07-30",
      "platform": "x",
      "accessible": true
    },
    "posts": [
      {
        "url": "https://x.com/TeNY4ch/status/1818084024356950484",
        "author": "テレビ新潟 公式 X（放送の告知）",
        "postedAt": "2024-07-30",
        "platform": "x",
        "accessible": true
      }
    ],
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "gunchan-naoetsu--fr2-0157",
    "spotId": "gunchan-naoetsu",
    "kind": "tv",
    "title": "日本テレビ系「ヒルナンデス！」ローカル線ぶらり旅 in 新潟・日本海ひすいライン（8/6 放送）",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "旅の最後の食事の場面",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した店・場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "sources": [
      {
        "label": "８月６日（火）のヒルナンデス！は…ローカル線ぶらり旅in日本海ひすいライン＆リフォーム達人のお宅覗くンデス（番組公式の放送内容に名前あり）",
        "url": "https://www.ntv.co.jp/hirunan/articles/3081yztlnqmqxegw8krz.html",
        "kind": "tv"
      },
      {
        "label": "ヒルナンデス！公式 X（日本海ひすいラインのぶらり旅の告知）",
        "url": "https://x.com/hirunandes_4ntv/status/1818209140940161192",
        "kind": "official"
      },
      {
        "label": "テレビ新潟 公式 X（放送の告知）",
        "url": "https://x.com/TeNY4ch/status/1818084024356950484",
        "kind": "official"
      },
      {
        "label": "放送内容のまとめサイト（ヒルナンデス【ローカル線ぶらり旅 in 新潟・日本海ひすいライン】）",
        "url": "https://jksearch.info/%E3%83%92%E3%83%AB%E3%83%8A%E3%83%B3%E3%83%87%E3%82%B9%E3%80%90%E3%83%AD%E3%83%BC%E3%82%AB%E3%83%AB%E7%B7%9A%E3%81%B6%E3%82%89%E3%82%8A%E6%97%85-in-%E6%96%B0%E6%BD%9F%E3%83%BB%E6%97%A5%E6%9C%AC/",
        "kind": "other"
      }
    ],
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://x.com/hirunandes_4ntv/status/1818209140940161192",
      "author": "ヒルナンデス！公式 X（日本海ひすいラインのぶらり旅の告知）",
      "postedAt": "2024-07-30",
      "platform": "x",
      "accessible": true
    },
    "posts": [
      {
        "url": "https://x.com/TeNY4ch/status/1818084024356950484",
        "author": "テレビ新潟 公式 X（放送の告知）",
        "postedAt": "2024-07-30",
        "platform": "x",
        "accessible": true
      }
    ],
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "yokohama-red-brick-warehouse--fr2-0161",
    "spotId": "yokohama-red-brick-warehouse",
    "kind": "event",
    "title": "東京2020オリンピック聖火リレー 神奈川県 トーチキス（聖火ランナー）",
    "date": "2021",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "takiwaki-shoko"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "公道の走行の代わりのトーチキスで聖火をつなぐ場面（2021-06-30）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "地域のニュースサイトが名前を挙げて報道（公式の行事）",
    "sources": [
      {
        "label": "新横浜新聞「川崎・横浜の『聖火ランナー』集結、“トーチキス”で火をつなぐセレモニー」",
        "url": "https://shin-yoko.net/2021/07/01/olympic2021-11/",
        "kind": "press"
      },
      {
        "label": "Wikipedia「瀧脇笙古」",
        "url": "https://ja.wikipedia.org/wiki/%E7%80%A7%E8%84%87%E7%AC%99%E5%8F%A4",
        "kind": "other"
      },
      {
        "label": "ヨコハマ経済新聞「赤レンガ倉庫の点火セレモニー トーチキスで聖火受け渡し」",
        "url": "https://www.hamakei.com/headline/11421/",
        "kind": "press"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "chiba-monorail-chiba-station--track-a-001",
    "spotId": "chiba-monorail-chiba-station",
    "kind": "event",
    "title": "千葉モノレール×＝LOVE feat.駅メモ！スペシャルイベント",
    "date": "2018-06-23",
    "songIds": [],
    "memberIds": [
      "noguchi-iori",
      "oba-hana",
      "takamatsu-hitomi",
      "otoshima-risa",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "千葉駅改札階に集合し貸切列車でトーク・生アテレコ。音嶋は同社公認キャラの声",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS が集合場所として駅名を明示した公式イベント（貸切列車）。駅は誰でも使える。走行区間は特定しないので駅だけ",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS detail/658 (2018-05-23)",
        "url": "https://equal-love.jp/news/detail/658",
        "kind": "official"
      },
      {
        "label": "千葉都市モノレール 駅情報（千葉）",
        "url": "https://chiba-monorail.co.jp/index.php/info-timetable/station-info/chiba-station/",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "lalaport-toyosu--track-a-002",
    "spotId": "lalaport-toyosu",
    "kind": "event",
    "title": "『Want you！Want you！』発売記念 全国ハイタッチ会（ミニライブ）",
    "date": "2018-10-16",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "oba-hana",
      "otoshima-risa",
      "saito-kiara",
      "saito-nagisa",
      "satake-nonno",
      "takamatsu-hitomi",
      "takiwaki-shoko",
      "noguchi-iori",
      "morohashi-sana",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "4thシングル発売週のミニライブとハイタッチ会（11人）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS に会場名・住所・メンバーが明示された発売記念イベント。施設は営業中",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS detail/1027 (2018-10-09)",
        "url": "https://equal-love.jp/news/detail/1027",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式 NEWS detail/988 (2018-09-27)",
        "url": "https://equal-love.jp/news/detail/988",
        "kind": "official"
      },
      {
        "label": "ららぽーと豊洲 アクセス（公式）",
        "url": "https://mitsui-shopping-park.com/lalaport/toyosu/access/",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "hankyu-nishinomiya-gardens--track-a-003",
    "spotId": "hankyu-nishinomiya-gardens",
    "kind": "event",
    "title": "4thシングル『Want you！Want you！』予約ミニ握手会",
    "date": "2018-09-16",
    "songIds": [],
    "memberIds": [
      "otoshima-risa",
      "saito-nagisa",
      "satake-nonno",
      "noguchi-iori",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "4thシングルの予約ミニ握手会（5人）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS に会場とメンバーが明示。施設は営業中（ステージの今の名前は未確認なので施設単位）",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS detail/929 (2018-08-31)",
        "url": "https://equal-love.jp/news/detail/929",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式 NEWS detail/882 (2018-08-17)",
        "url": "https://equal-love.jp/news/detail/882",
        "kind": "official"
      },
      {
        "label": "阪急西宮ガーデンズ アクセス（公式）",
        "url": "https://nishinomiya-gardens.com/access/",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "coach-and-four-wakabadai--track-a-004",
    "spotId": "coach-and-four-wakabadai",
    "kind": "event",
    "title": "発売記念ミニ握手会（4th・5th・6thシングル）",
    "date": "2018-10-07",
    "songIds": [],
    "memberIds": [
      "saito-kiara",
      "saito-nagisa"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "4th（2018-10-07）・5th（2019-03-16）・6th（2019-09-15）のミニ握手会。3回とも齋藤樹愛羅・齊藤なぎさ",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS 3件で会場とメンバーが明示された発売記念イベント（3回）。店は営業中",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS detail/929 (2018-08-31)",
        "url": "https://equal-love.jp/news/detail/929",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式 NEWS detail/1446 (2019-03-06)",
        "url": "https://equal-love.jp/news/detail/1446",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式 NEWS detail/2044 (2019-08-20)",
        "url": "https://equal-love.jp/news/detail/2044",
        "kind": "official"
      },
      {
        "label": "コーチャンフォー 店舗一覧（公式）",
        "url": "https://www.coachandfour.ne.jp/shoplist/",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "coach-and-four-asahikawa--track-a-005",
    "spotId": "coach-and-four-asahikawa",
    "kind": "event",
    "title": "3rdシングル『手遅れcaution』ミニ握手会（北海道）",
    "date": "2018-05-13",
    "songIds": [],
    "memberIds": [
      "oba-hana",
      "saito-nagisa",
      "satake-nonno",
      "takamatsu-hitomi",
      "noguchi-iori",
      "morohashi-sana"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "3rdシングルのミニ握手会（6人）。同日夜はミュンヘン大橋店（既存）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS に会場とメンバーが明示。店は営業中",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS detail/556 (2018-04-16)",
        "url": "https://equal-love.jp/news/detail/556",
        "kind": "official"
      },
      {
        "label": "コーチャンフォー 店舗一覧（公式）",
        "url": "https://www.coachandfour.ne.jp/shoplist/",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "hmv-books-hakata--track-a-006",
    "spotId": "hmv-books-hakata",
    "kind": "event",
    "title": "3rdシングル『手遅れcaution』ミニ握手会（福岡）",
    "date": "2018-06-03",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "otoshima-risa",
      "saito-kiara",
      "sasaki-maika",
      "takiwaki-shoko",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "3rdシングルのミニ握手会（6人）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS detail/557 (2018-04-16)",
        "url": "https://equal-love.jp/news/detail/557",
        "kind": "official"
      },
      {
        "label": "エポトク HMV&BOOKS HAKATA",
        "url": "https://epotoku.eposcard.co.jp/detail/index.html?ssfid=17652",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "oita-shukusai-hiroba--track-a-007",
    "spotId": "oita-shukusai-hiroba",
    "kind": "event",
    "title": "Enjoy Oita!! Welcome Fair 出演",
    "date": "2019-09-28",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "大分駅前の広場でのステージ出演（2回）。グループ出演、休演は髙松のみ",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS detail/2086 (2019-09-05)",
        "url": "https://equal-love.jp/news/detail/2086",
        "kind": "official"
      },
      {
        "label": "祝祭の広場（o-bje.net）",
        "url": "https://www.o-bje.net/discover/79/",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "aruaru-city--track-a-008",
    "spotId": "aruaru-city",
    "kind": "live",
    "title": "＝LOVE×ARUARUCITY ミニライブ（2018・2019）",
    "date": "2018-09-02",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "7F ホログラムシアターでの単独ミニライブ（2018-09-02 の2回、2019-04-06『2nd MINI LIVE』）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS 2件で会場名・住所が明示された単独ミニライブ。建物は営業中。ホログラムシアターは2020年に『7F ホール』に改称（検索結果の要約）",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS detail/827 (2018-08-14)",
        "url": "https://equal-love.jp/news/detail/827",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式 NEWS detail/1435 (2019-03-04)",
        "url": "https://equal-love.jp/news/detail/1435",
        "kind": "official"
      },
      {
        "label": "あるあるCity 公式",
        "url": "https://aruarucity.com/",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "sunshine-sakae--track-a-009",
    "spotId": "sunshine-sakae",
    "kind": "event",
    "title": "スーパーサンシャイン ＝LOVEスペシャルイベント",
    "date": "2019-01-19",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "sasaki-maika",
      "takamatsu-hitomi",
      "noguchi-iori",
      "morohashi-sana",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "地下1階の広場で無料のトークショーとミニライブ（2部、6人）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式 NEWS に会場・メンバーが明示された無料イベント。施設の公式サイトは続いている（広場の今の名前は未確認）",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS detail/1260 (2019-01-07)",
        "url": "https://equal-love.jp/news/detail/1260",
        "kind": "official"
      },
      {
        "label": "サンシャインサカエ 公式",
        "url": "https://www.sunshine-sakae.jp/",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "tower-records-shibuya--track-a-011",
    "spotId": "tower-records-shibuya",
    "kind": "event",
    "title": "発売記念ミニ握手会（4th・5th・6th）",
    "date": "2018-10-17",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "oba-hana",
      "otoshima-risa",
      "saito-kiara",
      "saito-nagisa",
      "satake-nonno",
      "takamatsu-hitomi",
      "takiwaki-shoko",
      "noguchi-iori",
      "morohashi-sana",
      "yamamoto-anna",
      "sasaki-maika"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "B1F CUTUP STUDIO で 2018-10-17（4th）・2019-04-23（5th）・2019-10-27（6th、≠ME と）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS detail/989 (2018-09-27)",
        "url": "https://equal-love.jp/news/detail/989",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式 NEWS detail/1594 (2019-04-15)",
        "url": "https://equal-love.jp/news/detail/1594",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式 NEWS detail/2239 (2019-10-16)",
        "url": "https://equal-love.jp/news/detail/2239",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "shibuya-tsutaya--track-a-012",
    "spotId": "shibuya-tsutaya",
    "kind": "event",
    "title": "発売記念ミニ握手会（4th・5th）",
    "date": "2018-10-20",
    "songIds": [],
    "memberIds": [
      "saito-kiara",
      "saito-nagisa",
      "morohashi-sana",
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "2018-10-20（4th）・2019-04-24（5th、地下2階特設会場）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS detail/990 (2018-09-27)",
        "url": "https://equal-love.jp/news/detail/990",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式 NEWS detail/1561 (2019-04-09)",
        "url": "https://equal-love.jp/news/detail/1561",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "shibuya-modi--track-a-013",
    "spotId": "shibuya-modi",
    "kind": "event",
    "title": "発売記念ミニ握手会（5th・6th）",
    "date": "2019-05-01",
    "songIds": [],
    "memberIds": [
      "oba-hana",
      "satake-nonno",
      "takiwaki-shoko",
      "noguchi-iori",
      "otani-emiri",
      "sasaki-maika",
      "saito-nagisa"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "2019-05-01（5th、6F）・2019-10-20（6th、7F、≠ME と）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS detail/1596 (2019-04-15)",
        "url": "https://equal-love.jp/news/detail/1596",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式 NEWS detail/2225 (2019-10-11)",
        "url": "https://equal-love.jp/news/detail/2225",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "nagoya-parco--track-a-014",
    "spotId": "nagoya-parco",
    "kind": "event",
    "title": "発売記念ミニ握手会（4th・5th・6th）",
    "date": "2018-10-20",
    "songIds": [],
    "memberIds": [
      "satake-nonno",
      "takamatsu-hitomi",
      "noguchi-iori",
      "yamamoto-anna",
      "otani-emiri",
      "sasaki-maika",
      "oba-hana"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "2018-10-20・2019-04-24・2019-10-30 のミニ握手会",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS detail/991 (2018-09-27)",
        "url": "https://equal-love.jp/news/detail/991",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式 NEWS detail/1557 (2019-04-06)",
        "url": "https://equal-love.jp/news/detail/1557",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式 NEWS detail/2238 (2019-10-16)",
        "url": "https://equal-love.jp/news/detail/2238",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "shibuya-109--track-a-015",
    "spotId": "shibuya-109",
    "kind": "event",
    "title": "大谷映美里 HoneyCinnamon サイン会（2018・2019）",
    "date": "2018-07-29",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "2018-07-29 カタログサイン会、2019-09-01 コラボ商品のポストカードサイン会",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS detail/775 (2018-06-29)",
        "url": "https://equal-love.jp/news/detail/775",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式 NEWS detail/1984 (2019-08-11)",
        "url": "https://equal-love.jp/news/detail/1984",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "seibu-ikebukuro--track-a-016",
    "spotId": "seibu-ikebukuro",
    "kind": "collab",
    "title": "＝LOVE×シナモロール 恋愛成就おまもり お渡し会",
    "date": "2020-02-05",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "oba-hana",
      "morohashi-sana"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "4階まつりの広場でのお渡し会（2/5 大谷・大場・諸橋。2/12 もあり、メンバーは西武の HP で後日案内）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式の発表・動画の説明欄などに、場所の名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS detail/2595 (2020-01-29)",
        "url": "https://equal-love.jp/news/detail/2595",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "fcg-building-odaiba--track-a-017",
    "spotId": "fcg-building-odaiba",
    "kind": "event",
    "title": "スーパーファンタジー VOL.36 ＝LOVE スペシャルイベント",
    "date": "2019-05-26",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "oba-hana",
      "otoshima-risa",
      "saito-kiara",
      "saito-nagisa",
      "satake-nonno",
      "takamatsu-hitomi",
      "takiwaki-shoko",
      "noguchi-iori",
      "morohashi-sana",
      "yamamoto-anna",
      "sasaki-maika"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "ライブ（全員）とトーク（2部）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS detail/1747 (2019-05-09)",
        "url": "https://equal-love.jp/news/detail/1747",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "fuji-q-highland--track-a-018",
    "spotId": "fuji-q-highland",
    "kind": "collab",
    "title": "＝LOVE×富士急ハイランド〜クリスマスはイコラブと一緒に〜（イコラジ公開収録・ミニライブ）",
    "date": "2019-12-22",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "2019-12-07〜25 のコラボ（スタンプラリー・コラボフードなど）と 12/22 の『イコラジ』初の公開収録・ミニライブ",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式の発表・動画の説明欄などに、場所の名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS detail/2428 (2019-11-27)",
        "url": "https://equal-love.jp/news/detail/2428",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "makuhari-event-hall--track-a-019",
    "spotId": "makuhari-event-hall",
    "kind": "event",
    "title": "『Want you！Want you！』発売記念 全国握手会（ミニライブ1時間）",
    "date": "2018-12-09",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "oba-hana",
      "otoshima-risa",
      "saito-kiara",
      "saito-nagisa",
      "satake-nonno",
      "takamatsu-hitomi",
      "takiwaki-shoko",
      "noguchi-iori",
      "morohashi-sana",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "ミニライブと握手会",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS detail/1193 (2018-12-01)",
        "url": "https://equal-love.jp/news/detail/1193",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "hibiya-open-air-concert-hall--track-a-020",
    "spotId": "hibiya-open-air-concert-hall",
    "kind": "event",
    "title": "『手遅れcaution』発売記念 スペシャル全国握手会（ミニライブ1時間）",
    "date": "2018-07-01",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "oba-hana",
      "otoshima-risa",
      "saito-kiara",
      "saito-nagisa",
      "satake-nonno",
      "takamatsu-hitomi",
      "takiwaki-shoko",
      "noguchi-iori",
      "morohashi-sana",
      "yamamoto-anna",
      "sasaki-maika"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "ミニライブと握手会（12人）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS detail/612 (2018-05-07)",
        "url": "https://equal-love.jp/news/detail/612",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "pacifico-yokohama-national-convention-hall--track-a-021",
    "spotId": "pacifico-yokohama-national-convention-hall",
    "kind": "event",
    "title": "AJESTHE Beauty Festival in YOKOHAMA トークショー",
    "date": "2019-10-31",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "メインステージのトークショー（女性限定・無料）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS detail/2231 (2019-10-14)",
        "url": "https://equal-love.jp/news/detail/2231",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "abeno-qs-mall--track-a-022",
    "spotId": "abeno-qs-mall",
    "kind": "event",
    "title": "発売記念イベント（追加の回）",
    "date": "2018-05-02",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "sasaki-maika",
      "satake-nonno",
      "takamatsu-hitomi",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "3rd ミニ握手会（2018-05-02、大谷・佐々木・佐竹・髙松・山本）・4th 予約全国握手会（2018-09-23）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS detail/595",
        "url": "https://equal-love.jp/news/detail/595",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式 NEWS detail/882",
        "url": "https://equal-love.jp/news/detail/882",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "aeon-mall-hiroshima-gion--track-a-023",
    "spotId": "aeon-mall-hiroshima-gion",
    "kind": "event",
    "title": "発売記念イベント（追加の回）",
    "date": "2018-09-30",
    "songIds": [],
    "memberIds": [
      "oba-hana",
      "takamatsu-hitomi",
      "noguchi-iori",
      "morohashi-sana",
      "yamamoto-anna",
      "otoshima-risa"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "4th 予約ミニ握手会（2018-09-30）・6th ミニ握手会（2019-10-14）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS detail/929",
        "url": "https://equal-love.jp/news/detail/929",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式 NEWS detail/2043",
        "url": "https://equal-love.jp/news/detail/2043",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "coach-and-four-munchen-ohashi--track-a-024",
    "spotId": "coach-and-four-munchen-ohashi",
    "kind": "event",
    "title": "発売記念イベント（追加の回）",
    "date": "2018-05-13",
    "songIds": [],
    "memberIds": [
      "oba-hana",
      "satake-nonno",
      "takamatsu-hitomi",
      "noguchi-iori"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "3rd ミニ握手会（2018-05-13 夜、大場・佐竹・髙松・野口）・6th ミニ握手会（2019-10）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS detail/556",
        "url": "https://equal-love.jp/news/detail/556",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式 NEWS detail/2237",
        "url": "https://equal-love.jp/news/detail/2237",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "aeon-mall-makuhari-shintoshin--track-a-025",
    "spotId": "aeon-mall-makuhari-shintoshin",
    "kind": "event",
    "title": "発売記念イベント（追加の回）",
    "date": "2019-03-24",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "saito-kiara",
      "takiwaki-shoko",
      "oba-hana",
      "satake-nonno",
      "noguchi-iori",
      "morohashi-sana",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "5th ミニ握手会（2019-03-24）・ヴィレッジヴァンガード コラボグッズ発売記念トーク会（2019-06-29）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS detail/1446",
        "url": "https://equal-love.jp/news/detail/1446",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式 NEWS detail/1884",
        "url": "https://equal-love.jp/news/detail/1884",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "ebeans-sendai--track-a-029",
    "spotId": "ebeans-sendai",
    "kind": "event",
    "title": "発売記念イベント（追加の回）",
    "date": "2019-10-05",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "sasaki-maika",
      "morohashi-sana"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "6th ミニ握手会（2019-10-05）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS detail/2043",
        "url": "https://equal-love.jp/news/detail/2043",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "kuzuha-mall--track-a-030",
    "spotId": "kuzuha-mall",
    "kind": "event",
    "title": "発売記念イベント（追加の回）",
    "date": "2019-09-21",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "oba-hana",
      "otoshima-risa",
      "saito-kiara",
      "saito-nagisa",
      "satake-nonno",
      "takiwaki-shoko",
      "noguchi-iori",
      "morohashi-sana",
      "yamamoto-anna",
      "sasaki-maika"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "6th ミニ握手会（2019-09-21・10-13、≠ME と）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS detail/2043",
        "url": "https://equal-love.jp/news/detail/2043",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "toyota-arena-tokyo--track-b-001",
    "spotId": "toyota-arena-tokyo",
    "kind": "collab",
    "title": "9周年コンサート オリジナルラッピングキッチンカー",
    "date": "2026-10-15",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "9周年公演の2日間、会場4Fでラッピングキッチンカーがコラボドリンクを販売（期間は終了）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式の発表・動画の説明欄などに、場所の名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-10-13）",
        "url": "https://equal-love.jp/news/detail/12268",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "japan-national-stadium--track-b-002",
    "spotId": "japan-national-stadium",
    "kind": "event",
    "title": "2024明治安田J1リーグ 第30節 FC東京 vs 名古屋グランパス ハーフタイムパフォーマンス",
    "date": "2024-09-14",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "Jリーグの試合のハーフタイムに特別ゲストとしてピッチでパフォーマンス",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2024-08-21）",
        "url": "https://equal-love.jp/news/detail/8858",
        "kind": "official"
      },
      {
        "label": "野口衣織 公式X（2024-09-14：ハーフタイムのパフォーマンスの報告）",
        "url": "https://x.com/noguchi_iori/status/1834961527461625961",
        "kind": "member"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "tower-records-shibuya--track-b-003",
    "spotId": "tower-records-shibuya",
    "kind": "event",
    "title": "『＝LOVE衣装本 ときめきを纏って』発売記念 メンバー個別お渡し会",
    "date": "2023-12-16",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "oba-hana",
      "otoshima-risa",
      "saito-kiara",
      "sasaki-maika",
      "takamatsu-hitomi",
      "takiwaki-shoko",
      "noguchi-iori",
      "morohashi-sana",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "衣装本の発売記念で10人が3部に分かれて個別お渡し会",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2023-11-09）",
        "url": "https://equal-love.jp/news/detail/7558",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "tower-records-shibuya--track-b-004",
    "spotId": "tower-records-shibuya",
    "kind": "event",
    "title": "17thシングル「絶対アイドル辞めないで」スペシャルリリースイベント（お見送り会）",
    "date": "2024-07-26",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "sasaki-maika",
      "takiwaki-shoko",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "17thシングル発売記念のグループお見送り会（3部）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE（17th リリースイベント）",
        "url": "https://equal-love.jp/schedule/detail/8638",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式 NEWS（2024-07-06 告知）",
        "url": "https://equal-love.jp/news/detail/8625",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "yodobashi-umeda-hall--track-b-005",
    "spotId": "yodobashi-umeda-hall",
    "kind": "event",
    "title": "17thシングル「絶対アイドル辞めないで」スペシャルリリースイベント（お見送り会）",
    "date": "2024-07-17",
    "songIds": [],
    "memberIds": [
      "oba-hana",
      "otoshima-risa",
      "noguchi-iori"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "17thシングル発売記念のグループお見送り会（3部）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE（17th リリースイベント）",
        "url": "https://equal-love.jp/schedule/detail/8638",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "tennozu-ginga-theater--track-b-006",
    "spotId": "tennozu-ginga-theater",
    "kind": "live",
    "title": "12th・13thシングル スペシャルプレゼント（行こラブ会 vol.13／スペシャルライブ＠東京公演）",
    "date": "2022-11-27",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "CD 封入の抽選で当たった人向けの行こラブ会（2022-11-27）とスペシャルライブ（2023-07-01）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（12th スペシャルプレゼント）",
        "url": "https://equal-love.jp/news/detail/5787",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式 NEWS（13th スペシャルプレゼント）",
        "url": "https://equal-love.jp/news/detail/6357",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "matsushita-imp-hall--track-b-007",
    "spotId": "matsushita-imp-hall",
    "kind": "live",
    "title": "12th・13thシングル スペシャルプレゼント スペシャルライブ＠大阪公演",
    "date": "2022-11-05",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "CD 封入の抽選で当たった人向けのスペシャルライブ（2022-11-05・2023-05-13）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（12th スペシャルプレゼント）",
        "url": "https://equal-love.jp/news/detail/5787",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式 NEWS（13th スペシャルプレゼント）",
        "url": "https://equal-love.jp/news/detail/6357",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "fuji-q-highland--track-b-008",
    "spotId": "fuji-q-highland",
    "kind": "collab",
    "title": "8周年ツアー開催記念 富士急ハイランドコラボ",
    "date": "2025-09-24",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "園内の対象飲食店で限定コラボメニュー、メンバーのフォトスポット（9/24〜9/30、期間は終了）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式の発表・動画の説明欄などに、場所の名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2025-09-22 詳細）",
        "url": "https://equal-love.jp/news/detail/10385",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式 NEWS（2025-09-20 決定）",
        "url": "https://equal-love.jp/news/detail/10381",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "yomiuriland--track-b-009",
    "spotId": "yomiuriland",
    "kind": "collab",
    "title": "「CINNAMOROLL ＝LOVE×よみうりランド」",
    "date": "2021-12-28",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "アトラクションでメンバーの録り下ろしボイス、噴水ショーに楽曲、スタンプラリー（2021-12-28〜2022-01-10、期間は終了）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "施設・企業・主催者・自治体の公式の発表に、場所の名前があります。",
    "sources": [
      {
        "label": "株式会社よみうりランド プレスリリース（PR TIMES、2021-12-16）",
        "url": "https://prtimes.jp/main/html/rd/p/000000141.000041300.html",
        "kind": "company"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "roppongi-hills--track-b-010",
    "spotId": "roppongi-hills",
    "kind": "tv",
    "title": "テレビ朝日「アイ＝ラブ！げーみんぐ」サマステ公開収録2024",
    "date": "2024-08-06",
    "songIds": [],
    "memberIds": [
      "saito-kiara",
      "sasaki-maika",
      "otani-emiri",
      "oba-hana",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "テレ朝の夏イベントの LIVEアリーナで番組の公開収録",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式の発表・動画の説明欄などに、場所の名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2024-07-22）",
        "url": "https://equal-love.jp/news/detail/8605",
        "kind": "official"
      },
      {
        "label": "音楽ナタリー（2024-06）",
        "url": "https://natalie.mu/music/news/580081",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "roppongi-hills--track-b-011",
    "spotId": "roppongi-hills",
    "kind": "tv",
    "title": "テレビ朝日「アイ＝ラブ！げーみんぐ」サマフェス公開収録 2025",
    "date": "2025-08-01",
    "songIds": [],
    "memberIds": [
      "saito-kiara",
      "sasaki-maika",
      "otani-emiri",
      "morohashi-sana",
      "takiwaki-shoko",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "テレ朝の夏イベントの LIVEアリーナで番組の公開収録",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式の発表・動画の説明欄などに、場所の名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2025-06-29）",
        "url": "https://equal-love.jp/news/detail/10036",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "yokohama-stadium--track-b-013",
    "spotId": "yokohama-stadium",
    "kind": "event",
    "title": "横浜DeNAベイスターズ ファンフェスティバル2023 ゲストMC",
    "date": "2023-11-25",
    "songIds": [],
    "memberIds": [
      "takiwaki-shoko"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "球団のファン感謝イベントで瀧脇笙古がゲストMC",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "横浜DeNAベイスターズ 公式ニュース（2023-10-25）",
        "url": "https://sp.baystars.co.jp/news/2023/10/1025_01.php",
        "kind": "organizer"
      },
      {
        "label": "＝LOVE 公式 NEWS",
        "url": "https://equal-love.jp/news/detail/7425",
        "kind": "organizer"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "shibuya-modi--track-b-014",
    "spotId": "shibuya-modi",
    "kind": "event",
    "title": "KADOKAWA「はなコミ！～となりにアイドル～」書籍化 発売記念お渡し会",
    "date": "2026-08-15",
    "songIds": [],
    "memberIds": [
      "oba-hana"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "大場花菜の漫画の書籍化を記念したサイン・名入れのお渡し会（5冊券は本人から手渡し）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-04-27）",
        "url": "https://equal-love.jp/news/detail/11408",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "lumine-the-yoshimoto--track-b-017",
    "spotId": "lumine-the-yoshimoto",
    "kind": "event",
    "title": "「山添展」出演",
    "date": "2024-04-28",
    "songIds": [],
    "memberIds": [
      "oba-hana"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "お笑いのイベント『山添展』に大場花菜が出演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式が会場名を明示した出演。劇場は一般に公開。座標は国土地理院の住所検索（新宿三丁目38番2号）",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2024-03-14）",
        "url": "https://equal-love.jp/news/detail/8321",
        "kind": "official"
      },
      {
        "label": "ルミネtheよしもと 公式サイト",
        "url": "https://lumine.yoshimoto.co.jp/",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "lalaport-tokyo-bay--track-b-018",
    "spotId": "lalaport-tokyo-bay",
    "kind": "collab",
    "title": "8周年ツアー 千葉公演記念 ららぽーとTOKYO-BAY コラボ企画",
    "date": "2025-10-27",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "千葉公演（LaLa arena TOKYO-BAY）に合わせ、ららテラスのジャックとファンのメッセージボード（2025-10-27〜11-22、期間は終了）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式のコラボ企画で施設名が明示（隣の LaLa arena TOKYO-BAY は既存）。メンバーの来場は書かれていない。座標は国土地理院（浜町二丁目1番の代表点）",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2025-10-20）",
        "url": "https://equal-love.jp/news/detail/10841",
        "kind": "official"
      },
      {
        "label": "三井ショッピングパーク ららぽーとTOKYO-BAY アクセス",
        "url": "https://mitsui-shopping-park.com/lalaport/tokyo-bay/access/",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "nasu-fishland--track-c-001",
    "spotId": "nasu-fishland",
    "kind": "tv",
    "title": "魅せます！とちブラ（とちぎテレビ・栃木県広報番組） 2025 #30「とちぎの自然と暮らし～釣りとゲストハウス～」",
    "date": "2025-11-08",
    "songIds": [],
    "memberIds": [
      "saito-kiara"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "県の広報番組のロケで渓流釣りに初挑戦し、釣った魚をその場で焼いて食べた",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "メンバー本人の公式の発信に、場所の名前があります。",
    "sources": [
      {
        "label": "那須フィッシュランド 公式サイト（施設案内）",
        "url": "https://nasufish.com/shisetsu/",
        "kind": "member"
      },
      {
        "label": "15Tube〜栃木県公式〜【とちブラ 2025 #30】",
        "url": "https://www.youtube.com/watch?v=U4muRxUbaBA",
        "kind": "member"
      }
    ],
    "evidenceKind": "member-post",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "marmot-village-tokyo--track-d-001",
    "spotId": "marmot-village-tokyo",
    "kind": "tv",
    "title": "TBS「ラヴィット！」生中継ロケ（マーモット村 東京店）",
    "date": "2025-11-11",
    "songIds": [],
    "memberIds": [
      "noguchi-iori"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "火曜シーズンレギュラーの回で、マーモットカフェから生中継のロケ",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "本人の公式Xが番組ロケの店名を明記。2025-11 時点で東京は中野店だけ（吉祥寺は 2026-08 開業）。座標は報道・じゃらん等の住所「中野区野方4-46-10」を国土地理院で引いた街区（公式ページに番地が無いので precision area・address は空）。予約制で動物がいる施設なので、予約が要る旨を表示するとよい",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS 10564（ラヴィット！火曜シーズンレギュラー）",
        "url": "https://equal-love.jp/news/detail/10564",
        "kind": "member"
      },
      {
        "label": "マーモット村 公式サイト（2026-12-07）",
        "url": "https://mamomura.com/",
        "kind": "member"
      },
      {
        "label": "マーモット村東京・吉祥寺 公式X（吉祥寺は 2026-08-08 開業）",
        "url": "https://x.com/marmotmura/status/2077962950850302375",
        "kind": "member"
      }
    ],
    "evidenceKind": "member-post",
    "post": {
      "url": "https://x.com/marmotmura/status/2077962950850302375",
      "author": "マーモット村東京・吉祥寺 公式X（吉祥寺は 2026-08-08 開業）",
      "postedAt": null,
      "platform": "x",
      "accessible": true
    },
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "sumida-sangyo-kaikan--track-d-002",
    "spotId": "sumida-sangyo-kaikan",
    "kind": "event",
    "title": "19thシングル『ラブソングに襲われる』発売記念スペシャルリリースイベント vol.2（グループお見送り会）",
    "date": "2025-09-14",
    "songIds": [],
    "memberIds": [
      "sasaki-maika",
      "takamatsu-hitomi",
      "yamamoto-anna",
      "oba-hana",
      "otoshima-risa",
      "noguchi-iori",
      "morohashi-sana",
      "otani-emiri",
      "saito-kiara",
      "takiwaki-shoko"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "発売記念のお見送り会（3部制・全10人）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS 10266（2025）",
        "url": "https://equal-love.jp/news/detail/10266",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "roppongi-hills--track-d-004",
    "spotId": "roppongi-hills",
    "kind": "event",
    "title": "テレビ朝日「アイ＝ラブ！げーみんぐ」サマフェス公開収録2026",
    "date": "2026-07-28",
    "songIds": [],
    "memberIds": [
      "saito-kiara",
      "sasaki-maika",
      "oba-hana",
      "takiwaki-shoko"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "冠番組の公開収録（テレビ朝日・六本木ヒルズ SUMMER FES の中）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS 11756（2026）",
        "url": "https://equal-love.jp/news/detail/11756",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "appearanceId": "playful-fishing-haneda--v442-r87-0010",
    "spotId": "playful-fishing-haneda",
    "kind": "youtube",
    "title": "大谷映美里 YouTube「みりにゃと申します。」みんなで釣りに行ってきたよ🎣【イコラブ】",
    "date": "2023-06-16",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "sasaki-maika",
      "morohashi-sana",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=dBQtXEDWXqw",
    "timeSeconds": null,
    "scene": "釣りの場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の動画・告知で作品や出演は確かめられますが、場所の名前は公式に出ていません。",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「みんなで釣りに行ってきたよ【イコラブ】」（ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/25164517.html",
        "kind": "fan-blog"
      },
      {
        "label": "みんなで釣りに行ってきたよ🎣【イコラブ】",
        "url": "https://www.youtube.com/watch?v=dBQtXEDWXqw",
        "kind": "member"
      },
      {
        "label": "PLAYFUL FISHING 公式",
        "url": "https://playful-fishing.com/",
        "kind": "facility"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "mashiko-kottomura--v442-r87-0022",
    "spotId": "mashiko-kottomura",
    "kind": "tv",
    "title": "魅せます！とちブラ 2025 #4「とちぎが誇る益子焼」（とちぎテレビ・栃木県）",
    "date": "2025-04-26",
    "songIds": [],
    "memberIds": [
      "saito-kiara"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=hDkMzCv9seg",
    "timeSeconds": null,
    "scene": "益子の店めぐり（ブログの画面 0:32 付近）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の動画・告知で作品や出演は確かめられますが、場所の名前は公式に出ていません。",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「【とちブラ 2025 #4】とちぎが誇る益子焼」（ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/27855148.html",
        "kind": "fan-blog"
      },
      {
        "label": "齋藤樹愛羅 公式 X（YouTube 公開の告知）",
        "url": "https://x.com/saitou_kiara/status/1920099092870647998",
        "kind": "official"
      },
      {
        "label": "栃木県公式チャンネル【とちブラ 2025 #4】",
        "url": "https://www.youtube.com/watch?v=hDkMzCv9seg",
        "kind": "official"
      },
      {
        "label": "栃木県 公式 X（2025-05-07 の投稿・検索結果で確認）",
        "url": "https://x.com/pref_tochigi",
        "kind": "municipality"
      },
      {
        "label": "栃ナビ！益子骨董村",
        "url": "https://www.tochinavi.net/spot/home/?id=10837",
        "kind": "other"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "moegi-jonaizaka--v442-r87-0023",
    "spotId": "moegi-jonaizaka",
    "kind": "tv",
    "title": "魅せます！とちブラ 2025 #4「とちぎが誇る益子焼」（とちぎテレビ・栃木県）",
    "date": "2025-04-26",
    "songIds": [],
    "memberIds": [
      "saito-kiara"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=hDkMzCv9seg",
    "timeSeconds": null,
    "scene": "益子焼の器の店の場面（ブログの画面 1:14 付近）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の動画・告知で作品や出演は確かめられますが、場所の名前は公式に出ていません。",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「【とちブラ 2025 #4】とちぎが誇る益子焼」（ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/27855148.html",
        "kind": "fan-blog"
      },
      {
        "label": "齋藤樹愛羅 公式 X（YouTube 公開の告知）",
        "url": "https://x.com/saitou_kiara/status/1920099092870647998",
        "kind": "official"
      },
      {
        "label": "栃木県公式チャンネル【とちブラ 2025 #4】",
        "url": "https://www.youtube.com/watch?v=hDkMzCv9seg",
        "kind": "official"
      },
      {
        "label": "栃木県 公式 X（2025-05-07 の投稿・検索結果で確認）",
        "url": "https://x.com/pref_tochigi",
        "kind": "municipality"
      },
      {
        "label": "もえぎ 公式",
        "url": "https://mashiko-moegi.com/",
        "kind": "facility"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "cafe-novel-mashiko--v442-r87-0024",
    "spotId": "cafe-novel-mashiko",
    "kind": "tv",
    "title": "魅せます！とちブラ 2025 #4「とちぎが誇る益子焼」（とちぎテレビ・栃木県）",
    "date": "2025-04-26",
    "songIds": [],
    "memberIds": [
      "saito-kiara"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=hDkMzCv9seg",
    "timeSeconds": null,
    "scene": "カフェの場面（ブログの画面 8:46 付近）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の動画・告知で作品や出演は確かめられますが、場所の名前は公式に出ていません。",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「【とちブラ 2025 #4】とちぎが誇る益子焼」（ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/27855148.html",
        "kind": "fan-blog"
      },
      {
        "label": "齋藤樹愛羅 公式 X（YouTube 公開の告知）",
        "url": "https://x.com/saitou_kiara/status/1920099092870647998",
        "kind": "official"
      },
      {
        "label": "栃木県公式チャンネル【とちブラ 2025 #4】",
        "url": "https://www.youtube.com/watch?v=hDkMzCv9seg",
        "kind": "official"
      },
      {
        "label": "栃木県 公式 X（2025-05-07 の投稿・検索結果で確認）",
        "url": "https://x.com/pref_tochigi",
        "kind": "municipality"
      },
      {
        "label": "栃木県観光物産協会「Cafe Novel」",
        "url": "https://www.tochigiji.or.jp/spot/s57724",
        "kind": "tourism"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "unko-museum-tokyo--v442-r87-0031",
    "spotId": "unko-museum-tokyo",
    "kind": "drama",
    "title": "ドラマ『隣の男はよく食べる』第6話（テレビ東京／Paravi）佐々木舞香 本人役ゲスト出演",
    "date": "2023-05-10",
    "songIds": [],
    "memberIds": [
      "sasaki-maika"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "第6話：イコラブのチェキ会の会場として使われた場面（佐々木舞香が本人役）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査（2件）が、作品の場面・内容とこの場所を照らし合わせています。公式の動画・告知で作品や出演は確かめられますが、場所の名前は公式に出ていません。",
    "sources": [
      {
        "label": "「佐々木舞香役：佐々木舞香（=LOVE）」の意義（ファンの調査）",
        "url": "https://ameblo.jp/nukuida/entry-12803506607.html",
        "kind": "fan-blog"
      },
      {
        "label": "ORICON 佐々木舞香のドラマ出演情報",
        "url": "https://www.oricon.co.jp/prof/718283/drama/",
        "kind": "press"
      },
      {
        "label": "＝LOVE 公式【出演情報】Paravi「隣の男はよく食べる」第6話",
        "url": "https://equal-love.jp/news/detail/6643",
        "kind": "official"
      },
      {
        "label": "隣の男はよく食べる ロケ地まとめ（ファンの調査）",
        "url": "https://asikotz.com/entertainment/drama/yokutabe/",
        "kind": "fan-site"
      },
      {
        "label": "チケットぴあ うんこミュージアム TOKYO",
        "url": "https://lp.p.pia.jp/event/leisure/510099/index.html",
        "kind": "other"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "asahiro-nou--v442-r87-0044",
    "spotId": "asahiro-nou",
    "kind": "tv",
    "title": "日本テレビ系「ヒルナンデス！」ローカル線ぶらり旅 in 新潟・日本海ひすいライン（7/30 放送）",
    "date": "2024-07-30",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "能生駅の近くの店に立ち寄る場面（7/30 放送）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の動画・告知で作品や出演は確かめられますが、場所の名前は公式に出ていません。",
    "sources": [
      {
        "label": "ヒルナンデス！公式 X（日本海ひすいラインのぶらり旅の告知）",
        "url": "https://x.com/hirunandes_4ntv/status/1818209140940161192",
        "kind": "official"
      },
      {
        "label": "テレビ新潟 公式 X（放送の告知）",
        "url": "https://x.com/TeNY4ch/status/1818084024356950484",
        "kind": "official"
      },
      {
        "label": "放送内容のまとめサイト（ヒルナンデス【ローカル線ぶらり旅 in 新潟・日本海ひすいライン】）",
        "url": "https://jksearch.info/%E3%83%92%E3%83%AB%E3%83%8A%E3%83%B3%E3%83%87%E3%82%B9%E3%80%90%E3%83%AD%E3%83%BC%E3%82%AB%E3%83%AB%E7%B7%9A%E3%81%B6%E3%82%89%E3%82%8A%E6%97%85-in-%E6%96%B0%E6%BD%9F%E3%83%BB%E6%97%A5%E6%9C%AC/",
        "kind": "other"
      },
      {
        "label": "NAVITIME「あさひ楼」",
        "url": "https://www.navitime.co.jp/poi?spot=02301-2500443",
        "kind": "map"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "brave-point-odaiba--v442-r73-0001",
    "spotId": "brave-point-odaiba",
    "kind": "bonus-video",
    "title": "1st アルバム『全部、内緒。』Type B 特典映像「イコラブ初体験チャレンジ」",
    "date": "2021",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "otoshima-risa"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "サバイバルゲームの場面（音嶋莉沙）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "sources": [
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その16」（ファンの調査）",
        "url": "https://ameblo.jp/hayabusa1043/entry-12668618044.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "naminoue-beach--v442-r73-0005",
    "spotId": "naminoue-beach",
    "kind": "tv",
    "title": "アナザースカイ（日本テレビ）2026年4月18日 ＝LOVE 沖縄",
    "date": "2026-04-18",
    "songIds": [],
    "memberIds": [
      "sasaki-maika",
      "noguchi-iori"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "波上宮のあと、ビーチで海を背に自撮りする場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "sources": [
      {
        "label": "TVでた蔵「佐々木舞香＆野口衣織｜沖縄」",
        "url": "https://datazoo.jp/n/%E4%BD%90%E3%80%85%E6%9C%A8%E8%88%9E%E9%A6%99%EF%BC%86%E9%87%8E%E5%8F%A3%E8%A1%A3%E7%B9%94%EF%BD%9C%E6%B2%96%E7%B8%84/24886016",
        "kind": "other"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（アナザースカイ 沖縄編）（ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/29888149.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "gushichan-hama--v442-r73-0006",
    "spotId": "gushichan-hama",
    "kind": "photobook",
    "title": "野口衣織ファースト写真集『君にしか教えない』（白夜書房）",
    "date": "2021",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "noguchi-iori"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "キービジュアル（赤い衣装で岩に登る）・暗い時間のアザーカット",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "sources": [
      {
        "label": "八重瀬町「ぐしちゃん浜」",
        "url": "https://www.town.yaese.lg.jp/yaese_sight/hakkei/chapter2/",
        "kind": "municipality"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（君にしか教えない）（ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/21027362.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "gatabaru-higata--v442-r73-0007",
    "spotId": "gatabaru-higata",
    "kind": "photobook",
    "title": "野口衣織ファースト写真集『君にしか教えない』（白夜書房）",
    "date": "2021",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "noguchi-iori"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "地平線を写したカット",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "sources": [
      {
        "label": "じゃらんnet「潟原の干潟」",
        "url": "https://www.jalan.net/kankou/spt_guide000000169801/",
        "kind": "other"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（君にしか教えない）（ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/21027362.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "soriya-hatchobori--v442-r73-0008",
    "spotId": "soriya-hatchobori",
    "kind": "bonus-video",
    "title": "＝LOVE 16th Single『呪って呪って』特典映像「イコラブ社員旅行 広島満喫ツアー」",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "10人でお好み焼きを食べる場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "sources": [
      {
        "label": "お好み焼き・鉄板焼きの『そり家』（店の公式サイト）",
        "url": "https://soriyaokonomiyaki.wordpress.com/",
        "kind": "facility"
      },
      {
        "label": "お好み焼きの業界サイトの店舗ページ",
        "url": "https://okonomiyaki.or.jp/shop/view/10320",
        "kind": "other"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（広島満喫ツアー）（ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/25196612.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "buc-ees-texas-city--v442-r73-0012",
    "spotId": "buc-ees-texas-city",
    "kind": "bonus-video",
    "title": "＝LOVE 18th Single 特典映像『イコラブ社員旅行 in ヒューストン』",
    "date": "2025",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "大型のガソリンスタンド兼売店での買い物の場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "sources": [
      {
        "label": "Visit Houston「Buc-ee’s- Texas City」",
        "url": "https://www.visithoustontexas.com/listings/buc-ee%E2%80%99s-texas-city/24727/",
        "kind": "tourism"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（ヒューストン）（ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/27895982.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "modis-shibuya--v442-r73-0013",
    "spotId": "modis-shibuya",
    "kind": "mv",
    "title": "＝LOVE「推しのいる世界」MV（6th Single c/w）",
    "date": "2019",
    "datePrecision": "year",
    "songIds": [
      "oshi-no-iru-sekai"
    ],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "カラオケの部屋の場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "sources": [
      {
        "label": "カラオケパセラ 渋谷エリア店舗一覧（運営会社）",
        "url": "https://www.pasela.co.jp/shop/tokyo/shibuya/",
        "kind": "company"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（推しのいる世界）（ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/20787093.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "miraikan-taimei--v442-r73-0014",
    "spotId": "miraikan-taimei",
    "kind": "mv",
    "title": "＝LOVE「いらない ツインテール」MV（5th Single c/w）",
    "date": "2019",
    "datePrecision": "year",
    "songIds": [
      "iranai-twintail"
    ],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "校舎の中の場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（いらない ツインテール）（ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/20786402.html",
        "kind": "fan-blog"
      },
      {
        "label": "豊島区「みらい館大明」",
        "url": "https://www.city.toshima.lg.jp/132/miryoku/meguru/spot/jimotoshima009.html",
        "kind": "municipality"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "haneda-jinja--v442-r73-0015",
    "spotId": "haneda-jinja",
    "kind": "mv",
    "title": "＝LOVE「どこが好きか言って」MV（15th Single c/w）",
    "date": "2023",
    "datePrecision": "year",
    "songIds": [
      "doko-ga-suki-ka-itte"
    ],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "神社の場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（どこが好きか言って）（ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/22657005.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "etta-jazz-cafe--v442-r73-0016",
    "spotId": "etta-jazz-cafe",
    "kind": "tv",
    "title": "旅ランTV #2 呉・江田島編（広島ホームテレビ）",
    "date": "2022",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "カフェの場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "sources": [
      {
        "label": "江田島へ行こう「ETTA JAZZ CAFE」",
        "url": "https://www.go-etajima.net/ettajazzcafe.html",
        "kind": "tourism"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV 呉・江田島）（ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/28117066.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "kure-bijutsukan-dori--v442-r73-0017",
    "spotId": "kure-bijutsukan-dori",
    "kind": "tv",
    "title": "旅ランTV 第8弾 呉編（広島ホームテレビ）",
    "date": "2024-09-30",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "ランニング・立ち寄りの場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV 呉編）（ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/28117268.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "nippon-budokan--v442-r73-0018",
    "spotId": "nippon-budokan",
    "kind": "tv",
    "title": "広島ホームテレビ開局55周年特番「旅ランTV」#10 東京編（皇居ラン）",
    "date": "2025",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "takiwaki-shoko",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "皇居ランの途中の場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV 東京編）（ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/29430798.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "shurijo-park--v442-r73-0020",
    "spotId": "shurijo-park",
    "kind": "youtube",
    "title": "日本テレビ「ANOTHER SKY」公式 YouTube【地上波未公開】＝LOVE 佐々木舞香&野口衣織 初めての首里城観光 in 那覇",
    "date": "2026-04-18",
    "songIds": [],
    "memberIds": [
      "sasaki-maika",
      "noguchi-iori"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=o5uZjZbKsEg",
    "timeSeconds": null,
    "scene": "2人で初めての首里城観光（西のアザナなど）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の動画・告知で作品や出演は確かめられますが、場所の名前は公式に出ていません。",
    "sources": [
      {
        "label": "【地上波未公開】＝LOVE 佐々木舞香&野口衣織 初めての首里城観光 in 那覇（番組公式 YouTube）",
        "url": "https://www.youtube.com/watch?v=o5uZjZbKsEg",
        "kind": "tv"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（地上波未公開 首里城）（ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/30033279.html",
        "kind": "fan-blog"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？「アナザースカイ 2026年4月18日放送」（ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/29888149.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "nexus-farm-okuma--v442-r73-0021",
    "spotId": "nexus-farm-okuma",
    "kind": "youtube",
    "title": "復興庁公式 YouTube「【MEETS！ふくしま】イコラブが福島の新たな魅力を発見する旅」",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "morohashi-sana",
      "oba-hana"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "太陽光を使ういちごの栽培施設を訪ねる場面",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "施設・企業・主催者の公式の発表に、＝LOVE の企画・出演の場所として名前があります。",
    "sources": [
      {
        "label": "復興庁 MEETS！ふくしま イベントレポート",
        "url": "https://www.reconstruction.go.jp/fukko-pr/2018/fukushimanoima/tanoshimu/event/meets/aeon_er.html",
        "kind": "official"
      },
      {
        "label": "ネクサスファームおおくま 会社概要",
        "url": "https://nexus-f.co.jp/company-info",
        "kind": "facility"
      },
      {
        "label": "大熊町「ネクサスファームおおくま」",
        "url": "https://www.town.okuma.fukushima.jp/site/map/14438.html",
        "kind": "municipality"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "asakusa-kaminarimon-nakamise--v442-r73-0022",
    "spotId": "asakusa-kaminarimon-nakamise",
    "kind": "youtube",
    "title": "イコノイジョイch「【天国と地獄】大吉は誰？辛口おみくじで明暗くっきり！」",
    "date": "2024",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "takiwaki-shoko",
      "takamatsu-hitomi",
      "noguchi-iori",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "宝蔵門・本堂・おみくじの場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（イコノイジョイch おみくじ）（ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/25143131.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "mekiri-zaka--v442-r73-0023",
    "spotId": "mekiri-zaka",
    "kind": "photobook",
    "title": "blt graph. vol.88（野口衣織）",
    "date": "2023",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "noguchi-iori"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "坂道のグラビア",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（blt graph.）（ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/27941617.html",
        "kind": "fan-blog"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "igarashi-river-shoei-bridge--v442-r73-0024",
    "spotId": "igarashi-river-shoei-bridge",
    "kind": "tv",
    "title": "MBS/TBS ドラマイズム「DIY!! -どぅー・いっと・ゆあせるふ-」（須理出未来＝ぷりん 役）",
    "date": "2023",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "noguchi-iori"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "第2話・最終話の河川敷の場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "sources": [
      {
        "label": "ロケ地まとめ（DIY!!）（ファンの調査）",
        "url": "https://asikotz.com/entertainment/drama/diy/",
        "kind": "fan-site"
      },
      {
        "label": "三条市（DIY!! のロケ）",
        "url": "https://www.city.sanjo.niigata.jp/soshiki/keizaibu/eigyosenryakushitsu/eisen/17047.html",
        "kind": "municipality"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "ex-theater-roppongi--v442-r73-0026",
    "spotId": "ex-theater-roppongi",
    "kind": "event",
    "title": "テレビ朝日「アイ＝ラブ！げーみんぐ」公開収録 2024春",
    "date": "2024-03-19",
    "songIds": [],
    "memberIds": [
      "saito-kiara",
      "sasaki-maika",
      "takiwaki-shoko",
      "noguchi-iori",
      "yamamoto-anna",
      "oba-hana",
      "takamatsu-hitomi",
      "morohashi-sana"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "番組の公開収録（2部制）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "施設・企業・主催者の公式の発表に、＝LOVE の企画・出演の場所として名前があります。",
    "sources": [
      {
        "label": "EX THEATER ROPPONGI 公式スケジュール",
        "url": "https://www.ex-theater.com/schedule/1639/",
        "kind": "facility"
      },
      {
        "label": "イープラス 会場情報",
        "url": "https://eplus.jp/sf/venue/1061030",
        "kind": "other"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "tokyo-dream-park--v442-r73-0027",
    "spotId": "tokyo-dream-park",
    "kind": "event",
    "title": "テレビ朝日「アイ＝ラブ！げーみんぐ」公開収録2026春",
    "date": "2026-04-28",
    "songIds": [],
    "memberIds": [
      "saito-kiara",
      "sasaki-maika"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "屋外ドリームテラス特設ステージでの公開収録（同じ施設の SGCホール有明で 2026-11-27「GIFT」にもグループ出演）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-03-22）",
        "url": "https://equal-love.jp/news/detail/11295",
        "kind": "official"
      },
      {
        "label": "Wikidata「Tokyo Dream Park」",
        "url": "https://www.wikidata.org/wiki/Q122999527",
        "kind": "other"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "kenmin-kyosai-mirai-hall--v442-r73-0028",
    "spotId": "kenmin-kyosai-mirai-hall",
    "kind": "event",
    "title": "高木豊のプロ野球大会議2025in横浜",
    "date": "2025-11-09",
    "songIds": [],
    "memberIds": [
      "takiwaki-shoko"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "プロ野球のトークイベントに出演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2025-10-09）",
        "url": "https://equal-love.jp/news/detail/10596",
        "kind": "official"
      },
      {
        "label": "横浜市の文化施設情報「県民共済みらいホール」",
        "url": "https://artnavi.yokohama/art-spot/1589/",
        "kind": "municipality"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "fm-fukuoka-studio--v442-r73-0029",
    "spotId": "fm-fukuoka-studio",
    "kind": "event",
    "title": "FM福岡「Ultra Radio Connection～DIG !!!!!!!!! FUKUOKA」サテライト生出演",
    "date": "2025-03-04",
    "songIds": [],
    "memberIds": [
      "otoshima-risa"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "サテライトスタジオからの生出演（観覧可）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE",
        "url": "https://equal-love.jp/schedule/detail/9690",
        "kind": "official"
      },
      {
        "label": "FM FUKUOKA 公式サイト",
        "url": "https://fmfukuoka.co.jp/?st=0",
        "kind": "company"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "maruya-shoten-nakaminato--v442-r73-0031",
    "spotId": "maruya-shoten-nakaminato",
    "kind": "tv",
    "title": "日本テレビ「ヒルナンデス！」ローカル線ぶらり旅inひたちなか海浜鉄道（前半）",
    "date": "2026-02-10",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "高田の鉄橋駅の立ち寄り先として紹介（マドンナ＝髙松瞳のロケ）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "sources": [
      {
        "label": "日本テレビ「ヒルナンデス！」番組公式ページ",
        "url": "https://www.ntv.co.jp/hirunan/articles/3081d4xj26a1s1u0of4o.html",
        "kind": "tv"
      },
      {
        "label": "ぷらっとみと「からあげ専門店マルヤ商店」",
        "url": "https://plamito.com/detail/705/index.html",
        "kind": "other"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "godaime-tsunezo--v442-r73-0032",
    "spotId": "godaime-tsunezo",
    "kind": "tv",
    "title": "日本テレビ「ヒルナンデス！」ローカル線ぶらり旅inひたちなか海浜鉄道（前半）",
    "date": "2026-02-10",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "高田の鉄橋駅の立ち寄り先として紹介（マドンナ＝髙松瞳のロケ）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "sources": [
      {
        "label": "日本テレビ「ヒルナンデス！」番組公式ページ",
        "url": "https://www.ntv.co.jp/hirunan/articles/3081d4xj26a1s1u0of4o.html",
        "kind": "tv"
      },
      {
        "label": "ひたちなか市「こだわり干物屋 五代目常造」",
        "url": "https://www.city.hitachinaka.lg.jp/business/nousuigyo/1002800/1002828/1002839/1002841/1002844.html",
        "kind": "municipality"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "nakaminato-osakana-ichiba--v442-r73-0033",
    "spotId": "nakaminato-osakana-ichiba",
    "kind": "tv",
    "title": "日本テレビ「ヒルナンデス！」ローカル線ぶらり旅inひたちなか海浜鉄道（前半）",
    "date": "2026-02-10",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "那珂湊駅の立ち寄り先として紹介（マドンナ＝髙松瞳のロケ）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "sources": [
      {
        "label": "日本テレビ「ヒルナンデス！」番組公式ページ",
        "url": "https://www.ntv.co.jp/hirunan/articles/3081d4xj26a1s1u0of4o.html",
        "kind": "tv"
      },
      {
        "label": "OpenStreetMap「那珂湊おさかな市場」",
        "url": "https://nominatim.openstreetmap.org/",
        "kind": "map"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "yamasa-nakaminato--v442-r73-0034",
    "spotId": "yamasa-nakaminato",
    "kind": "tv",
    "title": "日本テレビ「ヒルナンデス！」ローカル線ぶらり旅inひたちなか海浜鉄道（前半）",
    "date": "2026-02-10",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "那珂湊駅の立ち寄り先として紹介（マドンナ＝髙松瞳のロケ）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "sources": [
      {
        "label": "日本テレビ「ヒルナンデス！」番組公式ページ",
        "url": "https://www.ntv.co.jp/hirunan/articles/3081d4xj26a1s1u0of4o.html",
        "kind": "tv"
      },
      {
        "label": "Retty「和風レストランやまさ」",
        "url": "https://retty.me/area/PRE08/ARE56/SUB5602/100001221143/",
        "kind": "other"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "ribisco-hitachinaka--v442-r73-0035",
    "spotId": "ribisco-hitachinaka",
    "kind": "tv",
    "title": "日本テレビ「ヒルナンデス！」ローカル線ぶらり旅inひたちなか海浜鉄道（前半）",
    "date": "2026-02-10",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "那珂湊駅の立ち寄り先として紹介（マドンナ＝髙松瞳のロケ）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "sources": [
      {
        "label": "日本テレビ「ヒルナンデス！」番組公式ページ",
        "url": "https://www.ntv.co.jp/hirunan/articles/3081d4xj26a1s1u0of4o.html",
        "kind": "tv"
      },
      {
        "label": "ホットペッパー「リビスコ ひたちなか店」",
        "url": "https://www.hotpepper.jp/strJ004191841/",
        "kind": "other"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "kashikobo-sakaba--v442-r73-0036",
    "spotId": "kashikobo-sakaba",
    "kind": "tv",
    "title": "日本テレビ「ヒルナンデス！」ローカル線ぶらり旅inひたちなか海浜鉄道（前半）",
    "date": "2026-02-10",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "那珂湊駅の立ち寄り先として紹介（マドンナ＝髙松瞳のロケ）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "sources": [
      {
        "label": "日本テレビ「ヒルナンデス！」番組公式ページ",
        "url": "https://www.ntv.co.jp/hirunan/articles/3081d4xj26a1s1u0of4o.html",
        "kind": "tv"
      },
      {
        "label": "ひたちなか通信「菓子工房SAKABA」",
        "url": "https://hitachinaka-tsushin.com/introduce/sakaba/",
        "kind": "other"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "ajirushi-hitachinaka--v442-r73-0037",
    "spotId": "ajirushi-hitachinaka",
    "kind": "tv",
    "title": "日本テレビ「ヒルナンデス！」ローカル線ぶらり旅inひたちなか海浜鉄道（後半）",
    "date": "2026-02-17",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "殿山駅の立ち寄り先として紹介（マドンナ＝髙松瞳のロケ）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "sources": [
      {
        "label": "日本テレビ「ヒルナンデス！」番組公式ページ",
        "url": "https://www.ntv.co.jp/hirunan/articles/3081foa73y3fijntvt7k.html",
        "kind": "tv"
      },
      {
        "label": "あ印「工場直売所 営業再開のお知らせ」",
        "url": "https://www.ajirushi.com/news/post-2534/",
        "kind": "company"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "kantojo-hitachinaka--v442-r73-0040",
    "spotId": "kantojo-hitachinaka",
    "kind": "tv",
    "title": "日本テレビ「ヒルナンデス！」ローカル線ぶらり旅inひたちなか海浜鉄道（後半）",
    "date": "2026-02-17",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "美乃浜学園駅の立ち寄り先として紹介（マドンナ＝髙松瞳のロケ）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "sources": [
      {
        "label": "日本テレビ「ヒルナンデス！」番組公式ページ",
        "url": "https://www.ntv.co.jp/hirunan/articles/3081foa73y3fijntvt7k.html",
        "kind": "tv"
      },
      {
        "label": "ひたちなか市「市指定名勝」",
        "url": "https://www.city.hitachinaka.lg.jp/shiminkatsudo/bunka/1002389/1008219/1006221.html",
        "kind": "municipality"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "hoshiimo-jinja--v442-r73-0041",
    "spotId": "hoshiimo-jinja",
    "kind": "tv",
    "title": "日本テレビ「ヒルナンデス！」ローカル線ぶらり旅inひたちなか海浜鉄道（後半）",
    "date": "2026-02-17",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "阿字ヶ浦駅の立ち寄り先として紹介（マドンナ＝髙松瞳のロケ）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "sources": [
      {
        "label": "日本テレビ「ヒルナンデス！」番組公式ページ",
        "url": "https://www.ntv.co.jp/hirunan/articles/3081foa73y3fijntvt7k.html",
        "kind": "tv"
      },
      {
        "label": "ぷらっとみと「cafe kuil」アクセス",
        "url": "https://plamito.com/detail/1044/access.html",
        "kind": "other"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "cafe-kuil-ajigaura--v442-r73-0042",
    "spotId": "cafe-kuil-ajigaura",
    "kind": "tv",
    "title": "日本テレビ「ヒルナンデス！」ローカル線ぶらり旅inひたちなか海浜鉄道（後半）",
    "date": "2026-02-17",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "阿字ヶ浦駅の立ち寄り先として紹介（マドンナ＝髙松瞳のロケ）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "sources": [
      {
        "label": "日本テレビ「ヒルナンデス！」番組公式ページ",
        "url": "https://www.ntv.co.jp/hirunan/articles/3081foa73y3fijntvt7k.html",
        "kind": "tv"
      },
      {
        "label": "ぷらっとみと「cafe kuil」",
        "url": "https://plamito.com/detail/1044/index.html",
        "kind": "other"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "ajigaura-onsen-nozomi--v442-r73-0043",
    "spotId": "ajigaura-onsen-nozomi",
    "kind": "tv",
    "title": "日本テレビ「ヒルナンデス！」ローカル線ぶらり旅inひたちなか海浜鉄道（後半）",
    "date": "2026-02-17",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "阿字ヶ浦駅の立ち寄り先として紹介（マドンナ＝髙松瞳のロケ）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "sources": [
      {
        "label": "日本テレビ「ヒルナンデス！」番組公式ページ",
        "url": "https://www.ntv.co.jp/hirunan/articles/3081foa73y3fijntvt7k.html",
        "kind": "tv"
      },
      {
        "label": "All About ニュース「阿字ヶ浦温泉のぞみ」",
        "url": "https://news.allabout.co.jp/articles/o/126178/",
        "kind": "press"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "gettoku-hanten-itoigawa--v442-r73-0047",
    "spotId": "gettoku-hanten-itoigawa",
    "kind": "tv",
    "title": "日本テレビ「ヒルナンデス！」ローカル線ぶらり旅in日本海ひすいライン（前半）",
    "date": "2024-07-30",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "えちごトキめき鉄道 日本海ひすいラインの旅で紹介（マドンナ＝髙松瞳のロケ）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "sources": [
      {
        "label": "日本テレビ「ヒルナンデス！」番組公式ページ",
        "url": "https://www.ntv.co.jp/hirunan/articles/3081yid2e4kwwadpnav9.html",
        "kind": "tv"
      },
      {
        "label": "糸魚川市「月徳飯店（地産地消推進店）」",
        "url": "https://www.city.itoigawa.lg.jp/site/itoigawa-tisanntisyou/9594.html",
        "kind": "municipality"
      },
      {
        "label": "ヒルナンデス！公式 X（日本海ひすいラインのぶらり旅の告知）",
        "url": "https://x.com/hirunandes_4ntv/status/1818209140940161192",
        "kind": "official"
      },
      {
        "label": "テレビ新潟 公式 X（放送の告知）",
        "url": "https://x.com/TeNY4ch/status/1818084024356950484",
        "kind": "official"
      },
      {
        "label": "放送内容のまとめサイト（ヒルナンデス【ローカル線ぶらり旅 in 新潟・日本海ひすいライン】）",
        "url": "https://jksearch.info/%E3%83%92%E3%83%AB%E3%83%8A%E3%83%B3%E3%83%87%E3%82%B9%E3%80%90%E3%83%AD%E3%83%BC%E3%82%AB%E3%83%AB%E7%B7%9A%E3%81%B6%E3%82%89%E3%82%8A%E6%97%85-in-%E6%96%B0%E6%BD%9F%E3%83%BB%E6%97%A5%E6%9C%AC/",
        "kind": "other"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "bentenwa-nou--v442-r73-0050",
    "spotId": "bentenwa-nou",
    "kind": "tv",
    "title": "日本テレビ「ヒルナンデス！」ローカル線ぶらり旅in日本海ひすいライン（前半）",
    "date": "2024-07-30",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "えちごトキめき鉄道 日本海ひすいラインの旅で紹介（マドンナ＝髙松瞳のロケ）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "sources": [
      {
        "label": "日本テレビ「ヒルナンデス！」番組公式ページ",
        "url": "https://www.ntv.co.jp/hirunan/articles/3081yid2e4kwwadpnav9.html",
        "kind": "tv"
      },
      {
        "label": "にいがた観光ナビ「弁天岩」",
        "url": "https://niigata-kankou.or.jp/spot/15535",
        "kind": "tourism"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "dining-cafe-r8-arimagawa--v442-r73-0053",
    "spotId": "dining-cafe-r8-arimagawa",
    "kind": "tv",
    "title": "日本テレビ「ヒルナンデス！」ローカル線ぶらり旅in日本海ひすいライン（後半）",
    "date": "2024-08-06",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "えちごトキめき鉄道 日本海ひすいラインの旅で紹介（マドンナ＝髙松瞳のロケ）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "sources": [
      {
        "label": "日本テレビ「ヒルナンデス！」番組公式ページ",
        "url": "https://www.ntv.co.jp/hirunan/articles/3081yztlnqmqxegw8krz.html",
        "kind": "tv"
      },
      {
        "label": "テレビ新潟「DINING CAFE R8」",
        "url": "https://025.teny.co.jp/gourmet/jyouetsu-dining-cafe-r8",
        "kind": "tv"
      },
      {
        "label": "ヒルナンデス！公式 X（日本海ひすいラインのぶらり旅の告知）",
        "url": "https://x.com/hirunandes_4ntv/status/1818209140940161192",
        "kind": "official"
      },
      {
        "label": "テレビ新潟 公式 X（放送の告知）",
        "url": "https://x.com/TeNY4ch/status/1818084024356950484",
        "kind": "official"
      },
      {
        "label": "放送内容のまとめサイト（ヒルナンデス【ローカル線ぶらり旅 in 新潟・日本海ひすいライン】）",
        "url": "https://jksearch.info/%E3%83%92%E3%83%AB%E3%83%8A%E3%83%B3%E3%83%87%E3%82%B9%E3%80%90%E3%83%AD%E3%83%BC%E3%82%AB%E3%83%AB%E7%B7%9A%E3%81%B6%E3%82%89%E3%82%8A%E6%97%85-in-%E6%96%B0%E6%BD%9F%E3%83%BB%E6%97%A5%E6%9C%AC/",
        "kind": "other"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "expo-park-shimonohiroba--v442-r73-0056",
    "spotId": "expo-park-shimonohiroba",
    "kind": "event",
    "title": "In memory of EXPO'70 万博へGO! with MBS2018（MBSラジオ 公開録音「ヒットスタジオ祭」）",
    "date": "2018-09-15",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "特設ステージでのラジオの公開録音に出演（観覧無料）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2018-07-31）",
        "url": "https://equal-love.jp/news/detail/850",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "sumida-sangyo-kaikan--v442-r73-0058",
    "spotId": "sumida-sangyo-kaikan",
    "kind": "event",
    "title": "＝LOVE 20thシングル『劇薬中毒』発売記念スペシャルリリースイベント（東京）",
    "date": "2026-02-14",
    "songIds": [],
    "memberIds": [
      "otoshima-risa",
      "sasaki-maika",
      "yamamoto-anna",
      "otani-emiri",
      "takiwaki-shoko",
      "noguchi-iori",
      "oba-hana",
      "saito-kiara",
      "morohashi-sana"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "3部制のお見送り会",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE",
        "url": "https://equal-love.jp/schedule/detail/11111",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式 NEWS（リリースイベント決定）",
        "url": "https://equal-love.jp/news/detail/11129",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "royal-garden-cafe-aoyama--v442-fb-0002",
    "spotId": "royal-garden-cafe-aoyama",
    "kind": "mv",
    "title": "＝LOVE 11th Single『あの子コンプレックス』MV",
    "date": "2022",
    "datePrecision": "year",
    "songIds": [
      "ano-ko-complex"
    ],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "MV 4:05・4:06 ごろのカフェの場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "sources": [
      {
        "label": "=LOVE 11th Single『あの子コンプレックス』MVロケ地（ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/20793779.html",
        "kind": "fan-blog"
      },
      {
        "label": "ロイヤルガーデンカフェ青山 店舗ページ",
        "url": "https://royal-gardencafe.com/aoyama/",
        "kind": "facility"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "murakami-bokujo-chitose--v442-fb-0004",
    "spotId": "murakami-bokujo-chitose",
    "kind": "youtube",
    "title": "イコノイジョイch「北海道旅 #1・#2」（大谷映美里・佐々木舞香）",
    "date": "2022-04",
    "datePrecision": "month",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "sasaki-maika"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=MACQAREqCJQ",
    "timeSeconds": null,
    "scene": "バター作り体験の場面（#2 0:33〜、#1 9:44 ごろ）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査（2件）が、作品の場面・内容とこの場所を照らし合わせています。公式の動画・告知で作品や出演は確かめられますが、場所の名前は公式に出ていません。",
    "sources": [
      {
        "label": "【女子旅】イコラブが北海道を遊び尽くす！【北海道旅#2】（ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/25155387.html",
        "kind": "fan-blog"
      },
      {
        "label": "【北海道旅#1】Vlog 全国ツアー初日翌日 2人で北海道（ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/25155370.html",
        "kind": "fan-blog"
      },
      {
        "label": "【女子旅】イコラブが北海道を遊び尽くす！【北海道旅#2】",
        "url": "https://www.youtube.com/watch?v=MACQAREqCJQ",
        "kind": "official"
      },
      {
        "label": "むらかみ牧場 公式サイト",
        "url": "https://murakami-farm.com/",
        "kind": "facility"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "shin-miura-hakata--v442-fb-0006",
    "spotId": "shin-miura-hakata",
    "kind": "youtube",
    "title": "イコノイジョイch「福岡旅 #1・#2」（音嶋莉沙・佐々木舞香）",
    "date": "2021-07-04",
    "songIds": [],
    "memberIds": [
      "otoshima-risa",
      "sasaki-maika"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=HoSaJsed33M",
    "timeSeconds": null,
    "scene": "#2 で水炊きを食べながら話す場面（0:06 ほか）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査（2件）が、作品の場面・内容とこの場所を照らし合わせています。公式の動画・告知で作品や出演は確かめられますが、場所の名前は公式に出ていません。",
    "sources": [
      {
        "label": "【本音トーク】夜ご飯食べながら二人で語り合ってきました【福岡旅#2】（ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/25146466.html",
        "kind": "fan-blog"
      },
      {
        "label": "【博多Vlog】福岡旅#1（ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/25146461.html",
        "kind": "fan-blog"
      },
      {
        "label": "【本音トーク】夜ご飯食べながら二人で語り合ってきました【福岡旅#2】",
        "url": "https://www.youtube.com/watch?v=HoSaJsed33M",
        "kind": "official"
      },
      {
        "label": "新三浦 博多本店 公式サイト",
        "url": "https://www.shinmiura-honten.com",
        "kind": "facility"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "yasaka-jinja-kyoto--v442-fb-0007",
    "spotId": "yasaka-jinja-kyoto",
    "kind": "youtube",
    "title": "イコノイジョイch「メンバーだけで旅行に行ってきました！！！【大阪&京都旅】」",
    "date": "2023-01-05",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "oba-hana",
      "otoshima-risa",
      "saito-kiara",
      "saito-nagisa",
      "sasaki-maika",
      "takamatsu-hitomi",
      "takiwaki-shoko",
      "noguchi-iori",
      "morohashi-sana",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=YgOd8ZpFaUU",
    "timeSeconds": null,
    "scene": "9:08 ごろの西楼門前の場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の動画・告知で作品や出演は確かめられますが、場所の名前は公式に出ていません。",
    "sources": [
      {
        "label": "メンバーだけで旅行に行ってきました！！！【大阪&京都旅】（ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/25159429.html",
        "kind": "fan-blog"
      },
      {
        "label": "メンバーだけで旅行に行ってきました！！！【大阪&京都旅】",
        "url": "https://www.youtube.com/watch?v=YgOd8ZpFaUU",
        "kind": "official"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "okabeya-kiyomizu--v442-fb-0008",
    "spotId": "okabeya-kiyomizu",
    "kind": "youtube",
    "title": "イコノイジョイch「メンバーだけで旅行に行ってきました！！！【大阪&京都旅】」",
    "date": "2023-01-05",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "oba-hana",
      "otoshima-risa",
      "saito-kiara",
      "saito-nagisa",
      "sasaki-maika",
      "takamatsu-hitomi",
      "takiwaki-shoko",
      "noguchi-iori",
      "morohashi-sana",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=YgOd8ZpFaUU",
    "timeSeconds": null,
    "scene": "6:34 ごろの湯豆腐の食事の場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の動画・告知で作品や出演は確かめられますが、場所の名前は公式に出ていません。",
    "sources": [
      {
        "label": "メンバーだけで旅行に行ってきました！！！【大阪&京都旅】（ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/25159429.html",
        "kind": "fan-blog"
      },
      {
        "label": "メンバーだけで旅行に行ってきました！！！【大阪&京都旅】",
        "url": "https://www.youtube.com/watch?v=YgOd8ZpFaUU",
        "kind": "official"
      },
      {
        "label": "名物ゆどうふ 京都・清水順正 おかべ家",
        "url": "https://www.okabeya.com/",
        "kind": "facility"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "hiroshima-yume-plaza--v442-fb-0009",
    "spotId": "hiroshima-yume-plaza",
    "kind": "youtube",
    "title": "イコノイジョイch「【Vlog】杏奈の地元広島で遊び尽くしました【いおあん超自由旅】」",
    "date": "2024-03-24",
    "songIds": [],
    "memberIds": [
      "noguchi-iori",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=FFILw3D41B8",
    "timeSeconds": null,
    "scene": "11:17 ごろの本通の県産品ショップの場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の動画・告知で作品や出演は確かめられますが、場所の名前は公式に出ていません。",
    "sources": [
      {
        "label": "【Vlog】杏奈の地元広島で遊び尽くしました【いおあん超自由旅】（ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/25163667.html",
        "kind": "fan-blog"
      },
      {
        "label": "【Vlog】杏奈の地元広島で遊び尽くしました【いおあん超自由旅】",
        "url": "https://www.youtube.com/watch?v=FFILw3D41B8",
        "kind": "official"
      },
      {
        "label": "市町村情報センター ひろしま夢ぷらざ",
        "url": "https://www.yumeplaza.com/",
        "kind": "facility"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "sakura-terrace-ujiie--v442-fb-0010",
    "spotId": "sakura-terrace-ujiie",
    "kind": "tv",
    "title": "魅せます！とちブラ（とちぎテレビ・栃木県広報番組）2023 #38「氏家雛めぐり」",
    "date": "2024-02-10",
    "songIds": [],
    "memberIds": [
      "saito-kiara"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "5:04 ごろの雛飾り展示の場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "sources": [
      {
        "label": "【とちブラ 2023 #38】氏家雛めぐり（ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/26313476.html",
        "kind": "fan-blog"
      },
      {
        "label": "第22回 氏家雛めぐり（さくら市観光）",
        "url": "https://sakura-navi.net/event/ujiie-hinameguri22/",
        "kind": "tourism"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "boat-race-hamanako--v442-fb-0011",
    "spotId": "boat-race-hamanako",
    "kind": "youtube",
    "title": "イコノイジョイch「【イコラブが奇跡起こす！？】イコラブボートレース部が元ボートレーサーと舟券予想バトル」",
    "date": "2026-01-29",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi",
      "oba-hana"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=HQeiAtVdaIc",
    "timeSeconds": null,
    "scene": "場内での舟券予想バトル",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式の発表・動画の説明欄に、場所の名前があります。",
    "sources": [
      {
        "label": "イコラブボートレース部が元ボートレーサーと舟券予想バトル（ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/29410468.html",
        "kind": "fan-blog"
      },
      {
        "label": "【イコラブが奇跡起こす！？】イコラブボートレース部が元ボートレーサーと舟券予想バトル🔥",
        "url": "https://www.youtube.com/watch?v=HQeiAtVdaIc",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "mazda-stadium--v442-fb-0012",
    "spotId": "mazda-stadium",
    "kind": "youtube",
    "title": "イコノイジョイch「【それ行けカープ】出演告知！杏奈パパにお知らせ！スタジアム観戦！」",
    "date": "2024-04-17",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna",
      "takamatsu-hitomi",
      "sasaki-maika"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=WgVEhITdomU",
    "timeSeconds": null,
    "scene": "「それ行けカープ」リレー映像のスタジアム公開を観戦（11:40・15:24）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式の発表・動画の説明欄に、場所の名前があります。",
    "sources": [
      {
        "label": "【それ行けカープ】出演告知！スタジアム観戦！（ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/25163712.html",
        "kind": "fan-blog"
      },
      {
        "label": "【それ行けカープ】出演告知！杏奈パパにお知らせ！スタジアム観戦！",
        "url": "https://www.youtube.com/watch?v=WgVEhITdomU",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "mazda-stadium--v442-fb-0013",
    "spotId": "mazda-stadium",
    "kind": "youtube",
    "title": "イコノイジョイch「【念願】カープファン山本杏奈の長年の夢だった始球式に密着！」",
    "date": "2025-10-26",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=iYmEEvK8mXM",
    "timeSeconds": null,
    "scene": "2025/9/17 カープ対阪神戦の始球式に密着",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "公式の発表・動画の説明欄に、場所の名前があります。",
    "sources": [
      {
        "label": "カープファン山本杏奈の始球式に密着（ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/28744974.html",
        "kind": "fan-blog"
      },
      {
        "label": "【念願】カープファン山本杏奈の長年の夢だった始球式に密着！",
        "url": "https://www.youtube.com/watch?v=iYmEEvK8mXM",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "photomatic-shibuya-dogenzaka--v442-of-0001",
    "spotId": "photomatic-shibuya-dogenzaka",
    "kind": "collab",
    "title": "＝LOVE × Photomatic 3回目のコラボ（8周年ツアー記念・渋谷道玄坂店の店舗ジャック）",
    "date": "2025-11-10",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "oba-hana",
      "otoshima-risa",
      "saito-kiara",
      "sasaki-maika",
      "takamatsu-hitomi",
      "takiwaki-shoko",
      "noguchi-iori",
      "morohashi-sana",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "2025-11-10〜11-24 に外装・内装を ＝LOVE 仕様に装飾（店舗ジャック）。19th 衣装のメンバーとのツーショット風フレーム",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "施設・企業・主催者の公式の発表に、＝LOVE の企画・出演の場所として名前があります。",
    "sources": [
      {
        "label": "＝LOVEとPhotomaticが三度目のコラボ！",
        "url": "https://www.photomatic.jp/news/1510/",
        "kind": "company"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "shinjuku-copa-bowl--v442-of-0002",
    "spotId": "shinjuku-copa-bowl",
    "kind": "drama",
    "title": "ドラマ『明日、私は誰かのカノジョ』Season1 第10話（MBS・TBS 系 2022年）",
    "date": "2022",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "saito-nagisa"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "萌・優愛（齊藤なぎさ）・楓・ハルヒの4人のボウリングの場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "sources": [
      {
        "label": "明日私は誰かのカノジョ（ドラマ）のロケ地・撮影場所まとめ（ファンの調査）",
        "url": "https://asikotz.com/entertainment/drama/asukano/",
        "kind": "fan-site"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "tsubakiya-coffee-shinjuku-higashi--v442-of-0003",
    "spotId": "tsubakiya-coffee-shinjuku-higashi",
    "kind": "drama",
    "title": "ドラマ『明日、私は誰かのカノジョ』Season1 第11話（MBS・TBS 系 2022年）",
    "date": "2022",
    "datePrecision": "year",
    "songIds": [],
    "memberIds": [
      "saito-nagisa"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "優愛（齊藤なぎさ）が萌に、担当（ホスト）を切ったと話す喫茶店",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "sources": [
      {
        "label": "明日私は誰かのカノジョ（ドラマ）のロケ地・撮影場所まとめ（ファンの調査）",
        "url": "https://asikotz.com/entertainment/drama/asukano/",
        "kind": "fan-site"
      },
      {
        "label": "椿屋珈琲 新宿ひがし離れ（東和フードサービス）",
        "url": "https://www.towafood-net.co.jp/shops/4000-13/",
        "kind": "facility"
      }
    ],
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "cool-japan-park-osaka-tt-hall--v442-of-0004",
    "spotId": "cool-japan-park-osaka-tt-hall",
    "kind": "event",
    "title": "10th シングル『The 5th』発売記念 スペシャルライブ＠大阪公演",
    "date": "2022-03-13",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "抽選の購入者向けスペシャルライブ（2部制・各350名）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "=LOVE 10thシングル「The 5th」発売記念スペシャルプレゼントのお知らせ①",
        "url": "https://equal-love.jp/news/detail/4829",
        "kind": "official"
      },
      {
        "label": "COOL JAPAN PARK OSAKA（Wikipedia）",
        "url": "https://ja.wikipedia.org/wiki/COOL_JAPAN_PARK_OSAKA",
        "kind": "other"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "design-hall-nagoya--v442-of-0005",
    "spotId": "design-hall-nagoya",
    "kind": "event",
    "title": "発売記念スペシャルライブ＠名古屋公演（8th 2021-04-25／1st アルバム 2021-08-14／9th 2021-12-12／10th 2022-04-24／13th 2023-06-11／14th 2023-09-10／15th 2024-02-25／16th 2024-04-21／17th 2024-08-28／19th 2026-02-08）",
    "date": "2021-04-25",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "抽選の購入者向けスペシャルライブの名古屋の定番会場（公式に確かめた開催は10回）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "ファーストアルバム「全部、内緒。」スペシャルプレゼント",
        "url": "https://equal-love.jp/news/detail/4073",
        "kind": "official"
      },
      {
        "label": "10thシングル「The 5th」発売記念スペシャルプレゼントのお知らせ①",
        "url": "https://equal-love.jp/news/detail/4829",
        "kind": "official"
      },
      {
        "label": "14thシングル「ナツマトぺ」発売記念スペシャルプレゼントのお知らせ",
        "url": "https://equal-love.jp/news/detail/6927",
        "kind": "official"
      },
      {
        "label": "15thシングル「ラストノートしか知らない」発売記念スペシャルプレゼントのお知らせ",
        "url": "https://equal-love.jp/news/detail/7504",
        "kind": "official"
      },
      {
        "label": "16thシングル「呪って呪って」発売記念スペシャルプレゼントのお知らせ",
        "url": "https://equal-love.jp/news/detail/8286",
        "kind": "official"
      },
      {
        "label": "17thシングル「絶対アイドル辞めないで」発売記念スペシャルプレゼントのお知らせ",
        "url": "https://equal-love.jp/news/detail/8723",
        "kind": "official"
      },
      {
        "label": "19thシングル『ラブソングに襲われる』発売記念スペシャルプレゼントのお知らせ",
        "url": "https://equal-love.jp/news/detail/10603",
        "kind": "official"
      },
      {
        "label": "ナディアパーク（Wikipedia）",
        "url": "https://ja.wikipedia.org/wiki/%E3%83%8A%E3%83%87%E3%82%A3%E3%82%A2%E3%83%91%E3%83%BC%E3%82%AF",
        "kind": "other"
      },
      {
        "label": "＝LOVE 公式 NEWS「8thシングル『青春サブリミナル』発売記念スペシャルライブ会場決定のお知らせ」（2020-11-26）",
        "url": "https://equal-love.jp/news/detail/3493",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式 NEWS「9thシングル『ウィークエンドシトロン』スペシャルプレゼントのお知らせ」（2021-08-23）",
        "url": "https://equal-love.jp/news/detail/4431",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式 NEWS「13thシングル『この空がトリガー』発売記念スペシャルプレゼントのお知らせ」（2023-02-09）",
        "url": "https://equal-love.jp/news/detail/6357",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "manos-sangenjaya--v442-of-0006",
    "spotId": "manos-sangenjaya",
    "kind": "tv",
    "title": "ラヴィット！（TBS）「くるま・ケムリのぶらり令和めぐり」三軒茶屋編",
    "date": "2025-11-27",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "令和ロマン・ギャル曽根・大谷映美里の街ぶらロケの1軒目。11/27 は途中で終わり、2026-01-08 に続きを放送（牡蠣チャウダー鶏キーマカレーなど）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "sources": [
      {
        "label": "MANOS の投稿（世田谷区民ニュースに転載）",
        "url": "https://kumin.news/setagaya/articles/1207293",
        "kind": "facility"
      },
      {
        "label": "令和元年OPEN 食べるたびに味が変わる 創作カレーMANOS（TVでた蔵・ラヴィット！2026/1/8）",
        "url": "https://datazoo.jp/n/%E4%BB%A4%E5%92%8C%E5%85%83%E5%B9%B4OPEN+%E9%A3%9F%E3%81%B9%E3%82%8B%E3%81%9F%E3%81%B3%E3%81%AB%E5%91%B3%E3%81%8C%E5%A4%89%E3%82%8F%E3%82%8B+%E5%89%B5%E4%BD%9C%E3%82%AB%E3%83%AC%E3%83%BCMANOS/24551815",
        "kind": "tv"
      },
      {
        "label": "＜明日のラヴィット！＞1月8日のスタジオゲスト＆番組内容が公開（MANTANWEB）",
        "url": "https://news.yahoo.co.jp/articles/f29c80dede07d5f75fabb02c2cd59575fa2bc8f2",
        "kind": "press"
      },
      {
        "label": "創作カレーMANOS（るるぶ&more.）",
        "url": "https://rurubu.jp/andmore/spot/80131083",
        "kind": "map"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "happy-end-beans-sangenjaya--v442-of-0007",
    "spotId": "happy-end-beans-sangenjaya",
    "kind": "tv",
    "title": "ラヴィット！（TBS）「くるま・ケムリのぶらり令和めぐり」三軒茶屋編（続き）",
    "date": "2026-01-08",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "2軒目。自家焙煎コーヒーのレトロなカフェでブリュレラテなどを注文",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "sources": [
      {
        "label": "令和2年OPEN 自家焙煎コーヒー Happy End Beans（TVでた蔵・ラヴィット！2026/1/8）",
        "url": "https://datazoo.jp/n/%E4%BB%A4%E5%92%8C2%E5%B9%B4OPEN+%E8%87%AA%E5%AE%B6%E7%84%99%E7%85%8E%E3%82%B3%E3%83%BC%E3%83%92%E3%83%BC+Happy+End+Beans/24551872",
        "kind": "tv"
      },
      {
        "label": "＜明日のラヴィット！＞1月8日（MANTANWEB）",
        "url": "https://news.yahoo.co.jp/articles/f29c80dede07d5f75fabb02c2cd59575fa2bc8f2",
        "kind": "press"
      },
      {
        "label": "マンモスビル（HAPPY END BEANS COFFEE STAND）",
        "url": "https://harumari.tokyo/spot/65364/",
        "kind": "map"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "mekarauroko-sangenjaya--v442-of-0008",
    "spotId": "mekarauroko-sangenjaya",
    "kind": "tv",
    "title": "ラヴィット！（TBS）「くるま・ケムリのぶらり令和めぐり」三軒茶屋編（続き）",
    "date": "2026-01-08",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "3軒目。豊洲から仕入れる魚の和食店で『かますと栗の釜飯』を試食",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "sources": [
      {
        "label": "令和元年OPEN 旬の食材を絶品和食で堪能 めから鱗（TVでた蔵・ラヴィット！2026/1/8）",
        "url": "https://datazoo.jp/n/%E4%BB%A4%E5%92%8C%E5%85%83%E5%B9%B4OPEN+%E6%97%AC%E3%81%AE%E9%A3%9F%E6%9D%90%E3%82%92%E7%B5%B6%E5%93%81%E5%92%8C%E9%A3%9F%E3%81%A7%E5%A0%AA%E8%83%BD+%E3%82%81%E3%81%8B%E3%82%89%E9%B1%97/24551943",
        "kind": "tv"
      },
      {
        "label": "＜明日のラヴィット！＞1月8日（MANTANWEB）",
        "url": "https://news.yahoo.co.jp/articles/f29c80dede07d5f75fabb02c2cd59575fa2bc8f2",
        "kind": "press"
      },
      {
        "label": "魚と酒 めから鱗（楽天ぐるなび）",
        "url": "https://r.gnavi.co.jp/depeaxry0000/",
        "kind": "map"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "karasuma-hanto-shibafu--v442-of-0009",
    "spotId": "karasuma-hanto-shibafu",
    "kind": "event",
    "title": "イナズマロック フェス 2025（DAY1・雷神STAGE）",
    "date": "2025-09-20",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "野外フェスのメインステージ（雷神STAGE）に出演。＝LOVE は7年ぶりの出演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "【出演情報】「イナズマロック フェス 2025」雷神STAGEに＝LOVEの出演が決定！",
        "url": "https://equal-love.jp/news/detail/10155",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "yoani-live-station--v442-of-0010",
    "spotId": "yoani-live-station",
    "kind": "event",
    "title": "行こラブ会（ファンクラブイベント）vol.9（2021-09-12）・vol.14〜18・vol.20〜22（2023〜2026）",
    "date": "2021-09-12",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "抽選のファンクラブイベント『行こラブ会』の定番会場（公式に確かめた開催は9回）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "ファーストアルバム「全部、内緒。」スペシャルプレゼント",
        "url": "https://equal-love.jp/news/detail/4073",
        "kind": "official"
      },
      {
        "label": "14thシングル発売記念スペシャルプレゼントのお知らせ",
        "url": "https://equal-love.jp/news/detail/6927",
        "kind": "official"
      },
      {
        "label": "15thシングル発売記念スペシャルプレゼントのお知らせ",
        "url": "https://equal-love.jp/news/detail/7504",
        "kind": "official"
      },
      {
        "label": "16thシングル発売記念スペシャルプレゼントのお知らせ",
        "url": "https://equal-love.jp/news/detail/8286",
        "kind": "official"
      },
      {
        "label": "17thシングル発売記念スペシャルプレゼントのお知らせ",
        "url": "https://equal-love.jp/news/detail/8723",
        "kind": "official"
      },
      {
        "label": "19thシングル発売記念スペシャルプレゼントのお知らせ",
        "url": "https://equal-love.jp/news/detail/10603",
        "kind": "official"
      },
      {
        "label": "20thシングル『劇薬中毒』発売記念スペシャルプレゼントのお知らせ",
        "url": "https://equal-love.jp/news/detail/11138",
        "kind": "official"
      },
      {
        "label": "21stシングル発売記念スペシャルプレゼントのお知らせ",
        "url": "https://equal-love.jp/news/detail/11602",
        "kind": "official"
      },
      {
        "label": "ABOUT US｜YOANI Live Station",
        "url": "https://www.yoani-live.com/about",
        "kind": "facility"
      },
      {
        "label": "＝LOVE 公式 NEWS「13thシングル『この空がトリガー』発売記念スペシャルプレゼントのお知らせ」（2023-02-09）",
        "url": "https://equal-love.jp/news/detail/6357",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "shinagawa-intercity-hall--v442-of-0011",
    "spotId": "shinagawa-intercity-hall",
    "kind": "event",
    "title": "19th シングル発売記念 スペシャルライブ＠東京公演（2026-02-04）／21st シングル発売記念 サンリオキャラクタースペシャルライブ（2026-09-02）",
    "date": "2026-02-04",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "抽選の購入者向けスペシャルライブ（2回）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "19thシングル発売記念スペシャルプレゼントのお知らせ",
        "url": "https://equal-love.jp/news/detail/10603",
        "kind": "official"
      },
      {
        "label": "21stシングル発売記念スペシャルプレゼントのお知らせ",
        "url": "https://equal-love.jp/news/detail/11602",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "takeshiba-new-pier-hall--v442-of-0012",
    "spotId": "takeshiba-new-pier-hall",
    "kind": "event",
    "title": "21st シングル発売記念 スペシャルライブ＠東京公演",
    "date": "2026-09-28",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "抽選の購入者向けスペシャルライブ（2部制・各700名）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "21stシングル発売記念スペシャルプレゼントのお知らせ",
        "url": "https://equal-love.jp/news/detail/11602",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "yamano-hall--v442-of-0013",
    "spotId": "yamano-hall",
    "kind": "event",
    "title": "14th シングル発売記念 スペシャルライブ＠東京公演（2023-08-26）／16th シングル発売記念 スペシャルライブ＠東京公演（2024-05-11）",
    "date": "2023-08-26",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "抽選の購入者向けスペシャルライブ（2回）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "14thシングル「ナツマトぺ」発売記念スペシャルプレゼントのお知らせ",
        "url": "https://equal-love.jp/news/detail/6927",
        "kind": "official"
      },
      {
        "label": "16thシングル「呪って呪って」発売記念スペシャルプレゼントのお知らせ",
        "url": "https://equal-love.jp/news/detail/8286",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "hulic-hall-tokyo--v442-of-0014",
    "spotId": "hulic-hall-tokyo",
    "kind": "event",
    "title": "19th シングル サンリオキャラクタースペシャルライブ（2026-02-10）／20th シングル スペシャルライブ＠東京公演（2026-05-19）・サンリオキャラクタースペシャルライブ（2026-05-18）",
    "date": "2026-02-10",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "抽選の購入者向けスペシャルライブ（3回）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "19thシングル発売記念スペシャルプレゼントのお知らせ",
        "url": "https://equal-love.jp/news/detail/10603",
        "kind": "official"
      },
      {
        "label": "20thシングル『劇薬中毒』発売記念スペシャルプレゼントのお知らせ",
        "url": "https://equal-love.jp/news/detail/11138",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "appearanceId": "sanrio-puroland--v442-of-0015",
    "spotId": "sanrio-puroland",
    "kind": "event",
    "title": "15th シングル発売記念 ＝LOVE スペシャルライブ＠サンリオピューロランド",
    "date": "2024-01-15",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "ピューロビレッジ1F エンターテイメントホールでの抽選スペシャルライブ（19:00〜20:00）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "15thシングル「ラストノートしか知らない」発売記念スペシャルプレゼントのお知らせ",
        "url": "https://equal-love.jp/news/detail/7504",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "shotHint": null,
    "status": "confirmed",
    "evidenceKind": "official-statement",
    "spotId": "dojima-river-forum",
    "appearanceId": "dojima-river-forum--v443-sp8-osaka",
    "kind": "live",
    "title": "8thシングル『青春\"サブリミナル\"』発売記念スペシャルライブ＠大阪公演",
    "date": "2021-04-11",
    "scene": "CD 封入の抽選で当たった人向けのスペシャルライブ（2部制）",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS「8thシングル『青春サブリミナル』発売記念スペシャルライブ会場決定のお知らせ」（2020-11-26）",
        "url": "https://equal-love.jp/news/detail/3493",
        "kind": "official"
      }
    ],
    "addedOn": "2026-12-07",
    "addedIn": "v442"
  },
  {
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "shotHint": null,
    "status": "confirmed",
    "evidenceKind": "official-statement",
    "spotId": "dojima-river-forum",
    "appearanceId": "dojima-river-forum--v443-sp9-osaka",
    "kind": "live",
    "title": "9thシングル『ウィークエンドシトロン』発売記念スペシャルライブ＠大阪公演",
    "date": "2021-11-20",
    "scene": "CD 封入の抽選で当たった人向けのスペシャルライブ（2部制）",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS「9thシングル『ウィークエンドシトロン』スペシャルプレゼントのお知らせ」（2021-08-23）",
        "url": "https://equal-love.jp/news/detail/4431",
        "kind": "official"
      }
    ],
    "addedOn": "2026-12-07",
    "addedIn": "v442"
  },
  {
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "shotHint": null,
    "status": "confirmed",
    "evidenceKind": "official-statement",
    "spotId": "belluna-dome",
    "appearanceId": "belluna-dome--v443-inkigayo-2026",
    "kind": "live",
    "title": "INKIGAYO LIVE in TOKYO（DAY1・出演）",
    "date": "2026-09-22",
    "scene": "韓国 SBS の音楽番組「人気歌謡」の日本公演に出演",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールと主催者の発表に、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS「INKIGAYO LIVE in TOKYO」出演決定",
        "url": "https://equal-love.jp/news/detail/11885",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（INKIGAYO LIVE in TOKYO）",
        "url": "https://equal-love.jp/schedule/detail/11886",
        "kind": "official"
      },
      {
        "label": "ソニー・ミュージックレーベルズ（PR TIMES 2026-09-22）：ベルーナドームの INKIGAYO LIVE in TOKYO に出演",
        "url": "https://prtimes.jp/main/html/rd/p/000005015.000013546.html",
        "kind": "company"
      }
    ],
    "addedOn": "2026-12-07",
    "addedIn": "v442"
  },
  {
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "shotHint": null,
    "status": "confirmed",
    "evidenceKind": "official-statement",
    "spotId": "noevir-stadium-kobe",
    "appearanceId": "noevir-stadium-kobe--v443-eightjam-2026",
    "kind": "live",
    "title": "EIGHT-JAM FES 2026（DAY1・出演）",
    "date": "2026-07-11",
    "scene": "テレビ朝日「EIGHT-JAM」の音楽フェスに出演",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS「EIGHT-JAM FES 2026」出演決定",
        "url": "https://equal-love.jp/news/detail/11432",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（EIGHT-JAM FES 2026）",
        "url": "https://equal-love.jp/schedule/detail/11433",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式X（2026-07-11）：本日出演・会場",
        "url": "https://x.com/Equal_LOVE_12/status/2075762001369067522",
        "kind": "official"
      }
    ],
    "post": {
      "url": "https://x.com/Equal_LOVE_12/status/2075762001369067522",
      "author": "＝LOVE 公式X",
      "postedAt": "2026-07-11",
      "platform": "x",
      "accessible": true
    },
    "addedOn": "2026-12-07",
    "addedIn": "v442"
  },
  {
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "shotHint": null,
    "status": "confirmed",
    "evidenceKind": "official-statement",
    "spotId": "glion-arena-kobe",
    "appearanceId": "glion-arena-kobe--v443-otodouraku-2026",
    "kind": "live",
    "title": "音道楽LIVE2026 ～初夏の宴～（出演）",
    "date": "2026-05-22",
    "scene": "読売テレビの音楽番組のライブに出演",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS「音道楽LIVE2026～初夏の宴～」出演決定",
        "url": "https://equal-love.jp/news/detail/11383",
        "kind": "official"
      },
      {
        "label": "音楽ナタリー（開催決定・出演者）",
        "url": "https://natalie.mu/music/news/668068",
        "kind": "press"
      },
      {
        "label": "＝LOVE 公式X（2026-05-22）：本日出演・会場",
        "url": "https://x.com/Equal_LOVE_12/status/2057616178177245663",
        "kind": "official"
      }
    ],
    "post": {
      "url": "https://x.com/Equal_LOVE_12/status/2057616178177245663",
      "author": "＝LOVE 公式X",
      "postedAt": "2026-05-22",
      "platform": "x",
      "accessible": true
    },
    "addedOn": "2026-12-07",
    "addedIn": "v442"
  },
  {
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "shotHint": null,
    "status": "confirmed",
    "evidenceKind": "official-statement",
    "spotId": "kyocera-dome-osaka",
    "appearanceId": "kyocera-dome-osaka--v443-kankore-2025ss",
    "kind": "event",
    "title": "KANSAI COLLECTION 2025 SPRING & SUMMER（ライブ出演）",
    "date": "2025-03-02",
    "scene": "ファッションイベント「関西コレクション」に初出演してライブ（大谷・齋藤・髙松・野口はモデルとしてランウェイにも）",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE（KANSAI COLLECTION 2025 SPRING & SUMMER）",
        "url": "https://equal-love.jp/schedule/detail/9396",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式X（2025-03-02）：本日出演・会場",
        "url": "https://x.com/Equal_LOVE_12/status/1895987419503079836",
        "kind": "official"
      }
    ],
    "post": {
      "url": "https://x.com/Equal_LOVE_12/status/1895987419503079836",
      "author": "＝LOVE 公式X",
      "postedAt": "2025-03-02",
      "platform": "x",
      "accessible": true
    },
    "addedOn": "2026-12-07",
    "addedIn": "v442"
  },
  {
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "shotHint": null,
    "status": "confirmed",
    "evidenceKind": "official-statement",
    "spotId": "iwate-apio",
    "appearanceId": "iwate-apio--v443-chagurock-2025",
    "kind": "live",
    "title": "CHAGU CHAGU ROCK FESTIVAL 2025（DAY1・出演）",
    "date": "2025-06-07",
    "scene": "岩手県での初めてのライブ（野外特設ステージ）",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールと主催者の発表に、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS「CHAGU CHAGU ROCK FESTIVAL 2025」出演決定",
        "url": "https://equal-love.jp/news/detail/9712",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（CHAGU CHAGU ROCK FESTIVAL 2025）",
        "url": "https://equal-love.jp/schedule/detail/9746",
        "kind": "official"
      },
      {
        "label": "ソニー・ミュージックレーベルズ（PR TIMES）：CHAGU CHAGU ROCK FESTIVAL 2025 に出演",
        "url": "https://prtimes.jp/main/html/rd/p/000004550.000013546.html",
        "kind": "company"
      },
      {
        "label": "CHAGU CHAGU ROCK FESTIVAL 公式X（2025-06-07）：＝LOVE 出演のお礼",
        "url": "https://x.com/chagurock/status/1931284758157578471",
        "kind": "organizer"
      }
    ],
    "post": {
      "url": "https://x.com/chagurock/status/1931284758157578471",
      "author": "CHAGU CHAGU ROCK FESTIVAL 公式X",
      "postedAt": "2025-06-07",
      "platform": "x",
      "accessible": true
    },
    "addedOn": "2026-12-07",
    "addedIn": "v442"
  },
  {
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "oba-hana",
      "otoshima-risa",
      "saito-kiara",
      "sasaki-maika",
      "takamatsu-hitomi",
      "takiwaki-shoko",
      "noguchi-iori",
      "morohashi-sana",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "shotHint": null,
    "status": "confirmed",
    "evidenceKind": "official-statement",
    "spotId": "shinjuku-wald-9",
    "appearanceId": "shinjuku-wald-9--v443-movie-2023",
    "kind": "event",
    "title": "映画『＝LOVE Today is your Trigger THE MOVIE』公開初日舞台挨拶",
    "date": "2023-09-22",
    "scene": "初めてのライブフィルムの初日舞台挨拶（シアター9。客席の後ろから登場）",
    "evidence": "映画の公式サイトに、初日舞台挨拶の会場として名前があります。登壇したメンバーは報道で確かめました。",
    "sources": [
      {
        "label": "映画『＝LOVE Today is your Trigger THE MOVIE』公式サイト（舞台挨拶）",
        "url": "https://equal-love-movie.jp/contents/stage-greeting.html",
        "kind": "official"
      },
      {
        "label": "JOYSOUND 音楽ニュース（初日舞台挨拶）",
        "url": "https://news.joysound.com/article/542100",
        "kind": "press"
      }
    ],
    "addedOn": "2026-12-07",
    "addedIn": "v442"
  },
  {
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "shotHint": null,
    "status": "confirmed",
    "evidenceKind": "official-statement",
    "spotId": "shinjuku-wald-9",
    "appearanceId": "shinjuku-wald-9--v443-movie-2025",
    "kind": "event",
    "title": "映画『＝LOVE 7th ANNIVERSARY PREMIUM CONCERT THE MOVIE』公開初日舞台挨拶・応援上映",
    "date": "2025-04-04",
    "scene": "7周年コンサートのライブ映画の初日舞台挨拶（20:00 の回は声出しOKの応援上映）",
    "evidence": "映画の公式サイトに、初日舞台挨拶の会場として名前があります。",
    "sources": [
      {
        "label": "映画『＝LOVE 7th ANNIVERSARY PREMIUM CONCERT THE MOVIE』公式サイト（EVENT）",
        "url": "https://equal-love-movie2025.jp/event01.html",
        "kind": "official"
      }
    ],
    "addedOn": "2026-12-07",
    "addedIn": "v442"
  },
  {
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "shotHint": null,
    "status": "confirmed",
    "evidenceKind": "official-statement",
    "spotId": "hbg-hall-hiroshima",
    "appearanceId": "hbg-hall-hiroshima--v443-mezamashi-2023",
    "kind": "live",
    "title": "めざましテレビ30周年フェス in 広島（出演）",
    "date": "2023-10-29",
    "scene": "フジテレビ「めざましテレビ」30周年のライブの広島公演に出演",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールと主催者の発表に、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE（めざましテレビ30周年フェス in 広島）",
        "url": "https://equal-love.jp/schedule/detail/7161",
        "kind": "official"
      },
      {
        "label": "めざましmedia（広島公演レポート）",
        "url": "https://mezamashi.media/article/15114603",
        "kind": "tv"
      }
    ],
    "addedOn": "2026-12-07",
    "addedIn": "v442"
  },
  {
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "shotHint": null,
    "status": "confirmed",
    "evidenceKind": "official-statement",
    "spotId": "nissan-global-hq-gallery",
    "appearanceId": "nissan-global-hq-gallery--v443-24h-2023",
    "kind": "event",
    "title": "24時間テレビ46「日産チャリティーイベント」（出演）",
    "date": "2023-08-27",
    "scene": "日本テレビ「24時間テレビ」のチャリティーイベントのステージに出演",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS「24時間テレビ46『日産チャリティーイベント』」出演決定",
        "url": "https://equal-love.jp/news/detail/7082",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（日産チャリティーイベント）",
        "url": "https://equal-love.jp/schedule/detail/7083",
        "kind": "official"
      }
    ],
    "addedOn": "2026-12-07",
    "addedIn": "v442"
  },
  {
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "shotHint": null,
    "status": "confirmed",
    "evidenceKind": "official-statement",
    "spotId": "rakuten-mobile-park-miyagi",
    "appearanceId": "rakuten-mobile-park-miyagi--v443-eagles-2023",
    "kind": "live",
    "title": "イーグルスフェスティバル 試合後ライブ（楽天イーグルス対千葉ロッテ）",
    "date": "2023-05-20",
    "scene": "プロ野球の試合のあとにグラウンドでライブ（＝LOVE の初めてのスタジアムライブ）",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールと主催者の発表に、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS「イーグルスフェスティバル」出演決定",
        "url": "https://equal-love.jp/news/detail/6590",
        "kind": "official"
      },
      {
        "label": "東北楽天ゴールデンイーグルス 公式（2023-05-20 ＝LOVE 試合後ライブ）",
        "url": "https://www.rakuteneagles.jp/news/detail/202300344244.html",
        "kind": "organizer"
      }
    ],
    "addedOn": "2026-12-07",
    "addedIn": "v442"
  },
  {
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "shotHint": null,
    "status": "confirmed",
    "evidenceKind": "official-statement",
    "spotId": "toyosu-pit",
    "appearanceId": "toyosu-pit--v443-popfes-2022",
    "kind": "live",
    "title": "ぽぷフェス2022夏 Produce by Popteen（出演）",
    "date": "2022-07-25",
    "scene": "雑誌「Popteen」のアイドルフェスに出演",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE（ぽぷフェス2022夏 Produce by Popteen）",
        "url": "https://equal-love.jp/schedule/detail/5447",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式X（2022-07-10）：出演時間・会場",
        "url": "https://x.com/Equal_LOVE_12/status/1545936088572710912",
        "kind": "official"
      }
    ],
    "post": {
      "url": "https://x.com/Equal_LOVE_12/status/1545936088572710912",
      "author": "＝LOVE 公式X",
      "postedAt": "2022-07-10",
      "platform": "x",
      "accessible": true
    },
    "addedOn": "2026-12-07",
    "addedIn": "v442"
  },
  {
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "shotHint": null,
    "status": "confirmed",
    "evidenceKind": "official-statement",
    "spotId": "tachikawa-stage-garden",
    "appearanceId": "tachikawa-stage-garden--v443-ayakarnival-2020",
    "kind": "live",
    "title": "AYAKARNIVAL 2020（出演）",
    "date": "2020-12-12",
    "scene": "ももいろクローバーZ 佐々木彩夏さん主催のライブに出演",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS「AYAKARNIVAL 2020」チケット受付中",
        "url": "https://equal-love.jp/news/detail/3496",
        "kind": "official"
      },
      {
        "label": "音楽ナタリー（AYAKARNIVAL 2020 出演者）",
        "url": "https://natalie.mu/music/news/405804",
        "kind": "press"
      }
    ],
    "addedOn": "2026-12-07",
    "addedIn": "v442"
  },
  {
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "shotHint": null,
    "status": "confirmed",
    "evidenceKind": "official-statement",
    "appearanceId": "tennozu-ginga-theater--v443-sp9",
    "spotId": "tennozu-ginga-theater",
    "kind": "live",
    "title": "9thシングル『ウィークエンドシトロン』スペシャルプレゼント（スペシャルライブ＠銀河劇場／行こラブ会 vol.10）",
    "date": "2021-11-28",
    "scene": "CD 封入の抽選で当たった人向けのスペシャルライブ（2021-11-28）と行こラブ会 vol.10（2021-12-18）",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS「9thシングル『ウィークエンドシトロン』スペシャルプレゼントのお知らせ」（2021-08-23）",
        "url": "https://equal-love.jp/news/detail/4431",
        "kind": "official"
      }
    ],
    "addedOn": "2026-12-07",
    "addedIn": "v442"
  },
  {
    "appearanceId": "united-cinema-toyosu--v443-natsuyozora-2019",
    "spotId": "united-cinema-toyosu",
    "kind": "event",
    "title": "映画『夏の夜空と秋の夕日と冬の朝と春の風』齊藤なぎさ「ナツヨゾラ」映画初主演 記念上映会",
    "date": "2019-09-23",
    "songIds": [],
    "memberIds": [
      "saito-nagisa",
      "saito-kiara",
      "satake-nonno",
      "noguchi-iori",
      "morohashi-sana"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "公開前の記念上映会（舞台挨拶つき・＝LOVE のメンバーも一緒に鑑賞）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。一緒に登場したメンバーは報道で確かめました。",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS「ナツヨゾラ」映画初主演 記念 上映会 開催決定（2019-09-06）",
        "url": "https://equal-love.jp/news/detail/2095",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（ナツヨゾラ 映画初主演 記念 上映会）",
        "url": "https://equal-love.jp/schedule/detail/2096",
        "kind": "official"
      },
      {
        "label": "ザテレビジョン（上映会の報道）",
        "url": "https://thetv.jp/news/detail/206024/",
        "kind": "press"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-07",
    "addedIn": "v442"
  },
  {
    "appearanceId": "tomiyama-iwai-community-center--love",
    "spotId": "tomiyama-iwai-community-center",
    "kind": "mv",
    "title": "＝LOVE「＝LOVE」MV",
    "date": "2017-08-18",
    "songIds": [
      "love"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=xOAaBsPaPpY",
    "timeSeconds": null,
    "scene": "建物の場面（ファンのロケ地ブログが MV の 0:09・1:26 ごろの画面を施設と並べている）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ 1 件（場面の画面と施設の写真を並べた調査）。公式の発表は無い",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（＝LOVE 1st Single『=LOVE』MVロケ地）",
        "url": "https://miruwz7.blog.jp/archives/20780508.html",
        "kind": "fan-blog"
      }
    ],
    "sceneTitle": "建物の場面",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-08",
    "addedIn": "v443"
  },
  {
    "appearanceId": "farmasea-garden-uraga--yume-no-tsuzuki",
    "spotId": "farmasea-garden-uraga",
    "kind": "mv",
    "title": "＝LOVE「夢の続き」MV",
    "date": "2026-08-25",
    "songIds": [
      "yume-no-tsuzuki"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=RjHjQlEjs_E",
    "timeSeconds": 95,
    "scene": "メンバーの旅のイメージの場面（ファンのロケ地ブログが 1:35・1:43 ごろとみられる画面を施設と並べている）",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ 1 件（場面の画面と施設を並べた調査）。レーベルの発表は競技場と東京ドームだけで、この農園の名前は無い",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（21st Single c/w『夢の続き』MVロケ地）",
        "url": "https://miruwz7.blog.jp/archives/30692132.html",
        "kind": "fan-blog"
      },
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ）「夢の続き」MV公開",
        "url": "https://prtimes.jp/main/html/rd/p/000004979.000013546.html",
        "kind": "company"
      }
    ],
    "sceneTitle": "旅のイメージの場面",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-08",
    "addedIn": "v443"
  },
  {
    "appearanceId": "kirarina-keio-kichijoji--love-xmas-2017",
    "spotId": "kirarina-keio-kichijoji",
    "kind": "event",
    "title": "キラリナ×＝LOVE「＝LOVE XMAS」ミニイベント",
    "date": "2017-11-25",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "キラリナ京王吉祥寺の屋上で、ライブとトークのミニイベント（コラボの期間は 2017-11-01〜12-25。館内にクリスマスツリー・リースの飾り）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのお知らせ（コラボの告知と、11/25 ミニイベントの当日券・グッズ販売の案内）と京王電鉄の発表（11/25 屋上のミニイベント）",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2017-10-27：キラリナ×=LOVE「=LOVE XMAS」）",
        "url": "https://equal-love.jp/news/detail/181",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式 NEWS（2017-11-22：11/25 キラリナ京王吉祥寺のミニイベントの当日券・グッズ販売）",
        "url": "https://equal-love.jp/news/detail/243",
        "kind": "official"
      },
      {
        "label": "京王電鉄のプレスリリース（2017-10-27：キラリナ京王吉祥寺で「＝LOVE Xmas」を実施。11/25 屋上でミニイベント。PR TIMES）",
        "url": "https://prtimes.jp/main/html/rd/p/000000103.000022856.html",
        "kind": "company"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-11",
    "addedIn": "v445"
  },
  {
    "appearanceId": "sakaechika-crystal-hiroba--upbeat-weekend-2019",
    "spotId": "sakaechika-crystal-hiroba",
    "kind": "event",
    "title": "FM AICHI「UPBEAT WEEKEND」公開生放送",
    "date": "2019-04-27",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi",
      "sasaki-maika",
      "satake-nonno"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "地下街の広場からのラジオの公開生放送に、アーティストのゲストとして生出演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "FM AICHI の番組の公式ページ（会場・ゲストの名前）",
    "sources": [
      {
        "label": "FM AICHI「UPBEAT WEEKEND」公式（2019年4月の放送）",
        "url": "https://fma.co.jp/f/prg/upbeat/?y=2019&m=4",
        "kind": "organizer"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-11",
    "addedIn": "v445"
  },
  {
    "appearanceId": "solaria-plaza-love-fm-studio--serendipity-2019-04",
    "spotId": "solaria-plaza-love-fm-studio",
    "kind": "event",
    "title": "LOVE FM「music x serendipity」生出演（サテライトスタジオ）",
    "date": "2019-04-08",
    "songIds": [],
    "memberIds": [
      "otoshima-risa",
      "sasaki-maika",
      "takamatsu-hitomi",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "ソラリアプラザ1Fのサテライトスタジオからのラジオの生放送に出演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュール（会場・出演メンバー）",
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE（2019-04-08）",
        "url": "https://equal-love.jp/schedule/detail/1533",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-11",
    "addedIn": "v445"
  },
  {
    "appearanceId": "tenjin-kirameki-dori-studio--otonavigation-2018-10",
    "spotId": "tenjin-kirameki-dori-studio",
    "kind": "event",
    "title": "RKBラジオ「オトナビゲーション」生出演（サテライトスタジオ）",
    "date": "2018-10-15",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "otoshima-risa",
      "takamatsu-hitomi",
      "takiwaki-shoko",
      "noguchi-iori"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "きらめき通りのサテライトスタジオからのラジオの生放送に出演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュール（会場・出演メンバー。13時台に登場予定と告知）",
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE（2018-10-15）",
        "url": "https://equal-love.jp/schedule/detail/1066",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-11",
    "addedIn": "v445"
  },
  {
    "appearanceId": "tenjin-kirameki-dori-studio--otonavigation-2019-04",
    "spotId": "tenjin-kirameki-dori-studio",
    "kind": "event",
    "title": "RKBラジオ「オトナビゲーション」生出演（サテライトスタジオ）",
    "date": "2019-04-08",
    "songIds": [],
    "memberIds": [
      "otoshima-risa",
      "sasaki-maika",
      "takamatsu-hitomi",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "きらめき通りのサテライトスタジオからのラジオの生放送に出演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュール（会場・出演メンバー）",
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE（2019-04-08）",
        "url": "https://equal-love.jp/schedule/detail/1530",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-11",
    "addedIn": "v445"
  },
  {
    "appearanceId": "yourelm-yachiyodai--it-spring-festival-2018",
    "spotId": "yourelm-yachiyodai",
    "kind": "event",
    "title": "ユアエルム presents it!! SPRING FESTIVAL（bayfm「it!!」公開生放送）",
    "date": "2018-04-30",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "4F 屋上の特設ステージでのラジオの公開生放送に出演（観覧無料）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュール（会場・番組。出演メンバーは書かれていない）",
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE（2018-04-30）",
        "url": "https://equal-love.jp/schedule/detail/530",
        "kind": "official"
      }
    ],
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-11",
    "addedIn": "v445"
  },
  {
    "appearanceId": "shunkoen-kamata--saikyo-line-tabi-2026-01-17",
    "spotId": "shunkoen-kamata",
    "kind": "tv",
    "title": "フジテレビ「最強LINEグループ旅」蒲田の町中華",
    "date": "2026-01-17",
    "songIds": [],
    "memberIds": [
      "noguchi-iori"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "3人で羽根つき餃子の店を訪れ、焼き餃子などを食べる",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に店名と「3人は〜を訪れた」の文。3人＝hitomi・鈴木拓・野口衣織。＝LOVE 公式スケジュールで野口衣織の出演を確認",
    "sources": [
      {
        "label": "TVでた蔵（最強LINEグループ旅 2026/01/17 の放送内容）",
        "url": "https://datazoo.jp/tv/%E6%9C%80%E5%BC%B7LINE%E3%82%B0%E3%83%AB%E3%83%BC%E3%83%97%E6%97%85/1842475",
        "kind": "tv"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（2026-01-17 フジテレビ「最強LINEグループ旅」野口衣織）",
        "url": "https://equal-love.jp/schedule/detail/11063",
        "kind": "official"
      },
      {
        "label": "ライブドアニュース（最強LINEグループ旅：野口衣織が hitomi・鈴木拓と蒲田の町中華へ、2026-01-17）",
        "url": "https://news.livedoor.com/topics/detail/30388152/",
        "kind": "press"
      }
    ],
    "sceneTitle": "3人で餃子を食べる",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "appearanceId": "panda-sumibi-kushiyaki-kamata--saikyo-line-tabi-2026-01-17",
    "spotId": "panda-sumibi-kushiyaki-kamata",
    "kind": "tv",
    "title": "フジテレビ「最強LINEグループ旅」蒲田の町中華",
    "date": "2026-01-17",
    "songIds": [],
    "memberIds": [
      "noguchi-iori"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "3人で訪れ、麻辣香鍋を食べる",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に店名と「3人は〜を訪れた」の文。3人＝hitomi・鈴木拓・野口衣織。＝LOVE 公式スケジュールで野口衣織の出演を確認",
    "sources": [
      {
        "label": "TVでた蔵（最強LINEグループ旅 2026/01/17 の放送内容）",
        "url": "https://datazoo.jp/tv/%E6%9C%80%E5%BC%B7LINE%E3%82%B0%E3%83%AB%E3%83%BC%E3%83%97%E6%97%85/1842475",
        "kind": "tv"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（2026-01-17 フジテレビ「最強LINEグループ旅」野口衣織）",
        "url": "https://equal-love.jp/schedule/detail/11063",
        "kind": "official"
      },
      {
        "label": "ライブドアニュース（最強LINEグループ旅：野口衣織が hitomi・鈴木拓と蒲田の町中華へ、2026-01-17）",
        "url": "https://news.livedoor.com/topics/detail/30388152/",
        "kind": "press"
      }
    ],
    "sceneTitle": "3人で麻辣香鍋を食べる",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "appearanceId": "hokaen-kamata--saikyo-line-tabi-2026-01-17",
    "spotId": "hokaen-kamata",
    "kind": "tv",
    "title": "フジテレビ「最強LINEグループ旅」蒲田の町中華",
    "date": "2026-01-17",
    "songIds": [],
    "memberIds": [
      "noguchi-iori"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "創業60年の町中華で、3人でチャーシュー麺を食べる",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に店名と「3人は〜を訪れた」の文。3人＝hitomi・鈴木拓・野口衣織。＝LOVE 公式スケジュールで野口衣織の出演を確認",
    "sources": [
      {
        "label": "TVでた蔵（最強LINEグループ旅 2026/01/17 の放送内容）",
        "url": "https://datazoo.jp/tv/%E6%9C%80%E5%BC%B7LINE%E3%82%B0%E3%83%AB%E3%83%BC%E3%83%97%E6%97%85/1842475",
        "kind": "tv"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（2026-01-17 フジテレビ「最強LINEグループ旅」野口衣織）",
        "url": "https://equal-love.jp/schedule/detail/11063",
        "kind": "official"
      },
      {
        "label": "ライブドアニュース（最強LINEグループ旅：野口衣織が hitomi・鈴木拓と蒲田の町中華へ、2026-01-17）",
        "url": "https://news.livedoor.com/topics/detail/30388152/",
        "kind": "press"
      }
    ],
    "sceneTitle": "3人でチャーシュー麺",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "appearanceId": "taiwan-sabou-e-one-omiya--tsuburenai-2026-01-25",
    "spotId": "taiwan-sabou-e-one-omiya",
    "kind": "tv",
    "title": "TBS系「坂上&指原のつぶれない店」大宮の台湾料理",
    "date": "2026-01-25",
    "songIds": [],
    "memberIds": [
      "saito-kiara"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "平野ノラとロケ。台湾の屋台料理（塩酥雞）や鶏肉飯を食べる（＝LOVE から初めて1人での出演）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に店名と「＝LOVE・齋藤樹愛羅と平野ノラが調査」。お店の公式 X（検索結果に出た投稿の本文）と本人の X も合う",
    "sources": [
      {
        "label": "台湾茶房e-one 公式 X（放送のあと）",
        "url": "https://x.com/brandnewellyjp/status/2016060072070455581",
        "kind": "facility"
      },
      {
        "label": "齋藤樹愛羅 本人の X（2026-01-25）",
        "url": "https://x.com/saitou_kiara/status/2015365440051224827",
        "kind": "member"
      },
      {
        "label": "TVでた蔵（坂上＆指原のつぶれない店 2026/01/25 の放送内容 2ページ目：「＝LOVE・齋藤樹愛羅と平野ノラが調査。台湾料理専門店『台湾茶房 e-one』」）",
        "url": "https://datazoo.jp/tv/%E5%9D%82%E4%B8%8A%EF%BC%86%E6%8C%87%E5%8E%9F%E3%81%AE%E3%81%A4%E3%81%B6%E3%82%8C%E3%81%AA%E3%81%84%E5%BA%97/1844298/2",
        "kind": "tv"
      }
    ],
    "sceneTitle": "台湾料理を食べる",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "appearanceId": "tokyo-disneysea--donani-2026-05-30",
    "spotId": "tokyo-disneysea",
    "kind": "tv",
    "title": "関西テレビ・フジテレビ系「土曜はナニする！？」25周年！東京ディズニーシーを大満喫SP",
    "date": "2026-05-30",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "開園25周年の東京ディズニーシーを回るロケに、ほかの出演者と参加（VTR 出演）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式 X の出演告知（大谷映美里は VTR 出演）と、番組の説明文（25周年！東京ディズニーシーを大満喫SP）。パークの中のどこが映ったかは放送の映像による",
    "sources": [
      {
        "label": "＝LOVE 公式 X（2026-05-30：大谷映美里 VTR 出演・野口衣織 スタジオ生出演）",
        "url": "https://x.com/Equal_LOVE_12/status/2060467466317517157",
        "kind": "official"
      },
      {
        "label": "イコラブ＠プレス（番組の説明文と大谷映美里の X「東京ディズニーリゾート（R）ロケに行かせていただきました」の引用）",
        "url": "https://equallove-2017.blog.jp/archives/40450356.html",
        "kind": "matome"
      }
    ],
    "sceneTitle": "25周年のパークを回る",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "appearanceId": "k-arena-yokohama--central-fest-2026",
    "spotId": "k-arena-yokohama",
    "kind": "live",
    "title": "CENTRAL MUSIC & ENTERTAINMENT FESTIVAL 2026（初日・CENTRAL STAGE に出演）",
    "date": "2026-04-03",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/11044",
    "timeSeconds": null,
    "scene": "横浜の都市型フェスの初日、Kアリーナ横浜の CENTRAL STAGE に出演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトの出演告知（会場：Kアリーナ横浜・出演日 4月3日）と、当日の公式 X・公式 TikTok",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（CENTRAL MUSIC & ENTERTAINMENT FESTIVAL 2026 出演決定）",
        "url": "https://equal-love.jp/news/detail/11044",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式 X（2026-04-03：本日出演・CENTRAL STAGE Kアリーナ横浜）",
        "url": "https://x.com/Equal_LOVE_12/status/2039859172896911706",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式TikTok（2026-04-03）：CENTRAL MUSIC & ENTERTAINMENT FESTIVAL 2026 のお礼",
        "url": "https://www.tiktok.com/@equal_love_12/video/7624490511834828040",
        "kind": "official"
      },
      {
        "label": "BARKS（CENTRAL 2026 初日のレポート）",
        "url": "https://barks.jp/news/1060065/",
        "kind": "press"
      }
    ],
    "sceneTitle": "フェスの CENTRAL STAGE",
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://www.tiktok.com/@equal_love_12/video/7624490511834828040",
      "author": "＝LOVE 公式TikTok",
      "postedAt": "2026-04-03",
      "platform": "tiktok",
      "accessible": true
    },
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "appearanceId": "tokyo-idol-festival-odaiba-aomi-area--tif-2025",
    "spotId": "tokyo-idol-festival-odaiba-aomi-area",
    "kind": "live",
    "title": "TOKYO IDOL FESTIVAL 2025 supported by にしたんクリニック（3日目）",
    "date": "2025-08-03",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://www.oricon.co.jp/news/2399392/full/",
    "timeSeconds": null,
    "scene": "HOT STAGE で初めての大トリ（9年連続の TIF 出演）。同じ日の朝、諸橋沙夏が SMILE GARDEN でソロ出演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "オリコンニュース・THE FIRST TIMES のライブレポート",
    "sources": [
      {
        "label": "オリコンニュース（＝LOVE、9年連続『TIF』出演 初の大トリ）",
        "url": "https://www.oricon.co.jp/news/2399392/full/",
        "kind": "press"
      },
      {
        "label": "THE FIRST TIMES（TIF2025 ＝LOVE ライブレポート）",
        "url": "https://www.thefirsttimes.jp/report/0000663830/",
        "kind": "press"
      }
    ],
    "sceneTitle": "HOT STAGE の大トリ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "appearanceId": "tokyo-idol-festival-odaiba-aomi-area--tif-2026",
    "spotId": "tokyo-idol-festival-odaiba-aomi-area",
    "kind": "live",
    "title": "TOKYO IDOL FESTIVAL 2026 supported by にしたんクリニック（2日目）",
    "date": "2026-08-01",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://mdpr.jp/music/detail/4823042",
    "timeSeconds": null,
    "scene": "10回目の TIF。2日目の HOT STAGE のトリ",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "モデルプレス・音楽ナタリーのライブレポート",
    "sources": [
      {
        "label": "モデルプレス（＝LOVE、10回目の「TIF」2日目トリ）",
        "url": "https://mdpr.jp/music/detail/4823042",
        "kind": "press"
      },
      {
        "label": "音楽ナタリー（＝LOVE、≠ME、≒JOY 今年も「TIF」でそろい踏み）",
        "url": "https://natalie.mu/music/news/683377",
        "kind": "press"
      },
      {
        "label": "諸橋沙夏 公式X（2026-08-01：TIF2026 のソロステージと＝LOVE のステージのお礼）",
        "url": "https://x.com/morohashi_sana/status/2083540896067534900",
        "kind": "member"
      }
    ],
    "sceneTitle": "HOT STAGE のトリ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "appearanceId": "pacifico-yokohama-exhibition-hall--sanrio-fes-2025",
    "spotId": "pacifico-yokohama-exhibition-hall",
    "kind": "event",
    "title": "SANRIO FES 2025（スペシャルライブステージ）",
    "date": "2025-06-28",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/9928",
    "timeSeconds": null,
    "scene": "サンリオのフェスの1日目、スペシャルライブステージに出演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトの出演告知（会場：パシフィコ横浜 B・C・Dホール、出演は6月28日）",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS「SANRIO FES 2025」スペシャルライブステージ出演",
        "url": "https://equal-love.jp/news/detail/9928",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式 X（出演日・会場の告知）",
        "url": "https://x.com/Equal_LOVE_12/status/1920659993289773439",
        "kind": "official"
      }
    ],
    "sceneTitle": "フェスのスペシャルライブ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "appearanceId": "bakery-restaurant-c-shibuya-mark-city--tsuburenai-2026-10-11",
    "spotId": "bakery-restaurant-c-shibuya-mark-city",
    "kind": "tv",
    "title": "TBS系「坂上&指原のつぶれない店」渋谷のパン食べ放題",
    "date": "2026-10-11",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "大食いの松村沙友理とパン食べ放題に挑む（90分で12個）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に店名と大谷映美里・松村沙友理の名前。＝LOVE 公式スケジュールで出演を確認",
    "sources": [
      {
        "label": "TVでた蔵（坂上＆指原のつぶれない店 2026/10/11 の放送内容）",
        "url": "https://datazoo.jp/tv/%E5%9D%82%E4%B8%8A%EF%BC%86%E6%8C%87%E5%8E%9F%E3%81%AE%E3%81%A4%E3%81%B6%E3%82%8C%E3%81%AA%E3%81%84%E5%BA%97/1898713",
        "kind": "tv"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（2026-10-11 TBS系「坂上&指原のつぶれない店」大谷映美里 VTR 出演）",
        "url": "https://equal-love.jp/schedule/detail/12160",
        "kind": "official"
      },
      {
        "label": "坂上＆指原のつぶれない店 公式 X（2026-10-11：パン食べ放題店で大谷映美里が松村沙友理に挑む）",
        "url": "https://x.com/tsuburenai/status/2109101685767594431",
        "kind": "tv"
      },
      {
        "label": "松村沙友理 STAFF の X（2026-10-11：大谷映美里さんとパン食べ放題で）",
        "url": "https://x.com/sayuringo_staff/status/2109122467520553145",
        "kind": "other"
      }
    ],
    "sceneTitle": "パン食べ放題に挑む",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "appearanceId": "tsutaya-bookstore-marunouchi--loveit-2026-01-23",
    "spotId": "tsutaya-bookstore-marunouchi",
    "kind": "tv",
    "title": "TBS「ラヴィット！」読めば元気になれる漫画",
    "date": "2026-01-23",
    "songIds": [],
    "memberIds": [
      "noguchi-iori"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "漫画好きの出演者が書店でおすすめの漫画を紹介。野口衣織のおすすめは「夏目友人帳」",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に企画の舞台と野口衣織のおすすめ。＝LOVE 公式スケジュールで出演を確認",
    "sources": [
      {
        "label": "TVでた蔵（ラヴィット！ 2026/01/23 の放送内容）",
        "url": "https://datazoo.jp/tv/%E3%83%A9%E3%83%B4%E3%82%A3%E3%83%83%E3%83%88%EF%BC%81/1843694",
        "kind": "tv"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（2026-01-23 TBS「ラヴィット！」野口衣織 VTR 出演）",
        "url": "https://equal-love.jp/schedule/detail/11015",
        "kind": "official"
      }
    ],
    "sceneTitle": "おすすめの漫画を紹介",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "appearanceId": "toyosuna-park--mezamashi-2026-11-24",
    "spotId": "toyosuna-park",
    "kind": "tv",
    "title": "フジテレビ系「めざましテレビ」ちいかわクリスマスマーケットをリポート",
    "date": "2026-11-24",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi",
      "morohashi-sana"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "開催初日のクリスマスマーケットを2人でリポートし、会場のグルメを食べる",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に会場と2人の名前。＝LOVE 公式スケジュールで出演を確認",
    "sources": [
      {
        "label": "TVでた蔵（めざましテレビ 2026/11/24 の放送内容）",
        "url": "https://datazoo.jp/tv/%E3%82%81%E3%81%96%E3%81%BE%E3%81%97%E3%83%86%E3%83%AC%E3%83%93/1907830/3",
        "kind": "tv"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（2026-11-24 フジテレビ系「めざましテレビ」髙松瞳・諸橋沙夏 VTR 出演）",
        "url": "https://equal-love.jp/schedule/detail/12485",
        "kind": "official"
      }
    ],
    "sceneTitle": "2人でマーケットをリポート",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "appearanceId": "imoka-gakugeidaigaku--loveit-2025-10-01",
    "spotId": "imoka-gakugeidaigaku",
    "kind": "tv",
    "title": "TBS「ラヴィット！」すゑひろがりずの最新東京見聞録（芋スイーツ）",
    "date": "2025-10-01",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "すゑひろがりずと、話題の芋スイーツの店を巡る（姫君役）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に店名と「一緒に巡る姫君は＝LOVE の高松瞳」。＝LOVE 公式スケジュールで出演を確認",
    "sources": [
      {
        "label": "TVでた蔵（ラヴィット！ 2025/10/01 の放送内容・Web Archive の保存版。今のページは 410 で開けない）",
        "url": "https://web.archive.org/web/20260930210141/https://datazoo.jp/tv/%E3%83%A9%E3%83%B4%E3%82%A3%E3%83%83%E3%83%88%EF%BC%81/1820389",
        "kind": "tv"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（2025-10-01 TBS「ラヴィット！」髙松瞳 VTR 出演）",
        "url": "https://equal-love.jp/schedule/detail/10339",
        "kind": "official"
      }
    ],
    "sceneTitle": "芋スイーツを巡る",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "appearanceId": "cafe-512-grill-roppongi--loveit-2025-10-01",
    "spotId": "cafe-512-grill-roppongi",
    "kind": "tv",
    "title": "TBS「ラヴィット！」すゑひろがりずの最新東京見聞録（芋スイーツ）",
    "date": "2025-10-01",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "すゑひろがりずと、SNS で話題の芋パンケーキのカフェを訪れる",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に店名（同じ企画の2軒目）。＝LOVE 公式スケジュールで出演を確認",
    "sources": [
      {
        "label": "TVでた蔵（ラヴィット！ 2025/10/01 の放送内容・Web Archive の保存版。今のページは 410 で開けない）",
        "url": "https://web.archive.org/web/20260930210141/https://datazoo.jp/tv/%E3%83%A9%E3%83%B4%E3%82%A3%E3%83%83%E3%83%88%EF%BC%81/1820389",
        "kind": "tv"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（2025-10-01 TBS「ラヴィット！」髙松瞳 VTR 出演）",
        "url": "https://equal-love.jp/schedule/detail/10339",
        "kind": "official"
      }
    ],
    "sceneTitle": "芋パンケーキのカフェ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "appearanceId": "bic-camera-yurakucho--loveit-2025-09-08",
    "spotId": "bic-camera-yurakucho",
    "kind": "tv",
    "title": "TBS「ラヴィット！」なすなかにしの今買うべき最新家電ツアー",
    "date": "2025-09-08",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "なすなかにし・平野ノラ・家電の専門家と、女性が今買いたい最新家電を見て回る（前半）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に舞台の店名とゲストの名前。＝LOVE 公式スケジュールで出演を確認",
    "sources": [
      {
        "label": "TVでた蔵（ラヴィット！ 2025/09/08 の放送内容・Web Archive の保存版。今のページは 410 で開けない）",
        "url": "https://web.archive.org/web/20260907225747/https://datazoo.jp/tv/%E3%83%A9%E3%83%B4%E3%82%A3%E3%83%83%E3%83%88%EF%BC%81/1815590",
        "kind": "tv"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（2025-09-08 TBS「ラヴィット！」髙松瞳 VTR 出演）",
        "url": "https://equal-love.jp/schedule/detail/10216",
        "kind": "official"
      }
    ],
    "sceneTitle": "最新家電ツアー（前半）",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "appearanceId": "bic-camera-yurakucho--loveit-2025-09-22",
    "spotId": "bic-camera-yurakucho",
    "kind": "tv",
    "title": "TBS「ラヴィット！」なすなかにしの今買うべき最新家電ツアー（後半）",
    "date": "2025-09-22",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "最新家電ツアーの後半。ドライヤー・トースター・掃除機などを見て回る",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に舞台の店名（後半戦）。髙松瞳の出演は公式スケジュール。＝LOVE 公式スケジュールで出演を確認",
    "sources": [
      {
        "label": "TVでた蔵（ラヴィット！ 2025/09/22 の放送内容・Web Archive の保存版。今のページは 410 で開けない）",
        "url": "https://web.archive.org/web/20250922105317/https://datazoo.jp/tv/%E3%83%A9%E3%83%B4%E3%82%A3%E3%83%83%E3%83%88%EF%BC%81/1818536",
        "kind": "tv"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（2025-09-22 TBS「ラヴィット！」髙松瞳 VTR 出演）",
        "url": "https://equal-love.jp/schedule/detail/10310",
        "kind": "official"
      }
    ],
    "sceneTitle": "最新家電ツアー（後半）",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "appearanceId": "alpen-outdoors-flagship-kashiwa--loveit-2025-05-13",
    "spotId": "alpen-outdoors-flagship-kashiwa",
    "kind": "tv",
    "title": "TBS「ラヴィット！」アインシュタインの今日、キャンプ好きになりました。（第1弾）",
    "date": "2025-05-13",
    "songIds": [],
    "memberIds": [
      "sasaki-maika"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "アインシュタイン・つるの剛士とキャンプの道具（チェア・バーナー・クッカー）を選び、店の外で即席ラーメンを作る",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に企画の舞台の店名。佐々木舞香の出演は公式スケジュール（VTR）と本人の X。＝LOVE 公式スケジュールで出演を確認",
    "sources": [
      {
        "label": "TVでた蔵（ラヴィット！ 2025/05/13 の放送内容・Web Archive の保存版。今のページは 410 で開けない）",
        "url": "https://web.archive.org/web/20250519151610/https://datazoo.jp/tv/%E3%83%A9%E3%83%B4%E3%82%A3%E3%83%83%E3%83%88%EF%BC%81/1791038",
        "kind": "tv"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（2025-05-13 TBS「ラヴィット！」佐々木舞香 VTR 出演）",
        "url": "https://equal-love.jp/schedule/detail/9932",
        "kind": "official"
      },
      {
        "label": "佐々木舞香 本人の X（2025-05-12：ラヴィット VTR 出演・最高のロケでした）",
        "url": "https://x.com/sasaki_maika/status/1921909670559543722",
        "kind": "member"
      }
    ],
    "sceneTitle": "キャンプ道具を選ぶ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "appearanceId": "onishi-nikuten-honten--loveit-2025-07-08",
    "spotId": "onishi-nikuten-honten",
    "kind": "tv",
    "title": "TBS「ラヴィット！」アインシュタインの今日、キャンプ好きになりました。（第2弾）",
    "date": "2025-07-08",
    "songIds": [],
    "memberIds": [
      "sasaki-maika"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "キャンプ場へ向かう途中、富士急ハイランド近くの精肉店で地元の牛肉やコロッケを買う",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に店名（一行が寄った店）。佐々木舞香がこのロケに出たことは、同じ回の2ページ目のスタジオトーク（「ロケに行った佐々木は『キレイで楽しかった』」）で確認。＝LOVE 公式スケジュールで出演を確認",
    "sources": [
      {
        "label": "TVでた蔵（ラヴィット！ 2025/07/08 の放送内容・Web Archive の保存版。今のページは 410 で開けない）",
        "url": "https://web.archive.org/web/20250919062747/https://datazoo.jp/tv/%E3%83%A9%E3%83%B4%E3%82%A3%E3%83%83%E3%83%88%EF%BC%81/1802609",
        "kind": "tv"
      },
      {
        "label": "TVでた蔵（ラヴィット！ 2025/07/08 の放送内容 2ページ目・Web Archive の保存版：スタジオトーク「ロケに行った佐々木は…」）",
        "url": "https://web.archive.org/web/20250722001149/https://datazoo.jp/tv/%E3%83%A9%E3%83%B4%E3%82%A3%E3%83%83%E3%83%88%EF%BC%81/1802609/2",
        "kind": "tv"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（2025-07-08 TBS「ラヴィット！」佐々木舞香）",
        "url": "https://equal-love.jp/schedule/detail/10058",
        "kind": "official"
      },
      {
        "label": "つるの剛士 Threads（第2弾：前回の佐々木舞香さんたちと、今回はキャンプ場へ）",
        "url": "https://www.threads.com/@takeshi__tsuruno/post/DLyeU7NPFmd",
        "kind": "other"
      },
      {
        "label": "イコラブ＠プレス（7/8 佐々木舞香 スタジオ＆ロケ VTR ゲスト出演）",
        "url": "https://equallove-2017.blog.jp/archives/38907532.html",
        "kind": "matome"
      }
    ],
    "sceneTitle": "キャンプの食材を買う",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "appearanceId": "kamo-to-negi-eato-lumine-shinjuku--tsuburenai-2025-01-26",
    "spotId": "kamo-to-negi-eato-lumine-shinjuku",
    "kind": "tv",
    "title": "TBS系「坂上&指原のつぶれない店」中央線の駅ナカ行列店（新宿）",
    "date": "2025-01-26",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "saito-kiara"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "鬼越トマホークと、新宿駅の改札内で朝から行列のできる鴨らーめんの店を調べる",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に店名と「鬼越トマホークと＝LOVE が調査」。＝LOVE 公式スケジュールで出演を確認",
    "sources": [
      {
        "label": "TVでた蔵（坂上＆指原のつぶれない店 2025/01/26 の放送内容・Web Archive の保存版。今のページは 410 で開けない）",
        "url": "https://web.archive.org/web/20250524172950/https://datazoo.jp/tv/%E5%9D%82%E4%B8%8A%EF%BC%86%E6%8C%87%E5%8E%9F%E3%81%AE%E3%81%A4%E3%81%B6%E3%82%8C%E3%81%AA%E3%81%84%E5%BA%97/1768931",
        "kind": "tv"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（2025-01-26 TBS系「坂上&指原のつぶれない店」大谷映美里・齋藤樹愛羅 VTR 出演）",
        "url": "https://equal-love.jp/schedule/detail/9412",
        "kind": "official"
      }
    ],
    "sceneTitle": "駅ナカの鴨らーめん",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "appearanceId": "rake-tokyo-butaman-eato-lumine-shinjuku--tsuburenai-2025-01-26",
    "spotId": "rake-tokyo-butaman-eato-lumine-shinjuku",
    "kind": "tv",
    "title": "TBS系「坂上&指原のつぶれない店」中央線の駅ナカ行列店（新宿）",
    "date": "2025-01-26",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "saito-kiara"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "鬼越トマホークと、新宿駅の改札内で1日4500個売れる豚まんの店を調べる",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に店名と「鬼越トマホークと＝LOVE が調査」。＝LOVE 公式スケジュールで出演を確認",
    "sources": [
      {
        "label": "TVでた蔵（坂上＆指原のつぶれない店 2025/01/26 の放送内容・Web Archive の保存版。今のページは 410 で開けない）",
        "url": "https://web.archive.org/web/20250524172950/https://datazoo.jp/tv/%E5%9D%82%E4%B8%8A%EF%BC%86%E6%8C%87%E5%8E%9F%E3%81%AE%E3%81%A4%E3%81%B6%E3%82%8C%E3%81%AA%E3%81%84%E5%BA%97/1768931",
        "kind": "tv"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（2025-01-26 TBS系「坂上&指原のつぶれない店」大谷映美里・齋藤樹愛羅 VTR 出演）",
        "url": "https://equal-love.jp/schedule/detail/9412",
        "kind": "official"
      }
    ],
    "sceneTitle": "駅ナカの豚まん",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "appearanceId": "thai-ryori-kenkyujo-ecute-akabane-minami--tsuburenai-2025-03-23",
    "spotId": "thai-ryori-kenkyujo-ecute-akabane-minami",
    "kind": "tv",
    "title": "TBS系「坂上&指原のつぶれない店」大宮＆赤羽の行列店（赤羽の駅ナカ）",
    "date": "2025-03-23",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "saito-kiara"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "鬼越トマホークと、赤羽駅の改札内で女性客に人気のタイ料理の店を調べる（ガパオライス）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に店名と大谷さん・齋藤さんの名前。＝LOVE 公式スケジュールで出演を確認",
    "sources": [
      {
        "label": "TVでた蔵（坂上＆指原のつぶれない店 2025/03/23 の放送内容・Web Archive の保存版。今のページは 410 で開けない）",
        "url": "https://web.archive.org/web/20250525061718/https://datazoo.jp/tv/%E5%9D%82%E4%B8%8A%EF%BC%86%E6%8C%87%E5%8E%9F%E3%81%AE%E3%81%A4%E3%81%B6%E3%82%8C%E3%81%AA%E3%81%84%E5%BA%97/1780510",
        "kind": "tv"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（本文の放送日 2025年3月23日。ページ上の日付は 02.23 と出る）",
        "url": "https://equal-love.jp/schedule/detail/9658",
        "kind": "official"
      }
    ],
    "sceneTitle": "駅ナカのタイ料理",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "appearanceId": "yaoshichi-kitasenju--tsuburenai-2024-12-01",
    "spotId": "yaoshichi-kitasenju",
    "kind": "tv",
    "title": "TBS系「坂上&指原のつぶれない店」東武線沿線のヤバくて美味い店（北千住のスーパー）",
    "date": "2024-12-01",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "saito-kiara"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "鬼越トマホークと、北千住で90年続く1店舗だけのスーパーを調べる（総菜・名物）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に店名と2人の名前。＝LOVE 公式スケジュールで出演を確認",
    "sources": [
      {
        "label": "TVでた蔵（坂上＆指原のつぶれない店 2024/12/01 の放送内容・Web Archive の保存版。今のページは 410 で開けない）",
        "url": "https://web.archive.org/web/20250826022722/https://datazoo.jp/tv/%E5%9D%82%E4%B8%8A%EF%BC%86%E6%8C%87%E5%8E%9F%E3%81%AE%E3%81%A4%E3%81%B6%E3%82%8C%E3%81%AA%E3%81%84%E5%BA%97/1757731",
        "kind": "tv"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（2024-12-01 TBS系「坂上&指原のつぶれない店」大谷映美里・齋藤樹愛羅）",
        "url": "https://equal-love.jp/schedule/detail/9112",
        "kind": "official"
      }
    ],
    "sceneTitle": "下町のスーパーを調べる",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "appearanceId": "hareruya-nishiogikubo--tsuburenai-2025-11-02",
    "spotId": "hareruya-nishiogikubo",
    "kind": "tv",
    "title": "TBS系「坂上&指原のつぶれない店」がんばるワンオペ繁盛店（西荻窪）",
    "date": "2025-11-02",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "saito-kiara"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "1人で営む繁盛店を訪れ、低温調理のステーキと蕎麦を食べる",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に店名と「＝LOVE の二人が肉とそばをいただいた」。＝LOVE 公式スケジュールで出演を確認",
    "sources": [
      {
        "label": "TVでた蔵（坂上＆指原のつぶれない店 2025/11/02 の放送内容・Web Archive の保存版。今のページは 410 で開けない）",
        "url": "https://web.archive.org/web/20261102095420/https://datazoo.jp/tv/%E5%9D%82%E4%B8%8A%EF%BC%86%E6%8C%87%E5%8E%9F%E3%81%AE%E3%81%A4%E3%81%B6%E3%82%8C%E3%81%AA%E3%81%84%E5%BA%97/1827301",
        "kind": "tv"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（2025-11-02 TBS系「坂上&指原のつぶれない店」大谷映美里・齋藤樹愛羅）",
        "url": "https://equal-love.jp/schedule/detail/10840",
        "kind": "official"
      }
    ],
    "sceneTitle": "肉と蕎麦を食べる",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "appearanceId": "asakusa-tsurujiro--kosurarenai-2026-03-06",
    "spotId": "asakusa-tsurujiro",
    "kind": "tv",
    "title": "TBS「有田哲平とコスられない街」浅草の名店（1）",
    "date": "2026-03-06",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "有田哲平・後藤輝基とお好み焼き・もんじゃの人気店へ",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に店名（「本日向かったのは浅草 つる次郎」）。＝LOVE 公式スケジュールで出演を確認",
    "sources": [
      {
        "label": "TVでた蔵（有田哲平とコスられない街 2026/03/07 深夜 の放送内容）",
        "url": "https://datazoo.jp/tv/%E6%9C%89%E7%94%B0%E5%93%B2%E5%B9%B3%E3%81%A8%E3%82%B3%E3%82%B9%E3%82%89%E3%82%8C%E3%81%AA%E3%81%84%E8%A1%97/1852545",
        "kind": "tv"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（2026-03-06 深夜 TBS「有田哲平とコスられない街」大谷映美里）",
        "url": "https://equal-love.jp/schedule/detail/11233",
        "kind": "official"
      }
    ],
    "sceneTitle": "お好み焼きの人気店",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "appearanceId": "asakusa-kinefuku--kosurarenai-2026-03-06",
    "spotId": "asakusa-kinefuku",
    "kind": "tv",
    "title": "TBS「有田哲平とコスられない街」浅草の名店（1）",
    "date": "2026-03-06",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "仲見世通りの近くで、ディップ付きのベビーカステラを食べる（大谷は濃厚抹茶ソース）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に店名（「浅草 杵福」で濃厚抹茶ソースを選んだ後藤と大谷）。＝LOVE 公式スケジュールで出演を確認",
    "sources": [
      {
        "label": "TVでた蔵（有田哲平とコスられない街 2026/03/07 深夜 の放送内容）",
        "url": "https://datazoo.jp/tv/%E6%9C%89%E7%94%B0%E5%93%B2%E5%B9%B3%E3%81%A8%E3%82%B3%E3%82%B9%E3%82%89%E3%82%8C%E3%81%AA%E3%81%84%E8%A1%97/1852545",
        "kind": "tv"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（2026-03-06 深夜 TBS「有田哲平とコスられない街」大谷映美里）",
        "url": "https://equal-love.jp/schedule/detail/11233",
        "kind": "official"
      }
    ],
    "sceneTitle": "ベビーカステラを食べる",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "appearanceId": "iriya-plus-cafe-custom-souko--kosurarenai-2026-03-13",
    "spotId": "iriya-plus-cafe-custom-souko",
    "kind": "tv",
    "title": "TBS「有田哲平とコスられない街」浅草の名店（2）",
    "date": "2026-03-13",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "西海岸風のカフェで、白玉と粒あんのバターのフレンチトーストを食べる",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に店名（「今回紹介するのはイリヤプラスカフェ カスタム倉庫」）。＝LOVE 公式スケジュールで出演を確認",
    "sources": [
      {
        "label": "TVでた蔵（有田哲平とコスられない街 2026/03/14 深夜 の放送内容）",
        "url": "https://datazoo.jp/tv/%E6%9C%89%E7%94%B0%E5%93%B2%E5%B9%B3%E3%81%A8%E3%82%B3%E3%82%B9%E3%82%89%E3%82%8C%E3%81%AA%E3%81%84%E8%A1%97/1853979",
        "kind": "tv"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（2026-03-13 深夜 TBS「有田哲平とコスられない街」大谷映美里）",
        "url": "https://equal-love.jp/schedule/detail/11234",
        "kind": "official"
      }
    ],
    "sceneTitle": "フレンチトーストのカフェ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "appearanceId": "shisen-hashoku-asakusa--kosurarenai-2026-03-13",
    "spotId": "shisen-hashoku-asakusa",
    "kind": "tv",
    "title": "TBS「有田哲平とコスられない街」浅草の名店（2）",
    "date": "2026-03-13",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "昔の文献の味を再現する四川料理の店で、海老米炒めと麻婆豆腐の食べ比べ",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に店名（「紹介するのは四川料理 巴蜀」）。＝LOVE 公式スケジュールで出演を確認",
    "sources": [
      {
        "label": "TVでた蔵（有田哲平とコスられない街 2026/03/14 深夜 の放送内容）",
        "url": "https://datazoo.jp/tv/%E6%9C%89%E7%94%B0%E5%93%B2%E5%B9%B3%E3%81%A8%E3%82%B3%E3%82%B9%E3%82%89%E3%82%8C%E3%81%AA%E3%81%84%E8%A1%97/1853979",
        "kind": "tv"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（2026-03-13 深夜 TBS「有田哲平とコスられない街」大谷映美里）",
        "url": "https://equal-love.jp/schedule/detail/11234",
        "kind": "official"
      }
    ],
    "sceneTitle": "四川料理の食べ比べ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "appearanceId": "asakusa-hirayama--kosurarenai-2026-03-20",
    "spotId": "asakusa-hirayama",
    "kind": "tv",
    "title": "TBS「有田哲平とコスられない街」浅草の名店（3）",
    "date": "2026-03-20",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "十割そばの名店で、花巻そばと筍と春野菜のそば",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に店名（「今回紹介するのはそばの名店の浅草ひら山」）。＝LOVE 公式スケジュールで出演を確認",
    "sources": [
      {
        "label": "TVでた蔵（有田哲平とコスられない街 2026/03/21 深夜 の放送内容）",
        "url": "https://datazoo.jp/tv/%E6%9C%89%E7%94%B0%E5%93%B2%E5%B9%B3%E3%81%A8%E3%82%B3%E3%82%B9%E3%82%89%E3%82%8C%E3%81%AA%E3%81%84%E8%A1%97/1855432",
        "kind": "tv"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（2026-03-20 深夜 TBS「有田哲平とコスられない街」大谷映美里）",
        "url": "https://equal-love.jp/schedule/detail/11235",
        "kind": "official"
      }
    ],
    "sceneTitle": "十割そばの名店",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "appearanceId": "hontosaya-asakusa--kosurarenai-2026-03-20",
    "spotId": "hontosaya-asakusa",
    "kind": "tv",
    "title": "TBS「有田哲平とコスられない街」浅草の名店（3）",
    "date": "2026-03-20",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "焼肉の名店で、特上カルビと浅草冷麺",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に店名（「今回は本とさやを訪れた」）。＝LOVE 公式スケジュールで出演を確認",
    "sources": [
      {
        "label": "TVでた蔵（有田哲平とコスられない街 2026/03/21 深夜 の放送内容）",
        "url": "https://datazoo.jp/tv/%E6%9C%89%E7%94%B0%E5%93%B2%E5%B9%B3%E3%81%A8%E3%82%B3%E3%82%B9%E3%82%89%E3%82%8C%E3%81%AA%E3%81%84%E8%A1%97/1855432",
        "kind": "tv"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（2026-03-20 深夜 TBS「有田哲平とコスられない街」大谷映美里）",
        "url": "https://equal-love.jp/schedule/detail/11235",
        "kind": "official"
      }
    ],
    "sceneTitle": "焼肉の名店",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "appearanceId": "frites-bruges-asakusa--kosurarenai-2026-03-27",
    "spotId": "frites-bruges-asakusa",
    "kind": "tv",
    "title": "TBS「有田哲平とコスられない街」浅草の名店（4）",
    "date": "2026-03-27",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "ベルギーフリッツの専門店で、二度揚げのフリッツとステーキフリッツ",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に店名（「今回訪れた店は Frites Bruges」）。＝LOVE 公式スケジュールで出演を確認",
    "sources": [
      {
        "label": "TVでた蔵（有田哲平とコスられない街 2026/03/28 深夜 の放送内容）",
        "url": "https://datazoo.jp/tv/%E6%9C%89%E7%94%B0%E5%93%B2%E5%B9%B3%E3%81%A8%E3%82%B3%E3%82%B9%E3%82%89%E3%82%8C%E3%81%AA%E3%81%84%E8%A1%97/1856861",
        "kind": "tv"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（2026-03-27 深夜 TBS「有田哲平とコスられない街」大谷映美里）",
        "url": "https://equal-love.jp/schedule/detail/11236",
        "kind": "official"
      }
    ],
    "sceneTitle": "ベルギーフリッツの店",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "appearanceId": "edo-niku-kappo-sasaya-asakusa--kosurarenai-2026-03-27",
    "spotId": "edo-niku-kappo-sasaya-asakusa",
    "kind": "tv",
    "title": "TBS「有田哲平とコスられない街」浅草の名店（4）",
    "date": "2026-03-27",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "築地の牛鍋の名店が浅草で再開した店で、鶏すき焼き。大谷が出演者に悩みを相談",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に店名（「江戸肉割烹 さゝや 浅草」と「その間に大谷が出演者に悩み相談」）。＝LOVE 公式スケジュールで出演を確認",
    "sources": [
      {
        "label": "TVでた蔵（有田哲平とコスられない街 2026/03/28 深夜 の放送内容）",
        "url": "https://datazoo.jp/tv/%E6%9C%89%E7%94%B0%E5%93%B2%E5%B9%B3%E3%81%A8%E3%82%B3%E3%82%B9%E3%82%89%E3%82%8C%E3%81%AA%E3%81%84%E8%A1%97/1856861",
        "kind": "tv"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（2026-03-27 深夜 TBS「有田哲平とコスられない街」大谷映美里）",
        "url": "https://equal-love.jp/schedule/detail/11236",
        "kind": "official"
      }
    ],
    "sceneTitle": "鶏すき焼きの店",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "appearanceId": "tokyo-dome--mtv-vmaj-2026",
    "spotId": "tokyo-dome",
    "kind": "live",
    "title": "MTV VMAJ 2026（LIVE ACT として出演）",
    "date": "2026-10-29",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/11828",
    "timeSeconds": null,
    "scene": "東京ドームの音楽アワードに LIVE ACT として出演（「とくべチュ、して」が最優秀アイドルビデオ賞）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトの出演告知と、音楽ナタリー・オリコンの記事",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（10月29日「MTV VMAJ 2026」に＝LOVE の出演が決定）",
        "url": "https://equal-love.jp/news/detail/11828",
        "kind": "official"
      },
      {
        "label": "音楽ナタリー（東京ドーム開催「MTV VMAJ」に＝LOVE ほか）",
        "url": "https://natalie.mu/music/news/684242",
        "kind": "press"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（2026-11-12 日本テレビ「ZIP!」で VMAJ 2026 のインタビューを放送：野口衣織・山本杏奈）",
        "url": "https://equal-love.jp/schedule/detail/12401",
        "kind": "official"
      }
    ],
    "sceneTitle": "アワードのステージ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "appearanceId": "tokyo-idol-festival-odaiba-aomi-area--tif-2018",
    "spotId": "tokyo-idol-festival-odaiba-aomi-area",
    "kind": "live",
    "title": "TOKYO IDOL FESTIVAL 2018（3日間とも出演）",
    "date": "2018-08-03",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/749",
    "timeSeconds": null,
    "scene": "2回目の TIF。1日目は HOT STAGE（Zepp DiverCity）、2日目・3日目もほかのステージに出演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトの出演告知（8月3日〜5日の3日間）と、RBB TODAY のレポート",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（TOKYO IDOL FESTIVAL 2018 出演）",
        "url": "https://equal-love.jp/news/detail/749",
        "kind": "official"
      },
      {
        "label": "RBB TODAY（＝LOVE が TIF 2018 で熱狂ライブ）",
        "url": "https://www.rbbtoday.com/article/2018/08/03/162521.html",
        "kind": "press"
      }
    ],
    "sceneTitle": "2回目の TIF",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "appearanceId": "tokyo-idol-festival-odaiba-aomi-area--tif-2019",
    "spotId": "tokyo-idol-festival-odaiba-aomi-area",
    "kind": "live",
    "title": "TOKYO IDOL FESTIVAL 2019（HOT STAGE ほか）",
    "date": "2019-08-02",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://mdpr.jp/music/detail/1857268",
    "timeSeconds": null,
    "scene": "12人で HOT STAGE（Zepp DiverCity）に出演。SMILE GARDEN にも出演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "モデルプレスのライブレポート（HOT STAGE のセットリスト、8月2日）",
    "sources": [
      {
        "label": "モデルプレス（＝LOVE、12人で TIF に帰還「TIF2019」セットリスト）",
        "url": "https://mdpr.jp/music/detail/1857268",
        "kind": "press"
      }
    ],
    "sceneTitle": "デビューの地に12人で",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "appearanceId": "tokyo-idol-festival-odaiba-aomi-area--tif-2021",
    "spotId": "tokyo-idol-festival-odaiba-aomi-area",
    "kind": "live",
    "title": "TOKYO IDOL FESTIVAL 2021（3日目・HOT STAGE）",
    "date": "2021-10-03",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://news.nicovideo.jp/watch/nw9964318",
    "timeSeconds": null,
    "scene": "秋に開かれた TIF の最終日、HOT STAGE（Zepp DiverCity）に新しい衣装で出演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式 X の出演告知（10月3日 18:00〜 HOT STAGE〈Zepp DiverCity〉）と、WEB ザテレビジョンのレポート",
    "sources": [
      {
        "label": "＝LOVE 公式 X（TIF2021：10/3 HOT STAGE〈Zepp DiverCity〉に出演）",
        "url": "https://x.com/Equal_LOVE_12/status/1443893458842710022",
        "kind": "official"
      },
      {
        "label": "WEB ザテレビジョン（＝LOVE、TIF2021 レポート）",
        "url": "https://news.nicovideo.jp/watch/nw9964318",
        "kind": "press"
      }
    ],
    "sceneTitle": "最終日の HOT STAGE",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "appearanceId": "tokyo-idol-festival-odaiba-aomi-area--tif-2022",
    "spotId": "tokyo-idol-festival-odaiba-aomi-area",
    "kind": "live",
    "title": "TOKYO IDOL FESTIVAL 2022（2日目・HOT STAGE のトリ）",
    "date": "2022-08-06",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://thetv.jp/news/detail/1097045/",
    "timeSeconds": null,
    "scene": "2日目の HOT STAGE のトリ",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式 X の出演告知（8/6 HOT STAGE 20:05〜）と、WEB ザテレビジョンのレポート",
    "sources": [
      {
        "label": "＝LOVE 公式 X（TIF2022：8/6 HOT STAGE 20:05〜）",
        "url": "https://x.com/Equal_LOVE_12/status/1547780895599316995",
        "kind": "official"
      },
      {
        "label": "WEB ザテレビジョン（＝LOVE、HOT STAGE 2日目のトリ＜TIF2022＞）",
        "url": "https://thetv.jp/news/detail/1097045/",
        "kind": "press"
      }
    ],
    "sceneTitle": "HOT STAGE のトリ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "appearanceId": "tokyo-idol-festival-odaiba-aomi-area--tif-2023",
    "spotId": "tokyo-idol-festival-odaiba-aomi-area",
    "kind": "live",
    "title": "TOKYO IDOL FESTIVAL 2023（3日目・HOT STAGE）",
    "date": "2023-08-06",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://mdpr.jp/music/detail/3885434",
    "timeSeconds": null,
    "scene": "ステージデビュー以来の野外の HOT STAGE。最後は 2017年の初ステージの映像を背に「＝LOVE」",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "モデルプレスのライブレポート（8月6日・HOT STAGE）",
    "sources": [
      {
        "label": "モデルプレス（＝LOVE、ステージデビューぶり野外の「HOT STAGE」＜TIF2023＞）",
        "url": "https://mdpr.jp/music/detail/3885434",
        "kind": "press"
      }
    ],
    "sceneTitle": "野外の HOT STAGE",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "appearanceId": "kawagoe-hikawa-shrine--zeroichi-2021-05-15",
    "spotId": "kawagoe-hikawa-shrine",
    "kind": "tv",
    "title": "日本テレビ「ゼロイチ」ゼロイチ経験旅（和服で川越旅）",
    "date": "2021-05-15",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "saito-nagisa"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "和服で川越を巡るロケ。最初の行き先とみられる",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "＝LOVE 公式のスケジュールで、2人が「ゼロイチ経験旅」の川越ロケに出たことは確かめられます。訪れた場所の名前は公式に出ていません。第三者の放送内容の一覧では、この日の川越旅は2本で、1本は「黒羽＆朝ドラ女優 伊原と川越旅」（菓子屋横丁など）、もう1本の「和服で川越旅」の最初の行き先が川越氷川神社です。2人の回は後者とみられます（推定）。",
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE（2021-05-15 日本テレビ「ゼロイチ」：「ゼロイチ経験旅」川越ロケに大谷映美里・齊藤なぎさ）",
        "url": "https://equal-love.jp/schedule/detail/4077",
        "kind": "official"
      },
      {
        "label": "アナウンサーニュース「ゼロイチ」放送内容一覧（2021年5月15日：ゼロイチ経験旅「鬼滅の刃で話題 和服で川越旅」の行き先に川越氷川神社）",
        "url": "https://announcer-news.com/ntv-zeroichi",
        "kind": "fan-site"
      },
      {
        "label": "川越氷川神社 公式",
        "url": "https://www.kawagoehikawa.jp/",
        "kind": "facility"
      }
    ],
    "sceneTitle": "和服で川越旅",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-15",
    "addedIn": "v450"
  },
  {
    "appearanceId": "mitsui-outlet-park-sapporo-kitahiroshima--tokyo-dome-collab-2027",
    "spotId": "mitsui-outlet-park-sapporo-kitahiroshima",
    "kind": "collab",
    "title": "東京ドーム公演 開催記念",
    "date": "2027-01-08",
    "endDate": "2027-01-20",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "東京ドーム公演に合わせたコラボ。フォトスポットとノベルティ、この施設では館内装飾・等身大パネル（2027-01-08〜01-20 の予定）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせと三井アウトレットパークの特設ページに施設名があり、施設のイベントページに「本施設限定の【館内装飾】【等身大パネル】」とある。メンバーの来場は書かれていない",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "三井アウトレットパーク 特設ページ（コラボの内容・館内装飾と等身大パネルの施設）",
        "url": "https://mitsui-shopping-park.com/mop/special/2612_equal-love/",
        "kind": "company"
      },
      {
        "label": "三井アウトレットパーク 札幌北広島 イベントページ（＝LOVE コラボの内容）",
        "url": "https://mitsui-shopping-park.com/mop/sapporo/event/3699131.html",
        "kind": "facility"
      }
    ],
    "sceneTitle": "東京ドーム公演の開催記念コラボ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-23",
    "addedIn": "v460"
  },
  {
    "appearanceId": "mitsui-outlet-park-sendai-port--tokyo-dome-collab-2027",
    "spotId": "mitsui-outlet-park-sendai-port",
    "kind": "collab",
    "title": "東京ドーム公演 開催記念",
    "date": "2027-01-08",
    "endDate": "2027-01-20",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "東京ドーム公演に合わせたコラボ。フォトスポットとノベルティ、この施設では館内装飾（2027-01-08〜01-20 の予定）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせと三井アウトレットパークの特設ページに施設名があり、施設のイベントページに「本施設限定の【館内装飾】」とある。メンバーの来場は書かれていない",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "三井アウトレットパーク 特設ページ（コラボの内容・館内装飾と等身大パネルの施設）",
        "url": "https://mitsui-shopping-park.com/mop/special/2612_equal-love/",
        "kind": "company"
      },
      {
        "label": "三井アウトレットパーク 仙台港 イベントページ（＝LOVE コラボの内容）",
        "url": "https://mitsui-shopping-park.com/mop/sendai/event/3699135.html",
        "kind": "facility"
      }
    ],
    "sceneTitle": "東京ドーム公演の開催記念コラボ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-23",
    "addedIn": "v460"
  },
  {
    "appearanceId": "mitsui-outlet-park-makuhari--tokyo-dome-collab-2027",
    "spotId": "mitsui-outlet-park-makuhari",
    "kind": "collab",
    "title": "東京ドーム公演 開催記念",
    "date": "2027-01-08",
    "endDate": "2027-01-20",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "東京ドーム公演に合わせたコラボ。フォトスポットとノベルティ、この施設では館内装飾（2027-01-08〜01-20 の予定）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせと三井アウトレットパークの特設ページに施設名があり、施設のイベントページに「本施設限定の【館内装飾】」とある。メンバーの来場は書かれていない",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "三井アウトレットパーク 特設ページ（コラボの内容・館内装飾と等身大パネルの施設）",
        "url": "https://mitsui-shopping-park.com/mop/special/2612_equal-love/",
        "kind": "company"
      },
      {
        "label": "三井アウトレットパーク 幕張 イベントページ（＝LOVE コラボの内容）",
        "url": "https://mitsui-shopping-park.com/mop/makuhari/event/3701759.html",
        "kind": "facility"
      }
    ],
    "sceneTitle": "東京ドーム公演の開催記念コラボ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-23",
    "addedIn": "v460"
  },
  {
    "appearanceId": "mitsui-outlet-park-yokohama-bayside--tokyo-dome-collab-2027",
    "spotId": "mitsui-outlet-park-yokohama-bayside",
    "kind": "collab",
    "title": "東京ドーム公演 開催記念",
    "date": "2027-01-08",
    "endDate": "2027-01-20",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "東京ドーム公演に合わせたコラボ。フォトスポットとノベルティ、この施設では館内装飾・等身大パネル（2027-01-08〜01-20 の予定）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせと三井アウトレットパークの特設ページに施設名があり、施設のイベントページに「本施設限定の【館内装飾】【等身大パネル】」とある。メンバーの来場は書かれていない",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "三井アウトレットパーク 特設ページ（コラボの内容・館内装飾と等身大パネルの施設）",
        "url": "https://mitsui-shopping-park.com/mop/special/2612_equal-love/",
        "kind": "company"
      },
      {
        "label": "三井アウトレットパーク 横浜ベイサイド イベントページ（＝LOVE コラボの内容）",
        "url": "https://mitsui-shopping-park.com/mop/yokohama/event/3701766.html",
        "kind": "facility"
      }
    ],
    "sceneTitle": "東京ドーム公演の開催記念コラボ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-23",
    "addedIn": "v460"
  },
  {
    "appearanceId": "mitsui-outlet-park-hokuriku-oyabe--tokyo-dome-collab-2027",
    "spotId": "mitsui-outlet-park-hokuriku-oyabe",
    "kind": "collab",
    "title": "東京ドーム公演 開催記念",
    "date": "2027-01-08",
    "endDate": "2027-01-20",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "東京ドーム公演に合わせたコラボ。フォトスポットとノベルティ、この施設では館内装飾（2027-01-08〜01-20 の予定）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせと三井アウトレットパークの特設ページに施設名があり、施設のイベントページに「本施設限定の【館内装飾】」とある。メンバーの来場は書かれていない",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "三井アウトレットパーク 特設ページ（コラボの内容・館内装飾と等身大パネルの施設）",
        "url": "https://mitsui-shopping-park.com/mop/special/2612_equal-love/",
        "kind": "company"
      },
      {
        "label": "三井アウトレットパーク 北陸小矢部 イベントページ（＝LOVE コラボの内容）",
        "url": "https://mitsui-shopping-park.com/mop/oyabe/event/3701791.html",
        "kind": "facility"
      }
    ],
    "sceneTitle": "東京ドーム公演の開催記念コラボ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-23",
    "addedIn": "v460"
  },
  {
    "appearanceId": "mitsui-outlet-park-jazz-dream-nagashima--tokyo-dome-collab-2027",
    "spotId": "mitsui-outlet-park-jazz-dream-nagashima",
    "kind": "collab",
    "title": "東京ドーム公演 開催記念",
    "date": "2027-01-08",
    "endDate": "2027-01-20",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "東京ドーム公演に合わせたコラボ。フォトスポットとノベルティ、この施設では館内装飾（2027-01-08〜01-20 の予定）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせと三井アウトレットパークの特設ページに施設名があり、施設のイベントページに「本施設限定の【館内装飾】」とある。メンバーの来場は書かれていない",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "三井アウトレットパーク 特設ページ（コラボの内容・館内装飾と等身大パネルの施設）",
        "url": "https://mitsui-shopping-park.com/mop/special/2612_equal-love/",
        "kind": "company"
      },
      {
        "label": "三井アウトレットパーク ジャズドリーム長島 イベントページ（＝LOVE コラボの内容）",
        "url": "https://mitsui-shopping-park.com/mop/nagashima/event/3701932.html",
        "kind": "facility"
      }
    ],
    "sceneTitle": "東京ドーム公演の開催記念コラボ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-23",
    "addedIn": "v460"
  },
  {
    "appearanceId": "mitsui-outlet-park-osaka-kadoma--tokyo-dome-collab-2027",
    "spotId": "mitsui-outlet-park-osaka-kadoma",
    "kind": "collab",
    "title": "東京ドーム公演 開催記念",
    "date": "2027-01-08",
    "endDate": "2027-01-20",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "東京ドーム公演に合わせたコラボ。フォトスポットとノベルティ、この施設では館内装飾（2027-01-08〜01-20 の予定）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせと三井アウトレットパークの特設ページに施設名があり、施設のイベントページに「本施設限定の【館内装飾】」とある。メンバーの来場は書かれていない",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "三井アウトレットパーク 特設ページ（コラボの内容・館内装飾と等身大パネルの施設）",
        "url": "https://mitsui-shopping-park.com/mop/special/2612_equal-love/",
        "kind": "company"
      },
      {
        "label": "三井アウトレットパーク 大阪門真 イベントページ（＝LOVE コラボの内容）",
        "url": "https://mitsui-shopping-park.com/mop/osakakadoma/event/3701988.html",
        "kind": "facility"
      }
    ],
    "sceneTitle": "東京ドーム公演の開催記念コラボ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-23",
    "addedIn": "v460"
  },
  {
    "appearanceId": "mitsui-outlet-park-marinpia-kobe--tokyo-dome-collab-2027",
    "spotId": "mitsui-outlet-park-marinpia-kobe",
    "kind": "collab",
    "title": "東京ドーム公演 開催記念",
    "date": "2027-01-08",
    "endDate": "2027-01-20",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "東京ドーム公演に合わせたコラボ。フォトスポットとノベルティ、この施設では館内装飾（2027-01-08〜01-20 の予定）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせと三井アウトレットパークの特設ページに施設名があり、施設のイベントページに「本施設限定の【館内装飾】」とある。メンバーの来場は書かれていない",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "三井アウトレットパーク 特設ページ（コラボの内容・館内装飾と等身大パネルの施設）",
        "url": "https://mitsui-shopping-park.com/mop/special/2612_equal-love/",
        "kind": "company"
      },
      {
        "label": "三井アウトレットパーク マリンピア神戸 イベントページ（＝LOVE コラボの内容）",
        "url": "https://mitsui-shopping-park.com/mop/kobe/event/3702061.html",
        "kind": "facility"
      }
    ],
    "sceneTitle": "東京ドーム公演の開催記念コラボ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-23",
    "addedIn": "v460"
  },
  {
    "appearanceId": "lalaport-anjo--tokyo-dome-collab-2027",
    "spotId": "lalaport-anjo",
    "kind": "collab",
    "title": "東京ドーム公演 開催記念",
    "date": "2027-01-08",
    "endDate": "2027-01-20",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "東京ドーム公演に合わせたコラボ。フォトスポットとノベルティ、この施設では館内装飾・等身大パネル（2027-01-08〜01-20 の予定）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせと三井アウトレットパークの特設ページに施設名があり、施設のイベントページに「本施設限定の【館内装飾】【等身大パネル】」とある。メンバーの来場は書かれていない",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "三井アウトレットパーク 特設ページ（コラボの内容・館内装飾と等身大パネルの施設）",
        "url": "https://mitsui-shopping-park.com/mop/special/2612_equal-love/",
        "kind": "company"
      },
      {
        "label": "ららぽーと安城 イベントページ（＝LOVE コラボの内容）",
        "url": "https://mitsui-shopping-park.com/lalaport/anjo/event/3702089.html",
        "kind": "facility"
      }
    ],
    "sceneTitle": "東京ドーム公演の開催記念コラボ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-23",
    "addedIn": "v460"
  },
  {
    "appearanceId": "lalaport-fukuoka--tokyo-dome-collab-2027",
    "spotId": "lalaport-fukuoka",
    "kind": "collab",
    "title": "東京ドーム公演 開催記念",
    "date": "2027-01-08",
    "endDate": "2027-01-20",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "東京ドーム公演に合わせたコラボ。フォトスポットとノベルティ、この施設では館内装飾・等身大パネル（2027-01-08〜01-20 の予定）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせと三井アウトレットパークの特設ページに施設名があり、施設のイベントページに「本施設限定の【館内装飾】【等身大パネル】」とある。メンバーの来場は書かれていない",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "三井アウトレットパーク 特設ページ（コラボの内容・館内装飾と等身大パネルの施設）",
        "url": "https://mitsui-shopping-park.com/mop/special/2612_equal-love/",
        "kind": "company"
      },
      {
        "label": "ららぽーと福岡 イベントページ（＝LOVE コラボの内容）",
        "url": "https://mitsui-shopping-park.com/lalaport/fukuoka/event/3702212.html",
        "kind": "facility"
      }
    ],
    "sceneTitle": "東京ドーム公演の開催記念コラボ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-23",
    "addedIn": "v460"
  },
  {
    "appearanceId": "lalaport-fujimi--tokyo-dome-collab-2027",
    "spotId": "lalaport-fujimi",
    "kind": "collab",
    "title": "東京ドーム公演 開催記念",
    "date": "2027-01-08",
    "endDate": "2027-01-20",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "東京ドーム公演に合わせたコラボ。フォトスポットとノベルティ、この施設では等身大パネル（2027-01-08〜01-20 の予定）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせと三井アウトレットパークの特設ページに施設名があり、施設のイベントページに「本施設限定の【等身大パネル】」とある。メンバーの来場は書かれていない",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "三井アウトレットパーク 特設ページ（コラボの内容・館内装飾と等身大パネルの施設）",
        "url": "https://mitsui-shopping-park.com/mop/special/2612_equal-love/",
        "kind": "company"
      },
      {
        "label": "ららぽーと富士見 イベントページ（＝LOVE コラボの内容）",
        "url": "https://mitsui-shopping-park.com/lalaport/fujimi/event/3702170.html",
        "kind": "facility"
      }
    ],
    "sceneTitle": "東京ドーム公演の開催記念コラボ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-23",
    "addedIn": "v460"
  },
  {
    "appearanceId": "mitsui-outlet-park-kisarazu--tokyo-dome-collab-2027",
    "spotId": "mitsui-outlet-park-kisarazu",
    "kind": "collab",
    "title": "東京ドーム公演 開催記念",
    "date": "2027-01-08",
    "endDate": "2027-01-20",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "東京ドーム公演に合わせたコラボ。フォトスポットとノベルティ、この施設では館内装飾（2027-01-08〜01-20 の予定）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせと三井アウトレットパークの特設ページに施設名があり、施設のイベントページに「本施設限定の【館内装飾】」とある。メンバーの来場は書かれていない",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "三井アウトレットパーク 特設ページ（コラボの内容・館内装飾と等身大パネルの施設）",
        "url": "https://mitsui-shopping-park.com/mop/special/2612_equal-love/",
        "kind": "company"
      },
      {
        "label": "三井アウトレットパーク 木更津 イベントページ（＝LOVE コラボの内容）",
        "url": "https://mitsui-shopping-park.com/mop/kisarazu/event/3701760.html",
        "kind": "facility"
      }
    ],
    "sceneTitle": "東京ドーム公演の開催記念コラボ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-23",
    "addedIn": "v460"
  },
  {
    "appearanceId": "lalaport-toyosu--tokyo-dome-collab-2027",
    "spotId": "lalaport-toyosu",
    "kind": "collab",
    "title": "東京ドーム公演 開催記念",
    "date": "2027-01-08",
    "endDate": "2027-01-20",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "東京ドーム公演に合わせたコラボ。フォトスポットとノベルティ、この施設では館内装飾・等身大パネル（2027-01-08〜01-20 の予定）。1F センターエントランスに応援メッセージボード（ららぽーと豊洲だけ）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせと三井アウトレットパークの特設ページに施設名があり、施設のイベントページに「本施設限定の【館内装飾】【等身大パネル】」とある。メンバーの来場は書かれていない",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "三井アウトレットパーク 特設ページ（コラボの内容・館内装飾と等身大パネルの施設）",
        "url": "https://mitsui-shopping-park.com/mop/special/2612_equal-love/",
        "kind": "company"
      },
      {
        "label": "アーバンドック ららぽーと豊洲 イベントページ（＝LOVE コラボの内容）",
        "url": "https://mitsui-shopping-park.com/lalaport/toyosu/event/3702085.html",
        "kind": "facility"
      }
    ],
    "sceneTitle": "東京ドーム公演の開催記念コラボ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-23",
    "addedIn": "v460"
  },
  {
    "appearanceId": "tokyo-dream-park--gift-2026",
    "spotId": "tokyo-dream-park",
    "kind": "live",
    "title": "GIFT 〜Girls Idol Festival Tokyo〜 2026（DAY-1 に出演）",
    "date": "2026-11-27",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/11852",
    "timeSeconds": null,
    "scene": "3日間のアイドルフェスの1日目に、1階の SGCホール有明で出演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式 SCHEDULE に会場と出演日。セットリストはライブ履歴・セトリ（GIFT 2026）にある",
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE（2026-11-27「GIFT 〜Girls Idol Festival Tokyo〜」）",
        "url": "https://equal-love.jp/schedule/detail/11852",
        "kind": "official"
      },
      {
        "label": "東京ドリームパーク 公式（SGCホール有明 主催者ページ：東京ドリームパーク1階）",
        "url": "https://tdp.tv-asahi.co.jp/organizer/hall/",
        "kind": "facility"
      },
      {
        "label": "WEBザテレビジョン（GIFT のライブレポート）",
        "url": "https://news.yahoo.co.jp/articles/6795a0ad8d17699ea6511ac514adbfe20864b21b",
        "kind": "press"
      }
    ],
    "sceneTitle": "アイドルフェスのステージ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-23",
    "addedIn": "v460"
  },
  {
    "appearanceId": "edion-peace-wing-hiroshima--love-j-league-2026",
    "spotId": "edion-peace-wing-hiroshima",
    "kind": "tv",
    "title": "テレビ朝日「ラブ!!Jリーグ」はじめてのJリーグ",
    "date": "2026-11-27",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna",
      "oba-hana"
    ],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "サッカー初心者向けのコーナー。ホームゲームを観戦し、スタジアムグルメや季節のイベントを楽しむ（12-04 の番外編に続く）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "Ｊリーグ公式の放送告知に内容、クラブ公式 X に会場名。＝LOVE 公式スケジュールで出演を確認",
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE（テレビ朝日「ラブ!!Jリーグ」VTR 出演）",
        "url": "https://equal-love.jp/schedule/detail/12472",
        "kind": "official"
      },
      {
        "label": "Ｊリーグ公式（2026-11-27「ラブ！！Ｊリーグ」#234：新コーナー「はじめてのＪリーグ」に山本杏奈・大場花菜）",
        "url": "https://www.jleague.jp/news/article/35480/",
        "kind": "organizer"
      },
      {
        "label": "Ｊリーグ公式（2026-12-04「ラブ！！Ｊリーグ」#235：番外編）",
        "url": "https://www.jleague.jp/news/article/35532/",
        "kind": "organizer"
      },
      {
        "label": "サンフレッチェ広島 公式 X（「エディオンピースウイング広島に来場いただいた」放送の見逃し配信の案内）",
        "url": "https://x.com/sanfrecce_SFC/status/2127555919357919450",
        "kind": "organizer"
      }
    ],
    "sceneTitle": "スタジアムで観戦",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-23",
    "addedIn": "v460"
  },
  {
    "appearanceId": "nhk-hall--kouhaku-77-2026",
    "spotId": "nhk-hall",
    "kind": "tv",
    "title": "第77回NHK紅白歌合戦（初出場）",
    "date": "2026-12-31",
    "songIds": [
      "tokubechu-shite"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/12572",
    "timeSeconds": null,
    "scene": "初出場で「とくべチュ、して」を歌った（NHKホールからの生放送）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせに出場と披露曲。会場が NHKホールであることは開催決定の報道（2026-09）。放送の当日の報道（モデルプレス 2026-12-31）で、NHKホールで「とくべチュ、して」を披露したことを確認",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 第77回NHK紅白歌合戦に初出場決定・披露曲）",
        "url": "https://equal-love.jp/news/detail/12572",
        "kind": "official"
      },
      {
        "label": "オリコン（第77回紅白の開催決定：会場 NHKホール）",
        "url": "https://www.oricon.co.jp/news/2480676/full/",
        "kind": "press"
      },
      {
        "label": "モデルプレス（2026-12-31：紅白本番 ＝LOVE が初出場で「とくべチュ、して」を披露）",
        "url": "https://mdpr.jp/music/detail/4903814",
        "kind": "press"
      }
    ],
    "sceneTitle": "紅白のステージ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-23",
    "addedIn": "v460"
  },
  {
    "appearanceId": "shibuya-modi--beyond-kyun-pop-2026",
    "spotId": "shibuya-modi",
    "kind": "exhibition",
    "title": "映像作品『STADIUM LIVE「Beyond \"KYUN\"♡」』発売記念 直筆POPパネル展示",
    "date": "2026-12-22",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "HMV&BOOKS SHIBUYAで＝LOVE の直筆POPパネルを展示（2026-12-22〜12-28 の予定）。設置の期間は店により前後することがある",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせに対象店と展示期間",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-16 映像作品の発売記念 CDショップのキャンペーン：直筆POPパネルの展示店）",
        "url": "https://equal-love.jp/news/detail/12550",
        "kind": "official"
      }
    ],
    "sceneTitle": "直筆POPパネルの展示",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-23",
    "addedIn": "v460",
    "endDate": "2026-12-28"
  },
  {
    "appearanceId": "shibuya-tsutaya--beyond-kyun-pop-2026",
    "spotId": "shibuya-tsutaya",
    "kind": "exhibition",
    "title": "映像作品『STADIUM LIVE「Beyond \"KYUN\"♡」』発売記念 直筆POPパネル展示",
    "date": "2026-12-22",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "SHIBUYA TSUTAYAで＝LOVE の直筆POPパネルを展示（2026-12-22〜12-28 の予定）。設置の期間は店により前後することがある",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせに対象店と展示期間",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-16 映像作品の発売記念 CDショップのキャンペーン：直筆POPパネルの展示店）",
        "url": "https://equal-love.jp/news/detail/12550",
        "kind": "official"
      }
    ],
    "sceneTitle": "直筆POPパネルの展示",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-23",
    "addedIn": "v460",
    "endDate": "2026-12-28"
  },
  {
    "appearanceId": "tower-records-shibuya--beyond-kyun-pop-2026",
    "spotId": "tower-records-shibuya",
    "kind": "exhibition",
    "title": "映像作品『STADIUM LIVE「Beyond \"KYUN\"♡」』発売記念 直筆POPパネル展示",
    "date": "2026-12-22",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "タワーレコード渋谷店で＝LOVE の直筆POPパネルを展示（2026-12-22〜12-28 の予定）。設置の期間は店により前後することがある",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせに対象店と展示期間",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-16 映像作品の発売記念 CDショップのキャンペーン：直筆POPパネルの展示店）",
        "url": "https://equal-love.jp/news/detail/12550",
        "kind": "official"
      }
    ],
    "sceneTitle": "直筆POPパネルの展示",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-23",
    "addedIn": "v460",
    "endDate": "2026-12-28"
  },
  {
    "appearanceId": "mitsui-outlet-park-iruma--tokyo-dome-collab-2027",
    "spotId": "mitsui-outlet-park-iruma",
    "kind": "collab",
    "title": "東京ドーム公演 開催記念",
    "date": "2027-01-08",
    "endDate": "2027-01-20",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "東京ドーム公演に合わせたコラボ。この施設ではフォトスポット（大型フォトバナー・ライブ会場風ののぼり）・ノベルティ・館内BGM（2027-01-08〜01-20 の予定）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせと三井ショッピングパークの特設ページに施設名があり、施設のイベントページにこの施設での内容がある。メンバーの来場は書かれていない",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "三井アウトレットパーク 特設ページ（コラボの内容・施設ごとの企画）",
        "url": "https://mitsui-shopping-park.com/mop/special/2612_equal-love/",
        "kind": "company"
      },
      {
        "label": "三井アウトレットパーク 入間 イベントページ（＝LOVE コラボの内容：フォトスポット（大型フォトバナー・ライブ会場風ののぼり）・ノベルティ・館内BGM）",
        "url": "https://mitsui-shopping-park.com/mop/iruma/event/3701752.html",
        "kind": "facility"
      }
    ],
    "sceneTitle": "東京ドーム公演の開催記念コラボ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-23",
    "addedIn": "v461"
  },
  {
    "appearanceId": "mitsui-outlet-park-tama-minami-osawa--tokyo-dome-collab-2027",
    "spotId": "mitsui-outlet-park-tama-minami-osawa",
    "kind": "collab",
    "title": "東京ドーム公演 開催記念",
    "date": "2027-01-08",
    "endDate": "2027-01-20",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "東京ドーム公演に合わせたコラボ。この施設ではフォトスポット（大型フォトバナー・ライブ会場風ののぼり）・ノベルティ・館内BGM（2027-01-08〜01-20 の予定）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせと三井ショッピングパークの特設ページに施設名があり、施設のイベントページにこの施設での内容がある。メンバーの来場は書かれていない",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "三井アウトレットパーク 特設ページ（コラボの内容・施設ごとの企画）",
        "url": "https://mitsui-shopping-park.com/mop/special/2612_equal-love/",
        "kind": "company"
      },
      {
        "label": "三井アウトレットパーク 多摩南大沢 イベントページ（＝LOVE コラボの内容：フォトスポット（大型フォトバナー・ライブ会場風ののぼり）・ノベルティ・館内BGM）",
        "url": "https://mitsui-shopping-park.com/mop/tama/event/3701765.html",
        "kind": "facility"
      }
    ],
    "sceneTitle": "東京ドーム公演の開催記念コラボ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-23",
    "addedIn": "v461"
  },
  {
    "appearanceId": "mitsui-outlet-park-okazaki--tokyo-dome-collab-2027",
    "spotId": "mitsui-outlet-park-okazaki",
    "kind": "collab",
    "title": "東京ドーム公演 開催記念",
    "date": "2027-01-08",
    "endDate": "2027-01-20",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "東京ドーム公演に合わせたコラボ。この施設ではフォトスポット（大型フォトバナー・ライブ会場風ののぼり）・ノベルティ・館内BGM・メンバーのメッセージ動画の放映（2027-01-08〜01-20 の予定）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせと三井ショッピングパークの特設ページに施設名があり、施設のイベントページにこの施設での内容がある。メンバーの来場は書かれていない",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "三井アウトレットパーク 特設ページ（コラボの内容・施設ごとの企画）",
        "url": "https://mitsui-shopping-park.com/mop/special/2612_equal-love/",
        "kind": "company"
      },
      {
        "label": "三井アウトレットパーク 岡崎 イベントページ（＝LOVE コラボの内容：フォトスポット（大型フォトバナー・ライブ会場風ののぼり）・ノベルティ・館内BGM・メンバーのメッセージ動画の放映）",
        "url": "https://mitsui-shopping-park.com/mop/okazaki/event/3701826.html",
        "kind": "facility"
      }
    ],
    "sceneTitle": "東京ドーム公演の開催記念コラボ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-23",
    "addedIn": "v461"
  },
  {
    "appearanceId": "mitsui-outlet-park-shiga-ryuo--tokyo-dome-collab-2027",
    "spotId": "mitsui-outlet-park-shiga-ryuo",
    "kind": "collab",
    "title": "東京ドーム公演 開催記念",
    "date": "2027-01-08",
    "endDate": "2027-01-20",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "東京ドーム公演に合わせたコラボ。この施設ではフォトスポット（大型フォトバナー・ライブ会場風ののぼり）・ノベルティ・館内BGM（2027-01-08〜01-20 の予定）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせと三井ショッピングパークの特設ページに施設名があり、施設のイベントページにこの施設での内容がある。メンバーの来場は書かれていない",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "三井アウトレットパーク 特設ページ（コラボの内容・施設ごとの企画）",
        "url": "https://mitsui-shopping-park.com/mop/special/2612_equal-love/",
        "kind": "company"
      },
      {
        "label": "三井アウトレットパーク 滋賀竜王 イベントページ（＝LOVE コラボの内容：フォトスポット（大型フォトバナー・ライブ会場風ののぼり）・ノベルティ・館内BGM）",
        "url": "https://mitsui-shopping-park.com/mop/shiga/event/3701952.html",
        "kind": "facility"
      }
    ],
    "sceneTitle": "東京ドーム公演の開催記念コラボ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-23",
    "addedIn": "v461"
  },
  {
    "appearanceId": "mitsui-outlet-park-kurashiki--tokyo-dome-collab-2027",
    "spotId": "mitsui-outlet-park-kurashiki",
    "kind": "collab",
    "title": "東京ドーム公演 開催記念",
    "date": "2027-01-08",
    "endDate": "2027-01-20",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "東京ドーム公演に合わせたコラボ。この施設ではフォトスポット（大型フォトバナー・ライブ会場風ののぼり）・ノベルティ・館内BGM・館内装飾（施設のページ。特設ページの館内装飾の一覧には無い）（2027-01-08〜01-20 の予定）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせと三井ショッピングパークの特設ページに施設名があり、施設のイベントページにこの施設での内容がある。メンバーの来場は書かれていない",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "三井アウトレットパーク 特設ページ（コラボの内容・施設ごとの企画）",
        "url": "https://mitsui-shopping-park.com/mop/special/2612_equal-love/",
        "kind": "company"
      },
      {
        "label": "三井アウトレットパーク 倉敷 イベントページ（＝LOVE コラボの内容：フォトスポット（大型フォトバナー・ライブ会場風ののぼり）・ノベルティ・館内BGM・館内装飾（施設のページ。特設ページの館内装飾の一覧には無い））",
        "url": "https://mitsui-shopping-park.com/mop/kurashiki/event/3702075.html",
        "kind": "facility"
      }
    ],
    "sceneTitle": "東京ドーム公演の開催記念コラボ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-23",
    "addedIn": "v461"
  },
  {
    "appearanceId": "stellar-town-omiya--tokyo-dome-collab-2027",
    "spotId": "stellar-town-omiya",
    "kind": "collab",
    "title": "東京ドーム公演 開催記念",
    "date": "2027-01-08",
    "endDate": "2027-01-20",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "東京ドーム公演に合わせたコラボ。この施設ではフォトスポット（大型フォトバナー・ライブ会場風ののぼり）・ノベルティ・館内BGM（2027-01-08〜01-20 の予定）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせと三井ショッピングパークの特設ページに施設名があり、施設のイベントページにこの施設での内容がある。メンバーの来場は書かれていない",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "三井アウトレットパーク 特設ページ（コラボの内容・施設ごとの企画）",
        "url": "https://mitsui-shopping-park.com/mop/special/2612_equal-love/",
        "kind": "company"
      },
      {
        "label": "ステラタウン（大宮） イベントページ（＝LOVE コラボの内容：フォトスポット（大型フォトバナー・ライブ会場風ののぼり）・ノベルティ・館内BGM）",
        "url": "https://www.stellartown.com/stellar/event/3702239.html",
        "kind": "facility"
      }
    ],
    "sceneTitle": "東京ドーム公演の開催記念コラボ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-23",
    "addedIn": "v461"
  },
  {
    "appearanceId": "lovela-bandai--tokyo-dome-collab-2027",
    "spotId": "lovela-bandai",
    "kind": "collab",
    "title": "東京ドーム公演 開催記念",
    "date": "2027-01-08",
    "endDate": "2027-01-20",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "東京ドーム公演に合わせたコラボ。この施設ではフォトスポット（大型フォトバナー・ライブ会場風ののぼり）・ノベルティ・館内BGM・メンバーのメッセージ動画の放映（ノベルティの引き換えはラブラ2 の2階）（2027-01-08〜01-20 の予定）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせと三井ショッピングパークの特設ページに施設名があり、施設のイベントページにこの施設での内容がある。メンバーの来場は書かれていない",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "三井アウトレットパーク 特設ページ（コラボの内容・施設ごとの企画）",
        "url": "https://mitsui-shopping-park.com/mop/special/2612_equal-love/",
        "kind": "company"
      },
      {
        "label": "ラブラ万代・ラブラ2（新潟） イベントページ（＝LOVE コラボの内容：フォトスポット（大型フォトバナー・ライブ会場風ののぼり）・ノベルティ・館内BGM・メンバーのメッセージ動画の放映（ノベルティの引き換えはラブラ2 の2階））",
        "url": "https://mitsui-shopping-park.com/lovela-bandai/event/3702242.html",
        "kind": "facility"
      }
    ],
    "sceneTitle": "東京ドーム公演の開催記念コラボ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-23",
    "addedIn": "v461"
  },
  {
    "appearanceId": "tressa-yokohama--tokyo-dome-collab-2027",
    "spotId": "tressa-yokohama",
    "kind": "collab",
    "title": "東京ドーム公演 開催記念",
    "date": "2027-01-08",
    "endDate": "2027-01-20",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "東京ドーム公演に合わせたコラボ。この施設ではフォトスポット（大型フォトバナー・ライブ会場風ののぼり）・ノベルティ・館内BGM・メンバーのメッセージ動画と過去のライブ映像の特別な動画の放映（2027-01-08〜01-20 の予定）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせと三井ショッピングパークの特設ページに施設名があり、施設のイベントページにこの施設での内容がある。メンバーの来場は書かれていない",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "三井アウトレットパーク 特設ページ（コラボの内容・施設ごとの企画）",
        "url": "https://mitsui-shopping-park.com/mop/special/2612_equal-love/",
        "kind": "company"
      },
      {
        "label": "トレッサ横浜 イベントページ（＝LOVE コラボの内容：フォトスポット（大型フォトバナー・ライブ会場風ののぼり）・ノベルティ・館内BGM・メンバーのメッセージ動画と過去のライブ映像の特別な動画の放映）",
        "url": "https://www.tressa-yokohama.jp/event/item_eventnews.jsp?id=785",
        "kind": "facility"
      }
    ],
    "sceneTitle": "東京ドーム公演の開催記念コラボ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-23",
    "addedIn": "v461"
  },
  {
    "appearanceId": "tokyo-dome-city-collab--tokyo-dome-2027",
    "spotId": "tokyo-dome-city-collab",
    "kind": "collab",
    "title": "東京ドーム公演 開催記念 東京ドームシティ",
    "date": "2027-01-06",
    "endDate": "2027-01-21",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "対象店舗のコラボメニュー（1品ごとにオリジナルコースター）と、セントラルパークの「＝LOVE × WONDER SNOW TREE」（01-18〜01-21）の予定",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせと東京ドームシティの公式ページに期間と内容。メンバーの来場は書かれていない",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-23 東京ドーム公演の開催記念 東京ドームシティコラボ：期間 2027-01-06〜01-21）",
        "url": "https://equal-love.jp/news/detail/12580",
        "kind": "official"
      },
      {
        "label": "東京ドームシティ公式（＝LOVE コラボ：対象店舗のコラボメニュー・WONDER SNOW TREE）",
        "url": "https://www.tokyo-dome.co.jp/event/equal-love2027",
        "kind": "facility"
      }
    ],
    "sceneTitle": "東京ドームシティのコラボ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-23",
    "addedIn": "v461"
  },
  {
    "appearanceId": "united-cinema-aquacity-odaiba--gacha-anime-2027",
    "spotId": "united-cinema-aquacity-odaiba",
    "kind": "event",
    "title": "TVアニメ『ガチャを回して仲間を増やす 最強の美少女軍団を作り上げろ』舞台挨拶付き先行上映会",
    "date": "2027-01-10",
    "songIds": [],
    "memberIds": [
      "noguchi-iori"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/12390",
    "timeSeconds": null,
    "scene": "エステル役の野口衣織が出演する舞台挨拶付きの先行上映会（スクリーン1・1日2回の予定）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式 SCHEDULE に日程・会場・出演",
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE（2027-01-10 TVアニメ『ガチャを回して仲間を増やす 最強の美少女軍団を作り上げろ』キャスト舞台挨拶付き先行上映会：会場・出演 野口衣織）",
        "url": "https://equal-love.jp/schedule/detail/12390",
        "kind": "official"
      }
    ],
    "sceneTitle": "舞台挨拶付きの先行上映会",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-23",
    "addedIn": "v461"
  },
  {
    "appearanceId": "purikura-land-noa-harajuku--harajuku-loke-4-2020",
    "spotId": "purikura-land-noa-harajuku",
    "kind": "youtube",
    "title": "【プリクラ】「せーの！」でプリを撮って何回揃うのか対決！原宿ロケ#4",
    "date": "2020-12-09",
    "songIds": [],
    "memberIds": [
      "otoshima-risa",
      "satake-nonno",
      "noguchi-iori",
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=tKylvEzJIG0",
    "timeSeconds": null,
    "scene": "プリクラを撮って、ポーズが何回そろうか対決する場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "公式の動画の題（「原宿ロケ#4」「プリクラ」）で、原宿のプリクラの店で撮った回だと分かる。店の名前はファンのロケ地ブログ1件による（説明欄・告知に店名は無い）",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（原宿ロケ#4 プリクラ）",
        "url": "https://miruwz7.blog.jp/archives/25143031.html",
        "kind": "fan-blog"
      },
      {
        "label": "イコノイジョイチャンネル（動画）",
        "url": "https://www.youtube.com/watch?v=tKylvEzJIG0",
        "kind": "official"
      }
    ],
    "sceneTitle": "プリクラ対決",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-23",
    "addedIn": "v461"
  },
  {
    "appearanceId": "tokyo-station-granroof--shokori-sanpo-2026",
    "spotId": "tokyo-station-granroof",
    "kind": "youtube",
    "title": "イコノイジョイch「【前髪どこ】暴風雨の中、しょこりさんぽ🚶二人のこといっぱい話しました！！！【東京散歩】」",
    "date": "2026-05-01",
    "songIds": [],
    "memberIds": [
      "takiwaki-shoko",
      "otoshima-risa"
    ],
    "liveId": null,
    "url": "https://www.youtube.com/watch?v=CEES6m9G268",
    "timeSeconds": null,
    "scene": "雨の中の散歩の場面",
    "shotHint": null,
    "status": "fan-probable",
    "evidence": "公式の動画（題に「東京散歩」）。場所の名前はファンのロケ地ブログ1件による（説明欄に場所の名前は無い）",
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（しょこりさんぽ 東京散歩）",
        "url": "https://miruwz7.blog.jp/archives/29975984.html",
        "kind": "fan-blog"
      },
      {
        "label": "瀧脇笙古 公式X（しょこりさんぽ 〜暴風雨散歩編〜の告知）",
        "url": "https://x.com/shoko_takiwaki/status/2050540838946853120",
        "kind": "member"
      }
    ],
    "sceneTitle": "散歩の場面",
    "evidenceKind": "fan-research",
    "addedOn": "2026-12-23",
    "addedIn": "v461"
  },
  {
    "appearanceId": "colorful-town-gifu--tokyo-dome-collab-2027",
    "spotId": "colorful-town-gifu",
    "kind": "collab",
    "title": "東京ドーム公演 開催記念",
    "date": "2027-01-08",
    "endDate": "2027-01-20",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": null,
    "timeSeconds": null,
    "scene": "東京ドーム公演に合わせたコラボ。この施設ではフォトスポット（大型フォトバナー・ライブ会場風ののぼり）・ノベルティ・館内BGM・メンバーのメッセージ動画と過去のライブ映像の特別な動画の放映（2027-01-08〜01-20 の予定）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせと三井ショッピングパークの特設ページに施設名があり、施設のイベントページにこの施設での内容がある。メンバーの来場は書かれていない",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20。カラフルタウン岐阜でも開催）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "三井アウトレットパーク 特設ページ（コラボの内容・施設ごとの企画）",
        "url": "https://mitsui-shopping-park.com/mop/special/2612_equal-love/",
        "kind": "company"
      },
      {
        "label": "カラフルタウン岐阜 イベントページ（＝LOVE コラボの内容：フォトスポット（大型フォトバナー・ライブ会場風ののぼり）・ノベルティ（引き換えは1階 スポーツDEPO前の特設カウンター）・館内BGM・メンバーのメッセージ動画と過去のライブ映像の特別な動画の放映）",
        "url": "https://www.colorfultown.jp/eventnews/detail/261218.html",
        "kind": "facility"
      }
    ],
    "sceneTitle": "東京ドーム公演の開催記念コラボ",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-25",
    "addedIn": "v465"
  },
  {
    "appearanceId": "tohocinemas-hibiya--osomatsusan-butai-aisatsu-2026",
    "spotId": "tohocinemas-hibiya",
    "kind": "event",
    "title": "映画『おそ松さん 人類クズ化計画!!!!!?』初日舞台挨拶＆全国同時生中継",
    "date": "2026-06-12",
    "songIds": [],
    "memberIds": [
      "noguchi-iori"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/11546",
    "timeSeconds": null,
    "scene": "橋本にゃー役で出演した野口衣織が、16:50 の上映回の前に登壇（スクリーン12）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュール・お知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/11546、2026-06-12：会場 TOHOシネマズ日比谷 スクリーン12・登壇者 野口衣織）",
        "url": "https://equal-love.jp/schedule/detail/11546",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式X（2026-06-12 当日の告知）",
        "url": "https://x.com/Equal_LOVE_12/status/2065254006490820737",
        "kind": "official"
      }
    ],
    "sceneTitle": "初日舞台挨拶",
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://x.com/Equal_LOVE_12/status/2065254006490820737",
      "author": "＝LOVE 公式X",
      "postedAt": "2026-06-12",
      "platform": "x",
      "accessible": true
    },
    "addedOn": "2026-12-27",
    "addedIn": "v470"
  },
  {
    "appearanceId": "ginza-base-granbell--gobou-fes-2025",
    "spotId": "ginza-base-granbell",
    "kind": "event",
    "title": "GOBOU FES. 2025 -吉田尚記 50th Anniversary-",
    "date": "2025-12-14",
    "songIds": [],
    "memberIds": [
      "noguchi-iori"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/10384",
    "timeSeconds": null,
    "scene": "吉田尚記さんの 50 歳の記念イベントに野口衣織が出演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュール・お知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/10384、2025-12-14：会場 銀座 BASE GRANBELL・出演 野口衣織）",
        "url": "https://equal-love.jp/schedule/detail/10384",
        "kind": "official"
      }
    ],
    "sceneTitle": "GOBOU FES. 2025 に出演",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-27",
    "addedIn": "v470"
  },
  {
    "appearanceId": "emiterrace-tokorozawa--kamepa-koukai-2025",
    "spotId": "emiterrace-tokorozawa",
    "kind": "event",
    "title": "FM NACK5「カメレオンパーティー」公開収録",
    "date": "2025-04-29",
    "songIds": [],
    "memberIds": [
      "oba-hana"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/9820",
    "timeSeconds": null,
    "scene": "2F の TOKOROZAWA e-CUBE での公開収録（観覧無料・整理券の抽選）に大場花菜が出演。放送は 2025-05-04",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュール・お知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/9820、2025-04-29：会場 エミテラス所沢 2F TOKOROZAWA e-CUBE・出演 大場花菜）",
        "url": "https://equal-love.jp/schedule/detail/9820",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式X（2025-04-29 当日の告知）",
        "url": "https://x.com/Equal_LOVE_12/status/1916990815081029957",
        "kind": "official"
      }
    ],
    "sceneTitle": "ラジオの公開収録",
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://x.com/Equal_LOVE_12/status/1916990815081029957",
      "author": "＝LOVE 公式X",
      "postedAt": "2025-04-29",
      "platform": "x",
      "accessible": true
    },
    "addedOn": "2026-12-27",
    "addedIn": "v470"
  },
  {
    "appearanceId": "kitazawa-town-hall--takagi-yutaka-yakyu-kaigi-2025",
    "spotId": "kitazawa-town-hall",
    "kind": "event",
    "title": "高木豊のプロ野球大会議2025 セ・リーグ編",
    "date": "2025-05-29",
    "songIds": [],
    "memberIds": [
      "takiwaki-shoko"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/9913",
    "timeSeconds": null,
    "scene": "プロ野球のトークイベントに瀧脇笙古が出演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュール・お知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/9913、2025-05-29：会場 北沢タウンホール・出演 瀧脇笙古）",
        "url": "https://equal-love.jp/schedule/detail/9913",
        "kind": "official"
      }
    ],
    "sceneTitle": "野球のトークイベント",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-27",
    "addedIn": "v470"
  },
  {
    "appearanceId": "suntory-hall--roudokugeki-2024-07",
    "spotId": "suntory-hall",
    "kind": "event",
    "title": "朗読劇「THE MOST DISTANT DAY FROM YOU」",
    "date": "2024-07-09",
    "songIds": [],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/8409",
    "timeSeconds": null,
    "scene": "ブルーローズ（小ホール）での朗読劇に諸橋沙夏が出演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュール・お知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/8409、2024-07-09：会場 サントリーホール ブルーローズ（小ホール）・出演 諸橋沙夏）",
        "url": "https://equal-love.jp/schedule/detail/8409",
        "kind": "official"
      }
    ],
    "sceneTitle": "朗読劇に出演",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-27",
    "addedIn": "v470"
  },
  {
    "appearanceId": "theater-alpha-tokyo--roudokugeki-2024-11",
    "spotId": "theater-alpha-tokyo",
    "kind": "event",
    "title": "朗読劇「刻め！秒針よりも速く！！」（ゲスト出演）",
    "date": "2024-11-30",
    "songIds": [],
    "memberIds": [
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/9110",
    "timeSeconds": null,
    "scene": "朗読劇に諸橋沙夏がゲスト出演（12:00 開演の回）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュール・お知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/9110、2024-11-30：会場 シアター・アルファ東京・ゲスト出演 諸橋沙夏）",
        "url": "https://equal-love.jp/schedule/detail/9110",
        "kind": "official"
      }
    ],
    "sceneTitle": "朗読劇にゲスト出演",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-27",
    "addedIn": "v470"
  },
  {
    "appearanceId": "nagoya-fukiage-hall--release-event-2024-07",
    "spotId": "nagoya-fukiage-hall",
    "kind": "event",
    "title": "17thシングル「絶対アイドル辞めないで」スペシャルリリースイベント（名古屋・グループお見送り会）",
    "date": "2024-07-18",
    "songIds": [],
    "memberIds": [
      "saito-kiara",
      "takamatsu-hitomi",
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/8639",
    "timeSeconds": null,
    "scene": "第1ファッション展示場でのグループお見送り会（参加 齋藤樹愛羅・髙松瞳・諸橋沙夏）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュール・お知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/8639、2024-07-18：名古屋市中小企業振興会館 吹上ホール 第1ファッション展示場・参加 齋藤樹愛羅／髙松瞳／諸橋沙夏）",
        "url": "https://equal-love.jp/schedule/detail/8639",
        "kind": "official"
      }
    ],
    "sceneTitle": "リリースイベント",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-27",
    "addedIn": "v470"
  },
  {
    "appearanceId": "yunika-vision--eight-anniv-final-feature-2026",
    "spotId": "yunika-vision",
    "kind": "exhibition",
    "title": "＝LOVE 特集の放映（8周年ツアー FINAL in 横浜スタジアムの映像商品の発売記念）",
    "date": "2026-10-14",
    "endDate": "2026-10-20",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/12259",
    "timeSeconds": null,
    "scene": "LIVE 映像3曲（劇薬中毒・とくべチュ、して・絶対アイドル辞めないで）をフルで放映（1日7回・各約13分）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュール・お知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（news/detail/12259、2026-10-13：放映場所 西武新宿駅前 ユニカビジョン・期間 2026-10-14〜10-20）",
        "url": "https://equal-love.jp/news/detail/12259",
        "kind": "official"
      }
    ],
    "sceneTitle": "街頭ビジョンでの特集",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-27",
    "addedIn": "v470"
  },
  {
    "appearanceId": "cool-japan-park-osaka-tt-hall--plus-live-2025-03",
    "spotId": "cool-japan-park-osaka-tt-hall",
    "kind": "event",
    "title": "『＋LIVE ～＝LOVE＆芸人ゲームバトル～』",
    "date": "2025-03-21",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "oba-hana",
      "saito-kiara",
      "takamatsu-hitomi",
      "noguchi-iori",
      "morohashi-sana"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/9575",
    "timeSeconds": null,
    "scene": "芸人さんとのゲームバトルのイベントに6人が出演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュール・お知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/9575、2025-03-21：会場 COOL JAPAN PARK OSAKA TT ホール・出演6人）",
        "url": "https://equal-love.jp/schedule/detail/9575",
        "kind": "official"
      }
    ],
    "sceneTitle": "＝LOVE と芸人のゲームバトル",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-27",
    "addedIn": "v470"
  },
  {
    "appearanceId": "cool-japan-park-osaka-tt-hall--plus-live2-2025-08",
    "spotId": "cool-japan-park-osaka-tt-hall",
    "kind": "event",
    "title": "『＋LIVE2 ～＝LOVE＆芸人 MUSIC DAY～』（真夏のラフフェスin森ノ宮2025）",
    "date": "2025-08-13",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "saito-kiara",
      "sasaki-maika",
      "takamatsu-hitomi",
      "noguchi-iori",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/10029",
    "timeSeconds": null,
    "scene": "「真夏のラフフェスin森ノ宮2025」の中の公演に6人が出演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュール・お知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/10029、2025-08-13：会場 COOL JAPAN PARK OSAKA TTホール・出演6人）",
        "url": "https://equal-love.jp/schedule/detail/10029",
        "kind": "official"
      }
    ],
    "sceneTitle": "＝LOVE と芸人の MUSIC DAY",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-27",
    "addedIn": "v470"
  },
  {
    "appearanceId": "zendentsu-hall--matte-muri-fes-2026",
    "spotId": "zendentsu-hall",
    "kind": "event",
    "title": "「まって、ムリ！Fes」公開収録 Vol.3",
    "date": "2026-01-07",
    "songIds": [],
    "memberIds": [
      "noguchi-iori"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/10876",
    "timeSeconds": null,
    "scene": "公開収録 Vol.3（2回公演）に野口衣織が出演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュール・お知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/10876、2026-01-07：会場 全電通ホール・出演 野口衣織）",
        "url": "https://equal-love.jp/schedule/detail/10876",
        "kind": "official"
      }
    ],
    "sceneTitle": "公開収録 Vol.3",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-27",
    "addedIn": "v470"
  },
  {
    "appearanceId": "united-cinema-aquacity-odaiba--yuukawa-senkou-2026",
    "spotId": "united-cinema-aquacity-odaiba",
    "kind": "event",
    "title": "TVアニメ「勇者パーティーにかわいい子がいたので、告白してみた。」キャスト舞台挨拶付き先行上映会",
    "date": "2026-01-12",
    "songIds": [],
    "memberIds": [
      "noguchi-iori"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/10883",
    "timeSeconds": null,
    "scene": "スクリーン1 での先行上映会（2回）に野口衣織が登壇",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュール・お知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/10883、2026-01-12：会場 ユナイテッド・シネマアクアシティお台場 スクリーン1・登壇者 野口衣織）",
        "url": "https://equal-love.jp/schedule/detail/10883",
        "kind": "official"
      }
    ],
    "sceneTitle": "アニメの先行上映会",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-27",
    "addedIn": "v470"
  },
  {
    "appearanceId": "kyocera-dome-osaka--kankore-2025aw",
    "spotId": "kyocera-dome-osaka",
    "kind": "event",
    "title": "KANSAI COLLECTION 2025 AUTUMN & WINTER",
    "date": "2025-08-06",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "saito-kiara"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/9952",
    "timeSeconds": null,
    "scene": "ファッションイベントに大谷映美里・齋藤樹愛羅が出演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュール・お知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/9952、2025-08-06：会場 京セラドーム大阪・出演 大谷映美里、齋藤樹愛羅）",
        "url": "https://equal-love.jp/schedule/detail/9952",
        "kind": "official"
      },
      {
        "label": "齋藤樹愛羅 公式X（2025-08-06 当日の出演の報告）",
        "url": "https://x.com/saitou_kiara/status/1952924390405845279",
        "kind": "member"
      }
    ],
    "sceneTitle": "関西コレクション 2025 A/W",
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://x.com/saitou_kiara/status/1952924390405845279",
      "author": "齋藤樹愛羅 公式X",
      "postedAt": "2025-08-06",
      "platform": "x",
      "accessible": true
    },
    "addedOn": "2026-12-27",
    "addedIn": "v470"
  },
  {
    "appearanceId": "k-arena-yokohama--cdtv-haru-2026",
    "spotId": "k-arena-yokohama",
    "kind": "live",
    "title": "CDTVライブ！ライブ！春の大感謝祭2026（出演）",
    "date": "2026-03-07",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/11021",
    "timeSeconds": null,
    "scene": "音楽番組のイベントに＝LOVE が出演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュール・お知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/11021、2026-03-07：会場 Kアリーナ横浜）",
        "url": "https://equal-love.jp/schedule/detail/11021",
        "kind": "official"
      },
      {
        "label": "諸橋沙夏 公式X（2026-03-07：Kアリーナでの春の大感謝祭のお礼）",
        "url": "https://x.com/morohashi_sana/status/2030268013484888435",
        "kind": "member"
      }
    ],
    "sceneTitle": "CDTV 春の大感謝祭",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-27",
    "addedIn": "v470"
  },
  {
    "appearanceId": "k-arena-yokohama--beat-ax-summer-2026",
    "spotId": "k-arena-yokohama",
    "kind": "live",
    "title": "BEAT AX -SUMMER EDITION 2026-（出演）",
    "date": "2026-07-12",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/11505",
    "timeSeconds": null,
    "scene": "音楽イベントに＝LOVE が出演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュール・お知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/11505、2026-07-12：会場 Kアリーナ横浜）",
        "url": "https://equal-love.jp/schedule/detail/11505",
        "kind": "official"
      }
    ],
    "sceneTitle": "BEAT AX",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-27",
    "addedIn": "v470"
  },
  {
    "appearanceId": "nippon-budokan--momoiro-utagassen-2024",
    "spotId": "nippon-budokan",
    "kind": "live",
    "title": "第8回 ももいろ歌合戦 ～愛の大晦日～（出演）",
    "date": "2024-12-31",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/9416",
    "timeSeconds": null,
    "scene": "大晦日の歌のイベントに＝LOVE が出演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュール・お知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/9416、2024-12-31：会場 日本武道館）",
        "url": "https://equal-love.jp/schedule/detail/9416",
        "kind": "official"
      }
    ],
    "sceneTitle": "ももいろ歌合戦",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-27",
    "addedIn": "v470"
  },
  {
    "appearanceId": "makuhari-event-hall--girlsaward-2025aw",
    "spotId": "makuhari-event-hall",
    "kind": "event",
    "title": "Rakuten GirlsAward 2025 AUTUMN/WINTER（幕張メッセ 国際展示場 9〜11ホール）",
    "date": "2025-10-18",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "otoshima-risa",
      "saito-kiara"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/10330",
    "timeSeconds": null,
    "scene": "ファッションイベントに大谷映美里・音嶋莉沙・齋藤樹愛羅が出演。会場は同じ幕張メッセの国際展示場 9〜11ホール（イベントホールではない）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュール・お知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/10330、2025-10-18：会場 幕張メッセ 9-11ホール・出演 大谷映美里、音嶋莉沙、齋藤樹愛羅）",
        "url": "https://equal-love.jp/schedule/detail/10330",
        "kind": "official"
      }
    ],
    "sceneTitle": "ガールズアワード 2025 A/W",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-27",
    "addedIn": "v470"
  },
  {
    "appearanceId": "pacifico-yokohama-national-convention-hall--music-verse-fes-2024",
    "spotId": "pacifico-yokohama-national-convention-hall",
    "kind": "live",
    "title": "MUSIC VERSE Fes.（日本テレビ「MUSIC VERSE」1周年記念）",
    "date": "2024-06-09",
    "songIds": [],
    "memberIds": [
      "noguchi-iori"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/8412",
    "timeSeconds": null,
    "scene": "野口衣織が MC の番組の1周年の記念イベントに、野口衣織と＝LOVE が出演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュール・お知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/8412、2024-06-09：会場 パシフィコ横浜 国立大ホール・出演 野口衣織、＝LOVE）",
        "url": "https://equal-love.jp/schedule/detail/8412",
        "kind": "official"
      }
    ],
    "sceneTitle": "MUSIC VERSE Fes.",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-27",
    "addedIn": "v470"
  },
  {
    "appearanceId": "lala-arena-tokyo-bay--sasuke-idol-2025",
    "spotId": "lala-arena-tokyo-bay",
    "kind": "event",
    "title": "SASUKE アイドル予選会2025―出場権争奪バトル―",
    "date": "2025-08-13",
    "songIds": [],
    "memberIds": [
      "takiwaki-shoko",
      "oba-hana"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/10070",
    "timeSeconds": null,
    "scene": "瀧脇笙古が出場し、大場花菜が応援メンバーとして出演",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュール・お知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/10070、2025-08-13：会場 LaLa arena TOKYO BAY・出演 瀧脇笙古／応援 大場花菜）",
        "url": "https://equal-love.jp/schedule/detail/10070",
        "kind": "official"
      }
    ],
    "sceneTitle": "SASUKE アイドル予選会",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-27",
    "addedIn": "v470"
  },
  {
    "appearanceId": "japan-national-stadium--stanaka-menu-2026",
    "spotId": "japan-national-stadium",
    "kind": "collab",
    "title": "STADIUM LIVE「Beyond \"KYUN\"♡」開催記念 スーベニアミニタオル付き限定メニュー",
    "date": "2026-06-20",
    "endDate": "2026-06-21",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/news/detail/11614",
    "timeSeconds": null,
    "scene": "スタジアムの場内飲食（スタナカ）の対象店舗で、対象メニューにミニタオルを付けて販売（各店舗1日100人まで。終わった企画）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュール・お知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（news/detail/11614、2026-06-19：販売場所 スタナカ〈MUFGスタジアム場内飲食〉の対象店舗・6/20・6/21）",
        "url": "https://equal-love.jp/news/detail/11614",
        "kind": "official"
      }
    ],
    "sceneTitle": "スタジアムの限定メニュー",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-27",
    "addedIn": "v470"
  },
  {
    "appearanceId": "saitama-super-arena--release-event-2026-02",
    "spotId": "saitama-super-arena",
    "kind": "event",
    "title": "20thシングル『劇薬中毒』発売記念スペシャルリリースイベント（展示ホール）",
    "date": "2026-02-25",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/11112",
    "timeSeconds": null,
    "scene": "展示ホールでのリリースイベント",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュール・お知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/11112、2026-02-25：会場 さいたまスーパーアリーナ 展示ホール）",
        "url": "https://equal-love.jp/schedule/detail/11112",
        "kind": "official"
      }
    ],
    "sceneTitle": "リリースイベント",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-27",
    "addedIn": "v470"
  },
  {
    "appearanceId": "matsushita-imp-hall--release-event-2026-08",
    "spotId": "matsushita-imp-hall",
    "kind": "event",
    "title": "21stシングル『恋、はじめました。』発売記念スペシャルリリースイベント（大阪）",
    "date": "2026-08-02",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/11708",
    "timeSeconds": null,
    "scene": "大阪でのリリースイベント",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュール・お知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/11708、2026-08-02：会場 松下IMPホール）",
        "url": "https://equal-love.jp/schedule/detail/11708",
        "kind": "official"
      }
    ],
    "sceneTitle": "リリースイベント",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-27",
    "addedIn": "v470"
  },
  {
    "appearanceId": "lalaport-nagoya-minato-aquls--release-event-2026-08",
    "spotId": "lalaport-nagoya-minato-aquls",
    "kind": "event",
    "title": "21stシングル『恋、はじめました。』発売記念スペシャルリリースイベント（名古屋）",
    "date": "2026-08-15",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/11709",
    "timeSeconds": null,
    "scene": "1F センターコートでのリリースイベント",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュール・お知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/11709、2026-08-15：会場 ららぽーと名古屋みなとアクルス 1F センターコート）",
        "url": "https://equal-love.jp/schedule/detail/11709",
        "kind": "official"
      }
    ],
    "sceneTitle": "リリースイベント",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-27",
    "addedIn": "v470"
  },
  {
    "appearanceId": "sumida-sangyo-kaikan--release-event-2026-08",
    "spotId": "sumida-sangyo-kaikan",
    "kind": "event",
    "title": "21stシングル『恋、はじめました。』発売記念スペシャルリリースイベント（東京）",
    "date": "2026-08-16",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/11706",
    "timeSeconds": null,
    "scene": "サンライズホールでのリリースイベント",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュール・お知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/11706、2026-08-16：会場 すみだ産業会館 サンライズホール）",
        "url": "https://equal-love.jp/schedule/detail/11706",
        "kind": "official"
      }
    ],
    "sceneTitle": "リリースイベント",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-27",
    "addedIn": "v470"
  },
  {
    "appearanceId": "shinagawa-the-grand-hall--release-event-2026-08",
    "spotId": "shinagawa-the-grand-hall",
    "kind": "event",
    "title": "21stシングル『恋、はじめました。』発売記念スペシャルリリースイベント（品川）",
    "date": "2026-08-25",
    "songIds": [],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/11710",
    "timeSeconds": null,
    "scene": "発売日前日のリリースイベント",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュール・お知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/11710、2026-08-25：会場 品川ザ・グランドホール）",
        "url": "https://equal-love.jp/schedule/detail/11710",
        "kind": "official"
      }
    ],
    "sceneTitle": "リリースイベント",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-27",
    "addedIn": "v470"
  },
  {
    "appearanceId": "mazda-stadium--yamamoto-carp-ouen-2026-08",
    "spotId": "mazda-stadium",
    "kind": "sns",
    "title": "山本杏奈 公式X（2日間マツダスタジアムでカープを応援した報告）",
    "date": "2026-08-16",
    "songIds": [],
    "memberIds": [
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://x.com/yamamoto_anna_/status/2088970460054888584",
    "timeSeconds": null,
    "scene": "カープの試合を2日間観戦した報告の投稿（観戦した日にちは書かれていない。日付は投稿の日）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "本人の公式Xの投稿（公式の埋め込み用ページ publish.x.com で開けた）で、マツダスタジアムでカープを応援したことを確認。本文・写真は写していない",
    "sources": [
      {
        "label": "山本杏奈 公式X（2026-08-16）",
        "url": "https://x.com/yamamoto_anna_/status/2088970460054888584",
        "kind": "member"
      }
    ],
    "sceneTitle": "カープの応援",
    "evidenceKind": "member-post",
    "post": {
      "url": "https://x.com/yamamoto_anna_/status/2088970460054888584",
      "author": "山本杏奈 公式X",
      "postedAt": "2026-08-16",
      "platform": "x",
      "accessible": true
    },
    "addedOn": "2026-12-27",
    "addedIn": "v470"
  },
  {
    "appearanceId": "nhk-osaka-hall--utacon-2025-08",
    "spotId": "nhk-osaka-hall",
    "kind": "tv",
    "title": "NHK「うたコン」生放送（＝LOVE 初出演）",
    "date": "2025-08-26",
    "songIds": [
      "tokubechu-shite"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/10240",
    "timeSeconds": null,
    "scene": "NHK大阪ホールからの生放送に＝LOVE が初めて出演し「とくべチュ、して」を披露",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュールに出演、NHK大阪放送局の公式Xに「NHK大阪ホールから生放送」と出演者（=LOVE）。大谷映美里の公式Xにも会場名",
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/10240、2025-08-26：NHK「うたコン」※＝LOVE）",
        "url": "https://equal-love.jp/schedule/detail/10240",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式 NEWS（news/detail/10239：うたコンへの出演のお知らせ）",
        "url": "https://equal-love.jp/news/detail/10239",
        "kind": "official"
      },
      {
        "label": "NHK大阪放送局 公式X（2025-08-26：NHK大阪ホールから生放送中・出演 =LOVE ほか）",
        "url": "https://x.com/nhk_osaka_JOBK/status/1960297469369298969",
        "kind": "tv"
      },
      {
        "label": "大谷映美里 公式X（2025-08-26：「うたコン 生放送 in NHK大阪ホール」のお礼）",
        "url": "https://x.com/otani_emiri/status/1960320655821607054",
        "kind": "member"
      }
    ],
    "sceneTitle": "うたコン 初出演",
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://x.com/nhk_osaka_JOBK/status/1960297469369298969",
      "author": "NHK大阪放送局 公式X",
      "postedAt": "2025-08-26",
      "platform": "x",
      "accessible": true
    },
    "addedOn": "2026-12-28",
    "addedIn": "v471"
  },
  {
    "appearanceId": "shiba-park--tokyo-christmas-market-2025-opening",
    "spotId": "shiba-park",
    "kind": "event",
    "title": "東京クリスマスマーケット 2025 in 芝公園（御成門駅前広場）オープニングセレモニー（点灯式・トークショー）",
    "date": "2025-12-05",
    "songIds": [],
    "memberIds": [
      "otani-emiri"
    ],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/10905",
    "timeSeconds": null,
    "scene": "会場の中央の大きなクリスマスピラミッドの前での点灯式と、そのあとのミニトークショーに大谷映美里が特別ゲストとして出演（16:30〜17:15ごろ）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュール・お知らせで会場と日付を確認",
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/10905、2025-12-05：会場 東京クリスマスマーケット 2025 in 芝公園〈御成門駅前広場〉・出演 大谷映美里）",
        "url": "https://equal-love.jp/schedule/detail/10905",
        "kind": "official"
      },
      {
        "label": "東京クリスマスマーケット 公式（news_848：12月5日 芝公園会場の初日の点灯式に大谷映美里さんが登場）",
        "url": "https://tokyochristmas.net/news_848/",
        "kind": "organizer"
      },
      {
        "label": "大谷映美里 公式X（2025-12-05：点灯式とトークショーのお礼）",
        "url": "https://x.com/otani_emiri/status/1996897627015991387",
        "kind": "member"
      },
      {
        "label": "大谷映美里 公式X（2025-11-12：出演の告知。会場は芝公園の方）",
        "url": "https://x.com/otani_emiri/status/1988552263607243060",
        "kind": "member"
      }
    ],
    "sceneTitle": "クリスマスマーケットの点灯式",
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://x.com/otani_emiri/status/1996897627015991387",
      "author": "大谷映美里 公式X",
      "postedAt": "2025-12-05",
      "platform": "x",
      "accessible": true
    },
    "addedOn": "2026-12-28",
    "addedIn": "v471"
  },
  {
    "appearanceId": "tokyo-dome-city-collab--snow-dome-city-lighting-2026",
    "spotId": "tokyo-dome-city-collab",
    "kind": "event",
    "title": "東京ドームシティ ウィンターイルミネーション『TOKYO SNOW DOME CITY』点灯式",
    "date": "2026-11-19",
    "songIds": [],
    "memberIds": [
      "otani-emiri",
      "yamamoto-anna"
    ],
    "liveId": null,
    "url": "https://prtimes.jp/main/html/rd/p/000000526.000077656.html",
    "timeSeconds": null,
    "scene": "セントラルパーク芝生広場で、シナモロールと3人でカウントダウンをして高さ約15mのツリーを点灯（イルミネーションは 2027年2月28日まで）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "東京ドームシティの運営会社（株式会社東京ドーム）の発表と報道で、点灯式の日・場所・登壇者を確認（＝LOVE 公式スケジュールには載っていない）",
    "sources": [
      {
        "label": "株式会社東京ドームのイベントレポート（PR TIMES、2026-11-20：11月19日の点灯式に大谷映美里・山本杏奈が登壇）",
        "url": "https://prtimes.jp/main/html/rd/p/000000526.000077656.html",
        "kind": "company"
      },
      {
        "label": "ORICON NEWS（2026-11-19：東京ドームシティのイルミネーション点灯式に登場）",
        "url": "https://www.oricon.co.jp/news/2493512/full/",
        "kind": "press"
      }
    ],
    "sceneTitle": "イルミネーションの点灯式",
    "evidenceKind": "official-statement",
    "addedOn": "2026-12-28",
    "addedIn": "v471"
  },
  {
    "appearanceId": "boat-race-hamanako--takamatsu-voice-2025",
    "spotId": "boat-race-hamanako",
    "kind": "collab",
    "title": "髙松瞳ボイス機の設置（舟券の購入時・的中券の払い戻し時の音声）",
    "date": "2025-08-06",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": "https://x.com/takamatsuhitomi/status/1951636251377082767",
    "timeSeconds": null,
    "scene": "舟券を買うときと、的中券を払い戻すときの機械の音声を髙松瞳が担当（8月6日から3か月の期間限定。終わった企画）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "本人の公式Xの投稿（公式の埋め込み用ページ publish.x.com で開けた）で、設置の場所・始まりの日・期間を確認。終わりの日は書かれていない（3か月間）",
    "sources": [
      {
        "label": "髙松瞳 公式X（2025-08-02：ボートレース浜名湖に髙松瞳ボイス機が設置される・8/6 から3か月間）",
        "url": "https://x.com/takamatsuhitomi/status/1951636251377082767",
        "kind": "member"
      }
    ],
    "sceneTitle": "髙松瞳ボイス機",
    "evidenceKind": "member-post",
    "post": {
      "url": "https://x.com/takamatsuhitomi/status/1951636251377082767",
      "author": "髙松瞳 公式X",
      "postedAt": "2025-08-02",
      "platform": "x",
      "accessible": true
    },
    "addedOn": "2026-12-28",
    "addedIn": "v471"
  },
  {
    "appearanceId": "boat-race-hamanako--takamatsu-panel-2025-01",
    "spotId": "boat-race-hamanako",
    "kind": "exhibition",
    "title": "レディース戦盛り上げ大使 髙松瞳の等身大パネル（6号艇の版）",
    "date": "2025-01-19",
    "endDate": "2025-02-14",
    "songIds": [],
    "memberIds": [
      "takamatsu-hitomi"
    ],
    "liveId": null,
    "url": "https://x.com/hamanakoswacky/status/1880782228914839861",
    "timeSeconds": null,
    "scene": "施設に置かれた髙松瞳の等身大パネルを6号艇の版に変えた（2月14日まで設置。終わった展示）",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "ボートレース浜名湖の公式キャラクターの X（公式の埋め込み用ページで投稿者を確認）に、設置の日と終わりの日",
    "sources": [
      {
        "label": "スワッキー【ボートレース浜名湖公式】X（2025-01-19：等身大パネルを6号艇の版に変更・2/14 まで設置予定）",
        "url": "https://x.com/hamanakoswacky/status/1880782228914839861",
        "kind": "facility"
      }
    ],
    "sceneTitle": "等身大パネル",
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://x.com/hamanakoswacky/status/1880782228914839861",
      "author": "スワッキー【ボートレース浜名湖公式】X",
      "postedAt": "2025-01-19",
      "platform": "x",
      "accessible": true
    },
    "addedOn": "2026-12-28",
    "addedIn": "v471"
  },
  {
    "appearanceId": "new-national-theatre-tokyo--record-awards-67-2025",
    "spotId": "new-national-theatre-tokyo",
    "kind": "tv",
    "title": "TBS「第67回 輝く！日本レコード大賞」（作詩賞「とくべチュ、して」）",
    "date": "2025-12-30",
    "songIds": [
      "tokubechu-shite"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/11004",
    "timeSeconds": null,
    "scene": "指原莉乃の作詩賞の受賞曲「とくべチュ、して」を、新国立劇場からの生放送で披露",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュールに出演。会場（東京・新国立劇場）と披露曲は報道。＝LOVE 公式Xの当日の投稿（公式の埋め込み用ページで投稿者と日付を確認）",
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/11004、2025-12-30：TBS系「第67回 輝く！日本レコード大賞」※＝LOVE）",
        "url": "https://equal-love.jp/schedule/detail/11004",
        "kind": "official"
      },
      {
        "label": "マイナビニュース（2025-12-31：12月30日に東京・新国立劇場で行われた第67回日本レコード大賞で作詩賞・＝LOVE のパフォーマンス）",
        "url": "https://news.mynavi.jp/article/20251231-3898793/",
        "kind": "press"
      },
      {
        "label": "ORICON NEWS（2025-12-30：レコ大 作詞賞の指原莉乃が＝LOVE のステージを見守る）",
        "url": "https://www.oricon.co.jp/news/2428277/full/",
        "kind": "press"
      }
    ],
    "sceneTitle": "レコード大賞（作詩賞）",
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://x.com/Equal_LOVE_12/status/2005940633933078985",
      "author": "＝LOVE 公式X",
      "postedAt": "2025-12-30",
      "platform": "x",
      "accessible": true
    },
    "addedOn": "2027-01-01",
    "addedIn": "v473"
  },
  {
    "appearanceId": "new-national-theatre-tokyo--record-awards-68-2026",
    "spotId": "new-national-theatre-tokyo",
    "kind": "tv",
    "title": "TBS「第68回 輝く！日本レコード大賞」（優秀作品賞「恋、はじめました。」）",
    "date": "2026-12-30",
    "songIds": [
      "koi-hajimemashita"
    ],
    "memberIds": [],
    "liveId": null,
    "url": "https://equal-love.jp/schedule/detail/12540",
    "timeSeconds": null,
    "scene": "優秀作品賞を受けた「恋、はじめました。」を、新国立劇場からの生放送で披露",
    "shotHint": null,
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュールに出演。会場（東京・新国立劇場）と披露曲は報道。＝LOVE 公式Xに優秀作品賞の曲を披露したという当日の投稿（公式の埋め込み用ページで投稿者と日付を確認）",
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/12540、2026-12-30：TBS系「第68回 輝く！日本レコード大賞」※＝LOVE）",
        "url": "https://equal-love.jp/schedule/detail/12540",
        "kind": "official"
      },
      {
        "label": "モデルプレス（2026-12-30：第68回輝く！日本レコード大賞が東京・新国立劇場で開幕・出演者と歌唱曲）",
        "url": "https://mdpr.jp/music/detail/4903227",
        "kind": "press"
      },
      {
        "label": "モデルプレス（2026-12-30：＝LOVE のレコード大賞のパフォーマンス）",
        "url": "https://mdpr.jp/music/detail/4902557",
        "kind": "press"
      },
      {
        "label": "山本杏奈 公式X（2026-12-30：レコード大賞の日の投稿）",
        "url": "https://x.com/yamamoto_anna_/status/2138173739993084307",
        "kind": "member"
      },
      {
        "label": "瀧脇笙古 公式X（2026-12-30：レコード大賞の日の投稿）",
        "url": "https://x.com/shoko_takiwaki/status/2138179983508160527",
        "kind": "member"
      }
    ],
    "sceneTitle": "レコード大賞（優秀作品賞）",
    "evidenceKind": "official-statement",
    "post": {
      "url": "https://x.com/Equal_LOVE_12/status/2138261105919361167",
      "author": "＝LOVE 公式X",
      "postedAt": "2026-12-30",
      "platform": "x",
      "accessible": true
    },
    "addedOn": "2027-01-01",
    "addedIn": "v473"
  }
];
