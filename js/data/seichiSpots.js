// 聖地巡礼モードの「場所（スポット）」のデータ。
// 【このファイルは tools/seichi/import-research.mjs が作る。手で直さない】
//   元：調査担当のデータ（C:\EqualLove-seichi-research\data\seichiSpots.js。調査の記録・情報源・未確認の候補は同じフォルダの RESEARCH_LOG.md）
//   直すときは調査のデータを直し、node tools/seichi/import-research.mjs で作り直す（検証 js/seichiSchema.js を通らなければ書き出さない）
// データの形・決まった値の意味は js/seichiSchema.js、作品の中の登場は js/data/seichiAppearances.js。
//
// 【変換でしたこと】未確認（C：unverified）のスポット 5 件と、その登場・未確認の登場（合わせて 7 件）を入れていない
//   （内部の調査候補。地図・一覧に出さないだけでなく、公開するファイルにも入れない）。ほかの項目は1つも落とさずにそのまま写した。
// 【件数】スポット 596 件（確認済み 419・ファン調査による推定 177。うち海外 24）／
//   位置の詳細が不明（地図にピンを出さない・一覧には出す）33 件
// 【データの直し（2027-01-01）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v473 data 係：新しい聖地 1 か所（新国立劇場：日本レコード大賞の会場）・登場 2 件（2025・2026 のレコード大賞）、紅白の登場の予定を済みに直す）。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-28）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v471 data 係：新しい聖地 1 か所（NHK大阪ホール）・登場 5 件（公式スケジュール・施設の発表・本人と施設の公式X）、今ある場所 2 か所の直し、グループの登場 4 件に本人の X 投稿を根拠として足す）。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-27）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v470 係D：新しい聖地 8 か所・登場 26 件（公式スケジュール・お知らせの会場、本人の公式Xの投稿）と、今ある登場 7 件への本人の投稿 12 件）。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-26）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v466 info13：種類と確かさの取り違えの直し（木更津のアウトレットは公式のコラボの実施施設なので確認済み・来訪の動画は推定のまま／西武園ゆうえんちの分類を撮影地の遊園地に／渋谷の直筆POPパネルの展示に終わりの日））。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-25）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v465 info12：カラフルタウン岐阜（東京ドーム公演の開催記念コラボ。施設のイベントページの詳細が公開された））。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-24）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v463 seichi11：根拠の足りないみなとみらいグランドセントラルタワーを一覧から外し、元の記録を tools/seichi/held-spots.json へ（名前は js/data/seichiHeldSpots.js））。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-24）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v463 seichi11：推定の3か所の根拠の見直し（2か所は推定のまま根拠・不確かな理由を書き直し、みなとみらいグランドセントラルタワーは確認候補へ）・しょこりさんぽの出演者・握手会のあった店の確認の範囲）。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-23）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v461 seichi10：東京ドーム公演の開催記念コラボの残り（8か所）・東京ドームシティのコラボ・アクアシティお台場の上映会（予定）・公式 YouTube と MV のロケ地（推定 3か所）・登場の公開日と URL の直し・施設のリンクの見直し）。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-23）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・場所・登場の addedOn（アプリのデータに入った日）を git の履歴から入れる（v461 seichi10））。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-23）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v460 seichi9：東京ドーム開催記念コラボ（三井 13 施設）・TOKYO DREAM PARK の GIFT・エディオンピースウイング広島・紅白・渋谷の直筆POP）。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-15）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v451 seichi2：ゼロイチ（2021-05-15）の川越氷川神社（推定））。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-15）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・晴レルヤの注意書きの重なりを直す）。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-15）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v450 seichi 第2回のレビューの直し）。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-15）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v450 seichi 第2回：大西肉店の公式サイト（https で開けない）を情報源から外す）。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-15）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v450 seichi 追加調査：テレビの単発ロケ（TVでた蔵の放送記録・保存版で店名とメンバーの名前を確かめた店）・MTV VMAJ 2026・TIF 2018〜2023）。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-15）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v450 seichi：寳華園の名前に地名（蒲田）を足す（質問AI・検索で「蒲田」から見つかるように））。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-15）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v450 seichi：テレビの単発ロケ（番組の放送記録・お店の公式発表で確かめた店）・2025〜2026 のフェス出演・公式 TikTok のお礼の投稿リンク）。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-11）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v445 seichi：2018〜2019 のラジオの公開生放送の会場（＝LOVE 公式サイトのスケジュールに会場の名前がある 3 か所：ソラリアプラザのサテライトスタジオ・天神きらめき通りスタジオ・ユアエルム八千代台店の屋上））。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-11）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v445 seichi：イベンターノートの 2017〜2019-03 と 2019 の公開放送から、公式・主催者の告知で確かめた 2 か所（キラリナ京王吉祥寺の屋上・サカエチカのクリスタル広場））。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-11）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v445 seichi：予約した人しか入れない場所の訪問の行（visitCondition: reservation）と、建物の外から見るだけの公共施設）。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-08）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v444 seichi：ファンのロケ地ブログの未登録の2か所（MV の場面と施設の写真を並べた調査。公式の発表はない））。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-07）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v443 seichi-research（その2）：公式のお知らせで確かめた上映会の会場）。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-07）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v443 seichi-research：公式のスペシャルプレゼント告知（8th・9th・13th）と、公式のお知らせ・スケジュールで確かめたフェス・公開イベントの会場（2020〜2026））。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-07）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v442 根拠の文から調査の内部のメモを外す（利用者向けの言葉に））。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-07）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v442 場所の名前から「日本の道100選」を外す（質問AIが「日本以外」を場所の名前と取り違えたため））。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-07）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v442 店の住所から建物（集合住宅）の名前を外す）。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-07）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v442 seichi-research 調査中の候補の見直し・未調査の情報源（判断と理由 C:/EqualLove-ai-lab/v442/seichi-research/NOTES.md））。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-07）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v442 番組公式の本文で確かめたヒルナンデスの登場を確認済みに・閉館・重複の直し）。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-07）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v442 宿泊施設の扱い（lodgingUse）と写真集撮影地の分類（photobook-location））。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-07）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v441 取り込みの見直し：同じ MV・同じ場所の登場の重複をまとめる。MV の台帳で「一般公開されていない施設（式場）」とした場所は載せない）。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-07）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v441 CD の特典映像の登場の種類を bonus-video に）。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-07）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v441 ファン調査・公式情報の聖地（調査 A〜D と fan-research-1/2。判断と理由 C:/EqualLove-ai-lab/v441/seichi-sns/NOTES.md））。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-07）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v441 掲載基準の見直し：私的な外出の近況投稿（移動履歴の収集に当たる）を外す。公開作品（本人の YouTube の回など）は残す）。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-06）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v440 R-18 私的な場所の見直し（家族・宿泊・日常の行きつけ・私的な旅行・地元の生活圏））。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-06）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v440 SNS・公式企画由来の場所（調査5担当＋検証役。判断と理由 C:/EqualLove-ai-lab/v440/sns/NOTES.md））。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-06）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・MV の撮影地 第6回（v438・mv6）：検証役が公式 MV と独立した参照で確かめた再生位置 3件・撮影ガイド 3件・撮影協力だけの場所の場面の書き方・荒川橋梁の架け替え工事（判断と理由 C:/EqualLove-ai-lab/v438/mv6verify/NOTES.md））。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-06）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・聖地の場所の写真 第4回の検証：TOKYO DOME CITY HALL は今も同じ向きで撮れる（sameViewPossible: true））。既存の spotId・appearanceId は変えていない。
// 【データの直し（2026-12-05）】判断の表のとおりに項目を直した（tools/seichi/apply-edits.mjs・v438 データの正確さ：根拠の種類・日付の精度・施設の今の状態・撮影協力だけの場所の分類（判断の表 C:EqualLove-ai-lab438dataedits_v438.json））。既存の spotId・appearanceId は変えていない。
// 【海外の追加（2026-12-05）】海外の聖地の下書きを独立の検証役が確かめたものだけを足した（tools/seichi/merge-overseas.mjs・判断と理由は C:\EqualLove-seichi-research\overseas-verify\VERIFY.md）。既存の spotId は変えていない。
// 【v5 の追加（2026-12-05）】MV の撮影地の第5回の調査の下書きを検証役が確かめ直し（ok・fix のものだけ）、取り込んだ（C:\EqualLove-ai-lab\v437\mvdata\merge5.mjs・判断と理由は C:\EqualLove-seichi-research\v5-verify\VERIFY.md）。既存の spotId は変えていない。
// 【v4 の追加（2026-12-04）】調査担当 S4 の下書きを検証役が1件ずつ確かめ直し、通ったものだけを足した（C:\EqualLove-seichi-research\v4\verify\merge4.mjs・判断と理由は v4\VERIFY_LOG_V4.md）。既存の spotId は変えていない。
// 【v2 の追加（2026-12-03）】調査担当 S1・S2・S3 の下書きを検証役が1件ずつ確かめ直し、通ったものだけを足した
//   （C:\EqualLove-seichi-research\v2\verify\merge.mjs ・判断と理由は v2\VERIFY_LOG.md）。既存の spotId は変えていない。
//
// 【決まり】
// - 1つの場所は1件だけ。複数の作品に出るときは、seichiAppearances.js に登場を足す
// - 推測で精密な座標を作らない。位置が分からなければ precision: "unknown"・lat/lng: null（地図にピンを出さない）
// - 自宅・非公開の生活の場所・宿泊先・私有部分・立入禁止・非公開のスタジオの中・学校・住宅街などは載せない
// - 他サイトの文・写真・座標をそのまま写さない。evidence は自分の言葉で短く。公式の写真・MV の画像の URL は入れない
export const SEICHI_DATA_CHECKED_AT = "2026-12-03";

// 見本のデータであることの印（調査担当のデータに差し替えたので false）
export const SEICHI_DATA_IS_SAMPLE = false;

export const SEICHI_SPOTS = [
  {
    "spotId": "mt-moiwa",
    "name": "藻岩山（山頂展望台・もいわ山ロープウェイ）",
    "prefecture": "北海道",
    "city": "札幌市南区",
    "address": null,
    "lat": 43.023,
    "lng": 141.322,
    "precision": "area",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "複数のファンのロケ地まとめが、ロープウェイの山麓駅と山頂展望台を挙げている",
    "visit": "ok",
    "cautions": [
      "ロープウェイは有料。運行時間・運休は公式で確認する",
      "夜景の時間帯は混雑する",
      "ほかの利用者が写らないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（流星群）",
        "url": "https://miruwz7.blog.jp/archives/20787560.html"
      },
      {
        "label": "イコラブ＠プレス（流星群 ロケ地まとめ）",
        "url": "https://equallove-2017.blog.jp/archives/24976800.html"
      },
      {
        "label": "Wikidata「藻岩山 (札幌市)」（座標）",
        "url": "https://www.wikidata.org/wiki/Q11625132"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "hokkai-kitayell",
    "name": "北海きたえーる（北海道立総合体育センター）",
    "prefecture": "北海道",
    "city": "札幌市豊平区",
    "address": null,
    "lat": 43.0442,
    "lng": 141.3767,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式特設サイトに会場として記載。命名権による愛称で、正式名は北海道立総合体育センター",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「北海道立総合体育センター」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E5%8C%97%E6%B5%B7%E9%81%93%E7%AB%8B%E7%B7%8F%E5%90%88%E4%BD%93%E8%82%B2%E3%82%BB%E3%83%B3%E3%82%BF%E3%83%BC"
      },
      {
        "label": "＝LOVE 公式 8周年ツアー特設サイト（SCHEDULE）",
        "url": "https://equal-love.jp/feature/specialsite_8thconcert"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "old-temiya-line",
    "name": "旧国鉄手宮線跡（遊歩道）",
    "prefecture": "北海道",
    "city": "小樽市",
    "address": null,
    "lat": null,
    "lng": null,
    "precision": "unknown",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "複数のファンのロケ地まとめが、廃線跡の遊歩道を挙げている。座標は未確認（地図にピンを出さない）",
    "visit": "ok",
    "cautions": [
      "通行や利用者の妨げにならないようにする",
      "撮影時は周りの人が写らないようにする"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "otaru-canal",
    "name": "小樽運河（中央橋付近）",
    "prefecture": "北海道",
    "city": "小樽市",
    "address": null,
    "lat": 43.2,
    "lng": 141.002,
    "precision": "area",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "複数のファンのロケ地まとめが、運河沿いの遊歩道や中央橋付近を挙げている（公式の説明欄には「各ロケ地・店舗の許可を得て撮影」とだけある）",
    "visit": "ok",
    "cautions": [
      "通行や利用者の妨げにならないようにする",
      "撮影時は周りの人が写らないようにする",
      "観光客が多いので、立ち止まって通路をふさがない",
      "周りのお店での撮影は店の許可を得る"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（流星群）",
        "url": "https://miruwz7.blog.jp/archives/20787560.html"
      },
      {
        "label": "イコラブ＠プレス（流星群 ロケ地まとめ）",
        "url": "https://equallove-2017.blog.jp/archives/24976800.html"
      },
      {
        "label": "Wikidata「小樽運河」（座標）",
        "url": "https://www.wikidata.org/wiki/Q10959355"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "chitose-outlet-mall-rera",
    "name": "千歳アウトレットモール・レラ",
    "prefecture": "北海道",
    "city": "千歳市",
    "address": null,
    "lat": 42.8119,
    "lng": 141.6767,
    "precision": "facility",
    "category": "shop",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "北海道旅の動画の目次に「千歳のアウトレット」とある。千歳市のアウトレットモールはここと考えられるが、施設名の明記はない",
    "visit": "outside-only",
    "cautions": [
      "2024年11月1日で大型商業施設としての営業を終えています（一部の店だけ営業）。営業している店・敷地のルールを確かめてください",
      "営業時間は公式で確認",
      "店内・館内での撮影は施設のルールに従い、撮影目的の長居はしない"
    ],
    "closed": "closed",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=tSU-TMf1mE0"
      },
      {
        "label": "Wikipedia（座標）",
        "url": "https://ja.wikipedia.org/wiki/%E5%8D%83%E6%AD%B3%E3%82%A2%E3%82%A6%E3%83%88%E3%83%AC%E3%83%83%E3%83%88%E3%83%A2%E3%83%BC%E3%83%AB%E3%83%BB%E3%83%AC%E3%83%A9"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "facilityState": {
      "status": "closed",
      "since": "2024-11-01",
      "note": "2024年11月1日で大型商業施設としての営業を終えた（一部の店だけ営業を続けていると報道）",
      "sources": [
        {
          "label": "日本経済新聞（千歳アウトレットモール・レラ 閉館へ）",
          "url": "https://www.nikkei.com/article/DGXZQOFC159660V10C24A1000000/",
          "kind": "press"
        }
      ]
    },
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "tomakomai-civic-hall",
    "name": "苫小牧市民会館（閉館）",
    "prefecture": "北海道",
    "city": "苫小牧市",
    "address": null,
    "lat": 42.6311,
    "lng": 141.6033,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程に会場として記載。2026年3月31日に閉館（Wikipedia による）",
    "visit": "outside-only",
    "cautions": [
      "2026年3月31日で閉館した施設です（解体予定と Wikipedia に記載）。",
      "建物・敷地に入らず、工事の表示に従ってください。"
    ],
    "closed": "closed",
    "sources": [
      {
        "label": "Wikipedia「苫小牧市民会館」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E8%8B%AB%E5%B0%8F%E7%89%A7%E5%B8%82%E6%B0%91%E4%BC%9A%E9%A4%A8"
      },
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー2022 開催決定）",
        "url": "https://equal-love.jp/news/detail/4971"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "facilityState": {
      "status": "closed",
      "since": "2026-03-31",
      "note": "2026年3月末で閉館（苫小牧市の公式）。新しい市民文化ホール ART CUBES は2026年3月1日から別の場所",
      "sources": [
        {
          "label": "苫小牧市 公式（市民の声への回答：市民会館は令和8年3月末で閉館、令和8年1月30日公開）",
          "url": "https://www.city.tomakomai.hokkaido.jp/shisei/koho/kocho/ikembako/reiwa7/r70222.html"
        },
        {
          "label": "苫小牧市 公式（苫小牧市民文化ホールの供用開始のお知らせ）",
          "url": "https://www.city.tomakomai.hokkaido.jp/shisei/sonota/shiminhoru/open.html"
        }
      ]
    },
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "es-con-field-hokkaido",
    "name": "エスコンフィールドHOKKAIDO",
    "prefecture": "北海道",
    "city": "北広島市",
    "address": null,
    "lat": 42.9897,
    "lng": 141.5494,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "髙松瞳が北海道日本ハムファイターズの試合でファーストピッチを務めた（＝LOVE 公式サイト。同じ日に＝LOVE のミニライブもあった）／＝LOVE 公式ニュースで、2025年9月22日のスペシャルミニライブと髙松瞳のファーストピッチを告知",
    "visit": "ok",
    "cautions": [
      "イベント開催日は混雑する",
      "施設のルールに従って撮影する",
      "試合・イベントの日は混雑する",
      "入場にチケットが要る日がある（公式で確認）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（エスコンフィールドのお知らせ）",
        "url": "https://equal-love.jp/news/detail/9983"
      },
      {
        "label": "Wikipedia（座標・住所）",
        "url": "https://ja.wikipedia.org/wiki/%E3%82%A8%E3%82%B9%E3%82%B3%E3%83%B3%E3%83%95%E3%82%A3%E3%83%BC%E3%83%AB%E3%83%89HOKKAIDO"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "sendai-sunplaza-hall",
    "name": "仙台サンプラザホール",
    "prefecture": "宮城県",
    "city": "仙台市宮城野区",
    "address": null,
    "lat": 38.2577,
    "lng": 140.894,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS・プレスリリースのツアー日程に会場として記載（座標は仙台サンプラザの代表地点）",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「仙台サンプラザ」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E4%BB%99%E5%8F%B0%E3%82%B5%E3%83%B3%E3%83%97%E3%83%A9%E3%82%B6"
      },
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー2022 開催決定）",
        "url": "https://equal-love.jp/news/detail/4971"
      },
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ）全国ツアー2023 福岡公演スタート",
        "url": "https://prtimes.jp/main/html/rd/p/000003595.000013546.html"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "rensa-sendai",
    "name": "Rensa（仙台）",
    "prefecture": "宮城県",
    "city": "仙台市青葉区",
    "address": null,
    "lat": 38.2649,
    "lng": 140.8701,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程に会場として記載（ビルの7階にあるライブハウス）",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "商業ビルの中にあるライブハウスです。公演がない日に上の階へ上がらず、ビルの決まりに従ってください。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「Rensa」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/Rensa"
      },
      {
        "label": "＝LOVE 公式 NEWS（冬の全国ツアー「866」公演スケジュール）",
        "url": "https://equal-love.jp/news/detail/2322"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "xebio-arena-sendai",
    "name": "ゼビオアリーナ仙台",
    "prefecture": "宮城県",
    "city": "仙台市太白区",
    "address": null,
    "lat": 38.2304,
    "lng": 140.8872,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式特設サイトに会場として記載",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「ゼビオアリーナ仙台」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E3%82%BC%E3%83%93%E3%82%AA%E3%82%A2%E3%83%AA%E3%83%BC%E3%83%8A%E4%BB%99%E5%8F%B0"
      },
      {
        "label": "＝LOVE 公式 8周年ツアー特設サイト（SCHEDULE）",
        "url": "https://equal-love.jp/feature/specialsite_8thconcert"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "latov-iwaki",
    "name": "ラトブ（LATOV）",
    "prefecture": "福島県",
    "city": "いわき市",
    "address": "福島県いわき市平字田町120",
    "lat": 37.0569,
    "lng": 140.8917,
    "precision": "facility",
    "category": "shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "諸橋沙夏の生誕祭の特設会場ができた（地域ニュースサイトの記事）。諸橋沙夏は＝LOVE 加入前の2012〜2014年にこの施設のイメージガールだった",
    "visit": "ok",
    "cautions": [
      "ふだんは商業施設。特設会場は期間限定",
      "店内の撮影はお店の許可を取る",
      "店内・館内での撮影は施設のルールに従い、撮影目的の長居はしない"
    ],
    "closed": null,
    "sources": [
      {
        "label": "号外NET いわき市（2026-08-03）",
        "url": "https://iwaki.goguynet.jp/2026/08/03/latov-11/"
      },
      {
        "label": "Wikipedia（座標・住所）",
        "url": "https://ja.wikipedia.org/wiki/%E3%83%A9%E3%83%88%E3%83%96"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "secondaryScopes": [
      "featured"
    ],
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "hayate-cycle-yotsukura",
    "name": "颯サイクル（レンタサイクル）",
    "prefecture": "福島県",
    "city": "いわき市",
    "address": "福島県いわき市四倉町東4丁目133-9",
    "lat": 37.1069,
    "lng": 140.9915,
    "precision": "facility",
    "category": "shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "諸橋沙夏が Hand in Hand の取材で訪れた、いわき市四倉のレンタサイクル店（復興庁の公式動画の説明文）",
    "visit": "ok",
    "cautions": [
      "撮影目的の長居・店内での無断撮影はしない（撮るときはお店の許可を取る）",
      "営業時間・定休日は公式で確認",
      "閉店・移転していることがある"
    ],
    "closed": null,
    "sources": [
      {
        "label": "復興庁 公式 YouTube（Hand in Hand 颯サイクル・いわきFC 編）",
        "url": "https://www.youtube.com/watch?v=EhuKH-BEw5o"
      },
      {
        "label": "いわき市観光サイト（颯サイクル）",
        "url": "https://kankou-iwaki.or.jp/spot/51832"
      },
      {
        "label": "国土地理院 住所検索（四倉町東四丁目133番地の代表地点）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=福島県いわき市四倉町東4丁目133-9"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "asaka-history-museum",
    "name": "安積歴史博物館（旧福島県尋常中学校本館）",
    "prefecture": "福島県",
    "city": "郡山市",
    "address": "福島県郡山市開成",
    "lat": 37.3917,
    "lng": 140.3506,
    "precision": "facility",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "博物館の公式サイトのお知らせ（2019-03-26）に「探せ ダイヤモンドリリー」MV のロケ撮影協力の記載がある",
    "visit": "no-visit",
    "cautions": [
      "一般の人が自由に入れるとは限らない施設のため、地図のピン・行き方は出していません（作品との関係だけを載せています）。",
      "2023年10月から長期休館中（地震の災害復旧工事）。再開は2027年9月ごろの見込み（2026年6月の報道）。開館日は公式で確認する",
      "博物館は県立高校の敷地の中にある。休館中は敷地に入らず、外から見るだけにする",
      "国の重要文化財の建物なので、決まりに従って見学する"
    ],
    "closed": null,
    "sources": [
      {
        "label": "安積歴史博物館 お知らせ（ロケ撮影協力）",
        "url": "https://anrekihaku.or.jp/news/1364.html"
      },
      {
        "label": "Wikipedia「安積歴史博物館」（座標・所在地）",
        "url": "https://ja.wikipedia.org/wiki/安積歴史博物館"
      },
      {
        "label": "福島民友（安積歴史博物館 27年9月再開館へ、2026-06）",
        "url": "https://www.minyu-net.com/news/detail/2026061209514950970"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "facilityState": {
      "status": "temporarily-closed",
      "since": "2023-10-02",
      "note": "地震の被害の修復・耐震の工事で長期休館中。工事の完了は2027年3月末の予定（博物館の公式）。再開館の日は公式では未発表",
      "sources": [
        {
          "label": "安積歴史博物館 公式（長期休館のお知らせ）",
          "url": "https://anrekihaku.or.jp/news/1693.html"
        }
      ]
    },
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "fun-eat-makers-okuma",
    "name": "FUN EAT MAKERS in Okuma",
    "prefecture": "福島県",
    "city": "双葉郡大熊町",
    "address": "福島県双葉郡大熊町大字下野上字原94-5",
    "lat": null,
    "lng": null,
    "precision": "unknown",
    "category": "restaurant",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "諸橋沙夏が Hand in Hand の取材で訪れた（復興庁の公式動画の説明文）。レストランのある農業の複合施設",
    "visit": "ok",
    "cautions": [
      "撮影目的の長居・店内での無断撮影はしない（撮るときはお店の許可を取る）",
      "営業時間・定休日は公式で確認",
      "閉店・移転していることがある"
    ],
    "closed": null,
    "sources": [
      {
        "label": "復興庁 公式 YouTube（Hand in Hand 大熊町 FUN EAT MAKERS 編）",
        "url": "https://www.youtube.com/watch?v=o8r2rh5TETA"
      },
      {
        "label": "PR TIMES（FUN EAT MAKERS in Okuma グランドオープン）",
        "url": "https://prtimes.jp/main/html/rd/p/000004146.000003670.html"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "shokujidokoro-ikedaya-okuma",
    "name": "食事処 池田屋",
    "prefecture": "福島県",
    "city": "双葉郡大熊町",
    "address": "福島県双葉郡大熊町大字下野上字金谷平542-2（要確認）",
    "lat": null,
    "lng": null,
    "precision": "unknown",
    "category": "restaurant",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "諸橋沙夏が Hand in Hand の取材で訪れた飲食店（復興庁の公式動画の説明文）",
    "visit": "ok",
    "cautions": [
      "撮影目的の長居・店内での無断撮影はしない（撮るときはお店の許可を取る）",
      "営業時間・定休日は公式で確認",
      "閉店・移転していることがある"
    ],
    "closed": null,
    "sources": [
      {
        "label": "復興庁 公式 YouTube（Hand in Hand 相馬・大熊・浪江編）",
        "url": "https://www.youtube.com/watch?v=UpNjY7lK6xU"
      },
      {
        "label": "復興庁 Hand in Hand No.75（食事処 池田屋）",
        "url": "https://www.reconstruction.go.jp/fukko-pr/2018/fukushimanoima/shiru/reports/report-75/"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "baum-house-yonomori",
    "name": "BAUM HOUSE YONOMORI",
    "prefecture": "福島県",
    "city": "双葉郡富岡町",
    "address": "福島県双葉郡富岡町夜の森北3丁目14-2",
    "lat": 37.3685,
    "lng": 140.9962,
    "precision": "facility",
    "category": "shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "諸橋沙夏が Hand in Hand の取材で訪れた（復興庁の公式動画の説明文）。夜の森の桜並木のそばのバウムクーヘンのお店",
    "visit": "ok",
    "cautions": [
      "撮影目的の長居・店内での無断撮影はしない（撮るときはお店の許可を取る）",
      "営業時間・定休日は公式で確認",
      "閉店・移転していることがある",
      "桜の季節は混雑する"
    ],
    "closed": null,
    "sources": [
      {
        "label": "復興庁 公式 YouTube（Hand in Hand 富岡町・夜の森編）",
        "url": "https://www.youtube.com/watch?v=wjt0wrzUg4k"
      },
      {
        "label": "BAUM HOUSE YONOMORI 公式サイト（住所）",
        "url": "https://www.yonomori-baum.com/"
      },
      {
        "label": "国土地理院 住所検索（夜の森北三丁目14番地の代表地点）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=福島県双葉郡富岡町夜の森北3丁目14-2"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "tougei-no-mori-obori",
    "name": "陶芸の杜おおぼり（大堀相馬焼）",
    "prefecture": "福島県",
    "city": "双葉郡浪江町",
    "address": "福島県双葉郡浪江町大字大堀字大堀37",
    "lat": 37.4678,
    "lng": 140.9432,
    "precision": "facility",
    "category": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "諸橋沙夏が Hand in Hand の取材で、大堀相馬焼の窯元・春山窯の小野田利治さんの案内で、再開した陶芸の杜おおぼりを訪ねた（復興庁の取材記事）。春山窯の工房は今は本宮市にある",
    "visit": "ok",
    "cautions": [
      "開館は金〜月曜の10時〜15時（火・水・木は休み。浪江町の観光サイト）。開館日は公式で確認",
      "展示・販売の撮影は施設の決まりに従う",
      "店内・館内での撮影は施設のルールに従い、撮影目的の長居はしない"
    ],
    "closed": null,
    "sources": [
      {
        "label": "復興庁 公式 YouTube（Hand in Hand 相馬・大熊・浪江編）",
        "url": "https://www.youtube.com/watch?v=UpNjY7lK6xU"
      },
      {
        "label": "復興庁 Hand in Hand No.77（大堀相馬焼）",
        "url": "https://www.reconstruction.go.jp/fukko-pr/2018/fukushimanoima/shiru/reports/report-77/"
      },
      {
        "label": "浪江町観光サイト（陶芸の杜おおぼり）",
        "url": "https://namietourism.jp/spot/ceramic-art-forest-obori/"
      },
      {
        "label": "国土地理院 住所検索（大堀37番地の代表地点）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=福島県双葉郡浪江町大字大堀字大堀37"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "michi-no-eki-namie",
    "name": "道の駅なみえ",
    "prefecture": "福島県",
    "city": "双葉郡浪江町",
    "address": "福島県双葉郡浪江町大字幾世橋字知命寺60",
    "lat": 37.4963,
    "lng": 141.0003,
    "precision": "facility",
    "category": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "諸橋沙夏が Hand in Hand の取材で、道の駅の中のフードテラスの料理長を訪ねた（復興庁の公式動画の説明文）。住所は Wikipedia",
    "visit": "ok",
    "cautions": [
      "営業時間は公式で確認",
      "店内の撮影はお店の許可を取る"
    ],
    "closed": null,
    "sources": [
      {
        "label": "復興庁 公式 YouTube（Hand in Hand 浪江町・富岡町編）",
        "url": "https://www.youtube.com/watch?v=hA8Dn-PKlno"
      },
      {
        "label": "Wikipedia「道の駅なみえ」（住所）",
        "url": "https://ja.wikipedia.org/wiki/%E9%81%93%E3%81%AE%E9%A7%85%E3%81%AA%E3%81%BF%E3%81%88"
      },
      {
        "label": "Wikipedia「道の駅なみえ」（座標）",
        "url": "https://ja.wikipedia.org/wiki/道の駅なみえ"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "fukuso-shokuhin-odaka",
    "name": "福相食品工業（小高ハム）",
    "prefecture": "福島県",
    "city": "南相馬市",
    "address": "福島県南相馬市小高区岡田字上川原田112",
    "lat": null,
    "lng": null,
    "precision": "unknown",
    "category": "shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "諸橋沙夏が Hand in Hand の取材で訪れた（復興庁の公式動画の説明文）。公式サイトに工場直売所の案内がある",
    "visit": "ok",
    "cautions": [
      "ふだんは工場で、一般の人が買い物できるのは告知される工場直売会の日だけ。工場の敷地・建物には入らない",
      "撮影はお店の許可を取る",
      "店内・館内での撮影は施設のルールに従い、撮影目的の長居はしない"
    ],
    "closed": null,
    "sources": [
      {
        "label": "復興庁 公式 YouTube（Hand in Hand 南相馬市小高区編）",
        "url": "https://www.youtube.com/watch?v=bUwz2z6cIa8"
      },
      {
        "label": "福相食品工業 公式サイト（直売所の案内）",
        "url": "https://www.fukusosyokuhin.com/"
      },
      {
        "label": "ふくしま復興情報（福相食品工業 工場直売会の告知、2026-11-18）",
        "url": "https://www.fsrt.jp/now/no1/24710.html"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "fukushima-prefectural-cultural-center",
    "name": "とうほう・みんなの文化センター（福島県文化センター）",
    "prefecture": "福島県",
    "city": "福島市",
    "address": null,
    "lat": 37.7681,
    "lng": 140.473,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程に会場として記載。命名権による愛称で、正式名は福島県文化センター",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "Wikipedia には大ホールが長期休止中と記載があります。利用状況は施設の公式情報で確認してください。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「福島県文化センター」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E7%A6%8F%E5%B3%B6%E7%9C%8C%E6%96%87%E5%8C%96%E3%82%BB%E3%83%B3%E3%82%BF%E3%83%BC"
      },
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー「全部、内緒。」開催決定）",
        "url": "https://equal-love.jp/news/detail/3931"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "hitachi-seaside-park",
    "name": "国営ひたち海浜公園",
    "prefecture": "茨城県",
    "city": "ひたちなか市",
    "address": null,
    "lat": 36.401,
    "lng": 140.591,
    "precision": "area",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "報道で LuckyFes'25 の会場と＝LOVE の出演を確認",
    "visit": "ok",
    "cautions": [
      "フェスのステージは開催期間だけの仮設です。",
      "入園料・開園時間は公園の公式情報で確認してください。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「国営ひたち海浜公園」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E5%9B%BD%E5%96%B6%E3%81%B2%E3%81%9F%E3%81%A1%E6%B5%B7%E6%B5%9C%E5%85%AC%E5%9C%92"
      },
      {
        "label": "Skream!（LuckyFes'25 タイムテーブル・会場）",
        "url": "https://skream.jp/news/2025/06/luckyfes25_timetable.php"
      },
      {
        "label": "BARKS（LuckyFes'25 ＝LOVE 速レポ）",
        "url": "https://barks.jp/news/1006490/"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "yuki-across",
    "name": "結城市民文化センターアクロス",
    "prefecture": "茨城県",
    "city": "結城市",
    "address": "茨城県結城市中央町2-2",
    "lat": 36.3037,
    "lng": 139.8711,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程に会場として記載（座標は施設公式サイトの地図）",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "結城市民文化センターアクロス 公式 アクセス（地図）",
        "url": "https://across.ycsf.or.jp/access/"
      },
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー「全部、内緒。」開催決定）",
        "url": "https://equal-love.jp/news/detail/3931"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "otajiri-coast",
    "name": "太田尻海岸（うのしまヴィラ前の浜）",
    "prefecture": "茨城県",
    "city": "日立市",
    "address": "茨城県日立市東滑川町",
    "lat": null,
    "lng": null,
    "precision": "unknown",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "旅行サイトの記事とファンのロケ地ブログが同じ海岸を挙げ、Wikipedia の曲の記事にも報道を出典に同じ海岸と書かれている（公式の発表は未確認）。座標は未確認（地図にピンを出さない）",
    "visit": "ok",
    "cautions": [
      "海辺では天候・波・潮の満ち引きに注意する",
      "地元の方や海水浴客の迷惑にならないようにする",
      "撮影時は周りの人が写らないようにする",
      "浜の前の宿泊施設の敷地には入らない"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "utsunomiya-zoo",
    "name": "宇都宮動物園",
    "prefecture": "栃木県",
    "city": "宇都宮市",
    "address": "栃木県宇都宮市上金井町552-2",
    "lat": 36.6328,
    "lng": 139.8536,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "齋藤樹愛羅が公式Xで、とちブラのロケで訪れたと施設名を書いて投稿",
    "visit": "ok",
    "cautions": [
      "開園時間・休園日・料金は公式で確認",
      "ほかの来場者が写り込まないように撮影する"
    ],
    "closed": null,
    "sources": [
      {
        "label": "齋藤樹愛羅 公式X（2024-07-08）",
        "url": "https://x.com/saitou_kiara/status/1810280955506229472"
      },
      {
        "label": "Wikipedia（座標・住所）",
        "url": "https://ja.wikipedia.org/wiki/%E5%AE%87%E9%83%BD%E5%AE%AE%E5%8B%95%E7%89%A9%E5%9C%92"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "secondaryScopes": [
      "visited"
    ],
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "wakatake-no-mori-wakayama-farm",
    "name": "若竹の杜 若山農場",
    "prefecture": "栃木県",
    "city": "宇都宮市",
    "address": "栃木県宇都宮市宝木本町2018",
    "lat": null,
    "lng": null,
    "precision": "unknown",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "栃木県公式Xが、とちブラで齋藤樹愛羅が訪れたと施設名を書いて告知",
    "visit": "ok",
    "cautions": [
      "入園料・営業日は公式で確認",
      "竹林の中は決められた道を歩く"
    ],
    "closed": null,
    "sources": [
      {
        "label": "栃木県 公式X（とちブラ「若竹の杜」告知、2025-04-18）",
        "url": "https://twitter.com/pref_tochigi/status/1913140442167988700"
      },
      {
        "label": "宇都宮観光ナビ（若竹の杜 若山農場）",
        "url": "https://www.utsunomiya-cvb.org/spot/detail_10012.html"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "oya-history-museum",
    "name": "大谷資料館",
    "prefecture": "栃木県",
    "city": "宇都宮市",
    "address": "栃木県宇都宮市大谷町909",
    "lat": 36.6,
    "lng": 139.8248,
    "precision": "facility",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "施設の公式サイト「撮影実績」の MV 欄に＝LOVE「あの子コンプレックス」（2022年）が載っている",
    "visit": "ok",
    "cautions": [
      "入館は有料。開館時間・休館日は公式で確認する",
      "MV に出る場所とされる一部のエリアは普段は非公開（期間限定で公開されることがある）",
      "地下は夏でも寒いので上着を用意する",
      "館内の撮影ルールに従う"
    ],
    "closed": null,
    "sources": [
      {
        "label": "大谷資料館 撮影実績",
        "url": "https://www.oya909.co.jp/as-studio/"
      },
      {
        "label": "Wikipedia「大谷資料館」（座標・所在地）",
        "url": "https://ja.wikipedia.org/wiki/大谷資料館"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "tochigi-prefectural-cultural-center",
    "name": "栃木県総合文化センター",
    "prefecture": "栃木県",
    "city": "宇都宮市",
    "address": null,
    "lat": 36.5634,
    "lng": 139.8826,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程に会場として記載",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「栃木県総合文化センター」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E6%A0%83%E6%9C%A8%E7%9C%8C%E7%B7%8F%E5%90%88%E6%96%87%E5%8C%96%E3%82%BB%E3%83%B3%E3%82%BF%E3%83%BC"
      },
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー「全部、内緒。」開催決定）",
        "url": "https://equal-love.jp/news/detail/3931"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "tempyo-no-oka-park",
    "name": "天平の丘公園",
    "prefecture": "栃木県",
    "city": "下野市",
    "address": null,
    "lat": 36.385,
    "lng": 139.806,
    "precision": "area",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "栃木県公式 YouTube のとちブラ 2026 #3 の説明文に公園名と齋藤樹愛羅の名前。座標は隣接する下野国分寺跡（Wikipedia）の代表地点／栃木県公式 YouTube の「とちブラ」の説明欄に天平の丘公園と明記（座標は隣接する下野国分寺跡の記事）",
    "visit": "ok",
    "cautions": [
      "桜の季節は混雑する",
      "ほかの花見客を写り込ませない",
      "桜の時期は混雑する"
    ],
    "closed": null,
    "sources": [
      {
        "label": "栃木県公式 YouTube「15Tube」（とちブラ 2026 #3 の説明文）",
        "url": "https://www.youtube.com/watch?v=w568Qw-pOE0"
      },
      {
        "label": "Wikipedia「下野国分寺跡」（天平の丘公園の記事の転送先。座標）",
        "url": "https://ja.wikipedia.org/wiki/%E4%B8%8B%E9%87%8E%E5%9B%BD%E5%88%86%E5%AF%BA%E8%B7%A1"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-in-area",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "imoya-kaneki",
    "name": "いも家kaneki",
    "prefecture": "栃木県",
    "city": "佐野市",
    "address": "栃木県佐野市赤坂町939-15",
    "lat": 36.3051,
    "lng": 139.562,
    "precision": "facility",
    "category": "shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "栃木県公式Xが、とちブラで齋藤樹愛羅が気に入った芋スイーツのお店として店名を紹介（番組の中でこの店を訪れたかは、公式の文では確かめていない）",
    "visit": "ok",
    "cautions": [
      "撮影目的の長居・店内での無断撮影はしない（撮るときはお店の許可を取る）",
      "営業時間・定休日は公式で確認",
      "閉店・移転していることがある"
    ],
    "closed": null,
    "sources": [
      {
        "label": "栃木県 公式X（とちブラ「芋スイーツ」配信告知、2024-12-23）",
        "url": "https://twitter.com/pref_tochigi/status/1870982655119897020"
      },
      {
        "label": "国土地理院 住所検索（赤坂町939番地の代表地点）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=栃木県佐野市赤坂町939-15"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "featured",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "nasu-animal-kingdom",
    "name": "那須どうぶつ王国",
    "prefecture": "栃木県",
    "city": "那須郡那須町",
    "address": "栃木県那須郡那須町大島1042-1",
    "lat": 37.1311,
    "lng": 140.0374,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "齋藤樹愛羅が公式Xで、とちブラのロケで訪れたと施設名を書いて投稿",
    "visit": "ok",
    "cautions": [
      "開園時間・休園日・料金は公式で確認",
      "ほかの来場者が写り込まないように撮影する",
      "冬季は休園・営業時間の変更がある"
    ],
    "closed": null,
    "sources": [
      {
        "label": "齋藤樹愛羅 公式X（2024-07-08）",
        "url": "https://x.com/saitou_kiara/status/1810280955506229472"
      },
      {
        "label": "那須どうぶつ王国 公式サイト（住所）",
        "url": "https://www.nasu-oukoku.com/"
      },
      {
        "label": "国土地理院 住所検索（公式の住所「栃木県那須郡那須町大島1042-1」の代表地点）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%A0%83%E6%9C%A8%E7%9C%8C%E9%82%A3%E9%A0%88%E9%83%A1%E9%82%A3%E9%A0%88%E7%94%BA%E5%A4%A7%E5%B3%B61042-1"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "secondaryScopes": [
      "visited"
    ],
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "nasu-highland-park",
    "name": "那須ハイランドパーク",
    "prefecture": "栃木県",
    "city": "那須郡那須町",
    "address": "栃木県那須郡那須町高久乙3375",
    "lat": 37.064,
    "lng": 139.9648,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "パークの公式 X が MV 公開日に「当園で撮影された」と投稿したことを報道記事が紹介。撮影は園内のダイナー風レストランとされる（X の投稿そのものは未取得）",
    "visit": "ok",
    "cautions": [
      "入園は有料。営業日・営業時間は公式で確認する",
      "レストランは営業中の店。撮影目的の長居や店内での無断撮影はしない",
      "ほかの来園者が写らないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "リアルサウンド（那須ハイランドパークのロケ地記事）",
        "url": "https://realsound.jp/2024/08/post-1742452.html"
      },
      {
        "label": "Wikipedia「那須ハイランドパーク」（座標・所在地）",
        "url": "https://ja.wikipedia.org/wiki/那須ハイランドパーク"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "nikko-okaki-kobo",
    "name": "名水の郷 日光おかき工房（日光実店舗）",
    "prefecture": "栃木県",
    "city": "日光市",
    "address": "栃木県日光市芹沼1989-1",
    "lat": null,
    "lng": null,
    "precision": "unknown",
    "category": "shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "お店の公式サイトが、とちブラで齋藤樹愛羅が手焼き体験をしたと告知。栃木県公式 YouTube の説明文にも店名／店のお知らせで「とちブラ」（2026年3月14日放送）に実店舗が登場し、齋藤樹愛羅が手焼き体験をしたと告知。栃木県公式 YouTube の説明欄にも店名",
    "visit": "ok",
    "cautions": [
      "撮影目的の長居・店内での無断撮影はしない（撮るときはお店の許可を取る）",
      "営業時間・定休日は公式で確認",
      "閉店・移転していることがある",
      "手焼き体験の受付は公式で確認",
      "撮影目的の長居・店内での無断撮影はしない",
      "手焼き体験・工場見学の条件は店の案内で確認"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "ichikai-shibazakura-park",
    "name": "市貝町芝ざくら公園",
    "prefecture": "栃木県",
    "city": "芳賀郡市貝町",
    "address": null,
    "lat": 36.6193,
    "lng": 140.1198,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "栃木県公式 YouTube のとちブラ 2026 #3 の説明文に公園名と齋藤樹愛羅の名前／栃木県公式 YouTube の「とちブラ」の説明欄に芝ざくら公園（市貝町）と明記",
    "visit": "ok",
    "cautions": [
      "芝ざくらの見ごろ（春）は混雑する。開花の時期は公式で確認",
      "花の中に入らない",
      "見ごろの時期は混雑する。開園期間・料金は公式で確認"
    ],
    "closed": null,
    "sources": [
      {
        "label": "栃木県公式 YouTube「15Tube」（とちブラ 2026 #3 の説明文）",
        "url": "https://www.youtube.com/watch?v=w568Qw-pOE0"
      },
      {
        "label": "Wikipedia（座標）",
        "url": "https://ja.wikipedia.org/wiki/%E5%B8%82%E8%B2%9D%E7%94%BA%E8%8A%9D%E3%81%96%E3%81%8F%E3%82%89%E5%85%AC%E5%9C%92"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "motegi-showakan",
    "name": "もてぎ昭和館",
    "prefecture": "栃木県",
    "city": "芳賀郡茂木町",
    "address": "栃木県芳賀郡茂木町茂木1659-2",
    "lat": 36.5326,
    "lng": 140.1826,
    "precision": "facility",
    "category": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "とちブラ 2025 #22 の栃木県公式 YouTube の説明文に施設名と齋藤樹愛羅の名前（動画は現在非公開。説明文は検索エンジンに残る写しで確認）。県公式Xも同じ回を告知",
    "visit": "ok",
    "cautions": [
      "開館日・入館料は公式で確認",
      "展示の撮影ルールに従う"
    ],
    "closed": null,
    "sources": [
      {
        "label": "栃木県 公式X（とちブラ「とちぎでレトロ体験」告知、2025-09-22）",
        "url": "https://twitter.com/pref_tochigi/status/1969974943124488488"
      },
      {
        "label": "イコラブ＠プレス（とちブラ 2025 #22 のまとめ）",
        "url": "https://equallove-2017.blog.jp/archives/39344289.html"
      },
      {
        "label": "栃木県 農村めぐり（もてぎ昭和館・第2もてぎ昭和館）",
        "url": "https://www.agrinet.pref.tochigi.lg.jp/tochigi-nouson-meguri/archives/spot_all_season/motegi_showa"
      },
      {
        "label": "国土地理院 住所検索（茂木1659番地の代表地点）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=栃木県芳賀郡茂木町茂木1659-2"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "showa-furusato-mura",
    "name": "昭和ふるさと村",
    "prefecture": "栃木県",
    "city": "芳賀郡茂木町",
    "address": "栃木県芳賀郡茂木町木幡252",
    "lat": 36.5027,
    "lng": 140.1651,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "とちブラ 2025 #22 の栃木県公式 YouTube の説明文に施設名と齋藤樹愛羅の名前（動画は現在非公開。説明文は検索エンジンに残る写しで確認）。県公式Xも同じ回を告知。廃校を使った一般向けの観光施設",
    "visit": "ok",
    "cautions": [
      "営業日・体験の受付は公式で確認",
      "施設のルールに従って撮影する",
      "旧小学校の校舎を使った宿泊・体験施設。宿泊の部分や利用者だけの場所には入らない"
    ],
    "closed": null,
    "sources": [
      {
        "label": "栃木県 公式X（とちブラ「とちぎでレトロ体験」告知、2025-09-22）",
        "url": "https://twitter.com/pref_tochigi/status/1969974943124488488"
      },
      {
        "label": "イコラブ＠プレス（とちブラ 2025 #22 のまとめ）",
        "url": "https://equallove-2017.blog.jp/archives/39344289.html"
      },
      {
        "label": "昭和ふるさと村 公式サイト",
        "url": "https://showafurusato.com/"
      },
      {
        "label": "国土地理院 住所検索（木幡252番地の代表地点）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=栃木県芳賀郡茂木町木幡252"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "mentai-park-gunma",
    "name": "めんたいパーク群馬",
    "prefecture": "群馬県",
    "city": "甘楽郡甘楽町",
    "address": "群馬県甘楽郡甘楽町金井676-2",
    "lat": null,
    "lng": null,
    "precision": "unknown",
    "category": "shop",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "大谷映美里の YouTube の説明文に「めんたいパークにも寄り道」とある。同じ日に行った群馬サファリパークから車で約15分にあるのがめんたいパーク群馬で、ファンのロケ地ブログも同じ場所を挙げている（本人は「群馬」と書いていない）。座標は出典があいまいなため外した（地図にピンを出さない。住所は公式サイト）",
    "visit": "ok",
    "cautions": [
      "営業時間は公式で確認",
      "工場見学の撮影ルールに従う",
      "店内・館内での撮影は施設のルールに従い、撮影目的の長居はしない"
    ],
    "closed": null,
    "sources": [
      {
        "label": "大谷映美里 YouTube「みりにゃと申します。」（説明文）",
        "url": "https://www.youtube.com/watch?v=qZHV-0OGKxQ"
      },
      {
        "label": "群馬サファリパーク公式（周辺スポット：めんたいパーク群馬。住所・地図）",
        "url": "https://safari.co.jp/spot/mentai-park-gunma/"
      },
      {
        "label": "めんたいパーク群馬 公式（所在地）",
        "url": "https://mentai-park.com/gunma/"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "lockhart-castle",
    "name": "大理石村ロックハート城",
    "prefecture": "群馬県",
    "city": "吾妻郡高山村",
    "address": "群馬県吾妻郡高山村",
    "lat": 36.6308,
    "lng": 138.9881,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "メンバー（大場花菜）が公式ブログで「祝祭」MV の撮影場所はロックハート城だったと書いている",
    "visit": "ok",
    "cautions": [
      "入場は有料。営業時間・休業日は公式で確認する",
      "結婚式や撮影の貸切がある日は入れない場所がある",
      "ほかの来場者が写らないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "大場花菜 公式ブログ「はなまるきぶん」",
        "url": "https://ameblo.jp/equal-oba/entry-12695538822.html"
      },
      {
        "label": "Wikipedia「大理石村ロックハート城」（座標・所在地）",
        "url": "https://ja.wikipedia.org/wiki/大理石村ロックハート城"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "royal-chester-maebashi",
    "name": "アルフォンソ・ロイヤルチェスター前橋（結婚式場）",
    "prefecture": "群馬県",
    "city": "前橋市",
    "address": "群馬県前橋市",
    "lat": 36.3872,
    "lng": 139.0505,
    "precision": "facility",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "運営会社（メモリードグループ）の公式サイトが「Queens」MV のロケ地に使われたと告知している。座標は未確認（地図にピンを出さない）",
    "visit": "no-visit",
    "cautions": [
      "一般の人が自由に入れるとは限らない施設のため、地図のピン・行き方は出していません（作品との関係だけを載せています）。",
      "利用者以外の立ち入りは勧めない（外から見るだけ）",
      "結婚式・イベントの参列者や利用者が写らないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "メモリードグループ お知らせ（Queens MV のロケ地）",
        "url": "https://kanto.memolead.co.jp/info/media/002729.html"
      },
      {
        "label": "ロイヤルチェスター前橋 公式 アクセス",
        "url": "https://rc-maebashi.com/access/"
      },
      {
        "label": "国土地理院 住所検索（大友町一丁目2番の代表地点）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=群馬県前橋市大友町1-2-11"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "gunma-safari-park",
    "name": "群馬サファリパーク",
    "prefecture": "群馬県",
    "city": "富岡市",
    "address": "群馬県富岡市岡本1",
    "lat": 36.2257,
    "lng": 138.8852,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "大谷映美里の YouTube「みりにゃと申します。」の回（2026-08-16 公開）で撮影された。施設名は本人の投稿をもとにした報道（WEBザテレビジョン）で確認",
    "visit": "ok",
    "cautions": [
      "開園時間・休園日・料金は公式で確認",
      "ほかの来場者が写り込まないように撮影する",
      "車で園内をまわる施設。走行中の撮影は安全に"
    ],
    "closed": null,
    "sources": [
      {
        "label": "WEBザテレビジョン（Yahoo!ニュース。大谷映美里の Instagram 投稿を紹介、2026-08-17）",
        "url": "https://news.yahoo.co.jp/articles/62129c3a09dcc8bf5bf3cea63d38c561a879b377"
      },
      {
        "label": "大谷映美里 YouTube「みりにゃと申します。」（説明文）",
        "url": "https://www.youtube.com/watch?v=qZHV-0OGKxQ"
      },
      {
        "label": "Wikipedia（座標・住所）",
        "url": "https://ja.wikipedia.org/wiki/%E7%BE%A4%E9%A6%AC%E3%82%B5%E3%83%95%E3%82%A1%E3%83%AA%E3%83%91%E3%83%BC%E3%82%AF"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "saitama-city-hall",
    "name": "さいたま市役所",
    "prefecture": "埼玉県",
    "city": "さいたま市浦和区",
    "address": "埼玉県さいたま市浦和区常盤6-4-4",
    "lat": 35.8617,
    "lng": 139.6453,
    "precision": "facility",
    "category": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "大場花菜のさいたま観光大使の委嘱式が行われた（ASCII.jp の記事）",
    "visit": "ok",
    "cautions": [
      "市役所は業務の場。開庁時間に、ほかの来庁者の迷惑にならないように見学する",
      "庁舎内の撮影は職員の案内に従う"
    ],
    "closed": null,
    "sources": [
      {
        "label": "ASCII.jp（さいたま観光大使の委嘱式の記事、2026-10-31）",
        "url": "https://ascii.jp/elem/000/004/447/4447144/"
      },
      {
        "label": "Wikipedia（座標・住所）",
        "url": "https://ja.wikipedia.org/wiki/%E3%81%95%E3%81%84%E3%81%9F%E3%81%BE%E5%B8%82%E5%BD%B9%E6%89%80"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "anniversaire-omiya",
    "name": "アニヴェルセル 大宮（結婚式場）",
    "prefecture": "埼玉県",
    "city": "さいたま市西区",
    "address": "埼玉県さいたま市西区",
    "lat": 35.9268,
    "lng": 139.5963,
    "precision": "facility",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 MV の説明欄に「ロケーション協力：アニヴェルセル大宮」とあり、運営会社のマガジンも大宮の会場の撮影作品として紹介している。座標は未確認（地図にピンを出さない）",
    "visit": "no-visit",
    "cautions": [
      "一般の人が自由に入れるとは限らない施設のため、地図のピン・行き方は出していません（作品との関係だけを載せています）。",
      "利用者以外の立ち入りは勧めない（外から見るだけ）",
      "結婚式・イベントの参列者や利用者が写らないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 YouTube「The 5th」（説明欄）",
        "url": "https://www.youtube.com/watch?v=Q1-yYjZqk7o"
      },
      {
        "label": "アニヴェルセル omotte magazine（大宮・柏のロケ地紹介）",
        "url": "https://www.anniversaire.co.jp/brand/omotte/magazine/life/11347/"
      },
      {
        "label": "アニヴェルセル 大宮 公式 アクセス",
        "url": "https://www.anniversaire.co.jp/wedding/omiya/access/"
      },
      {
        "label": "国土地理院 住所検索（宮前町1330番地の代表地点）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=埼玉県さいたま市西区宮前町1330"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "cafe-cervin-omiya",
    "name": "café CERVIN（カフェ セルヴァン）",
    "prefecture": "埼玉県",
    "city": "さいたま市大宮区",
    "address": "埼玉県さいたま市大宮区高鼻町1-56 NRK大宮 1F",
    "lat": null,
    "lng": null,
    "precision": "unknown",
    "category": "cafe",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "大場花菜が「つなぐ旅〜東日本〜」で訪れて食事をした",
    "visit": "ok",
    "cautions": [
      "撮影目的の長居・店内での無断撮影はしない（撮るときはお店の許可を取る）",
      "営業時間・定休日は公式で確認",
      "閉店・移転していることがある"
    ],
    "closed": null,
    "sources": [
      {
        "label": "つなぐ旅〜東日本〜（cafe CERVIN＆まるまるひがしにほん編、2026-02-13）",
        "url": "https://www.experienceeastjapan.jp/other/2602002.html"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "visited",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "saitama-city-museum",
    "name": "さいたま市立博物館",
    "prefecture": "埼玉県",
    "city": "さいたま市大宮区",
    "address": "埼玉県さいたま市大宮区高鼻町2-1-2",
    "lat": 35.9113,
    "lng": 139.6316,
    "precision": "facility",
    "category": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "大場花菜が「つなぐ旅〜東日本〜」で訪れた（＝LOVE 公式Xも掲載を告知）",
    "visit": "ok",
    "cautions": [
      "開館時間・休館日は公式で確認",
      "展示室の撮影ルールに従う"
    ],
    "closed": null,
    "sources": [
      {
        "label": "つなぐ旅〜東日本〜（さいたま市立博物館編、2026-02-06）",
        "url": "https://www.experienceeastjapan.jp/other/2602001.html"
      },
      {
        "label": "Wikipedia（座標・住所）",
        "url": "https://ja.wikipedia.org/wiki/%E3%81%95%E3%81%84%E3%81%9F%E3%81%BE%E5%B8%82%E7%AB%8B%E5%8D%9A%E7%89%A9%E9%A4%A8"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "visited",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "marumaru-higashinihon",
    "name": "まるまるひがしにほん 東日本連携センター",
    "prefecture": "埼玉県",
    "city": "さいたま市大宮区",
    "address": "埼玉県さいたま市大宮区大門町1-6-1",
    "lat": 35.9074,
    "lng": 139.6256,
    "precision": "facility",
    "category": "shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "大場花菜が「つなぐ旅〜東日本〜」で訪れて特産品を買い物した",
    "visit": "ok",
    "cautions": [
      "営業時間は公式で確認",
      "店内の撮影は施設の許可を取る",
      "店内・館内での撮影は施設のルールに従い、撮影目的の長居はしない"
    ],
    "closed": null,
    "sources": [
      {
        "label": "つなぐ旅〜東日本〜（cafe CERVIN＆まるまるひがしにほん編、2026-02-13）",
        "url": "https://www.experienceeastjapan.jp/other/2602002.html"
      },
      {
        "label": "国土地理院 住所検索（公式の住所「埼玉県さいたま市大宮区大門町1-6-1」の代表地点）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E5%9F%BC%E7%8E%89%E7%9C%8C%E3%81%95%E3%81%84%E3%81%9F%E3%81%BE%E5%B8%82%E5%A4%A7%E5%AE%AE%E5%8C%BA%E5%A4%A7%E9%96%80%E7%94%BA1-6-1"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "visited",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "omiya-sonic-city",
    "name": "大宮ソニックシティ",
    "prefecture": "埼玉県",
    "city": "さいたま市大宮区",
    "address": null,
    "lat": 35.9055,
    "lng": 139.6196,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程に会場として記載",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「大宮ソニックシティ」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E5%A4%A7%E5%AE%AE%E3%82%BD%E3%83%8B%E3%83%83%E3%82%AF%E3%82%B7%E3%83%86%E3%82%A3"
      },
      {
        "label": "＝LOVE 公式 NEWS（WINTER TOUR『You all are \"My ideal\"』開催決定）",
        "url": "https://equal-love.jp/news/detail/3382"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "saitama-super-arena",
    "name": "さいたまスーパーアリーナ",
    "prefecture": "埼玉県",
    "city": "さいたま市中央区",
    "address": null,
    "lat": 35.8949,
    "lng": 139.6307,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式特設サイト・公式スケジュールに会場として記載",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「さいたまスーパーアリーナ」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E3%81%95%E3%81%84%E3%81%9F%E3%81%BE%E3%82%B9%E3%83%BC%E3%83%91%E3%83%BC%E3%82%A2%E3%83%AA%E3%83%BC%E3%83%8A"
      },
      {
        "label": "＝LOVE 公式 6周年コンサート特設サイト",
        "url": "https://equal-love.jp/feature/specialsite_6thconcert"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（ARENA TOUR 2025「～Timeless Tales～」日程一覧）",
        "url": "https://equal-love.jp/schedule/detail/8924"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "saitama-city-cultural-center",
    "name": "さいたま市文化センター",
    "prefecture": "埼玉県",
    "city": "さいたま市南区",
    "address": null,
    "lat": 35.8435,
    "lng": 139.6635,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "報道・公式 NEWS で公演会場として確認",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「さいたま市文化センター」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E3%81%95%E3%81%84%E3%81%9F%E3%81%BE%E5%B8%82%E6%96%87%E5%8C%96%E3%82%BB%E3%83%B3%E3%82%BF%E3%83%BC"
      },
      {
        "label": "音楽ナタリー（佐竹のん乃 卒業コンサート）",
        "url": "https://natalie.mu/music/news/419121"
      },
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー「全部、内緒。」開催決定）",
        "url": "https://equal-love.jp/news/detail/3931"
      },
      {
        "label": "＝LOVE 公式 NEWS（諸橋沙夏 2nd Solo concert 開催決定）",
        "url": "https://equal-love.jp/news/detail/12171"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "omiya-bonsai-art-museum",
    "name": "さいたま市大宮盆栽美術館",
    "prefecture": "埼玉県",
    "city": "さいたま市北区",
    "address": "埼玉県さいたま市北区土呂町2-24-3",
    "lat": 35.9288,
    "lng": 139.6333,
    "precision": "facility",
    "category": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "大場花菜が観光記事「つなぐ旅〜東日本〜」で訪れた（さいたま市の観光の記事）。観光大使の委嘱式でもこの訪問を話した",
    "visit": "ok",
    "cautions": [
      "開館時間・休館日（木曜）・観覧料は公式で確認",
      "館内の撮影ルールに従う"
    ],
    "closed": null,
    "sources": [
      {
        "label": "つなぐ旅〜東日本〜（さいたま市大宮盆栽美術館編、2025-11-07）",
        "url": "https://www.experienceeastjapan.jp/other/2511001.html"
      },
      {
        "label": "ASCII.jp（さいたま観光大使の委嘱式の記事、2026-10-31）",
        "url": "https://ascii.jp/elem/000/004/447/4447144/"
      },
      {
        "label": "Wikipedia（座標・住所）",
        "url": "https://ja.wikipedia.org/wiki/%E3%81%95%E3%81%84%E3%81%9F%E3%81%BE%E5%B8%82%E5%A4%A7%E5%AE%AE%E7%9B%86%E6%A0%BD%E7%BE%8E%E8%A1%93%E9%A4%A8"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "visited",
    "secondaryScopes": [
      "featured"
    ],
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "shimin-no-mori-risu-no-ie",
    "name": "市民の森「りすの家」",
    "prefecture": "埼玉県",
    "city": "さいたま市北区",
    "address": "埼玉県さいたま市北区見沼2丁目94",
    "lat": 35.9328,
    "lng": 139.6377,
    "precision": "facility",
    "category": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "大場花菜がさいたま観光大使の委嘱式の取材で、子どものころから遊びに来ていた思い出の場所として名前を挙げた（公開の公園施設）",
    "visit": "ok",
    "cautions": [
      "公園の開園時間・休園日は公式で確認",
      "動物を驚かせないように撮影する"
    ],
    "closed": null,
    "sources": [
      {
        "label": "ASCII.jp（さいたま観光大使の委嘱式の記事、2026-10-31）",
        "url": "https://ascii.jp/elem/000/004/447/4447144/"
      },
      {
        "label": "さいたま市 りすの家 案内（PDF・所在地）",
        "url": "https://www.city.saitama.lg.jp/004/001/003/001/p000088_d/fil/risunoie.pdf"
      },
      {
        "label": "国土地理院 住所検索（見沼二丁目94番地の代表地点）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=埼玉県さいたま市北区見沼2丁目94"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "featured",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "seikouen-bonsai",
    "name": "清香園（盆栽園）",
    "prefecture": "埼玉県",
    "city": "さいたま市北区",
    "address": "埼玉県さいたま市北区盆栽町268",
    "lat": 35.927,
    "lng": 139.6335,
    "precision": "facility",
    "category": "shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "大場花菜が「つなぐ旅〜東日本〜」で訪れ、ミニ盆栽の鉢を選んだ",
    "visit": "ok",
    "cautions": [
      "盆栽園はお店でもある。見学・撮影は園のルールに従う",
      "営業日・営業時間は公式で確認",
      "店内・館内での撮影は施設のルールに従い、撮影目的の長居はしない"
    ],
    "closed": null,
    "sources": [
      {
        "label": "つなぐ旅〜東日本〜（清香園・盆栽レストラン大宮編、2025-11-14）",
        "url": "https://www.experienceeastjapan.jp/other/2511002.html"
      },
      {
        "label": "国土地理院 住所検索（公式の住所「埼玉県さいたま市北区盆栽町268」の代表地点）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E5%9F%BC%E7%8E%89%E7%9C%8C%E3%81%95%E3%81%84%E3%81%9F%E3%81%BE%E5%B8%82%E5%8C%97%E5%8C%BA%E7%9B%86%E6%A0%BD%E7%94%BA268"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "visited",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "bonsai-restaurant-omiya",
    "name": "盆栽レストラン大宮",
    "prefecture": "埼玉県",
    "city": "さいたま市北区",
    "address": "埼玉県さいたま市北区土呂町2-6-8 飯沼ビル1F",
    "lat": 35.9294,
    "lng": 139.6322,
    "precision": "facility",
    "category": "restaurant",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "大場花菜が「つなぐ旅〜東日本〜」で訪れて食事をした（お店の公式サイトも掲載を告知）",
    "visit": "ok",
    "cautions": [
      "撮影目的の長居・店内での無断撮影はしない（撮るときはお店の許可を取る）",
      "営業時間・定休日は公式で確認",
      "閉店・移転していることがある"
    ],
    "closed": null,
    "sources": [
      {
        "label": "つなぐ旅〜東日本〜（清香園・盆栽レストラン大宮編、2025-11-14）",
        "url": "https://www.experienceeastjapan.jp/other/2511002.html"
      },
      {
        "label": "盆栽レストラン大宮 公式サイト（住所）",
        "url": "https://bonsairestaurant-omiya.com/"
      },
      {
        "label": "国土地理院 住所検索（公式の住所「埼玉県さいたま市北区土呂町2-6-8」の代表地点）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E5%9F%BC%E7%8E%89%E7%9C%8C%E3%81%95%E3%81%84%E3%81%9F%E3%81%BE%E5%B8%82%E5%8C%97%E5%8C%BA%E5%9C%9F%E5%91%82%E7%94%BA2-6-8"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "visited",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "aeon-laketown",
    "name": "イオンレイクタウン（mori）",
    "prefecture": "埼玉県",
    "city": "越谷市",
    "address": "埼玉県越谷市レイクタウン",
    "lat": 35.879,
    "lng": 139.826,
    "precision": "area",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "復興庁のイベントに諸橋沙夏・大場花菜が出演した（記事で確認）。座標は Wikipedia のモール全体の代表地点",
    "visit": "ok",
    "cautions": [
      "ふだんは商業施設。イベントの開催日以外は特設の会場は無い",
      "店内の撮影はお店の許可を取る"
    ],
    "closed": null,
    "sources": [
      {
        "label": "gzn.tokyo（復興庁イベントの記事、2024-12-11）",
        "url": "https://gzn.tokyo/25084"
      },
      {
        "label": "Wikipedia（座標・住所）",
        "url": "https://ja.wikipedia.org/wiki/%E3%82%A4%E3%82%AA%E3%83%B3%E3%83%AC%E3%82%A4%E3%82%AF%E3%82%BF%E3%82%A6%E3%83%B3"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "koshigaya-golf-club",
    "name": "KOSHIGAYA GOLF CLUB【PGM】",
    "prefecture": "埼玉県",
    "city": "吉川市",
    "address": "埼玉県吉川市",
    "lat": 35.8895,
    "lng": 139.8859,
    "precision": "facility",
    "category": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "音嶋莉沙のゴルフ連載の最終回で、コースデビューをしたゴルフ場として名前が出ている（Pop'n'Roll）",
    "visit": "no-visit",
    "cautions": [
      "一般の人が自由に入れるとは限らない施設のため、地図のピン・行き方は出していません（作品との関係だけを載せています）。",
      "ゴルフ場はプレーする人のための施設。利用者以外はコースに立ち入らない",
      "プレーするときは予約が必要"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Pop'n'Roll 連載「＝LOVE 音嶋莉沙 ゴルフはじめました！」第11回（2021-10-28）",
        "url": "https://popnroll.tv/articles/21211"
      },
      {
        "label": "PGM 公式（KOSHIGAYA GOLF CLUB アクセス・住所）",
        "url": "https://booking.pacificgolf.co.jp/?p=guide.access_map&cc_id=54"
      },
      {
        "label": "国土地理院 住所検索（公式の住所「埼玉県吉川市吉屋525」の代表地点）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E5%9F%BC%E7%8E%89%E7%9C%8C%E5%90%89%E5%B7%9D%E5%B8%82%E5%90%89%E5%B1%8B525"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "visited",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "boat-race-toda",
    "name": "ボートレース戸田",
    "prefecture": "埼玉県",
    "city": "戸田市",
    "address": null,
    "lat": 35.803,
    "lng": 139.6585,
    "precision": "facility",
    "category": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "ボートレース部の動画の説明欄に「撮影協力：ボートレース戸田」と明記",
    "visit": "ok",
    "cautions": [
      "舟券の購入は20歳以上",
      "レースの開催日・時間は公式で確認",
      "場内での撮影は施設のルールに従う"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=N8QKi65-cXA"
      },
      {
        "label": "Wikipedia（座標）",
        "url": "https://ja.wikipedia.org/wiki/%E6%88%B8%E7%94%B0%E7%AB%B6%E8%89%87%E5%A0%B4"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "tokorozawa-shinmeisha",
    "name": "所澤神明社",
    "prefecture": "埼玉県",
    "city": "所沢市",
    "address": "埼玉県所沢市宮本町",
    "lat": 35.7942,
    "lng": 139.4633,
    "precision": "facility",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "複数のファンのロケ地ブログが同じ神社を挙げ、鳥居や階段が MV の場面と一致すると書いている（公式の発表はない）",
    "visit": "ok",
    "cautions": [
      "参拝の妨げにならないようにする",
      "撮影時は参拝者など周りの人が写らないようにする",
      "祭事・行事の日は混雑する"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（夏祭り恋慕う）",
        "url": "https://miruwz7.blog.jp/archives/20793769.html"
      },
      {
        "label": "ファンのロケ地巡りブログ（夏祭り恋慕う）",
        "url": "https://ameblo.jp/hkt48dena/entry-12712567652.html"
      },
      {
        "label": "Wikipedia「所澤神明社」（座標・所在地）",
        "url": "https://ja.wikipedia.org/wiki/所澤神明社"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "taito-beach",
    "name": "太東海水浴場",
    "prefecture": "千葉県",
    "city": "いすみ市",
    "address": "千葉県いすみ市岬町中原",
    "lat": 35.329,
    "lng": 140.4,
    "precision": "area",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "複数のファンのロケ地ブログが、浜辺のダンスなどの場面をここと挙げている（公式の発表はない）。座標は未確認（地図にピンを出さない）",
    "visit": "ok",
    "cautions": [
      "海辺では天候・波・潮の満ち引きに注意する",
      "地元の方や海水浴客の迷惑にならないようにする",
      "撮影時は周りの人が写らないようにする",
      "近くの漁港では漁業関係者の作業の妨げにならないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（海とレモンティー）",
        "url": "https://miruwz7.blog.jp/archives/25154574.html"
      },
      {
        "label": "ロケ地調査ブログ mqa（海とレモンティー）",
        "url": "https://mqa.jp/equallove-sealemontea-mv-filminglocation-where/"
      },
      {
        "label": "ちば観光ナビ（千葉県公式観光サイト）太東海水浴場（所在地・地図）",
        "url": "https://maruchiba.jp/spot/detail_10688.html"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "mori-no-hall-21",
    "name": "松戸市文化会館 森のホール21",
    "prefecture": "千葉県",
    "city": "松戸市",
    "address": "千葉県松戸市千駄堀646-4",
    "lat": 35.7993,
    "lng": 139.9406,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程に会場として記載（座標は施設公式サイトの地図）",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「森のホール21」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E6%A3%AE%E3%81%AE%E3%83%9B%E3%83%BC%E3%83%AB21"
      },
      {
        "label": "松戸市文化会館（森のホール21）公式 アクセス（地図）",
        "url": "https://www.morinohall21.com/access/"
      },
      {
        "label": "＝LOVE 公式 NEWS（WINTER TOUR『You all are \"My ideal\"』開催決定）",
        "url": "https://equal-love.jp/news/detail/3382"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "festival-walk-soga",
    "name": "フェスティバルウォーク蘇我（ハーバーシティ蘇我）",
    "prefecture": "千葉県",
    "city": "千葉市中央区",
    "address": "千葉県千葉市中央区川崎町",
    "lat": 35.5928,
    "lng": 140.1177,
    "precision": "facility",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "複数のファンのロケ地ブログが、ハーバーシティ蘇我の一角（フェスティバルウォーク蘇我）を挙げている（公式の発表はない）",
    "visit": "ok",
    "cautions": [
      "営業中の施設なので、撮影目的の長居・店内での無断撮影はしない",
      "営業時間・定休日は公式で確認する",
      "駐車場で撮影しない"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（ドライブ デート 都内）",
        "url": "https://miruwz7.blog.jp/archives/22612563.html"
      },
      {
        "label": "ファンの歌割・ロケ地ブログ（ドライブ デート 都内）",
        "url": "https://ameblo.jp/tanmen2021/entry-12829922574.html"
      },
      {
        "label": "Wikipedia「ハーバーシティ蘇我」（フェスティバルウォーク蘇我の座標）",
        "url": "https://ja.wikipedia.org/wiki/ハーバーシティ蘇我"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "soga-sports-park",
    "name": "千葉市蘇我スポーツ公園",
    "prefecture": "千葉県",
    "city": "千葉市中央区",
    "address": null,
    "lat": 35.576,
    "lng": 140.123,
    "precision": "area",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "報道で ROCK IN JAPAN FESTIVAL 2026 の会場と＝LOVE の出演を確認",
    "visit": "ok",
    "cautions": [
      "フェスのステージは開催期間だけの仮設です。",
      "公園・競技施設の決まりに従ってください。試合・催しの日は混雑します。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「千葉市蘇我スポーツ公園」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E5%8D%83%E8%91%89%E5%B8%82%E8%98%87%E6%88%91%E3%82%B9%E3%83%9D%E3%83%BC%E3%83%84%E5%85%AC%E5%9C%92"
      },
      {
        "label": "Mikiki（ROCK IN JAPAN FESTIVAL 2026 ＝LOVE レポート）",
        "url": "https://mikiki.tokyo.jp/articles/-/46165"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "zozo-marine-stadium",
    "name": "ZOZOマリンスタジアム",
    "prefecture": "千葉県",
    "city": "千葉市美浜区",
    "address": null,
    "lat": 35.6452,
    "lng": 140.0309,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "野口衣織が千葉ロッテマリーンズの試合で始球式を務めた（パ・リーグ公式の記事）／パ・リーグ公式サイトの記事で、2023年9月25日に野口衣織がここで始球式をしたと確認",
    "visit": "ok",
    "cautions": [
      "イベント開催日は混雑する",
      "施設のルールに従って撮影する",
      "試合・イベントの日は混雑する",
      "入場にチケットが要る日がある（公式で確認）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "パ・リーグ公式（始球式の記事）",
        "url": "https://pacificleague.com/en/news/2023/9/10024203"
      },
      {
        "label": "Wikipedia（座標）",
        "url": "https://ja.wikipedia.org/wiki/%E5%8D%83%E8%91%89%E3%83%9E%E3%83%AA%E3%83%B3%E3%82%B9%E3%82%BF%E3%82%B8%E3%82%A2%E3%83%A0"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "makuhari-event-hall",
    "name": "幕張メッセ 幕張イベントホール",
    "prefecture": "千葉県",
    "city": "千葉市美浜区",
    "address": null,
    "lat": 35.6483,
    "lng": 140.0347,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love",
      "not-equal-me",
      "nearly-equal-joy"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS・報道で公演会場として確認（座標は幕張メッセの代表地点）",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「幕張メッセ」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E5%B9%95%E5%BC%B5%E3%83%A1%E3%83%83%E3%82%BB"
      },
      {
        "label": "＝LOVE 公式 NEWS（4th ANNIVERSARY 物販情報・会場）",
        "url": "https://equal-love.jp/news/detail/4518"
      },
      {
        "label": "音楽ナタリー（イコノイジョイ 2022 レポート）",
        "url": "https://natalie.mu/music/news/484094"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "lala-arena-tokyo-bay",
    "name": "LaLa arena TOKYO-BAY",
    "prefecture": "千葉県",
    "city": "船橋市",
    "address": null,
    "lat": 35.6837,
    "lng": 139.9895,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式スケジュール・公式特設サイトに会場として記載",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「LaLa arena TOKYO-BAY」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/LaLa_arena_TOKYO-BAY"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（ARENA TOUR 2025「～Timeless Tales～」日程一覧）",
        "url": "https://equal-love.jp/schedule/detail/8924"
      },
      {
        "label": "＝LOVE 公式 8周年ツアー特設サイト（SCHEDULE）",
        "url": "https://equal-love.jp/feature/specialsite_8thconcert"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "sodegaura-seaside-park",
    "name": "袖ケ浦海浜公園",
    "prefecture": "千葉県",
    "city": "袖ケ浦市",
    "address": "千葉県袖ケ浦市南袖36",
    "lat": 35.4556,
    "lng": 139.9533,
    "precision": "facility",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "複数のファンのロケ地サイトが同じ公園を挙げている（公式の発表はない）",
    "visit": "ok",
    "cautions": [
      "通行や利用者の妨げにならないようにする",
      "撮影時は周りの人が写らないようにする",
      "海沿いは風が強い日がある"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（夏名残サマーチューン）",
        "url": "https://miruwz7.blog.jp/archives/30686554.html"
      },
      {
        "label": "ロケ地紹介サイト（夏名残サマーチューン）",
        "url": "https://filminglocation-star.com/natsunagori/"
      },
      {
        "label": "Wikipedia「袖ケ浦海浜公園」（座標）",
        "url": "https://ja.wikipedia.org/wiki/袖ケ浦海浜公園"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "haraoka-pier",
    "name": "原岡桟橋（岡本桟橋）",
    "prefecture": "千葉県",
    "city": "南房総市",
    "address": "千葉県南房総市富浦町原岡",
    "lat": 35.0442,
    "lng": 139.8314,
    "precision": "facility",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "複数のファンのロケ地ブログが、MV 終盤の夜の桟橋の場面をここと挙げている",
    "visit": "ok",
    "cautions": [
      "桟橋には柵がないので転落に注意する",
      "夕方は撮影する人で混雑する",
      "漁業や地元の方の妨げにならないようにする",
      "撮影時は周りの人が写らないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（真夜中マーメイド）",
        "url": "https://miruwz7.blog.jp/archives/20794177.html"
      },
      {
        "label": "ファンの聖地巡礼記（真夜中マーメイド）",
        "url": "https://ameblo.jp/nukuida/entry-12769415354.html"
      },
      {
        "label": "Wikipedia「原岡桟橋」（座標・所在地）",
        "url": "https://ja.wikipedia.org/wiki/原岡桟橋"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "kazusaminato-beach",
    "name": "上総湊港海浜公園・上総湊海水浴場",
    "prefecture": "千葉県",
    "city": "富津市",
    "address": "千葉県富津市湊",
    "lat": null,
    "lng": null,
    "precision": "unknown",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "佐々木舞香「真夜中マーメイド」MV について、複数のファンのロケ地ブログがこの海辺を挙げている（「夏名残サマーチューン」MV にも出るとするブログが1件あるが、確かめきれないので載せていない）。座標は未確認（地図にピンを出さない）",
    "visit": "ok",
    "cautions": [
      "海辺では天候・波・潮の満ち引きに注意する",
      "地元の方や海水浴客の迷惑にならないようにする",
      "撮影時は周りの人が写らないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（真夜中マーメイド）",
        "url": "https://miruwz7.blog.jp/archives/20794177.html"
      },
      {
        "label": "ファンの聖地巡礼記（真夜中マーメイド）",
        "url": "https://ameblo.jp/nukuida/entry-12769415354.html"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（夏名残サマーチューン）",
        "url": "https://miruwz7.blog.jp/archives/30686554.html"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "mitsui-outlet-park-kisarazu",
    "name": "三井アウトレットパーク 木更津",
    "prefecture": "千葉県",
    "city": "木更津市",
    "address": null,
    "lat": 35.4353,
    "lng": 139.935,
    "precision": "facility",
    "category": "shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "東京ドーム公演の開催記念コラボ（2027-01-08〜01-20）の実施施設として、＝LOVE 公式のお知らせ（NEWS 12569）・三井アウトレットパークの特設ページ・施設のイベントページに名前がある。メンバーが買い物をした動画は「木更津のアウトレット」とだけあり、施設名の明記はない（来訪はファンの調査による推定）",
    "visit": "ok",
    "cautions": [
      "営業時間は公式で確認",
      "休日は混雑する",
      "店内・館内での撮影は施設のルールに従い、撮影目的の長居はしない"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設に木更津）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "三井アウトレットパーク 木更津 イベントページ（＝LOVE コラボの内容）",
        "url": "https://mitsui-shopping-park.com/mop/kisarazu/event/3701760.html",
        "kind": "facility"
      },
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=q2Z_6VpPb0g"
      },
      {
        "label": "Wikipedia（座標）",
        "url": "https://ja.wikipedia.org/wiki/%E4%B8%89%E4%BA%95%E3%82%A2%E3%82%A6%E3%83%88%E3%83%AC%E3%83%83%E3%83%88%E3%83%91%E3%83%BC%E3%82%AF%20%E6%9C%A8%E6%9B%B4%E6%B4%A5"
      }
    ],
    "lastChecked": "2026-12-26",
    "confirmScope": "featured",
    "addedOn": "2026-12-03",
    "addedIn": "v428",
    "secondaryScopes": [
      "fan-estimate"
    ]
  },
  {
    "spotId": "boat-race-edogawa",
    "name": "ボートレース江戸川",
    "prefecture": "東京都",
    "city": "江戸川区",
    "address": null,
    "lat": 35.6927,
    "lng": 139.8615,
    "precision": "facility",
    "category": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "ボートレース部の動画の説明欄に「撮影協力 ボートレース江戸川」と明記",
    "visit": "ok",
    "cautions": [
      "舟券の購入は20歳以上",
      "レースの開催日・時間は公式で確認",
      "場内での撮影は施設のルールに従う"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=gYQzD0hFPvI"
      },
      {
        "label": "Wikipedia（座標）",
        "url": "https://ja.wikipedia.org/wiki/%E6%B1%9F%E6%88%B8%E5%B7%9D%E7%AB%B6%E8%89%87%E5%A0%B4"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "toyota-arena-tokyo",
    "name": "TOYOTA ARENA TOKYO",
    "prefecture": "東京都",
    "city": "江東区",
    "address": null,
    "lat": 35.6264,
    "lng": 139.7831,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS の公演告知に会場として記載",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「TOYOTA ARENA TOKYO」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/TOYOTA_ARENA_TOKYO"
      },
      {
        "label": "＝LOVE 公式 NEWS（9周年コンサート 開催決定）",
        "url": "https://equal-love.jp/news/detail/11612"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "zepp-divercity-tokyo",
    "name": "Zepp DiverCity（TOKYO）",
    "prefecture": "東京都",
    "city": "江東区",
    "address": "東京都江東区青海1-1-10 ダイバーシティ東京プラザ",
    "lat": 35.625,
    "lng": 139.7733,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS のイベント告知に会場として記載（座標は Zepp 公式サイトの地図）",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "商業施設（ダイバーシティ東京プラザ）の中にあります。施設の営業時間・決まりに従ってください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Zepp DiverCity 公式サイト（所在地・地図）",
        "url": "https://www.zepp.co.jp/hall/divercity/"
      },
      {
        "label": "＝LOVE 公式 NEWS（デビュー1周年記念プレミアムイベント）",
        "url": "https://equal-love.jp/news/detail/776"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "zepp-tokyo",
    "name": "Zepp Tokyo（閉館・旧パレットタウン）",
    "prefecture": "東京都",
    "city": "江東区",
    "address": null,
    "lat": 35.626,
    "lng": 139.781,
    "precision": "area",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程に会場として記載。Zepp Tokyo は2022年1月1日に閉館、パレットタウンも2022年8月31日に営業終了（座標はパレットタウンの代表地点）",
    "visit": "outside-only",
    "cautions": [
      "閉館した会場です。建物・跡地には入れません。",
      "周辺は再開発が進んでいます。工事区域や立入禁止の表示に従ってください。"
    ],
    "closed": "closed",
    "sources": [
      {
        "label": "Wikipedia「パレットタウン」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E3%83%91%E3%83%AC%E3%83%83%E3%83%88%E3%82%BF%E3%82%A6%E3%83%B3"
      },
      {
        "label": "Wikipedia「Zepp」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/Zepp"
      },
      {
        "label": "＝LOVE 公式 NEWS（ファーストツアー「今、この船に乗れ！」）",
        "url": "https://equal-love.jp/news/detail/1358"
      },
      {
        "label": "＝LOVE 公式 NEWS（冬の全国ツアー「866」公演スケジュール）",
        "url": "https://equal-love.jp/news/detail/2322"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "facilityState": {
      "status": "closed",
      "since": "2022-01-01",
      "sameViewPossible": false,
      "note": "2021年12月31日の公演を最後に、2022年1月1日で営業を終えた（パレットタウンの一部）。建物・跡地には入れない",
      "sources": [
        {
          "label": "Zepp ホールネットワーク 公式（Zepp Tokyo 2022年1月1日で営業終了へ）",
          "url": "https://www.zepp.co.jp/news/zepp-tokyo/4586/"
        },
        {
          "label": "Zepp ホールネットワーク 公式（Thanks＆So Long 12/31 をもって営業終了）",
          "url": "https://www.zepp.co.jp/news/zepp-tokyo/4901/"
        }
      ]
    },
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "tokyo-teleport-station",
    "name": "東京テレポート駅前",
    "prefecture": "東京都",
    "city": "江東区",
    "address": null,
    "lat": 35.6275,
    "lng": 139.779,
    "precision": "facility",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "複数のファンのロケ地ブログが、MV 冒頭の場面を東京テレポート駅前としている（公式の発表はない）",
    "visit": "ok",
    "cautions": [
      "駅の利用者・乗り降りの妨げにならないようにする",
      "ホームでの撮影は鉄道会社のルールと駅係員の指示に従う",
      "撮影時は周りの人が写らないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（ドライブ デート 都内）",
        "url": "https://miruwz7.blog.jp/archives/22612563.html"
      },
      {
        "label": "ファンの歌割・ロケ地ブログ（ドライブ デート 都内）",
        "url": "https://ameblo.jp/tanmen2021/entry-12829922574.html"
      },
      {
        "label": "Wikidata「東京テレポート駅」（座標）",
        "url": "https://www.wikidata.org/wiki/Q906738"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "ariake-arena",
    "name": "有明アリーナ",
    "prefecture": "東京都",
    "city": "江東区",
    "address": null,
    "lat": 35.6436,
    "lng": 139.7943,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのツアー日程・レーベルのプレスリリースに会場として記載",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「有明アリーナ」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E6%9C%89%E6%98%8E%E3%82%A2%E3%83%AA%E3%83%BC%E3%83%8A"
      },
      {
        "label": "＝LOVE 公式 NEWS（アリーナツアー2024 開催決定・日程）",
        "url": "https://equal-love.jp/news/detail/7413"
      },
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ）アリーナツアー2024 ファイナル",
        "url": "https://prtimes.jp/main/html/rd/p/000004153.000013546.html"
      },
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ）ARENA TOUR 2025 ファイナル・追加公演発表",
        "url": "https://prtimes.jp/main/html/rd/p/000004526.000013546.html"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "akasaka-sauna",
    "name": "アカサカサウナ（完全個室プライベートサウナ）",
    "prefecture": "東京都",
    "city": "港区",
    "address": "東京都港区赤坂3-10-17 マーカスビル 4F",
    "lat": 35.6759,
    "lng": 139.7368,
    "precision": "facility",
    "category": "onsen",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "動画の説明欄に「撮影協力：アカサカサウナ」と明記。施設の公式サイトで住所を確認（座標は番地の街区）",
    "visit": "ok",
    "cautions": [
      "完全予約制（施設の案内）",
      "利用者以外は立ち入らない",
      "店内・館内での撮影は施設のルールに従い、撮影目的の長居はしない",
      "浴室・脱衣所など撮影できない場所では撮影しない"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=8qjA3g5OpAo"
      },
      {
        "label": "アカサカサウナ 公式サイト",
        "url": "https://www.private-sauna.jp/"
      },
      {
        "label": "国土地理院 住所検索（座標）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "visitCondition": "reservation",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "fcg-building-odaiba",
    "name": "フジテレビ本社ビル（FCGビル）",
    "prefecture": "東京都",
    "city": "港区",
    "address": "東京都港区台場",
    "lat": 35.6269,
    "lng": 139.7744,
    "precision": "facility",
    "category": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "動画の説明欄に、お台場のフジテレビ本社屋で開かれた『オダイバ恐竜博覧会2024』へ行ったと明記",
    "visit": "ok",
    "cautions": [
      "見学できるのは一般公開のエリアだけ",
      "イベントは期間限定。今は開催していない"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=aHO9nNp2I-c"
      },
      {
        "label": "Wikipedia（座標）",
        "url": "https://ja.wikipedia.org/wiki/FCG%E3%83%93%E3%83%AB"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "tokyo-tower",
    "name": "東京タワー",
    "prefecture": "東京都",
    "city": "港区",
    "address": "東京都港区芝公園",
    "lat": 35.6586,
    "lng": 139.7456,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "動画の説明欄に「撮影協力：ドライブインお化け屋敷 in 東京タワー」と明記",
    "visit": "ok",
    "cautions": [
      "展望台は有料。営業時間は公式で確認",
      "お化け屋敷のイベントは期間限定。今は開催していない"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=f7P0TY-Cin4"
      },
      {
        "label": "Wikipedia（座標）",
        "url": "https://ja.wikipedia.org/wiki/%E6%9D%B1%E4%BA%AC%E3%82%BF%E3%83%AF%E3%83%BC"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "shinagawa-stellar-ball",
    "name": "品川プリンスホテル ステラボール",
    "prefecture": "東京都",
    "city": "港区",
    "address": null,
    "lat": 35.628,
    "lng": 139.7353,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love",
      "not-equal-me",
      "nearly-equal-joy"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS のイベント告知に会場として記載。品川プリンスホテルに併設のライブホール（座標はホテルの代表地点）",
    "visit": "outside-only",
    "cautions": [
      "ホテルの施設内にあるホールです。公演日以外は、宿泊客・利用者の迷惑にならないよう外から見るだけにしてください。",
      "公演日・イベント開催日は周辺が大変混雑します。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「品川プリンスホテル」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E5%93%81%E5%B7%9D%E3%83%97%E3%83%AA%E3%83%B3%E3%82%B9%E3%83%9B%E3%83%86%E3%83%AB"
      },
      {
        "label": "＝LOVE 公式 NEWS（イコノイジョイ大感謝祭 開催決定）",
        "url": "https://equal-love.jp/news/detail/7012"
      },
      {
        "label": "THE FIRST TIMES（諸橋沙夏 ソロコンサート レポート）",
        "url": "https://www.thefirsttimes.jp/report/0000326233/"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "lodgingUse": "venue",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "roppongi-hills",
    "name": "六本木ヒルズ",
    "prefecture": "東京都",
    "city": "港区",
    "address": "東京都港区六本木",
    "lat": 35.66,
    "lng": 139.73,
    "precision": "facility",
    "category": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "ハンバーガー部の動画の説明欄に「撮影協力 六本木ヒルズ」と2軒の店名が明記",
    "visit": "ok",
    "cautions": [
      "撮影目的の長居・店内での無断撮影はしない",
      "営業時間・定休日は公式で確認"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=LXebPFtWQhE"
      },
      {
        "label": "Wikipedia（座標）",
        "url": "https://ja.wikipedia.org/wiki/%E5%85%AD%E6%9C%AC%E6%9C%A8%E3%83%92%E3%83%AB%E3%82%BA"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "tokyo-idol-festival-odaiba-aomi-area",
    "name": "TOKYO IDOL FESTIVAL 会場（お台場・青海周辺エリア）",
    "prefecture": "東京都",
    "city": "港区・江東区",
    "address": null,
    "lat": 35.63,
    "lng": 139.775,
    "precision": "area",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "報道で TIF の開催場所（お台場・青海周辺エリア）と＝LOVE の出演を確認。ステージは年ごとに変わる",
    "visit": "ok",
    "cautions": [
      "TIF のステージは年ごとに場所が変わり、仮設ステージもあります。フェス期間以外にステージはありません。",
      "フェス当日はチケットが必要なエリアがあります。開催年の公式エリアマップで確認してください。",
      "公演日・イベント開催日は周辺が大変混雑します。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「お台場」（エリアの代表地点）",
        "url": "https://ja.wikipedia.org/wiki/%E3%81%8A%E5%8F%B0%E5%A0%B4"
      },
      {
        "label": "音楽ナタリー（TOKYO IDOL FESTIVAL 2017 出演）",
        "url": "https://natalie.mu/music/news/241232"
      },
      {
        "label": "THE FIRST TIMES（TIF2024 ＝LOVE ライブレポート）",
        "url": "https://www.thefirsttimes.jp/report/0000464059/"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "line-cube-shibuya",
    "name": "LINE CUBE SHIBUYA（渋谷公会堂）",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": null,
    "lat": 35.6643,
    "lng": 139.6978,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程に会場として記載。命名権による名称で、正式名は渋谷公会堂",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「渋谷公会堂」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E6%B8%8B%E8%B0%B7%E5%85%AC%E4%BC%9A%E5%A0%82"
      },
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー2022 開催決定）",
        "url": "https://equal-love.jp/news/detail/4971"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "miyashita-park",
    "name": "MIYASHITA PARK（宮下公園）",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": "東京都渋谷区神宮前6-20-10",
    "lat": 35.6612,
    "lng": 139.7017,
    "precision": "facility",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "複数のファンのブログが、17th シングルのジャケット写真の撮影地として同じ公園の階段まわりを挙げている（公式の発表はない）",
    "visit": "ok",
    "cautions": [
      "通行や利用者の妨げにならないようにする",
      "撮影時は周りの人が写らないようにする",
      "商業施設と一体の公園。店舗内での無断撮影はしない"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（絶対アイドル辞めないで ジャケ写）",
        "url": "https://miruwz7.blog.jp/archives/24811015.html"
      },
      {
        "label": "ファンの聖地巡礼ブログ（絶対アイドル辞めないで ジャケ写）",
        "url": "https://ameblo.jp/jeyayu/entry-12863168456.html"
      },
      {
        "label": "Wikipedia「MIYASHITA PARK」（座標）",
        "url": "https://ja.wikipedia.org/wiki/MIYASHITA_PARK"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "shibuya-109",
    "name": "SHIBUYA109 渋谷店",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": "東京都渋谷区道玄坂2-29-1",
    "lat": 35.6594,
    "lng": 139.699,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "コラボ情報サイトの記事で B1F での「CINNAMOROLL=LOVE POP UP STORE」開催を確認（当時の公式特設ページは今は開けない）",
    "visit": "ok",
    "cautions": [
      "営業時間は公式で確認",
      "コラボ・イベントは期間限定。今は開催していない",
      "店内・館内での撮影は施設のルールに従い、撮影目的の長居はしない"
    ],
    "closed": null,
    "sources": [
      {
        "label": "コラボカフェ（情報サイトの記事）",
        "url": "https://collabo-cafe.com/events/collabo/cinnamoroll-equal-love-pop-up-store-shibuya109-2020/"
      },
      {
        "label": "Wikipedia（座標）",
        "url": "https://ja.wikipedia.org/wiki/109%20(%E5%95%86%E6%A5%AD%E6%96%BD%E8%A8%AD)"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "featured",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "balconiwa-sendagaya",
    "name": "STEAK HOUSE & BBQ BALCONIWA",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": "東京都渋谷区千駄ヶ谷4-10-4 千駄ヶ谷グリーンランドビル 4F",
    "lat": 35.6799,
    "lng": 139.7064,
    "precision": "facility",
    "category": "restaurant",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "動画の説明欄に「撮影協力 STEAK HOUSE & BBQ BALCONIWA」と明記。店の公式サイトで住所を確認",
    "visit": "ok",
    "cautions": [
      "撮影目的の長居・店内での無断撮影はしない",
      "営業時間・定休日は公式で確認"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=Ev-wsPc9Q68"
      },
      {
        "label": "BALCONIWA 公式サイト",
        "url": "https://balconiwa.com/"
      },
      {
        "label": "国土地理院 住所検索（座標）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "adores-shibuya",
    "name": "アドアーズ渋谷店",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": "東京都渋谷区宇田川町13-11 KN渋谷1ビル",
    "lat": 35.6613,
    "lng": 139.6981,
    "precision": "facility",
    "category": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "動画の説明欄に「撮影協力店：アドアーズ渋谷店」と明記。店の公式ページで住所を確認",
    "visit": "ok",
    "cautions": [
      "撮影目的の長居・店内での無断撮影はしない",
      "営業時間・定休日は公式で確認",
      "ゲームセンターは年齢による入店時間の決まりがある"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=UWWD5Q1m7yk"
      },
      {
        "label": "アドアーズ渋谷店 公式ページ",
        "url": "https://www.adores.jp/tenpo/shibuya.html"
      },
      {
        "label": "国土地理院 住所検索（座標）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "ishigamaya-goku-burger",
    "name": "いしがまや GOKU BURGER",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": "東京都渋谷区神宮前5-8-5 ジュビリープラザビル 2F",
    "lat": 35.667,
    "lng": 139.7083,
    "precision": "facility",
    "category": "restaurant",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "ハンバーガー部の動画の説明欄に「撮影協力：いしがまや GOKU BURGER」と住所が明記。店の公式ページで営業を確認",
    "visit": "ok",
    "cautions": [
      "撮影目的の長居・店内での無断撮影はしない",
      "営業時間・定休日は公式で確認"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=evDdxOemuh8"
      },
      {
        "label": "店の公式ページ",
        "url": "https://kichiri.jp/ishigamaya/gokuburger-omotesando/"
      },
      {
        "label": "国土地理院 住所検索（座標）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "laforet-harajuku",
    "name": "ラフォーレ原宿",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": "東京都渋谷区神宮前",
    "lat": 35.6691,
    "lng": 139.7055,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式ニュースで「＝LOVE POPUP SHOP」の会場（5階 MAKE THE STAGE）として告知",
    "visit": "ok",
    "cautions": [
      "営業時間は公式で確認",
      "コラボ・イベントは期間限定。今は開催していない",
      "店内・館内での撮影は施設のルールに従い、撮影目的の長居はしない"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式ニュース",
        "url": "https://equal-love.jp/news/detail/7682"
      },
      {
        "label": "Wikipedia（座標）",
        "url": "https://ja.wikipedia.org/wiki/%E3%83%A9%E3%83%95%E3%82%A9%E3%83%BC%E3%83%AC%E5%8E%9F%E5%AE%BF"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "featured",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "yoyogi-national-gymnasium",
    "name": "国立代々木競技場 第一体育館",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": null,
    "lat": 35.6678,
    "lng": 139.7001,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式特設サイト・公式スケジュールに会場として記載",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「国立代々木競技場」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E5%9B%BD%E7%AB%8B%E4%BB%A3%E3%80%85%E6%9C%A8%E7%AB%B6%E6%8A%80%E5%A0%B4"
      },
      {
        "label": "＝LOVE 公式 5周年コンサート特設サイト",
        "url": "https://equal-love.jp/feature/specialsite_5thconcert"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（ARENA TOUR 2025「～Timeless Tales～」日程一覧）",
        "url": "https://equal-love.jp/schedule/detail/8924"
      },
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ）ARENA TOUR 2025 ファイナル・追加公演発表",
        "url": "https://prtimes.jp/main/html/rd/p/000004526.000013546.html"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "harajuku-takeshita-dori",
    "name": "竹下通り（原宿）",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": "東京都渋谷区神宮前1丁目",
    "lat": 35.671,
    "lng": 139.705,
    "precision": "area",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "原宿ロケの動画の説明欄に「撮影協力：WEGO原宿竹下通り店」、題名に竹下通りと明記",
    "visit": "ok",
    "cautions": [
      "休日は大変混雑する。通りの真ん中で立ち止まらない",
      "店内での無断撮影はしない"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=KFN1BkBzQ88"
      },
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=JCPvDX7y3-k"
      },
      {
        "label": "Wikipedia（座標）",
        "url": "https://ja.wikipedia.org/wiki/%E7%AB%B9%E4%B8%8B%E9%80%9A%E3%82%8A"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-in-area",
    "secondaryScopes": [
      "filmed-at-facility"
    ],
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "neko-cafe-mocha-shibuya-koen-dori",
    "name": "猫カフェ MOCHA（モカラウンジ）渋谷公園通り店",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": "東京都渋谷区神南1-16-3 ブル・ヴァールビル 5F",
    "lat": 35.663,
    "lng": 139.6997,
    "precision": "facility",
    "category": "cafe",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "動画の説明欄に「撮影協力：猫カフェMOCHA 渋谷公園通り店」と明記。店の公式ページで住所を確認",
    "visit": "ok",
    "cautions": [
      "撮影目的の長居・店内での無断撮影はしない",
      "営業時間・定休日は公式で確認",
      "入店は中学生以上（店の案内）",
      "猫の撮影は店のルールに従う"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=uHpPxEV3Qss"
      },
      {
        "label": "猫カフェ MOCHA 店舗ページ",
        "url": "https://catmocha.jp/shop/shibuyakoendori/"
      },
      {
        "label": "国土地理院 住所検索（座標）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "rose-muse-lumine-est-shinjuku",
    "name": "Rosé Muse ルミネエスト新宿店",
    "prefecture": "東京都",
    "city": "新宿区",
    "address": "東京都新宿区新宿3-38-1 ルミネエスト新宿 B1F",
    "lat": 35.6912,
    "lng": 139.7011,
    "precision": "facility",
    "category": "shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "大谷映美里がプロデュースするブランドの初の常設店。本人の X で店の場所と開店日（2026年9月1日）を公表（投稿は検索結果で確認、本文は開けず）。座標はルミネエスト新宿",
    "visit": "ok",
    "cautions": [
      "撮影目的の長居・店内での無断撮影はしない",
      "営業時間・定休日は公式で確認",
      "開店直後などは整理券制のことがある（ブランドの告知で確認）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Rosé Muse 開店の特設ページ",
        "url": "https://bunnyapartment.com/rosemuse/rose-muse-grandopen/"
      },
      {
        "label": "Wikipedia（座標）",
        "url": "https://ja.wikipedia.org/wiki/%E3%83%AB%E3%83%9F%E3%83%8D%E3%82%A8%E3%82%B9%E3%83%88%E6%96%B0%E5%AE%BF"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "featured",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "sushiro-shinjuku-nishiguchi",
    "name": "スシロー 新宿西口店",
    "prefecture": "東京都",
    "city": "新宿区",
    "address": "東京都新宿区西新宿1-1-1 新宿パレットビル 6F",
    "lat": 35.6886,
    "lng": 139.6994,
    "precision": "facility",
    "category": "restaurant",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "動画の説明欄に「撮影協力 スシロー 新宿西口店」と明記。店の公式ページで住所を確認",
    "visit": "ok",
    "cautions": [
      "撮影目的の長居・店内での無断撮影はしない",
      "営業時間・定休日は公式で確認"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=B0h_2YZ99B8"
      },
      {
        "label": "スシロー 店舗ページ",
        "url": "https://www.akindo-sushiro.co.jp/shop/detail.php?id=2550"
      },
      {
        "label": "国土地理院 住所検索（座標）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "donki-shin-okubo-ekimae",
    "name": "ドン・キホーテ 新大久保駅前店",
    "prefecture": "東京都",
    "city": "新宿区",
    "address": "東京都新宿区百人町2-17-1",
    "lat": 35.7017,
    "lng": 139.6985,
    "precision": "facility",
    "category": "shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "動画の説明欄に「撮影協力 ドン・キホーテ 新大久保駅前店」と明記。店の公式ページで住所を確認",
    "visit": "ok",
    "cautions": [
      "撮影目的の長居・店内での無断撮影はしない",
      "営業時間・定休日は公式で確認"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=bNTw0e36P28"
      },
      {
        "label": "ドン・キホーテ 店舗ページ",
        "url": "https://www.donki.com/store/shop_detail.php?shop_id=502"
      },
      {
        "label": "国土地理院 住所検索（座標）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "kurukuru-wanko",
    "name": "回転わんこそば くるくるわんこ",
    "prefecture": "東京都",
    "city": "新宿区",
    "address": "東京都新宿区歌舞伎町1-22-9 J・ゴールドビル 5F",
    "lat": 35.6948,
    "lng": 139.7013,
    "precision": "facility",
    "category": "restaurant",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "動画の説明欄に「撮影協力：回転わんこそば くるくるわんこ」と明記。住所は店の開店時のプレスリリース",
    "visit": "ok",
    "cautions": [
      "撮影目的の長居・店内での無断撮影はしない",
      "営業時間・定休日は公式で確認"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=r57aY-wm1k8"
      },
      {
        "label": "店の開店プレスリリース（PR TIMES）",
        "url": "https://prtimes.jp/main/html/rd/p/000000002.000102320.html"
      },
      {
        "label": "国土地理院 住所検索（座標）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "japan-national-stadium",
    "name": "国立競技場（MUFGスタジアム）",
    "prefecture": "東京都",
    "city": "新宿区",
    "address": "東京都新宿区霞ヶ丘町10-1",
    "lat": 35.6781,
    "lng": 139.7147,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "レーベルのプレスリリースに会場として記載。2026年から命名権により「MUFGスタジアム」の呼称／レーベルのプレスリリースに、「夢の続き」MV のダンスシーンを国立競技場で撮影したと書かれている",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "スポーツの試合・他の催しの日も混雑します。公演がない日は外観の見学にとどめてください。",
      "場内に入れるのは公演・試合・見学ツアーなど公開されているときだけ",
      "イベント開催日は大変混雑する",
      "撮影時は周りの人が写らないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「国立競技場」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E5%9B%BD%E7%AB%8B%E7%AB%B6%E6%8A%80%E5%A0%B4"
      },
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ）STADIUM LIVE「Beyond \"KYUN\"♡」",
        "url": "https://prtimes.jp/main/html/rd/p/000004904.000013546.html"
      },
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ）「夢の続き」MV公開",
        "url": "https://prtimes.jp/main/html/rd/p/000004979.000013546.html"
      },
      {
        "label": "Wikipedia「国立競技場」（座標・所在地）",
        "url": "https://ja.wikipedia.org/wiki/国立競技場"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "secondaryScopes": [
      "filmed-at-facility"
    ],
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "shinjuku-copa-bowl",
    "name": "新宿コパボウル",
    "prefecture": "東京都",
    "city": "新宿区",
    "address": "東京都新宿区歌舞伎町1-20-1 HUMAXパビリオン新宿歌舞伎町 3・4F",
    "lat": 35.6956,
    "lng": 139.7016,
    "precision": "facility",
    "category": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "動画の説明欄に「撮影協力：新宿コパボウル」と明記。公式サイトに閉店の告知",
    "visit": "outside-only",
    "cautions": [
      "公式サイトの告知では2026年9月30日で閉店。今は営業していない",
      "建物の中には入れない。外から見るだけにし、通行の妨げにならないようにする"
    ],
    "closed": "closed",
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=T9kq0EVZgzY"
      },
      {
        "label": "新宿コパボウル 公式サイト",
        "url": "https://copa-shinjuku.com/"
      },
      {
        "label": "国土地理院 住所検索（座標）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "facilityState": {
      "status": "closed",
      "since": "2026-09-30",
      "note": "公式サイトの告知で2026年9月30日に閉店",
      "sources": [
        {
          "label": "新宿コパボウル 公式サイト",
          "url": "https://copa-shinjuku.com/"
        }
      ]
    },
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "showa-womens-university-hitomi-memorial-hall",
    "name": "昭和女子大学 人見記念講堂",
    "prefecture": "東京都",
    "city": "世田谷区",
    "address": null,
    "lat": 35.6448,
    "lng": 139.6765,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "報道で1stコンサートの会場として確認",
    "visit": "no-visit",
    "cautions": [
      "一般の人が自由に入れるとは限らない施設のため、地図のピン・行き方は出していません（作品との関係だけを載せています）。",
      "大学の構内にあるホールです。公演日以外に構内へ立ち入らないでください。",
      "学生・大学関係者の迷惑にならないよう、門の外から静かに見るだけにしてください。",
      "公演日・イベント開催日は周辺が大変混雑します。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「昭和女子大学人見記念講堂」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E6%98%AD%E5%92%8C%E5%A5%B3%E5%AD%90%E5%A4%A7%E5%AD%A6%E4%BA%BA%E8%A6%8B%E8%A8%98%E5%BF%B5%E8%AC%9B%E5%A0%82"
      },
      {
        "label": "音楽ナタリー（1stコンサート「初めまして、＝LOVEです。」）",
        "url": "https://natalie.mu/music/news/320299"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "yakiniku-king-komazawa-koen",
    "name": "焼肉きんぐ 駒沢公園店",
    "prefecture": "東京都",
    "city": "世田谷区",
    "address": "東京都世田谷区駒沢5-1-3",
    "lat": 35.6231,
    "lng": 139.6591,
    "precision": "facility",
    "category": "restaurant",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "動画の説明欄に「撮影協力 焼肉きんぐ 駒沢公園店」と明記。店の公式ページで住所を確認",
    "visit": "ok",
    "cautions": [
      "撮影目的の長居・店内での無断撮影はしない",
      "営業時間・定休日は公式で確認"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=c8ca4ir4Q_c"
      },
      {
        "label": "焼肉きんぐ 店舗ページ",
        "url": "https://www.yakiniku-king.jp/shop/2075/"
      },
      {
        "label": "国土地理院 住所検索（座標）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "active-akiba-batting-center",
    "name": "ゴルフプラザ アクティブAKIBA バッティングセンター",
    "prefecture": "東京都",
    "city": "千代田区",
    "address": "東京都千代田区神田花岡町1-1 ヨドバシAKIBA 9F",
    "lat": 35.6989,
    "lng": 139.7747,
    "precision": "facility",
    "category": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "動画の説明欄に「撮影協力：アクティブAKIBA バッティングセンター」と明記。施設の公式ページで住所を確認（座標はヨドバシAkiba）",
    "visit": "ok",
    "cautions": [
      "撮影目的の長居・店内での無断撮影はしない",
      "営業時間・定休日は公式で確認"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=-dtP-C6YcHI"
      },
      {
        "label": "アクティブAKIBA 公式ページ",
        "url": "https://akiba.golf-active.jp/batting/"
      },
      {
        "label": "Wikipedia（座標）",
        "url": "https://ja.wikipedia.org/wiki/%E3%83%A8%E3%83%89%E3%83%90%E3%82%B7Akiba"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "palace-side-building",
    "name": "パレスサイドビル（屋上）",
    "prefecture": "東京都",
    "city": "千代田区",
    "address": "東京都千代田区一ツ橋1-1-1",
    "lat": 35.691,
    "lng": 139.7574,
    "precision": "facility",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "複数のファンのロケ地ブログ・投稿が同じビルの屋上を挙げ、背景に日本武道館の屋根が見えることなどを根拠にしている（公式の発表はない）",
    "visit": "ok",
    "cautions": [
      "オフィスビル。屋上の一般開放は平日の昼間だけ（雨の日は閉鎖。管理会社の案内では 11〜15 時）。土日祝は入れない",
      "ビルの利用者・テナントの迷惑にならないようにする",
      "撮影時は周りの人が写らないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（だからとて）",
        "url": "https://miruwz7.blog.jp/archives/20794769.html"
      },
      {
        "label": "イコラブ＠プレス（だからとて ロケ地）",
        "url": "https://equallove-2017.blog.jp/archives/32771542.html"
      },
      {
        "label": "Wikipedia「パレスサイドビルディング」（座標）",
        "url": "https://ja.wikipedia.org/wiki/パレスサイドビルディング"
      },
      {
        "label": "毎栄（パレスサイドビル管理）ロケ地提供（屋上の一般開放時間の記載）",
        "url": "https://www.maiei.co.jp/business/location/"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "hibiya-open-air-concert-hall",
    "name": "日比谷野外大音楽堂（日比谷野音）",
    "prefecture": "東京都",
    "city": "千代田区",
    "address": null,
    "lat": 35.6724,
    "lng": 139.754,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love",
      "not-equal-me"
    ],
    "status": "confirmed",
    "evidence": "報道で＝LOVE・≠ME 初の合同コンサートの会場として確認",
    "visit": "outside-only",
    "cautions": [
      "老朽化による建て替えのため、2025年10月から休館しています（Wikipedia による）。",
      "日比谷公園は一般に開放された公園です。工事区域には入らないでください。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「日比谷野外音楽堂」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E6%97%A5%E6%AF%94%E8%B0%B7%E9%87%8E%E5%A4%96%E9%9F%B3%E6%A5%BD%E5%A0%82"
      },
      {
        "label": "音楽ナタリー（＝LOVE ≠ME 合同コンサート「24 girls」）",
        "url": "https://natalie.mu/music/news/344008"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "facilityState": {
      "status": "temporarily-closed",
      "since": "2025-10",
      "sameViewPossible": false,
      "note": "建て替えの工事のため、2025年9月30日までで使用を休止した（東京都の発表）。再開の日は都の公式では未発表",
      "sources": [
        {
          "label": "東京都 公式（日比谷公園大音楽堂の指定管理者候補者の決定：使用期間は令和7年9月30日まで）",
          "url": "https://www.metro.tokyo.lg.jp/tosei/hodohappyo/press/2024/09/11/08.html"
        },
        {
          "label": "東京都建設局 公式（日比谷公園の再生整備について：大音楽堂の工事のお知らせ）",
          "url": "https://www.kensetsu.metro.tokyo.lg.jp/park/tokyo_kouen/hibiyakouensaiseiseibi"
        }
      ]
    },
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "nippon-budokan",
    "name": "日本武道館",
    "prefecture": "東京都",
    "city": "千代田区",
    "address": null,
    "lat": 35.6931,
    "lng": 139.7494,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトの公演告知に会場として記載（2021年・2023年の公演）",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「日本武道館」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E6%97%A5%E6%9C%AC%E6%AD%A6%E9%81%93%E9%A4%A8"
      },
      {
        "label": "＝LOVE 公式 NEWS（WINTER TOUR『You all are \"My ideal\"』開催決定）",
        "url": "https://equal-love.jp/news/detail/3382"
      },
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ）全国ツアー2023 福岡公演スタート",
        "url": "https://prtimes.jp/main/html/rd/p/000003595.000013546.html"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "sanrio-puroland",
    "name": "サンリオピューロランド",
    "prefecture": "東京都",
    "city": "多摩市",
    "address": null,
    "lat": 35.6246,
    "lng": 139.4291,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "動画の説明欄に「撮影協力：サンリオピューロランド」と明記",
    "visit": "ok",
    "cautions": [
      "入場は有料。営業日・時間は公式で確認",
      "アトラクションの乗車中の撮影は施設のルールに従う（動画では特別に許可を得て撮影と記載）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=2Sm9yOFAsWg"
      },
      {
        "label": "Wikipedia（座標）",
        "url": "https://ja.wikipedia.org/wiki/%E3%82%B5%E3%83%B3%E3%83%AA%E3%82%AA%E3%83%94%E3%83%A5%E3%83%BC%E3%83%AD%E3%83%A9%E3%83%B3%E3%83%89"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "asakusa-hoppy-dori",
    "name": "浅草ホッピー通り",
    "prefecture": "東京都",
    "city": "台東区",
    "address": "東京都台東区浅草",
    "lat": null,
    "lng": null,
    "precision": "unknown",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "諸橋沙夏のはしご酒企画（つんはしご）第4回の題名・説明文に「浅草」「ホッピー通り」とある。動画の字幕で、1軒目「金華園」（通りから一本入った路地）・2軒目「酒処 えびす」（通り沿い）と店名が出る",
    "visit": "ok",
    "cautions": [
      "飲食店が並ぶ通り。お店の前や店内での撮影はお店の許可を取る",
      "撮影目的の長居をしない",
      "20歳未満の飲酒は禁止",
      "撮影目的の長居・店内での無断撮影はしない",
      "営業時間・定休日は公式で確認",
      "通りの店の前で長く立ち止まらない"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（はしご酒 第4回の説明文に「浅草」「ホッピー通り」）",
        "url": "https://www.youtube.com/watch?v=tvUBTJDvKQI"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-in-area",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "tenkubashi-station",
    "name": "天空橋駅",
    "prefecture": "東京都",
    "city": "大田区",
    "address": "東京都大田区羽田空港1丁目",
    "lat": 35.5485,
    "lng": 139.7539,
    "precision": "facility",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "複数のファンのロケ地ブログが、駅で見送る場面を天空橋駅としている（公式の発表はない）",
    "visit": "ok",
    "cautions": [
      "駅の利用者・乗り降りの妨げにならないようにする",
      "ホームでの撮影は鉄道会社のルールと駅係員の指示に従う",
      "撮影時は周りの人が写らないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（ラストノートしか知らない）",
        "url": "https://miruwz7.blog.jp/archives/22133777.html"
      },
      {
        "label": "ファンの歌割・ロケ地ブログ（ラストノートしか知らない）",
        "url": "https://ameblo.jp/tanmen2021/entry-12827191577.html"
      },
      {
        "label": "Wikipedia「天空橋駅」（座標・所在地）",
        "url": "https://ja.wikipedia.org/wiki/天空橋駅"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "nakano-sunplaza",
    "name": "中野サンプラザ（閉館）",
    "prefecture": "東京都",
    "city": "中野区",
    "address": null,
    "lat": 35.7075,
    "lng": 139.6647,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "報道・公式 NEWS で公演会場として確認。2023年7月2日に営業終了",
    "visit": "outside-only",
    "cautions": [
      "2023年7月2日で営業を終えた施設です。建物の中には入れません。",
      "跡地の計画は変わることがあります。外から見るだけにし、工事・立入禁止の表示に従ってください。"
    ],
    "closed": "closed",
    "sources": [
      {
        "label": "Wikipedia「中野サンプラザ」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E4%B8%AD%E9%87%8E%E3%82%B5%E3%83%B3%E3%83%97%E3%83%A9%E3%82%B6"
      },
      {
        "label": "音楽ナタリー（デビュー2周年記念コンサート）",
        "url": "https://natalie.mu/music/news/347277"
      },
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー「全部、内緒。」開催決定）",
        "url": "https://equal-love.jp/news/detail/3931"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "facilityState": {
      "status": "closed",
      "sameViewPossible": false,
      "note": "営業を終えた建物。2025年9月に土地・建物が中野区のものになり、解体を前提に暫定活用（南側広場の開放など）。建物の中には入れない",
      "sources": [
        {
          "label": "中野区 公式（中野サンプラザ取得・運営等事業について）",
          "url": "https://www.city.tokyo-nakano.lg.jp/kusei/kousou/seido/toshikeikaku/nakanosunplaza.html"
        },
        {
          "label": "中野区 公式（中野駅新北口駅前エリア再整備について。2026-11-09 更新）",
          "url": "https://www.city.tokyo-nakano.lg.jp/kusei/kousou/bunyabetsu/machizukuri/nakanoeki/nakano4/nakano4/nakanoshinkitaguchi.html"
        }
      ]
    },
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "musashino-forest-sport-plaza",
    "name": "武蔵野の森総合スポーツプラザ メインアリーナ",
    "prefecture": "東京都",
    "city": "調布市",
    "address": null,
    "lat": 35.6648,
    "lng": 139.524,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程に会場として記載",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「武蔵野の森総合スポーツプラザ」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E6%AD%A6%E8%94%B5%E9%87%8E%E3%81%AE%E6%A3%AE%E7%B7%8F%E5%90%88%E3%82%B9%E3%83%9D%E3%83%BC%E3%83%84%E3%83%97%E3%83%A9%E3%82%B6"
      },
      {
        "label": "＝LOVE 公式 NEWS（アリーナツアー2024 開催決定・日程）",
        "url": "https://equal-love.jp/news/detail/7413"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "theater-h",
    "name": "シアターH",
    "prefecture": "東京都",
    "city": "品川区",
    "address": null,
    "lat": 35.5964,
    "lng": 139.7444,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love",
      "not-equal-me",
      "nearly-equal-joy"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS のチケット告知に会場として記載",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「シアターH」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E3%82%B7%E3%82%A2%E3%82%BF%E3%83%BCH"
      },
      {
        "label": "＝LOVE 公式 NEWS（イコノイジョイ大感謝祭 2025 FC限定2次受付）",
        "url": "https://equal-love.jp/news/detail/10259"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "tennozu-ginga-theater",
    "name": "天王洲 銀河劇場",
    "prefecture": "東京都",
    "city": "品川区",
    "address": "東京都品川区東品川2-3-16 シーフォートスクエア内2階",
    "lat": 35.6235,
    "lng": 139.7513,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式スケジュールに＝LOVE の公演会場として記載／複数のファンのブログが、MV を銀河劇場で撮ったと書いている（公式の発表は未確認）",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。",
      "劇場内に入れるのは公演の観覧時だけ",
      "公演日は混雑する。ほかの観客の迷惑にならないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「天王洲 銀河劇場」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E5%A4%A9%E7%8E%8B%E6%B4%B2_%E9%8A%80%E6%B2%B3%E5%8A%87%E5%A0%B4"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（天王洲 銀河劇場公演 2019-02-23）",
        "url": "https://equal-love.jp/schedule/detail/1318"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（青春\"サブリミナル\"発売記念スペシャルライブ＠銀河劇場）",
        "url": "https://equal-love.jp/schedule/detail/3550"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（ようこそ！イコラブ沼）",
        "url": "https://miruwz7.blog.jp/archives/20780599.html"
      },
      {
        "label": "ファンブログ（ようこそ！イコラブ沼 MV の雑記）",
        "url": "https://ameblo.jp/nix52/entry-12660496336.html"
      },
      {
        "label": "Wikipedia「天王洲 銀河劇場」（座標・所在地）",
        "url": "https://ja.wikipedia.org/wiki/天王洲_銀河劇場"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "secondaryScopes": [
      "fan-estimate"
    ],
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "boat-race-tamagawa",
    "name": "ボートレース多摩川",
    "prefecture": "東京都",
    "city": "府中市",
    "address": null,
    "lat": 35.6581,
    "lng": 139.4969,
    "precision": "facility",
    "category": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "イコラブボートレース部の初回動画の説明欄に「撮影協力 ボートレース多摩川」と明記",
    "visit": "ok",
    "cautions": [
      "舟券の購入は20歳以上",
      "レースの開催日・時間は公式で確認",
      "場内での撮影は施設のルールに従う"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=di8A63EpojM"
      },
      {
        "label": "Wikipedia（座標）",
        "url": "https://ja.wikipedia.org/wiki/%E5%A4%9A%E6%91%A9%E5%B7%9D%E7%AB%B6%E8%89%87%E5%A0%B4"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "fuchu-keiba-seimon-mae-station",
    "name": "府中競馬正門前駅（京王競馬場線）",
    "prefecture": "東京都",
    "city": "府中市",
    "address": "東京都府中市八幡町",
    "lat": 35.6682,
    "lng": 139.4847,
    "precision": "facility",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "Wikipedia の駅の記事のロケ作品一覧に「ズルいよ ズルいね」MV があり、ファンのロケ地ブログも同じ駅を挙げる（鉄道会社の発表は未確認）",
    "visit": "ok",
    "cautions": [
      "駅の利用者・乗り降りの妨げにならないようにする",
      "ホームでの撮影は鉄道会社のルールと駅係員の指示に従う",
      "撮影時は周りの人が写らないようにする",
      "競馬開催日は大変混雑する"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "tokyo-dome-city-hall",
    "name": "TOKYO DOME CITY HALL（TDCホール）",
    "prefecture": "東京都",
    "city": "文京区",
    "address": null,
    "lat": 35.703,
    "lng": 139.7548,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのツアー日程・イベント告知に会場として記載。ホールは東京ドームシティ内の複合施設「ミーツポート」にある",
    "visit": "ok",
    "cautions": [
      "2025年4月1日から、ホールの名前は「Kanadevia Hall（カナデビアホール）」です（命名権による名前。現地の表示もこの名前）。",
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「ミーツポート」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E3%83%9F%E3%83%BC%E3%83%84%E3%83%9D%E3%83%BC%E3%83%88"
      },
      {
        "label": "＝LOVE 公式 NEWS（WINTER TOUR『You all are \"My ideal\"』開催決定）",
        "url": "https://equal-love.jp/news/detail/3382"
      },
      {
        "label": "＝LOVE 公式 NEWS（イコノイジョイ大感謝祭 2024 FC先行）",
        "url": "https://equal-love.jp/news/detail/8911"
      },
      {
        "label": "PR TIMES（カナデビア・東京ドーム：TOKYO DOME CITY HALL のネーミングライツ契約。新名称「Kanadevia Hall」2025年4月1日から）",
        "url": "https://prtimes.jp/main/html/rd/p/000000304.000077656.html"
      }
    ],
    "lastChecked": "2026-12-05",
    "confirmScope": "held-at",
    "facilityState": {
      "status": "renamed",
      "currentName": "Kanadevia Hall（カナデビアホール）",
      "since": "2025-04-01",
      "sameViewPossible": true,
      "note": "命名権による名前。＝LOVE が出たころは TOKYO DOME CITY HALL。入口の建物は同じで、表示が変わっただけ（同じ向きから撮れる。2012年と2026年5月の場所の写真で確認）",
      "sources": [
        {
          "label": "PR TIMES（カナデビア・東京ドーム：TOKYO DOME CITY HALL のネーミングライツ契約。新名称「Kanadevia Hall」2025年4月1日から）",
          "url": "https://prtimes.jp/main/html/rd/p/000000304.000077656.html"
        },
        {
          "label": "東京ドームシティ 公式（Kanadevia Hall の案内）",
          "url": "https://www.tokyo-dome.co.jp/tdc-hall/"
        }
      ]
    },
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "tokyo-dome",
    "name": "東京ドーム",
    "prefecture": "東京都",
    "city": "文京区",
    "address": "東京都文京区後楽1-3-61",
    "lat": 35.7058,
    "lng": 139.7519,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトの出演情報・公演告知に会場として記載／レーベルのプレスリリースに、「笑顔のレシピ」MV を東京ドームを背に撮影したと書かれている",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "野球の試合・他の催しの日も混雑します。公演がない日は外観の見学にとどめてください。",
      "イベント開催日は大変混雑する",
      "周辺は人通りが多いので通行の妨げにならないようにする",
      "撮影時は周りの人が写らないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「東京ドーム」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E6%9D%B1%E4%BA%AC%E3%83%89%E3%83%BC%E3%83%A0"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（INGALIVE \"UNI-CON\" in TOKYO DOME）",
        "url": "https://equal-love.jp/schedule/detail/9789"
      },
      {
        "label": "＝LOVE 公式 NEWS（＝LOVE in TOKYO DOME 開催決定）",
        "url": "https://equal-love.jp/news/detail/11613"
      },
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ）「笑顔のレシピ」MV公開",
        "url": "https://prtimes.jp/main/html/rd/p/000003232.000013546.html"
      },
      {
        "label": "Wikipedia「東京ドーム」（座標）",
        "url": "https://ja.wikipedia.org/wiki/東京ドーム"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "secondaryScopes": [
      "filmed-in-area",
      "fan-estimate"
    ],
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "laqua-tokyo-dome-city",
    "name": "東京ドームシティ ラクーア",
    "prefecture": "東京都",
    "city": "文京区",
    "address": null,
    "lat": 35.7071,
    "lng": 139.7528,
    "precision": "facility",
    "category": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "動画の説明欄に「プロモーション：(株)東京ドーム」「ラクーア 1階フードゾーン DELI&DISH」と明記（座標はラクーアの代表地点）",
    "visit": "ok",
    "cautions": [
      "撮影目的の長居・店内での無断撮影はしない",
      "営業時間・定休日は公式で確認"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=vj9XVEydBW4"
      },
      {
        "label": "Wikipedia（座標）",
        "url": "https://ja.wikipedia.org/wiki/%E6%9D%B1%E4%BA%AC%E3%83%89%E3%83%BC%E3%83%A0%E3%82%B7%E3%83%86%E3%82%A3"
      },
      {
        "label": "Wikipedia「ラクーア」（座標）",
        "url": "https://ja.wikipedia.org/wiki/ラクーア"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "secondaryScopes": [
      "held-at"
    ],
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "ikebukuro-p-parco",
    "name": "P'PARCO（池袋PARCO 別館）",
    "prefecture": "東京都",
    "city": "豊島区",
    "address": "東京都豊島区東池袋1-50-35",
    "lat": 35.7315,
    "lng": 139.7124,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式ニュースで「＝LOVE×シナモロール」POP UP SHOP の会場（3F A3Store）として告知",
    "visit": "ok",
    "cautions": [
      "営業時間は公式で確認",
      "コラボ・イベントは期間限定。今は開催していない",
      "店内・館内での撮影は施設のルールに従い、撮影目的の長居はしない"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式ニュース",
        "url": "https://equal-love.jp/news/detail/4624"
      },
      {
        "label": "国土地理院 住所検索（座標）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "featured",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "sunshine-aquarium",
    "name": "サンシャイン水族館",
    "prefecture": "東京都",
    "city": "豊島区",
    "address": "東京都豊島区東池袋（サンシャインシティ）",
    "lat": 35.7292,
    "lng": 139.7198,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "動画の説明欄に「サンシャイン水族館に行ってきました」と明記",
    "visit": "ok",
    "cautions": [
      "入館は有料。営業時間は公式で確認",
      "館内の撮影ルールに従う"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=hpGlWurQEKU"
      },
      {
        "label": "Wikipedia（座標）",
        "url": "https://ja.wikipedia.org/wiki/%E3%82%B5%E3%83%B3%E3%82%B7%E3%83%A3%E3%82%A4%E3%83%B3%E6%B0%B4%E6%97%8F%E9%A4%A8"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "seibu-ikebukuro",
    "name": "西武池袋本店",
    "prefecture": "東京都",
    "city": "豊島区",
    "address": null,
    "lat": 35.7294,
    "lng": 139.7118,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式ニュースで「サンリオ バレンタイン POP-UP ショップ」（2階 中央A7 特設会場）の開催を告知",
    "visit": "ok",
    "cautions": [
      "営業時間は公式で確認",
      "コラボ・イベントは期間限定。今は開催していない",
      "店内・館内での撮影は施設のルールに従い、撮影目的の長居はしない"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式ニュース",
        "url": "https://equal-love.jp/news/detail/2594"
      },
      {
        "label": "Wikipedia（座標）",
        "url": "https://ja.wikipedia.org/wiki/%E8%A5%BF%E6%AD%A6%E3%81%AE%E5%BA%97%E8%88%97%E4%B8%80%E8%A6%A7"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "featured",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "yakiton-daio-akabane",
    "name": "やきとん大王 赤羽店",
    "prefecture": "東京都",
    "city": "北区",
    "address": "東京都北区赤羽1-23-6 三晃ビル",
    "lat": 35.7802,
    "lng": 139.7209,
    "precision": "facility",
    "category": "restaurant",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "はしご酒の動画の説明欄に「撮影協力 2軒目：やきとん大王 赤羽店」と住所が明記",
    "visit": "ok",
    "cautions": [
      "撮影目的の長居・店内での無断撮影はしない",
      "営業時間・定休日は公式で確認",
      "20歳未満の飲酒は禁止"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=sn9-GWZQ5ps"
      },
      {
        "label": "国土地理院 住所検索（座標）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "akabane-motsuyaki-nonki",
    "name": "赤羽 もつ焼のんき",
    "prefecture": "東京都",
    "city": "北区",
    "address": "東京都北区赤羽1-19-16",
    "lat": 35.7801,
    "lng": 139.7202,
    "precision": "facility",
    "category": "restaurant",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "はしご酒の動画の説明欄に「撮影協力 1軒目：赤羽 もつ焼のんき」と住所が明記",
    "visit": "ok",
    "cautions": [
      "撮影目的の長居・店内での無断撮影はしない",
      "営業時間・定休日は公式で確認",
      "20歳未満の飲酒は禁止"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=sn9-GWZQ5ps"
      },
      {
        "label": "国土地理院 住所検索（座標）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "sumida-aquarium",
    "name": "すみだ水族館",
    "prefecture": "東京都",
    "city": "墨田区",
    "address": "東京都墨田区押上（東京スカイツリータウン・ソラマチ）",
    "lat": 35.7099,
    "lng": 139.8099,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "動画の説明欄に「撮影協力：すみだ水族館」と明記",
    "visit": "ok",
    "cautions": [
      "入館は有料。営業時間は公式で確認",
      "館内の撮影ルールに従う"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=1IY3x8mSbtE"
      },
      {
        "label": "Wikipedia（座標）",
        "url": "https://ja.wikipedia.org/wiki/%E3%81%99%E3%81%BF%E3%81%A0%E6%B0%B4%E6%97%8F%E9%A4%A8"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "jingisukan-fujiya-nakameguro",
    "name": "成吉思汗 ふじや（中目黒）",
    "prefecture": "東京都",
    "city": "目黒区",
    "address": "東京都目黒区中目黒1-10-23",
    "lat": 35.6432,
    "lng": 139.701,
    "precision": "facility",
    "category": "restaurant",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "大谷映美里の個人 YouTube の説明文に「ジンギスカンのふじや」と店名。中目黒のジンギスカン店（店舗情報サイトで住所を確認）",
    "visit": "ok",
    "cautions": [
      "撮影目的の長居・店内での無断撮影はしない（撮るときはお店の許可を取る）",
      "営業時間・定休日は公式で確認",
      "閉店・移転していることがある",
      "夜だけの営業。予約が必要なことがある"
    ],
    "closed": null,
    "sources": [
      {
        "label": "大谷映美里 YouTube「みりにゃと申します。」（説明文に店名）",
        "url": "https://www.youtube.com/watch?v=yme2aPIPDDU"
      },
      {
        "label": "ヒトサラ（店舗情報・住所）",
        "url": "https://hitosara.com/0032004357/"
      },
      {
        "label": "国土地理院 住所検索（公式の住所「東京都目黒区中目黒1-10-23」の代表地点）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E7%9B%AE%E9%BB%92%E5%8C%BA%E4%B8%AD%E7%9B%AE%E9%BB%921-10-23"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "yokohama-arena",
    "name": "横浜アリーナ",
    "prefecture": "神奈川県",
    "city": "横浜市港北区",
    "address": null,
    "lat": 35.5122,
    "lng": 139.62,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程に会場として記載",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「横浜アリーナ」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E6%A8%AA%E6%B5%9C%E3%82%A2%E3%83%AA%E3%83%BC%E3%83%8A"
      },
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー「全部、内緒。」開催決定）",
        "url": "https://equal-love.jp/news/detail/3931"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "k-arena-yokohama",
    "name": "Kアリーナ横浜",
    "prefecture": "神奈川県",
    "city": "横浜市西区",
    "address": null,
    "lat": 35.4644,
    "lng": 139.6306,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love",
      "not-equal-me",
      "nearly-equal-joy"
    ],
    "status": "confirmed",
    "evidence": "報道と公式スケジュールに会場として記載",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「Kアリーナ横浜」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/K%E3%82%A2%E3%83%AA%E3%83%BC%E3%83%8A%E6%A8%AA%E6%B5%9C"
      },
      {
        "label": "OTOTOY（7th ANNIVERSARY PREMIUM CONCERT レポート）",
        "url": "https://ototoy.jp/news/119585"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（LAWSON 50th Anniversary presents Special LIVE）",
        "url": "https://equal-love.jp/schedule/detail/10308"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "pacifico-yokohama-national-convention-hall",
    "name": "パシフィコ横浜 国立大ホール",
    "prefecture": "神奈川県",
    "city": "横浜市西区",
    "address": null,
    "lat": 35.46,
    "lng": 139.6353,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式スケジュール・報道・プレスリリースで公演会場として確認（座標はパシフィコ横浜の代表地点）",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「横浜国際平和会議場（パシフィコ横浜）」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E6%A8%AA%E6%B5%9C%E5%9B%BD%E9%9A%9B%E5%B9%B3%E5%92%8C%E4%BC%9A%E8%AD%B0%E5%A0%B4"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（3rd ANNIVERSARY PREMIUM CONCERT）",
        "url": "https://equal-love.jp/schedule/detail/3249"
      },
      {
        "label": "音楽ナタリー（齊藤なぎさ 卒業コンサート）",
        "url": "https://natalie.mu/music/news/508688"
      },
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ）イコラブヨコハマ夏祭り",
        "url": "https://prtimes.jp/main/html/rd/p/000003826.000013546.html"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "pia-arena-mm",
    "name": "ぴあアリーナMM",
    "prefecture": "神奈川県",
    "city": "横浜市西区",
    "address": null,
    "lat": 35.4557,
    "lng": 139.6285,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love",
      "not-equal-me"
    ],
    "status": "confirmed",
    "evidence": "ライブレポートで公演会場として確認",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「ぴあアリーナMM」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E3%81%B4%E3%81%82%E3%82%A2%E3%83%AA%E3%83%BC%E3%83%8AMM"
      },
      {
        "label": "Fanplus Music ライブレポート（24girls 2020）",
        "url": "https://music.fanplus.co.jp/liveReport/2020101614181b955"
      },
      {
        "label": "BUBKA Web（STARフェス ＝LOVE）",
        "url": "https://www.idol-culture.jp/geinou/227913/"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "yokohama-stadium",
    "name": "横浜スタジアム",
    "prefecture": "神奈川県",
    "city": "横浜市中区",
    "address": "神奈川県横浜市中区横浜公園",
    "lat": 35.4434,
    "lng": 139.6401,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式の8周年ツアー特設サイトに会場として記載／瀧脇笙古が横浜DeNAベイスターズの試合でセレモニアルピッチを務めた（Full-Count の記事）／横浜DeNAベイスターズ公式サイトで、2025年6月18日に＝LOVE の出演と瀧脇笙古のセレモニアルピッチを告知",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "野球の試合の日も混雑します。公演がない日は横浜公園から外観を見るだけにしてください。",
      "イベント開催日は混雑する",
      "施設のルールに従って撮影する",
      "試合・イベントの日は混雑する",
      "入場にチケットが要る日がある（公式で確認）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「横浜スタジアム」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E6%A8%AA%E6%B5%9C%E3%82%B9%E3%82%BF%E3%82%B8%E3%82%A2%E3%83%A0"
      },
      {
        "label": "＝LOVE 公式 8周年ツアー特設サイト（SCHEDULE）",
        "url": "https://equal-love.jp/feature/specialsite_8thconcert"
      },
      {
        "label": "Full-Count（セレモニアルピッチの記事、2025-06-18）",
        "url": "https://full-count.jp/2025/06/18/post1776532"
      },
      {
        "label": "横浜DeNAベイスターズ 公式ニュース",
        "url": "https://www.baystars.co.jp/news/2025/06/0605_03.php"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "secondaryScopes": [
      "filmed-at-facility",
      "featured"
    ],
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "yokohama-chinatown",
    "name": "横浜中華街",
    "prefecture": "神奈川県",
    "city": "横浜市中区",
    "address": "神奈川県横浜市中区山下町",
    "lat": 35.443,
    "lng": 139.646,
    "precision": "area",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "動画の説明欄に「横浜中華街で食べ歩き」と明記（店名は無い）",
    "visit": "ok",
    "cautions": [
      "店の前で長く立ち止まらない",
      "休日は混雑する"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=UT4dNcRffPY"
      },
      {
        "label": "Wikipedia（座標）",
        "url": "https://ja.wikipedia.org/wiki/%E6%A8%AA%E6%B5%9C%E4%B8%AD%E8%8F%AF%E8%A1%97"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-in-area",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "culttz-kawasaki",
    "name": "カルッツかわさき（川崎市スポーツ・文化総合センター）",
    "prefecture": "神奈川県",
    "city": "川崎市川崎区",
    "address": null,
    "lat": 35.5297,
    "lng": 139.7083,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程に会場として記載",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「川崎市スポーツ・文化総合センター」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E5%B7%9D%E5%B4%8E%E5%B8%82%E3%82%B9%E3%83%9D%E3%83%BC%E3%83%84%E3%83%BB%E6%96%87%E5%8C%96%E7%B7%8F%E5%90%88%E3%82%BB%E3%83%B3%E3%82%BF%E3%83%BC"
      },
      {
        "label": "＝LOVE 公式 NEWS（WINTER TOUR『You all are \"My ideal\"』開催決定）",
        "url": "https://equal-love.jp/news/detail/3382"
      },
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー2022 開催決定）",
        "url": "https://equal-love.jp/news/detail/4971"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "niigata-terrsa",
    "name": "新潟テルサ",
    "prefecture": "新潟県",
    "city": "新潟市中央区",
    "address": null,
    "lat": 37.8772,
    "lng": 139.0472,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程に会場として記載",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「新潟テルサ」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E6%96%B0%E6%BD%9F%E3%83%86%E3%83%AB%E3%82%B5"
      },
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー2022 開催決定）",
        "url": "https://equal-love.jp/news/detail/4971"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "kawaguchiko-music-forest",
    "name": "河口湖 音楽と森の美術館",
    "prefecture": "山梨県",
    "city": "南都留郡富士河口湖町",
    "address": "山梨県南都留郡富士河口湖町河口3077-20",
    "lat": 35.5224,
    "lng": 138.7686,
    "precision": "facility",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "美術館の公式サイトの撮影実績に、2023年の＝LOVE「ラストノートしか知らない」MV が載っている",
    "visit": "ok",
    "cautions": [
      "入館は有料。開館時間・休館日は公式で確認する",
      "館内の撮影ルールに従う",
      "ほかの来館者が写らないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "河口湖音楽と森の美術館 施設利用・撮影のご案内（撮影実績）",
        "url": "https://kawaguchikomusicforest.jp/facility/"
      },
      {
        "label": "Wikipedia「河口湖音楽と森の美術館」（座標・所在地）",
        "url": "https://ja.wikipedia.org/wiki/河口湖音楽と森の美術館"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "fuji-q-highland",
    "name": "富士急ハイランド",
    "prefecture": "山梨県",
    "city": "富士吉田市",
    "address": "山梨県富士吉田市新西原",
    "lat": 35.4876,
    "lng": 138.7792,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 MV の説明欄に「特別協力：富士急ハイランド」と書かれ、園内で撮影したことも書かれている",
    "visit": "ok",
    "cautions": [
      "入園・アトラクションは有料。営業日・営業時間は公式で確認する",
      "園内の撮影ルールに従い、ほかの来園者が写らないようにする",
      "同じ敷地のコニファーフォレストはライブ会場（公演日は混雑）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 YouTube「Oh!Darling」（説明欄）",
        "url": "https://www.youtube.com/watch?v=E-mJ15dJ3Fg"
      },
      {
        "label": "Wikipedia「富士急ハイランド」（座標）",
        "url": "https://ja.wikipedia.org/wiki/富士急ハイランド"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "fujiq-highland-conifer-forest",
    "name": "富士急ハイランド コニファーフォレスト",
    "prefecture": "山梨県",
    "city": "富士吉田市",
    "address": null,
    "lat": 35.488,
    "lng": 138.779,
    "precision": "area",
    "category": "live-venue",
    "groups": [
      "equal-love",
      "not-equal-me",
      "nearly-equal-joy"
    ],
    "status": "confirmed",
    "evidence": "報道・プレスリリース・公式特設サイトで公演会場として確認（座標は富士急ハイランドの代表地点）",
    "visit": "ok",
    "cautions": [
      "遊園地の敷地にある野外の公演会場です。入園・施設利用は富士急ハイランドの決まりに従ってください。",
      "公演がない日はステージ周辺に入れないことがあります。",
      "公演日・イベント開催日は周辺が大変混雑します。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「富士急ハイランド」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E5%AF%8C%E5%A3%AB%E6%80%A5%E3%83%8F%E3%82%A4%E3%83%A9%E3%83%B3%E3%83%89"
      },
      {
        "label": "音楽ナタリー（イコノイジョイ 2022 レポート）",
        "url": "https://natalie.mu/music/news/484094"
      },
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ）全国ツアー2023 武道館追加公演・イコノイジョイ 2023 発表",
        "url": "https://prtimes.jp/main/html/rd/p/000003632.000013546.html"
      },
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ）イコラブヨコハマ夏祭り",
        "url": "https://prtimes.jp/main/html/rd/p/000003826.000013546.html"
      },
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ）イコノイジョイ 2024",
        "url": "https://prtimes.jp/main/html/rd/p/000004325.000013546.html"
      },
      {
        "label": "＝LOVE 公式 8周年ツアー特設サイト（SCHEDULE）",
        "url": "https://equal-love.jp/feature/specialsite_8thconcert"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "izukogen-station",
    "name": "伊豆高原駅（駅前の桜並木）",
    "prefecture": "静岡県",
    "city": "伊東市",
    "address": "静岡県伊東市八幡野",
    "lat": 34.8778,
    "lng": 139.1082,
    "precision": "facility",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "複数のファンのロケ地ブログが、駅のホーム・駅前・駐車場横の桜並木を挙げ、看板などが一致すると書いている",
    "visit": "ok",
    "cautions": [
      "駅の利用者・乗り降りの妨げにならないようにする",
      "ホームでの撮影は鉄道会社のルールと駅係員の指示に従う",
      "撮影時は周りの人が写らないようにする",
      "桜の時期は大変混雑する"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（桜の咲く音がした）",
        "url": "https://miruwz7.blog.jp/archives/20787673.html"
      },
      {
        "label": "ファンの聖地巡礼ブログ（桜の咲く音がした）",
        "url": "https://ameblo.jp/jeyayu/entry-12730869074.html"
      },
      {
        "label": "Wikipedia「伊豆高原駅」（座標）",
        "url": "https://ja.wikipedia.org/wiki/伊豆高原駅"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "boat-race-hamanako",
    "name": "ボートレース浜名湖",
    "prefecture": "静岡県",
    "city": "湖西市",
    "address": null,
    "lat": 34.6986,
    "lng": 137.572,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "髙松瞳がオープニングセレモニーに出演し、レディース戦の盛り上げ大使として挨拶した（＝LOVE 公式スケジュール）／ボートレース浜名湖が提供・プロモーションするボートレース部の動画が多数あり、髙松瞳はレディース戦盛り上げ大使（2024）・超盛り上げ大使（2025）。＝LOVE 公式スケジュールにも2024年7月8日の来場を掲載",
    "visit": "ok",
    "cautions": [
      "舟券の購入は20歳以上",
      "施設のルールに従って撮影する",
      "イベントの日は混雑する",
      "レースの開催日・時間は公式で確認",
      "場内での撮影は施設のルールに従う"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式スケジュール（ボートレース浜名湖）",
        "url": "https://equal-love.jp/schedule/detail/8611"
      },
      {
        "label": "Wikipedia「浜名湖競艇場」（座標）",
        "url": "https://ja.wikipedia.org/wiki/%E6%B5%9C%E5%90%8D%E6%B9%96%E7%AB%B6%E8%89%87%E5%A0%B4"
      },
      {
        "label": "イコラブボートレース部 公式サイト",
        "url": "https://equal-love-boatrace.jp/"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "secondaryScopes": [
      "held-at"
    ],
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "gotemba-premium-outlets",
    "name": "御殿場プレミアム・アウトレット",
    "prefecture": "静岡県",
    "city": "御殿場市",
    "address": null,
    "lat": 35.3083,
    "lng": 138.9639,
    "precision": "facility",
    "category": "shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "大谷映美里の個人 YouTube の動画タイトルと説明文に施設名（略称「御殿場アウトレット」）／2本の動画の題名・説明欄（撮影協力：御殿場プレミアム・アウトレット、瓢六亭 御殿場プレミアム・アウトレット店）",
    "visit": "ok",
    "cautions": [
      "休日は混雑する",
      "お店の中の撮影はお店の許可を取る",
      "営業時間は公式で確認",
      "店内・館内での撮影は施設のルールに従い、撮影目的の長居はしない"
    ],
    "closed": null,
    "sources": [
      {
        "label": "大谷映美里 YouTube「みりにゃと申します。」（説明文）",
        "url": "https://www.youtube.com/watch?v=nokQuZzWZPk"
      },
      {
        "label": "Wikipedia（座標）",
        "url": "https://ja.wikipedia.org/wiki/%E5%BE%A1%E6%AE%BF%E5%A0%B4%E3%83%97%E3%83%AC%E3%83%9F%E3%82%A2%E3%83%A0%E3%83%BB%E3%82%A2%E3%82%A6%E3%83%88%E3%83%AC%E3%83%83%E3%83%88"
      },
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=q7efh7bAl0I"
      },
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=jtuw4evVaaM"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "fujisan-messe",
    "name": "ふじさんめっせ（富士市産業交流展示場）",
    "prefecture": "静岡県",
    "city": "富士市",
    "address": "静岡県富士市柳島189-8",
    "lat": 35.145,
    "lng": 138.6667,
    "precision": "facility",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "複数のファンのロケ地サイトが、富士山が見える屋外のダンスの場面をここと推定している（公式の発表はない。リボンは CG とされる）",
    "visit": "ok",
    "cautions": [
      "展示会・イベントのない日は施設に入れないことがある。屋外から見る",
      "イベント来場者の妨げにならないようにする",
      "撮影時は周りの人が写らないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（劇薬中毒）",
        "url": "https://miruwz7.blog.jp/archives/29610540.html"
      },
      {
        "label": "ロケ地紹介ブログ（劇薬中毒）",
        "url": "https://seichi-shioricho.com/gekyaku-chudoku-mv-location/"
      },
      {
        "label": "Wikipedia「富士市産業交流展示場」（座標・所在地）",
        "url": "https://ja.wikipedia.org/wiki/富士市産業交流展示場"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "aichi-sky-expo",
    "name": "Aichi Sky Expo（愛知県国際展示場）",
    "prefecture": "愛知県",
    "city": "常滑市",
    "address": null,
    "lat": 34.8571,
    "lng": 136.8214,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程に会場として記載",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「愛知県国際展示場」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E6%84%9B%E7%9F%A5%E7%9C%8C%E5%9B%BD%E9%9A%9B%E5%B1%95%E7%A4%BA%E5%A0%B4"
      },
      {
        "label": "＝LOVE 公式 NEWS（アリーナツアー2024 開催決定・日程）",
        "url": "https://equal-love.jp/news/detail/7413"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "kanko-noen-hana-hiroba",
    "name": "観光農園花ひろば",
    "prefecture": "愛知県",
    "city": "知多郡南知多町",
    "address": "愛知県知多郡南知多町豊丘高見台48",
    "lat": 34.7198,
    "lng": 136.9399,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 MV の説明欄に「Special Thanks：観光農園花ひろば」とあり、MV にはひまわり畑の場面がある（畑の場面とこの農園の対応はファンの情報で、そのページは未取得）。座標は未確認",
    "visit": "ok",
    "cautions": [
      "花の見ごろ・入園料・営業日は公式で確認する",
      "畑の中に入ったり花を傷めたりしない"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 YouTube「ウィークエンドシトロン」（説明欄）",
        "url": "https://www.youtube.com/watch?v=skgh3juWdFU"
      },
      {
        "label": "Aichi Now（愛知県公式観光サイト）観光農園花ひろば",
        "url": "https://aichinow.pref.aichi.jp/spots/detail/113/"
      },
      {
        "label": "国土地理院 住所検索（豊丘高見台48番地の代表地点）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=愛知県知多郡南知多町豊丘高見台48"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "featured",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "aichi-prefectural-gymnasium",
    "name": "愛知県体育館（ドルフィンズアリーナ・閉館）",
    "prefecture": "愛知県",
    "city": "名古屋市中区",
    "address": null,
    "lat": 35.1831,
    "lng": 136.9026,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式スケジュールに会場「ドルフィンズアリーナ」として記載。一般利用は2025年6月で終わり、2026年12月に閉館（12月19日に閉館セレモニー。愛知県の発表）",
    "visit": "outside-only",
    "cautions": [
      "一般の利用は終わり、2026年12月に閉館する県の体育館です（名古屋城の二の丸）。建物には入れません。",
      "名古屋城の敷地の決まり・工事の表示に従ってください。"
    ],
    "closed": "closed",
    "sources": [
      {
        "label": "Wikipedia「愛知県体育館」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E6%84%9B%E7%9F%A5%E7%9C%8C%E4%BD%93%E8%82%B2%E9%A4%A8"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（ARENA TOUR 2025「～Timeless Tales～」日程一覧）",
        "url": "https://equal-love.jp/schedule/detail/8924"
      },
      {
        "label": "愛知県 愛知県体育館閉館セレモニーの開催について（2026-11-19）",
        "url": "https://www.pref.aichi.jp/press-release/taikukan-heikan.html"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "facilityState": {
      "status": "closed",
      "since": "2025-06",
      "note": "一般の利用は2025年6月で終わり、2026年12月に閉館（12月19日に閉館セレモニーの予定。愛知県の発表）",
      "sources": [
        {
          "label": "愛知県 公式（愛知県体育館閉館セレモニーの開催について、2026-11-19）",
          "url": "https://www.pref.aichi.jp/press-release/taikukan-heikan.html"
        }
      ]
    },
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "nagoya-civic-assembly-hall",
    "name": "名古屋市民会館（Niterra日本特殊陶業市民会館）フォレストホール",
    "prefecture": "愛知県",
    "city": "名古屋市中区",
    "address": null,
    "lat": 35.1456,
    "lng": 136.9018,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS・プレスリリースのツアー日程に「日本特殊陶業市民会館フォレストホール」として記載。2023年8月から愛称は「Niterra日本特殊陶業市民会館」",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「名古屋市民会館」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E5%90%8D%E5%8F%A4%E5%B1%8B%E5%B8%82%E6%B0%91%E4%BC%9A%E9%A4%A8"
      },
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー「全部、内緒。」開催決定）",
        "url": "https://equal-love.jp/news/detail/3931"
      },
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ）全国ツアー2023 福岡公演スタート",
        "url": "https://prtimes.jp/main/html/rd/p/000003595.000013546.html"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "zepp-nagoya",
    "name": "Zepp Nagoya",
    "prefecture": "愛知県",
    "city": "名古屋市中村区",
    "address": "愛知県名古屋市中村区平池町4-60-7",
    "lat": 35.1637,
    "lng": 136.8819,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程に会場として記載（座標は Zepp 公式サイトの地図）",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Zepp Nagoya 公式サイト（所在地・地図）",
        "url": "https://www.zepp.co.jp/hall/nagoya/"
      },
      {
        "label": "＝LOVE 公式 NEWS（ファーストツアー「今、この船に乗れ！」）",
        "url": "https://equal-love.jp/news/detail/1358"
      },
      {
        "label": "＝LOVE 公式 NEWS（冬の全国ツアー「866」公演スケジュール）",
        "url": "https://equal-love.jp/news/detail/2322"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "vantelin-dome-nagoya",
    "name": "バンテリンドーム ナゴヤ（ナゴヤドーム）",
    "prefecture": "愛知県",
    "city": "名古屋市東区",
    "address": null,
    "lat": 35.186,
    "lng": 136.9473,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS の公演告知に会場として記載。命名権による呼称で、正式名はナゴヤドーム",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "野球の試合の日も混雑します。公演がない日は外観の見学にとどめてください。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「ナゴヤドーム」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E3%83%8A%E3%82%B4%E3%83%A4%E3%83%89%E3%83%BC%E3%83%A0"
      },
      {
        "label": "＝LOVE 公式 NEWS（DOME LIVE in NAGOYA 開催決定）",
        "url": "https://equal-love.jp/news/detail/12275"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "nagoya-congress-center",
    "name": "名古屋国際会議場 センチュリーホール",
    "prefecture": "愛知県",
    "city": "名古屋市熱田区",
    "address": null,
    "lat": 35.1322,
    "lng": 136.8984,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程に会場として記載",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「名古屋国際会議場」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E5%90%8D%E5%8F%A4%E5%B1%8B%E5%9B%BD%E9%9A%9B%E4%BC%9A%E8%AD%B0%E5%A0%B4"
      },
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー2022 開催決定）",
        "url": "https://equal-love.jp/news/detail/4971"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "ig-arena",
    "name": "IGアリーナ（愛知国際アリーナ）",
    "prefecture": "愛知県",
    "city": "名古屋市北区",
    "address": null,
    "lat": 35.19,
    "lng": 136.9022,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式特設サイトに会場として記載。2025年7月開業の愛知県の新しいアリーナ",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「IGアリーナ」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/IG%E3%82%A2%E3%83%AA%E3%83%BC%E3%83%8A"
      },
      {
        "label": "Wikipedia（英語）「Aichi International Arena」（座標）",
        "url": "https://en.wikipedia.org/wiki/Aichi_International_Arena"
      },
      {
        "label": "＝LOVE 公式 8周年ツアー特設サイト（SCHEDULE）",
        "url": "https://equal-love.jp/feature/specialsite_8thconcert"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "boat-race-biwako",
    "name": "ボートレースびわこ",
    "prefecture": "滋賀県",
    "city": "大津市",
    "address": "滋賀県大津市茶が崎1-1",
    "lat": 35.0179,
    "lng": 135.8612,
    "precision": "facility",
    "category": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "ボートレース部の動画の説明欄に「提供：ボートレースびわこ」と所在地が明記",
    "visit": "ok",
    "cautions": [
      "舟券の購入は20歳以上",
      "レースの開催日・時間は公式で確認",
      "場内での撮影は施設のルールに従う"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=JtBbhZrdjzk"
      },
      {
        "label": "Wikipedia（座標）",
        "url": "https://ja.wikipedia.org/wiki/%E3%81%B3%E3%82%8F%E3%81%93%E7%AB%B6%E8%89%87%E5%A0%B4"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "secondaryScopes": [
      "fan-estimate"
    ],
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "omigyu-kanekichi",
    "name": "近江牛かね吉",
    "prefecture": "滋賀県",
    "city": "大津市",
    "address": "滋賀県大津市馬場1-10-18",
    "lat": 35.003,
    "lng": 135.8823,
    "precision": "facility",
    "category": "restaurant",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "ボートレース部の動画の説明欄に「撮影協力：近江牛かね吉」と明記。店の公式サイトに載る店舗はこの1店",
    "visit": "ok",
    "cautions": [
      "撮影目的の長居・店内での無断撮影はしない",
      "営業時間・定休日は公式で確認"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=NcDizNoUVMs"
      },
      {
        "label": "近江牛かね吉 公式サイト",
        "url": "https://www.kanekichi.co.jp/"
      },
      {
        "label": "国土地理院 住所検索（座標）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "orix-theater",
    "name": "オリックス劇場",
    "prefecture": "大阪府",
    "city": "大阪市西区",
    "address": null,
    "lat": 34.6784,
    "lng": 135.4954,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS・プレスリリースのツアー日程に会場として記載",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「オリックス劇場」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E3%82%AA%E3%83%AA%E3%83%83%E3%82%AF%E3%82%B9%E5%8A%87%E5%A0%B4"
      },
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー2022 開催決定）",
        "url": "https://equal-love.jp/news/detail/4971"
      },
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ）全国ツアー2023 福岡公演スタート",
        "url": "https://prtimes.jp/main/html/rd/p/000003595.000013546.html"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "bigcat-osaka",
    "name": "BIGCAT（心斎橋）",
    "prefecture": "大阪府",
    "city": "大阪市中央区",
    "address": null,
    "lat": 34.6724,
    "lng": 135.4989,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程に会場として記載",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "商業ビルの中にあるライブハウスです。公演がない日はビルの決まりに従い、通行の妨げにならないようにしてください。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「BIG CAT」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/BIG_CAT"
      },
      {
        "label": "＝LOVE 公式 NEWS（ファーストツアー「今、この船に乗れ！」）",
        "url": "https://equal-love.jp/news/detail/1358"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "osaka-jo-hall",
    "name": "大阪城ホール",
    "prefecture": "大阪府",
    "city": "大阪市中央区",
    "address": null,
    "lat": 34.6894,
    "lng": 135.5297,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式特設サイトに会場として記載",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「大阪城ホール」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E5%A4%A7%E9%98%AA%E5%9F%8E%E3%83%9B%E3%83%BC%E3%83%AB"
      },
      {
        "label": "＝LOVE 公式 8周年ツアー特設サイト（SCHEDULE）",
        "url": "https://equal-love.jp/feature/specialsite_8thconcert"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "zepp-namba",
    "name": "Zepp Namba（OSAKA）",
    "prefecture": "大阪府",
    "city": "大阪市浪速区",
    "address": "大阪府大阪市浪速区敷津東2-1-39",
    "lat": 34.6574,
    "lng": 135.4991,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程に会場として記載（座標は Zepp 公式サイトの地図）",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Zepp Namba 公式サイト（所在地・地図）",
        "url": "https://www.zepp.co.jp/hall/namba/"
      },
      {
        "label": "＝LOVE 公式 NEWS（冬の全国ツアー「866」公演スケジュール）",
        "url": "https://equal-love.jp/news/detail/2322"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "kobe-world-memorial-hall",
    "name": "神戸ワールド記念ホール",
    "prefecture": "兵庫県",
    "city": "神戸市中央区",
    "address": null,
    "lat": 34.664,
    "lng": 135.2103,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程・プレスリリースに会場として記載",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「ワールド記念ホール」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E3%83%AF%E3%83%BC%E3%83%AB%E3%83%89%E8%A8%98%E5%BF%B5%E3%83%9B%E3%83%BC%E3%83%AB"
      },
      {
        "label": "＝LOVE 公式 NEWS（アリーナツアー2024 開催決定・日程）",
        "url": "https://equal-love.jp/news/detail/7413"
      },
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ）アリーナツアー2024 ファイナル",
        "url": "https://prtimes.jp/main/html/rd/p/000004153.000013546.html"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "kure-renga-dori",
    "name": "れんがどおり（呉）",
    "prefecture": "広島県",
    "city": "呉市",
    "address": null,
    "lat": null,
    "lng": null,
    "precision": "unknown",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "広島ホームテレビのプレスリリースで「旅ランTV 呉編」の合流地点と発表",
    "visit": "ok",
    "cautions": [
      "商店街の店の前で長く立ち止まらない"
    ],
    "closed": null,
    "sources": [
      {
        "label": "広島ホームテレビ プレスリリース（NewsCast）",
        "url": "https://newscast.jp/news/3989508"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-in-area",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "kure-museum-tetsunokujira",
    "name": "海上自衛隊呉史料館（てつのくじら館）",
    "prefecture": "広島県",
    "city": "呉市",
    "address": null,
    "lat": 34.2422,
    "lng": 132.5554,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "広島ホームテレビのプレスリリースで「旅ランTV 呉編」のスタート地点と発表",
    "visit": "ok",
    "cautions": [
      "開館日・時間は公式で確認"
    ],
    "closed": null,
    "sources": [
      {
        "label": "広島ホームテレビ プレスリリース（NewsCast）",
        "url": "https://newscast.jp/news/3989508"
      },
      {
        "label": "Wikipedia（座標）",
        "url": "https://ja.wikipedia.org/wiki/%E6%B5%B7%E4%B8%8A%E8%87%AA%E8%A1%9B%E9%9A%8A%E5%91%89%E5%8F%B2%E6%96%99%E9%A4%A8"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "hiroshima-sunplaza-hall",
    "name": "広島サンプラザホール",
    "prefecture": "広島県",
    "city": "広島市西区",
    "address": null,
    "lat": 34.3706,
    "lng": 132.3946,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式特設サイトに会場として記載（座標は広島サンプラザの代表地点）",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「広島サンプラザ」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E5%BA%83%E5%B3%B6%E3%82%B5%E3%83%B3%E3%83%97%E3%83%A9%E3%82%B6"
      },
      {
        "label": "＝LOVE 公式 8周年ツアー特設サイト（SCHEDULE）",
        "url": "https://equal-love.jp/feature/specialsite_8thconcert"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "alice-garden-hiroshima",
    "name": "アリスガーデン（広島市）",
    "prefecture": "広島県",
    "city": "広島市中区",
    "address": "広島県広島市中区新天地",
    "lat": null,
    "lng": null,
    "precision": "unknown",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 MV の説明欄で広島で撮影したことが示され、MV 公開時の記事で撮影場所の 1 つとして名前が挙げられている。座標は未確認（地図にピンを出さない）",
    "visit": "ok",
    "cautions": [
      "繁華街のイベント広場。イベント時は混雑する",
      "通行の妨げにならないようにし、周りの人が写らないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "THE FIRST TIMES「おかえり、花便り」MV公開",
        "url": "https://www.thefirsttimes.jp/news/0000262027/"
      },
      {
        "label": "＝LOVE 公式 YouTube「おかえり、花便り」（説明欄）",
        "url": "https://www.youtube.com/watch?v=3qUaLsDj__M"
      },
      {
        "label": "Wikipedia「アリスガーデン」（所在地）",
        "url": "https://ja.wikipedia.org/wiki/アリスガーデン"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "orizuru-tower",
    "name": "おりづるタワー",
    "prefecture": "広島県",
    "city": "広島市中区",
    "address": null,
    "lat": 34.3957,
    "lng": 132.4547,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "広島ホームテレビのプレスリリースで「旅ランTV 広島市編」のゴール地点と発表",
    "visit": "ok",
    "cautions": [
      "展望台は有料。営業時間は公式で確認"
    ],
    "closed": null,
    "sources": [
      {
        "label": "広島ホームテレビ プレスリリース（@Press）",
        "url": "https://www.atpress.ne.jp/news/3028211"
      },
      {
        "label": "Wikipedia（座標）",
        "url": "https://ja.wikipedia.org/wiki/%E3%81%8A%E3%82%8A%E3%81%A5%E3%82%8B%E3%82%BF%E3%83%AF%E3%83%BC"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "hiroshima-prefectural-cultural-arts-hall",
    "name": "広島県立文化芸術ホール（上野学園ホール）",
    "prefecture": "広島県",
    "city": "広島市中区",
    "address": null,
    "lat": 34.4126,
    "lng": 132.4626,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程に「広島上野学園ホール」として記載。旧称は広島郵便貯金ホール",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「広島県立文化芸術ホール」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E5%BA%83%E5%B3%B6%E7%9C%8C%E7%AB%8B%E6%96%87%E5%8C%96%E8%8A%B8%E8%A1%93%E3%83%9B%E3%83%BC%E3%83%AB"
      },
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー「全部、内緒。」開催決定）",
        "url": "https://equal-love.jp/news/detail/3931"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "hiroshima-hondori",
    "name": "広島本通商店街",
    "prefecture": "広島県",
    "city": "広島市中区",
    "address": null,
    "lat": null,
    "lng": null,
    "precision": "unknown",
    "category": "shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "山本杏奈がインタビューで、学生時代に友だちと出かけた繁華街として紹介（個別のお店の名前は無い）",
    "visit": "ok",
    "cautions": [
      "人通りの多い商店街。通行のじゃまにならないように撮影する",
      "店内の撮影はお店の許可を取る",
      "店内・館内での撮影は施設のルールに従い、撮影目的の長居はしない"
    ],
    "closed": null,
    "sources": [
      {
        "label": "SUUMOタウン（山本杏奈インタビュー、2019-01-24）",
        "url": "https://suumo.jp/town/entry/hiroshima-yamamotoanna/"
      },
      {
        "label": "Wikipedia「広島本通商店街」",
        "url": "https://ja.wikipedia.org/wiki/%E5%BA%83%E5%B3%B6%E6%9C%AC%E9%80%9A%E5%95%86%E5%BA%97%E8%A1%97"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "featured",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "mazda-stadium",
    "name": "MAZDA Zoom-Zoom スタジアム広島（マツダスタジアム）",
    "prefecture": "広島県",
    "city": "広島市南区",
    "address": "広島県広島市南区南蟹屋2-3-1",
    "lat": 34.3919,
    "lng": 132.4843,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 MV の説明欄で広島で撮影したことが示され、MV 公開時の記事で撮影場所の 1 つとして名前が挙げられている／山本杏奈が広島東洋カープの試合で始球式を務めた（＝LOVE 公式サイト）。2019年のインタビューでも観戦に通った場所として紹介／＝LOVE 公式ニュースで、2025年9月17日に山本杏奈がここで始球式をすると告知",
    "visit": "ok",
    "cautions": [
      "試合日は大変混雑する",
      "場内に入れるのは試合・見学ツアーなど公開されているときだけ",
      "撮影時は周りの人が写らないようにする",
      "イベント開催日は混雑する",
      "施設のルールに従って撮影する",
      "試合・イベントの日は混雑する",
      "入場にチケットが要る日がある（公式で確認）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "THE FIRST TIMES「おかえり、花便り」MV公開",
        "url": "https://www.thefirsttimes.jp/news/0000262027/"
      },
      {
        "label": "Wikipedia「MAZDA Zoom-Zoom スタジアム広島」（座標・所在地）",
        "url": "https://ja.wikipedia.org/wiki/MAZDA_Zoom-Zoom_スタジアム広島"
      },
      {
        "label": "＝LOVE 公式サイト（始球式のお知らせ）",
        "url": "https://equal-love.jp/news/detail/10286"
      },
      {
        "label": "SUUMOタウン（山本杏奈インタビュー、2019-01-24）",
        "url": "https://suumo.jp/town/entry/hiroshima-yamamotoanna/"
      },
      {
        "label": "Wikipedia（座標・住所）",
        "url": "https://ja.wikipedia.org/wiki/MAZDA%20Zoom-Zoom%20%E3%82%B9%E3%82%BF%E3%82%B8%E3%82%A2%E3%83%A0%E5%BA%83%E5%B3%B6"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "secondaryScopes": [
      "filmed-at-facility",
      "featured"
    ],
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "hiroshima-ujina-port",
    "name": "宇品港（広島港 宇品地区）",
    "prefecture": "広島県",
    "city": "広島市南区",
    "address": null,
    "lat": 34.352,
    "lng": 132.455,
    "precision": "area",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "広島ホームテレビのプレスリリースで「旅ランTV 宇品編」のロケ地と発表（立ち寄ったカフェなどの名前は無い）",
    "visit": "ok",
    "cautions": [
      "港の作業エリアには入らない"
    ],
    "closed": null,
    "sources": [
      {
        "label": "広島ホームテレビ プレスリリース（NewsCast）",
        "url": "https://newscast.jp/news/4510051"
      },
      {
        "label": "Wikipedia「広島港」（座標）",
        "url": "https://ja.wikipedia.org/wiki/広島港"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-in-area",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "hiroshima-station-minamoa",
    "name": "広島駅ビル「minamoa（ミナモア）」",
    "prefecture": "広島県",
    "city": "広島市南区",
    "address": null,
    "lat": 34.3978,
    "lng": 132.4755,
    "precision": "facility",
    "category": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "広島ホームテレビのプレスリリースで「旅ランTV 広島市編」のスタート地点と発表（座標は広島駅）",
    "visit": "ok",
    "cautions": [
      "営業時間は公式で確認"
    ],
    "closed": null,
    "sources": [
      {
        "label": "広島ホームテレビ プレスリリース（@Press）",
        "url": "https://www.atpress.ne.jp/news/3028211"
      },
      {
        "label": "Wikipedia（座標）",
        "url": "https://ja.wikipedia.org/wiki/%E5%BA%83%E5%B3%B6%E9%A7%85"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "miyajima-itsukushima",
    "name": "宮島（厳島神社の周辺）",
    "prefecture": "広島県",
    "city": "廿日市市",
    "address": null,
    "lat": 34.296,
    "lng": 132.32,
    "precision": "area",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "山本杏奈が地元・広島についてのインタビューで、宮島を訪れたときの自分の写真を提供した。写真の正確な場所は分からないので、座標は厳島神社（Wikipedia）を代表地点にした",
    "visit": "ok",
    "cautions": [
      "観光客が多い。ほかの人を写り込ませない",
      "神社の境内では参拝のマナーを守る"
    ],
    "closed": null,
    "sources": [
      {
        "label": "SUUMOタウン（山本杏奈インタビュー、2019-01-24）",
        "url": "https://suumo.jp/town/entry/hiroshima-yamamotoanna/"
      },
      {
        "label": "Wikipedia「厳島神社」（座標）",
        "url": "https://ja.wikipedia.org/wiki/%E5%8E%B3%E5%B3%B6%E7%A5%9E%E7%A4%BE"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "visited",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "mirai-shin-no-oka",
    "name": "未来心の丘（耕三寺博物館）",
    "prefecture": "広島県",
    "city": "尾道市",
    "address": "広島県尾道市瀬戸田町瀬戸田",
    "lat": 34.3038,
    "lng": 133.0903,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 MV の説明欄で広島で撮影したことが示され、MV 公開時の記事で撮影場所の 1 つとして名前が挙げられている",
    "visit": "ok",
    "cautions": [
      "入場は有料。開館時間は公式で確認する",
      "ほかの来場者が写らないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "THE FIRST TIMES「おかえり、花便り」MV公開",
        "url": "https://www.thefirsttimes.jp/news/0000262027/"
      },
      {
        "label": "Wikipedia「耕三寺」（座標・所在地）",
        "url": "https://ja.wikipedia.org/wiki/耕三寺"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "tsunoshima-ohashi",
    "name": "角島大橋周辺（赤田海水浴場など）",
    "prefecture": "山口県",
    "city": "下関市",
    "address": "山口県下関市豊北町",
    "lat": 34.353,
    "lng": 130.886,
    "precision": "area",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "豊北町観光協会の公式 Instagram（2020-10-28）が「青春\"サブリミナル\"」MV を豊北町で撮影したと伝え、#ロケ地 とともに #角島大橋 #赤田海水浴場 を挙げている（2026-12-03 に投稿を開いて確認）。橋のどの位置・どの浜の場面かは、ファンのロケ地調査による",
    "visit": "ok",
    "cautions": [
      "橋の上での駐停車や車道に出ての撮影はしない",
      "連休・夏休みは渋滞する",
      "海辺では天候と波に注意する",
      "撮影時は周りの人が写らないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "豊北町観光協会 公式 Instagram（2020-10-28）",
        "url": "https://www.instagram.com/p/CG4zZ3urI9g/"
      },
      {
        "label": "イコラブ＠プレス（豊北町観光協会の投稿の紹介）",
        "url": "https://equallove-2017.blog.jp/archives/24617028.html"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（青春\"サブリミナル\"）",
        "url": "https://miruwz7.blog.jp/archives/20787449.html"
      },
      {
        "label": "Wikipedia「角島大橋」（座標）",
        "url": "https://ja.wikipedia.org/wiki/角島大橋"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-in-area",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "shunan-cultural-hall",
    "name": "周南市文化会館",
    "prefecture": "山口県",
    "city": "周南市",
    "address": null,
    "lat": 34.0615,
    "lng": 131.8133,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程に会場として記載",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「周南市文化会館」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E5%91%A8%E5%8D%97%E5%B8%82%E6%96%87%E5%8C%96%E4%BC%9A%E9%A4%A8"
      },
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー2022 開催決定）",
        "url": "https://equal-love.jp/news/detail/4971"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "fukuoka-tower",
    "name": "福岡タワー",
    "prefecture": "福岡県",
    "city": "福岡市早良区",
    "address": null,
    "lat": 33.5931,
    "lng": 130.3514,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "福岡旅の動画の説明欄に「撮影協力 福岡タワー様」と明記",
    "visit": "ok",
    "cautions": [
      "営業時間・料金は公式で確認"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=8njgVWW_8YA"
      },
      {
        "label": "Wikipedia（座標）",
        "url": "https://ja.wikipedia.org/wiki/%E7%A6%8F%E5%B2%A1%E3%82%BF%E3%83%AF%E3%83%BC"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "boss-e-zo-fukuoka",
    "name": "BOSS E・ZO FUKUOKA",
    "prefecture": "福岡県",
    "city": "福岡市中央区",
    "address": null,
    "lat": 33.5939,
    "lng": 130.3631,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "福岡旅の動画の説明欄に「撮影協力 BOSS E・ZO FUKUOKA様」と明記",
    "visit": "ok",
    "cautions": [
      "営業時間・料金は公式で確認"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=8njgVWW_8YA"
      },
      {
        "label": "Wikipedia（座標）",
        "url": "https://ja.wikipedia.org/wiki/E%E3%83%BBZO%20FUKUOKA"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "drum-logos-fukuoka",
    "name": "DRUM LOGOS（福岡）",
    "prefecture": "福岡県",
    "city": "福岡市中央区",
    "address": "福岡県福岡市中央区舞鶴1-8-25",
    "lat": 33.593,
    "lng": 130.3939,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程に会場として記載（所在地は施設公式サイト。座標は公開資料で確かめられなかった）",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "ライブハウスです。公演がない日は周辺の通行の妨げにならないようにしてください。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "LIVEHOUSE DRUM 公式サイト（DRUM LOGOS 所在地）",
        "url": "https://www.live-drum.com/index1.shtml"
      },
      {
        "label": "＝LOVE 公式 NEWS（冬の全国ツアー「866」公演スケジュール）",
        "url": "https://equal-love.jp/news/detail/2322"
      },
      {
        "label": "国土地理院 住所検索（公式の住所「福岡県福岡市中央区舞鶴1-8-25」の代表地点）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E7%A6%8F%E5%B2%A1%E7%9C%8C%E7%A6%8F%E5%B2%A1%E5%B8%82%E4%B8%AD%E5%A4%AE%E5%8C%BA%E8%88%9E%E9%B6%B41-8-25"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "boat-race-fukuoka",
    "name": "ボートレース福岡",
    "prefecture": "福岡県",
    "city": "福岡市中央区",
    "address": null,
    "lat": 33.5988,
    "lng": 130.3958,
    "precision": "facility",
    "category": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "ボートレース部の動画の説明欄に「撮影協力 ボートレース福岡」と明記",
    "visit": "ok",
    "cautions": [
      "舟券の購入は20歳以上",
      "レースの開催日・時間は公式で確認",
      "場内での撮影は施設のルールに従う"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイチャンネル（説明欄）",
        "url": "https://www.youtube.com/watch?v=BJl7NwQuiQA"
      },
      {
        "label": "Wikipedia（座標）",
        "url": "https://ja.wikipedia.org/wiki/%E7%A6%8F%E5%B2%A1%E7%AB%B6%E8%89%87%E5%A0%B4"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "fukuoka-civic-hall",
    "name": "福岡市民会館",
    "prefecture": "福岡県",
    "city": "福岡市中央区",
    "address": null,
    "lat": 33.5984,
    "lng": 130.3989,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS・プレスリリースのツアー日程に会場として記載",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": "closed",
    "sources": [
      {
        "label": "Wikipedia「福岡市民会館」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E7%A6%8F%E5%B2%A1%E5%B8%82%E6%B0%91%E4%BC%9A%E9%A4%A8"
      },
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー「全部、内緒。」開催決定）",
        "url": "https://equal-love.jp/news/detail/3931"
      },
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ）全国ツアー2023 福岡公演スタート",
        "url": "https://prtimes.jp/main/html/rd/p/000003595.000013546.html"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "facilityState": {
      "status": "closed",
      "since": "2025-03-23",
      "sameViewPossible": false,
      "note": "老朽化で2025年3月23日に閉館（福岡市の発表）。跡地は公園にする予定。新しい福岡市民ホールは2025年3月28日に別の場所で開館",
      "sources": [
        {
          "label": "福岡市 公式（市長会見 2024年9月2日：市民ホールの開館日と市民会館の閉館日）",
          "url": "https://www.city.fukuoka.lg.jp/shisei/mayor/interviews/20240902sichoteireikaiken.html"
        }
      ]
    },
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "marine-messe-fukuoka",
    "name": "マリンメッセ福岡 B館",
    "prefecture": "福岡県",
    "city": "福岡市博多区",
    "address": null,
    "lat": 33.607,
    "lng": 130.402,
    "precision": "area",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式スケジュールに会場として記載（座標はマリンメッセ福岡の代表地点。B館は隣接する別棟）",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「マリンメッセ福岡」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E3%83%9E%E3%83%AA%E3%83%B3%E3%83%A1%E3%83%83%E3%82%BB%E7%A6%8F%E5%B2%A1"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（ARENA TOUR 2025「～Timeless Tales～」日程一覧）",
        "url": "https://equal-love.jp/schedule/detail/8924"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "kitakyushu-soleil-hall",
    "name": "北九州ソレイユホール",
    "prefecture": "福岡県",
    "city": "北九州市小倉北区",
    "address": null,
    "lat": 33.8794,
    "lng": 130.8695,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程に会場として記載。旧九州厚生年金会館の建物（座標は Wikipedia「アルモニーサンク」）",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "Wikipedia には2025年4月以降、建物の改修のため休館中と記載があります。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「アルモニーサンク」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E3%82%A2%E3%83%AB%E3%83%A2%E3%83%8B%E3%83%BC%E3%82%B5%E3%83%B3%E3%82%AF"
      },
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー2022 開催決定）",
        "url": "https://equal-love.jp/news/detail/4971"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "amu-plaza-oita",
    "name": "アミュプラザおおいた（JR大分駅ビル）",
    "prefecture": "大分県",
    "city": "大分市",
    "address": null,
    "lat": 33.2334,
    "lng": 131.6065,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式ニュースで、「だって、大分LOVE」キャンペーンのイベントを2018年3月18日にここで開くと告知",
    "visit": "ok",
    "cautions": [
      "営業時間は公式で確認",
      "イベントは2018年のもの。今は開催していない"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式ニュース",
        "url": "https://equal-love.jp/news/detail/473"
      },
      {
        "label": "Wikipedia（座標）",
        "url": "https://ja.wikipedia.org/wiki/%E3%82%A2%E3%83%9F%E3%83%A5%E3%83%97%E3%83%A9%E3%82%B6%E3%81%8A%E3%81%8A%E3%81%84%E3%81%9F"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "secondaryScopes": [
      "featured"
    ],
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "okinawa-convention-center",
    "name": "沖縄コンベンションセンター 展示棟",
    "prefecture": "沖縄県",
    "city": "宜野湾市",
    "address": null,
    "lat": 26.2799,
    "lng": 127.7329,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式特設サイトに会場として記載",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「沖縄コンベンションセンター」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E6%B2%96%E7%B8%84%E3%82%B3%E3%83%B3%E3%83%99%E3%83%B3%E3%82%B7%E3%83%A7%E3%83%B3%E3%82%BB%E3%83%B3%E3%82%BF%E3%83%BC"
      },
      {
        "label": "＝LOVE 公式 8周年ツアー特設サイト（SCHEDULE）",
        "url": "https://equal-love.jp/feature/specialsite_8thconcert"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "daisekirinzan",
    "name": "やんばる国立公園 大石林山",
    "prefecture": "沖縄県",
    "city": "国頭郡国頭村",
    "address": null,
    "lat": 26.8619,
    "lng": 128.2551,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "公式 MV の説明欄で沖縄での撮影が示され、複数のファンのブログが撮影場所の 1 つとしてここを挙げている",
    "visit": "ok",
    "cautions": [
      "入場は有料。営業時間は公式で確認する",
      "遊歩道から外れない"
    ],
    "closed": null,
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
      },
      {
        "label": "Wikipedia「大石林山」（座標）",
        "url": "https://ja.wikipedia.org/wiki/大石林山"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "naha-cultural-arts-theater-nahart",
    "name": "那覇文化芸術劇場なはーと 大劇場",
    "prefecture": "沖縄県",
    "city": "那覇市",
    "address": null,
    "lat": 26.2164,
    "lng": 127.6825,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS のツアー日程に会場として記載",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Wikipedia「那覇文化芸術劇場なはーと」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E9%82%A3%E8%A6%87%E6%96%87%E5%8C%96%E8%8A%B8%E8%A1%93%E5%8A%87%E5%A0%B4%E3%81%AA%E3%81%AF%E3%83%BC%E3%81%A8"
      },
      {
        "label": "＝LOVE 公式 NEWS（全国ツアー2022 開催決定）",
        "url": "https://equal-love.jp/news/detail/4971"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v428"
  },
  {
    "spotId": "yamanashi-eiwa-university",
    "name": "山梨英和大学（キャンパス）",
    "prefecture": "山梨県",
    "city": "甲府市",
    "address": "山梨県甲府市",
    "lat": null,
    "lng": null,
    "precision": "unknown",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "大学の公式サイトが、2nd シングル「僕らの制服クリスマス」の MV をキャンパスで撮影したと発表している（大学院棟前の中庭を中心にキャンパス全体を使用、ツリーは撮影用のセット）。大学の構内のため訪問は勧めず、地図のピン・番地は出さない",
    "visit": "no-visit",
    "cautions": [
      "大学の構内です。学生・教職員のための場所なので、撮影や見学を目的に立ち入らないでください（地図のピン・行き方は出していません）。",
      "MV のクリスマスツリーは撮影用のセットで、今は無い"
    ],
    "closed": null,
    "sources": [
      {
        "label": "山梨英和大学「＝LOVE『僕らの制服クリスマス』MV撮影が行われました」（2017-12-09）",
        "url": "https://www.yamanashi-eiwa.ac.jp/post-6199/"
      },
      {
        "label": "＝LOVE 公式 YouTube「僕らの制服クリスマス」（題名・説明欄）",
        "url": "https://www.youtube.com/watch?v=YIjPbF-dKQA"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "cafe-meursault-asakusa",
    "name": "カフェ ムルソー（浅草）",
    "prefecture": "東京都",
    "city": "台東区",
    "address": "東京都台東区雷門2-1-5 中村ビル2F",
    "lat": 35.7092,
    "lng": 139.7971,
    "precision": "facility",
    "category": "cafe",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地調査 3 件（てゆーか、ロケ地ってどこ？・はやぶさのブログ・おしたび）が、「The 5th」MV の野口衣織の場面をこのカフェとしている（公式の発表は無い）",
    "visit": "ok",
    "cautions": [
      "営業中のお店です。撮影目的の長居・店内での無断撮影はしない（撮るときはお店の許可を取る）",
      "ほかのお客さんが写らないようにする",
      "営業時間・定休日は公式・お店の SNS で確認"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（The 5th）※ファンの調査・出発点",
        "url": "https://miruwz7.blog.jp/archives/20793784.html"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その20」（The 5th）※ファンの調査",
        "url": "https://ameblo.jp/hayabusa1043/entry-12710478962.html"
      },
      {
        "label": "おしたび「The 5th」MV のロケ地ガイド ※ファンの調査",
        "url": "https://oshitabi.net/guides/equal-love-the-5th-mv-locations"
      },
      {
        "label": "国土地理院 住所検索（雷門二丁目1番5号の代表地点）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=東京都台東区雷門二丁目1-5"
      },
      {
        "label": "カフェ ムルソー 公式サイト（アクセス・営業時間）",
        "url": "https://cafe-meursault.jp/map.html"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "books-cafe-bousingot-sendagi",
    "name": "books&café BOUSINGOT（ブーザンゴ・千駄木）",
    "prefecture": "東京都",
    "city": "文京区",
    "address": "東京都文京区千駄木2-33-2",
    "lat": 35.7237,
    "lng": 139.7628,
    "precision": "facility",
    "category": "cafe",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地調査 3 件（てゆーか、ロケ地ってどこ？・はやぶさのブログ・おしたび）が、「The 5th」MV の山本杏奈の場面をこの古書店カフェとしている（公式の発表は無い）",
    "visit": "ok",
    "cautions": [
      "営業中のお店です。撮影目的の長居・店内での無断撮影はしない（撮るときはお店の許可を取る）",
      "ほかのお客さんが写らないようにする",
      "営業時間・定休日は公式・お店の SNS で確認",
      "開店時間が日によって変わる（お店の公式サイト・X で確認）。火曜定休"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（The 5th）※ファンの調査・出発点",
        "url": "https://miruwz7.blog.jp/archives/20793784.html"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その20」（The 5th）※ファンの調査",
        "url": "https://ameblo.jp/hayabusa1043/entry-12710478962.html"
      },
      {
        "label": "おしたび「The 5th」MV のロケ地ガイド ※ファンの調査",
        "url": "https://oshitabi.net/guides/equal-love-the-5th-mv-locations"
      },
      {
        "label": "books&café BOUSINGOT 公式サイト（住所・営業）",
        "url": "https://www.bousingot.com/"
      },
      {
        "label": "国土地理院 住所検索（千駄木二丁目33番2号の代表地点）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=東京都文京区千駄木二丁目33-2"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "konan-ryokusui-park",
    "name": "港南緑水公園",
    "prefecture": "東京都",
    "city": "港区",
    "address": "東京都港区港南4-7-47",
    "lat": 35.6286,
    "lng": 139.7514,
    "precision": "facility",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地調査 3 件（てゆーか、ロケ地ってどこ？・はやぶさのブログ・おしたび）が、「The 5th」MV の大場花菜のぶらんこの場面をこの公園としている（公式の発表は無い）",
    "visit": "ok",
    "cautions": [
      "区立公園です。遊具は子どもの利用を優先し、長く占有しない",
      "撮影時はほかの利用者（特に子ども）が写らないようにする",
      "夜は近くの住宅の迷惑にならないよう静かに"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（The 5th）※ファンの調査・出発点",
        "url": "https://miruwz7.blog.jp/archives/20793784.html"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その20」（The 5th）※ファンの調査",
        "url": "https://ameblo.jp/hayabusa1043/entry-12710478962.html"
      },
      {
        "label": "おしたび「The 5th」MV のロケ地ガイド ※ファンの調査",
        "url": "https://oshitabi.net/guides/equal-love-the-5th-mv-locations"
      },
      {
        "label": "Wikipedia「港南緑水公園」（所在地・座標）",
        "url": "https://ja.wikipedia.org/wiki/港南緑水公園"
      },
      {
        "label": "OpenStreetMap Nominatim（港南緑水公園）",
        "url": "https://nominatim.openstreetmap.org/search?q=港南緑水公園&format=jsonv2"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "otaru-sakaimachi-dori",
    "name": "堺町通り商店街（小樽）",
    "prefecture": "北海道",
    "city": "小樽市",
    "address": "北海道小樽市堺町",
    "lat": 43.194,
    "lng": 141.005,
    "precision": "area",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地まとめ 4 件（てゆーか、ロケ地ってどこ？・イコラブ＠プレス・はやぶさのブログ・おしたび）が、「流星群」MV の 2 人が店先を歩く場面を堺町通りの店々（□○堂・北の漁場・可否茶館・大正硝子 かんざし屋など）としている。MV の 1:07 の店の入口に「□○堂」の看板が映る。公式の説明欄は「各ロケ地・店舗の許可を得て撮影」とだけで、場所の名前は無い",
    "visit": "ok",
    "cautions": [
      "観光客の多い商店街です。立ち止まって通りをふさがない",
      "店の中・店先での撮影は、お店の許可を取る（MV もお店の許可を得て撮影されている）",
      "ほかの観光客が写らないようにする",
      "MV に出た店のうち、閉店・取り壊しになった店がある（さいとう鮮魚 錦屋の建物・味の栄六など、ファンの記録による）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（流星群）※ファンの調査・出発点",
        "url": "https://miruwz7.blog.jp/archives/20787560.html"
      },
      {
        "label": "イコラブ＠プレス（流星群 ロケ地まとめ）※ファンの調査",
        "url": "https://equallove-2017.blog.jp/archives/24976800.html"
      },
      {
        "label": "おしたび（＝LOVE の聖地一覧。小樽の店々）※ファンの調査",
        "url": "https://oshitabi.net/groups/equal_love/spots"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その12」（流星群。大正硝子 かんざし屋など）※ファンの調査",
        "url": "https://ameblo.jp/hayabusa1043/entry-12648266496.html"
      },
      {
        "label": "＝LOVE 公式 YouTube「流星群」（題名・説明欄）",
        "url": "https://www.youtube.com/watch?v=FbMXfjeUXXA"
      },
      {
        "label": "おたるぽーたる（小樽観光協会）市内中心部の商店街の紹介",
        "url": "https://otaru.gr.jp/guidemap/machiaruki-01"
      },
      {
        "label": "小樽堺町通り商店街 公式（□○（カクマル）堂 小樽。堺町2-14）",
        "url": "https://otaru-sakaimachi.com/shop/kakumarudo/"
      },
      {
        "label": "国土地理院 住所検索（小樽市堺町2番・4番の代表地点の間をエリアとした）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=北海道小樽市堺町4-8"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "kotakizawa-campground",
    "name": "小滝沢キャンプ場（花貫渓谷）",
    "prefecture": "茨城県",
    "city": "高萩市",
    "address": "茨城県高萩市大能",
    "lat": 36.7348,
    "lng": 140.6157,
    "precision": "facility",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地調査 2 件（てゆーか、ロケ地ってどこ？・はやぶさのブログ）が、デビュー曲「＝LOVE」MV の渓流を渡る森の場面をこのキャンプ場の沢としている（1 件は「たぶん」と推定の書き方）。公式の発表は無い",
    "visit": "ok",
    "cautions": [
      "沢・渓流では足元とすべりやすい岩に注意。雨の後の増水時は近づかない",
      "市のキャンプ場です。キャンプ・バーベキューの利用者の迷惑にならないようにする。紅葉まつりの時期はキャンプ・BBQ ができない（市の案内）",
      "ごみ・灰は持ち帰る（市の案内）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（＝LOVE）※ファンの調査・出発点",
        "url": "https://miruwz7.blog.jp/archives/20780508.html"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その1」（＝LOVE）※ファンの調査",
        "url": "https://ameblo.jp/hayabusa1043/entry-12643099773.html"
      },
      {
        "label": "高萩市公式「小滝沢キャンプ場」",
        "url": "https://www.city.takahagi.ibaraki.jp/kankou/spot/shisetsu/page003814.html"
      },
      {
        "label": "OpenStreetMap Nominatim（小滝沢キャンプ場）",
        "url": "https://nominatim.openstreetmap.org/search?q=小滝沢キャンプ場&format=jsonv2"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "lodgingUse": "outdoor-area",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "restaurant-monnalisa-ebisu",
    "name": "レストラン モナリザ 恵比寿本店（店の前）",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": "東京都渋谷区恵比寿西1-14-4",
    "lat": 35.6477,
    "lng": 139.7077,
    "precision": "facility",
    "category": "restaurant",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地調査 2 件（てゆーか、ロケ地ってどこ？・はやぶさのブログ）が、「手遅れcaution」MV の恵比寿の街の場面の一つをこの店の入口の前としている（はやぶさのブログはメイキング映像から特定）。公式の発表は無い",
    "visit": "ok",
    "cautions": [
      "営業中のレストランです。MV に出たのは店の入口の前。入口や歩道をふさがず、立ち止まって長く撮影しない",
      "店内の利用は予約・営業時間をお店の公式で確認する",
      "通行人やお客さんが写らないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（手遅れcaution）※ファンの調査・出発点",
        "url": "https://miruwz7.blog.jp/archives/20786143.html"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その3」（手遅れcaution）※ファンの調査",
        "url": "https://ameblo.jp/hayabusa1043/entry-12643887130.html"
      },
      {
        "label": "国土地理院 住所検索（恵比寿西一丁目14番4号の代表地点）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=東京都渋谷区恵比寿西一丁目14-4"
      },
      {
        "label": "レストラン モナリザ 公式サイト（アクセス・恵比寿店の営業）",
        "url": "https://www.monnalisa.co.jp/access/"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "koriyama-culture-park",
    "name": "郡山カルチャーパーク（カルチャーセンター前のあたり）",
    "prefecture": "福島県",
    "city": "郡山市",
    "address": "福島県郡山市安積町成田字東丸山61",
    "lat": 37.3672,
    "lng": 140.3293,
    "precision": "facility",
    "category": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地調査 2 件（てゆーか、ロケ地ってどこ？・はやぶさのブログ）（ほかに検索結果で見たファンの X の投稿も同じ）が、「探せ ダイヤモンドリリー」MV のバス停の場面をこの公園のカルチャーセンター前（駐車場のそば）としている。公式の発表は無い（同じ MV の安積歴史博物館は施設が公式に撮影協力を告知）",
    "visit": "ok",
    "cautions": [
      "市の施設（遊園地・体育館などのある公園）です。開園時間・休園日は公式で確認する",
      "駐車場のそばなので、車の出入りに注意し、通路をふさがない",
      "撮影時はほかの利用者（特に子ども）が写らないようにする",
      "MV のバス停は撮影用に置かれたもので、今は無いと考えられる（未確認）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（探せ ダイヤモンドリリー）※ファンの調査・出発点",
        "url": "https://miruwz7.blog.jp/archives/20786314.html"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その5」（探せ ダイヤモンドリリー）※ファンの調査",
        "url": "https://ameblo.jp/hayabusa1043/entry-12644670681.html"
      },
      {
        "label": "AGCエレクトロニクス郡山カルチャーパーク 公式（所在地）",
        "url": "https://www.koriyamaculturepark.com/"
      },
      {
        "label": "国土地理院 住所検索（安積町成田東丸山61番地の代表地点）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=福島県郡山市安積町成田字東丸山61"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "shibuya-station-east-exit-footbridge",
    "name": "渋谷駅東口歩道橋（国道246号・明治通り）",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": "東京都渋谷区渋谷2丁目・3丁目（渋谷駅東口交差点）",
    "lat": 35.659,
    "lng": 139.703,
    "precision": "area",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地調査（てゆーか、ロケ地ってどこ？）が「虹の素」MV の夜の歩道橋の場面（曲の中の数か所）をこの歩道橋とし、別のファンのブログも曲の後の再会の場面を「渋谷警察署前の新しい歩道橋」（＝東口交差点の歩道橋。2019 年 3 月に架け替え完了）としている。公式の発表は無い",
    "visit": "ok",
    "cautions": [
      "人通りのとても多い歩道橋です。立ち止まって通路をふさがない・手すりに乗り出さない",
      "通行人が写らないようにする",
      "MV のころ（2019 年）と比べて、周りのビルの景色は変わっている"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（虹の素）※ファンの調査",
        "url": "https://miruwz7.blog.jp/archives/20786540.html"
      },
      {
        "label": "ファンのブログ（虹の素 MV の雑記）※ファンの調査",
        "url": "https://ameblo.jp/nix52/entry-12958771320.html"
      },
      {
        "label": "シブヤ経済新聞「渋谷駅東口歩道橋、『ロの字』通路が全て開通」",
        "url": "https://www.shibukei.com/headline/13963/"
      },
      {
        "label": "OpenStreetMap Nominatim（交差点わきのバス停「渋谷駅東口」2 か所の間をエリアとした）",
        "url": "https://nominatim.openstreetmap.org/search?q=渋谷駅東口&format=jsonv2"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "keisei-arakawa-bridge-riverside",
    "name": "京成本線 荒川橋梁のたもと（荒川河川敷・足立区側）",
    "prefecture": "東京都",
    "city": "足立区",
    "address": "東京都足立区柳原1丁目（荒川河川敷）",
    "lat": 35.746,
    "lng": 139.819,
    "precision": "area",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地調査 2 件（てゆーか、ロケ地ってどこ？・はやぶさのブログ）が、「ズルいよ ズルいね」MV の諸橋沙夏が泣く場面を、京成本線が荒川を渡る鉄橋の下の河川敷としている。公式の発表は無い",
    "visit": "ok",
    "cautions": [
      "河川敷です。大雨・台風の後の増水時は近づかない",
      "線路・鉄橋の敷地や柵の中には入らない",
      "ジョギング・自転車の通行の妨げにならないようにする",
      "京成本線の荒川橋梁は架け替えの工事中（国土交通省と京成電鉄の事業）。河川敷に工事の囲いがある場所があるので、工事の区域に入らない"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（ズルいよ ズルいね）※ファンの調査",
        "url": "https://miruwz7.blog.jp/archives/20786682.html"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その8」（ズルいよ ズルいね の続き）※ファンの調査",
        "url": "https://ameblo.jp/hayabusa1043/entry-12645339139.html"
      },
      {
        "label": "Wikipedia「荒川橋梁 (京成本線)」（所在地・座標）",
        "url": "https://ja.wikipedia.org/wiki/荒川橋梁_(京成本線)"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "facilityState": {
      "status": "open",
      "note": "鉄橋の架け替え工事中（国土交通省と京成電鉄の事業）。新しい橋ができると今の鉄橋は使われなくなる計画で、MV と同じ景色が見られなくなる可能性がある（撤去の時期は公式ページに書かれていない）",
      "sources": [
        {
          "label": "国土交通省 荒川下流河川事務所「京成本線荒川橋梁架替」（工事だより 10号・2026年秋まで）",
          "url": "https://www.ktr.mlit.go.jp/arage/arage01103.html"
        },
        {
          "label": "京成電鉄 お知らせ（2022-09-28）荒川橋梁及び綾瀬川橋梁架替工事",
          "url": "https://www.keisei.co.jp/cms/files/keisei/MASTER/0110/lf2Q7lX2.pdf"
        }
      ]
    },
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "ikebukuro-ohashi",
    "name": "池袋大橋（JR の線路をまたぐ橋）",
    "prefecture": "東京都",
    "city": "豊島区",
    "address": "東京都豊島区上池袋2丁目",
    "lat": 35.7342,
    "lng": 139.7135,
    "precision": "facility",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地調査 2 件（てゆーか、ロケ地ってどこ？・はやぶさのブログ）が、「ズルいよ ズルいね」MV の佐々木舞香が泣く場面を、池袋駅の北で線路をまたぐこの橋（の歩道）としている。公式の発表は無い",
    "visit": "ok",
    "cautions": [
      "車の多い道路の橋です。歩道から出ない・立ち止まって通行をふさがない",
      "手すりに乗り出さない・線路に物を落とさない"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（ズルいよ ズルいね）※ファンの調査",
        "url": "https://miruwz7.blog.jp/archives/20786682.html"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その7」（ズルいよ ズルいね）※ファンの調査",
        "url": "https://ameblo.jp/hayabusa1043/entry-12645245210.html"
      },
      {
        "label": "Wikipedia「池袋大橋」",
        "url": "https://ja.wikipedia.org/wiki/池袋大橋"
      },
      {
        "label": "豊島区公式「橋の世界～その１（線路・道路にかかる橋）」",
        "url": "https://www.city.toshima.lg.jp/132/miryoku/meguru/spot/jimotoshima060.html"
      },
      {
        "label": "OpenStreetMap Nominatim（池袋大橋）",
        "url": "https://nominatim.openstreetmap.org/search?q=池袋大橋&format=jsonv2"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "doigahama-beach",
    "name": "土井ヶ浜海水浴場",
    "prefecture": "山口県",
    "city": "下関市",
    "address": "山口県下関市豊北町大字神田上",
    "lat": 34.299,
    "lng": 130.885,
    "precision": "area",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "豊北町観光協会の公式 Instagram（2020-10-28）が、「青春\"サブリミナル\"」MV を全編豊北町で撮影したと告知し、#ロケ地 とともに #土井ヶ浜海水浴場 #土井ヶ浜バンガロー を挙げている。どの場面かは、ファンのロケ地調査 3 件（冒頭・夕暮れ・メンバーが駆け込む場面など。沖の島影の一致を根拠にするものもある）による",
    "visit": "ok",
    "cautions": [
      "海辺では天候・波・潮の満ち引きに注意する",
      "海水浴シーズンは混雑する。地元の方や海水浴客の迷惑にならないようにする",
      "撮影時は周りの人が写らないようにする",
      "近くの宿泊施設・バンガローの敷地には入らない"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（青春\"サブリミナル\"）※ファンの調査",
        "url": "https://miruwz7.blog.jp/archives/20787449.html"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その11」（青春\"サブリミナル\" その2）※ファンの調査",
        "url": "https://ameblo.jp/hayabusa1043/entry-12646747146.html"
      },
      {
        "label": "べるしぃ note「青春\"サブリミナル\" MVロケ地探訪記」※ファンの調査",
        "url": "https://note.com/bellcy23/n/n312b5c8d8b22"
      },
      {
        "label": "豊北町観光協会 公式 Instagram（2020-10-28。全編を豊北町で撮影、#ロケ地 と場所のハッシュタグ。ログイン不要の埋め込みページで確認）",
        "url": "https://www.instagram.com/p/CG4zZ3urI9g/"
      },
      {
        "label": "おいでませ山口へ（山口県観光サイト）「土井ヶ浜海岸（海水浴場・キャンプ場）」",
        "url": "https://yamaguchi-tourism.jp/spot/detail_10868.html"
      },
      {
        "label": "OpenStreetMap Nominatim（土井ヶ浜海水浴場）",
        "url": "https://nominatim.openstreetmap.org/search?q=土井ヶ浜海水浴場&format=jsonv2"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-in-area",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "yumesakinami-park",
    "name": "夢崎波の公園（角島）",
    "prefecture": "山口県",
    "city": "下関市",
    "address": "山口県下関市豊北町大字角島",
    "lat": 34.3538,
    "lng": 130.8408,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "豊北町観光協会の公式 Instagram（2020-10-28）が、「青春\"サブリミナル\"」MV を全編豊北町で撮影したと告知し、#ロケ地 とともに #夢崎波の公園 を挙げている。どの場面かは、ファンのロケ地調査 3 件（大場花菜らの、ハマユウを守る柵と海の見える場所）による",
    "visit": "ok",
    "cautions": [
      "公園の利用ルールに従う。遊具・広場はほかの利用者（特に子ども）を優先する",
      "撮影時はほかの利用者が写らないようにする",
      "ハマユウの群生地の柵の中には入らない",
      "海沿いで風が強い日がある"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（青春\"サブリミナル\"）※ファンの調査",
        "url": "https://miruwz7.blog.jp/archives/20787449.html"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その11」（青春\"サブリミナル\" その2）※ファンの調査",
        "url": "https://ameblo.jp/hayabusa1043/entry-12646747146.html"
      },
      {
        "label": "べるしぃ note「青春\"サブリミナル\" MVロケ地探訪記」※ファンの調査",
        "url": "https://note.com/bellcy23/n/n312b5c8d8b22"
      },
      {
        "label": "豊北町観光協会 公式 Instagram（2020-10-28。全編を豊北町で撮影、#ロケ地 と場所のハッシュタグ。ログイン不要の埋め込みページで確認）",
        "url": "https://www.instagram.com/p/CG4zZ3urI9g/"
      },
      {
        "label": "おいでませ山口へ（山口県観光サイト）「夢崎波の公園」",
        "url": "https://yamaguchi-tourism.jp/spot/detail_11055.html"
      },
      {
        "label": "OpenStreetMap Nominatim（夢崎波の公園）",
        "url": "https://nominatim.openstreetmap.org/search?q=夢崎波の公園&format=jsonv2"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-in-area",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "tsunoshima-lighthouse-park",
    "name": "角島灯台公園",
    "prefecture": "山口県",
    "city": "下関市",
    "address": "山口県下関市豊北町大字角島2343-2",
    "lat": 34.3523,
    "lng": 130.8412,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "豊北町観光協会の公式 Instagram（2020-10-28）が、「青春\"サブリミナル\"」MV を全編豊北町で撮影したと告知し、#ロケ地 とともに #角島灯台 #角島灯台公園 を挙げている。どの場面かは、ファンのロケ地調査 2 件（園内の東屋風の建物での場面など）による",
    "visit": "ok",
    "cautions": [
      "公園の利用ルールに従う。遊具・広場はほかの利用者（特に子ども）を優先する",
      "撮影時はほかの利用者が写らないようにする",
      "灯台の見学（参観）は有料で、時間が決まっている（公式で確認）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その11」（青春\"サブリミナル\" その2）※ファンの調査",
        "url": "https://ameblo.jp/hayabusa1043/entry-12646747146.html"
      },
      {
        "label": "べるしぃ note「青春\"サブリミナル\" MVロケ地探訪記」※ファンの調査",
        "url": "https://note.com/bellcy23/n/n312b5c8d8b22"
      },
      {
        "label": "豊北町観光協会 公式 Instagram（2020-10-28。全編を豊北町で撮影、#ロケ地 と場所のハッシュタグ。ログイン不要の埋め込みページで確認）",
        "url": "https://www.instagram.com/p/CG4zZ3urI9g/"
      },
      {
        "label": "おいでませ山口へ（山口県観光サイト）「角島灯台／角島灯台公園」",
        "url": "https://yamaguchi-tourism.jp/spot/detail_11102.html"
      },
      {
        "label": "OpenStreetMap Nominatim（角島灯台公園）",
        "url": "https://nominatim.openstreetmap.org/search?q=角島灯台公園&format=jsonv2"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-in-area",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "makizaki-kaze-no-koen",
    "name": "牧崎風の公園と手前の坂道（角島）",
    "prefecture": "山口県",
    "city": "下関市",
    "address": "山口県下関市豊北町大字角島",
    "lat": 34.372,
    "lng": 130.87,
    "precision": "area",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "豊北町観光協会の公式 Instagram（2020-10-28）が、「青春\"サブリミナル\"」MV を全編豊北町で撮影したと告知し、#ロケ地 とともに #牧崎風の公園 を挙げている。どの場面かは、ファンのロケ地調査 3 件（メンバーが牧崎へ向かう坂道「風波のクロスロード」付近を駆け抜ける場面）による",
    "visit": "ok",
    "cautions": [
      "坂道は車も通る道で、手前は住宅のそばを通る。道の真ん中で立ち止まったり走ったりせず、静かに通る",
      "公園の遊歩道は岩場が多く足元が悪い（県の観光サイト）。歩きやすい靴で",
      "放牧場の柵の中には入らない",
      "海沿いで風が強い日がある"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（青春\"サブリミナル\"）※ファンの調査",
        "url": "https://miruwz7.blog.jp/archives/20787449.html"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その11」（青春\"サブリミナル\" その2）※ファンの調査",
        "url": "https://ameblo.jp/hayabusa1043/entry-12646747146.html"
      },
      {
        "label": "べるしぃ note「青春\"サブリミナル\" MVロケ地探訪記」※ファンの調査",
        "url": "https://note.com/bellcy23/n/n312b5c8d8b22"
      },
      {
        "label": "豊北町観光協会 公式 Instagram（2020-10-28。全編を豊北町で撮影、#ロケ地 と場所のハッシュタグ。ログイン不要の埋め込みページで確認）",
        "url": "https://www.instagram.com/p/CG4zZ3urI9g/"
      },
      {
        "label": "おいでませ山口へ（山口県観光サイト）ブログ「角島おすすめ…」（牧崎風の公園への道・注意）",
        "url": "https://yamaguchi-tourism.jp/blog/detail_20.html"
      },
      {
        "label": "OpenStreetMap Nominatim（牧崎風の公園）",
        "url": "https://nominatim.openstreetmap.org/search?q=牧崎風の公園&format=jsonv2"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-in-area",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "hotel-nishinagato-resort",
    "name": "ホテル西長門リゾート（角島大橋のたもと）",
    "prefecture": "山口県",
    "city": "下関市",
    "address": "山口県下関市豊北町",
    "lat": null,
    "lng": null,
    "precision": "unknown",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "豊北町観光協会の公式 Instagram（2020-10-28）が、「青春\"サブリミナル\"」MV を全編豊北町で撮影したと告知し、#ロケ地 とともに #ホテル西長門リゾート を挙げている。場面はファンの調査でチャペル・プール・テラスなど。宿泊施設のため、訪問は勧めず地図のピン・番地は出さない（前回は C としていた）",
    "visit": "no-visit",
    "cautions": [
      "宿泊施設です。チャペル・プール・客室などは宿泊者・利用者のための場所なので、撮影や見学を目的に立ち入らないでください（地図のピン・行き方は出していません）。",
      "宿泊者・結婚式の参列者などが写らないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "豊北町観光協会 公式 Instagram（2020-10-28。全編を豊北町で撮影、#ロケ地 と場所のハッシュタグ。ログイン不要の埋め込みページで確認）",
        "url": "https://www.instagram.com/p/CG4zZ3urI9g/"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（青春\"サブリミナル\"）※ファンの調査",
        "url": "https://miruwz7.blog.jp/archives/20787449.html"
      },
      {
        "label": "べるしぃ note「青春\"サブリミナル\" MVロケ地探訪記」※ファンの調査",
        "url": "https://note.com/bellcy23/n/n312b5c8d8b22"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "lodgingUse": "filming-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "former-tsunoshima-schools",
    "name": "旧角島小学校・旧角島中学校",
    "prefecture": "山口県",
    "city": "下関市",
    "address": "山口県下関市豊北町",
    "lat": null,
    "lng": null,
    "precision": "unknown",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "豊北町観光協会の公式 Instagram（2020-10-28）が、「青春\"サブリミナル\"」MV を豊北町で撮影したと伝え、#ロケ地 とともに #角島小学校 #角島中学校 を挙げている。角島小学校は 2020 年 3 月、角島中学校は 2006 年に統合で閉校している。場面はファンの調査で校庭・校舎など。学校の敷地のため、訪問は勧めず地図のピン・番地は出さない",
    "visit": "no-visit",
    "cautions": [
      "学校の敷地（旧校舎）です。立ち入りや外からの撮影を目的に訪れないでください（地図のピン・行き方は出していません）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "豊北町観光協会 公式 Instagram（2020-10-28。全編を豊北町で撮影、#ロケ地 と場所のハッシュタグ。ログイン不要の埋め込みページで確認）",
        "url": "https://www.instagram.com/p/CG4zZ3urI9g/"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（青春\"サブリミナル\"）※ファンの調査",
        "url": "https://miruwz7.blog.jp/archives/20787449.html"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その11」※ファンの調査",
        "url": "https://ameblo.jp/hayabusa1043/entry-12646747146.html"
      },
      {
        "label": "Wikipedia「山口県小学校の廃校一覧」（角島小学校の閉校）",
        "url": "https://ja.wikipedia.org/wiki/%E5%B1%B1%E5%8F%A3%E7%9C%8C%E5%B0%8F%E5%AD%A6%E6%A0%A1%E3%81%AE%E5%BB%83%E6%A0%A1%E4%B8%80%E8%A6%A7"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "harumibashi-park-toyosu-park",
    "name": "春海橋公園・豊洲公園（豊洲）",
    "prefecture": "東京都",
    "city": "江東区",
    "address": "東京都江東区豊洲2丁目",
    "lat": 35.6534,
    "lng": 139.7926,
    "precision": "area",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地調査（てゆーか、ロケ地ってどこ？・はやぶさのブログ・ほかのファンのブログ。検索で見たロケ地まとめサイトも同じ）が、「BPM170の君へ」MV の走る場面の多くを、隣り合う春海橋公園（都立の海上公園）と豊洲公園（区立）としている。公式の発表は無い。2 つの公園は隣り合うので 1 か所にまとめた。なお、同じファンの一人は後の記事で、別の MV の場面を説明するときに豊洲ぐるり公園を「BPM170 で知られる場所」と書いており、場面によっては説が分かれる",
    "visit": "ok",
    "cautions": [
      "公園の利用ルールに従う。遊具・広場はほかの利用者（特に子ども）を優先する",
      "撮影時はほかの利用者が写らないようにする",
      "水辺の柵を越えない",
      "広場はイベントで使われる日がある"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（BPM170の君へ）※ファンの調査",
        "url": "https://miruwz7.blog.jp/archives/20793782.html"
      },
      {
        "label": "はやぶさのブログ「=LOVE 聖地巡礼 その20」（BPM170の君へ）※ファンの調査",
        "url": "https://ameblo.jp/hayabusa1043/entry-12710478962.html"
      },
      {
        "label": "ファンのブログ「行ってみた：『#おふしょるにっと』撮影現場」（豊洲公園＝BPM170 の場所とする）※ファンの調査",
        "url": "https://ameblo.jp/nukuida/entry-12728040560.html"
      },
      {
        "label": "海上公園なび（東京港埠頭）「春海橋公園」",
        "url": "https://www.tptc.co.jp/park/02_02"
      },
      {
        "label": "OpenStreetMap Nominatim（春海橋公園・豊洲公園。2 つの代表地点の間をエリアとした）",
        "url": "https://nominatim.openstreetmap.org/search?q=豊洲公園&format=jsonv2"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "iwaki-akaoni",
    "name": "赤鬼（いわき駅前の居酒屋）",
    "prefecture": "福島県",
    "city": "いわき市",
    "address": "福島県いわき市平字白銀町3-1",
    "lat": 37.057,
    "lng": 140.8946,
    "precision": "facility",
    "category": "restaurant",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "イコノイジョイ公式チャンネルのはしご酒（いわき編）の動画内に「1軒目 赤鬼さん」のテロップと店の看板が出る",
    "visit": "ok",
    "cautions": [
      "営業中のお店。撮影目的の長居・店内での無断撮影はしない",
      "営業時間・定休日はお店の告知で確認",
      "動画は2024年7月の公開。今の営業はお店の告知で確かめてから行く",
      "お酒を出すお店です（20歳未満の飲酒は禁止）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（はしご酒 いわき編。動画内のテロップ）",
        "url": "https://www.youtube.com/watch?v=YEfEA3jOgwE"
      },
      {
        "label": "ホットペッパーグルメ（赤鬼の店舗情報・住所）",
        "url": "https://www.hotpepper.jp/strJ000297216/"
      },
      {
        "label": "国土地理院 住所検索（福島県いわき市平字白銀町3-1、番地まで一致）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E7%A6%8F%E5%B3%B6%E7%9C%8C%E3%81%84%E3%82%8F%E3%81%8D%E5%B8%82%E5%B9%B3%E5%AD%97%E7%99%BD%E9%8A%80%E7%94%BA3-1"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "visited",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "koenji-yakiton-nagara",
    "name": "やきとん長良（高円寺）",
    "prefecture": "東京都",
    "city": "杉並区",
    "address": "東京都杉並区高円寺南3-58-18 山本ビル1F",
    "lat": 35.7052,
    "lng": 139.6489,
    "precision": "facility",
    "category": "restaurant",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "イコノイジョイ公式チャンネルのはしご酒（高円寺編）の動画内に「2軒目「やきとん長良」」の字幕が出る。最後にも3店の名前を挙げたお礼の字幕がある",
    "visit": "ok",
    "cautions": [
      "営業中のお店。撮影目的の長居・店内での無断撮影はしない",
      "営業時間・定休日はお店の告知で確認",
      "動画は2024年12月の公開。今の営業はお店の告知で確かめてから行く",
      "お酒を出すお店です（20歳未満の飲酒は禁止）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（はしご酒 高円寺編。動画内の字幕）",
        "url": "https://www.youtube.com/watch?v=BPvNgGIKoeU"
      },
      {
        "label": "ホットペッパーグルメ（やきとん長良 NAGARA 高円寺の地図・住所）",
        "url": "https://www.hotpepper.jp/strJ003516082/map/"
      },
      {
        "label": "国土地理院 住所検索（東京都杉並区高円寺南3-58-18、番地まで一致）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E6%9D%89%E4%B8%A6%E5%8C%BA%E9%AB%98%E5%86%86%E5%AF%BA%E5%8D%973-58-18"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "visited",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "koenji-manma-jiima",
    "name": "まんまじぃま（高円寺）",
    "prefecture": "東京都",
    "city": "杉並区",
    "address": "東京都杉並区高円寺南4-27-18 ケーアイ高円寺ビル1F",
    "lat": 35.704,
    "lng": 139.6502,
    "precision": "facility",
    "category": "restaurant",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "イコノイジョイ公式チャンネルのはしご酒（高円寺編）の動画内に「3軒目「まんまじぃま」」の字幕が出る。最後にも3店の名前を挙げたお礼の字幕がある",
    "visit": "ok",
    "cautions": [
      "営業中のお店。撮影目的の長居・店内での無断撮影はしない",
      "営業時間・定休日はお店の告知で確認",
      "動画は2024年12月の公開。今の営業はお店の告知で確かめてから行く",
      "お酒を出すお店です（20歳未満の飲酒は禁止）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（はしご酒 高円寺編。動画内の字幕）",
        "url": "https://www.youtube.com/watch?v=BPvNgGIKoeU"
      },
      {
        "label": "高円寺百貨店（まんまじぃまの店舗紹介）",
        "url": "https://koenji-depart.com/shop_info/manma-jima/"
      },
      {
        "label": "ヒトサラ（まんまじぃまの店舗情報・住所）",
        "url": "https://hitosara.com/0031254372/"
      },
      {
        "label": "国土地理院 住所検索（東京都杉並区高円寺南4-27-18、番地まで一致）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E6%9D%89%E4%B8%A6%E5%8C%BA%E9%AB%98%E5%86%86%E5%AF%BA%E5%8D%974-27-18"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "visited",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "numazuko-kaisho-zero-ueno",
    "name": "沼津港 海将 zero 上野店",
    "prefecture": "東京都",
    "city": "台東区",
    "address": "東京都台東区上野6-9-13 1F",
    "lat": 35.7104,
    "lng": 139.7751,
    "precision": "facility",
    "category": "restaurant",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "イコノイジョイ公式チャンネルのはしご酒（上野編）の動画内に「1軒目「沼津港海将zero」」の字幕が出る。上野にある「海将 zero」は上野店（店の公式ページで住所を確認）",
    "visit": "ok",
    "cautions": [
      "営業中のお店。撮影目的の長居・店内での無断撮影はしない",
      "営業時間・定休日はお店の告知で確認",
      "動画は2025年11月の公開。今の営業はお店の告知で確かめてから行く",
      "お酒を出すお店です（20歳未満の飲酒は禁止）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（はしご酒 上野編。動画内の字幕）",
        "url": "https://www.youtube.com/watch?v=Hj0HB_c5yKw"
      },
      {
        "label": "沼津港 海将 zero 上野店 公式ページ（ぐるなび）",
        "url": "https://gdcm102.gorp.jp/"
      },
      {
        "label": "国土地理院 住所検索（東京都台東区上野6-9-13、番地まで一致）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E5%8F%B0%E6%9D%B1%E5%8C%BA%E4%B8%8A%E9%87%8E6-9-13"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "visited",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "hareruya-shinbashi",
    "name": "個室居酒屋 晴れる屋 新橋店",
    "prefecture": "東京都",
    "city": "港区",
    "address": "東京都港区新橋4-9-1 新橋プラザビル B102",
    "lat": 35.6642,
    "lng": 139.7565,
    "precision": "facility",
    "category": "restaurant",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "イコノイジョイ公式チャンネルのつんはしご（新橋編）の動画内に「一軒目「晴れる屋」」の字幕。新橋にある晴れる屋は新橋店（店の公式サイトで住所を確認）。個室の店内の様子も一致",
    "visit": "ok",
    "cautions": [
      "営業中のお店。撮影目的の長居・店内での無断撮影はしない",
      "営業時間・定休日はお店の告知で確認",
      "動画は2026年2月の公開。今の営業はお店の告知で確かめてから行く",
      "個室の居酒屋。ほかのお客さんの部屋をのぞかない",
      "お酒を出すお店です（20歳未満の飲酒は禁止）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（つんはしご 新橋編。動画内の字幕）",
        "url": "https://www.youtube.com/watch?v=K7CCROY8Xm4"
      },
      {
        "label": "国土地理院 住所検索（東京都港区新橋4-9-1、番地まで一致）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E6%B8%AF%E5%8C%BA%E6%96%B0%E6%A9%8B4-9-1"
      },
      {
        "label": "個室居酒屋 晴れる屋 新橋店 公式ページ（ぐるなび）",
        "url": "https://gf1a609.gorp.jp/"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "visited",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "fukuenya-shinbashi",
    "name": "福炎や（新橋）",
    "prefecture": "東京都",
    "city": "港区",
    "address": "東京都港区新橋2-9-6 烏森神社ビル4F",
    "lat": 35.6669,
    "lng": 139.7566,
    "precision": "facility",
    "category": "restaurant",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "イコノイジョイ公式チャンネルのつんはしご（新橋編）の動画内に「二軒目「福炎や」」の字幕（新橋の1店舗だけの店）",
    "visit": "ok",
    "cautions": [
      "営業中のお店。撮影目的の長居・店内での無断撮影はしない",
      "営業時間・定休日はお店の告知で確認",
      "動画は2026年2月の公開。今の営業はお店の告知で確かめてから行く",
      "ビルの4階の個室居酒屋",
      "お酒を出すお店です（20歳未満の飲酒は禁止）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（つんはしご 新橋編。動画内の字幕）",
        "url": "https://www.youtube.com/watch?v=K7CCROY8Xm4"
      },
      {
        "label": "ホットペッパーグルメ（福炎や 新橋の店舗情報・住所）",
        "url": "https://www.hotpepper.jp/strJ000711062/"
      },
      {
        "label": "国土地理院 住所検索（東京都港区新橋2-9-6、番地まで一致）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E6%B8%AF%E5%8C%BA%E6%96%B0%E6%A9%8B2-9-6"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "visited",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "asakusa-kaminarimon-nakamise",
    "name": "雷門・仲見世通り（浅草寺の参道）",
    "prefecture": "東京都",
    "city": "台東区",
    "address": "東京都台東区浅草1-2（雷門）〜浅草寺の参道",
    "lat": 35.7111,
    "lng": 139.7964,
    "precision": "area",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "イコノイジョイ公式チャンネルの浅草ロケ動画で、雷門の大ちょうちんの前で4人が並び、「仲見世通りに来ています」の字幕が出る",
    "visit": "ok",
    "cautions": [
      "参道は観光客で混み合う。通行の妨げになる場所で立ち止まって撮影しない",
      "お店の商品や店内を撮るときはお店に断る"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（浅草の初詣ロケ。動画内の字幕・雷門の映像）",
        "url": "https://www.youtube.com/watch?v=YRwk6TmnUmU"
      },
      {
        "label": "OpenStreetMap（雷門の位置）",
        "url": "https://www.openstreetmap.org/search?query=%E9%9B%B7%E9%96%80%20%E5%8F%B0%E6%9D%B1%E5%8C%BA"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-in-area",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "yomiuriland",
    "name": "よみうりランド",
    "prefecture": "東京都",
    "city": "稲城市",
    "address": "東京都稲城市矢野口（よみうりランド）",
    "lat": 35.6252,
    "lng": 139.5188,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "イコノイジョイ公式チャンネルの「The 5th Special Movie」の説明欄に「ロケーション協力：よみうりランド」。動画では夜のイルミネーションの前で踊る",
    "visit": "ok",
    "cautions": [
      "入園は有料。営業日・営業時間・イルミネーションの開催期間は公式で確認",
      "園内の撮影ルールに従う（ほかのお客さんが写り込まないように）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（The 5th Special Movie の説明欄）",
        "url": "https://www.youtube.com/watch?v=fvVnvK12ZAE"
      },
      {
        "label": "OpenStreetMap（よみうりランドの位置）",
        "url": "https://www.openstreetmap.org/search?query=%E3%82%88%E3%81%BF%E3%81%86%E3%82%8A%E3%83%A9%E3%83%B3%E3%83%89"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "ikazuchi-kitamatsudo-honten",
    "name": "雷 北松戸本店（ラーメン）",
    "prefecture": "千葉県",
    "city": "松戸市",
    "address": "千葉県松戸市北松戸3-1-76",
    "lat": 35.8023,
    "lng": 139.9148,
    "precision": "facility",
    "category": "restaurant",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "大谷映美里の個人 YouTube「みりにゃと申します。」の動画の説明文の「撮影協力」に「雷 北松戸本店」",
    "visit": "ok",
    "cautions": [
      "営業中のお店。撮影目的の長居・店内での無断撮影はしない",
      "営業時間・定休日はお店の告知で確認",
      "行列ができやすいお店。並ぶときは近所の迷惑にならないように"
    ],
    "closed": null,
    "sources": [
      {
        "label": "大谷映美里 YouTube「みりにゃと申します。」（説明文）",
        "url": "https://www.youtube.com/watch?v=MYDcp3vSmxI"
      },
      {
        "label": "ホットペッパーグルメ（雷 本店の店舗情報・住所）",
        "url": "https://www.hotpepper.jp/strJ000811874/"
      },
      {
        "label": "国土地理院 住所検索（千葉県松戸市北松戸3-1-76、番地まで一致）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E5%8D%83%E8%91%89%E7%9C%8C%E6%9D%BE%E6%88%B8%E5%B8%82%E5%8C%97%E6%9D%BE%E6%88%B83-1-76"
      },
      {
        "label": "中華蕎麦とみ田 公式（店舗案内：雷 北松戸本店）",
        "url": "https://www.tomita-cocoro.jp/kaminari.html"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "visited",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "edomondo-nakano",
    "name": "えどもんど 中野（ラーメン）",
    "prefecture": "東京都",
    "city": "中野区",
    "address": "東京都中野区中野5-56-12",
    "lat": 35.7085,
    "lng": 139.6662,
    "precision": "facility",
    "category": "restaurant",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "大谷映美里の個人 YouTube「みりにゃと申します。」の動画の説明文の「撮影協力」に「えどもんど 中野」",
    "visit": "ok",
    "cautions": [
      "営業中のお店。撮影目的の長居・店内での無断撮影はしない",
      "営業時間・定休日はお店の告知で確認",
      "行列ができやすいお店。並ぶときは近所の迷惑にならないように"
    ],
    "closed": null,
    "sources": [
      {
        "label": "大谷映美里 YouTube「みりにゃと申します。」（説明文）",
        "url": "https://www.youtube.com/watch?v=1QLZfSE6X3Q"
      },
      {
        "label": "なかのく通信（えどもんど中野の開店の記事・住所）",
        "url": "https://nakanoku2shin.com/archives/21621836.html"
      },
      {
        "label": "国土地理院 住所検索（東京都中野区中野5-56-12、番地まで一致）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E4%B8%AD%E9%87%8E%E5%8C%BA%E4%B8%AD%E9%87%8E5-56-12"
      },
      {
        "label": "SUSURU TV.（えどもんど 中野の店舗情報・営業時間）",
        "url": "https://www.susurulab.co.jp/edomondonakano/"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "visited",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "moko-tanmen-nakamoto-kamiitabashi",
    "name": "蒙古タンメン中本 上板橋本店",
    "prefecture": "東京都",
    "city": "板橋区",
    "address": "東京都板橋区常盤台4-33-3 浅香ビル201",
    "lat": 35.7639,
    "lng": 139.6762,
    "precision": "facility",
    "category": "restaurant",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "大谷映美里の個人 YouTube「みりにゃと申します。」の動画の説明文の「撮影協力」に「蒙古タンメン中本 本店」",
    "visit": "ok",
    "cautions": [
      "営業中のお店。撮影目的の長居・店内での無断撮影はしない",
      "営業時間・定休日はお店の告知で確認",
      "行列ができやすいお店。並ぶときは近所の迷惑にならないように"
    ],
    "closed": null,
    "sources": [
      {
        "label": "大谷映美里 YouTube「みりにゃと申します。」（説明文）",
        "url": "https://www.youtube.com/watch?v=B-BrYhxEh9I"
      },
      {
        "label": "蒙古タンメン中本 公式サイト（会社概要の店舗一覧）",
        "url": "https://www.moukotanmen-nakamoto.com/company/"
      },
      {
        "label": "国土地理院 住所検索（東京都板橋区常盤台4-33-3、番地まで一致）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E6%9D%BF%E6%A9%8B%E5%8C%BA%E5%B8%B8%E7%9B%A4%E5%8F%B04-33-3"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "visited",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "hankyu-umeda-main-store",
    "name": "阪急うめだ本店",
    "prefecture": "大阪府",
    "city": "大阪市北区",
    "address": "大阪府大阪市北区角田町8-7",
    "lat": 34.7021,
    "lng": 135.4985,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "大谷映美里がプロデュースするブランド Rosé Muse の大阪で初めてのポップアップ（3階、2024年3月・期間限定）を本人が訪れた動画。説明文に会場と住所",
    "visit": "ok",
    "cautions": [
      "ポップアップは2024年3月の期間限定で終わっている（今は同じ売り場は無い）",
      "百貨店の売り場での撮影はお店のルールに従う"
    ],
    "closed": null,
    "sources": [
      {
        "label": "大谷映美里 YouTube「みりにゃと申します。」（説明文に会場・住所）",
        "url": "https://www.youtube.com/watch?v=4ZQll47SZno"
      },
      {
        "label": "国土地理院 住所検索（大阪府大阪市北区角田町8-7、番地まで一致）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E5%A4%A7%E9%98%AA%E5%BA%9C%E5%A4%A7%E9%98%AA%E5%B8%82%E5%8C%97%E5%8C%BA%E8%A7%92%E7%94%B0%E7%94%BA8-7"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "visited",
    "secondaryScopes": [
      "featured"
    ],
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "showa-kinen-park",
    "name": "国営昭和記念公園",
    "prefecture": "東京都",
    "city": "立川市",
    "address": "東京都立川市・昭島市（国営昭和記念公園）",
    "lat": 35.7123,
    "lng": 139.3943,
    "precision": "area",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "大谷映美里の YouTube「みりにゃと申します。」のピクニックの回（2026-05-13 公開）。動画に公園名の字幕は無く、園内の様子と、本人が同じ時期に公園名を書いていたことから推定（公式の確認なし）",
    "visit": "ok",
    "cautions": [
      "入園は有料。開園時間・花の見ごろは公式で確認",
      "広い公園。ほかの利用者が写り込まないように撮影する"
    ],
    "closed": null,
    "sources": [
      {
        "label": "大谷映美里 YouTube「みりにゃと申します。」（チャリで来た）",
        "url": "https://www.youtube.com/watch?v=vy9tysVJFvQ"
      },
      {
        "label": "OpenStreetMap（国営昭和記念公園の位置）",
        "url": "https://www.openstreetmap.org/search?query=%E5%9B%BD%E5%96%B6%E6%98%AD%E5%92%8C%E8%A8%98%E5%BF%B5%E5%85%AC%E5%9C%92"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "omicho-market",
    "name": "近江町市場（金沢）",
    "prefecture": "石川県",
    "city": "金沢市",
    "address": "石川県金沢市上近江町（近江町市場）",
    "lat": 36.5719,
    "lng": 136.6558,
    "precision": "area",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "大谷映美里の個人 YouTube の金沢旅行の回。説明文のハッシュタグに「#近江町市場」があり、動画に市場の通路と鮮魚の店が映る",
    "visit": "ok",
    "cautions": [
      "市場のお店の商品・人を撮るときはお店に断る",
      "通路で立ち止まって長く撮影しない",
      "営業時間・定休日は市場の公式で確認"
    ],
    "closed": null,
    "sources": [
      {
        "label": "大谷映美里 YouTube「みりにゃと申します。」（金沢旅行の回の説明文）",
        "url": "https://www.youtube.com/watch?v=6loT5JM_yQo"
      },
      {
        "label": "OpenStreetMap（近江町市場の位置）",
        "url": "https://www.openstreetmap.org/search?query=%E8%BF%91%E6%B1%9F%E7%94%BA%E5%B8%82%E5%A0%B4"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "visited",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "umihotaru-pa",
    "name": "海ほたるパーキングエリア（東京湾アクアライン）",
    "prefecture": "千葉県",
    "city": "木更津市",
    "address": "千葉県木更津市中島地先 海ほたる",
    "lat": 35.463,
    "lng": 139.8764,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "大谷映美里の個人 YouTube の題名に「木更津アウトレットとコストコと海ほたるに行ってきた」と明記",
    "visit": "ok",
    "cautions": [
      "高速道路（アクアライン）の中のパーキングエリア。車・高速バスで行く",
      "展望デッキは風が強い日がある"
    ],
    "closed": null,
    "sources": [
      {
        "label": "大谷映美里 YouTube「みりにゃと申します。」（題名・説明文）",
        "url": "https://www.youtube.com/watch?v=JxiV1tdmbgQ"
      },
      {
        "label": "OpenStreetMap（海ほたるPA の位置）",
        "url": "https://www.openstreetmap.org/search?query=%E6%B5%B7%E3%81%BB%E3%81%9F%E3%82%8B"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "visited",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "karuizawa-prince-shopping-plaza",
    "name": "軽井沢・プリンスショッピングプラザ",
    "prefecture": "長野県",
    "city": "北佐久郡軽井沢町",
    "address": "長野県北佐久郡軽井沢町軽井沢",
    "lat": 36.3392,
    "lng": 138.6331,
    "precision": "facility",
    "category": "shop",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "大谷映美里の個人 YouTube の説明文は「軽井沢アウトレット」まで。軽井沢のアウトレットはここだけなので施設を推定（千歳・木更津のアウトレットと同じ判断）。公式の施設名の明記は無い",
    "visit": "ok",
    "cautions": [
      "営業時間は公式で確認",
      "店内の撮影はお店のルールに従う"
    ],
    "closed": null,
    "sources": [
      {
        "label": "大谷映美里 YouTube「みりにゃと申します。」（説明文）",
        "url": "https://www.youtube.com/watch?v=_TClQ4Pf4sg"
      },
      {
        "label": "OpenStreetMap（軽井沢・プリンスショッピングプラザの位置）",
        "url": "https://www.openstreetmap.org/search?query=%E8%BB%BD%E4%BA%95%E6%B2%A2%E3%83%BB%E3%83%97%E3%83%AA%E3%83%B3%E3%82%B9%E3%82%B7%E3%83%A7%E3%83%83%E3%83%94%E3%83%B3%E3%82%B0%E3%83%97%E3%83%A9%E3%82%B6"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "kiyomizu-dera",
    "name": "清水寺（仁王門・清水坂の参道）",
    "prefecture": "京都府",
    "city": "京都市東山区",
    "address": "京都府京都市東山区清水1丁目",
    "lat": 34.9943,
    "lng": 135.7844,
    "precision": "area",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "イコノイジョイ公式チャンネルの大阪＆京都旅の動画に「#清水寺参道で食べ歩き」「#清水寺」の字幕が出て、仁王門の前でメンバーが話す",
    "visit": "ok",
    "cautions": [
      "参拝の場所。境内のきまり（撮影禁止の場所など）に従う",
      "参道は混み合う。立ち止まって長く撮影しない"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（大阪＆京都旅。動画内の字幕）",
        "url": "https://www.youtube.com/watch?v=YgOd8ZpFaUU"
      },
      {
        "label": "OpenStreetMap（清水寺の位置）",
        "url": "https://www.openstreetmap.org/search?query=%E6%B8%85%E6%B0%B4%E5%AF%BA%20%E4%BA%AC%E9%83%BD%E5%B8%82%E6%9D%B1%E5%B1%B1%E5%8C%BA"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "visited",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "yasaka-koshindo",
    "name": "八坂庚申堂（金剛寺）",
    "prefecture": "京都府",
    "city": "京都市東山区",
    "address": "京都府京都市東山区金園町（八坂庚申堂）",
    "lat": 34.9984,
    "lng": 135.7788,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "イコノイジョイ公式チャンネルの大阪＆京都旅の動画に「#八坂庚申堂」の字幕が出て、色とりどりのくくり猿の前でメンバーが写る",
    "visit": "ok",
    "cautions": [
      "お寺の境内。参拝の人のじゃまにならないように撮影する",
      "混雑時は長く場所を取らない"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（大阪＆京都旅。動画内の字幕）",
        "url": "https://www.youtube.com/watch?v=YgOd8ZpFaUU"
      },
      {
        "label": "OpenStreetMap（八坂庚申堂の位置）",
        "url": "https://www.openstreetmap.org/search?query=%E5%85%AB%E5%9D%82%E5%BA%9A%E7%94%B3%E5%A0%82"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "visited",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "nishiki-market",
    "name": "錦市場（京都）",
    "prefecture": "京都府",
    "city": "京都市中京区",
    "address": "京都府京都市中京区錦小路通",
    "lat": 35.005,
    "lng": 135.7656,
    "precision": "area",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "イコノイジョイ公式チャンネルの大阪＆京都旅の動画に「#錦市場で食べ歩き」の字幕が出る",
    "visit": "ok",
    "cautions": [
      "市場のお店の商品・人を撮るときはお店に断る",
      "食べ歩きのルール（店先で食べるなど）に従う",
      "通路で立ち止まって長く撮影しない"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（大阪＆京都旅。動画内の字幕）",
        "url": "https://www.youtube.com/watch?v=YgOd8ZpFaUU"
      },
      {
        "label": "OpenStreetMap（錦市場の位置）",
        "url": "https://www.openstreetmap.org/search?query=%E9%8C%A6%E5%B8%82%E5%A0%B4%20%E4%BA%AC%E9%83%BD"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "visited",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "universal-studios-japan",
    "name": "ユニバーサル・スタジオ・ジャパン",
    "prefecture": "大阪府",
    "city": "大阪市此花区",
    "address": "大阪府大阪市此花区桜島2-1-33",
    "lat": 34.6656,
    "lng": 135.4325,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "イコノイジョイ公式チャンネルの大阪＆京都旅の動画に「USJの様子は写真でお伝えします!」の字幕（パークの中の映像は無く、写真で紹介）",
    "visit": "ok",
    "cautions": [
      "入場は有料。営業日・時間は公式で確認",
      "パークの撮影ルールに従う（ほかのお客さんが写り込まないように）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（大阪＆京都旅。動画内の字幕）",
        "url": "https://www.youtube.com/watch?v=YgOd8ZpFaUU"
      },
      {
        "label": "OpenStreetMap（ユニバーサル・スタジオ・ジャパンの位置）",
        "url": "https://www.openstreetmap.org/search?query=%E3%83%A6%E3%83%8B%E3%83%90%E3%83%BC%E3%82%B5%E3%83%AB%E3%83%BB%E3%82%B9%E3%82%BF%E3%82%B8%E3%82%AA%E3%83%BB%E3%82%B8%E3%83%A3%E3%83%91%E3%83%B3"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "visited",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "gigo-shinjuku-kabukicho",
    "name": "GiGO 新宿歌舞伎町",
    "prefecture": "東京都",
    "city": "新宿区",
    "address": "東京都新宿区歌舞伎町1-21-1 第二東亜会館 2F",
    "lat": 35.6952,
    "lng": 139.7013,
    "precision": "facility",
    "category": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "イコノイジョイ公式チャンネルのクレーンゲーム企画（大谷・齋藤樹愛羅・髙松）の説明欄に「撮影協力：GiGO 新宿歌舞伎町店」",
    "visit": "ok",
    "cautions": [
      "ゲームセンター。店内の撮影はお店のルールに従う",
      "夜の歌舞伎町は混み合う。年齢による入店時間の制限に注意"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（説明欄）",
        "url": "https://www.youtube.com/watch?v=4prgY9pFZ4Q"
      },
      {
        "label": "GiGO 公式サイト（GiGO新宿歌舞伎町の店舗情報・住所）",
        "url": "https://www.gigo.co.jp/shops/shinjuku-kabukicho"
      },
      {
        "label": "国土地理院 住所検索（東京都新宿区歌舞伎町1-21-1、番地まで一致）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E6%96%B0%E5%AE%BF%E5%8C%BA%E6%AD%8C%E8%88%9E%E4%BC%8E%E7%94%BA1-21-1"
      },
      {
        "label": "OpenStreetMap Nominatim（第二東亜会館の建物の代表地点）",
        "url": "https://nominatim.openstreetmap.org/search?q=%E7%AC%AC%E4%BA%8C%E6%9D%B1%E4%BA%9C%E4%BC%9A%E9%A4%A8&format=jsonv2"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "noborock-shibuya",
    "name": "NOBOROCK 渋谷店（ボルダリングジム）",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": "東京都渋谷区桜丘町9-1 ビアンクォードビル B1",
    "lat": 35.6549,
    "lng": 139.703,
    "precision": "facility",
    "category": "facility",
    "groups": [
      "equal-love",
      "not-equal-me"
    ],
    "status": "confirmed",
    "evidence": "イコノイジョイ公式チャンネルのイコノイ合同企画（＝LOVE 山本杏奈と ≠ME 本田珠由記）の説明欄に「撮影協力：NOBOROCK 渋谷店」",
    "visit": "ok",
    "cautions": [
      "利用は有料（初めての人は登録・講習あり）。営業時間は公式で確認",
      "ほかの利用者を撮らない"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（説明欄）",
        "url": "https://www.youtube.com/watch?v=8BbSwBPmchs"
      },
      {
        "label": "NOBOROCK 公式サイト（渋谷店）",
        "url": "https://noborock-climbing.com/program/shibuya/"
      },
      {
        "label": "国土地理院 住所検索（東京都渋谷区桜丘町9-1、番地まで一致）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E6%B8%8B%E8%B0%B7%E5%8C%BA%E6%A1%9C%E4%B8%98%E7%94%BA9-1"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "tokyo-skytree-town",
    "name": "東京スカイツリータウン（ソラマチ広場）",
    "prefecture": "東京都",
    "city": "墨田区",
    "address": "東京都墨田区押上1丁目（東京スカイツリータウン）",
    "lat": 35.7101,
    "lng": 139.8107,
    "precision": "area",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式の発表・動画の説明欄などに、場所の名前があります。",
    "visit": "ok",
    "cautions": [
      "お化け屋敷は2021年10月までの期間限定で、今は無い",
      "広場は催しによって様子が変わる"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（説明欄）",
        "url": "https://www.youtube.com/watch?v=SjXTQs_-wZQ"
      },
      {
        "label": "OpenStreetMap（東京スカイツリーの位置）",
        "url": "https://www.openstreetmap.org/search?query=%E6%9D%B1%E4%BA%AC%E3%82%B9%E3%82%AB%E3%82%A4%E3%83%84%E3%83%AA%E3%83%BC"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "hamarikyu-gardens",
    "name": "浜離宮恩賜庭園",
    "prefecture": "東京都",
    "city": "中央区",
    "address": "東京都中央区浜離宮庭園",
    "lat": 35.6602,
    "lng": 139.7638,
    "precision": "area",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "イコノイジョイ公式チャンネルの「しょこりさんぽ」築地編（音嶋莉沙・瀧脇笙古）の説明欄の撮影協力に「浜離宮恩賜庭園」",
    "visit": "ok",
    "cautions": [
      "入園は有料。開園時間・休園日は公式で確認",
      "庭園の決まりに従い、ほかの来園者のじゃまにならないように撮影する"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（説明欄）",
        "url": "https://www.youtube.com/watch?v=BIXts2VKfd4"
      },
      {
        "label": "OpenStreetMap（浜離宮恩賜庭園の位置）",
        "url": "https://www.openstreetmap.org/search?query=%E6%B5%9C%E9%9B%A2%E5%AE%AE%E6%81%A9%E8%B3%9C%E5%BA%AD%E5%9C%92"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "tsukiji-uogashi",
    "name": "築地魚河岸（浜焼きBBQテラスを含む）",
    "prefecture": "東京都",
    "city": "中央区",
    "address": "東京都中央区築地6丁目",
    "lat": 35.6639,
    "lng": 139.7708,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "イコノイジョイ公式チャンネルの「しょこりさんぽ」築地編の説明欄の撮影協力に「築地魚河岸」「築地魚河岸 浜焼きBBQテラス」",
    "visit": "ok",
    "cautions": [
      "市場の施設。営業時間（朝が中心）・休みの日は公式で確認",
      "お店の人・商品を撮るときは断る"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（説明欄）",
        "url": "https://www.youtube.com/watch?v=BIXts2VKfd4"
      },
      {
        "label": "OpenStreetMap（築地魚河岸の位置）",
        "url": "https://www.openstreetmap.org/search?query=%E7%AF%89%E5%9C%B0%E9%AD%9A%E6%B2%B3%E5%B2%B8"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "ginowan-stadium",
    "name": "ユニオンですからスタジアム宜野湾（宜野湾市立野球場）・宜野湾海浜公園",
    "prefecture": "沖縄県",
    "city": "宜野湾市",
    "address": "沖縄県宜野湾市（宜野湾海浜公園の中）",
    "lat": 26.2822,
    "lng": 127.7373,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "横浜DeNAベイスターズの2025年春季キャンプで、瀧脇笙古がトークショー（スタジアムの広場のステージ）とシーサーの絵付け体験（トロピカルビーチ）に出演。会場は球団・＝LOVE 公式のお知らせで確認",
    "visit": "ok",
    "cautions": [
      "キャンプの時期は混み合う。観覧のきまりは球団の案内で確認",
      "球場の中の撮影は施設・球団のルールに従う"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（出演情報：DeNA 2025 SPRING CAMP）",
        "url": "https://equal-love.jp/news/detail/9613"
      },
      {
        "label": "横浜DeNAベイスターズ 公式（2/15 瀧脇笙古さんの来場のお知らせ）",
        "url": "https://www.baystars.co.jp/news/2025/02/0207_04.php"
      },
      {
        "label": "イコノイジョイ公式 YouTube（説明欄）",
        "url": "https://www.youtube.com/watch?v=pKRW2fHU764"
      },
      {
        "label": "OpenStreetMap（宜野湾市立野球場の位置）",
        "url": "https://www.openstreetmap.org/search?query=%E5%AE%9C%E9%87%8E%E6%B9%BE%E5%B8%82%E7%AB%8B%E9%87%8E%E7%90%83%E5%A0%B4"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "shibuya-modi",
    "name": "渋谷モディ（MODI）",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": "東京都渋谷区神南1-21-3",
    "lat": 35.6618,
    "lng": 139.7007,
    "precision": "facility",
    "category": "exhibition",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせで「イコノイジョイ衣装展」（2023年1月、2階 東京アニメセンター）の会場、イコノイジョイチャンネルの説明欄で「イコノイジョイミュージアム」東京会場（2023年7〜8月、hmv museum 渋谷・HMV&BOOKS SHIBUYA）と明記。どちらもメンバーが訪れた動画がある",
    "visit": "ok",
    "cautions": [
      "展示はどちらも期間限定で終わっている（今は同じ展示は無い）",
      "建物の中の店・催しの撮影ルールに従う"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（「イコノイジョイ衣装展」開催のお知らせ）",
        "url": "https://equal-love.jp/news/detail/6130"
      },
      {
        "label": "東京アニメセンター（イコノイジョイ衣装展）",
        "url": "https://tokyoanimecenter.jp/event/ikonoijoy/"
      },
      {
        "label": "イコノイジョイ公式 YouTube（イコノイジョイミュージアムの回の説明欄）",
        "url": "https://www.youtube.com/watch?v=3IgaFhE3uys"
      },
      {
        "label": "国土地理院 住所検索（東京都渋谷区神南1-21-3、番地まで一致）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E6%B8%8B%E8%B0%B7%E5%8C%BA%E7%A5%9E%E5%8D%971-21-3"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "held-at",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "okonomimura-hiroshima",
    "name": "お好み村（広島・新天地プラザビル）",
    "prefecture": "広島県",
    "city": "広島市中区",
    "address": "広島県広島市中区新天地5-13 新天地プラザビル 2〜4F",
    "lat": 34.3912,
    "lng": 132.4616,
    "precision": "facility",
    "category": "restaurant",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "イコノイジョイ公式チャンネルの「いおあん超自由旅」で、お好み焼き店が何軒も入ったビルの案内板を指して「てつさん」の字幕が出て、2人が店にサインを書く。ファンのグルメまとめは「お好み村 てつ」とし、お好み村の2階に「てつ」がある（店の紹介サイトで確認）。動画の中でビルの名前は確かめていない。また、山本杏奈「おかえり、花便り」MV の 0:20 に「お好み村」の看板（新天地）が映る（検証役が確認）",
    "visit": "ok",
    "cautions": [
      "営業中のお店。撮影目的の長居・店内での無断撮影はしない",
      "営業時間・定休日はお店の告知で確認",
      "ビルの中に小さなお店が並ぶ。通路をふさいで撮影しない"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube（いおあん超自由旅。動画内の字幕）",
        "url": "https://www.youtube.com/watch?v=FFILw3D41B8"
      },
      {
        "label": "Retty（てつ お好み村の店舗情報・住所 2F）",
        "url": "https://retty.me/area/PRE34/ARE152/SUB56605/100001685618/"
      },
      {
        "label": "推しグルメ巡礼MAP（候補の手がかり。お好み村てつ）",
        "url": "https://gourmet.oshikatsu-guide.com/articles/2026/05/13/equallove-gourmet-matome/"
      },
      {
        "label": "国土地理院 住所検索（広島県広島市中区新天地5-13、番地まで一致）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E5%BA%83%E5%B3%B6%E7%9C%8C%E5%BA%83%E5%B3%B6%E5%B8%82%E4%B8%AD%E5%8C%BA%E6%96%B0%E5%A4%A9%E5%9C%B05-13"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "enoshima-aquarium",
    "name": "新江ノ島水族館",
    "prefecture": "神奈川県",
    "city": "藤沢市",
    "address": "神奈川県藤沢市片瀬海岸2-19-1",
    "lat": 35.3101,
    "lng": 139.4794,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせで、野口衣織が声優を務めた新江ノ島水族館とのコラボアニメ「クラゲの相談」が館内で上映（2019年3月から1か月）",
    "visit": "ok",
    "cautions": [
      "入館は有料。営業時間は公式で確認",
      "館内の撮影ルールに従う（フラッシュ禁止など）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（えのしまんず SPINOFF クラゲの相談：新江ノ島水族館で上映）",
        "url": "https://equal-love.jp/news/detail/1437"
      },
      {
        "label": "OpenStreetMap（新江ノ島水族館の位置）",
        "url": "https://www.openstreetmap.org/search?query=%E6%96%B0%E6%B1%9F%E3%83%8E%E5%B3%B6%E6%B0%B4%E6%97%8F%E9%A4%A8"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "featured",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "myojinyu-minamiyukigaya",
    "name": "明神湯（銭湯）",
    "prefecture": "東京都",
    "city": "大田区",
    "address": "東京都大田区南雪谷5-14-7",
    "lat": 35.5897,
    "lng": 139.6901,
    "precision": "facility",
    "category": "onsen",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "「呪って呪って」MV の銭湯の場面を、2つのファンのロケ地調査がそろってこの銭湯としている（公式の発表はない）。東京都のロケ地データベースにも撮影に使える銭湯として載っている",
    "visit": "ok",
    "cautions": [
      "営業中の銭湯。営業日・時間は事前に確認する",
      "浴室・脱衣所では撮影しない（MV の場面は浴室の中）",
      "ほかの入浴客の迷惑にならないようにする",
      "外観を撮るときは通行の妨げにならないようにし、周りの人が写らないようにする"
    ],
    "closed": null,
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
        "label": "東京フィルムコミッション 東京ロケーションボックス「明神湯」（住所・撮影に使える施設であること）",
        "url": "https://www.locationbox.metro.tokyo.lg.jp/catalog/937/"
      },
      {
        "label": "OpenStreetMap（座標）",
        "url": "https://www.openstreetmap.org/search?query=%E6%98%8E%E7%A5%9E%E6%B9%AF%20%E5%A4%A7%E7%94%B0%E5%8C%BA"
      },
      {
        "label": "東急電鉄 公式サイト（雪が谷大塚駅周辺：明神湯。営業時間・定休日）",
        "url": "https://www.tokyu.co.jp/area/yukigaya-otsuka/article/arti-01JTMSVX5QFK22HXJYD6RHDYK7/"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "konno-hachimangu",
    "name": "金王八幡宮",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": "東京都渋谷区渋谷3-5-12",
    "lat": 35.6576,
    "lng": 139.7063,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "「呪って呪って」MV の神社の場面を、2つのファンのロケ地調査がそろってこの神社（神楽殿）としている（公式の発表はない）",
    "visit": "ok",
    "cautions": [
      "神社の境内。参拝の妨げにならないようにする",
      "神楽殿・社殿には上がらない",
      "境内の撮影のきまりに従い、周りの人が写らないようにする"
    ],
    "closed": null,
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
        "label": "Wikipedia「金王八幡宮」（所在地・座標）",
        "url": "https://ja.wikipedia.org/wiki/金王八幡宮"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "yoyogi-nohbutai",
    "name": "代々木能舞台",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": "東京都渋谷区代々木4-36-14",
    "lat": 35.6809,
    "lng": 139.6897,
    "precision": "facility",
    "category": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "「呪って呪って」MV の能舞台の場面を、2つのファンのロケ地調査がそろってここ（国の登録有形文化財の能舞台）としている（公式の発表はない）",
    "visit": "outside-only",
    "cautions": [
      "屋敷の中にある能舞台です。中に入れるのは能の公演・見学会などの催しの日だけ（チケット・予約が要る）。それ以外の日は門の中に入らず、外から見るだけにする",
      "屋敷の中にある能舞台。催しの日以外は門の中に入らない",
      "住宅地の中なので、前の道で立ち止まったり騒いだりしない"
    ],
    "closed": null,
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
        "label": "代々木能舞台 公式サイト（公演・見学・貸し出し）",
        "url": "https://www.yoyoginoubutai.com/blog/introduction.html"
      },
      {
        "label": "Wikipedia「代々木能舞台」（所在地・座標）",
        "url": "https://ja.wikipedia.org/wiki/代々木能舞台"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "tokyo-budokan-ayase",
    "name": "東京武道館（弓道場）",
    "prefecture": "東京都",
    "city": "足立区",
    "address": "東京都足立区綾瀬3-20-1",
    "lat": 35.7656,
    "lng": 139.8257,
    "precision": "facility",
    "category": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "「呪って呪って」MV の弓道場の場面を、2つのファンのロケ地調査がそろってこの施設の弓道場としている（公式の発表はない）",
    "visit": "outside-only",
    "cautions": [
      "弓道場は利用者（弓道をする人）のための場所です。見学を目的に弓道場に入らず、建物の外から見るだけにする",
      "大会・行事の日は混雑する。利用者の妨げにならないようにする",
      "撮影は施設のきまりに従い、周りの人が写らないようにする"
    ],
    "closed": null,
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
        "label": "Wikipedia「東京武道館」（所在地・座標）",
        "url": "https://ja.wikipedia.org/wiki/東京武道館"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "fujun-kissa-dope-ueno-okachimachi",
    "name": "不純喫茶ドープ 上野御徒町店",
    "prefecture": "東京都",
    "city": "台東区",
    "address": "東京都台東区上野1-8-3 上野鈴木ビル1F",
    "lat": 35.7059,
    "lng": 139.7705,
    "precision": "facility",
    "category": "cafe",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "「呪って呪って」MV に「不純喫茶ドープ」の看板が映る店の前の場面がある（自分で確認）。どの店舗かは、複数のファンの調査が外観から上野御徒町店としている（公式の発表はない）",
    "visit": "ok",
    "cautions": [
      "営業中の喫茶店。営業時間は公式で確認する",
      "撮影目的の長居・店内での無断撮影はしない（店内の撮影は店が有料で貸し出している）",
      "店の前で立ち止まって通行や来店の妨げにならないようにする"
    ],
    "closed": null,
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
        "label": "SHOOTEST「不純喫茶ドープ上野御徒町店」（住所・撮影の貸し出し）",
        "url": "https://shootest.jp/studio/s918/"
      },
      {
        "label": "Wikipedia「不純喫茶ドープ」（店舗が中野店と上野御徒町店の2つであること）",
        "url": "https://ja.wikipedia.org/wiki/不純喫茶ドープ"
      },
      {
        "label": "OpenStreetMap（座標）",
        "url": "https://www.openstreetmap.org/search?query=%E4%B8%8D%E7%B4%94%E5%96%AB%E8%8C%B6%E3%83%89%E3%83%BC%E3%83%97%20%E4%B8%8A%E9%87%8E"
      },
      {
        "label": "不純喫茶ドープ 公式 X（営業・時短のお知らせ。検索結果で 2026 年秋の投稿を確認）",
        "url": "https://x.com/kissadope"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "toyosu-gururi-park",
    "name": "豊洲ぐるり公園",
    "prefecture": "東京都",
    "city": "江東区",
    "address": "東京都江東区豊洲5丁目・6丁目",
    "lat": 35.646,
    "lng": 139.781,
    "precision": "area",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "「この空がトリガー」MV の水辺を走る場面と「ドライブ デート 都内」MV の場面を、それぞれ2つのファンのロケ地調査（ロケ地ブログ・聖地巡礼記）がこの公園としている（公式の発表はない）。「この空がトリガー」の 1:38 ごろにレインボーブリッジを望む水辺の遊歩道を走る場面があることは自分で確認した。公園は豊洲の埋立地を囲む長い水辺の遊歩道で、どの位置かまでは決めていない",
    "visit": "ok",
    "cautions": [
      "公園の利用者・ジョギングの人の妨げにならないようにする",
      "撮影時は周りの人が写らないようにする",
      "公園のきまり（スケートボード禁止など）に従う"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（この空がトリガー）",
        "url": "https://miruwz7.blog.jp/archives/20794308.html"
      },
      {
        "label": "ファンの聖地巡礼記 その28（この空がトリガー）",
        "url": "https://ameblo.jp/hayabusa1043/entry-12786543615.html"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（ドライブ デート 都内）",
        "url": "https://miruwz7.blog.jp/archives/22612563.html"
      },
      {
        "label": "ファンの聖地巡礼記 その36（ドライブ デート 都内）",
        "url": "https://ameblo.jp/hayabusa1043/entry-12830382345.html"
      },
      {
        "label": "OpenStreetMap（公園の位置）",
        "url": "https://www.openstreetmap.org/search?query=%E8%B1%8A%E6%B4%B2%E3%81%90%E3%82%8B%E3%82%8A%E5%85%AC%E5%9C%92"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "tamagawa-sengen-jinja",
    "name": "多摩川浅間神社",
    "prefecture": "東京都",
    "city": "大田区",
    "address": "東京都大田区田園調布1-55-12",
    "lat": 35.5874,
    "lng": 139.6686,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "「内緒バナシ」MV（縦型）の夏祭りの場面を、2つのファンのロケ地調査（ロケ地ブログ・聖地巡礼記）がそろってこの神社としている（川の向こうのビル群は武蔵小杉とされる。公式の発表はない）",
    "visit": "ok",
    "cautions": [
      "神社の境内。参拝の妨げにならないようにする",
      "境内の撮影のきまりに従い、周りの人が写らないようにする",
      "多摩川を見下ろす高台。足元に気をつける"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（内緒バナシ）",
        "url": "https://miruwz7.blog.jp/archives/28261978.html"
      },
      {
        "label": "ファンの聖地巡礼記 その40（内緒バナシ）",
        "url": "https://ameblo.jp/hayabusa1043/entry-12924543312.html"
      },
      {
        "label": "Wikipedia「多摩川浅間神社」（所在地・座標）",
        "url": "https://ja.wikipedia.org/wiki/多摩川浅間神社"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "makuhari-messe-mall",
    "name": "幕張新都心 メッセモール周辺（海浜幕張駅〜幕張メッセの遊歩道・歩道橋）",
    "prefecture": "千葉県",
    "city": "千葉市美浜区",
    "address": "千葉県千葉市美浜区中瀬1丁目",
    "lat": 35.651,
    "lng": 140.04,
    "precision": "area",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "「笑顔のレシピ」MV と「モラトリアム」MV の街の場面を、それぞれ2つのファンのロケ地調査が、海浜幕張駅から幕張メッセへ続く遊歩道（メッセモール）とその周りの歩道橋・広場としている（公式の発表はない）",
    "visit": "ok",
    "cautions": [
      "駅とイベント会場を結ぶ通路。イベントの日は大変混雑するので、立ち止まって通行の妨げにならないようにする",
      "歩道橋の上で長く立ち止まらない",
      "撮影時は周りの人が写らないようにする",
      "まわりはオフィス街。ビルの敷地には入らない"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（笑顔のレシピ）",
        "url": "https://miruwz7.blog.jp/archives/20793789.html"
      },
      {
        "label": "ファンの訪問記（笑顔のレシピ MV 撮影現場を訪問）",
        "url": "https://ameblo.jp/nukuida/entry-12745333534.html"
      },
      {
        "label": "ファンの聖地巡礼記 その22（笑顔のレシピ）",
        "url": "https://ameblo.jp/hayabusa1043/entry-12743709137.html"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（モラトリアム）",
        "url": "https://miruwz7.blog.jp/archives/29739293.html"
      },
      {
        "label": "ロケ地紹介ブログ（モラトリアム）",
        "url": "https://seichi-shioricho.com/moratorium-mv-location/"
      },
      {
        "label": "OpenStreetMap（メッセモールの位置）",
        "url": "https://www.openstreetmap.org/search?query=%E3%83%A1%E3%83%83%E3%82%BB%E3%83%A2%E3%83%BC%E3%83%AB%20%E5%8D%83%E8%91%89%E5%B8%82"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "motoyasu-bridge",
    "name": "元安橋（広島市）",
    "prefecture": "広島県",
    "city": "広島市中区",
    "address": "広島県広島市中区大手町1丁目（元安川に架かる橋）",
    "lat": 34.3941,
    "lng": 132.4537,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "山本杏奈「おかえり、花便り」MV の橋の場面を、ファンのロケ地ブログと聖地サイトがこの橋としている。MV の 2:12 の橋の石の親柱・上の街灯・黒い鉄の欄干が、Wikimedia Commons の元安橋の写真と一致した（公式の発表はない）",
    "visit": "ok",
    "cautions": [
      "平和記念公園のそばの橋。慰霊の場所の近くなので静かにふるまう",
      "橋の上で立ち止まって通行の妨げにならないようにする",
      "撮影時は周りの人が写らないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（おかえり、花便り）",
        "url": "https://miruwz7.blog.jp/archives/20794469.html"
      },
      {
        "label": "おしたび（＝LOVE のスポット一覧）",
        "url": "https://oshitabi.net/groups/equal_love/spots"
      },
      {
        "label": "OpenStreetMap（座標）",
        "url": "https://www.openstreetmap.org/search?query=%E5%85%83%E5%AE%89%E6%A9%8B%20%E5%BA%83%E5%B3%B6%E5%B8%82"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "shimanami-beach-innoshima",
    "name": "しまなみビーチ（因島・大浜海水浴場）",
    "prefecture": "広島県",
    "city": "尾道市",
    "address": "広島県尾道市因島大浜町57",
    "lat": 34.3569,
    "lng": 133.1682,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "山本杏奈「おかえり、花便り」MV の夕方の浜辺の場面を、ファンのロケ地ブログとファンの投稿（訪問記で引用）が因島大橋のたもとのこのビーチとしている。MV の 4:49 ごろの浜辺の奥に吊り橋の塔が見える（S2・検証役が確認）。公式の発表は無い",
    "visit": "ok",
    "cautions": [
      "尾道市の海水浴場。海開きの期間以外は監視員がいない。天候・波に注意する",
      "海水浴客の迷惑にならないようにし、周りの人が写らないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（おかえり、花便り）",
        "url": "https://miruwz7.blog.jp/archives/20794469.html"
      },
      {
        "label": "ファンの訪問記（僕らの街、君の故郷）",
        "url": "https://ameblo.jp/nukuida/entry-12795760351.html"
      },
      {
        "label": "因島観光協会「しまなみビーチ」（住所）",
        "url": "https://kanko-innoshima.jp/sightseeing_leisure/park/shimanamibeach"
      },
      {
        "label": "国土地理院 住所検索（広島県尾道市因島大浜町57番地。番地まで一致）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E5%BA%83%E5%B3%B6%E7%9C%8C%E5%B0%BE%E9%81%93%E5%B8%82%E5%9B%A0%E5%B3%B6%E5%A4%A7%E6%B5%9C%E7%94%BA57"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "shinko-chuo-hiroba",
    "name": "新港中央広場・新港サークルウォーク（横浜 みなとみらい）",
    "prefecture": "神奈川県",
    "city": "横浜市中区",
    "address": "神奈川県横浜市中区新港1丁目",
    "lat": 35.4527,
    "lng": 139.6409,
    "precision": "area",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "「ラストノートしか知らない」MV の齋藤樹愛羅の場面を、複数のファンのロケ地調査（ロケ地ブログ・聖地巡礼記・聖地サイト）がこの広場と円形の歩道橋の周りとしている（公式の発表はない）",
    "visit": "ok",
    "cautions": [
      "休日・イベントの日は人が多い。立ち止まって通行の妨げにならないようにする",
      "歩道橋の上で長く立ち止まらない",
      "撮影時は周りの人が写らないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（ラストノートしか知らない）",
        "url": "https://miruwz7.blog.jp/archives/22133777.html"
      },
      {
        "label": "ファンの聖地巡礼記 その35（ラストノートしか知らない）",
        "url": "https://ameblo.jp/hayabusa1043/entry-12827051163.html"
      },
      {
        "label": "おしたび「新港中央広場」",
        "url": "https://oshitabi.net/spots/75TmEXVAt3imqEfVuOjw"
      },
      {
        "label": "OpenStreetMap（広場の位置）",
        "url": "https://www.openstreetmap.org/search?query=%E6%96%B0%E6%B8%AF%E4%B8%AD%E5%A4%AE%E5%BA%83%E5%A0%B4"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "tomigaya-hodokyo",
    "name": "富ヶ谷歩道橋（山手通り）",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": "東京都渋谷区富ヶ谷1丁目・2丁目（山手通りの歩道橋）",
    "lat": 35.6678,
    "lng": 139.6881,
    "precision": "facility",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "「ラストノートしか知らない」MV の佐々木舞香の場面を、2つのファンのロケ地調査（ロケ地ブログ・聖地巡礼記）がこの歩道橋としている（公式の発表はない）",
    "visit": "ok",
    "cautions": [
      "交通量の多い山手通りの歩道橋。上で長く立ち止まらない",
      "通行の妨げにならないようにし、周りの人が写らないようにする"
    ],
    "closed": null,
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
        "label": "OpenStreetMap（座標）",
        "url": "https://www.openstreetmap.org/search?query=%E5%AF%8C%E3%83%B6%E8%B0%B7%E6%AD%A9%E9%81%93%E6%A9%8B"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "saigo-bashi-shibuya",
    "name": "西郷橋（旧山手通り）",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": "東京都渋谷区鉢山町・青葉台（旧山手通りの橋）",
    "lat": 35.6507,
    "lng": 139.6969,
    "precision": "facility",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "「ラストノートしか知らない」MV の佐々木舞香の場面を、2つのファンのロケ地調査（ロケ地ブログ・聖地巡礼記）がこの橋としている（公式の発表はない）",
    "visit": "ok",
    "cautions": [
      "車の多い道路の橋。歩道から出ない",
      "通行の妨げにならないようにし、周りの人が写らないようにする",
      "まわりは住宅地。静かにふるまう"
    ],
    "closed": null,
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
        "label": "OpenStreetMap（座標）",
        "url": "https://www.openstreetmap.org/search?query=%E8%A5%BF%E9%83%B7%E6%A9%8B%20%E6%B8%8B%E8%B0%B7%E5%8C%BA"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "nakagawa-station-plaza",
    "name": "中川駅前（みんなの広場・歩道橋）",
    "prefecture": "神奈川県",
    "city": "横浜市都筑区",
    "address": "神奈川県横浜市都筑区中川1丁目（横浜市営地下鉄 中川駅前）",
    "lat": 35.563,
    "lng": 139.57,
    "precision": "area",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "「ラストノートしか知らない」MV の瀧脇笙古・音嶋莉沙の場面を、複数のファンのロケ地調査（ロケ地ブログ・聖地巡礼記・聖地サイト）が中川駅前の広場と歩道橋としている（公式の発表はない。MV のバスとバス停は撮影用に用意したものとされる）",
    "visit": "ok",
    "cautions": [
      "駅前の広場・バス乗り場。利用者の妨げにならないようにする",
      "歩道橋の上で長く立ち止まらない",
      "撮影時は周りの人が写らないようにする"
    ],
    "closed": null,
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
      },
      {
        "label": "OpenStreetMap（中川駅の位置）",
        "url": "https://www.openstreetmap.org/search?query=%E4%B8%AD%E5%B7%9D%E9%A7%85%20%E6%A8%AA%E6%B5%9C%E5%B8%82"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "ariake-kita-ryokudo-park",
    "name": "有明北緑道公園",
    "prefecture": "東京都",
    "city": "江東区",
    "address": "東京都江東区有明2丁目",
    "lat": 35.635,
    "lng": 139.78,
    "precision": "area",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "15th シングル「ラストノートしか知らない」のジャケット写真・アーティスト写真の撮影地を、複数のファンの調査（ロケ地ブログ・聖地巡礼記・聖地サイト）がこの細長い公園（高架道路の下あたり）としている（公式の発表はない）",
    "visit": "ok",
    "cautions": [
      "公園の利用者の妨げにならないようにする",
      "撮影時は周りの人が写らないようにする",
      "入口が分かりにくい。工場などの敷地に入らない"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（ラストノートしか知らない アー写・ジャケ写）",
        "url": "https://miruwz7.blog.jp/archives/22134428.html"
      },
      {
        "label": "ファンの聖地巡礼記 その35",
        "url": "https://ameblo.jp/hayabusa1043/entry-12827051163.html"
      },
      {
        "label": "おしたび「有明北緑道公園」",
        "url": "https://oshitabi.net/spots/e7VKsjxjs5kCKl1Z9ezv"
      },
      {
        "label": "OpenStreetMap（公園の位置）",
        "url": "https://www.openstreetmap.org/search?query=%E6%9C%89%E6%98%8E%E5%8C%97%E7%B7%91%E9%81%93%E5%85%AC%E5%9C%92"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "tokyo-disneysea",
    "name": "東京ディズニーシー",
    "prefecture": "千葉県",
    "city": "浦安市",
    "address": "千葉県浦安市舞浜1-13",
    "lat": 35.6267,
    "lng": 139.8881,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "東京ディズニーリゾートの公式 PR の X が、日本テレビ系「ベストアーティスト2026」（2026-11-28）で出演者が東京ディズニーシーで一夜限りのパフォーマンスをすると告知し、＝LOVE 公式サイトが、その東京ディズニーシー 25 周年特別企画で「雪だるまつくろう」を歌うと告知している。パークの中のどのエリアかは公式の文に無い",
    "visit": "ok",
    "cautions": [
      "入園にはチケットが必要（日付指定）。パークの営業時間は公式で確認する",
      "パークの撮影ルールに従い、ほかのゲストが写り込まないように撮影する",
      "番組の特別企画は一夜限り。同じ演出・セットがあるとは限らない",
      "歌ったエリアの名前は公式の文では確かめられていない（放送の画面では『アナと雪の女王』のエリアのそりの前）"
    ],
    "closed": null,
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
        "label": "Wikipedia「東京ディズニーシー」（所在地・座標）",
        "url": "https://ja.wikipedia.org/wiki/%E6%9D%B1%E4%BA%AC%E3%83%87%E3%82%A3%E3%82%BA%E3%83%8B%E3%83%BC%E3%82%B7%E3%83%BC"
      }
    ],
    "lastChecked": "2026-12-03",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-03",
    "addedIn": "v429"
  },
  {
    "spotId": "nihon-univ-cst-funabashi-campus",
    "name": "日本大学理工学部 船橋キャンパス",
    "prefecture": "千葉県",
    "city": "船橋市",
    "address": "千葉県船橋市",
    "lat": null,
    "lng": null,
    "precision": "unknown",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "日本大学理工学部の公式 X が、「恋人以上、好き未満」MV にロケ地として撮影協力した（2025-02-14）、「超特急逃走中」MV に船橋キャンパスが撮影協力した（2025-02-28）と投稿している（X の埋め込み用の公開データで本文を確認）。2 曲の MV の説明欄の Special thanks にも「日本大学理工学部」とある。大学の構内のため訪問は勧めず、地図のピン・番地は出さない",
    "visit": "no-visit",
    "cautions": [
      "大学の構内です。学生・教職員のための場所なので、撮影や見学を目的に立ち入らないでください（地図のピン・行き方は出していません）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "日本大学理工学部 公式 X（2025-02-14：『恋人以上、好き未満』MV にロケ地として撮影協力）",
        "url": "https://x.com/NihonUniv_CST/status/1890242098500366806"
      },
      {
        "label": "日本大学理工学部 公式 X（2025-02-28：『超特急逃走中』MV で船橋キャンパスが撮影協力）",
        "url": "https://x.com/NihonUniv_CST/status/1895310748022427863"
      },
      {
        "label": "＝LOVE 公式 YouTube「恋人以上、好き未満」（説明欄の Special thanks）",
        "url": "https://www.youtube.com/watch?v=p-jc9qMpBb4"
      },
      {
        "label": "＝LOVE 公式 YouTube「超特急逃走中」（説明欄の Special thanks）",
        "url": "https://www.youtube.com/watch?v=d20dEAtbL08"
      }
    ],
    "lastChecked": "2026-12-04",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "spotId": "koei-veritas-school",
    "name": "光英VERITAS中学校・高等学校",
    "prefecture": "千葉県",
    "city": "松戸市",
    "address": "千葉県松戸市",
    "lat": null,
    "lng": null,
    "precision": "unknown",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "学校の公式ブログ（2024-04-05）が、16th シングルのカップリング曲「君の第3ボタン」の MV の撮影に協力し、曲の始めから終わりまで校内で撮影したと書いている。中学校・高校のため、訪問は勧めず、地図のピン・番地・校内の場所は出さない",
    "visit": "no-visit",
    "cautions": [
      "中学校・高校の校内です。生徒・教職員のための場所なので、立ち入ったり、校門・生徒を撮影したりしないでください（地図のピン・行き方は出していません）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "光英VERITAS中学校・高等学校 公式ブログ「＝ＬＯＶＥ『君の第３ボタン』」（2024-04-05）",
        "url": "https://www.veritas.ed.jp/blog/2024/04/post-329.html"
      },
      {
        "label": "＝LOVE 公式 YouTube「君の第3ボタン」",
        "url": "https://www.youtube.com/watch?v=xmo-UbsUZE4"
      }
    ],
    "lastChecked": "2026-12-04",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "spotId": "kait-hiroba",
    "name": "神奈川工科大学 KAIT広場",
    "prefecture": "神奈川県",
    "city": "厚木市",
    "address": "神奈川県厚木市",
    "lat": null,
    "lng": null,
    "precision": "unknown",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式 YouTube の「この空がトリガー」MV の説明欄に「Location cooperation：神奈川工科大学 KAIT広場」とある。大学の構内の施設のため訪問は勧めず、地図のピン・番地は出さない",
    "visit": "no-visit",
    "cautions": [
      "大学の構内の施設です。撮影や見学を目的に立ち入らないでください（地図のピン・行き方は出していません）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 YouTube「この空がトリガー」（説明欄の Location cooperation）",
        "url": "https://www.youtube.com/watch?v=20QJax8CwQo"
      }
    ],
    "lastChecked": "2026-12-04",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "spotId": "king-seimen-oji",
    "name": "キング製麺（王子・ラーメン）",
    "prefecture": "東京都",
    "city": "北区",
    "address": "東京都北区王子本町1-14-1",
    "lat": 35.7534,
    "lng": 139.7338,
    "precision": "facility",
    "category": "restaurant",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "ラーメンWalker 公式サイトの番組ページ（ラーメンWalkerTV2 第242回）が、王子の「キング製麺」の回にスペシャルゲストとして大谷映美里が出演した（番組に初登場）と紹介している",
    "visit": "ok",
    "cautions": [
      "営業中のお店。撮影目的の長居・店内での無断撮影はしない",
      "営業時間・定休日はお店の告知で確認",
      "行列ができやすいお店。並ぶときは近所の迷惑にならないように"
    ],
    "closed": null,
    "sources": [
      {
        "label": "ラーメンWalker 公式（ラーメンWalkerTV2 第242回『キング製麺』、2019-09）",
        "url": "https://ramen.walkerplus.com/tv/242"
      },
      {
        "label": "Retty（店舗情報・住所・営業時間。閉店の表示なし、2026-11 の口コミあり）",
        "url": "https://retty.me/area/PRE13/ARE24/SUB2404/100001471598/"
      },
      {
        "label": "国土地理院 住所検索（王子本町一丁目14番1号まで一致）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E5%8C%97%E5%8C%BA%E7%8E%8B%E5%AD%90%E6%9C%AC%E7%94%BA%E4%B8%80%E4%B8%81%E7%9B%AE14-1"
      },
      {
        "label": "食べログ（キング製麺の店舗ページ：店からの 2026 年 10 月の休業日のお知らせ・営業時間）",
        "url": "https://job.tabelog.com/restaurants?id=13232817"
      }
    ],
    "lastChecked": "2026-12-04",
    "confirmScope": "visited",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "spotId": "ramen-maikagura-chitosefunabashi",
    "name": "らーめん MAIKAGURA（千歳船橋）",
    "prefecture": "東京都",
    "city": "世田谷区",
    "address": "東京都世田谷区船橋1-38-4",
    "lat": 35.648,
    "lng": 139.619,
    "precision": "facility",
    "category": "restaurant",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "BS-TBS「ラーメンを食べる。」の公式ページの放送一覧に「#5 らーめん ＭＡＩＫＡＧＵＲＡ（東京・千歳船橋）大谷映美里（=LOVE）」とある（2024-01-03 放送）",
    "visit": "ok",
    "cautions": [
      "営業中のお店。撮影目的の長居・店内での無断撮影はしない",
      "営業時間・定休日はお店の告知で確認",
      "行列ができやすいお店。並ぶときは近所の迷惑にならないように"
    ],
    "closed": null,
    "sources": [
      {
        "label": "BS-TBS「ラーメンを食べる。」公式ページ（これまでの放送ラインナップ）",
        "url": "https://bs.tbs.co.jp/entertainment/ramenwotaberu/"
      },
      {
        "label": "TV LIFE（2023-12-27：らーめん MAIKAGURA（千歳船橋）2024-01-03 放送・出演 大谷映美里）",
        "url": "https://www.tvlife.jp/variety/648667"
      },
      {
        "label": "楽天ぐるなび（店舗情報・住所・営業時間。閉店の表示なし）",
        "url": "https://r.gnavi.co.jp/rss2phay0000/"
      },
      {
        "label": "国土地理院 住所検索（船橋一丁目38番4号まで一致）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E4%B8%96%E7%94%B0%E8%B0%B7%E5%8C%BA%E8%88%B9%E6%A9%8B%E4%B8%80%E4%B8%81%E7%9B%AE38-4"
      }
    ],
    "lastChecked": "2026-12-04",
    "confirmScope": "visited",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "spotId": "kokyo-run-course",
    "name": "皇居のランニングコース（皇居外周）",
    "prefecture": "東京都",
    "city": "千代田区",
    "address": "東京都千代田区（皇居の周り）",
    "lat": 35.685,
    "lng": 139.753,
    "precision": "area",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "広島ホームテレビの発表（2025-11-18）で、開局 55 周年特番「旅ランTV」の東京編で瀧脇笙古が皇居のランコース（約 5km）を走るとされ、＝LOVE 公式 X も瀧脇笙古の追加出演を告知している。座標は皇居の中心あたり（エリア）で、コースのどこで撮ったかは分からない",
    "visit": "ok",
    "cautions": [
      "一周約 5km の歩道。ランナーが多いので、立ち止まって撮影するときは通行の妨げにならないように",
      "皇居の中（宮殿など）には自由に入れない。周りの歩道・公園のこと"
    ],
    "closed": null,
    "sources": [
      {
        "label": "@Press（広島ホームテレビ 2025-11-18：「旅ランTV 宮島編」。東京では皇居ランも）",
        "url": "https://www.atpress.ne.jp/news/2977476"
      },
      {
        "label": "＝LOVE 公式 X（2025-11-18：瀧脇笙古の追加出演）",
        "url": "https://x.com/Equal_LOVE_12/status/1990615957484847200"
      },
      {
        "label": "OpenStreetMap（皇居の位置）",
        "url": "https://www.openstreetmap.org/search?query=%E7%9A%87%E5%B1%85"
      }
    ],
    "lastChecked": "2026-12-04",
    "confirmScope": "filmed-in-area",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "spotId": "shuzenji-onsen",
    "name": "修善寺温泉（温泉街・修禅寺のあたり）",
    "prefecture": "静岡県",
    "city": "伊豆市",
    "address": "静岡県伊豆市修善寺",
    "lat": 34.971,
    "lng": 138.928,
    "precision": "area",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "TBS・MBS の公式オンラインストア「アニまるっ！」の『=LOVEの夏休み！伊豆の旅』の紹介に、中編（大場花菜・音嶋莉沙・野口衣織）が浴衣で温泉街を散策し、修善寺で 3 人そろって同じ願いをすると書かれている。座標は修禅寺のあたり（エリア）。店・立ち寄り先の名前は公式の文に無い",
    "visit": "ok",
    "cautions": [
      "温泉街・お寺のまわりは生活の場所でもある。私有地や店先で長く撮影しない",
      "お寺の参拝のきまりに従う"
    ],
    "closed": null,
    "sources": [
      {
        "label": "アニまるっ！（TBS・MBS 公式オンラインストア）【特設】=LOVEの夏休み！伊豆の旅",
        "url": "https://animaru.jp/anmr/shop/prg/ikolove"
      },
      {
        "label": "＝LOVE 公式サイト「『=LOVEの夏休み！伊豆の旅』CS放送TBSチャンネル1で放送決定！」（各回のメンバー・放送日）",
        "url": "https://equal-love.jp/news/detail/3093"
      },
      {
        "label": "OpenStreetMap（修禅寺の位置）",
        "url": "https://www.openstreetmap.org/search?query=%E4%BF%AE%E7%A6%85%E5%AF%BA%20%E4%BC%8A%E8%B1%86%E5%B8%82"
      }
    ],
    "lastChecked": "2026-12-04",
    "confirmScope": "filmed-in-area",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "spotId": "brave-point-odaiba",
    "name": "BRAVE POINT 台場店（室内サバゲー）",
    "prefecture": "東京都",
    "city": "港区",
    "address": "東京都港区台場1-6-1（デックス東京ビーチ アイランドモール5F）",
    "lat": 35.6291,
    "lng": 139.7759,
    "precision": "facility",
    "category": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "1st アルバム「全部、内緒。」Type B の特典映像「イコラブ初体験チャレンジ」のサバイバルゲームの場面を、ファンのロケ地まとめ 2 件（てゆーか、ロケ地ってどこ？・おしたび）がこの店としている。公式のダイジェスト動画の 0:31 ごろに「…POINT」「30分から気軽にサバゲー体験」と読めるポスターが映ることは自分で確認した（店名の全部・「台場」の文字は読み取れない）。公式の発表は無い",
    "visit": "ok",
    "cautions": [
      "室内のサバイバルゲームの施設。遊ぶには予約・料金が要る（年齢などの決まりは店の案内で確認）",
      "ほかのお客さんが写り込まないように。施設の中の撮影は店のきまりに従う"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 YouTube「イコラブ初体験チャレンジ」ダイジェスト（0:31 ごろのポスター）",
        "url": "https://www.youtube.com/watch?v=7mgKF3fSUBo"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（1st Album 特典映像「イコラブ初体験チャレンジ」）",
        "url": "https://miruwz7.blog.jp/archives/25196527.html"
      },
      {
        "label": "おしたび（＝LOVE の聖地一覧：BRAVE POINT 台場店を YouTube・番組ロケ地として掲載）",
        "url": "https://oshitabi.net/groups/equal_love"
      },
      {
        "label": "BRAVE POINT 台場店 公式（アクセス・店舗情報・営業時間）",
        "url": "https://odaiba.brave-point.jp/access/"
      },
      {
        "label": "OpenStreetMap（デックス東京ビーチの位置）",
        "url": "https://www.openstreetmap.org/search?query=%E3%83%87%E3%83%83%E3%82%AF%E3%82%B9%E6%9D%B1%E4%BA%AC%E3%83%93%E3%83%BC%E3%83%81"
      }
    ],
    "lastChecked": "2026-12-04",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "spotId": "hitachinaka-kaihin-railway-minato-line",
    "name": "ひたちなか海浜鉄道 湊線（勝田駅〜阿字ヶ浦駅の沿線）",
    "prefecture": "茨城県",
    "city": "ひたちなか市",
    "address": "茨城県ひたちなか市（勝田駅〜阿字ヶ浦駅）",
    "lat": 36.345,
    "lng": 140.588,
    "precision": "area",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "日本テレビ「ヒルナンデス！」公式ページ（2026-02-17 の放送内容）に「ローカル線ぶらり旅inひたちなか海浜鉄道」のマドンナとして＝LOVE の髙松瞳さんが 2 度目の登場、とある（題名と紹介文を curl で確認）。前半は 2026-02-10 の放送（番組表のまとめで確認、＝LOVE 公式のスケジュールに 2 回の VTR 出演）。勝田駅から阿字ヶ浦駅までの 8 駅で降りて名物を探す企画。座標は那珂湊駅のあたり（路線の中ほど）のエリアで、どの店に入ったかは確かめていない",
    "visit": "ok",
    "cautions": [
      "路線の沿線（駅の周り）のエリア。駅のホーム・線路の近くでの撮影は鉄道会社のきまりに従う",
      "列車の本数が少ない路線。時刻表を確かめてから行く"
    ],
    "closed": null,
    "sources": [
      {
        "label": "日本テレビ「ヒルナンデス！」公式（2026-02-17：ローカル線ぶらり旅inひたちなか海浜鉄道。マドンナは髙松瞳）",
        "url": "https://www.ntv.co.jp/hirunan/articles/3081foa73y3fijntvt7k.html"
      },
      {
        "label": "＝LOVE 公式サイト スケジュール（2026-02-10 ヒルナンデス！髙松瞳 VTR 出演）",
        "url": "https://equal-love.jp/schedule/detail/11209"
      },
      {
        "label": "＝LOVE 公式サイト スケジュール（2026-02-17 ヒルナンデス！髙松瞳 VTR 出演）",
        "url": "https://equal-love.jp/schedule/detail/11211"
      },
      {
        "label": "TVでた蔵（2026-02-10 の放送内容：勝田駅〜阿字ヶ浦駅、マドンナとして髙松瞳）",
        "url": "https://datazoo.jp/tv/%E3%83%92%E3%83%AB%E3%83%8A%E3%83%B3%E3%83%87%E3%82%B9%EF%BC%81/1847649"
      },
      {
        "label": "OpenStreetMap（那珂湊駅の位置）",
        "url": "https://www.openstreetmap.org/search?query=%E9%82%A3%E7%8F%82%E6%B9%8A%E9%A7%85"
      }
    ],
    "lastChecked": "2026-12-04",
    "confirmScope": "filmed-in-area",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "spotId": "maxell-aqua-park-shinagawa",
    "name": "マクセル アクアパーク品川",
    "prefecture": "東京都",
    "city": "港区",
    "address": "東京都港区高輪4-10-30（品川プリンスホテル内）",
    "lat": 35.6284,
    "lng": 139.7358,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "大谷映美里が TOKYO MX「キッズが見てる！もしもタレントじゃなかったら」で水族館の飼育員に挑戦した回（2025-07-06）について、本人の Instagram に「マクセル アクアパーク品川さんありがとうございました」とあったとスポーツ報知が伝えている。本人の X は番組と「水族館の飼育員」までで施設名は無く、Instagram の投稿は開けていないので、推定（B）として扱う",
    "visit": "ok",
    "cautions": [
      "入場は有料。営業時間・イルカのショーの時間は施設の公式で確認",
      "館内の撮影ルールに従う（フラッシュ禁止など）。飼育員の仕事の場所（裏側）には入れない"
    ],
    "closed": null,
    "sources": [
      {
        "label": "スポーツ報知（2025-07-07：大谷映美里の Instagram にマクセル アクアパーク品川へのお礼）",
        "url": "https://hochi.news/articles/20250706-OHT1T51143.html"
      },
      {
        "label": "大谷映美里 公式 X（2025-06-24：番組で水族館の飼育員に挑戦）",
        "url": "https://x.com/otani_emiri/status/1937471283027185716"
      },
      {
        "label": "番組公式 YouTube「もしタレ」第14回の予告（説明欄）",
        "url": "https://www.youtube.com/watch?v=E-uHFzycoBY"
      },
      {
        "label": "マクセル アクアパーク品川 公式（アクセス：港区高輪4-10-30 品川プリンスホテル内）",
        "url": "https://www.aqua-park.jp/aqua/access/"
      },
      {
        "label": "OpenStreetMap（マクセル アクアパーク品川の位置）",
        "url": "https://www.openstreetmap.org/search?query=%E3%83%9E%E3%82%AF%E3%82%BB%E3%83%AB%20%E3%82%A2%E3%82%AF%E3%82%A2%E3%83%91%E3%83%BC%E3%82%AF%E5%93%81%E5%B7%9D"
      }
    ],
    "lastChecked": "2026-12-04",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "spotId": "pacific-drive-in-shichirigahama",
    "name": "Pacific DRIVE-IN（パシフィック ドライブイン）七里ヶ浜",
    "prefecture": "神奈川県",
    "city": "鎌倉市",
    "address": "神奈川県鎌倉市七里ガ浜東2-1-12",
    "lat": 35.3045,
    "lng": 139.5136,
    "precision": "facility",
    "category": "cafe",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "イコノイジョイ公式チャンネルの「しょこりさ鎌倉旅#2」（音嶋莉沙・瀧脇笙古、2023-05-15）の 3:20 ごろに「パシフィックドライブインさんへ入店」の字幕が出て、その前に店の看板（Pacific DRIVE-IN）が映る（自分で再生して確認）。同じ回の前半に江ノ電の七里ヶ浜駅の駅名標が映る。店の公式サイトで七里ヶ浜店の住所・営業を確認",
    "visit": "ok",
    "cautions": [
      "営業中のお店。撮影目的の長居・店内での無断撮影はしない",
      "営業時間は季節で変わる・不定休（店の公式で確認）",
      "七里ヶ浜海岸駐車場の中の店。国道134号沿いなので車に気をつける"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコノイジョイ公式 YouTube「しょこりさ鎌倉旅#2」（3:20 ごろの字幕）",
        "url": "https://www.youtube.com/watch?v=dX1BJYop8aQ"
      },
      {
        "label": "Pacific DRIVE-IN 公式（七里ヶ浜店の住所・営業時間）",
        "url": "https://pacificdrivein.com/"
      },
      {
        "label": "国土地理院 住所検索（七里ガ浜東二丁目1番12号まで一致）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E7%A5%9E%E5%A5%88%E5%B7%9D%E7%9C%8C%E9%8E%8C%E5%80%89%E5%B8%82%E4%B8%83%E9%87%8C%E3%82%AC%E6%B5%9C%E6%9D%B1%E4%BA%8C%E4%B8%81%E7%9B%AE1-12"
      }
    ],
    "lastChecked": "2026-12-04",
    "confirmScope": "visited",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "spotId": "tokyo-garden-theater",
    "name": "東京ガーデンシアター",
    "prefecture": "東京都",
    "city": "江東区",
    "address": "東京都江東区有明2-1-6",
    "lat": 35.6377,
    "lng": 139.7909,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE のレーベル（ソニー・ミュージックレーベルズ）の発表（2023-09-17）が、TBS の音楽番組の公開ライブ「CDTVライブ！ライブ！フェスティバル！2023」の初日（2023-09-16）が東京ガーデンシアターで開かれ、＝LOVE が初出演して 11 曲を歌ったと書いている（曲目も掲載）。＝LOVE 公式サイトに放送（CS TBSチャンネル1、2023-10-28）の出演情報",
    "visit": "ok",
    "cautions": [
      "コンサートホール。公演の日以外は中に入れない（外から見るだけ）",
      "公演日は周りが混む"
    ],
    "closed": null,
    "sources": [
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ 2023-09-17：CDTVライブ！ライブ！フェスティバル２０２３＠東京ガーデンシアターに出演・セットリスト）",
        "url": "https://prtimes.jp/main/html/rd/p/000003888.000013546.html"
      },
      {
        "label": "＝LOVE 公式サイト（2023-10-09：放送の出演情報）",
        "url": "https://equal-love.jp/news/detail/7381"
      },
      {
        "label": "国土地理院 住所検索（有明二丁目1番6号まで一致）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E6%B1%9F%E6%9D%B1%E5%8C%BA%E6%9C%89%E6%98%8E%E4%BA%8C%E4%B8%81%E7%9B%AE1-6"
      }
    ],
    "lastChecked": "2026-12-04",
    "confirmScope": "held-at",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "spotId": "nhk-hall",
    "name": "NHKホール",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": "東京都渋谷区神南2-2-1",
    "lat": 35.6671,
    "lng": 139.6974,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトが NHK「Venue101 EXTRA」の公開収録（2026-06-27、会場 NHKホール）への出演を告知。NHK「RAGAZZE！～少女たちよ！～」（2020-03-28 放送）も NHKホールでのステージ（ビルボード・ジャパンの報道。新型コロナのため無観客の収録）",
    "visit": "ok",
    "cautions": [
      "NHK のホール。公演・公開収録の日以外は中に入れない（外から見るだけ）",
      "公開収録の観覧は NHK の申し込みが要る"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（2026-05-25：Venue101 EXTRA 公開収録、会場 NHKホール）",
        "url": "https://equal-love.jp/news/detail/11517"
      },
      {
        "label": "Billboard JAPAN（2020-03-27：『RAGAZZE！～少女たちよ！～』NHKホールでのステージ・セットリスト）",
        "url": "https://www.billboard-japan.com/d_news/detail/86411/2"
      },
      {
        "label": "国土地理院 住所検索（神南二丁目2番1号まで一致）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E6%B8%8B%E8%B0%B7%E5%8C%BA%E7%A5%9E%E5%8D%97%E4%BA%8C%E4%B8%81%E7%9B%AE2-1"
      }
    ],
    "lastChecked": "2026-12-04",
    "confirmScope": "held-at",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "spotId": "hiroshima-international-conference-center",
    "name": "広島国際会議場（フェニックスホール）",
    "prefecture": "広島県",
    "city": "広島市中区",
    "address": "広島県広島市中区中島町1-5（平和記念公園内）",
    "lat": 34.3921,
    "lng": 132.451,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトが、NHK の音楽特番「いのちのうたフェス２０２５ 平和がいいに決まっている！」の公開収録（2025-07-18、会場 広島国際会議場フェニックスホール）への出演を告知",
    "visit": "ok",
    "cautions": [
      "平和記念公園の中の会議場。催しの日以外はホールに入れない",
      "公園の中は慰霊の場所でもある。静かに見学する"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（2025-05-22：いのちのうたフェス２０２５ の出演、会場 広島国際会議場フェニックスホール）",
        "url": "https://equal-love.jp/news/detail/9968"
      },
      {
        "label": "OpenStreetMap（広島国際会議場の位置）",
        "url": "https://www.openstreetmap.org/search?query=%E5%BA%83%E5%B3%B6%E5%9B%BD%E9%9A%9B%E4%BC%9A%E8%AD%B0%E5%A0%B4"
      }
    ],
    "lastChecked": "2026-12-04",
    "confirmScope": "held-at",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "spotId": "edion-peace-wing-hiroshima",
    "name": "エディオンピースウイング広島",
    "prefecture": "広島県",
    "city": "広島市中区",
    "address": "広島県広島市中区（中央公園内）",
    "lat": 34.4015,
    "lng": 132.4546,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "広島ホームテレビの発表（2024-05-20）と局の公式 X（2024-05-27）が、「旅ランTV」第 7 弾・広島市編（山本杏奈が出演）で新サッカースタジアム「エディオンピースウイング広島」やマツダスタジアムの周辺を走ったと書いている（X は埋め込み用の公開データで本文を確認）。2026-11 の「ラブ!!Jリーグ」では山本杏奈・大場花菜がスタジアムでホームゲームを観戦した（Ｊリーグ公式の放送告知・クラブ公式 X の案内）",
    "visit": "ok",
    "cautions": [
      "試合・イベントの日は周りが混む。スタジアムの中は試合の日や見学ツアーなどのときだけ",
      "公園の中の道。ランナー・自転車に気をつける"
    ],
    "closed": null,
    "sources": [
      {
        "label": "NEWSCAST（広島ホームテレビ 2024-05-20：旅ランTV 第7弾 広島市編）",
        "url": "https://newscast.jp/news/3112543"
      },
      {
        "label": "広島ホームテレビ 公式 X（2024-05-27：エディオンピースウイング広島やマツダスタジアム周辺をランニング）",
        "url": "https://x.com/HOMETV_PR/status/1795107703716450587"
      },
      {
        "label": "＝LOVE 公式サイト（2024-05-20：出演情報）",
        "url": "https://equal-love.jp/news/detail/8492"
      },
      {
        "label": "OpenStreetMap（エディオンピースウイング広島の位置）",
        "url": "https://www.openstreetmap.org/search?query=%E3%82%A8%E3%83%87%E3%82%A3%E3%82%AA%E3%83%B3%E3%83%94%E3%83%BC%E3%82%B9%E3%82%A6%E3%82%A4%E3%83%B3%E3%82%B0%E5%BA%83%E5%B3%B6"
      },
      {
        "label": "Ｊリーグ公式（2026-11-27「ラブ！！Ｊリーグ」#234：新コーナー「はじめてのＪリーグ」に山本杏奈・大場花菜）",
        "url": "https://www.jleague.jp/news/article/35480/",
        "kind": "organizer"
      },
      {
        "label": "サンフレッチェ広島 公式 X（「エディオンピースウイング広島に来場いただいた」放送の見逃し配信の案内）",
        "url": "https://x.com/sanfrecce_SFC/status/2127555919357919450",
        "kind": "organizer"
      }
    ],
    "lastChecked": "2026-12-23",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-04",
    "addedIn": "v436"
  },
  {
    "spotId": "gotemba-shimin-kaikan",
    "name": "御殿場市民会館",
    "prefecture": "静岡県",
    "city": "御殿場市",
    "address": "静岡県御殿場市萩原183-1",
    "lat": 35.3105,
    "lng": 138.931,
    "precision": "facility",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "御殿場市フィルムコミッションのロケ支援実績（2023年度）に「MV『ヒロインズ』(=LOVE) 撮影地：加藤学園御殿場キャンパス、御殿場市民会館」とある（市の公式ページの本文で確認）。会館の中のどこで撮ったかは書かれていない",
    "visit": "ok",
    "cautions": [
      "市の公共ホールです。ホールの中（客席・舞台）に入れるのは、公演・催しのある日にその催しの利用者としてだけ。撮影目的で立ち入らない",
      "ホール棟は毎週月曜が休館（祝日の場合は翌日）。大ホールは 2027年7月21日〜10月31日に工事で休館の予定（会館の公式のお知らせ）。行く前に会館の公式で確かめる",
      "ロビー・建物の外で撮るときは、ほかの利用者が写らないようにし、催しの妨げにならないように"
    ],
    "closed": null,
    "sources": [
      {
        "label": "御殿場市フィルムコミッション ロケ支援実績（2023年度：MV「ヒロインズ」(=LOVE) 撮影地：加藤学園御殿場キャンパス、御殿場市民会館）",
        "url": "https://www.city.gotemba.lg.jp/appeal/appeal-1/53.html"
      },
      {
        "label": "御殿場市民会館 公式サイト（アクセス：〒412-0042 御殿場市萩原183-1・休館日）",
        "url": "https://www.gotemba-shiminkaikan.jp/%E3%82%A2%E3%82%AF%E3%82%BB%E3%82%B9"
      },
      {
        "label": "御殿場市民会館 公式「大ホール休館のお知らせ」（2027-07-21〜10-31 音響設備工事。小ホール・会議棟は通常どおり）",
        "url": "https://www.gotemba-shiminkaikan.jp/p-info/12863.html"
      },
      {
        "label": "国土地理院 住所検索（静岡県御殿場市萩原183番地の代表地点）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E9%9D%99%E5%B2%A1%E7%9C%8C%E5%BE%A1%E6%AE%BF%E5%A0%B4%E5%B8%82%E8%90%A9%E5%8E%9F183-1"
      },
      {
        "label": "御殿場市民会館 公式「施設のご案内」（開館時間・休館日：ホール棟は毎週月曜日〈祝日の場合は翌日〉）",
        "url": "https://www.gotemba-shiminkaikan.jp/%e3%81%94%e6%a1%88%e5%86%85"
      }
    ],
    "lastChecked": "2026-12-05",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "spotId": "kato-gakuen-gotemba-campus",
    "name": "加藤学園 御殿場キャンパス",
    "prefecture": "静岡県",
    "city": "御殿場市",
    "address": "静岡県御殿場市",
    "lat": null,
    "lng": null,
    "precision": "unknown",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "御殿場市フィルムコミッションのロケ支援実績（2023年度）に「MV『ヒロインズ』(=LOVE) 撮影地：加藤学園御殿場キャンパス、御殿場市民会館」とある（市の公式ページの本文で確認）。学校の敷地のため訪問は勧めず、地図のピン・番地は出さない",
    "visit": "no-visit",
    "cautions": [
      "学校法人の敷地（2007年に閉校した短期大学の校舎）です。撮影や見学を目的に立ち入らないでください（地図のピン・行き方は出していません）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "御殿場市フィルムコミッション ロケ支援実績（2023年度：MV「ヒロインズ」(=LOVE) 撮影地：加藤学園御殿場キャンパス、御殿場市民会館）",
        "url": "https://www.city.gotemba.lg.jp/appeal/appeal-1/53.html"
      },
      {
        "label": "Wikipedia「富士フェニックス短期大学」（御殿場市水土野81-1。2007年廃止、加藤学園御殿場キャンパスとして利用）",
        "url": "https://ja.wikipedia.org/wiki/%E5%AF%8C%E5%A3%AB%E3%83%95%E3%82%A7%E3%83%8B%E3%83%83%E3%82%AF%E3%82%B9%E7%9F%AD%E6%9C%9F%E5%A4%A7%E5%AD%A6"
      }
    ],
    "lastChecked": "2026-12-05",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "spotId": "pier2-art-center",
    "name": "駁二藝術特區（ピア2アートセンター）",
    "localName": "駁二藝術特區 The Pier-2 Art Center",
    "country": "TW",
    "countryName": "台湾",
    "prefecture": null,
    "city": "高雄市",
    "address": "高雄市大勇路1號",
    "placeLevel": "facility",
    "lat": 22.6199,
    "lng": 120.282,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 SCHEDULE に 2018-03-24「メガポートフェス」（会場「海龍王」）。高雄市政府文化局の 2018 大港開唱の案内で、会場は駁二藝術特區・舞台に海龍王・出演者に =LOVE(JP)",
    "visit": "ok",
    "cautions": [
      "2018年の「海龍王」ステージが区域の中のどこにあったかは分かっていません（今の大港開唱は会場の配置が違います）",
      "倉庫を使った展示・店は、それぞれ開いている日・時間が違う。公式で確認する",
      "ほかの来場者・観光客が写り込まないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE「メガポートフェス」（2018-03-24 11:40〜12:20・海龍王）",
        "url": "https://equal-love.jp/schedule/detail/446"
      },
      {
        "label": "＝LOVE 公式 NEWS（台湾スペシャルライブ開催・メガポートフェス出演）",
        "url": "https://equal-love.jp/news/detail/431"
      },
      {
        "label": "高雄市政府文化局「2018大港開唱」（会場・舞台・出演者）",
        "url": "https://khcc.kcg.gov.tw/rwd_home03.aspx?ID=%246102&IDK=2&EXEC=D&DATA=743"
      },
      {
        "label": "Wikidata「駁二藝術特區」（座標）",
        "url": "https://www.wikidata.org/wiki/Q10566573"
      }
    ],
    "lastChecked": "2026-12-05",
    "confirmScope": "held-at",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "spotId": "syntrend-creative-park",
    "name": "三創生活園區（CLAPPER STUDIO）",
    "localName": "三創生活園區 Syntrend Creative Park（5F CLAPPER STUDIO）",
    "country": "TW",
    "countryName": "台湾",
    "prefecture": null,
    "city": "台北市",
    "address": "台北市中正區市民大道三段2號",
    "placeLevel": "facility",
    "lat": 25.0453,
    "lng": 121.531,
    "precision": "facility",
    "category": "live-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS・SCHEDULE に 2018-03-25「=LOVEスペシャルライブ in 台湾」、会場は三創生活園區 5階 clapper studio。施設の公式の会場案内で CLAPPER STUDIO は 5F",
    "visit": "ok",
    "cautions": [
      "5階の CLAPPER STUDIO は催しのある日だけ入れるホール",
      "建物は商業施設。営業時間は公式で確認する",
      "ほかの来場者・観光客が写り込まないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE「=LOVEスペシャルライブ in 台湾」",
        "url": "https://equal-love.jp/schedule/detail/443"
      },
      {
        "label": "＝LOVE 公式 NEWS（台湾スペシャルライブ開催決定）",
        "url": "https://equal-love.jp/news/detail/431"
      },
      {
        "label": "三創生活園區 公式（場地介紹：CLAPPER STUDIO 5F）",
        "url": "https://www.syntrend.com.tw/space/venues.html"
      },
      {
        "label": "Wikidata「三創生活園區」（座標）",
        "url": "https://www.wikidata.org/wiki/Q19851588"
      }
    ],
    "lastChecked": "2026-12-05",
    "confirmScope": "held-at",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "spotId": "taipei-101",
    "name": "台北101",
    "localName": "台北101 Taipei 101",
    "country": "TW",
    "countryName": "台湾",
    "prefecture": null,
    "city": "台北市（信義區）",
    "address": "台北市信義區信義路五段7號",
    "placeLevel": "facility",
    "lat": 25.0336,
    "lng": 121.5647,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式 X の「3月24日台湾レポート」と大場花菜の公式ブログ（台湾2日目の夕食）で、メンバー全員が台北101 の86階の「頂鮮101」で夕食",
    "visit": "ok",
    "cautions": [
      "メンバーが夕食をとった86階の「頂鮮101」は2021年12月31日に閉店し、今は別の店です",
      "展望台・店は有料・予約制のものがある。公式で確認する",
      "ほかの来場者・観光客が写り込まないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式X「3月24日台湾レポート」（2018-03-24）",
        "url": "https://x.com/Equal_LOVE_12/status/977548342841393152"
      },
      {
        "label": "大場花菜 公式ブログ「高級なイコラブ」（2018-03-28）",
        "url": "https://ameblo.jp/equal-oba/entry-12363843491.html"
      },
      {
        "label": "ETtoday（2021-12-16：頂鮮101 は年末で閉店）",
        "url": "https://www.ettoday.net/news/20211216/2147866.htm"
      },
      {
        "label": "Wikidata「台北101」（座標）",
        "url": "https://www.wikidata.org/wiki/Q83101"
      }
    ],
    "lastChecked": "2026-12-05",
    "confirmScope": "visited",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "spotId": "paris-nord-villepinte",
    "name": "パリ・ノール・ヴィルパント見本市会場",
    "localName": "Parc des Expositions de Paris-Nord Villepinte",
    "country": "FR",
    "countryName": "フランス",
    "prefecture": null,
    "city": "ヴィルパント（パリ近郊）",
    "address": null,
    "placeLevel": "facility",
    "lat": 48.9703,
    "lng": 2.5211,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS（2018-06-18）に JAPAN EXPO 2018 の出演（7/6 サイン会・ライブ、7/7 ライブ）と会場名。主催者の出演者ページ（保存版）も同じ日時",
    "visit": "ok",
    "cautions": [
      "JAPAN EXPO の各ステージが会場のどのホールにあったかは分かっていません",
      "催しがない日は外観の見学にとどめる（中は催しの来場者だけ）",
      "ほかの来場者・観光客が写り込まないようにする"
    ],
    "closed": null,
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
        "label": "OpenStreetMap「Trade Fair Paris Nord Villepinte」（座標）",
        "url": "https://www.openstreetmap.org/way/208037004"
      }
    ],
    "lastChecked": "2026-12-05",
    "confirmScope": "held-at",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "spotId": "eiffel-tower",
    "name": "エッフェル塔",
    "localName": "Tour Eiffel",
    "country": "FR",
    "countryName": "フランス",
    "prefecture": null,
    "city": "パリ",
    "address": null,
    "placeLevel": "facility",
    "lat": 48.8583,
    "lng": 2.2945,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "大場花菜の公式ブログ（2018-07-10）で、フランス遠征の2日目に最初に向かったのがエッフェル塔",
    "visit": "ok",
    "cautions": [
      "塔に登るのは有料（予約がおすすめ）。公式で確認する",
      "とても混雑する。持ち物に気をつける",
      "ほかの来場者・観光客が写り込まないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "大場花菜 公式ブログ「フランスに現る！！」（2018-07-10）",
        "url": "https://ameblo.jp/equal-oba/entry-12389864756.html"
      },
      {
        "label": "Wikidata「エッフェル塔」（座標）",
        "url": "https://www.wikidata.org/wiki/Q243"
      }
    ],
    "lastChecked": "2026-12-05",
    "confirmScope": "visited",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "spotId": "paris-city",
    "name": "パリ（市内）",
    "localName": "Paris",
    "country": "FR",
    "countryName": "フランス",
    "prefecture": null,
    "city": "パリ",
    "address": null,
    "placeLevel": "city",
    "lat": null,
    "lng": null,
    "precision": "unknown",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "大場花菜の公式ブログ（2018-07-10・07-11）で、フランス遠征の2日目にエッフェル塔へ行ったあと、セーヌ川沿いで撮影し、セーヌ川を船で一周するディナークルーズ。記事に「パリ」の言葉や河岸・船の名前は無い（エッフェル塔からの同じ日の流れとセーヌ川から、パリ市内と判断）",
    "visit": "ok",
    "cautions": [
      "市内のどこで撮影・観光したかは、公式・本人の文には書かれていません",
      "ほかの来場者・観光客が写り込まないようにする"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-05",
    "confirmScope": "visited",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "spotId": "shanghai-cross-border-procurement-center",
    "name": "上海跨国采购会展中心（SHCEC）",
    "localName": "上海跨国采购会展中心",
    "country": "CN",
    "countryName": "中国",
    "prefecture": null,
    "city": "上海市（普陀区）",
    "address": "上海市普陀区光复西路2739号",
    "placeLevel": "facility",
    "lat": 31.224,
    "lng": 121.3873,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS（2019-03-22）に C3 in Shanghai 2019 の「=LOVE」スペシャルステージ（4/5 13:00〜）、会場は上海跨国採購会展中心（SHCEC）",
    "visit": "ok",
    "cautions": [
      "会場の中のどのホール・ステージだったかは分かっていません",
      "催しがない日は外観の見学にとどめる（中は催しの来場者だけ）",
      "ほかの来場者・観光客が写り込まないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS「【出演情報】C3 in Shanghai 2019「=LOVE」スペシャルステージ」",
        "url": "https://equal-love.jp/news/detail/1506"
      },
      {
        "label": "上海本地宝（2019-04-04：C3 in Shanghai 2019 の会場・日程）",
        "url": "https://m.sh.bendibao.com/tour/203494.html"
      },
      {
        "label": "去展网「上海跨国采购会展中心」（住所）",
        "url": "https://www.qufair.com/pavilion/503.shtml"
      },
      {
        "label": "OpenStreetMap「上海跨国采购会展中心B座」（座標）",
        "url": "https://www.openstreetmap.org/way/489493498"
      }
    ],
    "lastChecked": "2026-12-05",
    "confirmScope": "held-at",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "spotId": "shanghai-disney-resort",
    "name": "上海ディズニーリゾート",
    "localName": "上海迪士尼度假区 Shanghai Disney Resort",
    "country": "CN",
    "countryName": "中国",
    "prefecture": null,
    "city": "上海市（浦東新区）",
    "address": null,
    "placeLevel": "facility",
    "lat": 31.144,
    "lng": 121.657,
    "precision": "area",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "中国の取材記事（2019-04-24、上海の C3 での取材）で、諸橋沙夏が「昨日みんなでディズニーへ行った」と話した。どのパークかまでは話していない",
    "visit": "ok",
    "cautions": [
      "入園にはチケットが必要",
      "パークの中の撮影の決まりに従う",
      "ほかの来場者・観光客が写り込まないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "贯通日本（178.com の転載、2019-04-24：上海 C3 での ＝LOVE の取材）",
        "url": "https://dm.kantsuu.com/201904/20190424161330_746299.shtml"
      },
      {
        "label": "Wikidata「上海ディズニーランド」（座標）",
        "url": "https://www.wikidata.org/wiki/Q865312"
      }
    ],
    "lastChecked": "2026-12-05",
    "confirmScope": "visited",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "spotId": "george-r-brown-convention-center",
    "name": "ジョージ・R・ブラウン・コンベンションセンター",
    "localName": "George R. Brown Convention Center",
    "country": "US",
    "countryName": "アメリカ",
    "prefecture": null,
    "city": "ヒューストン（テキサス州）",
    "address": "1001 Avenida de las Americas, Houston, TX 77010",
    "placeLevel": "facility",
    "lat": 29.7522,
    "lng": -95.3578,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS（2024-03-23）に Anime Matsuri 2024 の出演（8/10 米国時間 21:00〜）と会場名、特典会は 8/9。現地の報道（FOX 26 Houston）も同じ会場",
    "visit": "ok",
    "cautions": [
      "催しがない日は外観の見学にとどめる（中は催しの来場者だけ）",
      "ほかの来場者・観光客が写り込まないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS「Anime Matsuri 2024 に ＝LOVE出演決定！」",
        "url": "https://equal-love.jp/news/detail/8341"
      },
      {
        "label": "FOX 26 Houston（2024-07-20：Anime Matsuri の会場と EQUAL LOVE の出演）",
        "url": "https://www.fox26houston.com/news/anime-matsuri-convention-houston-august-2024"
      },
      {
        "label": "Wikidata「George R. Brown Convention Center」（座標）",
        "url": "https://www.wikidata.org/wiki/Q5543614"
      }
    ],
    "lastChecked": "2026-12-05",
    "confirmScope": "held-at",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "spotId": "space-center-houston",
    "name": "スペース・センター・ヒューストン（NASA ジョンソン宇宙センターの見学施設）",
    "localName": "Space Center Houston",
    "country": "US",
    "countryName": "アメリカ",
    "prefecture": null,
    "city": "ヒューストン（テキサス州）",
    "address": "1601 E NASA Pkwy, Houston, TX 77058",
    "placeLevel": "facility",
    "lat": 29.5519,
    "lng": -95.0983,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式の特典映像のダイジェストに「NASAジョンソン宇宙センターへ行ったり」の字幕と、入口（NASA の印・「Back to the Moon」の看板）の前に並ぶメンバー（0:40ごろ）。大場花菜・瀧脇笙古・諸橋沙夏も「NASA」と投稿",
    "visit": "ok",
    "cautions": [
      "入館は有料。営業日・時間は公式で確認する",
      "メンバーの写真にあるサターンV の展示は NASA の敷地の中にあり、見学施設のツアーなどで行く（内容は公式で確認する）",
      "ほかの来場者・観光客が写り込まないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 YouTube『イコラブ社員旅行 in ヒューストン』ダイジェスト",
        "url": "https://www.youtube.com/watch?v=eSUqX-h2gCU"
      },
      {
        "label": "大場花菜 公式X「NASAでラブロケしたよ」（2024-08-15）",
        "url": "https://x.com/hana_oba/status/1824065716905271417"
      },
      {
        "label": "Wikidata「Space Center Houston」（座標）",
        "url": "https://www.wikidata.org/wiki/Q2749172"
      }
    ],
    "lastChecked": "2026-12-05",
    "confirmScope": "filmed-at-facility",
    "secondaryScopes": [
      "visited"
    ],
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "spotId": "rakkan-ramen-houston-heights",
    "name": "RAKKAN Ramen Houston Heights（ラーメン店）",
    "localName": "RAKKAN Ramen - Houston Heights",
    "country": "US",
    "countryName": "アメリカ",
    "prefecture": null,
    "city": "ヒューストン（テキサス州）",
    "address": "600 N. Shepherd Dr., Suite 515, Houston, TX 77007",
    "placeLevel": "facility",
    "lat": 29.7829,
    "lng": -95.4078,
    "precision": "facility",
    "category": "restaurant",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "大谷映美里の公式 Instagram（2024-08-13、Anime Matsuri の遠征中）に店名「RAKKAN Ramen - Houston Heights」。住所は店の公式、位置は OpenStreetMap で確認",
    "visit": "ok",
    "cautions": [
      "ヒューストンには同じ名前の店が4つある（本人が書いたのは Houston Heights の店）",
      "営業時間・定休日は店の公式で確認する",
      "店の中の撮影は店の人に確かめ、ほかのお客さんが写らないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "大谷映美里 公式Instagram（2024-08-13、店名つき）",
        "url": "https://www.instagram.com/p/C-nFzs-yg1p/"
      },
      {
        "label": "RAKKAN Ramen Texas 公式（Houston Heights の住所）",
        "url": "https://rakkanramentexas.com/"
      },
      {
        "label": "OpenStreetMap「Rakkan Ramen」（座標）",
        "url": "https://www.openstreetmap.org/node/9371082329"
      }
    ],
    "lastChecked": "2026-12-05",
    "confirmScope": "visited",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "spotId": "houston-city",
    "name": "ヒューストン（市内）",
    "localName": "Houston, Texas",
    "country": "US",
    "countryName": "アメリカ",
    "prefecture": null,
    "city": "ヒューストン（テキサス州）",
    "address": null,
    "placeLevel": "city",
    "lat": null,
    "lng": null,
    "precision": "unknown",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式の特典映像『イコラブ社員旅行 in ヒューストン』の説明欄に「ヒューストン観光の様子を収録」。どこを回ったかの一覧は公式に無い（宇宙センターだけ字幕に名前がある）",
    "visit": "ok",
    "cautions": [
      "特典映像の観光の場所は、宇宙センターのほかは公式に書かれていません",
      "ほかの来場者・観光客が写り込まないようにする"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-05",
    "confirmScope": "filmed-in-area",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "spotId": "misari-boat-racing-park",
    "name": "渼沙里競艇公園（ミサ競艇公園）",
    "localName": "미사경정공원 Misari K-Motorboat Racing Park",
    "country": "KR",
    "countryName": "韓国",
    "prefecture": null,
    "city": "河南市（京畿道）",
    "address": "경기도 하남시 미사대로 505",
    "placeLevel": "facility",
    "lat": 37.561,
    "lng": 127.2056,
    "precision": "facility",
    "category": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式の動画（イコノイジョイ チャンネル）の説明欄に「韓国のボートレース場」「撮影協力：KBOAT」。動画の中に KSPO・KBOAT の案内所の看板と水面のコース。KBOAT の競走はミサリで開かれる（運営の KSPO の公式）",
    "visit": "ok",
    "cautions": [
      "競走は主に水曜・木曜。開催日は公式で確認する",
      "投票券の購入には年齢などの決まりがある。現地の決まりに従う",
      "公園は一般に開放されている。ほかの来場者・観光客が写り込まないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコラブ ノイミー ニアジョイ チャンネル「【韓国ボート初挑戦】イコラブボートレース部海外進出！」",
        "url": "https://www.youtube.com/watch?v=lC15DDe3jug"
      },
      {
        "label": "K-Motorboat（KSPO）公式「Basic information for new betters」（競走の会場）",
        "url": "https://eng.krace.or.kr/kboat/guide/about/basic"
      },
      {
        "label": "K-Motorboat（KSPO）公式「Misari K-Motorboat Racing Park」（住所・公園）",
        "url": "https://eng.krace.or.kr/company/park"
      },
      {
        "label": "Wikidata「渼沙里漕艇競技場」（座標）",
        "url": "https://www.wikidata.org/wiki/Q492166"
      }
    ],
    "lastChecked": "2026-12-23",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "spotId": "myeongdong",
    "name": "明洞（ソウル）",
    "localName": "명동 Myeong-dong",
    "country": "KR",
    "countryName": "韓国",
    "prefecture": null,
    "city": "ソウル（中区）",
    "address": null,
    "placeLevel": "region",
    "lat": null,
    "lng": null,
    "precision": "unknown",
    "category": "sightseeing",
    "groups": [
      "equal-love",
      "not-equal-me",
      "nearly-equal-joy"
    ],
    "status": "confirmed",
    "evidence": "合同の公式 YouTube の題名・説明欄に「明洞でイチオシ秋コーデショッピング」「秋コーデ対決 in 明洞」。どの店かは書かれていない",
    "visit": "ok",
    "cautions": [
      "どの店で撮影したかは分かっていません",
      "人が多い繁華街。通行のじゃまにならないようにする",
      "ほかの来場者・観光客が写り込まないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "イコラブ ノイミー ニアジョイ チャンネル「【コーデ対決】明洞でイチオシ秋コーデショッピング♡」",
        "url": "https://www.youtube.com/watch?v=Se6_2-wsCUU"
      }
    ],
    "lastChecked": "2026-12-05",
    "confirmScope": "filmed-in-area",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "spotId": "seoul-city",
    "name": "ソウル（市内）",
    "localName": "서울 Seoul",
    "country": "KR",
    "countryName": "韓国",
    "prefecture": null,
    "city": "ソウル",
    "address": null,
    "placeLevel": "city",
    "lat": null,
    "lng": null,
    "precision": "unknown",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 SCHEDULE・公式 X に SBS「人気歌謡」出演（2026-08-23）。番組はソウル（江西区登村洞）の SBS 公開ホールから放送されている（韓国語版 Wikipedia）。＝LOVE の出演の回の収録の建物は公式に書かれていない",
    "visit": "ok",
    "cautions": [
      "番組の収録の建物は公表されていません。テレビ局の中は一般の人は入れません（観覧は番組の募集による）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE SBS「인기가요(人気歌謡)」",
        "url": "https://equal-love.jp/schedule/detail/11871"
      },
      {
        "label": "＝LOVE 公式X（人気歌謡 出演決定、2026-08-21）",
        "url": "https://x.com/Equal_LOVE_12/status/2090685222967021671"
      },
      {
        "label": "Wikipedia（韓国語）「SBS 인기가요」（放送はソウル・登村洞の SBS 公開ホール）",
        "url": "https://ko.wikipedia.org/wiki/SBS_%EC%9D%B8%EA%B8%B0%EA%B0%80%EC%9A%94"
      }
    ],
    "lastChecked": "2026-12-05",
    "confirmScope": "filmed-in-area",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "spotId": "south-korea",
    "name": "韓国（撮影場所は非公表）",
    "localName": "대한민국 South Korea",
    "country": "KR",
    "countryName": "韓国",
    "prefecture": null,
    "city": null,
    "address": null,
    "placeLevel": "country",
    "lat": null,
    "lng": null,
    "precision": "unknown",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 MV の説明欄に「初めてとなる韓国で2日間の撮影」。都市・スタジオの名前は公式・報道に無い",
    "visit": "ok",
    "cautions": [
      "撮影した都市・スタジオは公表されていません（スタジオでの撮影と見られる場面が多い）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 YouTube「Be Selfish」MV（説明欄：韓国で2日間の撮影）",
        "url": "https://www.youtube.com/watch?v=suf7S4AKdmY"
      },
      {
        "label": "VOIS（2022-08-26：韓国で2日間の撮影）",
        "url": "https://voisjp.me/news/234942/"
      }
    ],
    "lastChecked": "2026-12-05",
    "confirmScope": "filmed-in-area",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "spotId": "cebu-island",
    "name": "セブ島",
    "localName": "Cebu Island",
    "country": "PH",
    "countryName": "フィリピン",
    "prefecture": null,
    "city": "セブ島（セブ州）",
    "address": null,
    "placeLevel": "island",
    "lat": null,
    "lng": null,
    "precision": "unknown",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 MV の説明欄・ソニー・ミュージックレーベルズの発表に、撮影地として「セブ島・マクタン島・ナルスアン島・カオハガン島」。島の中のどこかは公式に書かれていない",
    "visit": "ok",
    "cautions": [
      "島の中のどこで撮影したかは公式には書かれていません",
      "ほかの来場者・観光客が写り込まないようにする"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-05",
    "confirmScope": "filmed-in-area",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "spotId": "mactan-island",
    "name": "マクタン島",
    "localName": "Mactan Island",
    "country": "PH",
    "countryName": "フィリピン",
    "prefecture": null,
    "city": "マクタン島（ラプラプ市・コルドバ町）",
    "address": null,
    "placeLevel": "island",
    "lat": null,
    "lng": null,
    "precision": "unknown",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 MV の説明欄・ソニー・ミュージックレーベルズの発表に、撮影地として「セブ島・マクタン島・ナルスアン島・カオハガン島」。島の中のどこかは公式に書かれていない",
    "visit": "ok",
    "cautions": [
      "島の中のどこで撮影したかは公式には書かれていません",
      "ホテル・リゾートの敷地は宿泊者だけの場所がある",
      "ほかの来場者・観光客が写り込まないようにする"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-05",
    "confirmScope": "filmed-in-area",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "spotId": "nalusuan-island",
    "name": "ナルスアン島",
    "localName": "Nalusuan Island",
    "country": "PH",
    "countryName": "フィリピン",
    "prefecture": null,
    "city": "コルドバ町（セブ州）",
    "address": null,
    "placeLevel": "island",
    "lat": null,
    "lng": null,
    "precision": "unknown",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 MV の説明欄・ソニー・ミュージックレーベルズの発表に、撮影地として「セブ島・マクタン島・ナルスアン島・カオハガン島」。MV のエンドロールの「撮影協力」に Nalusuan Island Resort and Marine Sanctuary（島全体のリゾート）。島の中のどの場面かは公式に書かれていない",
    "visit": "ok",
    "cautions": [
      "島全体がリゾート（ナルスアン島リゾート・海洋保護区）。船でしか行けない。日帰りの受け入れ・料金は施設の公式・現地で確認する",
      "海洋保護区の決まり（サンゴ・魚に触れないなど）に従う",
      "ほかの来場者・観光客が写り込まないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 YouTube「ナツマトぺ」MV（説明欄に撮影地の4島。エンドロールの撮影協力にナルスアン島のリゾート）",
        "url": "https://www.youtube.com/watch?v=Y1Bboo5KXL4"
      },
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ、2023-06-19：フィリピンの4島で撮影）",
        "url": "https://prtimes.jp/main/html/rd/p/000003766.000013546.html"
      },
      {
        "label": "Wikipedia「Nalusuan」（島全体がリゾート・コルドバ町）",
        "url": "https://en.wikipedia.org/wiki/Nalusuan"
      }
    ],
    "lastChecked": "2026-12-05",
    "confirmScope": "filmed-in-area",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "spotId": "caohagan-island",
    "name": "カオハガン島",
    "localName": "Caohagan Island",
    "country": "PH",
    "countryName": "フィリピン",
    "prefecture": null,
    "city": "ラプラプ市（セブ州）",
    "address": null,
    "placeLevel": "island",
    "lat": null,
    "lng": null,
    "precision": "unknown",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 MV の説明欄・ソニー・ミュージックレーベルズの発表に、撮影地として「セブ島・マクタン島・ナルスアン島・カオハガン島」。MV のエンドロールの「撮影協力」に Caohagan Island Resort。島の中のどこかは公式に書かれていない",
    "visit": "ok",
    "cautions": [
      "人が暮らしている島。日帰りツアーは公式サイトの予約制（受け入れの連絡で確定）",
      "島の人の家・生活を撮らない。写真は声をかけてから",
      "サンゴにやさしい日焼け止めを使う（公式の案内）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 YouTube「ナツマトぺ」MV（説明欄に撮影地の4島。エンドロールの撮影協力に Caohagan Island Resort）",
        "url": "https://www.youtube.com/watch?v=Y1Bboo5KXL4"
      },
      {
        "label": "PR TIMES（ソニー・ミュージックレーベルズ、2023-06-19：フィリピンの4島で撮影）",
        "url": "https://prtimes.jp/main/html/rd/p/000003766.000013546.html"
      },
      {
        "label": "カオハガン島 公式サイト（日帰り／1泊4食ツアー）",
        "url": "https://caohagan.com/page-806/"
      },
      {
        "label": "Wikipedia「カオハガン島」（ラプ＝ラプ市のオランゴ環礁）",
        "url": "https://ja.wikipedia.org/wiki/%E3%82%AB%E3%82%AA%E3%83%8F%E3%82%AC%E3%83%B3%E5%B3%B6"
      }
    ],
    "lastChecked": "2026-12-05",
    "confirmScope": "filmed-in-area",
    "visitCondition": "reservation",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "spotId": "mactan-cebu-international-airport",
    "name": "マクタン・セブ国際空港",
    "localName": "Mactan–Cebu International Airport",
    "country": "PH",
    "countryName": "フィリピン",
    "prefecture": null,
    "city": "ラプラプ市（マクタン島）",
    "address": null,
    "placeLevel": "facility",
    "lat": 10.3103,
    "lng": 123.9793,
    "precision": "facility",
    "category": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 MV のエンドロールの「撮影協力」に Mactan International Airport（4:56 ごろ）。MV の 0:35 ごろに空港のような屋根の下を走る場面があるが、看板・空港の名前・この空港だけの建物などは映っておらず、この空港で撮影したかは確かめられていない（撮影協力の欄に名前があることだけが確か）",
    "visit": "ok",
    "cautions": [
      "出発・到着の手続きの先は利用者だけが入れる。空港の撮影の決まりに従う",
      "ほかの来場者・観光客が写り込まないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 YouTube「ナツマトぺ」MV（エンドロールの撮影協力に Mactan International Airport）",
        "url": "https://www.youtube.com/watch?v=Y1Bboo5KXL4"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？（ナツマトぺ MV ロケ地・ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/20794718.html"
      },
      {
        "label": "=LOVE 聖地巡礼 その31（ファンのブログ・ナツマトぺ）",
        "url": "https://ameblo.jp/hayabusa1043/entry-12811504166.html"
      },
      {
        "label": "OpenStreetMap「Mactan–Cebu International Airport」（座標）",
        "url": "https://www.openstreetmap.org/relation/4040104"
      }
    ],
    "lastChecked": "2026-12-05",
    "confirmScope": "featured",
    "addedOn": "2026-12-05",
    "addedIn": "v437"
  },
  {
    "spotId": "sugbo-mercado",
    "name": "スグボ・メルカド（ナイトマーケット）",
    "localName": "Sugbo Mercado",
    "country": "PH",
    "countryName": "フィリピン",
    "prefecture": null,
    "city": "セブ市（Cebu IT Park）",
    "address": null,
    "placeLevel": "facility",
    "lat": null,
    "lng": null,
    "precision": "unknown",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 MV「ナツマトぺ」のエンドロールの「撮影協力」に Sugbo Mercado の名前がある。インタビューではナイトマーケットの場面が語られているが、その場面がここだと公式には書かれていない（撮影協力の欄に名前があることだけが確か）",
    "visit": "ok",
    "cautions": [
      "2026年に Cebu IT Park の中で移転した。撮影のころの区画とは別の場所なので、当時と同じ景色ではない",
      "営業日・時間は公式の案内で確認する（夕方から夜の営業）",
      "混雑する。持ち物に気をつけ、ほかの来場者が写らないようにする"
    ],
    "closed": "moved",
    "sources": [
      {
        "label": "＝LOVE 公式 YouTube「ナツマトぺ」MV（エンドロールの撮影協力）",
        "url": "https://www.youtube.com/watch?v=Y1Bboo5KXL4"
      },
      {
        "label": "Sugbo Mercado 公式 TikTok（移転のお知らせ・営業時間）",
        "url": "https://www.tiktok.com/@sugbomercado/video/7658667225582325000"
      }
    ],
    "lastChecked": "2026-12-05",
    "confirmScope": "featured",
    "facilityState": {
      "status": "moved",
      "since": "2026",
      "sameViewPossible": false,
      "note": "Cebu IT Park の中の別の区画へ移転（2026年）。撮影のころの区画では今は開かれていない。今の区画の正確な位置は確かめていないので、地図にピンは出していない",
      "sources": [
        {
          "label": "Sugbo Mercado 公式 TikTok（移転のお知らせ）",
          "url": "https://www.tiktok.com/@sugbomercado/video/7658667225582325000"
        }
      ]
    },
    "addedOn": "2026-12-05",
    "addedIn": "v438"
  },
  {
    "spotId": "sweets-paradise-solado-harajuku",
    "name": "スイーツパラダイス SoLaDo原宿店",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": "東京都渋谷区神宮前1-8-2 SoLaDo竹下通り3F",
    "lat": 35.6705,
    "lng": 139.7062,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ（2018-12-26）でコラボカフェの店名と期間を確認",
    "visit": "ok",
    "cautions": [
      "コラボは期間限定で終了。店の営業は公式で確認",
      "店内の撮影はお店の許可を取る（ほかのお客さんが写らないように）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/1245、2018-12-26）",
        "url": "https://equal-love.jp/news/detail/1245"
      },
      {
        "label": "営業・施設の確認（www.sweets-paradise.jp）",
        "url": "https://www.sweets-paradise.jp/shop/solado-harajuku/"
      },
      {
        "label": "国土地理院 住所検索（東京都渋谷区神宮前一丁目８番２号）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E6%B8%8B%E8%B0%B7%E5%8C%BA%E7%A5%9E%E5%AE%AE%E5%89%8D1-8-2%20SoLaDo%E7%AB%B9%E4%B8%8B%E9%80%9A%E3%82%8A3F"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "featured",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "sweets-paradise-shinjuku-higashiguchi",
    "name": "スイーツパラダイス 新宿東口店",
    "prefecture": "東京都",
    "city": "新宿区",
    "address": "東京都新宿区新宿3-26-6 新宿FFビルB1F",
    "lat": 35.6916,
    "lng": 139.7017,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ（2019-12-11）と店側の発表で、2回のコラボの店名と期間を確認",
    "visit": "ok",
    "cautions": [
      "コラボは期間限定で終了。店の営業は公式で確認",
      "店内の撮影はお店の許可を取る（ほかのお客さんが写らないように）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "スイーツパラダイス公式（新宿東口店 追加開催）",
        "url": "https://www.sweets-paradise.jp/collaboration/2019/04/8183/"
      },
      {
        "label": "＝LOVE 公式サイト（news/detail/2427、2019-12-11）",
        "url": "https://equal-love.jp/news/detail/2427"
      },
      {
        "label": "スイーツパラダイス公式（コラボ第3弾）",
        "url": "https://www.sweets-paradise.jp/collaboration/2019/12/12/"
      },
      {
        "label": "営業・施設の確認（www.sweets-paradise.jp）",
        "url": "https://www.sweets-paradise.jp/shop/shinjuku/"
      },
      {
        "label": "国土地理院 住所検索（東京都新宿区新宿三丁目２６番６号）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E6%96%B0%E5%AE%BF%E5%8C%BA%E6%96%B0%E5%AE%BF3-26-6%20%E6%96%B0%E5%AE%BFFF%E3%83%93%E3%83%ABB1F"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "featured",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "sweets-paradise-sendai-parco",
    "name": "スイーツパラダイス 仙台パルコ店",
    "prefecture": "宮城県",
    "city": "仙台市青葉区",
    "address": "宮城県仙台市青葉区中央1-2-3 仙台パルコ8F",
    "lat": 38.2617,
    "lng": 140.8819,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ（2019-12-11）と店側の発表でコラボカフェの店名と期間を確認",
    "visit": "ok",
    "cautions": [
      "コラボは期間限定で終了。店の営業は公式で確認",
      "店内の撮影はお店の許可を取る（ほかのお客さんが写らないように）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/2427、2019-12-11）",
        "url": "https://equal-love.jp/news/detail/2427"
      },
      {
        "label": "スイーツパラダイス公式（コラボ第3弾）",
        "url": "https://www.sweets-paradise.jp/collaboration/2019/12/12/"
      },
      {
        "label": "営業・施設の確認（www.sweets-paradise.jp）",
        "url": "https://www.sweets-paradise.jp/shop/sendai/"
      },
      {
        "label": "国土地理院 住所検索（宮城県仙台市青葉区中央一丁目２番）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E5%AE%AE%E5%9F%8E%E7%9C%8C%E4%BB%99%E5%8F%B0%E5%B8%82%E9%9D%92%E8%91%89%E5%8C%BA%E4%B8%AD%E5%A4%AE1-2-3%20%E4%BB%99%E5%8F%B0%E3%83%91%E3%83%AB%E3%82%B38F"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "featured",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "sweets-paradise-hiroshima-parco",
    "name": "スイーツパラダイス 広島パルコ店",
    "prefecture": "広島県",
    "city": "広島市中区",
    "address": "広島県広島市中区本通10-1 広島パルコ本館B1F",
    "lat": 34.3923,
    "lng": 132.4618,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ（2019-12-11）でコラボカフェの店名と期間を確認",
    "visit": "ok",
    "cautions": [
      "コラボは期間限定で終了。店の営業は公式で確認",
      "店内の撮影はお店の許可を取る（ほかのお客さんが写らないように）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/2427、2019-12-11）",
        "url": "https://equal-love.jp/news/detail/2427"
      },
      {
        "label": "スイーツパラダイス公式（広島パルコ店 改装・2025年2月28日再開）",
        "url": "https://www.sweets-paradise.jp/news/news_cat/2025/01/20/24645/"
      },
      {
        "label": "営業・施設の確認（www.sweets-paradise.jp）",
        "url": "https://www.sweets-paradise.jp/shop/parco-hiroshima/"
      },
      {
        "label": "国土地理院 住所検索（広島県広島市中区本通１０番１号）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E5%BA%83%E5%B3%B6%E7%9C%8C%E5%BA%83%E5%B3%B6%E5%B8%82%E4%B8%AD%E5%8C%BA%E6%9C%AC%E9%80%9A10-1%20%E5%BA%83%E5%B3%B6%E3%83%91%E3%83%AB%E3%82%B3%E6%9C%AC%E9%A4%A8B1F"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "featured",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "collabo-index-ikebukuro",
    "name": "Collabo_Index IKEBUKURO（前島ビル）",
    "prefecture": "東京都",
    "city": "豊島区",
    "address": "東京都豊島区東池袋1-3-2 前島ビル1〜4F",
    "lat": 35.7303,
    "lng": 139.7133,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ（2019-04-23）と運営会社の発表で店名・住所・期間を確認",
    "visit": "ok",
    "cautions": [
      "コラボは期間限定で終了。店の営業は公式で確認",
      "店内の撮影はお店の許可を取る（ほかのお客さんが写らないように）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/1535、2019-04-23）",
        "url": "https://equal-love.jp/news/detail/1535"
      },
      {
        "label": "運営会社のプレスリリース（業態変更・住所）",
        "url": "https://prtimes.jp/main/html/rd/p/000000185.000023331.html"
      },
      {
        "label": "国土地理院 住所検索（東京都豊島区東池袋一丁目３番２号）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E8%B1%8A%E5%B3%B6%E5%8C%BA%E6%9D%B1%E6%B1%A0%E8%A2%8B1-3-2%20%E5%89%8D%E5%B3%B6%E3%83%93%E3%83%AB1%E3%80%9C4F"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "featured",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "702-cafe-diner-namba-parks",
    "name": "#702 CAFE&DINER なんばパークス店",
    "prefecture": "大阪府",
    "city": "大阪市浪速区",
    "address": "大阪府大阪市浪速区難波中2-10-70（なんばパークス）",
    "lat": 34.6624,
    "lng": 135.5013,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ（2019-04-23）で大阪会場の店名と期間を確認",
    "visit": "ok",
    "cautions": [
      "コラボは期間限定で終了。店の営業は公式で確認",
      "店内の撮影はお店の許可を取る（ほかのお客さんが写らないように）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/1535、2019-04-23）",
        "url": "https://equal-love.jp/news/detail/1535"
      },
      {
        "label": "国土地理院 住所検索（大阪府大阪市浪速区難波中二丁目１０番７０号）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E5%A4%A7%E9%98%AA%E5%BA%9C%E5%A4%A7%E9%98%AA%E5%B8%82%E6%B5%AA%E9%80%9F%E5%8C%BA%E9%9B%A3%E6%B3%A2%E4%B8%AD2-10-70%EF%BC%88%E3%81%AA%E3%82%93%E3%81%B0%E3%83%91%E3%83%BC%E3%82%AF%E3%82%B9%EF%BC%89"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "featured",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "cinnamoroll-cafe-shinjuku",
    "name": "シナモロールカフェ 新宿店（新宿マルイ アネックス）",
    "prefecture": "東京都",
    "city": "新宿区",
    "address": "東京都新宿区新宿3-1-26（新宿マルイ アネックス）",
    "lat": 35.6903,
    "lng": 139.7059,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ（2019-08-30）でコラボの店名と開始日を確認",
    "visit": "ok",
    "cautions": [
      "コラボは期間限定で終了。店の営業は公式で確認",
      "店内の撮影はお店の許可を取る（ほかのお客さんが写らないように）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/2066、2019-08-30）",
        "url": "https://equal-love.jp/news/detail/2066"
      },
      {
        "label": "＝LOVE 公式サイト（news/detail/2067）",
        "url": "https://equal-love.jp/news/detail/2067"
      },
      {
        "label": "国土地理院 住所検索（東京都新宿区新宿三丁目１番２６号）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E6%96%B0%E5%AE%BF%E5%8C%BA%E6%96%B0%E5%AE%BF3-1-26%EF%BC%88%E6%96%B0%E5%AE%BF%E3%83%9E%E3%83%AB%E3%82%A4%20%E3%82%A2%E3%83%8D%E3%83%83%E3%82%AF%E3%82%B9%EF%BC%89"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "featured",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "hep-five",
    "name": "HEP FIVE（3F gourmandise 前のカフェスタンド）",
    "prefecture": "大阪府",
    "city": "大阪市北区",
    "address": "大阪府大阪市北区角田町5-15",
    "lat": 34.7038,
    "lng": 135.4996,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ・公式 X（2020-01-09）とお店の告知で、会場・期間・1日店長のメンバーを確認",
    "visit": "ok",
    "cautions": [
      "コラボは期間限定で終了。店の営業は公式で確認",
      "店内の撮影はお店の許可を取る（ほかのお客さんが写らないように）"
    ],
    "closed": null,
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
      },
      {
        "label": "営業・施設の確認（www.hepfive.jp）",
        "url": "https://www.hepfive.jp/"
      },
      {
        "label": "国土地理院 住所検索（大阪府大阪市北区角田町５番１５号）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E5%A4%A7%E9%98%AA%E5%BA%9C%E5%A4%A7%E9%98%AA%E5%B8%82%E5%8C%97%E5%8C%BA%E8%A7%92%E7%94%B0%E7%94%BA5-15"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "featured",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "season-and-co-links-umeda",
    "name": "Season&Co.（LINKS UMEDA 1F）",
    "prefecture": "大阪府",
    "city": "大阪市北区",
    "address": "大阪府大阪市北区大深町1-1 LINKS UMEDA 1F",
    "lat": 34.7044,
    "lng": 135.4962,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "お店の発表（value-press）で、シナモロールカフェの瀧脇笙古・音嶋莉沙の考案メニューと店の所在地を確認",
    "visit": "ok",
    "cautions": [
      "コラボは期間限定で終了。店の営業は公式で確認",
      "店内の撮影はお店の許可を取る（ほかのお客さんが写らないように）"
    ],
    "closed": null,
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
      },
      {
        "label": "国土地理院 住所検索（大阪府大阪市北区大深町１番１号）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E5%A4%A7%E9%98%AA%E5%B8%82%E5%8C%97%E5%8C%BA%E5%A4%A7%E6%B7%B1%E7%94%BA1-1%20LINKS%20UMEDA%201F"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "featured",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "karaoke-tetsujin-shinjuku-ooguard",
    "name": "カラオケの鉄人 新宿大ガード店",
    "prefecture": "東京都",
    "city": "新宿区",
    "address": "東京都新宿区西新宿1-3-2 ヨドバシ大ガードビル",
    "lat": 35.6933,
    "lng": 139.699,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "お店の公式ページで「＝LOVE×カラ鉄」1日店長の日付・店舗・メンバーを確認",
    "visit": "ok",
    "cautions": [
      "コラボは期間限定で終了。店の営業は公式で確認",
      "店内の撮影はお店の許可を取る（ほかのお客さんが写らないように）"
    ],
    "closed": null,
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
      },
      {
        "label": "営業・施設の確認（www.karatetsu.com）",
        "url": "https://www.karatetsu.com/tenpo/shinjuku-ooguard/index.shtml"
      },
      {
        "label": "国土地理院 住所検索（東京都新宿区西新宿一丁目３番２号）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E6%96%B0%E5%AE%BF%E5%8C%BA%E8%A5%BF%E6%96%B0%E5%AE%BF1-3-2%20%E3%83%A8%E3%83%89%E3%83%90%E3%82%B7%E5%A4%A7%E3%82%AC%E3%83%BC%E3%83%89%E3%83%93%E3%83%AB"
      }
    ],
    "lastChecked": "2026-12-23",
    "confirmScope": "featured",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "hanamaru-udon-akihabara-showadori",
    "name": "はなまるうどん 秋葉原昭和通り店",
    "prefecture": "東京都",
    "city": "千代田区",
    "address": "東京都千代田区神田松永町1 宮沢ビル中2F（2018年時点）",
    "lat": 35.6992,
    "lng": 139.7752,
    "precision": "facility",
    "category": "restaurant",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "はなまるうどんの発表（PR TIMES、2018）で、＝LOVE の1日アルバイトの店名・住所を確認（どのメンバーかは書かれていない）",
    "visit": "ok",
    "cautions": [
      "営業時間・定休日は公式で確認",
      "店内の撮影はお店の許可を取る（ほかのお客さんが写らないように）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "はなまるうどん PR TIMES（1日アルバイト、2018）",
        "url": "https://prtimes.jp/main/html/rd/p/000000060.000019432.html"
      },
      {
        "label": "はなまるうどん PR TIMES（バレンタインうどん、2018）",
        "url": "https://prtimes.jp/main/html/rd/p/000000040.000019432.html"
      },
      {
        "label": "営業・施設の確認（stores.hanamaruudon.com）",
        "url": "https://stores.hanamaruudon.com/hanamaru/"
      },
      {
        "label": "国土地理院 住所検索（東京都千代田区神田松永町１番地）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E5%8D%83%E4%BB%A3%E7%94%B0%E5%8C%BA%E7%A5%9E%E7%94%B0%E6%9D%BE%E6%B0%B8%E7%94%BA1%20%E5%AE%AE%E6%B2%A2%E3%83%93%E3%83%AB%E4%B8%AD2F%EF%BC%882018%E5%B9%B4%E6%99%82%E7%82%B9%EF%BC%89"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "featured",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "aeon-mall-makuhari-shintoshin",
    "name": "イオンモール幕張新都心（グランドモール1F グランドスクエア）",
    "prefecture": "千葉県",
    "city": "千葉市美浜区",
    "address": "千葉県千葉市美浜区豊砂1-1",
    "lat": 35.6561,
    "lng": 140.0265,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ（2017-08-08・2019-03-22）で会場名と日付を確認",
    "visit": "ok",
    "cautions": [
      "ふだんは商業施設。イベントの日以外は特設の会場は無い",
      "店内の撮影はお店のルールに従う（ほかのお客さんが写らないように）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/28、2017-08-08）",
        "url": "https://equal-love.jp/news/detail/28"
      },
      {
        "label": "＝LOVE 公式サイト（news/detail/1508、2019-03-22）",
        "url": "https://equal-love.jp/news/detail/1508"
      },
      {
        "label": "営業・施設の確認（ja.wikipedia.org）",
        "url": "https://ja.wikipedia.org/wiki/イオンモール幕張新都心"
      },
      {
        "label": "国土地理院 住所検索（千葉県千葉市美浜区豊砂１番）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E5%8D%83%E8%91%89%E7%9C%8C%E5%8D%83%E8%91%89%E5%B8%82%E7%BE%8E%E6%B5%9C%E5%8C%BA%E8%B1%8A%E7%A0%821-1"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "held-at",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "twin21-atrium",
    "name": "ツイン21 アトリウム",
    "prefecture": "大阪府",
    "city": "大阪市中央区",
    "address": "大阪府大阪市中央区城見2-1-61",
    "lat": 34.6924,
    "lng": 135.531,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ（2017-08-08）で会場名と日付を確認",
    "visit": "ok",
    "cautions": [
      "イベントのアトリウムは2021年3月末で閉鎖。今は同じ会場は無い",
      "ビルはオフィス・店の入る建物として営業。外から見るだけにする"
    ],
    "closed": "closed",
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/28、2017-08-08）",
        "url": "https://equal-love.jp/news/detail/28"
      },
      {
        "label": "営業・施設の確認（ja.wikipedia.org）",
        "url": "https://ja.wikipedia.org/wiki/ツイン21"
      },
      {
        "label": "国土地理院 住所検索（大阪府大阪市中央区城見二丁目１番６１号）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E5%A4%A7%E9%98%AA%E5%BA%9C%E5%A4%A7%E9%98%AA%E5%B8%82%E4%B8%AD%E5%A4%AE%E5%8C%BA%E5%9F%8E%E8%A6%8B2-1-61"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "held-at",
    "facilityState": {
      "status": "closed",
      "since": "2021-03",
      "note": "ビルは営業。イベントのアトリウムは閉鎖",
      "sources": [
        {
          "label": "Wikipedia（ツイン21）",
          "url": "https://ja.wikipedia.org/wiki/ツイン21"
        }
      ]
    },
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "aeon-mall-kisogawa",
    "name": "イオンモール木曽川（1F ノースコート）",
    "prefecture": "愛知県",
    "city": "一宮市",
    "address": "愛知県一宮市木曽川町黒田字南八ツ池25-1",
    "lat": 35.3496,
    "lng": 136.7737,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ（2017-09）で会場名・住所・日付を確認",
    "visit": "ok",
    "cautions": [
      "ふだんは商業施設。イベントの日以外は特設の会場は無い",
      "店内の撮影はお店のルールに従う（ほかのお客さんが写らないように）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/67、2017-09）",
        "url": "https://equal-love.jp/news/detail/67"
      },
      {
        "label": "営業・施設の確認（ja.wikipedia.org）",
        "url": "https://ja.wikipedia.org/wiki/イオンモール木曽川"
      },
      {
        "label": "国土地理院 住所検索（愛知県一宮市木曽川町黒田南八ツケ池）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%84%9B%E7%9F%A5%E7%9C%8C%E4%B8%80%E5%AE%AE%E5%B8%82%E6%9C%A8%E6%9B%BD%E5%B7%9D%E7%94%BA%E9%BB%92%E7%94%B0%E5%AD%97%E5%8D%97%E5%85%AB%E3%83%84%E6%B1%A025-1"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "held-at",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "abeno-qs-mall",
    "name": "あべのキューズモール（3F スカイコート）",
    "prefecture": "大阪府",
    "city": "大阪市阿倍野区",
    "address": "大阪府大阪市阿倍野区阿倍野筋1-6-1",
    "lat": 34.6461,
    "lng": 135.5128,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ（2017-09-04）で会場名・住所・日付を確認",
    "visit": "ok",
    "cautions": [
      "ふだんは商業施設。イベントの日以外は特設の会場は無い",
      "店内の撮影はお店のルールに従う（ほかのお客さんが写らないように）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/70、2017-09-04）",
        "url": "https://equal-love.jp/news/detail/70"
      },
      {
        "label": "営業・施設の確認（ja.wikipedia.org）",
        "url": "https://ja.wikipedia.org/wiki/あべのキューズモール"
      },
      {
        "label": "国土地理院 住所検索（大阪府大阪市阿倍野区阿倍野筋一丁目６番１号）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E5%A4%A7%E9%98%AA%E5%BA%9C%E5%A4%A7%E9%98%AA%E5%B8%82%E9%98%BF%E5%80%8D%E9%87%8E%E5%8C%BA%E9%98%BF%E5%80%8D%E9%87%8E%E7%AD%8B1-6-1"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "held-at",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "seven-park-ario-kashiwa",
    "name": "セブンパーク アリオ柏（スマイル・パーク）",
    "prefecture": "千葉県",
    "city": "柏市",
    "address": "千葉県柏市大島田1-6-1",
    "lat": 35.8323,
    "lng": 140.0119,
    "precision": "area",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ（2017-11-30・2019-03-22）で会場名と日付を確認",
    "visit": "ok",
    "cautions": [
      "ふだんは商業施設。イベントの日以外は特設の会場は無い",
      "店内の撮影はお店のルールに従う（ほかのお客さんが写らないように）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/270、2017-11-30）",
        "url": "https://equal-love.jp/news/detail/270"
      },
      {
        "label": "＝LOVE 公式サイト（news/detail/1508、2019-03-22）",
        "url": "https://equal-love.jp/news/detail/1508"
      },
      {
        "label": "営業・施設の確認（ja.wikipedia.org）",
        "url": "https://ja.wikipedia.org/wiki/セブンパーク_アリオ柏"
      },
      {
        "label": "国土地理院 住所検索（千葉県柏市大島田１番地）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E5%8D%83%E8%91%89%E7%9C%8C%E6%9F%8F%E5%B8%82%E5%A4%A7%E5%B3%B6%E7%94%B01-6-1"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "held-at",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "airport-walk-nagoya",
    "name": "エアポートウォーク名古屋（3F イベントステージ）",
    "prefecture": "愛知県",
    "city": "西春日井郡豊山町",
    "address": "愛知県西春日井郡豊山町大字豊場字林先1番8号",
    "lat": 35.2462,
    "lng": 136.9249,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ（2017-11-30・2018-05）で会場名と日付を確認",
    "visit": "ok",
    "cautions": [
      "ふだんは商業施設。イベントの日以外は特設の会場は無い",
      "店内の撮影はお店のルールに従う（ほかのお客さんが写らないように）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/270、2017-11-30）",
        "url": "https://equal-love.jp/news/detail/270"
      },
      {
        "label": "＝LOVE 公式サイト（news/detail/615、2018-05）",
        "url": "https://equal-love.jp/news/detail/615"
      },
      {
        "label": "営業・施設の確認（ja.wikipedia.org）",
        "url": "https://ja.wikipedia.org/wiki/エアポートウォーク名古屋"
      },
      {
        "label": "国土地理院 住所検索（愛知県豊山町大字豊場林先１番地）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%84%9B%E7%9F%A5%E7%9C%8C%E8%A5%BF%E6%98%A5%E6%97%A5%E4%BA%95%E9%83%A1%E8%B1%8A%E5%B1%B1%E7%94%BA%E5%A4%A7%E5%AD%97%E8%B1%8A%E5%A0%B4%E5%AD%97%E6%9E%97%E5%85%881%E7%95%AA8%E5%8F%B7"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "held-at",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "ueno-park-outdoor-stage",
    "name": "上野恩賜公園 野外ステージ（旧 水上音楽堂）",
    "prefecture": "東京都",
    "city": "台東区",
    "address": "東京都台東区上野公園",
    "lat": 35.7122,
    "lng": 139.7711,
    "precision": "area",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ（2017-11-30）で会場（当時の表記「上野水上音楽堂」）と日付を確認。座標は公園の代表地点",
    "visit": "ok",
    "cautions": [
      "催しの日以外はステージに入れない。公園から外を見るだけ",
      "公園の中は混雑する。ほかの人が写らないように撮影する"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/270、2017-11-30）",
        "url": "https://equal-love.jp/news/detail/270"
      },
      {
        "label": "営業・施設の確認（ja.wikipedia.org）",
        "url": "https://ja.wikipedia.org/wiki/上野恩賜公園"
      },
      {
        "label": "国土地理院 住所検索（東京都台東区上野公園）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E5%8F%B0%E6%9D%B1%E5%8C%BA%E4%B8%8A%E9%87%8E%E5%85%AC%E5%9C%92"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "held-at",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "matsushita-imp-hall",
    "name": "松下IMPホール",
    "prefecture": "大阪府",
    "city": "大阪市中央区",
    "address": "大阪府大阪市中央区城見1-3-7",
    "lat": 34.6919,
    "lng": 135.5294,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ（2017-11-30・2019-05・2019-10-11）で会場名・住所と日付を確認",
    "visit": "outside-only",
    "cautions": [
      "催しの日以外は中に入れない。外から見るだけ",
      "公演・イベントの日は周辺が混雑する"
    ],
    "closed": null,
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
      },
      {
        "label": "営業・施設の確認（ja.wikipedia.org）",
        "url": "https://ja.wikipedia.org/wiki/松下IMPホール"
      },
      {
        "label": "国土地理院 住所検索（大阪府大阪市中央区城見一丁目３番７号）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E5%A4%A7%E9%98%AA%E5%BA%9C%E5%A4%A7%E9%98%AA%E5%B8%82%E4%B8%AD%E5%A4%AE%E5%8C%BA%E5%9F%8E%E8%A6%8B1-3-7"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "held-at",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "diver-city-tokyo-plaza",
    "name": "ダイバーシティ東京 プラザ（2F フェスティバル広場）",
    "prefecture": "東京都",
    "city": "江東区",
    "address": "東京都江東区青海1-1-10",
    "lat": 35.6251,
    "lng": 139.7741,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ（2018-05-08）で会場名・住所と日付を確認",
    "visit": "ok",
    "cautions": [
      "ふだんは商業施設。イベントの日以外は特設の会場は無い",
      "店内の撮影はお店のルールに従う（ほかのお客さんが写らないように）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/613、2018-05-08）",
        "url": "https://equal-love.jp/news/detail/613"
      },
      {
        "label": "営業・施設の確認（ja.wikipedia.org）",
        "url": "https://ja.wikipedia.org/wiki/ダイバーシティ東京"
      },
      {
        "label": "国土地理院 住所検索（東京都江東区青海一丁目１番１０号）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E6%B1%9F%E6%9D%B1%E5%8C%BA%E9%9D%92%E6%B5%B71-1-10"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "held-at",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "jr-hakata-city-kyushu-hall",
    "name": "JR博多シティ（アミュプラザ博多・9F JR九州ホール）",
    "prefecture": "福岡県",
    "city": "福岡市博多区",
    "address": "福岡県福岡市博多区博多駅中央街1-1",
    "lat": 33.5904,
    "lng": 130.4199,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ（2019-03-14）で JR九州ホールの会場名と日付を、タワーレコード アミュプラザ博多店の公式 X（2021-05-15）でメンバーの来店を確認",
    "visit": "ok",
    "cautions": [
      "ふだんは駅ビルの商業施設。JR九州ホールは催しの日以外は中に入れない",
      "店内の撮影はお店の許可を取る"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/1477、2019-03-14）",
        "url": "https://equal-love.jp/news/detail/1477"
      },
      {
        "label": "営業・施設の確認（ja.wikipedia.org）",
        "url": "https://ja.wikipedia.org/wiki/JR博多シティ"
      },
      {
        "label": "国土地理院 住所検索（福岡県福岡市博多区博多駅中央街１番）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E7%A6%8F%E5%B2%A1%E7%9C%8C%E7%A6%8F%E5%B2%A1%E5%B8%82%E5%8D%9A%E5%A4%9A%E5%8C%BA%E5%8D%9A%E5%A4%9A%E9%A7%85%E4%B8%AD%E5%A4%AE%E8%A1%971-1"
      },
      {
        "label": "タワーレコード アミュプラザ博多店 公式X（2021-05-15）",
        "url": "https://x.com/TOWER_AmuHakata/status/1393377913060225024"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "held-at",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "ebeans-sendai",
    "name": "EBeanS（仙台駅前イービーンズ）",
    "prefecture": "宮城県",
    "city": "仙台市青葉区",
    "address": "宮城県仙台市青葉区中央4-1-1",
    "lat": 38.2589,
    "lng": 140.8803,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ（2019-03-22）の日程表で会場名と日付を確認",
    "visit": "ok",
    "cautions": [
      "ふだんは商業施設。イベントの日以外は特設の会場は無い",
      "店内の撮影はお店のルールに従う（ほかのお客さんが写らないように）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/1508、2019-03-22）",
        "url": "https://equal-love.jp/news/detail/1508"
      },
      {
        "label": "営業・施設の確認（ja.wikipedia.org）",
        "url": "https://ja.wikipedia.org/wiki/仙台駅前イービーンズ"
      },
      {
        "label": "国土地理院 住所検索（宮城県仙台市青葉区中央四丁目１番１号）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E5%AE%AE%E5%9F%8E%E7%9C%8C%E4%BB%99%E5%8F%B0%E5%B8%82%E9%9D%92%E8%91%89%E5%8C%BA%E4%B8%AD%E5%A4%AE4-1-1"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "held-at",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "kuzuha-mall",
    "name": "くずはモール（南館ヒカリノモール 1F SANZEN-HIROBA）",
    "prefecture": "大阪府",
    "city": "枚方市",
    "address": "大阪府枚方市楠葉花園町15-1",
    "lat": 34.8615,
    "lng": 135.6772,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ（2019-03-22）の日程表で会場名と日付を確認",
    "visit": "ok",
    "cautions": [
      "ふだんは商業施設。イベントの日以外は特設の会場は無い",
      "店内の撮影はお店のルールに従う（ほかのお客さんが写らないように）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/1508、2019-03-22）",
        "url": "https://equal-love.jp/news/detail/1508"
      },
      {
        "label": "営業・施設の確認（ja.wikipedia.org）",
        "url": "https://ja.wikipedia.org/wiki/くずはモール"
      },
      {
        "label": "国土地理院 住所検索（大阪府枚方市楠葉花園町１５番）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E5%A4%A7%E9%98%AA%E5%BA%9C%E6%9E%9A%E6%96%B9%E5%B8%82%E6%A5%A0%E8%91%89%E8%8A%B1%E5%9C%92%E7%94%BA15-1"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "held-at",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "aeon-mall-hiroshima-gion",
    "name": "イオンモール広島祇園（専門店1階 スマイルコート）",
    "prefecture": "広島県",
    "city": "広島市安佐南区",
    "address": "広島県広島市安佐南区祇園3-2-1",
    "lat": 34.4438,
    "lng": 132.4616,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ（2019-03-22）の日程表で会場名と日付を確認",
    "visit": "ok",
    "cautions": [
      "ふだんは商業施設。イベントの日以外は特設の会場は無い",
      "店内の撮影はお店のルールに従う（ほかのお客さんが写らないように）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/1508、2019-03-22）",
        "url": "https://equal-love.jp/news/detail/1508"
      },
      {
        "label": "営業・施設の確認（ja.wikipedia.org）",
        "url": "https://ja.wikipedia.org/wiki/イオンモール広島祇園"
      },
      {
        "label": "国土地理院 住所検索（広島県広島市安佐南区祇園三丁目２番）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E5%BA%83%E5%B3%B6%E7%9C%8C%E5%BA%83%E5%B3%B6%E5%B8%82%E5%AE%89%E4%BD%90%E5%8D%97%E5%8C%BA%E7%A5%87%E5%9C%923-2-1"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "held-at",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "coach-and-four-munchen-ohashi",
    "name": "コーチャンフォー ミュンヘン大橋店",
    "prefecture": "北海道",
    "city": "札幌市豊平区",
    "address": "北海道札幌市豊平区中の島1条13丁目1-1",
    "lat": 43.0179,
    "lng": 141.3547,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ（2019-03-22）の日程表で会場名と日付を確認",
    "visit": "ok",
    "cautions": [
      "ふだんは商業施設。イベントの日以外は特設の会場は無い",
      "店内の撮影はお店のルールに従う（ほかのお客さんが写らないように）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/1508、2019-03-22）",
        "url": "https://equal-love.jp/news/detail/1508"
      },
      {
        "label": "営業・施設の確認（ja.wikipedia.org）",
        "url": "https://ja.wikipedia.org/wiki/コーチャンフォー"
      },
      {
        "label": "国土地理院 住所検索（北海道札幌市豊平区中の島一条十三丁目１番１号）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E5%8C%97%E6%B5%B7%E9%81%93%E6%9C%AD%E5%B9%8C%E5%B8%82%E8%B1%8A%E5%B9%B3%E5%8C%BA%E4%B8%AD%E3%81%AE%E5%B3%B61%E6%9D%A113%E4%B8%81%E7%9B%AE1-1"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "held-at",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "lalaport-nagoya-minato-aquls",
    "name": "三井ショッピングパーク ららぽーと名古屋みなとアクルス",
    "prefecture": "愛知県",
    "city": "名古屋市港区",
    "address": "愛知県名古屋市港区港明2-3-2",
    "lat": 35.1092,
    "lng": 136.885,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ（2019-03-22・2019-10・2026-02）で会場名と日付を確認",
    "visit": "ok",
    "cautions": [
      "ふだんは商業施設。イベントの日以外は特設の会場は無い",
      "店内の撮影はお店のルールに従う（ほかのお客さんが写らないように）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/1508、2019-03-22）",
        "url": "https://equal-love.jp/news/detail/1508"
      },
      {
        "label": "＝LOVE 公式サイト（news/detail/2222、2019-10）",
        "url": "https://equal-love.jp/news/detail/2222"
      },
      {
        "label": "＝LOVE 公式サイト（news/detail/11129、2026-02）",
        "url": "https://equal-love.jp/news/detail/11129"
      },
      {
        "label": "国土地理院 住所検索（愛知県名古屋市港区港明二丁目３番２号）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%84%9B%E7%9F%A5%E7%9C%8C%E5%90%8D%E5%8F%A4%E5%B1%8B%E5%B8%82%E6%B8%AF%E5%8C%BA%E6%B8%AF%E6%98%8E2-3-2"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "held-at",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "scala-espacio",
    "name": "スカラエスパシオ（F.TビルB2）",
    "prefecture": "福岡県",
    "city": "福岡市中央区",
    "address": "福岡県福岡市中央区渡辺通4-8-28",
    "lat": 33.5866,
    "lng": 130.4022,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ（2019-10-11）で会場名・住所と日付を確認",
    "visit": "outside-only",
    "cautions": [
      "催しの日以外は中に入れない。外から見るだけ",
      "公演・イベントの日は周辺が混雑する"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/2221、2019-10-11）",
        "url": "https://equal-love.jp/news/detail/2221"
      },
      {
        "label": "国土地理院 住所検索（福岡県福岡市中央区渡辺通四丁目８番２８号）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E7%A6%8F%E5%B2%A1%E7%9C%8C%E7%A6%8F%E5%B2%A1%E5%B8%82%E4%B8%AD%E5%A4%AE%E5%8C%BA%E6%B8%A1%E8%BE%BA%E9%80%9A4-8-28"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "held-at",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "shinagawa-the-grand-hall",
    "name": "品川ザ・グランドホール（品川グランドセントラルタワー3F）",
    "prefecture": "東京都",
    "city": "港区",
    "address": "東京都港区港南2-16-4",
    "lat": 35.6265,
    "lng": 139.7407,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ（2024-12）で会場名・住所と日付を確認",
    "visit": "outside-only",
    "cautions": [
      "催しの日以外は中に入れない。外から見るだけ",
      "公演・イベントの日は周辺が混雑する"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/9459、2024-12）",
        "url": "https://equal-love.jp/news/detail/9459"
      },
      {
        "label": "営業・施設の確認（ja.wikipedia.org）",
        "url": "https://ja.wikipedia.org/wiki/品川グランドセントラルタワー"
      },
      {
        "label": "国土地理院 住所検索（東京都港区港南二丁目１６番）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E6%B8%AF%E5%8C%BA%E6%B8%AF%E5%8D%972-16-4"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "held-at",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "yodobashi-umeda-hall",
    "name": "ヨドバシカメラ マルチメディア梅田（B2F ヨドバシホール）",
    "prefecture": "大阪府",
    "city": "大阪市北区",
    "address": "大阪府大阪市北区大深町1-1",
    "lat": 34.7042,
    "lng": 135.4973,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ（2024-12・2025-08）で会場名・住所と日付を確認",
    "visit": "outside-only",
    "cautions": [
      "催しの日以外は中に入れない。外から見るだけ",
      "公演・イベントの日は周辺が混雑する"
    ],
    "closed": null,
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
        "label": "国土地理院 住所検索（大阪府大阪市北区大深町１番１号）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E5%A4%A7%E9%98%AA%E5%BA%9C%E5%A4%A7%E9%98%AA%E5%B8%82%E5%8C%97%E5%8C%BA%E5%A4%A7%E6%B7%B1%E7%94%BA1-1"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "held-at",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "chunichi-hall-and-conference",
    "name": "中日ホール＆カンファレンス（中日ビル6F）",
    "prefecture": "愛知県",
    "city": "名古屋市中区",
    "address": "愛知県名古屋市中区栄4-1-1",
    "lat": 35.1688,
    "lng": 136.9094,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ（2024-12）で会場名・住所と日付を確認",
    "visit": "outside-only",
    "cautions": [
      "催しの日以外は中に入れない。外から見るだけ",
      "公演・イベントの日は周辺が混雑する"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/9459、2024-12）",
        "url": "https://equal-love.jp/news/detail/9459"
      },
      {
        "label": "国土地理院 住所検索（愛知県名古屋市中区栄四丁目１番１号）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%84%9B%E7%9F%A5%E7%9C%8C%E5%90%8D%E5%8F%A4%E5%B1%8B%E5%B8%82%E4%B8%AD%E5%8C%BA%E6%A0%844-1-1"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "held-at",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "aeon-mall-odaka",
    "name": "イオンモール大高（1F グリーンコート）",
    "prefecture": "愛知県",
    "city": "名古屋市緑区",
    "address": "愛知県名古屋市緑区南大高2-450",
    "lat": 35.0531,
    "lng": 136.9476,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ（2025-08）で会場名・住所と日付を確認",
    "visit": "ok",
    "cautions": [
      "ふだんは商業施設。イベントの日以外は特設の会場は無い",
      "店内の撮影はお店のルールに従う（ほかのお客さんが写らないように）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/10258、2025-08）",
        "url": "https://equal-love.jp/news/detail/10258"
      },
      {
        "label": "国土地理院 住所検索（愛知県名古屋市緑区南大高二丁目）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%84%9B%E7%9F%A5%E7%9C%8C%E5%90%8D%E5%8F%A4%E5%B1%8B%E5%B8%82%E7%B7%91%E5%8C%BA%E5%8D%97%E5%A4%A7%E9%AB%982-450"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "held-at",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "sunrise-building-osaka",
    "name": "サンライズビル大阪（3F ホールA）",
    "prefecture": "大阪府",
    "city": "大阪市中央区",
    "address": "大阪府大阪市中央区備後町2-6-8",
    "lat": 34.6852,
    "lng": 135.5041,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ（2026-02）で会場名・住所と日付を確認",
    "visit": "outside-only",
    "cautions": [
      "催しの日以外は中に入れない。外から見るだけ",
      "公演・イベントの日は周辺が混雑する"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/11129、2026-02）",
        "url": "https://equal-love.jp/news/detail/11129"
      },
      {
        "label": "国土地理院 住所検索（大阪府大阪市中央区備後町二丁目６番８号）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E5%A4%A7%E9%98%AA%E5%BA%9C%E5%A4%A7%E9%98%AA%E5%B8%82%E4%B8%AD%E5%A4%AE%E5%8C%BA%E5%82%99%E5%BE%8C%E7%94%BA2-6-8"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "held-at",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "youme-town-minami-yukuhashi",
    "name": "ゆめタウン南行橋",
    "prefecture": "福岡県",
    "city": "行橋市",
    "address": null,
    "lat": null,
    "lng": null,
    "precision": "unknown",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式スケジュールで、音嶋莉沙が一日行橋警察署長として出たイベントの会場（3階）と日付を確認。住所・座標は確かめていない",
    "visit": "ok",
    "cautions": [
      "ふだんは商業施設。イベントの日以外は特設の会場は無い",
      "店内の撮影はお店のルールに従う（ほかのお客さんが写らないように）"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-06",
    "confirmScope": "held-at",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "laguna-ten-bosch-lagunasia",
    "name": "ラグナシア（ラグーナテンボス）",
    "prefecture": "愛知県",
    "city": "蒲郡市",
    "address": "愛知県蒲郡市海陽町2-3-1",
    "lat": 34.8086,
    "lng": 137.2708,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ（2018-04-28）と施設の発表で、360°3Dシアターの上映開始記念イベントを確認",
    "visit": "ok",
    "cautions": [
      "＝LOVE が出演した360°3Dシアターは今のアトラクション一覧に無く、上映は終わったとみられる",
      "入園は有料。営業日・時間は公式で確認"
    ],
    "closed": null,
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
      },
      {
        "label": "営業・施設の確認（www.lagunatenbosch.co.jp）",
        "url": "https://www.lagunatenbosch.co.jp/lagunasia/attraction/"
      },
      {
        "label": "国土地理院 住所検索（愛知県蒲郡市海陽町二丁目３番地）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E8%92%B2%E9%83%A1%E5%B8%82%E6%B5%B7%E9%99%BD%E7%94%BA2-3-1"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "held-at",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "yokohama-red-brick-warehouse",
    "name": "横浜赤レンガ倉庫（イベント広場）",
    "prefecture": "神奈川県",
    "city": "横浜市中区",
    "address": "神奈川県横浜市中区新港1-1",
    "lat": 35.452,
    "lng": 139.6433,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "横浜ウォーカーの記事で、YOKOHAMA STAR☆NIGHT RUN 2019 のメイン会場と瀧脇笙古の参加を確認",
    "visit": "ok",
    "cautions": [
      "営業日・時間は公式で確認",
      "ほかのお客さんが写らないように撮影する"
    ],
    "closed": null,
    "sources": [
      {
        "label": "ウォーカープラス（YOKOHAMA STAR☆NIGHT RUN 2019 のメディアランナー）",
        "url": "https://www.walkerplus.com/trend/matome/article/193979/"
      },
      {
        "label": "ウォーカープラス レポート（2019-07-10）",
        "url": "https://www.walkerplus.com/article/196693/"
      },
      {
        "label": "営業・施設の確認（www.yokohama-akarenga.jp）",
        "url": "https://www.yokohama-akarenga.jp/access/"
      },
      {
        "label": "国土地理院 住所検索（神奈川県横浜市中区新港一丁目１番）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E7%A5%9E%E5%A5%88%E5%B7%9D%E7%9C%8C%E6%A8%AA%E6%B5%9C%E5%B8%82%E4%B8%AD%E5%8C%BA%E6%96%B0%E6%B8%AF1-1"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "held-at",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "musashino-civic-cultural-hall",
    "name": "武蔵野市民文化会館（大ホール）",
    "prefecture": "東京都",
    "city": "武蔵野市",
    "address": "東京都武蔵野市中町3-9-11",
    "lat": 35.7119,
    "lng": 139.5658,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで、番組の公開収録の会場と日付を確認",
    "visit": "outside-only",
    "cautions": [
      "催しの日以外は中に入れない。外から見るだけ",
      "公演・イベントの日は周辺が混雑する"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/11767）",
        "url": "https://equal-love.jp/news/detail/11767"
      },
      {
        "label": "営業・施設の確認（ja.wikipedia.org）",
        "url": "https://ja.wikipedia.org/wiki/武蔵野市民文化会館"
      },
      {
        "label": "国土地理院 住所検索（東京都武蔵野市中町三丁目９番１１号）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E6%AD%A6%E8%94%B5%E9%87%8E%E5%B8%82%E4%B8%AD%E7%94%BA3-9-11"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "held-at",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "koto-culture-center",
    "name": "江東区文化センター（ホール）",
    "prefecture": "東京都",
    "city": "江東区",
    "address": "東京都江東区東陽4-11-3",
    "lat": 35.6722,
    "lng": 139.8185,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "番組側の発表（PR TIMES）で、マヂラブTV Fes 2025 の会場・日付・野口衣織の出演を確認",
    "visit": "outside-only",
    "cautions": [
      "催しの日以外は中に入れない。外から見るだけ",
      "公演・イベントの日は周辺が混雑する"
    ],
    "closed": null,
    "sources": [
      {
        "label": "PR TIMES（マヂラブTV Fes 2025 の発表）",
        "url": "https://prtimes.jp/main/html/rd/p/000001965.000002734.html"
      },
      {
        "label": "営業・施設の確認（www.kcf.or.jp）",
        "url": "https://www.kcf.or.jp/koto/"
      },
      {
        "label": "国土地理院 住所検索（東京都江東区東陽四丁目１１番３号）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E6%B1%9F%E6%9D%B1%E5%8C%BA%E6%9D%B1%E9%99%BD4-11-3"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "held-at",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "zendentsu-hall",
    "name": "全電通ホール（全電通労働会館）",
    "prefecture": "東京都",
    "city": "千代田区",
    "address": "東京都千代田区神田駿河台3-6",
    "lat": 35.697,
    "lng": 139.7658,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ（2024-09-11）で、公開収録 Vol.1 の会場と日付を確認",
    "visit": "outside-only",
    "cautions": [
      "催しの日以外は中に入れない。外から見るだけ",
      "公演・イベントの日は周辺が混雑する"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/8920、2024-09-11）",
        "url": "https://equal-love.jp/news/detail/8920"
      },
      {
        "label": "営業・施設の確認（ja.wikipedia.org）",
        "url": "https://ja.wikipedia.org/wiki/全電通労働会館"
      },
      {
        "label": "国土地理院 住所検索（東京都千代田区神田駿河台三丁目６番）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E5%8D%83%E4%BB%A3%E7%94%B0%E5%8C%BA%E7%A5%9E%E7%94%B0%E9%A7%BF%E6%B2%B3%E5%8F%B03-6"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "held-at",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "hamarikyu-asahi-hall",
    "name": "浜離宮朝日ホール",
    "prefecture": "東京都",
    "city": "中央区",
    "address": "東京都中央区築地5-3-2 朝日新聞東京本社 新館2階",
    "lat": 35.6652,
    "lng": 139.7663,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせで、公開収録 Vol.2 の会場（住所まで）と日付を確認。浜離宮恩賜庭園とは別の施設",
    "visit": "outside-only",
    "cautions": [
      "催しの日以外は中に入れない。外から見るだけ",
      "公演・イベントの日は周辺が混雑する"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/9814）",
        "url": "https://equal-love.jp/news/detail/9814"
      },
      {
        "label": "営業・施設の確認（ja.wikipedia.org）",
        "url": "https://ja.wikipedia.org/wiki/浜離宮朝日ホール"
      },
      {
        "label": "国土地理院 住所検索（東京都中央区築地五丁目３番２号）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E4%B8%AD%E5%A4%AE%E5%8C%BA%E7%AF%89%E5%9C%B05-3-2%20%E6%9C%9D%E6%97%A5%E6%96%B0%E8%81%9E%E6%9D%B1%E4%BA%AC%E6%9C%AC%E7%A4%BE%20%E6%96%B0%E9%A4%A82%E9%9A%8E"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "held-at",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "tower-records-shibuya",
    "name": "タワーレコード渋谷店",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": "東京都渋谷区神南1-22-14",
    "lat": 35.662,
    "lng": 139.7009,
    "precision": "facility",
    "category": "shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ（2021年・2026-10）で、渋谷CDショップ応援・写真集の展示・店舗企画の店として確認",
    "visit": "ok",
    "cautions": [
      "展示・企画は期間限定で終了",
      "店内の撮影はお店のルールに従う（ほかのお客さんが写らないように）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/4078、2021）",
        "url": "https://equal-love.jp/news/detail/4078"
      },
      {
        "label": "＝LOVE 公式サイト（news/detail/4207、2021-07）",
        "url": "https://equal-love.jp/news/detail/4207"
      },
      {
        "label": "＝LOVE 公式サイト（news/detail/12251、2026-10）",
        "url": "https://equal-love.jp/news/detail/12251"
      },
      {
        "label": "国土地理院 住所検索（東京都渋谷区神南一丁目２２番１４号）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E6%B8%8B%E8%B0%B7%E5%8C%BA%E7%A5%9E%E5%8D%971-22-14"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "featured",
    "addedOn": "2026-12-06",
    "addedIn": "v439",
    "secondaryScopes": [
      "held-at"
    ]
  },
  {
    "spotId": "shibuya-tsutaya",
    "name": "SHIBUYA TSUTAYA",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": "東京都渋谷区宇田川町21-6",
    "lat": 35.6598,
    "lng": 139.7002,
    "precision": "facility",
    "category": "shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせ（2021-07・2026-10）で、展示と店舗企画の店として確認",
    "visit": "ok",
    "cautions": [
      "展示・企画は期間限定で終了",
      "店内の撮影はお店のルールに従う（ほかのお客さんが写らないように）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/4207、2021-07）",
        "url": "https://equal-love.jp/news/detail/4207"
      },
      {
        "label": "＝LOVE 公式サイト（news/detail/12251、2026-10）",
        "url": "https://equal-love.jp/news/detail/12251"
      },
      {
        "label": "国土地理院 住所検索（東京都渋谷区宇田川町２１番６号）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E6%B8%8B%E8%B0%B7%E5%8C%BA%E5%AE%87%E7%94%B0%E5%B7%9D%E7%94%BA21-6"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "featured",
    "addedOn": "2026-12-06",
    "addedIn": "v439",
    "secondaryScopes": [
      "held-at"
    ]
  },
  {
    "spotId": "jr-shinanomachi-station",
    "name": "JR信濃町駅",
    "prefecture": "東京都",
    "city": "新宿区",
    "address": "東京都新宿区信濃町34",
    "lat": 35.6801,
    "lng": 139.7203,
    "precision": "facility",
    "category": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせと JR 東日本の発表で、齋藤樹愛羅の駅の放送とスタンプの設置駅を確認",
    "visit": "ok",
    "cautions": [
      "駅の企画は期間限定で終了",
      "駅の中で立ち止まって撮影しない。ほかの利用客の迷惑にならないように"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/11477、2026-05-11）",
        "url": "https://equal-love.jp/news/detail/11477"
      },
      {
        "label": "JR東日本のプレスリリース（PR TIMES）",
        "url": "https://prtimes.jp/main/html/rd/p/000001424.000017557.html"
      },
      {
        "label": "営業・施設の確認（ja.wikipedia.org）",
        "url": "https://ja.wikipedia.org/wiki/信濃町駅"
      },
      {
        "label": "国土地理院 住所検索（東京都新宿区信濃町３４番地）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E6%96%B0%E5%AE%BF%E5%8C%BA%E4%BF%A1%E6%BF%83%E7%94%BA34"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "featured",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "jr-sendagaya-station",
    "name": "JR千駄ケ谷駅",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": "東京都渋谷区千駄ヶ谷1-35-10",
    "lat": 35.6812,
    "lng": 139.7114,
    "precision": "facility",
    "category": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせと JR 東日本の発表で、野口衣織の駅の放送とスタンプの設置駅を確認",
    "visit": "ok",
    "cautions": [
      "駅の企画は期間限定で終了",
      "駅の中で立ち止まって撮影しない。ほかの利用客の迷惑にならないように"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/11477、2026-05-11）",
        "url": "https://equal-love.jp/news/detail/11477"
      },
      {
        "label": "JR東日本のプレスリリース（PR TIMES）",
        "url": "https://prtimes.jp/main/html/rd/p/000001424.000017557.html"
      },
      {
        "label": "営業・施設の確認（ja.wikipedia.org）",
        "url": "https://ja.wikipedia.org/wiki/千駄ケ谷駅"
      },
      {
        "label": "国土地理院 住所検索（東京都渋谷区千駄ケ谷一丁目３５番１０号）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E6%B8%8B%E8%B0%B7%E5%8C%BA%E5%8D%83%E9%A7%84%E3%83%B6%E8%B0%B71-35-10"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "featured",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "jr-ebisu-station",
    "name": "JR恵比寿駅",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": "東京都渋谷区恵比寿南1-5-5",
    "lat": 35.6467,
    "lng": 139.7101,
    "precision": "facility",
    "category": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式サイトのお知らせと JR 東日本の発表で、佐々木舞香の駅の放送とスタンプの設置駅を確認",
    "visit": "ok",
    "cautions": [
      "駅の企画は期間限定で終了",
      "駅の中で立ち止まって撮影しない。ほかの利用客の迷惑にならないように"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト（news/detail/11477、2026-05-11）",
        "url": "https://equal-love.jp/news/detail/11477"
      },
      {
        "label": "JR東日本のプレスリリース（PR TIMES）",
        "url": "https://prtimes.jp/main/html/rd/p/000001424.000017557.html"
      },
      {
        "label": "営業・施設の確認（ja.wikipedia.org）",
        "url": "https://ja.wikipedia.org/wiki/恵比寿駅"
      },
      {
        "label": "国土地理院 住所検索（東京都渋谷区恵比寿南一丁目５番５号）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E6%B8%8B%E8%B0%B7%E5%8C%BA%E6%81%B5%E6%AF%94%E5%AF%BF%E5%8D%971-5-5"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "featured",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "unagi-nakamuraya-urawa",
    "name": "中村家（うなぎ・浦和）",
    "prefecture": "埼玉県",
    "city": "さいたま市浦和区",
    "address": "埼玉県さいたま市浦和区高砂3-2-12",
    "lat": 35.8569,
    "lng": 139.6527,
    "precision": "facility",
    "category": "restaurant",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式の企画記事（つなぐ旅〜東日本〜、2026-11-13）に店名・住所と大場花菜の名前",
    "visit": "ok",
    "cautions": [
      "営業時間・定休日は公式で確認",
      "店内の撮影はお店の許可を取る（ほかのお客さんが写らないように）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "つなぐ旅〜東日本〜（中村家、2026-11-13）",
        "url": "https://www.experienceeastjapan.jp/other/20261113SP1.html"
      },
      {
        "label": "国土地理院 住所検索（埼玉県さいたま市浦和区高砂三丁目２番１２号）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E3%81%95%E3%81%84%E3%81%9F%E3%81%BE%E5%B8%82%E6%B5%A6%E5%92%8C%E5%8C%BA%E9%AB%98%E7%A0%823-2-12"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "visited",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "first-airlines",
    "name": "FIRST AIRLINES（ファーストエアラインズ）",
    "prefecture": "東京都",
    "city": null,
    "address": null,
    "lat": null,
    "lng": null,
    "precision": "unknown",
    "category": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "ABEMA TIMES の記事（2019-03-15）で、番組「＝LOVEのきっと君だ！」に出た施設の名前を確認。所在地・放送年は確かめていない",
    "visit": "ok",
    "cautions": [
      "完全予約制の体験施設。予約なしでは入れない",
      "住所・営業は公式で確認"
    ],
    "closed": null,
    "sources": [
      {
        "label": "ABEMA TIMES（「＝LOVEのきっと君だ！」の記事、2019-03-15）",
        "url": "https://times.abema.tv/articles/-/4493368"
      },
      {
        "label": "FIRST AIRLINES 公式",
        "url": "https://firstairlines.jp/"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "filmed-at-facility",
    "visitCondition": "reservation",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "yamato-museum",
    "name": "大和ミュージアム（呉市海事歴史科学館）",
    "prefecture": "広島県",
    "city": "呉市",
    "address": "広島県呉市宝町5-20",
    "lat": 34.2416,
    "lng": 132.5548,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "広島ホームテレビの発表（@Press、2022-03-01）で、旅ランTV のスタート地点として館の名前と山本杏奈の出演を確認",
    "visit": "ok",
    "cautions": [
      "営業日・時間は公式で確認",
      "ほかのお客さんが写らないように撮影する"
    ],
    "closed": null,
    "sources": [
      {
        "label": "広島ホームテレビ @Press（旅ランTV 呉・江田島篇、2022-03-01）",
        "url": "https://www.atpress.ne.jp/news/7439155"
      },
      {
        "label": "営業・施設の確認（ja.wikipedia.org）",
        "url": "https://ja.wikipedia.org/wiki/大和ミュージアム"
      },
      {
        "label": "国土地理院 住所検索（広島県呉市宝町５番２０号）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E5%BA%83%E5%B3%B6%E7%9C%8C%E5%91%89%E5%B8%82%E5%AE%9D%E7%94%BA5-20"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "filmed-at-facility",
    "facilityState": {
      "status": "open",
      "reopen": "2026-04-23",
      "note": "改修のため2025年2月から休館し、2026年4月23日に再開館",
      "sources": [
        {
          "label": "Wikipedia（大和ミュージアム）",
          "url": "https://ja.wikipedia.org/wiki/大和ミュージアム"
        }
      ]
    },
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "onozaki-yacchaba-taira",
    "name": "おのざき 鮮場やっちゃば平総本店",
    "prefecture": "福島県",
    "city": "いわき市",
    "address": "福島県いわき市平字正内町80-1",
    "lat": 37.055,
    "lng": 140.9009,
    "precision": "facility",
    "category": "shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "復興庁の Hand in Hand 取材レポート（Vol.67）に、取材した諸橋沙夏と場所の名前",
    "visit": "ok",
    "cautions": [
      "営業時間・定休日は公式で確認",
      "店内の撮影はお店の許可を取る（ほかのお客さんが写らないように）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "復興庁「Hand in Hand」取材レポート（TOKYO FM の復興支援プログラム）（2023-12-15）",
        "url": "https://www.reconstruction.go.jp/fukko-pr/2018/fukushimanoima/shiru/reports/report-67/"
      },
      {
        "label": "いわき市観光サイト（おのざき鮮場やっちゃば平総本店）",
        "url": "https://kankou-iwaki.or.jp/souvenir/30017"
      },
      {
        "label": "株式会社おのざき 店舗案内",
        "url": "https://onozaki.net/shops/"
      },
      {
        "label": "国土地理院 住所検索（福島県いわき市平正内町８０番地）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E3%81%84%E3%82%8F%E3%81%8D%E5%B8%82%E5%B9%B3%E5%AD%97%E6%AD%A3%E5%86%85%E7%94%BA80-1"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "visited",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "saiharu-shoten",
    "name": "齋春商店（お食事処 齋春）",
    "prefecture": "福島県",
    "city": "相馬市",
    "address": "福島県相馬市尾浜字牛鼻毛119-1",
    "lat": 37.8245,
    "lng": 140.9694,
    "precision": "area",
    "category": "restaurant",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "復興庁の Hand in Hand 取材レポート（Vol.69）に、取材した諸橋沙夏と場所の名前",
    "visit": "ok",
    "cautions": [
      "取材のときは仮設の店。2025年6月に今の場所でリニューアル開業（取材した建物とは別）",
      "営業時間・定休日は公式で確認"
    ],
    "closed": null,
    "sources": [
      {
        "label": "復興庁「Hand in Hand」取材レポート（TOKYO FM の復興支援プログラム）（2024-01-19）",
        "url": "https://www.reconstruction.go.jp/fukko-pr/2018/fukushimanoima/shiru/reports/report-69/"
      },
      {
        "label": "旅館 齋春 公式（レストラン）",
        "url": "https://www.saiharu.com/restaurant/"
      },
      {
        "label": "国土地理院 住所検索（福島県相馬市尾浜牛鼻毛１１９番地）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E7%9B%B8%E9%A6%AC%E5%B8%82%E5%B0%BE%E6%B5%9C%E5%AD%97%E7%89%9B%E9%BC%BB%E6%AF%9B119-1"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "visited",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "hamadori-sakura-mall-tomioka",
    "name": "浜鶏（はまど～り）さくらモールとみおか店",
    "prefecture": "福島県",
    "city": "双葉郡富岡町",
    "address": "福島県双葉郡富岡町小浜字中央416（さくらモールとみおか）",
    "lat": 37.338,
    "lng": 141.0153,
    "precision": "facility",
    "category": "restaurant",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "復興庁の Hand in Hand 取材レポート（Vol.73・74）に、取材した諸橋沙夏と場所の名前",
    "visit": "ok",
    "cautions": [
      "さくらモールとみおかのフードコートの店",
      "営業時間は公式で確認"
    ],
    "closed": null,
    "sources": [
      {
        "label": "復興庁「Hand in Hand」取材レポート（TOKYO FM の復興支援プログラム）（2024-03-22）",
        "url": "https://www.reconstruction.go.jp/fukko-pr/2018/fukushimanoima/shiru/reports/report-73/"
      },
      {
        "label": "復興庁「Hand in Hand」取材レポート（TOKYO FM の復興支援プログラム）（2024-03-29）",
        "url": "https://www.reconstruction.go.jp/fukko-pr/2018/fukushimanoima/shiru/reports/report-74/"
      },
      {
        "label": "国土地理院 住所検索（福島県富岡町大字小浜中央４１６番地）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E5%AF%8C%E5%B2%A1%E7%94%BA%E5%B0%8F%E6%B5%9C%E5%AD%97%E4%B8%AD%E5%A4%AE416%EF%BC%88%E3%81%95%E3%81%8F%E3%82%89%E3%83%A2%E3%83%BC%E3%83%AB%E3%81%A8%E3%81%BF%E3%81%8A%E3%81%8B%20%E3%83%95%E3%83%BC%E3%83%89%E3%82%B3%E3%83%BC%E3%83%88%EF%BC%89"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "visited",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "glory-surf",
    "name": "GLORY SURF（グローリーサーフ）",
    "prefecture": "福島県",
    "city": "いわき市",
    "address": "福島県いわき市四倉町東3-136-13",
    "lat": 37.1054,
    "lng": 140.9896,
    "precision": "facility",
    "category": "shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "復興庁の Hand in Hand 取材レポート（Vol.59・60）に、取材した諸橋沙夏と場所の名前",
    "visit": "ok",
    "cautions": [
      "不定休。営業は観光協会・店の案内で確認",
      "店内の撮影はお店の許可を取る"
    ],
    "closed": null,
    "sources": [
      {
        "label": "復興庁「Hand in Hand」取材レポート（TOKYO FM の復興支援プログラム）（2023-08-18）",
        "url": "https://www.reconstruction.go.jp/fukko-pr/2018/fukushimanoima/shiru/reports/report-59/"
      },
      {
        "label": "復興庁「Hand in Hand」取材レポート（TOKYO FM の復興支援プログラム）（2023-08-25）",
        "url": "https://www.reconstruction.go.jp/fukko-pr/2018/fukushimanoima/shiru/reports/report-60/"
      },
      {
        "label": "いわき市観光サイト（GLORY SURF）",
        "url": "https://kankou-iwaki.or.jp/spot/51640"
      },
      {
        "label": "国土地理院 住所検索（福島県いわき市四倉町東三丁目１３６番地）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E3%81%84%E3%82%8F%E3%81%8D%E5%B8%82%E5%9B%9B%E5%80%89%E7%94%BA%E6%9D%B13-136-13"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "visited",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "platto-at-hirono",
    "name": "多世代交流スペース ぷらっとあっと",
    "prefecture": "福島県",
    "city": "双葉郡広野町",
    "address": "福島県双葉郡広野町下北迫字折返35-4",
    "lat": 37.2138,
    "lng": 141.0015,
    "precision": "facility",
    "category": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "復興庁の Hand in Hand 取材レポート（Vol.92）に、取材した諸橋沙夏と場所の名前",
    "visit": "ok",
    "cautions": [
      "開いている曜日・時間が限られる（町の案内で確認）",
      "利用している人が写らないように"
    ],
    "closed": null,
    "sources": [
      {
        "label": "復興庁「Hand in Hand」取材レポート（TOKYO FM の復興支援プログラム）（2025-03-28）",
        "url": "https://www.reconstruction.go.jp/fukko-pr/2018/fukushimanoima/shiru/reports/report-92/"
      },
      {
        "label": "広野町公式（ぷらっとあっと）",
        "url": "https://www.town.hirono.fukushima.jp/promotion/know/1004392.html"
      },
      {
        "label": "国土地理院 住所検索（福島県広野町大字下北迫折返３５番地）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E7%A6%8F%E5%B3%B6%E7%9C%8C%E5%8F%8C%E8%91%89%E9%83%A1%E5%BA%83%E9%87%8E%E7%94%BA%E4%B8%8B%E5%8C%97%E8%BF%AB%E5%AD%97%E6%8A%98%E8%BF%9435-4"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "visited",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "yonomori-station",
    "name": "夜ノ森駅（JR常磐線）",
    "prefecture": "福島県",
    "city": "双葉郡富岡町",
    "address": "福島県双葉郡富岡町大字小良ケ浜字深谷",
    "lat": 37.3606,
    "lng": 141.0127,
    "precision": "area",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "復興庁の Hand in Hand 取材レポート（Vol.113）に、取材した諸橋沙夏と場所の名前",
    "visit": "ok",
    "cautions": [
      "駅の利用客の迷惑にならないように撮影する",
      "つつじ・花壇は季節で見え方が変わる"
    ],
    "closed": null,
    "sources": [
      {
        "label": "復興庁「Hand in Hand」取材レポート（TOKYO FM の復興支援プログラム）（2026-09-29）",
        "url": "https://www.reconstruction.go.jp/fukko-pr/2018/fukushimanoima/shiru/reports/report-113/"
      },
      {
        "label": "営業・施設の確認（ja.wikipedia.org）",
        "url": "https://ja.wikipedia.org/wiki/夜ノ森駅"
      },
      {
        "label": "国土地理院 住所検索（福島県富岡町大字小良ケ浜深谷）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E7%A6%8F%E5%B3%B6%E7%9C%8C%E5%8F%8C%E8%91%89%E9%83%A1%E5%AF%8C%E5%B2%A1%E7%94%BA%E5%A4%A7%E5%AD%97%E5%B0%8F%E8%89%AF%E3%82%B1%E6%B5%9C%E5%AD%97%E6%B7%B1%E8%B0%B7"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "visited",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "kusano-jinja-namie",
    "name": "苕野（くさの）神社",
    "prefecture": "福島県",
    "city": "双葉郡浪江町",
    "address": "福島県双葉郡浪江町請戸字東迎38",
    "lat": 37.4799,
    "lng": 141.0394,
    "precision": "area",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "復興庁の Hand in Hand 取材レポート（Vol.71・72）に、取材した諸橋沙夏と場所の名前",
    "visit": "ok",
    "cautions": [
      "再建中。参拝の作法を守る",
      "地域の人の祭り・行事の邪魔にならないように"
    ],
    "closed": null,
    "sources": [
      {
        "label": "復興庁「Hand in Hand」取材レポート（TOKYO FM の復興支援プログラム）（2024-02-16）",
        "url": "https://www.reconstruction.go.jp/fukko-pr/2018/fukushimanoima/shiru/reports/report-71/"
      },
      {
        "label": "復興庁「Hand in Hand」取材レポート（TOKYO FM の復興支援プログラム）（2024-02-23）",
        "url": "https://www.reconstruction.go.jp/fukko-pr/2018/fukushimanoima/shiru/reports/report-72/"
      },
      {
        "label": "ふくしまの旅（安波祭）",
        "url": "https://www.tif.ne.jp/jp/entry/article.html?spot=7090"
      },
      {
        "label": "国土地理院 住所検索（福島県浪江町大字請戸東迎）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E7%A6%8F%E5%B3%B6%E7%9C%8C%E5%8F%8C%E8%91%89%E9%83%A1%E6%B5%AA%E6%B1%9F%E7%94%BA%E8%AB%8B%E6%88%B8%E5%AD%97%E6%9D%B1%E8%BF%8E38"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "visited",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "aquamarine-fukushima",
    "name": "アクアマリンふくしま（ふくしま海洋科学館）",
    "prefecture": "福島県",
    "city": "いわき市",
    "address": "福島県いわき市小名浜字辰巳町50",
    "lat": 36.9422,
    "lng": 140.9013,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "いわき民報（2024-02-13）が、諸橋沙夏が復興庁の動画の撮影で訪れた場所として名前を報じている",
    "visit": "ok",
    "cautions": [
      "入館は有料。営業日・時間は公式で確認",
      "生き物にストレスを与えない・ほかのお客さんが写らないように撮影する"
    ],
    "closed": null,
    "sources": [
      {
        "label": "いわき民報（2024-02-13）",
        "url": "https://iwaki-minpo.co.jp/news/2024/02/287582/"
      },
      {
        "label": "＝LOVE 公式サイト（news/detail/7858：ふくしまフェア）",
        "url": "https://equal-love.jp/news/detail/7858"
      },
      {
        "label": "営業・施設の確認（www.aquamarine.or.jp）",
        "url": "https://www.aquamarine.or.jp/access/"
      },
      {
        "label": "国土地理院 住所検索（福島県いわき市小名浜辰巳町５０番地）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E7%A6%8F%E5%B3%B6%E7%9C%8C%E3%81%84%E3%82%8F%E3%81%8D%E5%B8%82%E5%B0%8F%E5%90%8D%E6%B5%9C%E5%AD%97%E8%BE%B0%E5%B7%B3%E7%94%BA50"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "visited",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "michinoeki-iwaki-lalamew",
    "name": "道の駅 いわき・ら・ら・ミュウ",
    "prefecture": "福島県",
    "city": "いわき市",
    "address": "福島県いわき市小名浜字辰巳町43-1",
    "lat": 36.9456,
    "lng": 140.9038,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "いわき民報（2024-02-13）が、諸橋沙夏が復興庁の動画の撮影で訪れた場所として名前を報じている",
    "visit": "ok",
    "cautions": [
      "営業時間は公式で確認",
      "ほかのお客さんが写らないように撮影する"
    ],
    "closed": null,
    "sources": [
      {
        "label": "いわき民報（2024-02-13）",
        "url": "https://iwaki-minpo.co.jp/news/2024/02/287582/"
      },
      {
        "label": "＝LOVE 公式サイト（news/detail/7858：ふくしまフェア）",
        "url": "https://equal-love.jp/news/detail/7858"
      },
      {
        "label": "営業・施設の確認（www.lalamew.jp）",
        "url": "https://www.lalamew.jp/"
      },
      {
        "label": "国土地理院 住所検索（福島県いわき市小名浜辰巳町４３番地）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E7%A6%8F%E5%B3%B6%E7%9C%8C%E3%81%84%E3%82%8F%E3%81%8D%E5%B8%82%E5%B0%8F%E5%90%8D%E6%B5%9C%E5%AD%97%E8%BE%B0%E5%B7%B3%E7%94%BA43-1"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "visited",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "lucua-osaka",
    "name": "LUCUA osaka（ルクア大阪）",
    "prefecture": "大阪府",
    "city": "大阪市北区",
    "address": "大阪府大阪市北区梅田3-1-3",
    "lat": 34.7019,
    "lng": 135.4963,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "大谷映美里・ブランドの公式 X で会場とポップアップの期間を確認（公式の埋め込み用ページで投稿の文を確認）",
    "visit": "ok",
    "cautions": [
      "ポップアップは期間限定で終了。ふだんは商業施設",
      "店内の撮影はお店の許可を取る"
    ],
    "closed": null,
    "sources": [
      {
        "label": "大谷映美里 公式X（2025-10-26）",
        "url": "https://x.com/otani_emiri/status/1982438048945381601"
      },
      {
        "label": "国土地理院 住所検索（大阪府大阪市北区梅田3-1-3）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E5%A4%A7%E9%98%AA%E5%BA%9C%E5%A4%A7%E9%98%AA%E5%B8%82%E5%8C%97%E5%8C%BA%E6%A2%85%E7%94%B03-1-3"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "featured",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "nagoya-parco",
    "name": "名古屋PARCO",
    "prefecture": "愛知県",
    "city": "名古屋市中区",
    "address": "愛知県名古屋市中区栄3-29-1",
    "lat": 35.1642,
    "lng": 136.9073,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "大谷映美里・ブランドの公式 X で会場とポップアップの期間を確認（公式の埋め込み用ページで投稿の文を確認）",
    "visit": "ok",
    "cautions": [
      "ポップアップは期間限定で終了。ふだんは商業施設",
      "店内の撮影はお店の許可を取る"
    ],
    "closed": null,
    "sources": [
      {
        "label": "Rosé Muse 公式X（2025-03-11）",
        "url": "https://x.com/rosemuse_/status/1899417921266356428"
      },
      {
        "label": "国土地理院 住所検索（愛知県名古屋市中区栄3-29-1）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%84%9B%E7%9F%A5%E7%9C%8C%E5%90%8D%E5%8F%A4%E5%B1%8B%E5%B8%82%E4%B8%AD%E5%8C%BA%E6%A0%843-29-1"
      }
    ],
    "lastChecked": "2026-12-06",
    "confirmScope": "featured",
    "addedOn": "2026-12-06",
    "addedIn": "v439"
  },
  {
    "spotId": "mamiana-park",
    "name": "狸穴公園",
    "prefecture": "東京都",
    "city": "港区",
    "address": null,
    "lat": 35.659,
    "lng": 139.7396,
    "precision": "facility",
    "category": "photobook-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ2件が同じ公園を挙げ、遊具の形が一致するとしている",
    "visit": "ok",
    "cautions": [
      "区立の児童公園。子どもの利用が優先。撮影は周りの人が写らないように",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "nakayoshi-shokudo",
    "name": "なかよし食堂",
    "prefecture": "沖縄県",
    "city": "石垣市",
    "address": null,
    "lat": 24.3451,
    "lng": 124.1519,
    "precision": "facility",
    "category": "photobook-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "2つのファンのブログが一致（どちらも公式の動画が根拠）",
    "visit": "ok",
    "cautions": [
      "飲食店。営業時間・今の営業は要確認",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "yotsukaido-bunka-center",
    "name": "四街道市文化センター（大ホール）",
    "prefecture": "千葉県",
    "city": "四街道市",
    "address": "千葉県四街道市大日396",
    "lat": 35.6703,
    "lng": 140.166,
    "precision": "facility",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "はやぶさのブログと、ロケ地ブログ作者の X の投稿（mqa.jp が引用）の2系統が一致。森の場面は未特定。前回は『市の文化センターの説（C、未取得）』",
    "visit": "ok",
    "cautions": [
      "市の公共ホール。ホールの中は催しの来場時のみ。ロビー・外観は開館時間内",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "florist-fujimi",
    "name": "フローリスト富士美（花店）",
    "prefecture": "東京都",
    "city": "大田区",
    "address": "東京都大田区久が原3-36-4",
    "lat": 35.5802,
    "lng": 139.6866,
    "precision": "facility",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ2件が一致。同じ MV の明神湯（既存）から近い",
    "visit": "ok",
    "cautions": [
      "営業中の個人商店。買い物の客として。店の前で長く撮影しない・道をふさがない",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "spbs-honten",
    "name": "SHIBUYA PUBLISHING & BOOKSELLERS（SPBS 本店）",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": "東京都渋谷区神山町17-3 テラス神山1F",
    "lat": 35.6641,
    "lng": 139.6933,
    "precision": "facility",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ2件が別々に一致（看板・店構え）",
    "visit": "ok",
    "cautions": [
      "営業中の書店。店内の撮影は店員に確認。営業日・時間は公式で確認",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "ladybugs-flower-shop",
    "name": "LadyBugs（レディーバグス・花店）",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": "東京都渋谷区神山町7-9",
    "lat": 35.6642,
    "lng": 139.6937,
    "precision": "facility",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ2件が一致",
    "visit": "ok",
    "cautions": [
      "営業中の花店。客として。今の営業は要確認",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "hachiman-bashi-yoyogi",
    "name": "八幡橋（代々木八幡駅そば・小田急線をまたぐ橋）",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": "東京都渋谷区代々木5-6",
    "lat": 35.6702,
    "lng": 139.6895,
    "precision": "facility",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ2件が一致",
    "visit": "ok",
    "cautions": [
      "公道の橋。歩行者・車の通行の妨げにならないように",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "miraikan-taimei",
    "name": "みらい館大明（豊島区・旧大明小学校の施設）",
    "prefecture": "東京都",
    "city": "豊島区",
    "address": "東京都豊島区池袋3-30-8",
    "lat": 35.7355,
    "lng": 139.7049,
    "precision": "facility",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ2件が一致（屋上の形）",
    "visit": "ok",
    "cautions": [
      "区の生涯学習・地域の施設（廃校の活用）。利用者以外の立ち入り・撮影は施設の決まりに従う。学校ではないが元校舎のため、外から見るのが基本",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "kissa-kishido-yotsuya",
    "name": "喫茶 騎士道（四谷）",
    "prefecture": "東京都",
    "city": "新宿区",
    "address": "東京都新宿区四谷4-28-20",
    "lat": 35.6879,
    "lng": 139.7152,
    "precision": "facility",
    "category": "photobook-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ2件が一致（大場花菜のソロ企画『レトロな純喫茶にて』）。今の営業は要確認",
    "visit": "ok",
    "cautions": [
      "喫茶店。営業は要確認",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "bar-tambi-ebisu",
    "name": "BAR TAMBI（恵比寿）",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": "東京都渋谷区東3-25-8",
    "lat": 35.6487,
    "lng": 139.71,
    "precision": "facility",
    "category": "photobook-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ2件が一致（大谷映美里のソロ企画『大人の嗜みはBARから』）。今の営業は要確認",
    "visit": "ok",
    "cautions": [
      "酒場。20歳未満は入れない。営業は要確認",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "shibuya-bowling",
    "name": "シブヤボウリング",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": "東京都渋谷区渋谷1-14-14 B1",
    "lat": 35.66,
    "lng": 139.7027,
    "precision": "facility",
    "category": "shooting-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログが特典映像の画面と施設を照合（1件）。公式の YouTube EDIT あり",
    "visit": "ok",
    "cautions": [
      "営業中のボウリング場",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "tokyo-heliport",
    "name": "東京ヘリポート",
    "prefecture": "東京都",
    "city": "江東区",
    "address": "東京都江東区新木場4-7-25",
    "lat": 35.636,
    "lng": 139.8384,
    "precision": "facility",
    "category": "shooting-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログが特典映像の画面と施設を照合（1件）。公式の YouTube EDIT あり",
    "visit": "ok",
    "cautions": [
      "遊覧飛行は運航会社の予約制。ヘリポートの敷地は利用者以外入れない所あり",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "symphony-cruise-hinode",
    "name": "シンフォニークルーズ（日の出桟橋）",
    "prefecture": "東京都",
    "city": "港区",
    "address": "東京都港区海岸2-7-104",
    "lat": 35.6489,
    "lng": 139.7596,
    "precision": "facility",
    "category": "shooting-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログが特典映像の画面と施設を照合（1件）。公式の YouTube EDIT あり",
    "visit": "ok",
    "cautions": [
      "乗船は予約・有料",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "sapporo-jogai-ichiba",
    "name": "札幌場外市場",
    "prefecture": "北海道",
    "city": "札幌市中央区",
    "address": "北海道札幌市中央区北11条西21丁目",
    "lat": 43.0709,
    "lng": 141.321,
    "precision": "facility",
    "category": "shooting-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件が特典映像の画面と店・施設を照合",
    "visit": "ok",
    "cautions": [
      "市場。店ごとに営業時間が違う",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「13th 特典 イコラブ社員旅行 in 北海道」",
        "url": "https://miruwz7.blog.jp/archives/25196601.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "sapporo-hitsujigaoka",
    "name": "さっぽろ羊ヶ丘展望台",
    "prefecture": "北海道",
    "city": "札幌市豊平区",
    "address": "北海道札幌市豊平区羊ケ丘1",
    "lat": 42.9964,
    "lng": 141.395,
    "precision": "facility",
    "category": "shooting-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件が特典映像の画面と店・施設を照合",
    "visit": "ok",
    "cautions": [
      "有料の観光施設",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「13th 特典 イコラブ社員旅行 in 北海道」",
        "url": "https://miruwz7.blog.jp/archives/25196601.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "fushimi-inari-sapporo",
    "name": "伏見稲荷神社（札幌）",
    "prefecture": "北海道",
    "city": "札幌市中央区",
    "address": "北海道札幌市中央区伏見2-2-17",
    "lat": 43.0373,
    "lng": 141.3249,
    "precision": "facility",
    "category": "shooting-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件が特典映像の画面と店・施設を照合",
    "visit": "ok",
    "cautions": [
      "神社。参拝のマナーを守る",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「13th 特典 イコラブ社員旅行 in 北海道」",
        "url": "https://miruwz7.blog.jp/archives/25196601.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "shiroi-koibito-park",
    "name": "白い恋人パーク",
    "prefecture": "北海道",
    "city": "札幌市西区",
    "address": "北海道札幌市西区宮の沢2条2丁目11-36",
    "lat": 43.0881,
    "lng": 141.2713,
    "precision": "facility",
    "category": "shooting-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件が特典映像の画面と店・施設を照合",
    "visit": "ok",
    "cautions": [
      "一部有料。体験は予約制あり",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「13th 特典 イコラブ社員旅行 in 北海道」",
        "url": "https://miruwz7.blog.jp/archives/25196601.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "okami-soup-sapporo",
    "name": "狼スープ（スープカレー店）",
    "prefecture": "北海道",
    "city": "札幌市中央区",
    "address": "北海道札幌市中央区南11条西1丁目5-1",
    "lat": 43.0464,
    "lng": 141.3569,
    "precision": "facility",
    "category": "shooting-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件が特典映像の画面と店・施設を照合",
    "visit": "ok",
    "cautions": [
      "飲食店。営業は要確認",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「13th 特典 イコラブ社員旅行 in 北海道」",
        "url": "https://miruwz7.blog.jp/archives/25196601.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "rojiura-cafe-sapporo",
    "name": "ROJIURA Café",
    "prefecture": "北海道",
    "city": "札幌市中央区",
    "address": "北海道札幌市中央区南6条西3丁目",
    "lat": 43.0535,
    "lng": 141.3548,
    "precision": "facility",
    "category": "shooting-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件が特典映像の画面と店・施設を照合",
    "visit": "ok",
    "cautions": [
      "飲食店。営業は要確認",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「13th 特典 イコラブ社員旅行 in 北海道」",
        "url": "https://miruwz7.blog.jp/archives/25196601.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "kawagoe-kanetsuki-dori",
    "name": "鐘つき通り（時の鐘・川越）",
    "prefecture": "埼玉県",
    "city": "川越市",
    "address": null,
    "lat": 35.9231,
    "lng": 139.4826,
    "precision": "facility",
    "category": "shooting-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件が特典映像の画面と照合",
    "visit": "ok",
    "cautions": [
      "観光地の通り。歩行者・車に注意",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「17th 特典 イコラブ社員旅行 in 埼玉」",
        "url": "https://miruwz7.blog.jp/archives/25196885.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "kawagoe-kashiya-yokocho",
    "name": "菓子屋横丁（川越）",
    "prefecture": "埼玉県",
    "city": "川越市",
    "address": "埼玉県川越市元町2丁目",
    "lat": 35.9241,
    "lng": 139.4809,
    "precision": "facility",
    "category": "shooting-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件が特典映像の画面と照合",
    "visit": "ok",
    "cautions": [
      "観光地。店ごとに営業時間が違う",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「17th 特典 イコラブ社員旅行 in 埼玉」",
        "url": "https://miruwz7.blog.jp/archives/25196885.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "rika-wafuku-kawagoe",
    "name": "梨花和服 川越店（着物レンタル）",
    "prefecture": "埼玉県",
    "city": "川越市",
    "address": "埼玉県川越市新富町1-3-5",
    "lat": 35.916,
    "lng": 139.4829,
    "precision": "facility",
    "category": "shooting-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件が特典映像の画面と照合",
    "visit": "ok",
    "cautions": [
      "着物レンタル店。予約制",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「17th 特典 イコラブ社員旅行 in 埼玉」",
        "url": "https://miruwz7.blog.jp/archives/25196885.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "seibuen-yuenchi",
    "name": "西武園ゆうえんち",
    "prefecture": "埼玉県",
    "city": "所沢市",
    "address": "埼玉県所沢市山口2964",
    "lat": 35.7688,
    "lng": 139.4415,
    "precision": "facility",
    "category": "sightseeing",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件が特典映像の画面と照合",
    "visit": "ok",
    "cautions": [
      "入園は有料。営業日は公式で確認",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「17th 特典 イコラブ社員旅行 in 埼玉」",
        "url": "https://miruwz7.blog.jp/archives/25196885.html",
        "kind": "fan-blog"
      },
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
    "lastChecked": "2026-12-26",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "funasei-kitashinagawa",
    "name": "屋形船・クルーザー 船清（北品川）",
    "prefecture": "東京都",
    "city": "品川区",
    "address": "東京都品川区北品川1-16-8",
    "lat": 35.624,
    "lng": 139.7437,
    "precision": "facility",
    "category": "shooting-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件",
    "visit": "ok",
    "cautions": [
      "乗船は予約制・有料",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「14th 特典 納涼・屋形船party編、流しそうめん編」",
        "url": "https://miruwz7.blog.jp/archives/25196608.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "watashi-no-inaka-yato-kobo",
    "name": "わたしの田舎 谷当工房（里山あそび）",
    "prefecture": "千葉県",
    "city": "千葉市若葉区",
    "address": "千葉県千葉市若葉区谷当町70",
    "lat": 35.6418,
    "lng": 140.2208,
    "precision": "facility",
    "category": "shooting-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件",
    "visit": "ok",
    "cautions": [
      "体験施設。予約制（要確認）",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「14th 特典 納涼・屋形船party編、流しそうめん編」",
        "url": "https://miruwz7.blog.jp/archives/25196608.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "matayoshi-coffee-farm",
    "name": "又吉コーヒー園（ヤンバルンチャー 東村店）",
    "prefecture": "沖縄県",
    "city": "国頭郡東村",
    "address": "沖縄県国頭郡東村慶佐次718-28",
    "lat": 26.6034,
    "lng": 128.1446,
    "precision": "facility",
    "category": "shooting-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ2件が一致",
    "visit": "ok",
    "cautions": [
      "体験は予約・有料",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "senrigan-komaba",
    "name": "千里眼（ラーメン・駒場）",
    "prefecture": "東京都",
    "city": "目黒区",
    "address": "東京都目黒区駒場4-6-8",
    "lat": 35.6631,
    "lng": 139.6767,
    "precision": "facility",
    "category": "youtube-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "動画の題名に店名（店舗は駒場の1か所）。ファンのブログが住所を添える",
    "visit": "ok",
    "cautions": [
      "行列のできる店。並び方は店の決まりに従う",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "poppoya-suidobashi",
    "name": "らーめん ぽっぽっ屋 水道橋店",
    "prefecture": "東京都",
    "city": "千代田区",
    "address": "東京都千代田区神田三崎町2-21-11",
    "lat": 35.7016,
    "lng": 139.7536,
    "precision": "facility",
    "category": "youtube-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "題名に店名。複数店舗のうち水道橋店とするのはファンのブログ1件",
    "visit": "ok",
    "cautions": [
      "飲食店",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「愛してやまないみりにゃの推し麺【ぽっぽっ屋】」",
        "url": "https://miruwz7.blog.jp/archives/29017970.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "misokin-ikebukuro",
    "name": "みそきん 池袋店",
    "prefecture": "東京都",
    "city": "豊島区",
    "address": "東京都豊島区西池袋5-1-3",
    "lat": 35.7317,
    "lng": 139.7066,
    "precision": "facility",
    "category": "youtube-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "題名に『みそきん』。店舗の特定はファン（独立は1件）",
    "visit": "ok",
    "cautions": [
      "予約制（公式で確認）",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "shiba-park",
    "name": "芝公園（東京クリスマスマーケットの会場）",
    "prefecture": "東京都",
    "city": "港区",
    "address": "東京都港区芝公園3-2",
    "lat": 35.661,
    "lng": 139.75,
    "precision": "facility",
    "category": "youtube-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュール（schedule/detail/10905）に、会場「東京クリスマスマーケット 2025 in 芝公園（御成門駅前広場）」と出演（大谷映美里、2025-12-05）。座標は国土地理院の住所検索（東京都港区芝公園三丁目2番）。大谷映美里の YouTube の動画（クリスマスマーケットの過ごし方）の撮影場所を芝公園とするのは、今もファンのブログ1件（推定）",
    "visit": "ok",
    "cautions": [
      "都立公園。マーケットは冬の期間だけ（年により会場が変わる）",
      "2025年のオープニングセレモニーの会場は公式に確認済み。YouTube の動画（クリスマスマーケットの過ごし方）の撮影場所は、ファンの調査による推定です",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/10905：東京クリスマスマーケット 2025 in 芝公園〈御成門駅前広場〉）",
        "url": "https://equal-love.jp/schedule/detail/10905",
        "kind": "official"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？「みりにゃ流かわいいクリスマスマーケットの過ごし方」",
        "url": "https://miruwz7.blog.jp/archives/29130076.html",
        "kind": "fan-blog"
      },
      {
        "label": "国土地理院 住所検索（東京都港区芝公園三丁目2）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E6%B8%AF%E5%8C%BA%E8%8A%9D%E5%85%AC%E5%9C%92%E4%B8%89%E4%B8%81%E7%9B%AE2",
        "kind": "other"
      }
    ],
    "lastChecked": "2026-12-28",
    "confirmScope": "held-at",
    "addedOn": "2026-12-07",
    "addedIn": "v440",
    "secondaryScopes": [
      "fan-estimate"
    ]
  },
  {
    "spotId": "setapan-setagaya",
    "name": "せたパン 世田谷製パン",
    "prefecture": "東京都",
    "city": "世田谷区",
    "address": "東京都世田谷区太子堂1-4-32",
    "lat": 35.6464,
    "lng": 139.677,
    "precision": "facility",
    "category": "photobook-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのブログ1件が店名を特定、もう1件も世田谷の店舗と推測（方向は一致）",
    "visit": "ok",
    "cautions": [
      "営業中のパン店（撮影用に貸す店舗でもあるとみられる）。営業は要確認",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "murasaki-mura",
    "name": "体験王国むら咲むら（琉球武家屋敷 謝名亭）",
    "prefecture": "沖縄県",
    "city": "中頭郡読谷村",
    "address": "沖縄県中頭郡読谷村高志保1020-1",
    "lat": 26.407,
    "lng": 127.7195,
    "precision": "facility",
    "category": "photobook-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのブログ2件が同じ住所の施設を挙げる",
    "visit": "ok",
    "cautions": [
      "有料の体験型テーマパーク",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "mission-beach-onna",
    "name": "ミッションビーチ（恩納村）",
    "prefecture": "沖縄県",
    "city": "国頭郡恩納村",
    "address": "沖縄県国頭郡恩納村安富祖2005-1",
    "lat": 26.4977,
    "lng": 127.8908,
    "precision": "facility",
    "category": "photobook-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのブログ2件が一致",
    "visit": "ok",
    "cautions": [
      "有料のビーチ（入場料・営業期間は要確認）",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "sakuta-beach",
    "name": "作田海水浴場（九十九里）",
    "prefecture": "千葉県",
    "city": "山武郡九十九里町",
    "address": null,
    "lat": 35.5533,
    "lng": 140.4499,
    "precision": "facility",
    "category": "photobook-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "同じ海岸が週プレのグラビア（2017）・『僕のヒロイン』MV（2022）・『あの子コンプレックス』ジャケット写真で、別々のファンの調査に出る。近くのハウススタジオを使う撮影の定番の浜",
    "visit": "ok",
    "cautions": [
      "海水浴場（期間外は監視員なし）。ハウススタジオ（私有地）には入らない",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "cafe-shozo-kuroiso",
    "name": "1988 CAFE SHOZO（黒磯本店）",
    "prefecture": "栃木県",
    "city": "那須塩原市",
    "address": "栃木県那須塩原市高砂町6-6",
    "lat": 36.9721,
    "lng": 140.0508,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の動画・告知で作品や出演は確かめられますが、場所の名前は公式に出ていません。",
    "visit": "ok",
    "cautions": [
      "カフェ。混雑時は待ち",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "good-news-neighbors",
    "name": "GOOD NEWS NEIGHBORS（バターのいとこ）",
    "prefecture": "栃木県",
    "city": "那須郡那須町",
    "address": "栃木県那須郡那須町高久乙24-1",
    "lat": 37.0294,
    "lng": 140.0273,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "県の公式 X が『バターのいとこ』を出し、ファンのブログが GOOD NEWS NEIGHBORS を挙げる。前回は見送り",
    "visit": "ok",
    "cautions": [
      "店舗の集まった敷地。営業は要確認",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "mashiko-tsukamoto",
    "name": "益子焼つかもと",
    "prefecture": "栃木県",
    "city": "芳賀郡益子町",
    "address": "栃木県芳賀郡益子町益子4264-4",
    "lat": 36.464,
    "lng": 140.1188,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "本人の X（ロクロ体験）と公式の放送回。体験の場所をつかもととするのはファンのブログ1件",
    "visit": "ok",
    "cautions": [
      "陶芸体験は予約・有料",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "michinoeki-takanezawa",
    "name": "道の駅 たかねざわ 元気あっぷむら（直売所・高根沢ジェラート）",
    "prefecture": "栃木県",
    "city": "塩谷郡高根沢町",
    "address": "栃木県塩谷郡高根沢町上柏崎588-1",
    "lat": 36.6325,
    "lng": 140.0533,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのブログが県の公式 X（白米・米粉パン・米粉ジェラート）を引き、道の駅の店を挙げる",
    "visit": "ok",
    "cautions": [
      "道の駅（公共）",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「【とちブラ 2024 #29】とちぎの星」",
        "url": "https://miruwz7.blog.jp/archives/26313571.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "nasu-fishland",
    "name": "那須フィッシュランド",
    "prefecture": "栃木県",
    "city": "那須塩原市",
    "address": "栃木県那須塩原市板室46",
    "lat": 37.1012,
    "lng": 139.9264,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "メンバー本人の公式の発信に、場所の名前があります。",
    "visit": "ok",
    "cautions": [
      "釣り堀・食事処。営業期間は要確認",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？「【とちブラ 2025 #30】とちぎの自然と暮らし」",
        "url": "https://miruwz7.blog.jp/archives/28871678.html",
        "kind": "fan-blog"
      },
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
    "lastChecked": "2026-12-07",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "izu-panorama-park",
    "name": "伊豆パノラマパーク（伊豆の国パノラマパーク）",
    "prefecture": "静岡県",
    "city": "伊豆の国市",
    "address": "静岡県伊豆の国市長岡260-1",
    "lat": 35.0267,
    "lng": 138.9276,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "番組の公式紹介（どの編に誰が出たか・何をしたか）と、放送の紹介情報（価格.com）の店・施設名が合う（前編）。価格.com のページが今は開けないので推定にした",
    "visit": "ok",
    "cautions": [
      "ロープウェイは有料",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "leisure-center-yanagawa-shuzenji",
    "name": "レジャーセンター柳川（修善寺）",
    "prefecture": "静岡県",
    "city": "伊豆市",
    "address": "静岡県伊豆市修善寺3459-1",
    "lat": 34.967,
    "lng": 138.93,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "番組の公式紹介（どの編に誰が出たか・何をしたか）と、放送の紹介情報（価格.com）の店・施設名が合う（中編）。価格.com のページが今は開けないので推定にした",
    "visit": "ok",
    "cautions": [
      "射的などの遊技場。営業は要確認",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "naminoue-gu",
    "name": "波上宮",
    "prefecture": "沖縄県",
    "city": "那覇市",
    "address": "沖縄県那覇市若狭1-25-11",
    "lat": 26.2201,
    "lng": 127.6716,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に神社の名前。ファンのブログも同じ",
    "visit": "ok",
    "cautions": [
      "神社。参拝のマナーを守る",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
      },
      {
        "label": "音楽ナタリー「＝LOVE『アナザースカイ』で沖縄へ」",
        "url": "https://natalie.mu/music/news/668129",
        "kind": "press"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "nosoko-dake",
    "name": "野底岳（野底マーペー）",
    "prefecture": "沖縄県",
    "city": "石垣市",
    "address": null,
    "lat": 24.4946,
    "lng": 124.2396,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に山の名前。ファンのブログ2件も同じ",
    "visit": "ok",
    "cautions": [
      "登山道（往復1時間ほど・足元が悪い）。天候・装備に注意",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
      },
      {
        "label": "音楽ナタリー「＝LOVE『アナザースカイ』で沖縄へ」",
        "url": "https://natalie.mu/music/news/668129",
        "kind": "press"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "hamburg-to-hambagu-shibuya",
    "name": "ハンバーグとはんばーぐ（渋谷）",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": "東京都渋谷区渋谷1-24-7 渋谷宮下パークビル 1F",
    "lat": 35.6603,
    "lng": 139.702,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に店名。ファンのブログも同じ",
    "visit": "ok",
    "cautions": [
      "人気店で行列あり。今の営業は要確認",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "entsuji-zaka",
    "name": "円通寺坂",
    "prefecture": "東京都",
    "city": "港区",
    "address": null,
    "lat": 35.6862,
    "lng": 139.723,
    "precision": "facility",
    "category": "photobook-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "独立したファン2人（ロケ地ブログ・note の訪問記）が同じ四谷三丁目〜赤坂の坂を挙げる。特徴のあるポールとカーブの形が一致すると書いている",
    "visit": "ok",
    "cautions": [
      "一般の公道（坂道）。住宅街なので静かに。車に注意",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "motosuka-beach",
    "name": "本須賀海水浴場",
    "prefecture": "千葉県",
    "city": "山武市",
    "address": null,
    "lat": 35.5534,
    "lng": 140.467,
    "precision": "facility",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件が画面と浜を照らし合わせる。検索結果ではほかのファンのブログも九十九里の海辺のハウススタジオ付近と書く（同じ地域。URL は未確認）",
    "visit": "ok",
    "cautions": [
      "夏は海水浴場。駐車場あり",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "country-lake-systems",
    "name": "カントリーレイクシステムズ（河口湖のカヌー・アウトドア体験）",
    "prefecture": "山梨県",
    "city": "南都留郡富士河口湖町",
    "address": "山梨県南都留郡富士河口湖町大石2954-1",
    "lat": 35.5231,
    "lng": 138.7512,
    "precision": "facility",
    "category": "shooting-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件",
    "visit": "ok",
    "cautions": [
      "体験は予約制",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（19th 特典映像 最強ペア決定戦 in 河口湖）",
        "url": "https://miruwz7.blog.jp/archives/28648460.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "houtou-kenkyujo",
    "name": "ほうとう研究所 ほうとう体験教室",
    "prefecture": "山梨県",
    "city": "南都留郡富士河口湖町",
    "address": "山梨県南都留郡富士河口湖町船津3487-15",
    "lat": 35.4992,
    "lng": 138.7662,
    "precision": "facility",
    "category": "shooting-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件",
    "visit": "ok",
    "cautions": [
      "体験は予約制の可能性",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（19th 特典映像 最強ペア決定戦 in 河口湖）",
        "url": "https://miruwz7.blog.jp/archives/28648460.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "tobu-world-square",
    "name": "東武ワールドスクウェア",
    "prefecture": "栃木県",
    "city": "日光市",
    "address": "栃木県日光市鬼怒川温泉大原209-1",
    "lat": 36.8089,
    "lng": 139.7105,
    "precision": "facility",
    "category": "shooting-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログが予告編（冒頭7分の公開分）の画面と照らし合わせる",
    "visit": "ok",
    "cautions": [
      "有料のテーマパーク",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（7th 特典映像 社員旅行2020 in 雪山）",
        "url": "https://miruwz7.blog.jp/archives/25196513.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "nikko-yumoto-ski",
    "name": "日光湯元温泉スキー場",
    "prefecture": "栃木県",
    "city": "日光市",
    "address": null,
    "lat": 36.8126,
    "lng": 139.4204,
    "precision": "facility",
    "category": "shooting-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログが予告編の画面と照らし合わせる",
    "visit": "ok",
    "cautions": [
      "冬季営業のスキー場（今の営業は要確認）",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（7th 特典映像 社員旅行2020 in 雪山）",
        "url": "https://miruwz7.blog.jp/archives/25196513.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "hasedera-kamakura",
    "name": "長谷寺（鎌倉）",
    "prefecture": "神奈川県",
    "city": "鎌倉市",
    "address": "神奈川県鎌倉市長谷3丁目11-2",
    "lat": 35.3126,
    "lng": 139.5339,
    "precision": "facility",
    "category": "shooting-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件",
    "visit": "ok",
    "cautions": [
      "有料（拝観料）",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（5th 特典映像 社員旅行2019 三浦半島・鎌倉）",
        "url": "https://miruwz7.blog.jp/archives/25196506.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "kuzuharaoka-jinja",
    "name": "葛原岡神社",
    "prefecture": "神奈川県",
    "city": "鎌倉市",
    "address": "神奈川県鎌倉市梶原5丁目9-1",
    "lat": 35.3269,
    "lng": 139.5433,
    "precision": "facility",
    "category": "shooting-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件",
    "visit": "ok",
    "cautions": [
      "神社（ハイキングコースの途中）",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（5th 特典映像 社員旅行2019 三浦半島・鎌倉）",
        "url": "https://miruwz7.blog.jp/archives/25196506.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "hongakuji-ebisudo",
    "name": "本覚寺 夷堂",
    "prefecture": "神奈川県",
    "city": "鎌倉市",
    "address": "神奈川県鎌倉市小町1丁目12-7",
    "lat": 35.3176,
    "lng": 139.553,
    "precision": "facility",
    "category": "shooting-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件",
    "visit": "ok",
    "cautions": [
      "寺",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（5th 特典映像 社員旅行2019 三浦半島・鎌倉）",
        "url": "https://miruwz7.blog.jp/archives/25196506.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "shirakobato-suijo-park",
    "name": "しらこばと水上公園",
    "prefecture": "埼玉県",
    "city": "越谷市",
    "address": "埼玉県越谷市小曽川985",
    "lat": 35.9137,
    "lng": 139.751,
    "precision": "facility",
    "category": "shooting-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（ダイジェストの画面と公園を照らし合わせ）",
    "visit": "ok",
    "cautions": [
      "県営公園（プールは夏だけ有料。公園部分は通年）",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（10th 特典映像 社員研修 鬼ごっこ）",
        "url": "https://miruwz7.blog.jp/archives/25196534.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "arc-de-triomphe-paris",
    "name": "エトワール凱旋門（パリ）",
    "prefecture": null,
    "city": "パリ",
    "address": null,
    "lat": 48.8737,
    "lng": 2.2962,
    "precision": "facility",
    "category": "shooting-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "visit": "ok",
    "cautions": [
      "海外。屋上は有料",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（4th 特典映像 おフランス旅行記）",
        "url": "https://miruwz7.blog.jp/archives/25196416.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "localName": "Arc de Triomphe de l'Étoile",
    "country": "FR",
    "countryName": "フランス",
    "placeLevel": "facility",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "himaneki-hiroba-ondo",
    "name": "日招き広場（坪井コミュニティ広場・音戸）",
    "prefecture": "広島県",
    "city": "呉市",
    "address": "広島県呉市音戸町坪井1丁目11",
    "lat": 34.199,
    "lng": 132.5363,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "visit": "ok",
    "cautions": [
      "音戸の瀬戸の公園",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #2 呉・江田島編）",
        "url": "https://miruwz7.blog.jp/archives/28117066.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "iruka-kaigan-etajima",
    "name": "入鹿海岸（江田島）",
    "prefecture": "広島県",
    "city": "江田島市",
    "address": null,
    "lat": 34.2321,
    "lng": 132.3951,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "visit": "ok",
    "cautions": [
      "自然の海岸。座標は大字の代表点（要確認）",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #2 呉・江田島編）",
        "url": "https://miruwz7.blog.jp/archives/28117066.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "minatomachi-coffee-kure",
    "name": "港町珈琲店（呉）",
    "prefecture": "広島県",
    "city": "呉市",
    "address": "広島県呉市昭和町6-17",
    "lat": 34.226,
    "lng": 132.5499,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "visit": "ok",
    "cautions": [
      "飲食店",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #2 呉・江田島編）",
        "url": "https://miruwz7.blog.jp/archives/28117066.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "ujina-hatoba-park",
    "name": "宇品波止場公園",
    "prefecture": "広島県",
    "city": "広島市南区",
    "address": "広島県広島市南区宇品海岸3丁目12",
    "lat": 34.3537,
    "lng": 132.4658,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "visit": "ok",
    "cautions": [
      "公園",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "motoujina-park",
    "name": "元宇品公園",
    "prefecture": "広島県",
    "city": "広島市南区",
    "address": "広島県広島市南区元宇品町17",
    "lat": 34.3451,
    "lng": 132.4605,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "visit": "ok",
    "cautions": [
      "公園（瀬戸内海国立公園）",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "miyuki-sabo-ujina",
    "name": "ミユキ茶房（宇品）",
    "prefecture": "広島県",
    "city": "広島市南区",
    "address": "広島県広島市南区宇品御幸5丁目12-4",
    "lat": 34.357,
    "lng": 132.4619,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "visit": "ok",
    "cautions": [
      "飲食店",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "ozekiyama-park-miyoshi",
    "name": "尾関山公園（三次）",
    "prefecture": "広島県",
    "city": "三次市",
    "address": null,
    "lat": 34.8193,
    "lng": 132.8504,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "visit": "ok",
    "cautions": [
      "公園。座標は町の代表点（要確認）",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "mochinoeki-miyoshi",
    "name": "もちのえき（三次）",
    "prefecture": "広島県",
    "city": "三次市",
    "address": "広島県三次市三次町1582",
    "lat": 34.8148,
    "lng": 132.8464,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "visit": "ok",
    "cautions": [
      "店",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "senkoji-peak-onomichi",
    "name": "千光寺頂上展望台 PEAK（尾道）",
    "prefecture": "広島県",
    "city": "尾道市",
    "address": "広島県尾道市東土堂町20-2",
    "lat": 34.4124,
    "lng": 133.1962,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件。プレスリリースの「高台からの絶景」「新たな絶景スポット」とも合う（PEAK は 2022 年に新しくなった展望台）",
    "visit": "ok",
    "cautions": [
      "無料の展望台",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "onomichi-hondori",
    "name": "尾道本通り商店街",
    "prefecture": "広島県",
    "city": "尾道市",
    "address": "広島県尾道市土堂2丁目",
    "lat": 34.4096,
    "lng": 133.2021,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件。プレスリリースの「名物商店街」と合う",
    "visit": "ok",
    "cautions": [
      "商店街",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "jikoji-ishidan-onomichi",
    "name": "持光寺への石段（尾道）",
    "prefecture": "広島県",
    "city": "尾道市",
    "address": "広島県尾道市西土堂町10",
    "lat": 34.4068,
    "lng": 133.1967,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "visit": "ok",
    "cautions": [
      "寺の参道。住宅に近いので静かに",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "andu-onomichi",
    "name": "&U（尾道のカフェ）",
    "prefecture": "広島県",
    "city": "尾道市",
    "address": "広島県尾道市土堂2丁目6-25",
    "lat": 34.4079,
    "lng": 133.201,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "visit": "ok",
    "cautions": [
      "飲食店",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "hattendo-village",
    "name": "八天堂ビレッジ（空の駅 オーチャード）",
    "prefecture": "広島県",
    "city": "三原市",
    "address": "広島県三原市本郷町善入寺用倉山10064-190",
    "lat": 34.4369,
    "lng": 132.9091,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "visit": "ok",
    "cautions": [
      "観光施設（カフェ・売店）。座標は大字の代表点（要確認）",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "buttsuji-mihara",
    "name": "佛通寺（三原）",
    "prefecture": "広島県",
    "city": "三原市",
    "address": "広島県三原市高坂町許山22",
    "lat": 34.4552,
    "lng": 133.0306,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "visit": "ok",
    "cautions": [
      "寺（紅葉の名所）",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "oshima-jinja-mihara",
    "name": "大島神社（三原）",
    "prefecture": "広島県",
    "city": "三原市",
    "address": "広島県三原市本町3-6-12",
    "lat": 34.4034,
    "lng": 133.0796,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "visit": "ok",
    "cautions": [
      "神社",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "sunami-kaihin-park",
    "name": "三原市すなみ海浜公園",
    "prefecture": "広島県",
    "city": "三原市",
    "address": "広島県三原市須波西1-7-1",
    "lat": 34.3473,
    "lng": 133.0797,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "visit": "ok",
    "cautions": [
      "海浜公園",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "fudekageyama-observatory",
    "name": "筆影山展望台（三原）",
    "prefecture": "広島県",
    "city": "三原市",
    "address": null,
    "lat": 34.3789,
    "lng": 133.0818,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "visit": "ok",
    "cautions": [
      "展望台（山道）。座標は町の代表点（要確認）",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "aioi-bashi-hiroshima",
    "name": "相生橋（広島市）",
    "prefecture": "広島県",
    "city": "広島市中区",
    "address": "広島県広島市中区基町22",
    "lat": 34.4013,
    "lng": 132.4522,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "visit": "ok",
    "cautions": [
      "原爆ドームの近くの橋",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #7 広島市編）",
        "url": "https://miruwz7.blog.jp/archives/28117107.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "ujina-bashi",
    "name": "宇品橋（広島市）",
    "prefecture": "広島県",
    "city": "広島市南区",
    "address": "広島県広島市南区宇品西2丁目",
    "lat": 34.3653,
    "lng": 132.4583,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "visit": "ok",
    "cautions": [
      "橋",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #7 広島市編）",
        "url": "https://miruwz7.blog.jp/archives/28117107.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "archive-coffee-roasters",
    "name": "ARCHIVE COFFEE ROASTERS（段原）",
    "prefecture": "広島県",
    "city": "広島市南区",
    "address": "広島県広島市南区段原南2丁目2-16",
    "lat": 34.3862,
    "lng": 132.478,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "visit": "ok",
    "cautions": [
      "飲食店",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #7 広島市編）",
        "url": "https://miruwz7.blog.jp/archives/28117107.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "irifuneyama-park",
    "name": "入船山公園（呉）",
    "prefecture": "広島県",
    "city": "呉市",
    "address": "広島県呉市幸町5",
    "lat": 34.2392,
    "lng": 132.5625,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "visit": "ok",
    "cautions": [
      "公園（入船山記念館の隣）",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #8 呉市編）",
        "url": "https://miruwz7.blog.jp/archives/28117268.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "rekishi-no-mieru-oka",
    "name": "歴史の見える丘（呉）",
    "prefecture": "広島県",
    "city": "呉市",
    "address": "広島県呉市宮原5丁目1",
    "lat": 34.2327,
    "lng": 132.5615,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "visit": "ok",
    "cautions": [
      "展望の公園",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #8 呉市編）",
        "url": "https://miruwz7.blog.jp/archives/28117268.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "rengatei-kure",
    "name": "広島流お好み焼 れんが亭 3丁目花見橋店（呉）",
    "prefecture": "広島県",
    "city": "呉市",
    "address": "広島県呉市中通3丁目6-21",
    "lat": 34.2456,
    "lng": 132.5655,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "visit": "ok",
    "cautions": [
      "飲食店",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #8 呉市編）",
        "url": "https://miruwz7.blog.jp/archives/28117268.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "hiroshima-letter-monument",
    "name": "「HIROSHIMA」文字モニュメント（広島駅南口）",
    "prefecture": "広島県",
    "city": "広島市南区",
    "address": "広島県広島市南区猿猴橋町4-22",
    "lat": 34.3949,
    "lng": 132.4755,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "visit": "ok",
    "cautions": [
      "広場のモニュメント",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #9 広島市編）",
        "url": "https://miruwz7.blog.jp/archives/28117354.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "hashimotocho-itsukushima-jinja",
    "name": "橋本町厳島神社（広島市）",
    "prefecture": "広島県",
    "city": "広島市中区",
    "address": "広島県広島市中区橋本町8-4",
    "lat": 34.3939,
    "lng": 132.4693,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "visit": "ok",
    "cautions": [
      "神社",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #9 広島市編）",
        "url": "https://miruwz7.blog.jp/archives/28117354.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "kyobashigawa-promenade",
    "name": "京橋川遊歩道（広島市）",
    "prefecture": "広島県",
    "city": "広島市中区",
    "address": "広島県広島市中区銀山町17",
    "lat": 34.3913,
    "lng": 132.469,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "visit": "ok",
    "cautions": [
      "川沿いの遊歩道",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #9 広島市編）",
        "url": "https://miruwz7.blog.jp/archives/28117354.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "tea-garden-pulpul",
    "name": "Tea Garden Pul-Pul（広島市）",
    "prefecture": "広島県",
    "city": "広島市中区",
    "address": "広島県広島市中区橋本町11",
    "lat": 34.3936,
    "lng": 132.4693,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "visit": "ok",
    "cautions": [
      "飲食店",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #9 広島市編）",
        "url": "https://miruwz7.blog.jp/archives/28117354.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "neutralworks-hibiya",
    "name": "NEUTRALWORKS. HIBIYA（東京ミッドタウン日比谷 3F）",
    "prefecture": "東京都",
    "city": "千代田区",
    "address": "東京都千代田区有楽町1丁目1-2",
    "lat": 35.6741,
    "lng": 139.7596,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "visit": "ok",
    "cautions": [
      "店（ランニング用の施設を併設）",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #10 宮島編・東京編）",
        "url": "https://miruwz7.blog.jp/archives/29430798.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "asushoku-kanda",
    "name": "明日につなげる定食屋 アスショク（神田錦町）",
    "prefecture": "東京都",
    "city": "千代田区",
    "address": "東京都千代田区神田錦町3丁目21",
    "lat": 35.6915,
    "lng": 139.7617,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（番組の画面と照らし合わせ）。番組の公式の告知は場所の名前を出していない",
    "visit": "ok",
    "cautions": [
      "飲食店",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV #10 宮島編・東京編）",
        "url": "https://miruwz7.blog.jp/archives/29430798.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "futaba-super-zero-mill",
    "name": "フタバスーパーゼロミル（エアーかおる双葉丸）",
    "prefecture": "福島県",
    "city": "双葉郡双葉町",
    "address": "福島県双葉郡双葉町中野舘ノ内1-1",
    "lat": 37.4555,
    "lng": 141.0209,
    "precision": "facility",
    "category": "youtube-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "復興庁のイベントレポートが動画の訪問先として名前を挙げる（公式）",
    "visit": "ok",
    "cautions": [
      "工場見学・ショップ・カフェ（10:00〜18:00、月曜休みとの紹介あり。要確認）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "yumoto-station-iwaki",
    "name": "湯本駅（JR常磐線）",
    "prefecture": "福島県",
    "city": "いわき市",
    "address": null,
    "lat": 37.0085,
    "lng": 140.8475,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件",
    "visit": "ok",
    "cautions": [
      "駅（いわき湯本温泉の玄関口）",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "playful-fishing-haneda",
    "name": "PLAYFUL FISHING（羽田の釣り船）",
    "prefecture": "東京都",
    "city": "大田区",
    "address": "東京都大田区羽田旭町11-1",
    "lat": 35.5518,
    "lng": 139.7526,
    "precision": "facility",
    "category": "youtube-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "同じブログが別の2本の釣りの動画で同じ釣り船を挙げる（独立は1）",
    "visit": "ok",
    "cautions": [
      "釣り船（予約制）。乗り場の周りは見られる",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "kamakura-komachi-dori",
    "name": "鎌倉 小町通り（食べ歩き）",
    "prefecture": "神奈川県",
    "city": "鎌倉市",
    "address": "神奈川県鎌倉市小町2丁目・雪ノ下1丁目",
    "lat": 35.3213,
    "lng": 139.5519,
    "precision": "facility",
    "category": "youtube-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（動画の画面と照らし合わせ）。前の調査は公式の説明欄だけを見たため、説明欄に店名のない回は登録していなかった",
    "visit": "ok",
    "cautions": [
      "商店街。混雑に注意",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（鎌倉旅#1）",
        "url": "https://miruwz7.blog.jp/archives/25160344.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "tokyo-station-marunouchi-plaza",
    "name": "東京駅丸の内駅前広場",
    "prefecture": "東京都",
    "city": "千代田区",
    "address": "東京都千代田区丸の内1丁目9",
    "lat": 35.6813,
    "lng": 139.7672,
    "precision": "facility",
    "category": "youtube-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（動画の画面と照らし合わせ）。前の調査は公式の説明欄だけを見たため、説明欄に店名のない回は登録していなかった",
    "visit": "ok",
    "cautions": [
      "駅前広場",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（瀧脇笙古フルマラソン）",
        "url": "https://miruwz7.blog.jp/archives/25160152.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "tamagawa-daishibashi-ryokuchi",
    "name": "多摩川大師橋緑地（サイクリングロード）",
    "prefecture": "東京都",
    "city": "大田区",
    "address": "東京都大田区本羽田1丁目31",
    "lat": 35.5455,
    "lng": 139.7275,
    "precision": "facility",
    "category": "youtube-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（動画の画面と照らし合わせ）。前の調査は公式の説明欄だけを見たため、説明欄に店名のない回は登録していなかった",
    "visit": "ok",
    "cautions": [
      "河川敷の緑地",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（瀧脇笙古フルマラソン）",
        "url": "https://miruwz7.blog.jp/archives/25160152.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "jingu-gaien-nanshiki-fountain",
    "name": "明治神宮外苑 軟式球場の噴水前",
    "prefecture": "東京都",
    "city": "新宿区",
    "address": "東京都新宿区霞ヶ丘町2",
    "lat": 35.6767,
    "lng": 139.7185,
    "precision": "facility",
    "category": "youtube-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（動画の画面と照らし合わせ）。前の調査は公式の説明欄だけを見たため、説明欄に店名のない回は登録していなかった",
    "visit": "ok",
    "cautions": [
      "外苑の園地（再開発中のため様子が変わっている可能性）",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（瀧脇笙古フルマラソン）",
        "url": "https://miruwz7.blog.jp/archives/25160152.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "tokyo-torch-park",
    "name": "TOKYO TORCH Park（錦鯉の池）",
    "prefecture": "東京都",
    "city": "千代田区",
    "address": "東京都千代田区大手町2丁目6-4",
    "lat": 35.6849,
    "lng": 139.7695,
    "precision": "facility",
    "category": "youtube-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（動画の画面と照らし合わせ）。前の調査は公式の説明欄だけを見たため、説明欄に店名のない回は登録していなかった",
    "visit": "ok",
    "cautions": [
      "公開空地の公園",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（しょこりさんぽ 東京散歩）",
        "url": "https://miruwz7.blog.jp/archives/29975984.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "shinminato-kittokito",
    "name": "新湊きっときと市場",
    "prefecture": "富山県",
    "city": "射水市",
    "address": "富山県射水市海王町1",
    "lat": 36.7808,
    "lng": 137.1059,
    "precision": "facility",
    "category": "youtube-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（動画の画面と照らし合わせ）。前の調査は公式の説明欄だけを見たため、説明欄に店名のない回は登録していなかった",
    "visit": "ok",
    "cautions": [
      "市場・飲食店",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（富山 蟹旅行）",
        "url": "https://miruwz7.blog.jp/archives/31172423.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "hanayoriuo-toyama",
    "name": "富山海鮮居酒屋 花より魚",
    "prefecture": "富山県",
    "city": "富山市",
    "address": "富山県富山市新富町2丁目1-4",
    "lat": 36.699,
    "lng": 137.2106,
    "precision": "facility",
    "category": "youtube-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（動画の画面と照らし合わせ）。前の調査は公式の説明欄だけを見たため、説明欄に店名のない回は登録していなかった",
    "visit": "ok",
    "cautions": [
      "居酒屋",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（富山 蟹旅行）",
        "url": "https://miruwz7.blog.jp/archives/31172423.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "katsuissen-norbesa",
    "name": "回転すし 活一鮮（札幌 ノルベサ）",
    "prefecture": "北海道",
    "city": "札幌市中央区",
    "address": "北海道札幌市中央区南3条西5丁目1-1",
    "lat": 43.0561,
    "lng": 141.3508,
    "precision": "facility",
    "category": "youtube-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（動画の画面と照らし合わせ）。前の調査は公式の説明欄だけを見たため、説明欄に店名のない回は登録していなかった",
    "visit": "ok",
    "cautions": [
      "回転寿司",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（寝起きお寿司デート in北海道）",
        "url": "https://miruwz7.blog.jp/archives/25164479.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "fuchu-ichigogari",
    "name": "府中いちご狩り園",
    "prefecture": "東京都",
    "city": "府中市",
    "address": "東京都府中市美好町3丁目16-2",
    "lat": 35.6708,
    "lng": 139.4649,
    "precision": "facility",
    "category": "youtube-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（動画の画面と照らし合わせ）。前の調査は公式の説明欄だけを見たため、説明欄に店名のない回は登録していなかった",
    "visit": "ok",
    "cautions": [
      "季節営業のいちご狩り（予約・時期を要確認）",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（あんまいでいちごを狩る）",
        "url": "https://miruwz7.blog.jp/archives/25164678.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "yakiniku-tetsu-ikebukuro",
    "name": "焼肉 哲 TETSU 池袋店",
    "prefecture": "東京都",
    "city": "豊島区",
    "address": "東京都豊島区南池袋2丁目12-5",
    "lat": 35.726,
    "lng": 139.7134,
    "precision": "facility",
    "category": "youtube-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（動画の画面と照らし合わせ）。前の調査は公式の説明欄だけを見たため、説明欄に店名のない回は登録していなかった",
    "visit": "ok",
    "cautions": [
      "焼肉店",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（焼肉デート）",
        "url": "https://miruwz7.blog.jp/archives/25161562.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "kurosawa-gakki-ikebukuro",
    "name": "クロサワ楽器 池袋店 エレキ本館",
    "prefecture": "東京都",
    "city": "豊島区",
    "address": "東京都豊島区南池袋1丁目25-11 B1",
    "lat": 35.7285,
    "lng": 139.7133,
    "precision": "facility",
    "category": "youtube-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件（動画の画面と照らし合わせ）。前の調査は公式の説明欄だけを見たため、説明欄に店名のない回は登録していなかった",
    "visit": "ok",
    "cautions": [
      "楽器店",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（野口衣織がベースを初披露するまで）",
        "url": "https://miruwz7.blog.jp/archives/25803099.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "minowa-hodokyo",
    "name": "三ノ輪交差点の歩道橋",
    "prefecture": "東京都",
    "city": "台東区",
    "address": "東京都台東区根岸5丁目18",
    "lat": 35.7287,
    "lng": 139.7904,
    "precision": "facility",
    "category": "photobook-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件。誌面のどのページかは書いていない",
    "visit": "ok",
    "cautions": [
      "歩道橋（交通量が多い。立ち止まりに注意）",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（BUBKA 2023年3月号）",
        "url": "https://miruwz7.blog.jp/archives/27941536.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "shinsen-station-front",
    "name": "神泉駅前",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": "東京都渋谷区神泉町4",
    "lat": 35.6575,
    "lng": 139.6935,
    "precision": "facility",
    "category": "photobook-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件。誌面のどのページかは書いていない",
    "visit": "ok",
    "cautions": [
      "駅前",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（BUBKA 2022年1月号増刊）",
        "url": "https://miruwz7.blog.jp/archives/27941270.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "higashigoken-park",
    "name": "東五軒公園",
    "prefecture": "東京都",
    "city": "新宿区",
    "address": "東京都新宿区東五軒町3-8",
    "lat": 35.7063,
    "lng": 139.7388,
    "precision": "facility",
    "category": "photobook-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件。どちらのメンバーのカットかは書いていない",
    "visit": "ok",
    "cautions": [
      "小さな区立公園",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（BUBKA 2021年1月号）",
        "url": "https://miruwz7.blog.jp/archives/27940942.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "momozonogawa-ryokudo",
    "name": "桃園川緑道（中野）",
    "prefecture": "東京都",
    "city": "中野区",
    "address": "東京都中野区中央2丁目19",
    "lat": 35.7008,
    "lng": 139.6825,
    "precision": "facility",
    "category": "photobook-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログ1件。誌面のどのページかは書いていない",
    "visit": "ok",
    "cautions": [
      "住宅街の緑道。静かに",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（BRODY 2024年10月号増刊）",
        "url": "https://miruwz7.blog.jp/archives/27942316.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "hisui-kaigan",
    "name": "えちご押上ひすい海岸駅・ヒスイ海岸",
    "prefecture": "新潟県",
    "city": "糸魚川市",
    "address": null,
    "lat": 37.046,
    "lng": 137.876,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "番組公式 X が路線と出演者を示す。店・場所の名前は放送内容のまとめサイト1件",
    "visit": "ok",
    "cautions": [
      "海岸（波に注意）。座標は駅の近くの代表点",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "日本テレビ「ヒルナンデス！」番組公式ページ（放送内容）",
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
    "lastChecked": "2026-12-07",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "geo-pal-itoigawa",
    "name": "ジオステーション ジオパル（糸魚川駅）",
    "prefecture": "新潟県",
    "city": "糸魚川市",
    "address": "新潟県糸魚川市大町1丁目7-47",
    "lat": 37.0427,
    "lng": 137.8614,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "番組公式 X が路線と出演者を示す。店・場所の名前は放送内容のまとめサイト1件",
    "visit": "ok",
    "cautions": [
      "駅の中の展示施設（無料）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "日本テレビ「ヒルナンデス！」番組公式ページ（放送内容）",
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
    "lastChecked": "2026-12-07",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "kurohime-food-store",
    "name": "くろひめフードストア（糸魚川）",
    "prefecture": "新潟県",
    "city": "糸魚川市",
    "address": "新潟県糸魚川市大町1丁目4-23",
    "lat": 37.0445,
    "lng": 137.8607,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "番組公式 X が路線と出演者を示す。店・場所の名前は放送内容のまとめサイト1件",
    "visit": "ok",
    "cautions": [
      "店",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "日本テレビ「ヒルナンデス！」番組公式ページ（放送内容）",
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
    "lastChecked": "2026-12-07",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "oshokujidokoro-ose",
    "name": "お食事処 大瀬（糸魚川）",
    "prefecture": "新潟県",
    "city": "糸魚川市",
    "address": "新潟県糸魚川市南押上1丁目4-10",
    "lat": 37.0478,
    "lng": 137.8785,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "番組公式 X が路線と出演者を示す。店・場所の名前は放送内容のまとめサイト1件",
    "visit": "ok",
    "cautions": [
      "飲食店",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "日本テレビ「ヒルナンデス！」番組公式ページ（放送内容）",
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
    "lastChecked": "2026-12-07",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "nou-beach",
    "name": "能生海水浴場",
    "prefecture": "新潟県",
    "city": "糸魚川市",
    "address": null,
    "lat": 37.1018,
    "lng": 137.9881,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "番組公式 X が路線と出演者を示す。店・場所の名前は放送内容のまとめサイト1件",
    "visit": "ok",
    "cautions": [
      "海水浴場（夏）。座標は大字の代表点",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "日本テレビ「ヒルナンデス！」番組公式ページ（放送内容）",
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
    "lastChecked": "2026-12-07",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "marine-dream-nou",
    "name": "道の駅 マリンドリーム能生",
    "prefecture": "新潟県",
    "city": "糸魚川市",
    "address": "新潟県糸魚川市能生小泊3596-2",
    "lat": 37.1142,
    "lng": 138.0043,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "番組公式 X が路線と出演者を示す。店・場所の名前は放送内容のまとめサイト1件",
    "visit": "ok",
    "cautions": [
      "道の駅（カニ屋横丁）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "日本テレビ「ヒルナンデス！」番組公式ページ（放送内容）",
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
    "lastChecked": "2026-12-07",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "okakin-kashiten",
    "name": "岡金菓子店（名立）",
    "prefecture": "新潟県",
    "city": "上越市名立区",
    "address": "新潟県上越市名立区名立大町92",
    "lat": 37.1448,
    "lng": 138.0804,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "番組公式 X が路線と出演者を示す。店・場所の名前は放送内容のまとめサイト1件",
    "visit": "ok",
    "cautions": [
      "店。座標は地区の代表点",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "日本テレビ「ヒルナンデス！」番組公式ページ（放送内容）",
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
    "lastChecked": "2026-12-07",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "tanaka-shuzo-tanihama",
    "name": "田中酒造（谷浜）",
    "prefecture": "新潟県",
    "city": "上越市",
    "address": "新潟県上越市長浜129-1",
    "lat": 37.1538,
    "lng": 138.1683,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "番組公式 X が路線と出演者を示す。店・場所の名前は放送内容のまとめサイト1件",
    "visit": "ok",
    "cautions": [
      "酒蔵（見学・売店の時間は要確認）。座標は地区の代表点",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "日本テレビ「ヒルナンデス！」番組公式ページ（放送内容）",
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
    "lastChecked": "2026-12-07",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "gunchan-naoetsu",
    "name": "軍ちゃん 直江津店",
    "prefecture": "新潟県",
    "city": "上越市",
    "address": "新潟県上越市西本町1丁目14-2",
    "lat": 37.1723,
    "lng": 138.2418,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "番組公式 X が路線と出演者を示す。店・場所の名前は放送内容のまとめサイト1件",
    "visit": "ok",
    "cautions": [
      "飲食店",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "日本テレビ「ヒルナンデス！」番組公式ページ（放送内容）",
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
    "lastChecked": "2026-12-07",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "chiba-monorail-chiba-station",
    "name": "千葉都市モノレール 千葉駅",
    "prefecture": "千葉県",
    "city": "千葉市中央区",
    "address": "千葉県千葉市中央区新千葉1-1-1",
    "lat": 35.613,
    "lng": 140.1141,
    "precision": "facility",
    "category": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS が集合場所として駅名を明示した公式イベント（貸切列車）。駅は誰でも使える。走行区間は特定しないので駅だけ",
    "visit": "ok",
    "cautions": [
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "held-at",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "lalaport-toyosu",
    "name": "アーバンドック ららぽーと豊洲（シーサイドデッキ メインステージ）",
    "prefecture": "東京都",
    "city": "江東区",
    "address": "東京都江東区豊洲2-4-9",
    "lat": 35.6563,
    "lng": 139.7929,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS に会場名・住所・メンバーが明示された発売記念イベント。施設は営業中",
    "visit": "ok",
    "cautions": [
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "held-at",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "hankyu-nishinomiya-gardens",
    "name": "阪急西宮ガーデンズ（4F スカイガーデン 木の葉のステージ）",
    "prefecture": "兵庫県",
    "city": "西宮市",
    "address": "兵庫県西宮市高松町14番2号",
    "lat": 34.7439,
    "lng": 135.3603,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS に会場とメンバーが明示。施設は営業中（ステージの今の名前は未確認なので施設単位）",
    "visit": "ok",
    "cautions": [
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "held-at",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "coach-and-four-wakabadai",
    "name": "コーチャンフォー若葉台店",
    "prefecture": "東京都",
    "city": "稲城市",
    "address": "東京都稲城市若葉台二丁目9-2",
    "lat": 35.6234,
    "lng": 139.4738,
    "precision": "facility",
    "category": "shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS 3件で会場とメンバーが明示された発売記念イベント（3回）。店は営業中",
    "visit": "ok",
    "cautions": [
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "held-at",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "coach-and-four-asahikawa",
    "name": "コーチャンフォー旭川店（北彩都あさひかわ）",
    "prefecture": "北海道",
    "city": "旭川市",
    "address": "北海道旭川市宮前一条二丁目4-1",
    "lat": 43.7595,
    "lng": 142.3674,
    "precision": "facility",
    "category": "shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS に会場とメンバーが明示。店は営業中",
    "visit": "ok",
    "cautions": [
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "held-at",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "hmv-books-hakata",
    "name": "HMV&BOOKS HAKATA（博多マルイ 6F）",
    "prefecture": "福岡県",
    "city": "福岡市博多区",
    "address": "福岡県福岡市博多区博多駅中央街9-1 博多マルイ6F",
    "lat": 33.5888,
    "lng": 130.4194,
    "precision": "facility",
    "category": "shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせ・スケジュールに、会場として名前があります。",
    "visit": "ok",
    "cautions": [
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "held-at",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "oita-shukusai-hiroba",
    "name": "祝祭の広場（トヨタカローラ大分 祝祭の広場）",
    "prefecture": "大分県",
    "city": "大分市",
    "address": "大分県大分市府内町1丁目1-1",
    "lat": 33.235,
    "lng": 131.6075,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせ・スケジュールに、会場として名前があります。",
    "visit": "ok",
    "cautions": [
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "held-at",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "aruaru-city",
    "name": "あるあるCity（7F ホール、旧ホログラムシアター）",
    "prefecture": "福岡県",
    "city": "北九州市小倉北区",
    "address": "福岡県北九州市小倉北区浅野2丁目14番5号",
    "lat": 33.8887,
    "lng": 130.8836,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS 2件で会場名・住所が明示された単独ミニライブ。建物は営業中。ホログラムシアターは2020年に『7F ホール』に改称（検索結果の要約）",
    "visit": "ok",
    "cautions": [
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "held-at",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "sunshine-sakae",
    "name": "サンシャインサカエ（B1F グランドキャニオン広場）",
    "prefecture": "愛知県",
    "city": "名古屋市中区",
    "address": "愛知県名古屋市中区錦3-24-4",
    "lat": 35.1697,
    "lng": 136.9061,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 NEWS に会場・メンバーが明示された無料イベント。施設の公式サイトは続いている（広場の今の名前は未確認）",
    "visit": "ok",
    "cautions": [
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "held-at",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "lumine-the-yoshimoto",
    "name": "ルミネtheよしもと",
    "prefecture": "東京都",
    "city": "新宿区",
    "address": "東京都新宿区新宿3-38-2 ルミネ新宿店2 7階",
    "lat": 35.6918,
    "lng": 139.7009,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式が会場名を明示した出演。劇場は一般に公開。座標は国土地理院の住所検索（新宿三丁目38番2号）",
    "visit": "ok",
    "cautions": [
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "held-at",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "lalaport-tokyo-bay",
    "name": "ららぽーとTOKYO-BAY・ららテラスTOKYO-BAY",
    "prefecture": "千葉県",
    "city": "船橋市",
    "address": "千葉県船橋市浜町2-1-1",
    "lat": 35.6862,
    "lng": 139.9902,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式のコラボ企画で施設名が明示（隣の LaLa arena TOKYO-BAY は既存）。メンバーの来場は書かれていない。座標は国土地理院（浜町二丁目1番の代表点）",
    "visit": "ok",
    "cautions": [
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "featured",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "marmot-village-tokyo",
    "name": "マーモット村 東京（中野・野方の1号店。番組・本人の表記は「マーモット村 東京店」）",
    "prefecture": "東京都",
    "city": "中野区",
    "address": null,
    "lat": 35.7226,
    "lng": 139.6542,
    "precision": "facility",
    "category": "cafe",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "本人の公式Xが番組ロケの店名を明記。2025-11 時点で東京は中野店だけ（吉祥寺は 2026-08 開業）。座標は報道・じゃらん等の住所「中野区野方4-46-10」を国土地理院で引いた街区（公式ページに番地が無いので precision area・address は空）。予約制で動物がいる施設なので、予約が要る旨を表示するとよい",
    "visit": "ok",
    "cautions": [
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "sumida-sangyo-kaikan",
    "name": "すみだ産業会館 サンライズホール",
    "prefecture": "東京都",
    "city": "墨田区",
    "address": "東京都墨田区江東橋3丁目9番10号（丸井共同開発ビル8・9階）",
    "lat": 35.6954,
    "lng": 139.8137,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式のお知らせ・スケジュールに、会場として名前があります。",
    "visit": "ok",
    "cautions": [
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS 10266（2025）",
        "url": "https://equal-love.jp/news/detail/10266",
        "kind": "official"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "held-at",
    "addedOn": "2026-12-07",
    "addedIn": "v440"
  },
  {
    "spotId": "mashiko-kottomura",
    "name": "益子骨董村（益子笠間観光センター内）",
    "prefecture": "栃木県",
    "city": "芳賀郡益子町",
    "address": null,
    "lat": 36.4664,
    "lng": 140.1051,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の動画・告知で作品や出演は確かめられますが、場所の名前は公式に出ていません。",
    "visit": "ok",
    "cautions": [
      "観光センター内の骨董店（無料）。営業時間は要確認",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "moegi-jonaizaka",
    "name": "もえぎ城内坂店",
    "prefecture": "栃木県",
    "city": "芳賀郡益子町",
    "address": null,
    "lat": 36.4637,
    "lng": 140.1022,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の動画・告知で作品や出演は確かめられますが、場所の名前は公式に出ていません。",
    "visit": "ok",
    "cautions": [
      "器のギャラリー・店（無料）。木曜定休",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "cafe-novel-mashiko",
    "name": "Cafe Novel（益子）",
    "prefecture": "栃木県",
    "city": "芳賀郡益子町",
    "address": null,
    "lat": 36.4714,
    "lng": 140.1024,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の動画・告知で作品や出演は確かめられますが、場所の名前は公式に出ていません。",
    "visit": "ok",
    "cautions": [
      "カフェ（水・日休み）",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "unko-museum-tokyo",
    "name": "うんこミュージアム TOKYO（UNKO MUSEUM TOKYO）",
    "prefecture": "東京都",
    "city": "江東区",
    "address": null,
    "lat": 35.6251,
    "lng": 139.7741,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査（2件）が、作品の場面・内容とこの場所を照らし合わせています。公式の動画・告知で作品や出演は確かめられますが、場所の名前は公式に出ていません。",
    "visit": "ok",
    "cautions": [
      "有料の施設（日時指定券）",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "asahiro-nou",
    "name": "あさひ楼（能生）",
    "prefecture": "新潟県",
    "city": "糸魚川市",
    "address": null,
    "lat": 37.1024,
    "lng": 137.9905,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の動画・告知で作品や出演は確かめられますが、場所の名前は公式に出ていません。",
    "visit": "ok",
    "cautions": [
      "ラーメン店（定休日は要確認）",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "naminoue-beach",
    "name": "波の上ビーチ",
    "prefecture": "沖縄県",
    "city": "那覇市",
    "address": null,
    "lat": 26.2211,
    "lng": 127.6721,
    "precision": "area",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "visit": "ok",
    "cautions": [
      "那覇市の海水浴場（遊泳期間・時間は市の案内に従う）",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
      },
      {
        "label": "座標・所在地の出典",
        "url": "https://www.wikidata.org/wiki/Q11555420",
        "kind": "map"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "gushichan-hama",
    "name": "ぐしちゃん浜（具志頭浜）",
    "prefecture": "沖縄県",
    "city": "島尻郡八重瀬町",
    "address": null,
    "lat": 26.1187,
    "lng": 127.7476,
    "precision": "area",
    "category": "photobook-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "visit": "ok",
    "cautions": [
      "自然の浜・無料。岩場と潮の満ち引きに注意",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "gatabaru-higata",
    "name": "潟原の干潟",
    "prefecture": "沖縄県",
    "city": "国頭郡宜野座村",
    "address": null,
    "lat": 26.505,
    "lng": 127.9917,
    "precision": "area",
    "category": "photobook-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "visit": "ok",
    "cautions": [
      "自然の干潟・無料（駐車場5台）。潮の時刻に注意",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "soriya-hatchobori",
    "name": "お好み焼き・鉄板焼き そり家",
    "prefecture": "広島県",
    "city": "広島市中区",
    "address": null,
    "lat": 34.3951,
    "lng": 132.4628,
    "precision": "facility",
    "category": "shooting-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "visit": "ok",
    "cautions": [
      "飲食店（日曜定休・昼夜営業）",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "buc-ees-texas-city",
    "name": "Buc-ee's テキサスシティ店",
    "localName": "Buc-ee's Texas City",
    "country": "US",
    "countryName": "アメリカ",
    "prefecture": null,
    "city": "テキサスシティ（テキサス州）",
    "address": null,
    "lat": 29.4285,
    "lng": -95.0632,
    "precision": "facility",
    "category": "shooting-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "visit": "ok",
    "cautions": [
      "24時間営業の売店・ガソリンスタンド（海外）",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
      },
      {
        "label": "座標・所在地の出典",
        "url": "https://nominatim.openstreetmap.org/",
        "kind": "map"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "placeLevel": "facility",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "modis-shibuya",
    "name": "プレミアムカラオケ モディス渋谷店（旧 パセラ グランデ渋谷店）",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": null,
    "lat": 35.6613,
    "lng": 139.7003,
    "precision": "facility",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "visit": "ok",
    "cautions": [
      "有料のカラオケ店（内装は撮影当時と違う可能性）",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "haneda-jinja",
    "name": "羽田神社",
    "prefecture": "東京都",
    "city": "大田区",
    "address": null,
    "lat": 35.547,
    "lng": 139.741,
    "precision": "facility",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "visit": "ok",
    "cautions": [
      "神社。参拝のマナーを守る",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（どこが好きか言って）（ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/22657005.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "etta-jazz-cafe",
    "name": "ETTA JAZZ CAFE",
    "prefecture": "広島県",
    "city": "江田島市",
    "address": null,
    "lat": 34.2334,
    "lng": 132.3938,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "visit": "ok",
    "cautions": [
      "飲食店・不定休（営業日は店の Facebook で確認）。現金のみ",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "kure-bijutsukan-dori",
    "name": "美術館通り（呉）",
    "prefecture": "広島県",
    "city": "呉市",
    "address": null,
    "lat": 34.2404,
    "lng": 132.5637,
    "precision": "area",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "visit": "ok",
    "cautions": [
      "歩道（自由に歩ける）",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（旅ランTV 呉編）（ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/28117268.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "shurijo-park",
    "name": "首里城公園",
    "prefecture": "沖縄県",
    "city": "那覇市",
    "address": null,
    "lat": 26.2174,
    "lng": 127.7191,
    "precision": "area",
    "category": "youtube-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の動画・告知で作品や出演は確かめられますが、場所の名前は公式に出ていません。",
    "visit": "ok",
    "cautions": [
      "無料区域と有料区域あり（正殿は復元工事中）",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
        "label": "座標・所在地の出典",
        "url": "https://nominatim.openstreetmap.org/",
        "kind": "map"
      },
      {
        "label": "てゆーか、ロケ地ってどこ？「アナザースカイ 2026年4月18日放送」（ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/29888149.html",
        "kind": "fan-blog"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "nexus-farm-okuma",
    "name": "ネクサスファームおおくま",
    "prefecture": "福島県",
    "city": "双葉郡大熊町",
    "address": "福島県双葉郡大熊町大字大川原字西平2127",
    "lat": 37.3939,
    "lng": 140.9565,
    "precision": "facility",
    "category": "youtube-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "施設・企業・主催者の公式の発表に、＝LOVE の企画・出演の場所として名前があります。",
    "visit": "ok",
    "cautions": [
      "いちごの直売は期間・曜日限定（冬〜春ごろ）。観光農園（いちご狩り）は行っていないとの情報あり。工場の中は予約制の視察のみ",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "mekiri-zaka",
    "name": "目切坂（中目黒・青葉台）",
    "prefecture": "東京都",
    "city": "目黒区",
    "address": null,
    "lat": 35.6473,
    "lng": 139.7003,
    "precision": "area",
    "category": "photobook-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "visit": "ok",
    "cautions": [
      "住宅街の坂道（公道）。静かに通行",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（blt graph.）（ファンの調査）",
        "url": "https://miruwz7.blog.jp/archives/27941617.html",
        "kind": "fan-blog"
      },
      {
        "label": "座標・所在地の出典",
        "url": "https://nominatim.openstreetmap.org/",
        "kind": "map"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "igarashi-river-shoei-bridge",
    "name": "五十嵐川の河川敷（昭栄大橋のそば）",
    "prefecture": "新潟県",
    "city": "三条市",
    "address": null,
    "lat": 37.6282,
    "lng": 138.9603,
    "precision": "area",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "visit": "ok",
    "cautions": [
      "河川敷（増水時は近づかない）",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
      },
      {
        "label": "座標・所在地の出典",
        "url": "https://nominatim.openstreetmap.org/",
        "kind": "map"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "ex-theater-roppongi",
    "name": "EX THEATER ROPPONGI",
    "prefecture": "東京都",
    "city": "港区",
    "address": "東京都港区西麻布1-2-9",
    "lat": 35.6614,
    "lng": 139.7271,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "施設・企業・主催者の公式の発表に、＝LOVE の企画・出演の場所として名前があります。",
    "visit": "ok",
    "cautions": [
      "ライブ会場（公演のある日だけ入場）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "held-at",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "tokyo-dream-park",
    "name": "TOKYO DREAM PARK（東京ドリームパーク・SGCホール有明）",
    "prefecture": "東京都",
    "city": "江東区",
    "address": "東京都江東区有明3丁目3番8号",
    "lat": 35.6301,
    "lng": 139.7878,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "visit": "ok",
    "cautions": [
      "テレビ朝日の複合施設（イベントは日によって有料）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-23",
    "confirmScope": "held-at",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "kenmin-kyosai-mirai-hall",
    "name": "県民共済みらいホール",
    "prefecture": "神奈川県",
    "city": "横浜市中区",
    "address": "神奈川県横浜市中区桜木町1-1-8-2 県民共済プラザビル1F",
    "lat": 35.4536,
    "lng": 139.6292,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "visit": "ok",
    "cautions": [
      "300席のホール（公演のある日だけ入場）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "held-at",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "fm-fukuoka-studio",
    "name": "FM FUKUOKA 本社1階 九州リースサービス Studio",
    "prefecture": "福岡県",
    "city": "福岡市中央区",
    "address": "福岡県福岡市中央区清川1-9-19 渡辺通南ビル1F",
    "lat": 33.5815,
    "lng": 130.4072,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "visit": "ok",
    "cautions": [
      "サテライトスタジオ（ガラス越しの観覧。土日祝は観覧ブースが閉まる日あり）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "held-at",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "maruya-shoten-nakaminato",
    "name": "からあげ専門店 マルヤ商店",
    "prefecture": "茨城県",
    "city": "ひたちなか市",
    "address": "茨城県ひたちなか市田中後40-8",
    "lat": 36.3478,
    "lng": 140.5805,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "visit": "ok",
    "cautions": [
      "からあげの店（10:30〜21:00）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "godaime-tsunezo",
    "name": "五代目常造（樫村水産 直売所）",
    "prefecture": "茨城県",
    "city": "ひたちなか市",
    "address": "茨城県ひたちなか市関戸8371",
    "lat": 36.3487,
    "lng": 140.5764,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "visit": "ok",
    "cautions": [
      "干物の直売所（水・日休み）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "nakaminato-osakana-ichiba",
    "name": "那珂湊おさかな市場",
    "prefecture": "茨城県",
    "city": "ひたちなか市",
    "address": "茨城県ひたちなか市湊本町19-8",
    "lat": 36.3396,
    "lng": 140.5946,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "visit": "ok",
    "cautions": [
      "市場（店ごとに営業時間が違う。駐車場は有料）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "yamasa-nakaminato",
    "name": "和風レストラン やまさ（那珂湊おさかな市場）",
    "prefecture": "茨城県",
    "city": "ひたちなか市",
    "address": "茨城県ひたちなか市湊本町21-13 ヤマサ水産本店2階",
    "lat": 36.3402,
    "lng": 140.5949,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "visit": "ok",
    "cautions": [
      "飲食店（水産会社の直営）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "ribisco-hitachinaka",
    "name": "リビスコ ひたちなか店",
    "prefecture": "茨城県",
    "city": "ひたちなか市",
    "address": "茨城県ひたちなか市湊中央2丁目1-24 中央町岡田ビル1階",
    "lat": 36.3435,
    "lng": 140.5898,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "visit": "ok",
    "cautions": [
      "ジェラートの店（定休日は資料で違う）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "kashikobo-sakaba",
    "name": "菓子工房SAKABA（阪場製菓）",
    "prefecture": "茨城県",
    "city": "ひたちなか市",
    "address": "茨城県ひたちなか市湊本町7-2",
    "lat": 36.3422,
    "lng": 140.5936,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "visit": "ok",
    "cautions": [
      "菓子店（水曜定休）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "ajirushi-hitachinaka",
    "name": "あ印（工場直売所）",
    "prefecture": "茨城県",
    "city": "ひたちなか市",
    "address": "茨城県ひたちなか市沢メキ1110-9",
    "lat": 36.3521,
    "lng": 140.6041,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "visit": "ok",
    "cautions": [
      "水産加工会社の工場直売所（10:00〜16:00・日祝休み）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "kantojo-hitachinaka",
    "name": "観濤所（かんとうじょ・市指定名勝）",
    "prefecture": "茨城県",
    "city": "ひたちなか市",
    "address": "茨城県ひたちなか市磯崎町3602",
    "lat": 36.3689,
    "lng": 140.6232,
    "precision": "area",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "visit": "ok",
    "cautions": [
      "海を見る景勝地（駐車場3台・見学自由）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "hoshiimo-jinja",
    "name": "ほしいも神社（堀出神社）",
    "prefecture": "茨城県",
    "city": "ひたちなか市",
    "address": "茨城県ひたちなか市阿字ケ浦町172-2",
    "lat": 36.3832,
    "lng": 140.6151,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "visit": "ok",
    "cautions": [
      "神社（参拝自由）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "cafe-kuil-ajigaura",
    "name": "cafe kuil（カフェ クイル）",
    "prefecture": "茨城県",
    "city": "ひたちなか市",
    "address": "茨城県ひたちなか市阿字ケ浦町172-2",
    "lat": 36.3832,
    "lng": 140.6151,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "visit": "ok",
    "cautions": [
      "カフェ（11:00〜15:30・不定休）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "ajigaura-onsen-nozomi",
    "name": "阿字ヶ浦温泉のぞみ",
    "prefecture": "茨城県",
    "city": "ひたちなか市",
    "address": "茨城県ひたちなか市阿字ヶ浦町3290",
    "lat": 36.3847,
    "lng": 140.6149,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "visit": "ok",
    "cautions": [
      "日帰り温泉（宿泊施設ではない。木曜定休・入館料あり）。番組は食事処のあんこう鍋を紹介",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "gettoku-hanten-itoigawa",
    "name": "月徳飯店",
    "prefecture": "新潟県",
    "city": "糸魚川市",
    "address": "新潟県糸魚川市大町2-5-18",
    "lat": 37.0459,
    "lng": 137.8613,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "visit": "ok",
    "cautions": [
      "中華料理店（糸魚川ブラック焼きそば）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "bentenwa-nou",
    "name": "弁天岩（能生）",
    "prefecture": "新潟県",
    "city": "糸魚川市",
    "address": null,
    "lat": 37.1092,
    "lng": 137.9927,
    "precision": "area",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "visit": "ok",
    "cautions": [
      "海岸の岩礁（曙橋を渡って見学自由・駐車場あり）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
      },
      {
        "label": "座標・所在地の出典",
        "url": "https://nominatim.openstreetmap.org/",
        "kind": "map"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "dining-cafe-r8-arimagawa",
    "name": "DINING CAFE R8（有間川駅内）",
    "prefecture": "新潟県",
    "city": "上越市",
    "address": "新潟県上越市有間川字平浜1075",
    "lat": 37.1636,
    "lng": 138.1379,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "visit": "ok",
    "cautions": [
      "駅舎の中のカフェ（営業日は店の Instagram で確認）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
        "label": "座標・所在地の出典",
        "url": "https://nominatim.openstreetmap.org/",
        "kind": "map"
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
    "lastChecked": "2026-12-07",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "expo-park-shimonohiroba",
    "name": "万博記念公園 下の広場",
    "prefecture": "大阪府",
    "city": "吹田市",
    "address": null,
    "lat": 34.8104,
    "lng": 135.5343,
    "precision": "area",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "visit": "ok",
    "cautions": [
      "公園は入園料が要る（自然文化園）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2018-07-31）",
        "url": "https://equal-love.jp/news/detail/850",
        "kind": "official"
      },
      {
        "label": "座標・所在地の出典",
        "url": "https://nominatim.openstreetmap.org/",
        "kind": "map"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "held-at",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "royal-garden-cafe-aoyama",
    "name": "ロイヤルガーデンカフェ青山（明治神宮外苑 いちょう並木の入口）",
    "prefecture": "東京都",
    "city": "港区",
    "address": null,
    "lat": 35.6732,
    "lng": 139.7198,
    "precision": "facility",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "visit": "ok",
    "cautions": [
      "営業中のカフェ（2026年12月の営業時間告知あり）。店内撮影は店の決まりに従う。",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "murakami-bokujo-chitose",
    "name": "むらかみ牧場",
    "prefecture": "北海道",
    "city": "恵庭市",
    "address": null,
    "lat": 42.878,
    "lng": 141.6114,
    "precision": "facility",
    "category": "youtube-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査（2件）が、作品の場面・内容とこの場所を照らし合わせています。公式の動画・告知で作品や出演は確かめられますが、場所の名前は公式に出ていません。",
    "visit": "ok",
    "cautions": [
      "観光牧場（体験は予約制）。12〜3月は冬季休業。",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "shin-miura-hakata",
    "name": "博多名物 水炊き 新三浦 博多本店",
    "prefecture": "福岡県",
    "city": "福岡市博多区",
    "address": null,
    "lat": 33.6053,
    "lng": 130.4074,
    "precision": "facility",
    "category": "youtube-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査（2件）が、作品の場面・内容とこの場所を照らし合わせています。公式の動画・告知で作品や出演は確かめられますが、場所の名前は公式に出ていません。",
    "visit": "ok",
    "cautions": [
      "営業中の老舗店（日曜定休・予約推奨）。",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "yasaka-jinja-kyoto",
    "name": "八坂神社（西楼門）",
    "prefecture": "京都府",
    "city": "京都市東山区",
    "address": null,
    "lat": 35.004,
    "lng": 135.7787,
    "precision": "facility",
    "category": "youtube-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の動画・告知で作品や出演は確かめられますが、場所の名前は公式に出ていません。",
    "visit": "ok",
    "cautions": [
      "境内は参拝自由・無料。",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "okabeya-kiyomizu",
    "name": "清水順正 おかべ家（名物ゆどうふ）",
    "prefecture": "京都府",
    "city": "京都市東山区",
    "address": null,
    "lat": 34.9957,
    "lng": 135.7811,
    "precision": "facility",
    "category": "youtube-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の動画・告知で作品や出演は確かめられますが、場所の名前は公式に出ていません。",
    "visit": "ok",
    "cautions": [
      "営業中（10:30〜16:00、休業日あり）。",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "hiroshima-yume-plaza",
    "name": "ひろしま夢ぷらざ（市町村情報センター）",
    "prefecture": "広島県",
    "city": "広島市中区",
    "address": null,
    "lat": 34.393,
    "lng": 132.4593,
    "precision": "facility",
    "category": "youtube-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の動画・告知で作品や出演は確かめられますが、場所の名前は公式に出ていません。",
    "visit": "ok",
    "cautions": [
      "営業中（10:00〜19:00、年末年始休み）。",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "sakura-terrace-ujiie",
    "name": "さくらテラス（氏家駅前 情報館・展示館）",
    "prefecture": "栃木県",
    "city": "さくら市",
    "address": null,
    "lat": 36.6827,
    "lng": 139.9568,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "visit": "ok",
    "cautions": [
      "駅前の観光案内施設（雛めぐりは毎年2〜3月）。",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "photomatic-shibuya-dogenzaka",
    "name": "Photomatic 渋谷道玄坂店",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": "東京都渋谷区道玄坂2-29-6",
    "lat": 35.6593,
    "lng": 139.6981,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "施設・企業・主催者の公式の発表に、＝LOVE の企画・出演の場所として名前があります。",
    "visit": "ok",
    "cautions": [
      "セルフ写真機の店。コラボと装飾は 2025-11-24 で終了（行く前に営業を確認）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVEとPhotomaticが三度目のコラボ！",
        "url": "https://www.photomatic.jp/news/1510/",
        "kind": "company"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "featured",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "tsubakiya-coffee-shinjuku-higashi",
    "name": "椿屋珈琲 新宿ひがし離れ",
    "prefecture": "東京都",
    "city": "新宿区",
    "address": null,
    "lat": 35.6929,
    "lng": 139.7023,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地の調査が、作品の場面・内容とこの場所を照らし合わせています。公式の発表はありません。",
    "visit": "ok",
    "cautions": [
      "営業中の喫茶店（深夜まで。日曜は23時まで）",
      "ファンの調査による推定です（公式の確認はありません）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "cool-japan-park-osaka-tt-hall",
    "name": "COOL JAPAN PARK OSAKA TTホール",
    "prefecture": "大阪府",
    "city": "大阪市中央区",
    "address": "大阪府大阪市中央区大阪城3-6",
    "lat": 34.6847,
    "lng": 135.5337,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "visit": "ok",
    "cautions": [
      "大阪城公園内の劇場。ホールの中は公演のときだけ（外観・公園は自由）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "held-at",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "design-hall-nagoya",
    "name": "デザインホール（ナディアパーク デザインセンタービル3F）",
    "prefecture": "愛知県",
    "city": "名古屋市中区",
    "address": "愛知県名古屋市中区栄3-18-1",
    "lat": 35.1658,
    "lng": 136.9049,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "visit": "ok",
    "cautions": [
      "ナディアパーク内の貸しホール。中は催しのときだけ（建物は出入り自由）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "held-at",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "manos-sangenjaya",
    "name": "創作カレー MANOS",
    "prefecture": "東京都",
    "city": "世田谷区",
    "address": "東京都世田谷区太子堂3-18-2 三茶ビル1F",
    "lat": 35.6483,
    "lng": 139.6686,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "visit": "ok",
    "cautions": [
      "営業中のカレー店（昼・夜。月曜休みの情報あり。行く前に確認）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "happy-end-beans-sangenjaya",
    "name": "HAPPY END BEANS COFFEE STAND（マンモスビル）",
    "prefecture": "東京都",
    "city": "世田谷区",
    "address": "東京都世田谷区太子堂5-17-17 マンモスビル1F",
    "lat": 35.6489,
    "lng": 139.6681,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "visit": "ok",
    "cautions": [
      "営業中のコーヒースタンド（月曜休み。夜は別のバー営業）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "mekarauroko-sangenjaya",
    "name": "魚と酒 めから鱗",
    "prefecture": "東京都",
    "city": "世田谷区",
    "address": "東京都世田谷区太子堂5-2-11",
    "lat": 35.6473,
    "lng": 139.6687,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "番組の公式ページ（放送内容）に、紹介した場所として名前があります。どの場面にどのメンバーが映ったかは番組の映像によります。",
    "visit": "ok",
    "cautions": [
      "営業中の居酒屋（夜のみ。未成年は飲酒不可）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "karasuma-hanto-shibafu",
    "name": "烏丸半島芝生広場（滋賀県立琵琶湖博物館 西隣の多目的広場）",
    "prefecture": "滋賀県",
    "city": "草津市",
    "address": null,
    "lat": 35.0626,
    "lng": 135.936,
    "precision": "area",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "visit": "ok",
    "cautions": [
      "ふだんは芝生の広場（出入り自由）。座標は琵琶湖博物館の住所（国土地理院）から西隣の広場の代表点として置いた概算",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "【出演情報】「イナズマロック フェス 2025」雷神STAGEに＝LOVEの出演が決定！",
        "url": "https://equal-love.jp/news/detail/10155",
        "kind": "official"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "held-at",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "yoani-live-station",
    "name": "代アニLIVEステーション（YOANI Live Station）",
    "prefecture": "東京都",
    "city": "新宿区",
    "address": "東京都新宿区大久保1-11-3 大東ビル B1F",
    "lat": 35.6984,
    "lng": 139.7039,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "visit": "ok",
    "cautions": [
      "営業中のライブハウス（公演のときだけ入場）。代々木アニメーション学院の運営だが校舎ではなく一般公演の会場",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "held-at",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "shinagawa-intercity-hall",
    "name": "品川インターシティホール",
    "prefecture": "東京都",
    "city": "港区",
    "address": "東京都港区港南2-15-4",
    "lat": 35.6263,
    "lng": 139.742,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "visit": "ok",
    "cautions": [
      "品川駅港南口のホール。中は催しのときだけ（外観・広場は自由）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "held-at",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "takeshiba-new-pier-hall",
    "name": "竹芝ニューピアホール",
    "prefecture": "東京都",
    "city": "港区",
    "address": "東京都港区海岸1-11-1 ニューピア竹芝ノースタワー",
    "lat": 35.6552,
    "lng": 139.7634,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "visit": "ok",
    "cautions": [
      "ホールの中は催しのときだけ",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "21stシングル発売記念スペシャルプレゼントのお知らせ",
        "url": "https://equal-love.jp/news/detail/11602",
        "kind": "official"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "held-at",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "yamano-hall",
    "name": "YAMANO HALL",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": "東京都渋谷区代々木1-53-1",
    "lat": 35.6846,
    "lng": 139.7002,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "visit": "ok",
    "cautions": [
      "代々木駅前のホール。中は催しのときだけ",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "held-at",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "hulic-hall-tokyo",
    "name": "ヒューリックホール東京（有楽町センタービル11F）",
    "prefecture": "東京都",
    "city": "千代田区",
    "address": "東京都千代田区有楽町2-5-1 有楽町センタービル11F",
    "lat": 35.6736,
    "lng": 139.7628,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "visit": "ok",
    "cautions": [
      "有楽町マリオン内のホール。中は公演のときだけ",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-07",
    "confirmScope": "held-at",
    "addedOn": "2026-12-07",
    "addedIn": "v441"
  },
  {
    "spotId": "dojima-river-forum",
    "name": "堂島リバーフォーラム",
    "prefecture": "大阪府",
    "city": "大阪市福島区",
    "address": "大阪府大阪市福島区福島1-1-17",
    "lat": 34.6936,
    "lng": 135.4892,
    "precision": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "visit": "ok",
    "closed": null,
    "lastChecked": "2026-12-07",
    "confirmScope": "held-at",
    "category": "event-venue",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "cautions": [
      "公演・催しのある日だけ入場できます（ない日は外観だけ）",
      "施設の決まり・係員の案内に従ってください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "sources": [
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
        "label": "Wikipedia「堂島リバーフォーラム」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E5%A0%82%E5%B3%B6%E3%83%AA%E3%83%90%E3%83%BC%E3%83%95%E3%82%A9%E3%83%BC%E3%83%A9%E3%83%A0",
        "kind": "other"
      }
    ],
    "addedOn": "2026-12-07",
    "addedIn": "v442"
  },
  {
    "spotId": "belluna-dome",
    "name": "ベルーナドーム（西武ドーム）",
    "prefecture": "埼玉県",
    "city": "所沢市",
    "address": "埼玉県所沢市上山口2135",
    "lat": 35.7686,
    "lng": 139.4206,
    "precision": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "visit": "ok",
    "closed": null,
    "lastChecked": "2026-12-07",
    "confirmScope": "held-at",
    "category": "live-venue",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールと主催者の発表に、会場として名前があります。",
    "cautions": [
      "試合・公演の日は周辺が大変混雑します",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください",
      "催しのない日は外観の見学にとどめてください"
    ],
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS「INKIGAYO LIVE in TOKYO」出演決定（2026-08-26）",
        "url": "https://equal-love.jp/news/detail/11885",
        "kind": "official"
      },
      {
        "label": "Wikipedia「ベルーナドーム」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E3%83%99%E3%83%AB%E3%83%BC%E3%83%8A%E3%83%89%E3%83%BC%E3%83%A0",
        "kind": "other"
      }
    ],
    "addedOn": "2026-12-07",
    "addedIn": "v442"
  },
  {
    "spotId": "noevir-stadium-kobe",
    "name": "ノエビアスタジアム神戸",
    "prefecture": "兵庫県",
    "city": "神戸市兵庫区",
    "address": "兵庫県神戸市兵庫区御崎町1-2-2",
    "lat": 34.6567,
    "lng": 135.169,
    "precision": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "visit": "ok",
    "closed": null,
    "lastChecked": "2026-12-07",
    "confirmScope": "held-at",
    "category": "live-venue",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "cautions": [
      "試合・公演の日は周辺が大変混雑します",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください",
      "催しのない日は外観の見学にとどめてください"
    ],
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS「EIGHT-JAM FES 2026」出演決定（2026-05-11）",
        "url": "https://equal-love.jp/news/detail/11432",
        "kind": "official"
      },
      {
        "label": "Wikipedia「ノエビアスタジアム神戸」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E3%83%8E%E3%82%A8%E3%83%93%E3%82%A2%E3%82%B9%E3%82%BF%E3%82%B8%E3%82%A2%E3%83%A0%E7%A5%9E%E6%88%B8",
        "kind": "other"
      }
    ],
    "addedOn": "2026-12-07",
    "addedIn": "v442"
  },
  {
    "spotId": "glion-arena-kobe",
    "name": "GLION ARENA KOBE（ジーライオンアリーナ神戸）",
    "prefecture": "兵庫県",
    "city": "神戸市中央区",
    "address": "兵庫県神戸市中央区新港町2-1",
    "lat": 34.6808,
    "lng": 135.196,
    "precision": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "visit": "ok",
    "closed": null,
    "lastChecked": "2026-12-07",
    "confirmScope": "held-at",
    "category": "live-venue",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "cautions": [
      "公演・催しのある日だけ入場できます（ない日は外観だけ）",
      "施設の決まり・係員の案内に従ってください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS「音道楽LIVE2026～初夏の宴～」出演決定（2026-04-13）",
        "url": "https://equal-love.jp/news/detail/11383",
        "kind": "official"
      },
      {
        "label": "Wikipedia「GLION ARENA KOBE」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/GLION%20ARENA%20KOBE",
        "kind": "other"
      }
    ],
    "addedOn": "2026-12-07",
    "addedIn": "v442"
  },
  {
    "spotId": "kyocera-dome-osaka",
    "name": "京セラドーム大阪",
    "prefecture": "大阪府",
    "city": "大阪市西区",
    "address": "大阪府大阪市西区千代崎3-中2-1",
    "lat": 34.6694,
    "lng": 135.4762,
    "precision": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "visit": "ok",
    "closed": null,
    "lastChecked": "2026-12-07",
    "confirmScope": "held-at",
    "category": "live-venue",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "cautions": [
      "試合・公演の日は周辺が大変混雑します",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください",
      "催しのない日は外観の見学にとどめてください"
    ],
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE（KANSAI COLLECTION 2025 SPRING & SUMMER）",
        "url": "https://equal-love.jp/schedule/detail/9396",
        "kind": "official"
      },
      {
        "label": "Wikipedia「京セラドーム大阪」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E4%BA%AC%E3%82%BB%E3%83%A9%E3%83%89%E3%83%BC%E3%83%A0%E5%A4%A7%E9%98%AA",
        "kind": "other"
      }
    ],
    "addedOn": "2026-12-07",
    "addedIn": "v442"
  },
  {
    "spotId": "iwate-apio",
    "name": "ツガワ未来館アピオ（岩手産業文化センター）",
    "prefecture": "岩手県",
    "city": "滝沢市",
    "address": "岩手県滝沢市砂込389-20",
    "lat": 39.8092,
    "lng": 141.1319,
    "precision": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "visit": "ok",
    "closed": null,
    "lastChecked": "2026-12-07",
    "confirmScope": "held-at",
    "category": "event-venue",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールと主催者の発表に、会場として名前があります。",
    "cautions": [
      "フェスのステージは開催期間だけの野外特設会場です",
      "催しのない日は施設の決まりに従い、外から見るだけにしてください"
    ],
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS「CHAGU CHAGU ROCK FESTIVAL 2025」出演決定",
        "url": "https://equal-love.jp/news/detail/9712",
        "kind": "official"
      },
      {
        "label": "Wikipedia「岩手産業文化センター」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E5%B2%A9%E6%89%8B%E7%94%A3%E6%A5%AD%E6%96%87%E5%8C%96%E3%82%BB%E3%83%B3%E3%82%BF%E3%83%BC",
        "kind": "other"
      }
    ],
    "addedOn": "2026-12-07",
    "addedIn": "v442"
  },
  {
    "spotId": "shinjuku-wald-9",
    "name": "新宿バルト9（新宿三丁目イーストビル）",
    "prefecture": "東京都",
    "city": "新宿区",
    "address": "東京都新宿区新宿3-1-26 新宿三丁目イーストビル13F",
    "lat": 35.6903,
    "lng": 139.7059,
    "precision": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "visit": "ok",
    "closed": null,
    "lastChecked": "2026-12-07",
    "confirmScope": "held-at",
    "category": "event-venue",
    "evidence": "映画の公式サイトに、初日舞台挨拶の会場として名前があります。",
    "cautions": [
      "映画館です。ロビー・館内は施設の決まりに従ってください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "sources": [
      {
        "label": "映画『＝LOVE 7th ANNIVERSARY PREMIUM CONCERT THE MOVIE』公式サイト（EVENT）",
        "url": "https://equal-love-movie2025.jp/event01.html",
        "kind": "official"
      },
      {
        "label": "Wikipedia「新宿バルト9」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E6%96%B0%E5%AE%BF%E3%83%90%E3%83%AB%E3%83%889",
        "kind": "other"
      }
    ],
    "addedOn": "2026-12-07",
    "addedIn": "v442"
  },
  {
    "spotId": "hbg-hall-hiroshima",
    "name": "広島文化学園HBGホール（広島市文化交流会館）",
    "prefecture": "広島県",
    "city": "広島市中区",
    "address": "広島県広島市中区加古町3-3",
    "lat": 34.3895,
    "lng": 132.4489,
    "precision": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "visit": "ok",
    "closed": null,
    "lastChecked": "2026-12-07",
    "confirmScope": "held-at",
    "category": "live-venue",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールと主催者の発表に、会場として名前があります。",
    "cautions": [
      "公演・催しのある日だけ入場できます（ない日は外観だけ）",
      "施設の決まり・係員の案内に従ってください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE（めざましテレビ30周年フェス in 広島）",
        "url": "https://equal-love.jp/schedule/detail/7161",
        "kind": "official"
      },
      {
        "label": "Wikipedia「広島文化学園HBGホール」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E5%BA%83%E5%B3%B6%E6%96%87%E5%8C%96%E5%AD%A6%E5%9C%92HBG%E3%83%9B%E3%83%BC%E3%83%AB",
        "kind": "other"
      }
    ],
    "addedOn": "2026-12-07",
    "addedIn": "v442"
  },
  {
    "spotId": "nissan-global-hq-gallery",
    "name": "日産グローバル本社ギャラリー",
    "prefecture": "神奈川県",
    "city": "横浜市西区",
    "address": "神奈川県横浜市西区高島1-1-1",
    "lat": 35.4633,
    "lng": 139.6257,
    "precision": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "visit": "ok",
    "closed": null,
    "lastChecked": "2026-12-07",
    "confirmScope": "held-at",
    "category": "event-venue",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "cautions": [
      "自動車のショールーム（入場無料）。営業日・時間は施設に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS「24時間テレビ46『日産チャリティーイベント』」出演決定",
        "url": "https://equal-love.jp/news/detail/7082",
        "kind": "official"
      },
      {
        "label": "Wikipedia「日産グローバル本社」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E6%97%A5%E7%94%A3%E3%82%B0%E3%83%AD%E3%83%BC%E3%83%90%E3%83%AB%E6%9C%AC%E7%A4%BE",
        "kind": "other"
      }
    ],
    "addedOn": "2026-12-07",
    "addedIn": "v442"
  },
  {
    "spotId": "rakuten-mobile-park-miyagi",
    "name": "楽天モバイル 最強パーク宮城（宮城球場）",
    "prefecture": "宮城県",
    "city": "仙台市宮城野区",
    "address": "宮城県仙台市宮城野区宮城野2-11-6",
    "lat": 38.2564,
    "lng": 140.9028,
    "precision": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "visit": "ok",
    "closed": null,
    "lastChecked": "2026-12-07",
    "confirmScope": "held-at",
    "category": "live-venue",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールと主催者の発表に、会場として名前があります。",
    "cautions": [
      "試合・公演の日は周辺が大変混雑します",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください",
      "催しのない日は外観の見学にとどめてください"
    ],
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS「イーグルスフェスティバル」出演決定",
        "url": "https://equal-love.jp/news/detail/6590",
        "kind": "official"
      },
      {
        "label": "Wikipedia「宮城球場」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E5%AE%AE%E5%9F%8E%E7%90%83%E5%A0%B4",
        "kind": "other"
      }
    ],
    "addedOn": "2026-12-07",
    "addedIn": "v442"
  },
  {
    "spotId": "toyosu-pit",
    "name": "豊洲PIT",
    "prefecture": "東京都",
    "city": "江東区",
    "address": "東京都江東区豊洲6-1-23",
    "lat": 35.6491,
    "lng": 139.7884,
    "precision": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "visit": "ok",
    "closed": null,
    "lastChecked": "2026-12-07",
    "confirmScope": "held-at",
    "category": "live-venue",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "cautions": [
      "公演・催しのある日だけ入場できます（ない日は外観だけ）",
      "施設の決まり・係員の案内に従ってください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE（ぽぷフェス2022夏 Produce by Popteen）",
        "url": "https://equal-love.jp/schedule/detail/5447",
        "kind": "official"
      },
      {
        "label": "Wikipedia「豊洲PIT」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E8%B1%8A%E6%B4%B2PIT",
        "kind": "other"
      }
    ],
    "addedOn": "2026-12-07",
    "addedIn": "v442"
  },
  {
    "spotId": "tachikawa-stage-garden",
    "name": "TACHIKAWA STAGE GARDEN（立川ステージガーデン）",
    "prefecture": "東京都",
    "city": "立川市",
    "address": "東京都立川市緑町3-3 N1",
    "lat": 35.7047,
    "lng": 139.4119,
    "precision": "facility",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "visit": "ok",
    "closed": null,
    "lastChecked": "2026-12-07",
    "confirmScope": "held-at",
    "category": "live-venue",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "cautions": [
      "公演・催しのある日だけ入場できます（ない日は外観だけ）",
      "施設の決まり・係員の案内に従ってください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS「AYAKARNIVAL 2020」チケット受付中（2020-11-26）",
        "url": "https://equal-love.jp/news/detail/3496",
        "kind": "official"
      },
      {
        "label": "Wikipedia「TACHIKAWA STAGE GARDEN」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/TACHIKAWA%20STAGE%20GARDEN",
        "kind": "other"
      }
    ],
    "addedOn": "2026-12-07",
    "addedIn": "v442"
  },
  {
    "spotId": "united-cinema-toyosu",
    "name": "ローソン・ユナイテッドシネマ豊洲（アーバンドック ららぽーと豊洲）",
    "prefecture": "東京都",
    "city": "江東区",
    "address": "東京都江東区豊洲2-4-9",
    "lat": 35.6558,
    "lng": 139.7919,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのお知らせ・スケジュールに、会場として名前があります。",
    "visit": "ok",
    "cautions": [
      "映画館です。ロビー・館内は施設の決まりに従ってください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS「ナツヨゾラ」映画初主演 記念 上映会 開催決定（2019-09-06）",
        "url": "https://equal-love.jp/news/detail/2095",
        "kind": "official"
      },
      {
        "label": "Wikipedia「アーバンドック ららぽーと豊洲」（座標・施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E3%82%A2%E3%83%BC%E3%83%90%E3%83%B3%E3%83%89%E3%83%83%E3%82%AF%20%E3%82%89%E3%82%89%E3%81%BD%E3%83%BC%E3%81%A8%E8%B1%8A%E6%B4%B2",
        "kind": "other"
      }
    ],
    "lastChecked": "2026-12-07",
    "confirmScope": "held-at",
    "addedOn": "2026-12-07",
    "addedIn": "v442"
  },
  {
    "spotId": "tomiyama-iwai-community-center",
    "name": "富山岩井コミュニティセンター（旧 富山公民館）",
    "prefecture": "千葉県",
    "city": "南房総市",
    "address": "千葉県南房総市久枝327",
    "lat": 35.0989,
    "lng": 139.8459,
    "precision": "facility",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログが、デビュー曲「＝LOVE」MV の場面と施設の写真を並べて、この施設を撮影場所に挙げている（公式の発表・撮影協力の表示は確認できない）",
    "visit": "outside-only",
    "cautions": [
      "市の公共施設（公民館・地域センターの複合施設）です。中の部屋は予約した利用者だけが使えます。見学は建物の外から。撮影目的で立ち入らない",
      "利用時間は施設の公式（南房総市）で確かめる。催しや利用者の妨げにならないように",
      "撮影時はほかの利用者が写らないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（＝LOVE 1st Single『=LOVE』MVロケ地）",
        "url": "https://miruwz7.blog.jp/archives/20780508.html",
        "kind": "fan-blog"
      },
      {
        "label": "南房総市「富山岩井コミュニティセンター」（住所・併設施設・利用時間）",
        "url": "https://www.city.minamiboso.chiba.jp/0000001201.html",
        "kind": "municipality"
      },
      {
        "label": "南房総いいとこどり（南房総市の観光サイト）富山岩井コミュニティセンター（地図）",
        "url": "https://www.mboso-etoko.jp/mboso_map/detail.php?poi=352",
        "kind": "tourism"
      },
      {
        "label": "とみやまふらっと「コミュニティセンターの名称が変わります」（2022年1月から 富山ふれあいコミュニティセンター → 富山岩井コミュニティセンター）",
        "url": "https://tomiyamaflat.net/%E3%82%B3%E3%83%9F%E3%83%A5%E3%83%8B%E3%83%86%E3%82%A3%E3%82%BB%E3%83%B3%E3%82%BF%E3%83%BC%E3%81%AE%E5%90%8D%E7%A7%B0%E3%81%8C%E5%A4%89%E3%82%8F%E3%82%8A%E3%81%BE%E3%81%99/",
        "kind": "other"
      }
    ],
    "lastChecked": "2026-12-08",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-08",
    "addedIn": "v443"
  },
  {
    "spotId": "farmasea-garden-uraga",
    "name": "ファーマシーガーデン浦賀（FARMaSEA GARDEN URAGA・観光農園）",
    "prefecture": "神奈川県",
    "city": "横須賀市",
    "address": "神奈川県横須賀市西浦賀6-10",
    "lat": 35.2312,
    "lng": 139.7266,
    "precision": "area",
    "category": "mv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "ファンのロケ地ブログが、「夢の続き」MV の場面（ブログの画像の名前から 1分35秒・1分43秒ごろ）と施設を並べて、この農園を撮影場所に挙げている。農園は撮影の貸し出しをしていて、ロケ地としてよく使われると地域紙が紹介（＝LOVE の名前は無い）。公式の発表は確認できない",
    "visit": "ok",
    "cautions": [
      "完全予約制の観光農園です（ブルーベリー狩り・レモン狩りの時期だけ。予約は農園の公式の案内から）。予約のない人は入れません",
      "地図のピンは西浦賀6丁目のあたりで、農園の入口の正確な位置ではありません。行く前に農園の公式で場所を確かめる",
      "敷地は明治の千代ケ崎砲台の一部で、史跡があります。決められた場所以外に入らない。ほかの来園者が写らないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（21st Single c/w『夢の続き』MVロケ地）",
        "url": "https://miruwz7.blog.jp/archives/30692132.html",
        "kind": "fan-blog"
      },
      {
        "label": "ファーマシーガーデン浦賀 公式（むつみグループ：所在地・予約制の果物狩り・ロケ地として利用）",
        "url": "https://mutsumi-group.com/farmaseagardenuraga/",
        "kind": "facility"
      },
      {
        "label": "タウンニュース 横須賀版（2026-11-06）「ファーマシーガーデン浦賀 東京湾の絶景とレモン狩り」",
        "url": "https://www.townnews.co.jp/0501/2026/11/06/860480.html",
        "kind": "press"
      }
    ],
    "lastChecked": "2026-12-08",
    "confirmScope": "fan-estimate",
    "visitCondition": "reservation",
    "addedOn": "2026-12-08",
    "addedIn": "v443"
  },
  {
    "spotId": "kirarina-keio-kichijoji",
    "name": "キラリナ京王吉祥寺（屋上）",
    "prefecture": "東京都",
    "city": "武蔵野市",
    "address": "東京都武蔵野市吉祥寺南町2-1-25",
    "lat": 35.7027,
    "lng": 139.5804,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトが、キラリナ京王吉祥寺とのコラボ「＝LOVE XMAS」（2017-11-01〜12-25）と、11月25日のミニイベントの当日券・グッズ販売を告知。京王電鉄の発表に、11月25日にキラリナ京王吉祥寺の屋上で＝LOVE のミニイベント（ライブとトーク）を行うとある",
    "visit": "ok",
    "cautions": [
      "吉祥寺駅直結の商業施設です。屋上（9階のキラリナテラスの上）に出られる時間・催しは施設の案内で確かめる",
      "当時のコラボの飾り・催しは終わっています",
      "ほかのお客さんが写り込まないように撮影してください"
    ],
    "closed": null,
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
      },
      {
        "label": "国土地理院 住所検索（座標）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch",
        "kind": "map"
      }
    ],
    "lastChecked": "2026-12-11",
    "confirmScope": "held-at",
    "addedOn": "2026-12-11",
    "addedIn": "v445"
  },
  {
    "spotId": "sakaechika-crystal-hiroba",
    "name": "サカエチカ クリスタル広場（今の名前：大同特殊鋼 Phenix スクエア）",
    "prefecture": "愛知県",
    "city": "名古屋市中区",
    "address": null,
    "lat": 35.17,
    "lng": 136.9086,
    "precision": "area",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "FM AICHI の番組「UPBEAT WEEKEND」の公式ページに、2019年4月27日の公開生放送の会場が「サカエチカ・クリスタル広場」、アーティストのゲストが ＝LOVE（髙松瞳・佐々木舞香・佐竹のん乃）とある。広場の名前は、大同特殊鋼の発表によると2023年6月1日から「大同特殊鋼 Phenix スクエア」",
    "visit": "ok",
    "cautions": [
      "栄駅につながる地下街の広場です。通る人の妨げにならないようにする",
      "2023年6月1日から名前が「大同特殊鋼 Phenix スクエア」に変わっています（命名権）",
      "地図のピンは栄駅のあたりで、広場の正確な位置ではありません"
    ],
    "closed": null,
    "sources": [
      {
        "label": "FM AICHI「UPBEAT WEEKEND」公式（2019年4月の放送：4/27 サカエチカ・クリスタル広場、ゲスト =LOVE）",
        "url": "https://fma.co.jp/f/prg/upbeat/?y=2019&m=4",
        "kind": "organizer"
      },
      {
        "label": "大同特殊鋼 ニュースリリース（2023-04-24：サカエチカ「クリスタル広場」ネーミングライツ契約）",
        "url": "https://www.daido.co.jp/about/release/2023/230424_sakaechika.html",
        "kind": "company"
      },
      {
        "label": "大同特殊鋼 お知らせ（2026-11-25：大同特殊鋼 Phenix スクエアでのコンサート。今もこの名前）",
        "url": "https://www.daido.co.jp/info/2026/261125_concert.html",
        "kind": "company"
      },
      {
        "label": "座標・所在地の出典（OpenStreetMap：栄駅）",
        "url": "https://nominatim.openstreetmap.org/",
        "kind": "map"
      }
    ],
    "lastChecked": "2026-12-11",
    "confirmScope": "held-at",
    "addedOn": "2026-12-11",
    "addedIn": "v445"
  },
  {
    "spotId": "solaria-plaza-love-fm-studio",
    "name": "ソラリアプラザ（1F LOVE FM サテライトスタジオ）",
    "prefecture": "福岡県",
    "city": "福岡市中央区",
    "address": "福岡県福岡市中央区天神2-2-43",
    "lat": 33.5893,
    "lng": 130.3987,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュールに、LOVE FM「music x serendipity」への生出演（2019-04-08）の会場として「ソラリアプラザ１Fサテライトスタジオ」とある。LOVE FM の公式のアクセスの案内に、今もソラリアプラザ1Fにサテライトスタジオ（今の名前はパークサイドスタジオ）があるとある",
    "visit": "ok",
    "cautions": [
      "天神の商業施設の1階にあるラジオ局のサテライトスタジオです。スタジオの中には入れません。外から見るときは、放送や通る人の妨げにならないようにする",
      "ほかのお客さん・出演者が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE（2019-04-08：LOVE FM「music x serendipity」生出演 ソラリアプラザ１Fサテライトスタジオ）",
        "url": "https://equal-love.jp/schedule/detail/1533",
        "kind": "official"
      },
      {
        "label": "LOVE FM 公式「スタジオへのアクセス」（ソラリアプラザ1F）",
        "url": "https://lovefm.co.jp/contents/access",
        "kind": "facility"
      },
      {
        "label": "国土地理院 住所検索（座標）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch",
        "kind": "map"
      }
    ],
    "lastChecked": "2026-12-11",
    "confirmScope": "held-at",
    "addedOn": "2026-12-11",
    "addedIn": "v445"
  },
  {
    "spotId": "tenjin-kirameki-dori-studio",
    "name": "天神きらめき通りスタジオ（岩田屋本店 新館1F のサテライトスタジオ）",
    "prefecture": "福岡県",
    "city": "福岡市中央区",
    "address": null,
    "lat": 33.5894,
    "lng": 130.398,
    "precision": "area",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュールに、RKBラジオ「オトナビゲーション」への生出演（2018-10-15・2019-04-08）の会場として「天神きらめき通りスタジオ（サテライト）」とある。スタジオが岩田屋本店 新館1階にあることは Wikipedia「きらめき通り」による",
    "visit": "outside-only",
    "cautions": [
      "きらめき通りに面したサテライトスタジオです。中には入れません。通りから見るだけにして、通る人の妨げにならないようにする",
      "当時は RKBラジオが使っていたスタジオです。今の名前・使っている局は変わっていることがあります",
      "地図のピンは天神2丁目のきらめき通りのあたりで、スタジオの正確な位置ではありません"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE（2018-10-15：RKBラジオ「オトナビゲーション」アイケンジャパン天神きらめき通りスタジオ）",
        "url": "https://equal-love.jp/schedule/detail/1066",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（2019-04-08：RKBラジオ「オトナビゲーション」天神きらめき通りスタジオ）",
        "url": "https://equal-love.jp/schedule/detail/1530",
        "kind": "official"
      },
      {
        "label": "Wikipedia「きらめき通り」（岩田屋新館1階のスタジオ）",
        "url": "https://ja.wikipedia.org/wiki/%E3%81%8D%E3%82%89%E3%82%81%E3%81%8D%E9%80%9A%E3%82%8A",
        "kind": "other"
      },
      {
        "label": "座標：岩田屋本店 新館（天神2-5-35）のきらめき通り側のあたり（新館の店の案内の位置）",
        "url": "https://store.starbucks.co.jp/detail-1824/",
        "kind": "map"
      }
    ],
    "lastChecked": "2026-12-11",
    "confirmScope": "held-at",
    "addedOn": "2026-12-11",
    "addedIn": "v445"
  },
  {
    "spotId": "yourelm-yachiyodai",
    "name": "ユアエルム八千代台店（4F 屋上）",
    "prefecture": "千葉県",
    "city": "八千代市",
    "address": "千葉県八千代市八千代台東1-1-10",
    "lat": 35.7009,
    "lng": 140.0925,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュールに、bayfm「it!!」の公開生放送（2018-04-30「ユアエルム presents it!! SPRING FESTIVAL」、観覧無料）の会場として「ユアエルム八千代台店４階屋上 特設ステージ」とある",
    "visit": "ok",
    "cautions": [
      "八千代台駅に直結した商業施設です。屋上（グリーンランド）に出られる時間・催しは施設の案内で確かめる",
      "当時の特設ステージは催しの日だけのものです（雨の日は屋上グリーンランドの特設ステージの予定でした）",
      "ほかのお客さんが写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE（2018-04-30：ユアエルム presents it!! SPRING FESTIVAL）",
        "url": "https://equal-love.jp/schedule/detail/530",
        "kind": "official"
      },
      {
        "label": "ユアエルム八千代台店 公式 施設案内（4F 屋上 グリーンランド）",
        "url": "https://www.yourelm.co.jp/yachiyodai/facilities/index.html",
        "kind": "facility"
      },
      {
        "label": "国土地理院 住所検索（座標）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch",
        "kind": "map"
      }
    ],
    "lastChecked": "2026-12-11",
    "confirmScope": "held-at",
    "addedOn": "2026-12-11",
    "addedIn": "v445"
  },
  {
    "spotId": "shunkoen-kamata",
    "name": "春香園 蒲田店",
    "prefecture": "東京都",
    "city": "大田区",
    "address": "東京都大田区蒲田5-22-1",
    "lat": 35.5623,
    "lng": 139.719,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に店名と「3人は〜を訪れた」の文。3人＝hitomi・鈴木拓・野口衣織。＝LOVE 公式スケジュールで野口衣織の出演を確認",
    "visit": "ok",
    "cautions": [
      "羽根つき餃子の中華料理店（昼・夜。行く前に確認）",
      "小さなお店です。混む時間を避け、店の中での撮影やメンバーの話は控えめに（ほかのお客さんの迷惑にならないように）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
      },
      {
        "label": "ホットペッパーグルメ 春香園 蒲田店（店舗情報。2026-12-23 に営業中の表示を確認）",
        "url": "https://www.hotpepper.jp/strJ000724194/",
        "kind": "map"
      }
    ],
    "lastChecked": "2026-12-23",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "spotId": "panda-sumibi-kushiyaki-kamata",
    "name": "火鍋・中華居酒屋 パンダ炭火串焼 蒲田本店",
    "prefecture": "東京都",
    "city": "大田区",
    "address": "東京都大田区西蒲田7-7-4 msビル2",
    "lat": 35.5641,
    "lng": 139.7145,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に店名と「3人は〜を訪れた」の文。3人＝hitomi・鈴木拓・野口衣織。＝LOVE 公式スケジュールで野口衣織の出演を確認",
    "visit": "ok",
    "cautions": [
      "中華居酒屋（夜の営業が中心。行く前に確認）",
      "小さなお店です。混む時間を避け、店の中での撮影やメンバーの話は控えめに（ほかのお客さんの迷惑にならないように）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
      },
      {
        "label": "パンダ炭火串焼 蒲田本店 公式",
        "url": "https://pandasumibikushiyaki.owst.jp/",
        "kind": "facility"
      }
    ],
    "lastChecked": "2026-12-15",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "spotId": "hokaen-kamata",
    "name": "寳華園（蒲田）",
    "prefecture": "東京都",
    "city": "大田区",
    "address": "東京都大田区蒲田5-10-1",
    "lat": 35.5637,
    "lng": 139.7173,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に店名と「3人は〜を訪れた」の文。3人＝hitomi・鈴木拓・野口衣織。＝LOVE 公式スケジュールで野口衣織の出演を確認",
    "visit": "ok",
    "cautions": [
      "町中華（日曜休みの情報あり。行く前に確認）",
      "小さなお店です。混む時間を避け、店の中での撮影やメンバーの話は控えめに（ほかのお客さんの迷惑にならないように）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
      },
      {
        "label": "さんたつ by 散歩の達人「蒲田の路地に立つ『寳華園』」",
        "url": "https://san-tatsu.jp/articles/59345/",
        "kind": "press"
      }
    ],
    "lastChecked": "2026-12-15",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "spotId": "taiwan-sabou-e-one-omiya",
    "name": "台湾茶房 e-one（大宮）",
    "prefecture": "埼玉県",
    "city": "さいたま市大宮区",
    "address": "埼玉県さいたま市大宮区東町1-121-2",
    "lat": 35.9064,
    "lng": 139.6312,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に「＝LOVE・齋藤樹愛羅と平野ノラが調査。台湾料理専門店『台湾茶房 e-one』」。お店の公式 X も放送のあとに2人が食べたメニューのセットを告知（X は開けないため、検索結果に出た投稿の本文で確認）。＝LOVE 公式の出演告知も合う",
    "visit": "ok",
    "cautions": [
      "台湾料理の店（日・月曜休みの情報あり。行く前に確認）",
      "小さなお店です。混む時間を避け、店の中での撮影やメンバーの話は控えめに（ほかのお客さんの迷惑にならないように）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "台湾茶房e-one 公式 X（放送のあと：平野ノラさんと齋藤樹愛羅さんが召し上がったメニューのセット）",
        "url": "https://x.com/brandnewellyjp/status/2016060072070455581",
        "kind": "facility"
      },
      {
        "label": "齋藤樹愛羅 本人の X（2026-01-25：「つぶれない店」に VTR 出演、＝LOVE から初めて1人での出演）",
        "url": "https://x.com/saitou_kiara/status/2015365440051224827",
        "kind": "member"
      },
      {
        "label": "TVでた蔵（坂上＆指原のつぶれない店 2026/01/25 の放送内容 2ページ目：「＝LOVE・齋藤樹愛羅と平野ノラが調査。台湾料理専門店『台湾茶房 e-one』」）",
        "url": "https://datazoo.jp/tv/%E5%9D%82%E4%B8%8A%EF%BC%86%E6%8C%87%E5%8E%9F%E3%81%AE%E3%81%A4%E3%81%B6%E3%82%8C%E3%81%AA%E3%81%84%E5%BA%97/1844298/2",
        "kind": "tv"
      },
      {
        "label": "楽天ぐるなび「台湾茶房e-one」（地図）",
        "url": "https://r.gnavi.co.jp/bbmwuv0u0000/map/",
        "kind": "map"
      }
    ],
    "lastChecked": "2026-12-15",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "spotId": "pacifico-yokohama-exhibition-hall",
    "name": "パシフィコ横浜 展示ホール",
    "prefecture": "神奈川県",
    "city": "横浜市西区",
    "address": "神奈川県横浜市西区みなとみらい1-1-1",
    "lat": 35.4597,
    "lng": 139.6363,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトの出演告知に会場名（パシフィコ横浜 B・C・Dホール）。国立大ホールとは別の建物",
    "visit": "ok",
    "cautions": [
      "公演日・イベント開催日は周辺が大変混雑します。",
      "施設の決まり・係員の案内に従い、関係者以外立入禁止の場所には入らないでください。",
      "公演がない日は、外観の見学にとどめてください（館内は催しの来場者のみ）。"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS「SANRIO FES 2025」スペシャルライブステージ出演（会場：パシフィコ横浜 B・C・Dホール）",
        "url": "https://equal-love.jp/news/detail/9928",
        "kind": "official"
      },
      {
        "label": "Wikipedia「横浜国際平和会議場（パシフィコ横浜）」（施設情報）",
        "url": "https://ja.wikipedia.org/wiki/%E6%A8%AA%E6%B5%9C%E5%9B%BD%E9%9A%9B%E5%B9%B3%E5%92%8C%E4%BC%9A%E8%AD%B0%E5%A0%B4",
        "kind": "other"
      }
    ],
    "lastChecked": "2026-12-15",
    "confirmScope": "held-at",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "spotId": "bakery-restaurant-c-shibuya-mark-city",
    "name": "BAKERY RESTAURANT C 渋谷マークシティ店",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": "東京都渋谷区道玄坂1-12-1 渋谷マークシティ ウエストモール2F",
    "lat": 35.6584,
    "lng": 139.6986,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に「松村沙友理さんと＝LOVE の大谷映美里さんが、渋谷マークシティで行列のお店へ。『ベーカリーレストランC』」の文。＝LOVE 公式スケジュールで出演を確認",
    "visit": "ok",
    "cautions": [
      "焼き立てパンの食べ放題の店（京王井の頭線 渋谷駅の西口そば）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
      },
      {
        "label": "サンマルクHD 公式（BAKERY RESTAURANT C 渋谷マークシティ店）",
        "url": "https://www.saint-marc-hd.com/baqet/shop/937/",
        "kind": "facility"
      }
    ],
    "lastChecked": "2026-12-15",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "spotId": "tsutaya-bookstore-marunouchi",
    "name": "TSUTAYA BOOKSTORE MARUNOUCHI（丸ビル）",
    "prefecture": "東京都",
    "city": "千代田区",
    "address": "東京都千代田区丸の内2-4-1 丸の内ビルディング 3・4F",
    "lat": 35.681,
    "lng": 139.7638,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に「読めば元気になれる漫画」の企画の舞台が TSUTAYA BOOKSTORE MARUNOUCHI と、野口衣織のおすすめ（夏目友人帳）。＝LOVE 公式スケジュールで出演を確認",
    "visit": "ok",
    "cautions": [
      "書店とシェアラウンジ（物販の時間は店に確認）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
      },
      {
        "label": "TSUTAYA 店舗詳細（TSUTAYA BOOKSTORE MARUNOUCHI）",
        "url": "https://store-tsutaya.tsite.jp/store/detail?storeId=2046",
        "kind": "facility"
      }
    ],
    "lastChecked": "2026-12-15",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "spotId": "toyosuna-park",
    "name": "豊砂公園（イオンモール幕張新都心前）",
    "prefecture": "千葉県",
    "city": "千葉市美浜区",
    "address": "千葉県千葉市美浜区豊砂1-12",
    "lat": 35.6531,
    "lng": 140.0298,
    "precision": "area",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に「千葉市・豊砂公園にて『ちいかわクリスマスマーケット』を開催…高松瞳さん・諸橋沙夏さんがイベントをリポート」の文。＝LOVE 公式スケジュールで出演を確認",
    "visit": "ok",
    "cautions": [
      "公園。ちいかわクリスマスマーケットは2026年11月24日〜12月25日の期間限定・日時指定のチケット制のイベント",
      "イベントの期間外は普通の公園です。撮影はほかの人の迷惑にならないように",
      "専用の駐車場はありません（公共交通で）"
    ],
    "closed": null,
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
      },
      {
        "label": "ぐるっと千葉 公式（ちいかわクリスマスマーケット：会場 豊砂公園）",
        "url": "https://www.gurutto-chiba.co.jp/event/chiikawa-christmas-market",
        "kind": "tourism"
      },
      {
        "label": "NAVITIME（豊砂公園：千葉市美浜区豊砂1-12 の地点）",
        "url": "https://www.navitime.co.jp/poi?spot=02300-1014005",
        "kind": "map"
      }
    ],
    "lastChecked": "2026-12-15",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "spotId": "imoka-gakugeidaigaku",
    "name": "有機さつま芋カフェ 芋菓（学芸大学）",
    "prefecture": "東京都",
    "city": "目黒区",
    "address": "東京都目黒区鷹番3-5-6 タミービル1F",
    "lat": 35.6274,
    "lng": 139.6844,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に「すゑひろがりずの最新東京見聞録」で学芸大学駅から徒歩3分の芋菓へ。一緒に巡る姫君は＝LOVE の高松瞳。＝LOVE 公式スケジュールで出演を確認",
    "visit": "ok",
    "cautions": [
      "さつま芋のスイーツの店（2024年5月に今の場所へ移転）",
      "小さなお店です。混む時間を避け、店の中での撮影やメンバーの話は控えめに（ほかのお客さんの迷惑にならないように）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
      },
      {
        "label": "芋菓 公式",
        "url": "https://imoka.jp/",
        "kind": "facility"
      }
    ],
    "lastChecked": "2026-12-15",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "spotId": "cafe-512-grill-roppongi",
    "name": "512 CAFE＆GRILL（六本木）",
    "prefecture": "東京都",
    "city": "港区",
    "address": "東京都港区赤坂9-5-12 パークサイドシックスA棟1F",
    "lat": 35.6673,
    "lng": 139.7294,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に「すゑひろがりずの最新東京見聞録」の2軒目「512 CAFE＆GRILL」（芋パンケーキ）。＝LOVE 公式スケジュールで出演を確認",
    "visit": "ok",
    "cautions": [
      "パンケーキが人気のカフェ（乃木坂駅・六本木駅から歩く）",
      "小さなお店です。混む時間を避け、店の中での撮影やメンバーの話は控えめに（ほかのお客さんの迷惑にならないように）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
      },
      {
        "label": "512 CAFE＆GRILL 公式",
        "url": "https://512.tokyo/",
        "kind": "facility"
      }
    ],
    "lastChecked": "2026-12-15",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "spotId": "bic-camera-yurakucho",
    "name": "ビックカメラ 有楽町店",
    "prefecture": "東京都",
    "city": "千代田区",
    "address": "東京都千代田区有楽町1-11-1",
    "lat": 35.6754,
    "lng": 139.7629,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に「なすなかにしの今買うべき最新家電ツアー」の舞台がビックカメラ 有楽町店、ゲストに＝LOVE の高松瞳。＝LOVE 公式スケジュールで出演を確認",
    "visit": "ok",
    "cautions": [
      "家電量販店（店内の撮影は店の決まりに従ってください）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
      },
      {
        "label": "TVでた蔵（ラヴィット！ 2025/09/22 の放送内容・Web Archive の保存版。今のページは 410 で開けない）",
        "url": "https://web.archive.org/web/20250922105317/https://datazoo.jp/tv/%E3%83%A9%E3%83%B4%E3%82%A3%E3%83%83%E3%83%88%EF%BC%81/1818536",
        "kind": "tv"
      },
      {
        "label": "＝LOVE 公式 SCHEDULE（2025-09-22 TBS「ラヴィット！」髙松瞳 VTR 出演）",
        "url": "https://equal-love.jp/schedule/detail/10310",
        "kind": "official"
      },
      {
        "label": "ビックカメラ 公式（有楽町店）",
        "url": "https://www.biccamera.com/bc/i/shop/shoplist/shop014.jsp",
        "kind": "facility"
      }
    ],
    "lastChecked": "2026-12-15",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "spotId": "alpen-outdoors-flagship-kashiwa",
    "name": "アルペンアウトドアーズ フラッグシップストア 柏店",
    "prefecture": "千葉県",
    "city": "柏市",
    "address": "千葉県柏市風早1-6-1",
    "lat": 35.828,
    "lng": 140.0152,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）にキャンプ企画の第1弾の舞台が「Alpen Outdoors FLAGSHIP STORE 柏店」。＝LOVE 公式スケジュールで出演を確認",
    "visit": "ok",
    "cautions": [
      "大型のアウトドア用品店（セブンパーク アリオ柏の向かい）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
      },
      {
        "label": "アルペン 公式（アルペンアウトドアーズ フラッグシップストア 柏店）",
        "url": "https://store.alpen-group.jp/Form/RealShop/ShopDetail.aspx?rsid=4147",
        "kind": "facility"
      }
    ],
    "lastChecked": "2026-12-23",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "spotId": "onishi-nikuten-honten",
    "name": "大西肉店 本店（富士吉田）",
    "prefecture": "山梨県",
    "city": "富士吉田市",
    "address": "山梨県富士吉田市竜ヶ丘2-6-7",
    "lat": 35.4927,
    "lng": 138.7883,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）にキャンプ企画の第2弾で、キャンプ場へ向かう途中に「大西肉店」に寄り、甲州ワインビーフなどを買った文。同じ回の2ページ目のスタジオトークに「ロケに行った佐々木は『キレイで楽しかった』」。＝LOVE 公式スケジュールで出演を確認",
    "visit": "ok",
    "cautions": [
      "精肉店（定休日・営業時間は店に確認）",
      "小さなお店です。混む時間を避け、店の中での撮影やメンバーの話は控えめに（ほかのお客さんの迷惑にならないように）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-15",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "spotId": "kamo-to-negi-eato-lumine-shinjuku",
    "name": "らーめん 鴨to葱 イイトルミネ新宿店",
    "prefecture": "東京都",
    "city": "新宿区",
    "address": "東京都新宿区新宿3-38-1 JR新宿駅 B1F 改札内（EATo LUMINE）",
    "lat": 35.6918,
    "lng": 139.7008,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に「新宿駅で平日朝7時から行列ができるらーめん鴨to葱を鬼越トマホークと＝LOVE が調査」の文。＝LOVE 公式スケジュールで出演を確認",
    "visit": "ok",
    "cautions": [
      "JR 駅の改札の中の店（入るには乗車券か入場券が必要）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
      },
      {
        "label": "鴨to葱 公式",
        "url": "https://www.kamotonegi.com/",
        "kind": "facility"
      }
    ],
    "lastChecked": "2026-12-15",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "spotId": "rake-tokyo-butaman-eato-lumine-shinjuku",
    "name": "羅家 東京豚饅 イイトルミネ新宿店",
    "prefecture": "東京都",
    "city": "新宿区",
    "address": "東京都新宿区新宿3-38 JR新宿駅 B1F 改札内（EATo LUMINE）",
    "lat": 35.6918,
    "lng": 139.7008,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に「1日4500個売れる豚まん専門店、東京豚饅を鬼越トマホークと＝LOVE が調査」の文。＝LOVE 公式スケジュールで出演を確認",
    "visit": "ok",
    "cautions": [
      "JR 駅の改札の中の店（入るには乗車券か入場券が必要）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-15",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "spotId": "thai-ryori-kenkyujo-ecute-akabane-minami",
    "name": "タイ料理研究所 エキュート赤羽みなみ店",
    "prefecture": "東京都",
    "city": "北区",
    "address": "東京都北区赤羽1-1-1 エキュート赤羽みなみ（JR赤羽駅 南改札内）",
    "lat": 35.7788,
    "lng": 139.721,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に「1日300人の女性が殺到するお店を鬼越トマホークと＝LOVE の大谷さんと齋藤さんが調査。お店はタイ料理専門店『タイ料理研究所』」の文。＝LOVE 公式スケジュールで出演を確認",
    "visit": "ok",
    "cautions": [
      "JR 駅の改札の中の店（入るには乗車券か入場券が必要）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
      },
      {
        "label": "JR東日本 エキュート（タイ料理研究所 エキュート赤羽店）",
        "url": "https://shopping.jreast.co.jp/order/stores/M151-T001/guide",
        "kind": "company"
      }
    ],
    "lastChecked": "2026-12-15",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "spotId": "yaoshichi-kitasenju",
    "name": "生鮮市場 ヤオシチ（北千住）",
    "prefecture": "東京都",
    "city": "足立区",
    "address": "東京都足立区千住龍田町28-20",
    "lat": 35.753,
    "lng": 139.794,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に「ヤオシチを調査するのは鬼越トマホークと＝LOVE・大谷映美里、齋藤樹愛羅」の文。＝LOVE 公式スケジュールで出演を確認",
    "visit": "ok",
    "cautions": [
      "地元の老舗スーパー",
      "小さなお店です。混む時間を避け、店の中での撮影やメンバーの話は控えめに（ほかのお客さんの迷惑にならないように）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
      },
      {
        "label": "さんたつ by 散歩の達人（生鮮市場 ヤオシチ）",
        "url": "https://san-tatsu.jp/spots/541038/",
        "kind": "press"
      }
    ],
    "lastChecked": "2026-12-15",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "spotId": "hareruya-nishiogikubo",
    "name": "肉と蕎麦の店 晴レルヤ（西荻窪）",
    "prefecture": "東京都",
    "city": "杉並区",
    "address": "東京都杉並区松庵3-38-20 KURA松庵1F",
    "lat": 35.7026,
    "lng": 139.5996,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に「頑張るワンオペ繁盛店 西荻窪 晴レルヤ」で「＝LOVE の二人が肉とそばをいただいた」の文。＝LOVE 公式スケジュールで出演を確認",
    "visit": "ok",
    "cautions": [
      "1人で営む肉と蕎麦の店（夜の営業。定休日は店に確認）",
      "混む時間を避け、店の中での撮影やメンバーの話は控えめに（1人で営む店なので、お店とほかのお客さんの負担にならないように）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-15",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "spotId": "asakusa-tsurujiro",
    "name": "浅草 つる次郎（本店）",
    "prefecture": "東京都",
    "city": "台東区",
    "address": "東京都台東区浅草1-20-8 武山ビル",
    "lat": 35.7118,
    "lng": 139.7956,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に浅草を巡る回（ゲスト：後藤輝基・大谷映美里）で「本日向かったのは浅草 つる次郎」。＝LOVE 公式スケジュールで出演を確認",
    "visit": "ok",
    "cautions": [
      "お好み焼き・もんじゃの店（近くに別の店「HANARE」もある）",
      "小さなお店です。混む時間を避け、店の中での撮影やメンバーの話は控えめに（ほかのお客さんの迷惑にならないように）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
      },
      {
        "label": "浅草 つる次郎 公式（本店。2026-12-23 に営業の案内を確認）",
        "url": "https://tsurujirou.com/store/honten.html",
        "kind": "facility"
      }
    ],
    "lastChecked": "2026-12-23",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "spotId": "asakusa-kinefuku",
    "name": "浅草 杵福（ベビーカステラ）",
    "prefecture": "東京都",
    "city": "台東区",
    "address": "東京都台東区浅草1-30-12",
    "lat": 35.7121,
    "lng": 139.7965,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に浅草を巡る回（ゲスト：後藤輝基・大谷映美里）で「浅草 杵福」で濃厚抹茶ソースを選んだ後藤と大谷。＝LOVE 公式スケジュールで出演を確認",
    "visit": "ok",
    "cautions": [
      "ベビーカステラの店（仲見世通りのすぐ脇）",
      "小さなお店です。混む時間を避け、店の中での撮影やメンバーの話は控えめに（ほかのお客さんの迷惑にならないように）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
      },
      {
        "label": "食べログ 浅草 杵福（店舗情報。2026-12-23 に閉店・移転の表示なしを確認）",
        "url": "https://tabelog.com/tokyo/A1311/A131102/13293095/",
        "kind": "map"
      }
    ],
    "lastChecked": "2026-12-23",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "spotId": "iriya-plus-cafe-custom-souko",
    "name": "イリヤプラスカフェ＠カスタム倉庫",
    "prefecture": "東京都",
    "city": "台東区",
    "address": "東京都台東区寿4-7-11",
    "lat": 35.7086,
    "lng": 139.7918,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に浅草を巡る回（ゲスト：後藤輝基・大谷映美里）で「今回紹介するのはイリヤプラスカフェ カスタム倉庫」。＝LOVE 公式スケジュールで出演を確認",
    "visit": "ok",
    "cautions": [
      "カフェ（田原町駅の近く。定休日は店に確認）",
      "小さなお店です。混む時間を避け、店の中での撮影やメンバーの話は控えめに（ほかのお客さんの迷惑にならないように）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
      },
      {
        "label": "さんたつ by 散歩の達人（イリヤプラスカフェ＠カスタム倉庫）",
        "url": "https://san-tatsu.jp/spots/91659/",
        "kind": "press"
      }
    ],
    "lastChecked": "2026-12-15",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "spotId": "shisen-hashoku-asakusa",
    "name": "四川料理 巴蜀（浅草）",
    "prefecture": "東京都",
    "city": "台東区",
    "address": "東京都台東区浅草6-5-3 テラ21ビルディング 1F",
    "lat": 35.7155,
    "lng": 139.8003,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に浅草を巡る回（ゲスト：後藤輝基・大谷映美里）で「紹介するのは四川料理 巴蜀」。＝LOVE 公式スケジュールで出演を確認",
    "visit": "ok",
    "cautions": [
      "コースのみ・予約制の情報あり（行く前に確認）",
      "小さなお店です。混む時間を避け、店の中での撮影やメンバーの話は控えめに（ほかのお客さんの迷惑にならないように）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-15",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "spotId": "asakusa-hirayama",
    "name": "浅草 ひら山（そば）",
    "prefecture": "東京都",
    "city": "台東区",
    "address": "東京都台東区西浅草1-3-14",
    "lat": 35.7108,
    "lng": 139.7898,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に浅草を巡る回（ゲスト：後藤輝基・大谷映美里）で「今回紹介するのはそばの名店の浅草ひら山」。＝LOVE 公式スケジュールで出演を確認",
    "visit": "ok",
    "cautions": [
      "そば割烹（定休日は店に確認）",
      "小さなお店です。混む時間を避け、店の中での撮影やメンバーの話は控えめに（ほかのお客さんの迷惑にならないように）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
      },
      {
        "label": "浅草 ひら山 公式",
        "url": "https://asakusa-hirayama.com/",
        "kind": "facility"
      }
    ],
    "lastChecked": "2026-12-15",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "spotId": "hontosaya-asakusa",
    "name": "炭火焼肉 本とさや（浅草）",
    "prefecture": "東京都",
    "city": "台東区",
    "address": "東京都台東区西浅草3-1-9",
    "lat": 35.7143,
    "lng": 139.7923,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に浅草を巡る回（ゲスト：後藤輝基・大谷映美里）で「今回は本とさやを訪れた」。＝LOVE 公式スケジュールで出演を確認",
    "visit": "ok",
    "cautions": [
      "焼肉店（近くに別館もある）",
      "小さなお店です。混む時間を避け、店の中での撮影やメンバーの話は控えめに（ほかのお客さんの迷惑にならないように）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-15",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "spotId": "frites-bruges-asakusa",
    "name": "Frites Bruges（フリッツ・ブルージュ 浅草）",
    "prefecture": "東京都",
    "city": "台東区",
    "address": "東京都台東区浅草1-14-1",
    "lat": 35.7117,
    "lng": 139.7937,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に浅草を巡る回（ゲスト：後藤輝基・大谷映美里）で「今回訪れた店は Frites Bruges」。＝LOVE 公式スケジュールで出演を確認",
    "visit": "ok",
    "cautions": [
      "ベルギーフリッツの店（売り切れで早く閉まることあり）",
      "小さなお店です。混む時間を避け、店の中での撮影やメンバーの話は控えめに（ほかのお客さんの迷惑にならないように）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
      },
      {
        "label": "フリッツ・ブルージュ 公式 X",
        "url": "https://x.com/fritesbruges519",
        "kind": "facility"
      }
    ],
    "lastChecked": "2026-12-15",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "spotId": "edo-niku-kappo-sasaya-asakusa",
    "name": "江戸肉割烹 さゝや 浅草",
    "prefecture": "東京都",
    "city": "台東区",
    "address": "東京都台東区浅草1-35-3 ニュー浅草ビル",
    "lat": 35.7124,
    "lng": 139.7973,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "放送内容の記録（TVでた蔵）に浅草を巡る回（ゲスト：後藤輝基・大谷映美里）で「江戸肉割烹 さゝや 浅草」と「その間に大谷が出演者に悩み相談」。＝LOVE 公式スケジュールで出演を確認",
    "visit": "ok",
    "cautions": [
      "鍋料理の店（2025年12月に浅草で開店）",
      "小さなお店です。混む時間を避け、店の中での撮影やメンバーの話は控えめに（ほかのお客さんの迷惑にならないように）",
      "営業日・時間・撮影のルールは施設・お店に確かめてください",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
      },
      {
        "label": "江戸肉割烹 さゝや 浅草 公式",
        "url": "https://asakusa.niku-kappo.com/",
        "kind": "facility"
      }
    ],
    "lastChecked": "2026-12-15",
    "confirmScope": "filmed-at-facility",
    "addedOn": "2026-12-15",
    "addedIn": "v449"
  },
  {
    "spotId": "kawagoe-hikawa-shrine",
    "name": "川越氷川神社",
    "prefecture": "埼玉県",
    "city": "川越市",
    "address": "埼玉県川越市宮下町2-11-3",
    "lat": 35.9275,
    "lng": 139.4888,
    "precision": "facility",
    "category": "tv-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "＝LOVE 公式のスケジュールで、2人が「ゼロイチ経験旅」の川越ロケに出たことは確かめられます。訪れた場所の名前は公式に出ていません。第三者の放送内容の一覧では、この日の川越旅は2本で、1本は「黒羽＆朝ドラ女優 伊原と川越旅」（菓子屋横丁など）、もう1本の「和服で川越旅」の最初の行き先が川越氷川神社です。2人の回は後者とみられます（推定）。",
    "visit": "ok",
    "cautions": [
      "神社。参拝の人・お宮参りや結婚式の人がいるので、撮影は控えめに（人を写さない）",
      "番組で訪れた場所の名前は公式に出ていません（第三者の放送内容の一覧からの推定です）",
      "授与所の時間・撮影の決まりは神社に確かめてください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-15",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-15",
    "addedIn": "v450"
  },
  {
    "spotId": "mitsui-outlet-park-sapporo-kitahiroshima",
    "name": "三井アウトレットパーク 札幌北広島",
    "prefecture": "北海道",
    "city": "北広島市",
    "address": "北海道北広島市大曲幸町3丁目7-6",
    "lat": 42.971,
    "lng": 141.4713,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式のコラボ企画で施設名が明示（2027-01-08〜01-20、館内装飾・等身大パネル）。メンバーの来場は書かれていない。座標は国土地理院の住所検索（大曲幸町三丁目7番）",
    "visit": "ok",
    "cautions": [
      "コラボは2027年1月8日〜1月20日の期間限定。施設ごとに内容が違うので、施設のイベントページで確かめてください",
      "営業時間・撮影のルールは施設に従い、ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "三井アウトレットパーク 札幌北広島 イベントページ（＝LOVE コラボの内容）",
        "url": "https://mitsui-shopping-park.com/mop/sapporo/event/3699131.html",
        "kind": "facility"
      },
      {
        "label": "三井アウトレットパーク 札幌北広島 アクセス（公式）",
        "url": "https://mitsui-shopping-park.com/mop/sapporo/access/",
        "kind": "facility"
      }
    ],
    "lastChecked": "2026-12-23",
    "confirmScope": "featured",
    "addedOn": "2026-12-23",
    "addedIn": "v460"
  },
  {
    "spotId": "mitsui-outlet-park-sendai-port",
    "name": "三井アウトレットパーク 仙台港",
    "prefecture": "宮城県",
    "city": "仙台市宮城野区",
    "address": "宮城県仙台市宮城野区中野3-7-2",
    "lat": 38.2753,
    "lng": 140.99,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式のコラボ企画で施設名が明示（2027-01-08〜01-20、館内装飾）。メンバーの来場は書かれていない。座標はWikipedia の施設の座標（国土地理院の住所検索は丁目までのため）",
    "visit": "ok",
    "cautions": [
      "コラボは2027年1月8日〜1月20日の期間限定。施設ごとに内容が違うので、施設のイベントページで確かめてください",
      "営業時間・撮影のルールは施設に従い、ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "三井アウトレットパーク 仙台港 イベントページ（＝LOVE コラボの内容）",
        "url": "https://mitsui-shopping-park.com/mop/sendai/event/3699135.html",
        "kind": "facility"
      },
      {
        "label": "三井アウトレットパーク 仙台港 アクセス（公式）",
        "url": "https://mitsui-shopping-park.com/mop/sendai/access/",
        "kind": "facility"
      }
    ],
    "lastChecked": "2026-12-23",
    "confirmScope": "featured",
    "addedOn": "2026-12-23",
    "addedIn": "v460"
  },
  {
    "spotId": "mitsui-outlet-park-makuhari",
    "name": "三井アウトレットパーク 幕張",
    "prefecture": "千葉県",
    "city": "千葉市美浜区",
    "address": "千葉県千葉市美浜区ひび野2-6-1",
    "lat": 35.6477,
    "lng": 140.0419,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式のコラボ企画で施設名が明示（2027-01-08〜01-20、館内装飾）。メンバーの来場は書かれていない。座標は国土地理院の住所検索（ひび野二丁目6番）",
    "visit": "ok",
    "cautions": [
      "コラボは2027年1月8日〜1月20日の期間限定。施設ごとに内容が違うので、施設のイベントページで確かめてください",
      "営業時間・撮影のルールは施設に従い、ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "三井アウトレットパーク 幕張 イベントページ（＝LOVE コラボの内容）",
        "url": "https://mitsui-shopping-park.com/mop/makuhari/event/3701759.html",
        "kind": "facility"
      },
      {
        "label": "三井アウトレットパーク 幕張 アクセス（公式）",
        "url": "https://mitsui-shopping-park.com/mop/makuhari/access/",
        "kind": "facility"
      }
    ],
    "lastChecked": "2026-12-23",
    "confirmScope": "featured",
    "addedOn": "2026-12-23",
    "addedIn": "v460"
  },
  {
    "spotId": "mitsui-outlet-park-yokohama-bayside",
    "name": "三井アウトレットパーク 横浜ベイサイド",
    "prefecture": "神奈川県",
    "city": "横浜市金沢区",
    "address": "神奈川県横浜市金沢区白帆5-2",
    "lat": 35.38,
    "lng": 139.6463,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式のコラボ企画で施設名が明示（2027-01-08〜01-20、館内装飾・等身大パネル）。メンバーの来場は書かれていない。座標は国土地理院の住所検索（白帆5番地）",
    "visit": "ok",
    "cautions": [
      "コラボは2027年1月8日〜1月20日の期間限定。施設ごとに内容が違うので、施設のイベントページで確かめてください",
      "営業時間・撮影のルールは施設に従い、ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "三井アウトレットパーク 横浜ベイサイド イベントページ（＝LOVE コラボの内容）",
        "url": "https://mitsui-shopping-park.com/mop/yokohama/event/3701766.html",
        "kind": "facility"
      },
      {
        "label": "三井アウトレットパーク 横浜ベイサイド アクセス（公式）",
        "url": "https://mitsui-shopping-park.com/mop/yokohama/access/",
        "kind": "facility"
      }
    ],
    "lastChecked": "2026-12-23",
    "confirmScope": "featured",
    "addedOn": "2026-12-23",
    "addedIn": "v460"
  },
  {
    "spotId": "mitsui-outlet-park-hokuriku-oyabe",
    "name": "三井アウトレットパーク 北陸小矢部",
    "prefecture": "富山県",
    "city": "小矢部市",
    "address": "富山県小矢部市西中野972-1",
    "lat": 36.6893,
    "lng": 136.8817,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式のコラボ企画で施設名が明示（2027-01-08〜01-20、館内装飾）。メンバーの来場は書かれていない。座標はOpenStreetMap の施設の範囲の中心（国土地理院の住所検索は大字までのため）",
    "visit": "ok",
    "cautions": [
      "コラボは2027年1月8日〜1月20日の期間限定。施設ごとに内容が違うので、施設のイベントページで確かめてください",
      "営業時間・撮影のルールは施設に従い、ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "三井アウトレットパーク 北陸小矢部 イベントページ（＝LOVE コラボの内容）",
        "url": "https://mitsui-shopping-park.com/mop/oyabe/event/3701791.html",
        "kind": "facility"
      },
      {
        "label": "三井アウトレットパーク 北陸小矢部 アクセス（公式）",
        "url": "https://mitsui-shopping-park.com/mop/oyabe/access/",
        "kind": "facility"
      }
    ],
    "lastChecked": "2026-12-23",
    "confirmScope": "featured",
    "addedOn": "2026-12-23",
    "addedIn": "v460"
  },
  {
    "spotId": "mitsui-outlet-park-jazz-dream-nagashima",
    "name": "三井アウトレットパーク ジャズドリーム長島",
    "prefecture": "三重県",
    "city": "桑名市",
    "address": "三重県桑名市長島町浦安368",
    "lat": 35.029,
    "lng": 136.7299,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式のコラボ企画で施設名が明示（2027-01-08〜01-20、館内装飾）。メンバーの来場は書かれていない。座標は国土地理院の住所検索（浦安368番地）",
    "visit": "ok",
    "cautions": [
      "コラボは2027年1月8日〜1月20日の期間限定。施設ごとに内容が違うので、施設のイベントページで確かめてください",
      "営業時間・撮影のルールは施設に従い、ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "三井アウトレットパーク ジャズドリーム長島 イベントページ（＝LOVE コラボの内容）",
        "url": "https://mitsui-shopping-park.com/mop/nagashima/event/3701932.html",
        "kind": "facility"
      },
      {
        "label": "三井アウトレットパーク ジャズドリーム長島 アクセス（公式）",
        "url": "https://mitsui-shopping-park.com/mop/nagashima/access/",
        "kind": "facility"
      }
    ],
    "lastChecked": "2026-12-23",
    "confirmScope": "featured",
    "addedOn": "2026-12-23",
    "addedIn": "v460"
  },
  {
    "spotId": "mitsui-outlet-park-osaka-kadoma",
    "name": "三井アウトレットパーク 大阪門真",
    "prefecture": "大阪府",
    "city": "門真市",
    "address": "大阪府門真市松生町1-11",
    "lat": 34.7335,
    "lng": 135.5826,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式のコラボ企画で施設名が明示（2027-01-08〜01-20、館内装飾）。メンバーの来場は書かれていない。座標は国土地理院の住所検索（松生町1番11号）",
    "visit": "ok",
    "cautions": [
      "コラボは2027年1月8日〜1月20日の期間限定。施設ごとに内容が違うので、施設のイベントページで確かめてください",
      "営業時間・撮影のルールは施設に従い、ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "三井アウトレットパーク 大阪門真 イベントページ（＝LOVE コラボの内容）",
        "url": "https://mitsui-shopping-park.com/mop/osakakadoma/event/3701988.html",
        "kind": "facility"
      },
      {
        "label": "三井アウトレットパーク 大阪門真 アクセス（公式）",
        "url": "https://mitsui-shopping-park.com/mop/osakakadoma/access/",
        "kind": "facility"
      }
    ],
    "lastChecked": "2026-12-23",
    "confirmScope": "featured",
    "addedOn": "2026-12-23",
    "addedIn": "v460"
  },
  {
    "spotId": "mitsui-outlet-park-marinpia-kobe",
    "name": "三井アウトレットパーク マリンピア神戸",
    "prefecture": "兵庫県",
    "city": "神戸市垂水区",
    "address": "兵庫県神戸市垂水区海岸通12-2",
    "lat": 34.6279,
    "lng": 135.0456,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式のコラボ企画で施設名が明示（2027-01-08〜01-20、館内装飾）。メンバーの来場は書かれていない。座標は国土地理院の住所検索（海岸通12番2号）",
    "visit": "ok",
    "cautions": [
      "コラボは2027年1月8日〜1月20日の期間限定。施設ごとに内容が違うので、施設のイベントページで確かめてください",
      "営業時間・撮影のルールは施設に従い、ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "三井アウトレットパーク マリンピア神戸 イベントページ（＝LOVE コラボの内容）",
        "url": "https://mitsui-shopping-park.com/mop/kobe/event/3702061.html",
        "kind": "facility"
      },
      {
        "label": "三井アウトレットパーク マリンピア神戸 アクセス（公式）",
        "url": "https://mitsui-shopping-park.com/mop/kobe/access/",
        "kind": "facility"
      }
    ],
    "lastChecked": "2026-12-23",
    "confirmScope": "featured",
    "addedOn": "2026-12-23",
    "addedIn": "v460"
  },
  {
    "spotId": "lalaport-anjo",
    "name": "ららぽーと安城",
    "prefecture": "愛知県",
    "city": "安城市",
    "address": "愛知県安城市大東町9-30",
    "lat": 34.9654,
    "lng": 137.0827,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式のコラボ企画で施設名が明示（2027-01-08〜01-20、館内装飾・等身大パネル）。メンバーの来場は書かれていない。座標は国土地理院の住所検索（大東町9番30号）",
    "visit": "ok",
    "cautions": [
      "コラボは2027年1月8日〜1月20日の期間限定。施設ごとに内容が違うので、施設のイベントページで確かめてください",
      "営業時間・撮影のルールは施設に従い、ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "ららぽーと安城 イベントページ（＝LOVE コラボの内容）",
        "url": "https://mitsui-shopping-park.com/lalaport/anjo/event/3702089.html",
        "kind": "facility"
      },
      {
        "label": "ららぽーと安城 アクセス（公式）",
        "url": "https://mitsui-shopping-park.com/lalaport/anjo/access/",
        "kind": "facility"
      }
    ],
    "lastChecked": "2026-12-23",
    "confirmScope": "featured",
    "addedOn": "2026-12-23",
    "addedIn": "v460"
  },
  {
    "spotId": "lalaport-fukuoka",
    "name": "ららぽーと福岡",
    "prefecture": "福岡県",
    "city": "福岡市博多区",
    "address": "福岡県福岡市博多区那珂6-23-1",
    "lat": 33.565,
    "lng": 130.4387,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式のコラボ企画で施設名が明示（2027-01-08〜01-20、館内装飾・等身大パネル）。メンバーの来場は書かれていない。座標は国土地理院の住所検索（那珂六丁目23番）",
    "visit": "ok",
    "cautions": [
      "コラボは2027年1月8日〜1月20日の期間限定。施設ごとに内容が違うので、施設のイベントページで確かめてください",
      "営業時間・撮影のルールは施設に従い、ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "ららぽーと福岡 イベントページ（＝LOVE コラボの内容）",
        "url": "https://mitsui-shopping-park.com/lalaport/fukuoka/event/3702212.html",
        "kind": "facility"
      },
      {
        "label": "ららぽーと福岡 アクセス（公式）",
        "url": "https://mitsui-shopping-park.com/lalaport/fukuoka/access/",
        "kind": "facility"
      }
    ],
    "lastChecked": "2026-12-23",
    "confirmScope": "featured",
    "addedOn": "2026-12-23",
    "addedIn": "v460"
  },
  {
    "spotId": "lalaport-fujimi",
    "name": "ららぽーと富士見",
    "prefecture": "埼玉県",
    "city": "富士見市",
    "address": "埼玉県富士見市山室1-1313",
    "lat": 35.8587,
    "lng": 139.5479,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式のコラボ企画で施設名が明示（2027-01-08〜01-20、等身大パネル）。メンバーの来場は書かれていない。座標は国土地理院の住所検索（山室一丁目1313番地）",
    "visit": "ok",
    "cautions": [
      "コラボは2027年1月8日〜1月20日の期間限定。施設ごとに内容が違うので、施設のイベントページで確かめてください",
      "営業時間・撮影のルールは施設に従い、ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "ららぽーと富士見 イベントページ（＝LOVE コラボの内容）",
        "url": "https://mitsui-shopping-park.com/lalaport/fujimi/event/3702170.html",
        "kind": "facility"
      },
      {
        "label": "ららぽーと富士見 アクセス（公式）",
        "url": "https://mitsui-shopping-park.com/lalaport/fujimi/access/",
        "kind": "facility"
      }
    ],
    "lastChecked": "2026-12-23",
    "confirmScope": "featured",
    "addedOn": "2026-12-23",
    "addedIn": "v460"
  },
  {
    "spotId": "mitsui-outlet-park-iruma",
    "name": "三井アウトレットパーク 入間",
    "prefecture": "埼玉県",
    "city": "入間市",
    "address": "埼玉県入間市宮寺3169-1",
    "lat": 35.8115,
    "lng": 139.379,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式のコラボ企画の実施施設で、施設のイベントページに施設名つきで内容がある（2027-01-08〜01-20、フォトスポット（大型フォトバナー・ライブ会場風ののぼり）・ノベルティ・館内BGM）。メンバーの来場は書かれていない。座標は国土地理院の住所検索（宮寺3169番地）",
    "visit": "ok",
    "cautions": [
      "コラボは2027年1月8日〜1月20日の期間限定。メンバーの来場はありません（公式に書かれていない）。施設ごとに内容が違うので、施設のイベントページで確かめてください",
      "フォトスポットの場所は施設のイベントページで後日案内（2026-12-23 時点で未掲載）",
      "営業時間・撮影のルールは施設に従い、ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "三井アウトレットパーク 入間 イベントページ（＝LOVE コラボの内容：フォトスポット（大型フォトバナー・ライブ会場風ののぼり）・ノベルティ・館内BGM）",
        "url": "https://mitsui-shopping-park.com/mop/iruma/event/3701752.html",
        "kind": "facility"
      },
      {
        "label": "三井アウトレットパーク 入間 公式（所在地）",
        "url": "https://mitsui-shopping-park.com/mop/iruma/access/",
        "kind": "facility"
      }
    ],
    "lastChecked": "2026-12-23",
    "confirmScope": "featured",
    "addedOn": "2026-12-23",
    "addedIn": "v461"
  },
  {
    "spotId": "mitsui-outlet-park-tama-minami-osawa",
    "name": "三井アウトレットパーク 多摩南大沢",
    "prefecture": "東京都",
    "city": "八王子市",
    "address": "東京都八王子市南大沢1-600",
    "lat": 35.6156,
    "lng": 139.3795,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式のコラボ企画の実施施設で、施設のイベントページに施設名つきで内容がある（2027-01-08〜01-20、フォトスポット（大型フォトバナー・ライブ会場風ののぼり）・ノベルティ・館内BGM）。メンバーの来場は書かれていない。座標は国土地理院の住所検索（南大沢一丁目600番地）",
    "visit": "ok",
    "cautions": [
      "コラボは2027年1月8日〜1月20日の期間限定。メンバーの来場はありません（公式に書かれていない）。施設ごとに内容が違うので、施設のイベントページで確かめてください",
      "フォトスポットの場所は施設のイベントページで後日案内（2026-12-23 時点で未掲載）",
      "営業時間・撮影のルールは施設に従い、ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "三井アウトレットパーク 多摩南大沢 イベントページ（＝LOVE コラボの内容：フォトスポット（大型フォトバナー・ライブ会場風ののぼり）・ノベルティ・館内BGM）",
        "url": "https://mitsui-shopping-park.com/mop/tama/event/3701765.html",
        "kind": "facility"
      },
      {
        "label": "三井アウトレットパーク 多摩南大沢 公式（所在地）",
        "url": "https://mitsui-shopping-park.com/mop/tama/access/",
        "kind": "facility"
      }
    ],
    "lastChecked": "2026-12-23",
    "confirmScope": "featured",
    "addedOn": "2026-12-23",
    "addedIn": "v461"
  },
  {
    "spotId": "mitsui-outlet-park-okazaki",
    "name": "三井アウトレットパーク 岡崎",
    "prefecture": "愛知県",
    "city": "岡崎市",
    "address": "愛知県岡崎市舞木町字金森200",
    "lat": 34.901,
    "lng": 137.2502,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式のコラボ企画の実施施設で、施設のイベントページに施設名つきで内容がある（2027-01-08〜01-20、フォトスポット（大型フォトバナー・ライブ会場風ののぼり）・ノベルティ・館内BGM・メンバーのメッセージ動画の放映）。メンバーの来場は書かれていない。座標はOpenStreetMap の施設（国土地理院の住所検索は字までのため）",
    "visit": "ok",
    "cautions": [
      "コラボは2027年1月8日〜1月20日の期間限定。メンバーの来場はありません（公式に書かれていない）。施設ごとに内容が違うので、施設のイベントページで確かめてください",
      "フォトスポットの場所は施設のイベントページで後日案内（2026-12-23 時点で未掲載）",
      "営業時間・撮影のルールは施設に従い、ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "三井アウトレットパーク 岡崎 イベントページ（＝LOVE コラボの内容：フォトスポット（大型フォトバナー・ライブ会場風ののぼり）・ノベルティ・館内BGM・メンバーのメッセージ動画の放映）",
        "url": "https://mitsui-shopping-park.com/mop/okazaki/event/3701826.html",
        "kind": "facility"
      },
      {
        "label": "三井アウトレットパーク 岡崎 公式（所在地）",
        "url": "https://mitsui-shopping-park.com/mop/okazaki/",
        "kind": "facility"
      }
    ],
    "lastChecked": "2026-12-23",
    "confirmScope": "featured",
    "addedOn": "2026-12-23",
    "addedIn": "v461"
  },
  {
    "spotId": "mitsui-outlet-park-shiga-ryuo",
    "name": "三井アウトレットパーク 滋賀竜王",
    "prefecture": "滋賀県",
    "city": "蒲生郡竜王町",
    "address": "滋賀県蒲生郡竜王町大字薬師字砂山1178-694",
    "lat": 35.0583,
    "lng": 136.099,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式のコラボ企画の実施施設で、施設のイベントページに施設名つきで内容がある（2027-01-08〜01-20、フォトスポット（大型フォトバナー・ライブ会場風ののぼり）・ノベルティ・館内BGM）。メンバーの来場は書かれていない。座標はOpenStreetMap の施設（国土地理院の住所検索は大字までのため）",
    "visit": "ok",
    "cautions": [
      "コラボは2027年1月8日〜1月20日の期間限定。メンバーの来場はありません（公式に書かれていない）。施設ごとに内容が違うので、施設のイベントページで確かめてください",
      "フォトスポットの場所は施設のイベントページで後日案内（2026-12-23 時点で未掲載）",
      "営業時間・撮影のルールは施設に従い、ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "三井アウトレットパーク 滋賀竜王 イベントページ（＝LOVE コラボの内容：フォトスポット（大型フォトバナー・ライブ会場風ののぼり）・ノベルティ・館内BGM）",
        "url": "https://mitsui-shopping-park.com/mop/shiga/event/3701952.html",
        "kind": "facility"
      },
      {
        "label": "三井アウトレットパーク 滋賀竜王 公式（所在地）",
        "url": "https://mitsui-shopping-park.com/mop/shiga/access/",
        "kind": "facility"
      }
    ],
    "lastChecked": "2026-12-23",
    "confirmScope": "featured",
    "addedOn": "2026-12-23",
    "addedIn": "v461"
  },
  {
    "spotId": "mitsui-outlet-park-kurashiki",
    "name": "三井アウトレットパーク 倉敷",
    "prefecture": "岡山県",
    "city": "倉敷市",
    "address": "岡山県倉敷市寿町12-3",
    "lat": 34.604,
    "lng": 133.7612,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式のコラボ企画の実施施設で、施設のイベントページに施設名つきで内容がある（2027-01-08〜01-20、フォトスポット（大型フォトバナー・ライブ会場風ののぼり）・ノベルティ・館内BGM・館内装飾（施設のページ。特設ページの館内装飾の一覧には無い））。メンバーの来場は書かれていない。座標は国土地理院の住所検索（寿町12番）",
    "visit": "ok",
    "cautions": [
      "コラボは2027年1月8日〜1月20日の期間限定。メンバーの来場はありません（公式に書かれていない）。施設ごとに内容が違うので、施設のイベントページで確かめてください",
      "フォトスポットの場所は施設のイベントページで後日案内（2026-12-23 時点で未掲載）",
      "営業時間・撮影のルールは施設に従い、ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "三井アウトレットパーク 倉敷 イベントページ（＝LOVE コラボの内容：フォトスポット（大型フォトバナー・ライブ会場風ののぼり）・ノベルティ・館内BGM・館内装飾（施設のページ。特設ページの館内装飾の一覧には無い））",
        "url": "https://mitsui-shopping-park.com/mop/kurashiki/event/3702075.html",
        "kind": "facility"
      },
      {
        "label": "三井アウトレットパーク 倉敷 公式（所在地）",
        "url": "https://mitsui-shopping-park.com/mop/kurashiki/access/",
        "kind": "facility"
      }
    ],
    "lastChecked": "2026-12-23",
    "confirmScope": "featured",
    "addedOn": "2026-12-23",
    "addedIn": "v461"
  },
  {
    "spotId": "stellar-town-omiya",
    "name": "ステラタウン（大宮）",
    "prefecture": "埼玉県",
    "city": "さいたま市北区",
    "address": "埼玉県さいたま市北区宮原町1-854-1",
    "lat": 35.9327,
    "lng": 139.6224,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式のコラボ企画の実施施設で、施設のイベントページに施設名つきで内容がある（2027-01-08〜01-20、フォトスポット（大型フォトバナー・ライブ会場風ののぼり）・ノベルティ・館内BGM）。メンバーの来場は書かれていない。座標は国土地理院の住所検索（宮原町一丁目854番地）",
    "visit": "ok",
    "cautions": [
      "コラボは2027年1月8日〜1月20日の期間限定。メンバーの来場はありません（公式に書かれていない）。施設ごとに内容が違うので、施設のイベントページで確かめてください",
      "フォトスポットの場所は施設のイベントページで後日案内（2026-12-23 時点で未掲載）",
      "営業時間・撮影のルールは施設に従い、ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "ステラタウン（大宮） イベントページ（＝LOVE コラボの内容：フォトスポット（大型フォトバナー・ライブ会場風ののぼり）・ノベルティ・館内BGM）",
        "url": "https://www.stellartown.com/stellar/event/3702239.html",
        "kind": "facility"
      },
      {
        "label": "ステラタウン（大宮） 公式（所在地）",
        "url": "https://www.stellartown.com/stellar/access/",
        "kind": "facility"
      }
    ],
    "lastChecked": "2026-12-23",
    "confirmScope": "featured",
    "addedOn": "2026-12-23",
    "addedIn": "v461"
  },
  {
    "spotId": "lovela-bandai",
    "name": "ラブラ万代・ラブラ2（新潟）",
    "prefecture": "新潟県",
    "city": "新潟市中央区",
    "address": "新潟県新潟市中央区万代1-5-1（ラブラ2 は万代1-4-8）",
    "lat": 37.9173,
    "lng": 139.0563,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式のコラボ企画の実施施設で、施設のイベントページに施設名つきで内容がある（2027-01-08〜01-20、フォトスポット（大型フォトバナー・ライブ会場風ののぼり）・ノベルティ・館内BGM・メンバーのメッセージ動画の放映（ノベルティの引き換えはラブラ2 の2階））。メンバーの来場は書かれていない。座標は国土地理院の住所検索（万代一丁目5番。ラブラ万代の位置）",
    "visit": "ok",
    "cautions": [
      "コラボは2027年1月8日〜1月20日の期間限定。メンバーの来場はありません（公式に書かれていない）。施設ごとに内容が違うので、施設のイベントページで確かめてください",
      "フォトスポットの場所は施設のイベントページで後日案内（2026-12-23 時点で未掲載）",
      "営業時間・撮影のルールは施設に従い、ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "ラブラ万代・ラブラ2（新潟） イベントページ（＝LOVE コラボの内容：フォトスポット（大型フォトバナー・ライブ会場風ののぼり）・ノベルティ・館内BGM・メンバーのメッセージ動画の放映（ノベルティの引き換えはラブラ2 の2階））",
        "url": "https://mitsui-shopping-park.com/lovela-bandai/event/3702242.html",
        "kind": "facility"
      },
      {
        "label": "ラブラ万代・ラブラ2（新潟） 公式（所在地）",
        "url": "https://mitsui-shopping-park.com/lovela-bandai/access/",
        "kind": "facility"
      }
    ],
    "lastChecked": "2026-12-23",
    "confirmScope": "featured",
    "addedOn": "2026-12-23",
    "addedIn": "v461"
  },
  {
    "spotId": "tressa-yokohama",
    "name": "トレッサ横浜",
    "prefecture": "神奈川県",
    "city": "横浜市港北区",
    "address": "神奈川県横浜市港北区師岡町700",
    "lat": 35.5242,
    "lng": 139.6455,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式のコラボ企画の実施施設で、施設のイベントページに施設名つきで内容がある（2027-01-08〜01-20、フォトスポット（大型フォトバナー・ライブ会場風ののぼり）・ノベルティ・館内BGM・メンバーのメッセージ動画と過去のライブ映像の特別な動画の放映）。メンバーの来場は書かれていない。座標は国土地理院の住所検索（師岡町700番地）",
    "visit": "ok",
    "cautions": [
      "コラボは2027年1月8日〜1月20日の期間限定。メンバーの来場はありません（公式に書かれていない）。施設ごとに内容が違うので、施設のイベントページで確かめてください",
      "フォトスポットの場所は施設のイベントページで後日案内（2026-12-23 時点で未掲載）",
      "営業時間・撮影のルールは施設に従い、ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "トレッサ横浜 イベントページ（＝LOVE コラボの内容：フォトスポット（大型フォトバナー・ライブ会場風ののぼり）・ノベルティ・館内BGM・メンバーのメッセージ動画と過去のライブ映像の特別な動画の放映）",
        "url": "https://www.tressa-yokohama.jp/event/item_eventnews.jsp?id=785",
        "kind": "facility"
      }
    ],
    "lastChecked": "2026-12-23",
    "confirmScope": "featured",
    "addedOn": "2026-12-23",
    "addedIn": "v461"
  },
  {
    "spotId": "tokyo-dome-city-collab",
    "name": "東京ドームシティ（コラボの店舗・セントラルパーク）",
    "prefecture": "東京都",
    "city": "文京区",
    "address": "東京都文京区後楽1-3-61（東京ドームシティ）",
    "lat": 35.705,
    "lng": 139.7526,
    "precision": "area",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式のコラボ（2027-01-06〜01-21）。東京ドームシティの対象店舗のコラボメニューと、セントラルパークのイルミネーションツリーとのコラボ（01-18〜01-21）。メンバーの来場は書かれていない。座標は OpenStreetMap の東京ドームシティの範囲（店は複数あるので広い範囲）。2026-11-19 のイルミネーション点灯式（セントラルパーク芝生広場）には大谷映美里・山本杏奈が登壇（株式会社東京ドームの発表）",
    "visit": "ok",
    "cautions": [
      "コラボは2027年1月6日〜1月21日の期間限定（ツリーは1月18日〜21日）。コラボの期間中のメンバーの来場は公式に書かれていません（2026年11月19日のイルミネーション点灯式には大谷映美里・山本杏奈が登壇）。対象店舗とメニューは東京ドームシティの公式ページで確かめてください",
      "公演の日（1月19日・20日）はとても混みます。通路で立ち止まらず、ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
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
    "lastChecked": "2026-12-28",
    "confirmScope": "featured",
    "addedOn": "2026-12-23",
    "addedIn": "v461",
    "secondaryScopes": [
      "held-at"
    ]
  },
  {
    "spotId": "united-cinema-aquacity-odaiba",
    "name": "ユナイテッド・シネマ アクアシティお台場",
    "prefecture": "東京都",
    "city": "港区",
    "address": "東京都港区台場1-7-1 アクアシティお台場",
    "lat": 35.6278,
    "lng": 139.7735,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式 SCHEDULE に会場名（スクリーン1）と出演者。これから開催の予定（2027-01-10）。座標は OpenStreetMap のアクアシティお台場（国土地理院の住所検索は台場一丁目7番まで）",
    "visit": "ok",
    "cautions": [
      "上映会の日は、チケットを持った人だけが入れます。ほかの日も映画館のルールに従い、館内で撮影しないでください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 SCHEDULE（2027-01-10 TVアニメ『ガチャを回して仲間を増やす 最強の美少女軍団を作り上げろ』キャスト舞台挨拶付き先行上映会：会場・出演 野口衣織）",
        "url": "https://equal-love.jp/schedule/detail/12390",
        "kind": "official"
      }
    ],
    "lastChecked": "2026-12-23",
    "confirmScope": "held-at",
    "addedOn": "2026-12-23",
    "addedIn": "v461"
  },
  {
    "spotId": "purikura-land-noa-harajuku",
    "name": "プリクラLAND NOA（原宿・竹下通り）",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": "東京都渋谷区神宮前1-17-5 地下1階",
    "lat": 35.6714,
    "lng": 139.7037,
    "precision": "facility",
    "category": "youtube-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "公式の動画の題（「原宿ロケ#4」「プリクラ」）で、原宿のプリクラの店で撮った回だと分かる。店をプリクラLAND NOA とするのは、ファンのロケ地ブログ1件",
    "visit": "ok",
    "cautions": [
      "プリクラの店",
      "ファンの調査による推定です（公式の確認はありません）",
      "店の中は撮影のルールに従い、ほかの人が写り込まないようにしてください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（原宿ロケ#4 プリクラ）",
        "url": "https://miruwz7.blog.jp/archives/25143031.html",
        "kind": "fan-blog"
      },
      {
        "label": "イコノイジョイチャンネル（動画：原宿ロケ#4 プリクラ）",
        "url": "https://www.youtube.com/watch?v=tKylvEzJIG0",
        "kind": "official"
      },
      {
        "label": "プリクラランドNOA 公式（店舗案内・アクセス）",
        "url": "https://www.printclub.jp/access/",
        "kind": "facility"
      },
      {
        "label": "国土地理院 住所検索（神宮前一丁目17番5号）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E6%B8%8B%E8%B0%B7%E5%8C%BA%E7%A5%9E%E5%AE%AE%E5%89%8D1-17-5",
        "kind": "other"
      }
    ],
    "lastChecked": "2026-12-24",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-23",
    "addedIn": "v461",
    "uncertainty": "公式の動画の題・告知に店の名前は無い。ファンのブログも、どこで店を見分けたかを書いていない。原宿にはほかにもプリクラの店がある"
  },
  {
    "spotId": "tokyo-station-granroof",
    "name": "東京駅八重洲口 グランルーフ（歩行者デッキ）",
    "prefecture": "東京都",
    "city": "千代田区",
    "address": "東京都千代田区丸の内1-9-1（東京駅 八重洲南口側）",
    "lat": 35.6803,
    "lng": 139.7682,
    "precision": "facility",
    "category": "youtube-location",
    "groups": [
      "equal-love"
    ],
    "status": "fan-probable",
    "evidence": "公式の動画（瀧脇笙古・音嶋莉沙の「しょこりさんぽ」、題に「東京散歩」）。歩いた場所をグランルーフの歩行者デッキとするのは、ファンのロケ地ブログ1件（同じブログが挙げる TOKYO TORCH Park も東京駅のそば）。座標は OpenStreetMap のグランルーフ",
    "visit": "ok",
    "cautions": [
      "駅の歩行者デッキ（通路）です。立ち止まって通行の妨げにならないように",
      "ファンの調査による推定です（公式の確認はありません）",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "てゆーか、ロケ地ってどこ？（しょこりさんぽ 東京散歩）",
        "url": "https://miruwz7.blog.jp/archives/29975984.html",
        "kind": "fan-blog"
      },
      {
        "label": "イコノイジョイチャンネル（動画：しょこりさんぽ 東京散歩）",
        "url": "https://www.youtube.com/watch?v=CEES6m9G268",
        "kind": "official"
      }
    ],
    "lastChecked": "2026-12-24",
    "confirmScope": "fan-estimate",
    "addedOn": "2026-12-23",
    "addedIn": "v461",
    "uncertainty": "公式の動画の題・説明に場所の名前は無い。ファンのブログも、どの場面か・どこで見分けたかを書いていない。デッキは長さ約230mで、どこで撮ったかも分からない"
  },
  {
    "spotId": "colorful-town-gifu",
    "name": "カラフルタウン岐阜",
    "prefecture": "岐阜県",
    "city": "岐阜市",
    "address": "岐阜県岐阜市柳津町丸野3-3-6",
    "lat": 35.364,
    "lng": 136.7286,
    "precision": "facility",
    "category": "collab-shop",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "公式のコラボ企画の実施施設で、施設のイベントページに施設名つきで内容がある（2027-01-08〜01-20、フォトスポット（大型フォトバナー・ライブ会場風ののぼり）・ノベルティ・館内BGM・メンバーのメッセージ動画と過去のライブ映像の特別な動画の放映。場所は1階のレインボーコート・スポーツDEPO前）。メンバーの来場は書かれていない。座標は国土地理院の住所検索（柳津町丸野三丁目3番地）",
    "visit": "ok",
    "cautions": [
      "コラボは2027年1月8日〜1月20日の期間限定。メンバーの来場はありません（公式に書かれていない）。施設ごとに内容が違うので、施設のイベントページで確かめてください",
      "施設のイベントページは、くわしい実施場所を「後日、本ページにてご案内」としている（2026-12-25 時点の案内は1階のレインボーコート・スポーツDEPO前。ノベルティの引き換えは特設カウンター 10:00〜18:30）",
      "営業時間・撮影のルールは施設に従い、ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（2026-12-18 東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ：実施施設と期間 2027-01-08〜01-20。カラフルタウン岐阜でも開催）",
        "url": "https://equal-love.jp/news/detail/12569",
        "kind": "official"
      },
      {
        "label": "カラフルタウン岐阜 イベントページ（＝LOVE コラボの内容：フォトスポット（大型フォトバナー・ライブ会場風ののぼり）・ノベルティ（引き換えは1階 スポーツDEPO前の特設カウンター）・館内BGM・メンバーのメッセージ動画と過去のライブ映像の特別な動画の放映）",
        "url": "https://www.colorfultown.jp/eventnews/detail/261218.html",
        "kind": "facility"
      },
      {
        "label": "カラフルタウン岐阜 公式（所在地）",
        "url": "https://www.colorfultown.jp/access/",
        "kind": "facility"
      }
    ],
    "lastChecked": "2026-12-25",
    "confirmScope": "featured",
    "addedOn": "2026-12-25",
    "addedIn": "v465"
  },
  {
    "spotId": "tohocinemas-hibiya",
    "name": "TOHOシネマズ 日比谷（スクリーン12・東京宝塚ビル地下）",
    "prefecture": "東京都",
    "city": "千代田区",
    "address": "東京都千代田区有楽町1-1-3 東京宝塚ビル地下",
    "lat": 35.673,
    "lng": 139.7592,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトに会場名と日付がある（2026-06-12 映画『おそ松さん 人類クズ化計画!!!!!?』初日舞台挨拶＆全国同時生中継）。座標は Wikipedia「東京宝塚ビル」（国土地理院の住所検索は一丁目1番までしか当たらない）",
    "visit": "ok",
    "cautions": [
      "映画館。見るには鑑賞券が要る。舞台挨拶は終わった催し",
      "館内での撮影は劇場のルールに従う（上映中の撮影は禁止）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/11546、2026-06-12：会場 TOHOシネマズ日比谷 スクリーン12・登壇者 野口衣織）",
        "url": "https://equal-love.jp/schedule/detail/11546",
        "kind": "official"
      },
      {
        "label": "TOHOシネマズ 日比谷 公式（劇場の案内）",
        "url": "https://www.tohotheater.jp/theater/081/",
        "kind": "facility"
      },
      {
        "label": "座標（ja.wikipedia.org「東京宝塚ビル」）",
        "url": "https://ja.wikipedia.org/wiki/東京宝塚ビル",
        "kind": "other"
      }
    ],
    "lastChecked": "2026-12-27",
    "confirmScope": "held-at",
    "addedOn": "2026-12-27",
    "addedIn": "v470"
  },
  {
    "spotId": "ginza-base-granbell",
    "name": "銀座 BASE GRANBELL（グランベルスクエア B2F・B3F）",
    "prefecture": "東京都",
    "city": "中央区",
    "address": "東京都中央区銀座7-2-18 グランベルスクエア B2F・B3F",
    "lat": 35.6708,
    "lng": 139.76,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトに会場名と日付がある（2025-12-14 GOBOU FES. 2025 -吉田尚記 50th Anniversary-）。座標は国土地理院の住所検索（東京都中央区銀座七丁目2-18）",
    "visit": "outside-only",
    "cautions": [
      "催しの日以外は中に入れない。外から見るだけ",
      "公演・イベントの日は周辺が混雑する"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/10384、2025-12-14：会場 銀座 BASE GRANBELL・出演 野口衣織）",
        "url": "https://equal-love.jp/schedule/detail/10384",
        "kind": "official"
      },
      {
        "label": "BASE GRANBELL 公式（所在地）",
        "url": "https://basegranbell.jp/",
        "kind": "facility"
      },
      {
        "label": "国土地理院 住所検索（東京都中央区銀座七丁目2-18）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E4%B8%AD%E5%A4%AE%E5%8C%BA%E9%8A%80%E5%BA%A7%E4%B8%83%E4%B8%81%E7%9B%AE2-18",
        "kind": "other"
      }
    ],
    "lastChecked": "2026-12-27",
    "confirmScope": "held-at",
    "addedOn": "2026-12-27",
    "addedIn": "v470"
  },
  {
    "spotId": "emiterrace-tokorozawa",
    "name": "エミテラス所沢（2F TOKOROZAWA e-CUBE）",
    "prefecture": "埼玉県",
    "city": "所沢市",
    "address": "埼玉県所沢市東住吉10-1",
    "lat": 35.7852,
    "lng": 139.4708,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトに会場名と日付がある（2025-04-29 FM NACK5「カメレオンパーティー」公開収録）。座標は国土地理院の住所検索（埼玉県所沢市東住吉10-1・東住吉10番の代表点）",
    "visit": "ok",
    "cautions": [
      "営業中の商業施設。営業時間は施設の案内で確かめる",
      "撮影は施設のルールに従い、ほかの人が写り込まないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/9820、2025-04-29：会場 エミテラス所沢 2F TOKOROZAWA e-CUBE・出演 大場花菜）",
        "url": "https://equal-love.jp/schedule/detail/9820",
        "kind": "official"
      },
      {
        "label": "エミテラス所沢 公式（営業時間・施設案内。TOKOROZAWA e-CUBE は 2F の吹き抜けの広場）",
        "url": "https://et-ge-tokorozawa.com/guide/",
        "kind": "facility"
      },
      {
        "label": "国土地理院 住所検索（埼玉県所沢市東住吉10-1）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E5%9F%BC%E7%8E%89%E7%9C%8C%E6%89%80%E6%B2%A2%E5%B8%82%E6%9D%B1%E4%BD%8F%E5%90%8910-1",
        "kind": "other"
      }
    ],
    "lastChecked": "2026-12-27",
    "confirmScope": "held-at",
    "addedOn": "2026-12-27",
    "addedIn": "v470"
  },
  {
    "spotId": "kitazawa-town-hall",
    "name": "北沢タウンホール（北沢区民会館）",
    "prefecture": "東京都",
    "city": "世田谷区",
    "address": "東京都世田谷区北沢2-8-18",
    "lat": 35.6621,
    "lng": 139.67,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトに会場名と日付がある（2025-05-29 高木豊のプロ野球大会議2025 セ・リーグ編）。座標は国土地理院の住所検索（東京都世田谷区北沢二丁目8-18）",
    "visit": "outside-only",
    "cautions": [
      "催しの日以外は中に入れない。外から見るだけ",
      "公演・イベントの日は周辺が混雑する"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/9913、2025-05-29：会場 北沢タウンホール・出演 瀧脇笙古）",
        "url": "https://equal-love.jp/schedule/detail/9913",
        "kind": "official"
      },
      {
        "label": "北沢タウンホール 公式（世田谷区立北沢区民会館）",
        "url": "https://www.setagaya.co.jp/kuminkaikan/kitazawatownhall/",
        "kind": "facility"
      },
      {
        "label": "国土地理院 住所検索（東京都世田谷区北沢二丁目8-18）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E4%B8%96%E7%94%B0%E8%B0%B7%E5%8C%BA%E5%8C%97%E6%B2%A2%E4%BA%8C%E4%B8%81%E7%9B%AE8-18",
        "kind": "other"
      }
    ],
    "lastChecked": "2026-12-27",
    "confirmScope": "held-at",
    "addedOn": "2026-12-27",
    "addedIn": "v470"
  },
  {
    "spotId": "suntory-hall",
    "name": "サントリーホール（ブルーローズ・小ホール）",
    "prefecture": "東京都",
    "city": "港区",
    "address": "東京都港区赤坂1-13-1",
    "lat": 35.6667,
    "lng": 139.7414,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトに会場名と日付がある（2024-07-09 朗読劇「THE MOST DISTANT DAY FROM YOU」）。座標は国土地理院の住所検索（東京都港区赤坂一丁目13-1・赤坂一丁目13番の代表点）",
    "visit": "outside-only",
    "cautions": [
      "催しの日以外は中に入れない。外から見るだけ",
      "公演・イベントの日は周辺が混雑する"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/8409、2024-07-09：会場 サントリーホール ブルーローズ（小ホール）・出演 諸橋沙夏）",
        "url": "https://equal-love.jp/schedule/detail/8409",
        "kind": "official"
      },
      {
        "label": "サントリーホール 公式",
        "url": "https://www.suntory.co.jp/suntoryhall/",
        "kind": "facility"
      },
      {
        "label": "国土地理院 住所検索（東京都港区赤坂一丁目13-1）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E6%B8%AF%E5%8C%BA%E8%B5%A4%E5%9D%82%E4%B8%80%E4%B8%81%E7%9B%AE13-1",
        "kind": "other"
      }
    ],
    "lastChecked": "2026-12-27",
    "confirmScope": "held-at",
    "addedOn": "2026-12-27",
    "addedIn": "v470"
  },
  {
    "spotId": "theater-alpha-tokyo",
    "name": "シアター・アルファ東京（EAST GALLERY B1F）",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": "東京都渋谷区東3-24-7 EAST GALLERY B1F",
    "lat": 35.649,
    "lng": 139.7094,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトに会場名と日付がある（2024-11-30 朗読劇「刻め！秒針よりも速く！！」（ゲスト出演））。座標は国土地理院の住所検索（東京都渋谷区東三丁目24-7）",
    "visit": "outside-only",
    "cautions": [
      "催しの日以外は中に入れない。外から見るだけ",
      "公演・イベントの日は周辺が混雑する"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/9110、2024-11-30：会場 シアター・アルファ東京・ゲスト出演 諸橋沙夏）",
        "url": "https://equal-love.jp/schedule/detail/9110",
        "kind": "official"
      },
      {
        "label": "シアター・アルファ東京 公式",
        "url": "https://www.alpha-tk.com/",
        "kind": "facility"
      },
      {
        "label": "国土地理院 住所検索（東京都渋谷区東三丁目24-7）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E6%B8%8B%E8%B0%B7%E5%8C%BA%E6%9D%B1%E4%B8%89%E4%B8%81%E7%9B%AE24-7",
        "kind": "other"
      }
    ],
    "lastChecked": "2026-12-27",
    "confirmScope": "held-at",
    "addedOn": "2026-12-27",
    "addedIn": "v470"
  },
  {
    "spotId": "nagoya-fukiage-hall",
    "name": "名古屋市中小企業振興会館 吹上ホール",
    "prefecture": "愛知県",
    "city": "名古屋市千種区",
    "address": "愛知県名古屋市千種区吹上2-6-3",
    "lat": 35.1593,
    "lng": 136.9303,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトに会場名と日付がある（2024-07-18 17thシングル「絶対アイドル辞めないで」スペシャルリリースイベント（名古屋・グループお見送り会））。座標は国土地理院の住所検索（愛知県名古屋市千種区吹上二丁目6-3）",
    "visit": "outside-only",
    "cautions": [
      "催しの日以外は中に入れない。外から見るだけ",
      "公演・イベントの日は周辺が混雑する"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/8639、2024-07-18：名古屋市中小企業振興会館 吹上ホール 第1ファッション展示場・参加 齋藤樹愛羅／髙松瞳／諸橋沙夏）",
        "url": "https://equal-love.jp/schedule/detail/8639",
        "kind": "official"
      },
      {
        "label": "吹上ホール 公式（名古屋市中小企業振興会館）",
        "url": "https://www.nipc.or.jp/fukiage/",
        "kind": "facility"
      },
      {
        "label": "国土地理院 住所検索（愛知県名古屋市千種区吹上二丁目6-3）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%84%9B%E7%9F%A5%E7%9C%8C%E5%90%8D%E5%8F%A4%E5%B1%8B%E5%B8%82%E5%8D%83%E7%A8%AE%E5%8C%BA%E5%90%B9%E4%B8%8A%E4%BA%8C%E4%B8%81%E7%9B%AE6-3",
        "kind": "other"
      }
    ],
    "lastChecked": "2026-12-27",
    "confirmScope": "held-at",
    "addedOn": "2026-12-27",
    "addedIn": "v470"
  },
  {
    "spotId": "yunika-vision",
    "name": "ユニカビジョン（西武新宿駅前・ユニカビル壁面）",
    "prefecture": "東京都",
    "city": "新宿区",
    "address": "東京都新宿区新宿3-23-7（ユニカビル壁面・靖国通り沿い）",
    "lat": 35.6934,
    "lng": 139.7005,
    "precision": "facility",
    "category": "exhibition",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトに会場名と日付がある（2026-10-14 ＝LOVE 特集の放映（8周年ツアー FINAL in 横浜スタジアムの映像商品の発売記念））。座標は国土地理院の住所検索（東京都新宿区新宿三丁目23-7）",
    "visit": "ok",
    "cautions": [
      "街頭の大型ビジョン。＝LOVE の特集の放映は 2026年10月14日〜20日で終わっている",
      "見るときは歩道で立ち止まり続けず、通行のじゃまにならないようにする"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式 NEWS（news/detail/12259、2026-10-13：放映場所 西武新宿駅前 ユニカビジョン・期間 2026-10-14〜10-20）",
        "url": "https://equal-love.jp/news/detail/12259",
        "kind": "official"
      },
      {
        "label": "ユニカビジョン 公式",
        "url": "https://www.yunikavision.jp/",
        "kind": "facility"
      },
      {
        "label": "国土地理院 住所検索（東京都新宿区新宿三丁目23-7）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E6%96%B0%E5%AE%BF%E5%8C%BA%E6%96%B0%E5%AE%BF%E4%B8%89%E4%B8%81%E7%9B%AE23-7",
        "kind": "other"
      }
    ],
    "lastChecked": "2026-12-27",
    "confirmScope": "featured",
    "addedOn": "2026-12-27",
    "addedIn": "v470"
  },
  {
    "spotId": "nhk-osaka-hall",
    "name": "NHK大阪ホール（NHK大阪放送会館）",
    "prefecture": "大阪府",
    "city": "大阪市中央区",
    "address": "大阪府大阪市中央区大手前4-1-20（NHK大阪放送会館）",
    "lat": 34.6831,
    "lng": 135.5199,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "NHK大阪放送局の公式Xに「NHK大阪ホールから生放送」と出演者（=LOVE、2025-08-26 NHK「うたコン」生放送（＝LOVE 初出演））。＝LOVE 公式サイトのスケジュールに出演。座標は国土地理院の住所検索（大阪府大阪市中央区大手前四丁目1-20）",
    "visit": "outside-only",
    "cautions": [
      "催しの日以外は中に入れない。外から見るだけ",
      "公演・イベントの日は周辺が混雑する",
      "放送局の建物。入れるのは公開番組・催しの観覧のときだけ（NHK の案内に従う）"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/10240、2025-08-26：NHK「うたコン」※＝LOVE）",
        "url": "https://equal-love.jp/schedule/detail/10240",
        "kind": "official"
      },
      {
        "label": "NHK大阪放送局 公式X（2025-08-26：「うたコン」を NHK大阪ホールから生放送中）",
        "url": "https://x.com/nhk_osaka_JOBK/status/1960297469369298969",
        "kind": "tv"
      },
      {
        "label": "国土地理院 住所検索（大阪府大阪市中央区大手前四丁目1-20）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E5%A4%A7%E9%98%AA%E5%BA%9C%E5%A4%A7%E9%98%AA%E5%B8%82%E4%B8%AD%E5%A4%AE%E5%8C%BA%E5%A4%A7%E6%89%8B%E5%89%8D%E5%9B%9B%E4%B8%81%E7%9B%AE1-20",
        "kind": "other"
      },
      {
        "label": "Wikipedia「NHK大阪放送局」（建物・所在地）",
        "url": "https://ja.wikipedia.org/wiki/NHK大阪放送局",
        "kind": "other"
      }
    ],
    "lastChecked": "2026-12-28",
    "confirmScope": "held-at",
    "addedOn": "2026-12-28",
    "addedIn": "v471"
  },
  {
    "spotId": "new-national-theatre-tokyo",
    "name": "新国立劇場",
    "prefecture": "東京都",
    "city": "渋谷区",
    "address": "東京都渋谷区本町1-1-1（京王新線 初台駅 中央口 直結）",
    "lat": 35.682,
    "lng": 139.6871,
    "precision": "facility",
    "category": "event-venue",
    "groups": [
      "equal-love"
    ],
    "status": "confirmed",
    "evidence": "＝LOVE 公式サイトのスケジュールに「輝く！日本レコード大賞」の出演（2025-12-30・2026-12-30）。会場が東京・新国立劇場であることは報道（マイナビニュース 2025-12-31、モデルプレス 2026-12-30）。所在地は新国立劇場の公式のアクセスのページ、座標は国土地理院の住所検索（東京都渋谷区本町一丁目1-1）",
    "visit": "outside-only",
    "cautions": [
      "劇場。レコード大賞の観覧は番組の募集に当たった人だけ。中に入れる時間・場所は新国立劇場の案内で確かめてください",
      "公演の日は初台駅・劇場のまわりが混雑する",
      "ほかの人が写り込まないように撮影してください"
    ],
    "closed": null,
    "sources": [
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/12540、2026-12-30：TBS系「第68回 輝く！日本レコード大賞」※＝LOVE）",
        "url": "https://equal-love.jp/schedule/detail/12540",
        "kind": "official"
      },
      {
        "label": "＝LOVE 公式サイト スケジュール（schedule/detail/11004、2025-12-30：TBS系「第67回 輝く！日本レコード大賞」※＝LOVE）",
        "url": "https://equal-love.jp/schedule/detail/11004",
        "kind": "official"
      },
      {
        "label": "新国立劇場 公式 アクセス（所在地：東京都渋谷区本町1丁目1番1号・初台駅 中央口 直結）",
        "url": "https://www.nntt.jac.go.jp/access/",
        "kind": "facility"
      },
      {
        "label": "国土地理院 住所検索（東京都渋谷区本町一丁目1-1）",
        "url": "https://msearch.gsi.go.jp/address-search/AddressSearch?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E6%B8%8B%E8%B0%B7%E5%8C%BA%E6%9C%AC%E7%94%BA%E4%B8%80%E4%B8%81%E7%9B%AE1-1",
        "kind": "other"
      }
    ],
    "lastChecked": "2027-01-01",
    "confirmScope": "held-at",
    "addedOn": "2027-01-01",
    "addedIn": "v473"
  }
];
