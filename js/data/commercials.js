// 【2026-10-23新設・本人指示】CM・広告・企業コラボのデータ（個人ページ「CM・広告・企業コラボ」と、
// 「＝LOVEについて」の「CM・広告・企業コラボ（＝LOVE名義）」の両方から参照する、1件＝1作品の正規データ）。
//
// ■ 構造
//   1つのCMに複数メンバーが出ていても、作品ごとに1件だけ書き、出演者は memberIds に並べる
//   （例：ソフトバンク Galaxy Z は大谷映美里・佐々木舞香・野口衣織の3人 → 3人の個人ページに同じ1件が出る）。
//   ＝LOVE名義の案件は isGroup: true にし、個人ページには複製せず「＝LOVEについて」に1か所だけ載せる
//   （同じ情報が10か所に散らばって更新が大変になるのを防ぐため）。
//   【2026-10-23追加】isGroup は「＝LOVE名義のグループ案件」という意味で、「今の10人全員が出演した」という意味ではない。
//   出演範囲は groupParticipation で区別する（当時の人数は members.js の加入日・卒業日から画面側で自動計算）：
//     "all"         … 公式情報で当時のメンバー全員の参加が確認できた
//     "group"       … ＝LOVE名義の案件（全員かどうかまでは公式情報に書かれていない）
//     "unspecified" … ＝LOVE名義だが、出演メンバーを公式情報から特定できない（例：ululisのWEB CM）
//   グループ案件の中で特定のメンバーが重要な役割を担った場合は featuredMembers に書く
//   （例：ひざつき製菓のパッケージイラスト＝大場花菜 → 大場花菜の個人ページにも同じ1件が出る）。
//   元メンバーは名前に「元メンバー」等のバッジを付けない（本人指示）。
//
// ■ 掲載ルール（本人指示）
//   ・＝LOVE公式／企業公式／公式プレスリリースで出演が確認できたものだけ載せる。推測では足さない。
//   ・kind は「テレビCM」「WebCM」「PR動画」「アンバサダー」「イメージキャラクター」「Webモデル」
//     「商品共同開発」「コラボ商品」「コラボキャンペーン」等を区別して書く（CMでないものをCMと断定しない）。
//   ・通常のテレビ出演・雑誌掲載・通常の物販・CDの販促、会場コラボ・景品中心の企画は載せない
//     （企業・団体の宣伝やPRに実際に参加したものに限る。2026-10-23 本人指示）。
//   ・公開状態を確認できない動画のURLは載せず、＝LOVE公式情報から辿る形にする。
//   ・放送・公開が終わっても「出演実績」として残す。「放送中」とは書かない（確認できないため）。
//   ・date が未来なら、画面上は自動で「〜開始予定」と表示する（js/commercialsSection.js）。
//   ・期間が公式に書かれている場合だけ endDate を書く（画面では「開始日〜終了日」と表示）。
//   ・【2026-12-04追加】キャンペーンキャラクター・アンバサダー・イメージキャラクターで、公式で「今も続いている役目」と
//     確かめたものだけ currentRole: true を書く。出演メンバーの「今の主な活動」にも、同じ1件を参照して出す
//     （membersScreen.js の getCurrentRoleActivities。データは複製しない・件数は CM・広告の欄で数える）。
//     公式の endDate を過ぎたら出さない。役目が終わったと分かったら currentRole を消す。
//
// ■ 新しいCMが決まったとき
//   この配列に1件足すだけでよい（並びは date の新しい順に自動で決まる）。

const ID = {
  otani: "otani-emiri",
  oba: "oba-hana",
  otoshima: "otoshima-risa",
  sasaki: "sasaki-maika",
  takamatsu: "takamatsu-hitomi",
  saito: "saito-kiara",
  noguchi: "noguchi-iori",
  morohashi: "morohashi-sana",
  yamamoto: "yamamoto-anna",
};

export const COMMERCIAL_KIND = {
  TV: "テレビCM",
  WEB: "WebCM",
  TV_WEB: "テレビCM・WebCM",
  REGIONAL_TV: "テレビCM（地域限定）",
  PR_VIDEO: "PR動画",
  TIE_UP: "企業タイアップ",
  CAMPAIGN: "キャンペーン",
  // 【2026-10-23追加】CM以外の企業・団体の広告・コラボを正しく区別するための種別
  COLLAB_CAMPAIGN: "コラボキャンペーン",
  SALES_CAMPAIGN: "販促キャンペーン",
  AMBASSADOR: "アンバサダー",
  IMAGE_CHARACTER: "イメージキャラクター",
  CAMPAIGN_CHARACTER: "キャンペーンキャラクター",
  WEB_MODEL: "Webモデル",
  PRODUCT_DEVELOPMENT: "商品共同開発",
  COLLAB_PRODUCT: "コラボ商品",
  COLLAB: "企業コラボ",
};

// グループ案件の出演範囲（上の説明を参照）
export const GROUP_PARTICIPATION = {
  ALL: "all",
  GROUP: "group",
  UNSPECIFIED: "unspecified",
};

const EL = "＝LOVE公式情報";
const VERIFIED = "2026-10-23";

export const COMMERCIALS = [
  // ===================== ＝LOVE名義（グループ案件） =====================
  {
    id: "cm-group-hotpepper-beauty-2026",
    isGroup: true,
    groupParticipation: GROUP_PARTICIPATION.GROUP,
    brand: "ホットペッパービューティー",
    title: "【＝LOVE×ホットペッパービューティー】〜一緒に、ラブな自分になろ？篇〜",
    kind: COMMERCIAL_KIND.WEB,
    date: "2026-09-09",
    description: "＝LOVEの『超特急逃走中』をBGMに、メンバーが楽屋でヘアを整えてステージに立つまでを描いた60秒のWebCM。メイキング・インタビュー動画も公開。",
    links: [
      { label: EL, url: "https://equal-love.jp/news/detail/11930" },
      { label: "CMを見る", url: "https://youtu.be/-Xnk1H9gHMQ" },
    ],
    sourceUrls: ["https://equal-love.jp/news/detail/11930", "https://www.atpress.ne.jp/news/630669"],
    lastVerifiedDate: VERIFIED,
  },
  {
    id: "cm-group-mcdonalds-viva-world-mac-2026",
    isGroup: true,
    // ＝LOVE公式の発表で「＝LOVE全員でのマクドナルド初出演」
    groupParticipation: GROUP_PARTICIPATION.ALL,
    brand: "日本マクドナルド「VIVA！ワールドマック」",
    title: "「VIVA！ワールドマックを食べられる」",
    kind: COMMERCIAL_KIND.WEB,
    date: "2026-06-17",
    description: "＝LOVE全員でのマクドナルド初出演。『ラブソングに襲われる』を替え歌でセルフカバーし、限定ユニフォーム姿でMVをオマージュした。",
    // 動画URLは公開状態を確認できなかった（ログイン要求）ため載せず、＝LOVE公式情報から辿る形にしている
    links: [{ label: EL, url: "https://equal-love.jp/news/detail/11599" }],
    sourceUrls: ["https://equal-love.jp/news/detail/11599", "https://www.thefirsttimes.jp/news/0000829545/"],
    lastVerifiedDate: VERIFIED,
  },
  {
    // 以前は js/data/groupActivities.js（グループ活動）にあったものを、CM・広告欄へ移した（同じ作品の二重表示を避けるため）。
    id: "cm-group-mynumber-card-2026",
    isGroup: true,
    groupParticipation: GROUP_PARTICIPATION.GROUP,
    brand: "政府広報（内閣府大臣官房政府広報室・デジタル庁）",
    title: "「まだまだマイナー？マイナカード」",
    kind: COMMERCIAL_KIND.TV_WEB,
    date: "2026-03-02",
    description: "マイナンバーカード利用促進キャンペーンのオリジナルソング・CMで、＝LOVEにとってグループ初のテレビCM。PRキャラクター「マイナちゃん」と共演し、3月9日からは動画配信サービスでWebCMも展開。作詞：服部隆幸、作曲：小池竜暉・菊池博人、編曲：菊池博人、振付：槙田紗子。",
    links: [
      { label: "PVを見る", url: "https://www.youtube.com/watch?v=93iIH0_e1QM" },
      { label: "特設サイト", url: "https://www.gov-online.go.jp/tokusyu/mynumber/" },
    ],
    sourceUrls: [
      "https://www.gov-online.go.jp/tokusyu/mynumber/",
      "https://equal-love.jp/news/detail/11249",
      "https://www.youtube.com/watch?v=93iIH0_e1QM",
      "https://www.oricon.co.jp/news/2439020/full/",
      "https://prtimes.jp/main/html/rd/p/000000001.000178844.html",
    ],
    lastVerifiedDate: VERIFIED,
  },
  {
    id: "tieup-group-rohto-lycee-2024",
    isGroup: true,
    // メンバー全員分のアイムービーが公開された
    groupParticipation: GROUP_PARTICIPATION.ALL,
    brand: "ロート製薬「ロートリセ」",
    title: "ロートリセ×＝LOVE「ときめくアイドルアイムービー」",
    kind: COMMERCIAL_KIND.TIE_UP,
    date: "2024-12-24",
    description: "目薬ブランド「ロートリセ」とのタイアップ。メンバー全員分の「ときめくアイドルアイムービー」が公開された。",
    links: [{ label: EL, url: "https://equal-love.jp/news/detail/9504" }],
    sourceUrls: ["https://equal-love.jp/news/detail/9504", "https://x.com/Equal_LOVE_12/status/1871406102208024846"],
    lastVerifiedDate: VERIFIED,
  },
  {
    id: "tieup-group-ululis-2024",
    isGroup: true,
    // 【2026-10-23再確認】＝LOVE公式・ululis公式とも出演メンバーの記載が無く、全員か一部かを特定できないため「全員出演」とは断定しない
    groupParticipation: GROUP_PARTICIPATION.UNSPECIFIED,
    brand: "ululis（ウルリス）「Water in Matomake」",
    title: "ululis「Water in Matomake」タイアップ",
    kind: COMMERCIAL_KIND.TIE_UP,
    date: "2024-07-10",
    description: "ヘアケアブランドululisの新作まとめ髪スティック（2024年7月17日PLAZA先行発売、8月1日全国発売）とのタイアップ。各種SNSでのWEB CMなどの特別コンテンツ公開が告知された。",
    links: [{ label: EL, url: "https://equal-love.jp/news/detail/8632" }],
    sourceUrls: ["https://equal-love.jp/news/detail/8632", "https://x.com/ululis_pr/status/1810952074202599683"],
    lastVerifiedDate: VERIFIED,
  },
  {
    id: "cm-group-meiji-essel-supercup-2024",
    isGroup: true,
    groupParticipation: GROUP_PARTICIPATION.GROUP,
    brand: "明治 エッセル スーパーカップ",
    title: "「スーパーカップがある瞬間＝LOVE」",
    kind: COMMERCIAL_KIND.WEB,
    date: "2024-07-08",
    endDate: "2024-08-30",
    description: "メンバーが“アイドルではない世界のもう1人のわたし”を演じるオリジナルWEB CMと、対象商品から見られるAR動画のコラボ企画（2024年7月8日〜8月30日）。",
    links: [
      { label: EL, url: "https://equal-love.jp/news/detail/8617" },
      { label: "明治の発表", url: "https://www.meiji.co.jp/corporate/pressrelease/2024/0704_02/index.html" },
    ],
    sourceUrls: ["https://equal-love.jp/news/detail/8617", "https://www.meiji.co.jp/corporate/pressrelease/2024/0704_02/index.html"],
    lastVerifiedDate: VERIFIED,
  },
  {
    // 【2026-12-16 v453 research2・本人の指示 §10】v452 では「配信・景品の企画」として入れていなかったが、
    // 公式の題名が「コラボキャンペーン」で、メンバーがアプリの中の配信に実際に出ている（メイプルストーリーのコラボと同じ形）ため、
    // 既存の「コラボキャンペーン」に入れた（新しい分類は作らない）。公式の告知に「全員」とは書かれていないので＝LOVE名義（GROUP）。
    id: "collab-group-lispa-2025",
    isGroup: true,
    groupParticipation: GROUP_PARTICIPATION.GROUP,
    brand: "リスパ", // 質問AI はブランド名の「」より前を語として使うので、「アプリ」だけが語にならないよう名前だけにする
    title: "＝LOVE × リスパ コラボキャンペーン",
    kind: COMMERCIAL_KIND.COLLAB_CAMPAIGN,
    date: "2025-08-17",
    endDate: "2025-08-22",
    description: "アプリ「リスパ」の＝LOVEチャンネルでプレイリストを配信。8月17日〜21日のうち4日はメンバー3人ずつの生配信「イコラブと超特急準備中inリスパ」、22日は＝LOVEの映像生配信「イコラブと内緒バナシinリスパ」。Xでの応募による抽選のサイン入りチェキのプレゼントもあった。",
    links: [{ label: EL, url: "https://equal-love.jp/schedule/detail/10228" }],
    sourceUrls: ["https://equal-love.jp/schedule/detail/10228", "https://equal-love.jp/schedule/detail/10232"],
    lastVerifiedDate: "2026-12-16",
  },
  {
    id: "campaign-group-acecook-harusame-2023",
    isGroup: true,
    groupParticipation: GROUP_PARTICIPATION.GROUP,
    brand: "エースコック「スープはるさめ」",
    // 【2026-10-23】以前は2023年・2024年を1件にまとめていたが、公式に「第二弾」と書かれた別企画のため2件に分けた
    title: "スープはるさめ＝LOVEキャンペーン（第1弾）",
    kind: COMMERCIAL_KIND.COLLAB_CAMPAIGN,
    date: "2023-05-01",
    endDate: "2023-05-31",
    description: "スープはるさめ全品が対象のコラボキャンペーン。応募するとメンバーの直筆サイン入りワイドチェキやアクリルスタンドが当たり、応募者全員にメンバーの壁紙をプレゼント。2024年に第2弾を実施。",
    links: [{ label: EL, url: "https://equal-love.jp/news/detail/6592" }],
    sourceUrls: ["https://equal-love.jp/news/detail/6592"],
    lastVerifiedDate: VERIFIED,
  },
  {
    id: "campaign-group-acecook-harusame-2024",
    isGroup: true,
    groupParticipation: GROUP_PARTICIPATION.GROUP,
    brand: "エースコック「スープはるさめ」",
    title: "はるさめ＝LOVEキャンペーン（第2弾）",
    kind: COMMERCIAL_KIND.COLLAB_CAMPAIGN,
    date: "2024-05-01",
    endDate: "2024-06-30",
    description: "2023年に続くコラボキャンペーン第2弾。スープはるさめ・福福彩菜・ヌードルはるさめが対象で、A賞はステッカーと「＝LOVE 7周年コンサート」への招待（10組20名）。",
    links: [
      { label: EL, url: "https://equal-love.jp/news/detail/8419" },
      { label: "エースコックの発表", url: "https://www.acecook.co.jp/news/002812/" },
    ],
    sourceUrls: ["https://equal-love.jp/news/detail/8419", "https://www.acecook.co.jp/news/002812/"],
    lastVerifiedDate: VERIFIED,
  },

  // ---- 【2026-10-23追加】2017年のデビューまで遡った再調査で、公式情報から確認できた＝LOVE名義の案件 ----
  {
    id: "pr-group-etax-2026",
    isGroup: true,
    groupParticipation: GROUP_PARTICIPATION.GROUP,
    brand: "国税庁「e-Tax（国税電子申告・納税システム）」",
    title: "「スマホでカンタンe-Tax」（15秒）・「確定申告も納付もスマートに！」（30秒）",
    kind: COMMERCIAL_KIND.PR_VIDEO,
    date: "2026-01-05",
    description: "自宅などからe-Taxで申告する便利さを伝える国税庁のPR動画（2026年版）。国税庁動画チャンネルで公開。2022年から毎年出演している。日付は＝LOVE公式の告知日。",
    links: [
      { label: EL, url: "https://equal-love.jp/news/detail/11055" },
      { label: "PR動画（15秒）を見る", url: "https://youtu.be/y923u6VIUiQ" },
      { label: "PR動画（30秒）を見る", url: "https://youtu.be/Y9NYBcztSWE" },
    ],
    sourceUrls: ["https://equal-love.jp/news/detail/11055"],
    lastVerifiedDate: VERIFIED,
  },
  {
    id: "pr-group-etax-2025",
    isGroup: true,
    groupParticipation: GROUP_PARTICIPATION.GROUP,
    brand: "国税庁「e-Tax（国税電子申告・納税システム）」",
    title: "「スマホで便利なe-Tax！」（2025年版・15秒／30秒）",
    kind: COMMERCIAL_KIND.PR_VIDEO,
    date: "2025-01-06",
    description: "自宅などからe-Taxで申告する便利さを伝える国税庁のPR動画（2025年版）。国税庁動画チャンネルで公開。日付は＝LOVE公式の告知日。",
    // 動画の公開状態を確認できなかったため、動画URLは載せず＝LOVE公式情報から辿る形にしている
    links: [{ label: EL, url: "https://equal-love.jp/news/detail/9509" }],
    sourceUrls: ["https://equal-love.jp/news/detail/9509"],
    lastVerifiedDate: VERIFIED,
  },
  {
    id: "pr-group-etax-2024",
    isGroup: true,
    groupParticipation: GROUP_PARTICIPATION.GROUP,
    brand: "国税庁「e-Tax（国税電子申告・納税システム）」",
    title: "「スマホで便利なe-Tax！」（2024年版・15秒／30秒）",
    kind: COMMERCIAL_KIND.PR_VIDEO,
    date: "2024-01-04",
    description: "自宅などからe-Taxで申告する便利さを伝える国税庁のPR動画（2024年版）。国税庁動画チャンネルで公開。日付は＝LOVE公式の告知日。",
    links: [
      { label: EL, url: "https://equal-love.jp/news/detail/7733" },
      { label: "PR動画（15秒）を見る", url: "https://youtu.be/vrx3Iyii1ZQ" },
      { label: "PR動画（30秒）を見る", url: "https://youtu.be/v9PHM-FuSpU" },
    ],
    sourceUrls: ["https://equal-love.jp/news/detail/7733"],
    lastVerifiedDate: VERIFIED,
  },
  {
    id: "pr-group-etax-2023",
    isGroup: true,
    groupParticipation: GROUP_PARTICIPATION.GROUP,
    brand: "国税庁「e-Tax（国税電子申告・納税システム）」",
    title: "「自宅のパソコンからe-Tax！」（15秒／30秒）",
    kind: COMMERCIAL_KIND.PR_VIDEO,
    date: "2023-01-30",
    description: "自宅などからe-Taxで申告する便利さを伝える国税庁のPR動画（2023年版）。国税庁動画チャンネルで公開。日付は＝LOVE公式の告知日。",
    links: [{ label: EL, url: "https://equal-love.jp/news/detail/6226" }],
    sourceUrls: ["https://equal-love.jp/news/detail/6226"],
    lastVerifiedDate: VERIFIED,
  },
  {
    id: "pr-group-etax-2022",
    isGroup: true,
    groupParticipation: GROUP_PARTICIPATION.GROUP,
    brand: "国税庁「e-Tax（国税電子申告・納税システム）」",
    title: "「スマホでチャレンジ！e-Tax」（15秒／30秒）",
    kind: COMMERCIAL_KIND.PR_VIDEO,
    date: "2022-01-12",
    description: "自宅などからe-Taxで申告する便利さを伝える国税庁のPR動画（初出演の2022年版）。国税庁動画チャンネルで公開。日付は＝LOVE公式の告知日。",
    links: [{ label: EL, url: "https://equal-love.jp/news/detail/4923" }],
    sourceUrls: ["https://equal-love.jp/news/detail/4923"],
    lastVerifiedDate: VERIFIED,
  },
  {
    id: "campaign-group-donki-kate-2023",
    isGroup: true,
    // ＝LOVE公式の告知に「メンバー全員(10人)」と明記
    groupParticipation: GROUP_PARTICIPATION.ALL,
    brand: "ドン・キホーテ × KATE",
    title: "＝LOVE × ドン・キホーテ KATEキャンペーン",
    kind: COMMERCIAL_KIND.SALES_CAMPAIGN,
    date: "2023-11-10",
    endDate: "2023-12-10",
    description: "KATE「カールアウェイキングマスカラ」（覚醒マスカラ）の販促キャンペーン。ドン・キホーテのmajicaアプリから応募する抽選（A〜D賞・全員特典あり）。",
    links: [{ label: EL, url: "https://equal-love.jp/news/detail/7430" }],
    sourceUrls: ["https://equal-love.jp/news/detail/7430"],
    lastVerifiedDate: VERIFIED,
  },
  {
    id: "collab-group-jill-stuart-cinnamoroll-2023",
    isGroup: true,
    // 特典のチェキ風カードがメンバー10種＋集合カット1種
    groupParticipation: GROUP_PARTICIPATION.ALL,
    brand: "JILL STUART Beauty × シナモロール",
    title: "JILL STUART Beauty×シナモロール＝LOVE コラボ",
    kind: COMMERCIAL_KIND.COLLAB_CAMPAIGN,
    date: "2023-08-25",
    endDate: "2023-09-07",
    description: "新商品「ブルームクチュール アイズ ジュエルドブーケ」の発売記念コラボ。購入金額に応じてシナモロールのヘアクリップや、メンバーのチェキ風カード（メンバー10種＋集合1種）がもらえた（店頭・公式オンライン）。",
    links: [{ label: EL, url: "https://equal-love.jp/news/detail/7068" }],
    sourceUrls: ["https://equal-love.jp/news/detail/7068"],
    lastVerifiedDate: VERIFIED,
  },
  {
    // グループのコラボ商品。パッケージのイラストは大場花菜の描き下ろし（両方の公式ページに明記）のため、
    // 大場花菜の個人ページにも同じ1件を表示する（featuredMembers。カードは複製しない）。
    id: "collab-group-hizatsuki-ebisen-2023",
    isGroup: true,
    groupParticipation: GROUP_PARTICIPATION.GROUP,
    featuredMembers: [{ memberId: ID.oba, role: "パッケージイラストを描き下ろし" }],
    brand: "ひざつき製菓",
    title: "「しみわたるえびせん 過去最上キュンレモン味」",
    kind: COMMERCIAL_KIND.COLLAB_PRODUCT,
    date: "2023-07-17",
    description: "＝LOVEとの限定コラボ商品（数量限定）。全国のセブン-イレブンで先行発売（一部店舗を除く）。パッケージのイラストは大場花菜の描き下ろし。",
    links: [
      { label: EL, url: "https://equal-love.jp/news/detail/6842" },
      { label: "ひざつき製菓の発表", url: "https://hizatsuki.com/news/2023/07/saijo_kyun/" },
    ],
    sourceUrls: ["https://equal-love.jp/news/detail/6842", "https://hizatsuki.com/news/2023/07/saijo_kyun/"],
    lastVerifiedDate: VERIFIED,
  },
  {
    id: "image-group-astra-tale-2020",
    isGroup: true,
    groupParticipation: GROUP_PARTICIPATION.GROUP,
    brand: "ゲーム「アストラ・テイル～愛と絆の物語～」",
    title: "「アストラ・テイル」イメージキャラクター",
    kind: COMMERCIAL_KIND.IMAGE_CHARACTER,
    date: "2020-12-17",
    description: "横スクロール型ファンタジー冒険RPG「アストラ・テイル」（アステル）のイメージキャラクターに起用され、ライブ衣装のビジュアルが公式Twitterで公開された（事前登録受付中の時期の発表）。",
    links: [{ label: "運営会社の発表", url: "https://prtimes.jp/main/html/rd/p/000000002.000071286.html" }],
    sourceUrls: ["https://prtimes.jp/main/html/rd/p/000000002.000071286.html"],
    lastVerifiedDate: VERIFIED,
  },
  {
    id: "image-group-joyo-bank-2020",
    isGroup: true,
    groupParticipation: GROUP_PARTICIPATION.GROUP,
    brand: "常陽銀行「新生活応援キャンペーン」",
    title: "常陽銀行「新生活応援キャンペーン」イメージキャラクター",
    kind: COMMERCIAL_KIND.IMAGE_CHARACTER,
    date: "2020-03-02",
    endDate: "2020-06-30",
    description: "全184店舗で展開したキャンペーンのイメージキャラクター。ポスター・リーフレット・行内サイネージ・茨城放送のラジオCM・茨城新聞の広告・行内音声放送・キャンペーンサイトのボイスメッセージに登場。",
    links: [{ label: EL, url: "https://equal-love.jp/news/detail/2700" }],
    sourceUrls: ["https://equal-love.jp/news/detail/2700"],
    lastVerifiedDate: VERIFIED,
  },
  {
    id: "ambassador-group-karaoke-tetsujin-2019",
    isGroup: true,
    groupParticipation: GROUP_PARTICIPATION.GROUP,
    brand: "カラオケの鉄人",
    title: "カラオケの鉄人 応援アンバサダー",
    kind: COMMERCIAL_KIND.AMBASSADOR,
    date: "2019-04-01",
    description: "カラオケの鉄人の応援アンバサダーに就任し、2019年4月1日から店舗で＝LOVEの曲間CMを放送。関連する企画・イベントはこのアンバサダー活動の一部としてまとめている。",
    links: [{ label: EL, url: "https://equal-love.jp/news/detail/1534" }],
    sourceUrls: ["https://equal-love.jp/news/detail/1534"],
    lastVerifiedDate: VERIFIED,
  },
  {
    // 【2026-10-28追加】＝LOVE公式ニュース1414（2019-03-01）・壱番屋のニュースリリース（PDF）で確認。グループ名義の店頭広告。
    // 掲出期間は公式の「2019年3月1日〜5月31日予定」をそのまま endDate に入れている。壱番屋PDFのリンクの生存は未確認。
    id: "tieup-group-cocoichi-off-curry-2019",
    isGroup: true,
    groupParticipation: GROUP_PARTICIPATION.GROUP,
    brand: "カレーハウス CoCo壱番屋「CoCo de オフカレー」",
    title: "CoCo壱番屋×＝LOVE「CoCo de オフカレー」",
    kind: COMMERCIAL_KIND.TIE_UP,
    date: "2019-03-01",
    endDate: "2019-05-31",
    description: "ココイチ初の糖質オフメニュー「CoCo de オフカレー」の店内ポスター・メニュー表に＝LOVEが登場（掲出期間 2019年3月1日〜5月31日予定、店舗によって掲出なし）。",
    links: [
      { label: EL, url: "https://equal-love.jp/news/detail/1414" },
      { label: "壱番屋の発表（PDF）", url: "https://www.ichibanya.co.jp/comp/whatsnew/docs/20190301_%3Dlove.pdf" },
    ],
    sourceUrls: ["https://equal-love.jp/news/detail/1414", "https://www.ichibanya.co.jp/comp/whatsnew/docs/20190301_%3Dlove.pdf"],
    lastVerifiedDate: "2026-10-28",
  },
  {
    id: "campaign-character-group-amu-plaza-oita-2018",
    isGroup: true,
    groupParticipation: GROUP_PARTICIPATION.GROUP,
    brand: "アミュプラザおおいた",
    title: "「だって、大分LOVE」キャンペーンキャラクター",
    kind: COMMERCIAL_KIND.CAMPAIGN_CHARACTER,
    date: "2018-02-28",
    description: "「だって、大分LOVE」キャンペーンのキャンペーンキャラクターに就任（日付は＝LOVE公式の告知日）。2018年3月18日にアミュプラザおおいたでグランドリニューアル記念イベントに出演した。",
    links: [{ label: EL, url: "https://equal-love.jp/news/detail/473" }],
    sourceUrls: ["https://equal-love.jp/news/detail/473"],
    lastVerifiedDate: VERIFIED,
  },
  {
    // スペシャルムービー・店内放送・コラボうどん2種・店頭ビジュアル・1日アルバイトは、すべてこのアンバサダー活動の一部として1件にまとめる
    id: "ambassador-group-hanamaru-udon-2018",
    isGroup: true,
    groupParticipation: GROUP_PARTICIPATION.GROUP,
    brand: "はなまるうどん「美と健康プロジェクト」",
    title: "はなまるうどん×＝LOVE「美と健康プロジェクト」アンバサダー",
    kind: COMMERCIAL_KIND.AMBASSADOR,
    date: "2018-01-11",
    description: "「おいしく、元気、キレイ」をテーマにしたプロジェクトのアンバサダー。スペシャルムービー「二年LOVE組はなまる先生」、＝LOVEナレーションの店内放送、バレンタインうどん（2018年2月14日・3店舗限定）、ファン投票1位の「ハニーマスタードチキンサラダうどん」（4月16日〜・店頭にコラボビジュアル）、はなまるうどんの日の1日アルバイト（8月7日）を実施。",
    links: [
      { label: "プロジェクト始動の発表", url: "https://prtimes.jp/main/html/rd/p/000000039.000019432.html" },
      { label: "バレンタインうどん", url: "https://prtimes.jp/main/html/rd/p/000000040.000019432.html" },
      { label: "コラボうどん（ファン投票1位）", url: "https://prtimes.jp/main/html/rd/p/000000048.000019432.html" },
      { label: "1日アルバイト", url: "https://prtimes.jp/main/html/rd/p/000000060.000019432.html" },
    ],
    sourceUrls: [
      "https://prtimes.jp/main/html/rd/p/000000039.000019432.html",
      "https://prtimes.jp/main/html/rd/p/000000040.000019432.html",
      "https://prtimes.jp/main/html/rd/p/000000048.000019432.html",
      "https://prtimes.jp/main/html/rd/p/000000060.000019432.html",
    ],
    lastVerifiedDate: VERIFIED,
  },

  // ===================== メンバー個人・数人 =====================
  {
    // 【2026-12-04追加】＝LOVE公式のお知らせ（2026-12-01）で確認。5人の起用を1件にまとめる（5件に分けない）。
    // 終了日・コンテンツの種類（CMかどうか）は公式に書かれていないので載せない。AOKI 公式の特設ページは自動では読めなかった（転送が続く）。
    id: "campaign-character-aoki-ladies-freshers-2026",
    memberIds: [ID.otani, ID.oba, ID.otoshima, ID.takamatsu, ID.noguchi],
    brand: "AOKI",
    title: "「AOKIレディースフレッシャーズ」キャンペーンキャラクター",
    kind: COMMERCIAL_KIND.CAMPAIGN_CHARACTER,
    // 今続いている役目（「今の主な活動」にも出す）
    currentRole: true,
    date: "2026-12-01",
    description: "「AOKIレディースフレッシャーズ」の新キャンペーンキャラクターに5人が就任（日付は＝LOVE公式の発表日）。各コンテンツはAOKI公式YouTubeチャンネル・特設ページ・AOKI公式SNSで順次公開。",
    links: [
      { label: EL, url: "https://equal-love.jp/news/detail/12508" },
      { label: "AOKIの特設ページ", url: "https://www.aoki-style.com/feature/fresh/ladies/" },
    ],
    sourceUrls: ["https://equal-love.jp/news/detail/12508"],
    lastVerifiedDate: "2026-12-04",
  },
  {
    // 【2026-10-23追加】CM出演ではなく商品の共同開発（開発決定の発表段階。発売済みとはしない）
    id: "collab-asahi-tokube-chuhai-2026",
    memberIds: [ID.otani, ID.sasaki, ID.noguchi, ID.morohashi],
    brand: "アサヒビール「アサヒ空想開発局」",
    title: "「とくべチューハイ」（イコラブチューハイ開発局）",
    kind: COMMERCIAL_KIND.PRODUCT_DEVELOPMENT,
    date: "2026-10-06",
    description: "テスト販売サイト「アサヒ空想開発局」とのコラボで、4人が「イコラブチューハイ開発局」の局員に就任し、中味と缶デザインを担当。2026年10月6日に開発決定を発表した段階で、発売日は未発表。",
    links: [
      { label: EL, url: "https://equal-love.jp/news/detail/12237" },
      { label: "発表動画を見る", url: "https://www.youtube.com/watch?v=vXcCyKIqCns" },
    ],
    sourceUrls: ["https://equal-love.jp/news/detail/12237"],
    lastVerifiedDate: VERIFIED,
  },
  {
    // 【2026-10-28更新】マクドナルド公式リリース（2026-10-08）で、同シリーズのTVCM3本のうち佐々木舞香が出るのは
    // この「ザクザクジューシーももチキン」篇（15秒、阿部寛と共演、2026-10-27〜）だけと確認。題名・共演者・出典を公式に合わせた。
    // 同じシリーズのWebCM（cm-sasaki-mcdonalds-zakuzaku-mac-2026）とは媒体・公開日・作品が別なので、1件＝1作品のまま統合しない。
    id: "cm-sasaki-mcdonalds-momo-chicken-2026",
    memberIds: [ID.sasaki],
    brand: "日本マクドナルド",
    title: "「ザクザクジューシーももチキン」篇（15秒）",
    kind: COMMERCIAL_KIND.TV,
    date: "2026-10-27",
    coStars: "阿部寛",
    description: "新レギュラーメニュー「ザクザクジューシーマック」シリーズのサイドメニュー「ザクザクジューシーももチキン」の新テレビCM（全国・一部地域を除く）。阿部寛と共演。",
    links: [
      { label: EL, url: "https://equal-love.jp/news/detail/12248" },
      { label: "マクドナルドの発表", url: "https://www.mcdonalds.co.jp/company/news/2026/1008a/" },
    ],
    sourceUrls: ["https://equal-love.jp/news/detail/12248", "https://www.mcdonalds.co.jp/company/news/2026/1008a/"],
    lastVerifiedDate: "2026-10-28",
  },
  {
    // 【2026-10-28更新】＝LOVE公式12286の公開日時「2026年10月21日（水）21:00」を説明文に足し、同じシリーズであることを明記した。
    id: "cm-sasaki-mcdonalds-zakuzaku-mac-2026",
    memberIds: [ID.sasaki],
    brand: "日本マクドナルド",
    title: "『ザクザクジューシーマック』WebCM",
    kind: COMMERCIAL_KIND.WEB,
    date: "2026-10-21",
    description: "新レギュラーメニュー「ザクザクジューシーマック」シリーズのWebCM。2026年10月21日21:00からマクドナルド公式X・Instagramで公開。",
    links: [{ label: EL, url: "https://equal-love.jp/news/detail/12286" }],
    sourceUrls: ["https://equal-love.jp/news/detail/12286"],
    lastVerifiedDate: "2026-10-28",
  },
  {
    // 【2026-11-03追加・R10 メンバー紹介2】＝LOVE公式12369（2026-10-28）で確認。公開日は公式に書かれていない（「順次公開予定」）ため、
    // date は公式の発表日にした。ももチキンのテレビCM・『ザクザクジューシーマック』WebCM とは別の作品。
    id: "cm-sasaki-mcdonalds-momochiki-jinsei-2026",
    memberIds: [ID.sasaki],
    brand: "日本マクドナルド",
    title: "『ザクザクジューシーももチキン』WebCM「ももチキ人生」",
    kind: COMMERCIAL_KIND.WEB,
    date: "2026-10-28",
    coStars: "櫻井もも（≠ME）",
    description: "『ザクザクジューシーももチキン』のWebCM。≠MEの櫻井ももと共演（2026年10月28日に発表。動画・画像は順次公開と案内されている）。",
    links: [{ label: EL, url: "https://equal-love.jp/news/detail/12369" }],
    sourceUrls: ["https://equal-love.jp/news/detail/12369"],
    lastVerifiedDate: "2026-11-03",
  },
  {
    id: "cm-takamatsu-mcdonalds-390-pair-2026",
    memberIds: [ID.takamatsu],
    brand: "日本マクドナルド",
    title: "『390ペア』WebCM",
    kind: COMMERCIAL_KIND.WEB,
    date: "2026-10-20",
    coStars: "さや香 新山",
    description: "午後2時以降にサイドとドリンクを390円で楽しめる新レギュラーメニュー『390ペア』のWebCM。",
    links: [{ label: EL, url: "https://equal-love.jp/news/detail/12283" }],
    sourceUrls: ["https://equal-love.jp/news/detail/12283", "https://x.com/takamatsuhitomi/status/2112484913614291196"],
    lastVerifiedDate: VERIFIED,
  },
  {
    // 【2026-10-27追加】＝LOVE公式ニュース11918で確認。公式ページに公開日・楽曲（キャンペーンソングの歌唱）の記載が無いため、
    // 日付は＝LOVE公式の告知日とし、楽曲については書かない（本人Xの検索表示のみで未確認）。
    id: "cm-saito-usj-unihalo-2026",
    memberIds: [ID.saito],
    brand: "ユニバーサル・スタジオ・ジャパン「ハロウィーン・ホラー・ナイト」",
    title: "学生向けキャンペーン「ユニハロ」新WebCM",
    kind: COMMERCIAL_KIND.WEB,
    date: "2026-09-04",
    description: "USJ「ハロウィーン・ホラー・ナイト」（2026年9月11日〜11月8日）の学生向けキャンペーン「ユニハロ」の新WebCMに出演。日付は＝LOVE公式の告知日。",
    links: [{ label: EL, url: "https://equal-love.jp/news/detail/11918" }],
    sourceUrls: ["https://equal-love.jp/news/detail/11918"],
    lastVerifiedDate: "2026-10-27",
  },
  {
    id: "cm-saito-mcdonalds-tsukimi-sweets-2026",
    memberIds: [ID.saito],
    brand: "日本マクドナルド 月見スイーツ",
    title: "月見スイーツ WebCM",
    kind: COMMERCIAL_KIND.WEB,
    date: "2026-09-05",
    description: "キャラクター「月見パイもち子」（CV：齋藤樹愛羅）が歌うテーマソング『ちゅきミー！』に合わせて踊り、月見スイーツを楽しむWebCM。",
    links: [{ label: EL, url: "https://equal-love.jp/news/detail/11914" }],
    sourceUrls: ["https://equal-love.jp/news/detail/11914", "https://x.com/Equal_LOVE_12/status/2095436639967629380"],
    lastVerifiedDate: VERIFIED,
  },
  {
    // 【2026-10-28更新】題名を＝LOVE公式11883の【タイトル】（「月見スイーツ「月見でたでた」佐々木さん」篇）に合わせた。
    // 公式表記はかぎかっこが入れ子なので、画面表示の都合で外側のかぎかっこを省いている。
    id: "cm-sasaki-mcdonalds-tsukimi-pie-2026",
    memberIds: [ID.sasaki],
    brand: "日本マクドナルド 月見スイーツ",
    title: "月見スイーツ「月見でたでた」佐々木さん篇",
    kind: COMMERCIAL_KIND.TV,
    date: "2026-09-01",
    description: "35周年の月見ファミリーより、「北海道産バターとあんことおもちの月見パイ」の新テレビCM（全国・一部地域を除く）。民謡“炭坑節”をアレンジした「月見でたでた」のメロディーに乗せて、月見スイーツと過ごすひとときを描く。",
    links: [{ label: EL, url: "https://equal-love.jp/news/detail/11883" }],
    sourceUrls: ["https://equal-love.jp/news/detail/11883", "https://equal-love.jp/schedule/detail/11884"],
    lastVerifiedDate: "2026-10-28",
  },
  {
    id: "cm-softbank-galaxy-z-2026",
    memberIds: [ID.otani, ID.sasaki, ID.noguchi],
    brand: "ソフトバンク「Samsung Galaxy Z シリーズ」",
    title: "「アルパカ族・高原にて」篇 ほか",
    kind: COMMERCIAL_KIND.TV_WEB,
    date: "2026-07-23",
    coStars: "白戸家のお父さん",
    description: "佐々木舞香がアルパカ役、野口衣織が“アルパカ語”の通訳役で、新しい折りたたみGalaxyを紹介するテレビCM（全国）。WebCM「アルパカ族・山小屋にて」篇も公開。大谷映美里・野口衣織はソフトバンクCM初出演。",
    links: [
      { label: EL, url: "https://equal-love.jp/news/detail/11776" },
      { label: "ソフトバンクの発表", url: "https://prtimes.jp/main/html/rd/p/000000112.000041498.html" },
    ],
    sourceUrls: [
      "https://equal-love.jp/news/detail/11776",
      "https://prtimes.jp/main/html/rd/p/000000112.000041498.html",
      "https://www.advertimes.com/20260728/article551875/",
    ],
    lastVerifiedDate: VERIFIED,
  },
  {
    // 以前は js/data/memberActivities.js（個人活動）にあったものを、CM・広告欄へ移した（二重表示を避けるため）。
    id: "cm-sasaki-mcdonalds-samurai-mac-2026",
    memberIds: [ID.sasaki],
    brand: "日本マクドナルド「サムライマック」",
    title: "「普通のマックじゃ物足んねえ。」篇",
    kind: COMMERCIAL_KIND.TV,
    date: "2026-05-06",
    coStars: "堺雅人",
    description: "5周年を迎えた「サムライマック」の新CM（全国・一部地域を除く）。佐々木舞香にとって初のマクドナルドCM出演。",
    links: [{ label: EL, url: "https://equal-love.jp/news/detail/11421" }],
    sourceUrls: [
      "https://equal-love.jp/news/detail/11421",
      "https://www.mcdonalds.co.jp/company/news/2026/0430a/",
      "https://tower.jp/article/news/2026/05/07/tg003",
    ],
    lastVerifiedDate: VERIFIED,
  },
  {
    // 【2026-10-28追加】＝LOVE公式ニュース11000（2025-12-10）で確認。公式の表記は「WEB動画」（本文に「#PR」）で、
    // 企業の商品宣伝なので WebCM として扱う。特設サイトURLは期間限定ページの可能性が高いため links には入れない。
    id: "cm-otani-misdo-fukubukuro-2026",
    memberIds: [ID.otani],
    brand: "ミスタードーナツ「ミスド福袋２０２６」",
    title: "「ドーナツをデコるみりにゃ」篇 ほか（WEB動画3本）",
    kind: COMMERCIAL_KIND.WEB,
    date: "2025-12-10",
    description: "「ドーナツをデコるみりにゃ」篇・「ポン・デ・みりにゃ」篇・「ミスド福袋を開封してみたみりにゃ」篇の3本のWEB動画がミスド福袋2026の特設サイトなどで公開された。日付は＝LOVE公式の告知日。",
    links: [{ label: EL, url: "https://equal-love.jp/news/detail/11000" }],
    sourceUrls: ["https://equal-love.jp/news/detail/11000"],
    lastVerifiedDate: "2026-10-28",
  },
  {
    id: "cm-yamamoto-yumetown-kenmin-2025",
    memberIds: [ID.yamamoto],
    brand: "ゆめタウン×秘密のケンミンSHOW極",
    title: "『ケンミン熱愛！広島グルメ総選挙』CM",
    kind: COMMERCIAL_KIND.REGIONAL_TV,
    date: "2025-06-27",
    endDate: "2025-07-31",
    coStars: "≠ME 河口夏音・永田詩央里",
    description: "広島県出身の3人が広島弁でキャンペーンを紹介した地域限定CM（広島テレビ・福岡放送・熊本県民テレビ、2025年7月31日まで）。7月からはゆめタウン・ゆめマートの店内放送も担当。",
    links: [
      { label: EL, url: "https://equal-love.jp/news/detail/10031" },
      { label: "キャンペーンの発表", url: "https://prtimes.jp/main/html/rd/p/000000207.000018483.html" },
    ],
    sourceUrls: ["https://equal-love.jp/news/detail/10031", "https://prtimes.jp/main/html/rd/p/000000207.000018483.html"],
    lastVerifiedDate: VERIFIED,
  },
  {
    id: "cm-sasaki-softbank-oppo-2023",
    memberIds: [ID.sasaki],
    brand: "ソフトバンク「OPPO Reno10 Pro 5G」",
    title: "「せかさんといて」篇",
    kind: COMMERCIAL_KIND.WEB,
    date: "2023-10-06",
    coStars: "≠ME 鈴木瞳美",
    description: "約28分で充電できる“神ジューデン”スマホのWebCM。充電を待つ間の“謎ダンス”が話題に。佐々木舞香にとって初のソフトバンクCM。",
    links: [
      { label: "ソフトバンクの発表", url: "https://kyodonewsprwire.jp/release/202310050693" },
      { label: "ニュース記事", url: "https://natalie.mu/music/news/543896" },
    ],
    sourceUrls: ["https://kyodonewsprwire.jp/release/202310050693", "https://natalie.mu/music/news/543896"],
    lastVerifiedDate: VERIFIED,
  },
  {
    // 【2026-10-23追加】
    id: "collab-maplestory-2021",
    memberIds: [ID.otoshima, ID.sasaki, ID.noguchi],
    brand: "オンラインゲーム「メイプルストーリー」",
    title: "メイプルストーリー×＝LOVE コラボ（「ON AIR」アップデート）",
    kind: COMMERCIAL_KIND.COLLAB,
    date: "2021-12-16",
    endDate: "2021-12-22",
    description: "「ON AIR」アップデートを盛り上げるコラボ企画で、＝LOVE公式の告知に音嶋莉沙・佐々木舞香・野口衣織の3人が参加メンバーとして明記されている。公式生放送「メイプル公式生散歩路」には野口衣織がゲスト出演した。",
    links: [{ label: EL, url: "https://equal-love.jp/news/detail/4837" }],
    sourceUrls: ["https://equal-love.jp/news/detail/4837"],
    lastVerifiedDate: VERIFIED,
  },
  {
    // 【2026-10-23追加】CMではなくWebモデル（期間限定の掲載）
    id: "webmodel-koe-autumn-2021",
    memberIds: [ID.otoshima, ID.noguchi],
    brand: "koe",
    title: "koe Autumn collection Webモデル",
    kind: COMMERCIAL_KIND.WEB_MODEL,
    date: "2021-09-24",
    endDate: "2021-10-04",
    description: "ファッションブランドkoeの「Autumn collection」のWebモデル（期間限定の掲載）。",
    links: [{ label: EL, url: "https://equal-love.jp/news/detail/4534" }],
    sourceUrls: ["https://equal-love.jp/news/detail/4534"],
    lastVerifiedDate: VERIFIED,
  },
  {
    id: "webmodel-koe-early-summer-2021",
    memberIds: [ID.otoshima, ID.noguchi],
    brand: "koe",
    title: "koe early summer collection Webモデル",
    kind: COMMERCIAL_KIND.WEB_MODEL,
    date: "2021-04-28",
    endDate: "2021-05-11",
    description: "ファッションブランドkoeの「early summer collection」のWebモデル（期間限定の掲載）。",
    links: [{ label: EL, url: "https://equal-love.jp/news/detail/3973" }],
    sourceUrls: ["https://equal-love.jp/news/detail/3973"],
    lastVerifiedDate: VERIFIED,
  },
  {
    id: "cm-sasaki-yoani-2020",
    memberIds: [ID.sasaki],
    brand: "代々木アニメーション学院",
    title: "「手に入れる勇気もその先も篇」",
    kind: COMMERCIAL_KIND.TV,
    date: "2020-02-15",
    endDate: "2020-02-29",
    description: "森の中で“心の声”を聞きながら将来を考える少女を演じたテレビCM（2020年2月15日〜29日、テレビ朝日・朝日放送）。CMソングは天月-あまつき-『アイビー』。",
    links: [
      { label: EL, url: "https://equal-love.jp/news/detail/2651" },
      { label: "CMを見る", url: "https://youtu.be/Krc9F2fh_MA" },
    ],
    sourceUrls: ["https://equal-love.jp/news/detail/2651"],
    lastVerifiedDate: VERIFIED,
  },
];
