// ＝LOVEの代表的な単独ライブ・全国ツアー・アリーナツアー・周年記念コンサート・卒業コンサート等を
// 保持するデータファイル（2026-08-03新設）。サイン会・お渡し会・オンラインイベント・他グループとの
// 合同フェス等は対象外（本人希望、代表的な大型公演だけを扱う）。TIF2017の初ステージのみ、
// グループ史上の重要な節目として例外的に採用している。
//
// 【重要な方針（本人が明示）】公式または信頼できる情報源で開催日・会場の両方が確認できた公演
// だけをここに登録する。未確認の公演は掲載せず、
// docs/member-research-notes.md の調査メモにとどめる（確認が取れ次第、追加すること）。
// （1stコンサートは 2026-12-06 に公式 SCHEDULE 1219 で開催日と会場を確認して追加した）
//
// statusが"announced"の公演は、まだ開催されていない発表済みの公演（例:東京ドーム公演）。
// 実績（"held"）と混同しないよう、画面側でも明確に区別して表示する。
//
// confirmation（任意。2026-12-07 v442）：開催の確かさ（held）とセットリストの確かさ（setlist）を分けて持つ。
// 値は "official"／"press"／"unverified"。セットリストを確かめられない公演は setlists.js の
// UNVERIFIED_SETLIST_PERFORMANCES にも liveId つきで置く（曲順は推測しない）。
//
// 1つのツアー・コンサートは基本1カードにまとめ、複数会場・複数日はvenues配列で表現する
// （同じツアーを会場ごとに大量のカードへ分割しない、という本人方針）。
//
// productLinks（配列）：Blu-ray/DVDの公式購入ページ。{ label, url, sourceType }の形式。
// 未確認の場合は空配列のままにし、画面側はproductLinksが空ならボタンを出さない
// （販売終了・リンク切れでもページ全体が壊れないようにするための設計）。

export const LIVE_TYPE = {
  SOLO: "solo", // 単独公演
  TOUR: "tour", // 複数会場をめぐるツアー
  FESTIVAL: "festival", // 複数アーティストが出演するフェスへの出演
  CROSSOVER: "crossover", // 【v442】＝LOVE 名義の催しで、ゲスト・対バンのある公演（例：＝LOVE×LIVE）。単独公演とは呼ばない
};

export const LIVE_STATUS = {
  HELD: "held", // 開催済み
  ANNOUNCED: "announced", // 発表済みだがまだ開催されていない
};

export const LIVE_EVENTS = [
  {
    id: "live-tif2017-first-stage",
    title: "TOKYO IDOL FESTIVAL 2017（＝LOVE初ステージ）",
    type: LIVE_TYPE.FESTIVAL,
    isAnniversary: false,
    isGraduation: false,
    status: LIVE_STATUS.HELD,
    startDate: "2017-08-05",
    endDate: "2017-08-05",
    venues: [{ name: "台場特設会場「HOT STAGE」", city: "東京・お台場", date: "2017-08-05" }],
    blurayReleased: false,
    productLinks: [],
    setlist: null,
    episodeNote: null,
    sourceType: "reliable",
    sourceUrls: [
      "https://natalie.mu/music/news/241232",
      "https://barks.jp/news/796321/",
      "https://prtimes.jp/main/html/rd/p/000000010.000027285.html",
    ],
    lastVerifiedDate: "2026-08-03",
  },
  // 【2026-12-06 v439 追加】年表・周年ヒストリーにはあるのに、ライブ履歴に無かった初期の公演3件。
  // 上の方針（開催日と会場の両方を公式で確認できたら追加する）どおり、公式 SCHEDULE で確かめて足した。
  {
    id: "live-1st-concert",
    title: "＝LOVE 1stコンサート「初めまして、＝LOVEです。」",
    type: LIVE_TYPE.SOLO,
    isAnniversary: false,
    isGraduation: false,
    status: LIVE_STATUS.HELD,
    startDate: "2019-02-16",
    endDate: "2019-02-16",
    venues: [{ name: "昭和女子大学 人見記念講堂（昼・夜2公演）", city: "東京", date: "2019-02-16" }],
    // 映像商品：ソニーミュージック公式の商品ページ（setlists.js の perf-1st-concert-2019 の出典と同じ）
    blurayReleased: true,
    productLinks: [
      { label: "Blu-rayを見る", url: "https://www.sonymusic.co.jp/artist/equal-love/discography/VVXL-68", sourceType: "official" },
    ],
    setlist: null,
    episodeNote: null,
    sourceType: "official",
    sourceUrls: ["https://equal-love.jp/schedule/detail/1219", "https://natalie.mu/music/news/320299"],
    lastVerifiedDate: "2026-12-06",
  },
  {
    id: "live-first-tour-2019",
    title: "＝LOVE ファーストツアー「今、この船に乗れ！」",
    type: LIVE_TYPE.TOUR,
    isAnniversary: false,
    isGraduation: false,
    status: LIVE_STATUS.HELD,
    startDate: "2019-04-11",
    endDate: "2019-04-19",
    venues: [
      { name: "Zepp Nagoya（初日）", city: "愛知", date: "2019-04-11" },
      { name: "BIGCAT", city: "大阪", date: "2019-04-13" },
      { name: "Zepp Tokyo（ファイナル）", city: "東京", date: "2019-04-19" },
    ],
    blurayReleased: false,
    productLinks: [],
    setlist: null,
    episodeNote: null,
    sourceType: "official",
    sourceUrls: ["https://equal-love.jp/schedule/detail/1380", "https://equal-love.jp/schedule/detail/1381", "https://equal-love.jp/schedule/detail/1382"],
    lastVerifiedDate: "2026-12-06",
  },
  {
    id: "live-winter-tour-866",
    title: "＝LOVE 冬の全国ツアー「866」",
    type: LIVE_TYPE.TOUR,
    isAnniversary: false,
    isGraduation: false,
    status: LIVE_STATUS.HELD,
    startDate: "2019-12-25",
    endDate: "2020-01-17",
    venues: [
      { name: "仙台Rensa（初日）", city: "仙台", date: "2019-12-25" },
      { name: "Zepp Tokyo（ファイナル）", city: "東京", date: "2020-01-17" },
    ],
    blurayReleased: false,
    productLinks: [],
    setlist: null,
    episodeNote: null,
    sourceType: "official",
    sourceUrls: ["https://equal-love.jp/schedule/detail/2163", "https://equal-love.jp/schedule/detail/2167"],
    lastVerifiedDate: "2026-12-06",
  },
  {
    id: "live-2nd-anniversary",
    title: "＝LOVE デビュー2周年記念コンサート",
    type: LIVE_TYPE.SOLO,
    isAnniversary: true,
    isGraduation: false,
    status: LIVE_STATUS.HELD,
    startDate: "2019-09-12",
    endDate: "2019-09-12",
    venues: [{ name: "中野サンプラザ ホール", city: "東京", date: "2019-09-12" }],
    blurayReleased: true,
    productLinks: [
      { label: "Blu-rayを見る", url: "https://www.sonymusic.co.jp/artist/equal-love/discography/VVXL-70", sourceType: "official" },
      { label: "DVDを見る", url: "https://www.sonymusic.co.jp/artist/equal-love/discography/VVBL-138", sourceType: "official" },
    ],
    setlist: null,
    episodeNote: null,
    sourceType: "official",
    sourceUrls: ["https://equal-love.jp/news/detail/3257", "https://natalie.mu/music/news/347277"],
    lastVerifiedDate: "2026-08-03",
  },
  {
    id: "live-3rd-anniversary",
    title: "＝LOVE 3rd ANNIVERSARY PREMIUM CONCERT",
    type: LIVE_TYPE.SOLO,
    isAnniversary: true,
    isGraduation: false,
    status: LIVE_STATUS.HELD,
    startDate: "2020-09-06",
    endDate: "2020-09-06",
    venues: [{ name: "パシフィコ横浜 国立大ホール", city: "横浜", date: "2020-09-06" }],
    blurayReleased: true,
    productLinks: [
      { label: "特別版Blu-rayを見る", url: "https://store.plusmember.jp/equallove/products/detail.php?product_id=35103", sourceType: "official" },
      { label: "通常版DVDを見る", url: "https://store.plusmember.jp/equallove/products/detail.php?product_id=35106", sourceType: "official" },
    ],
    setlist: null,
    episodeNote: null,
    sourceType: "official",
    sourceUrls: ["https://equal-love.jp/schedule/detail/3249", "https://equal-love.jp/news/detail/3737"],
    lastVerifiedDate: "2026-08-03",
  },
  {
    id: "live-winter-tour-2021-budokan",
    title: "WINTER TOUR「You all are \"My ideal\"」～日本武道館～",
    type: LIVE_TYPE.TOUR,
    isAnniversary: false,
    isGraduation: false,
    status: LIVE_STATUS.HELD,
    startDate: "2021-01-17",
    endDate: "2021-01-17",
    venues: [{ name: "日本武道館", city: "東京", date: "2021-01-17" }],
    blurayReleased: true,
    productLinks: [
      { label: "Blu-ray/DVDを見る", url: "https://www.sonymusic.co.jp/artist/equal-love/discography/VVBL-150", sourceType: "official" },
    ],
    setlist: null,
    episodeNote: null,
    sourceType: "reliable",
    sourceUrls: ["https://www.livefans.jp/events/1275806"],
    lastVerifiedDate: "2026-08-03",
  },
  {
    id: "live-satake-graduation",
    title: "＝LOVE 佐竹のん乃卒業コンサート〜君のいる世界〜",
    type: LIVE_TYPE.SOLO,
    isAnniversary: false,
    isGraduation: true,
    status: LIVE_STATUS.HELD,
    startDate: "2021-03-06",
    endDate: "2021-03-06",
    venues: [{ name: "さいたま市文化センター 大ホール（オンライン配信形式）", city: "さいたま市", date: "2021-03-06" }],
    blurayReleased: false,
    productLinks: [],
    setlist: null,
    episodeNote: null,
    sourceType: "official",
    sourceUrls: ["https://equal-love.jp/news/detail/3768", "https://natalie.mu/music/news/419121"],
    lastVerifiedDate: "2026-08-03",
  },
  {
    id: "live-zenbu-naisho-tour-2021",
    title: "＝LOVE全国ツアー「全部、内緒。」～横浜アリーナ～",
    type: LIVE_TYPE.TOUR,
    isAnniversary: false,
    isGraduation: false,
    status: LIVE_STATUS.HELD,
    startDate: "2021-07-07",
    endDate: "2021-07-07",
    venues: [{ name: "横浜アリーナ（ファイナル公演）", city: "横浜", date: "2021-07-07" }],
    blurayReleased: true,
    productLinks: [
      { label: "Blu-rayを見る", url: "https://www.sonymusic.co.jp/artist/equal-love/discography/VVXL-79", sourceType: "official" },
    ],
    setlist: null,
    episodeNote: null,
    sourceType: "official",
    sourceUrls: ["https://www.sonymusic.co.jp/artist/equal-love/discography/VVXL-79"],
    lastVerifiedDate: "2026-08-03",
  },
  {
    id: "live-4th-anniversary",
    title: "＝LOVE 4th ANNIVERSARY PREMIUM CONCERT",
    type: LIVE_TYPE.SOLO,
    isAnniversary: true,
    isGraduation: false,
    status: LIVE_STATUS.HELD,
    startDate: "2021-09-20",
    endDate: "2021-09-20",
    venues: [{ name: null, city: null, date: "2021-09-20" }],
    blurayReleased: true,
    productLinks: [
      { label: "Blu-rayを見る", url: "https://www.sonymusic.co.jp/artist/equal-love/discography/VVXL-88", sourceType: "official" },
    ],
    setlist: null,
    episodeNote: null,
    sourceType: "reliable",
    sourceUrls: ["https://equal-love.jp/news/detail/5644"],
    lastVerifiedDate: "2026-08-03",
  },
  {
    id: "live-nationwide-tour-2022",
    title: "＝LOVE全国ツアー2022「どう考えても、君ってイコラブのこと好きじゃん」",
    type: LIVE_TYPE.TOUR,
    isAnniversary: false,
    isGraduation: false,
    status: LIVE_STATUS.HELD,
    startDate: "2022-04-03",
    // 【2026-12-06 v439】終わりの日が無かった（初日だけ）ため、公式 NEWS 4971 の全10会場の日程で
    // 最終日 5/21（那覇）を足した。セットリストの東京公演（4/30・公式 SCHEDULE 5077）が範囲に入る。
    endDate: "2022-05-21",
    venues: [
      { name: "苫小牧市民会館（初日）", city: "苫小牧", date: "2022-04-03" },
      { name: "那覇文化芸術劇場なはーと 大劇場（ファイナル）", city: "那覇", date: "2022-05-21" },
    ],
    blurayReleased: true,
    productLinks: [
      { label: "Blu-ray/DVDを見る", url: "https://www.sonymusic.co.jp/artist/equal-love/discography/VVBL-186", sourceType: "official" },
    ],
    setlist: null,
    episodeNote: "全国10会場をめぐったツアー（4/3 苫小牧〜5/21 那覇。日程は公式 NEWS 4971）。",
    sourceType: "official",
    sourceUrls: ["https://equal-love.jp/news/detail/4971"],
    lastVerifiedDate: "2026-12-06",
  },
  {
    id: "live-5th-anniversary",
    title: "＝LOVE 5th ANNIVERSARY PREMIUM CONCERT",
    type: LIVE_TYPE.SOLO,
    isAnniversary: true,
    isGraduation: false,
    status: LIVE_STATUS.HELD,
    startDate: "2022-09-25",
    endDate: "2022-09-25",
    venues: [{ name: "国立代々木競技場 第一体育館", city: "東京", date: "2022-09-25" }],
    blurayReleased: true,
    productLinks: [
      { label: "TYPE-Aを見る", url: "https://www.sonymusic.co.jp/artist/equal-love/discography/VVXL-157", sourceType: "official" },
      { label: "TYPE-Bを見る", url: "https://www.sonymusic.co.jp/artist/equal-love/discography/VVXL-159", sourceType: "official" },
    ],
    setlist: null,
    episodeNote: null,
    sourceType: "official",
    sourceUrls: ["https://equal-love.jp/feature/specialsite_5thconcert"],
    lastVerifiedDate: "2026-08-03",
  },
  {
    id: "live-nagisa-graduation",
    title: "＝LOVE ～齊藤なぎさ卒業コンサート～ 現役アイドルちゅ～ みんなのこと大好きだよ♡",
    type: LIVE_TYPE.SOLO,
    isAnniversary: false,
    isGraduation: true,
    status: LIVE_STATUS.HELD,
    startDate: "2023-01-13",
    endDate: "2023-01-13",
    venues: [{ name: "パシフィコ横浜 国立大ホール", city: "横浜", date: "2023-01-13" }],
    blurayReleased: true,
    // 【2026-10-27修正】以前は「Blu-ray+CD」のボタンが DVD の品番（VVBL-184）を指していた。
    // 公式ニュース（equal-love.jp/news/detail/6496）で TYPE A Blu-ray＋CD＝VVXL-140～141、
    // TYPE B DVD＝VVBL-184 と確認したため、正しい品番に直して DVD を別ボタンにした。
    productLinks: [
      { label: "Blu-ray+CD（完全生産限定盤）を見る", url: "https://www.sonymusic.co.jp/artist/equal-love/discography/VVXL-140", sourceType: "official" },
      { label: "DVD（初回仕様限定盤）を見る", url: "https://www.sonymusic.co.jp/artist/equal-love/discography/VVBL-184", sourceType: "official" },
    ],
    setlist: null,
    episodeNote: null,
    sourceType: "official",
    sourceUrls: ["https://equal-love.jp/news/detail/5963", "https://natalie.mu/music/news/508688"],
    lastVerifiedDate: "2026-08-03",
  },
  {
    id: "live-nationwide-tour-2023-budokan",
    title: "＝LOVE全国ツアー2023「Today is your Trigger」日本武道館追加公演",
    type: LIVE_TYPE.TOUR,
    isAnniversary: false,
    isGraduation: false,
    status: LIVE_STATUS.HELD,
    startDate: "2023-03-02",
    endDate: "2023-03-02",
    venues: [{ name: "日本武道館（昼・夜2公演）", city: "東京", date: "2023-03-02" }],
    blurayReleased: true,
    productLinks: [
      { label: "Blu-rayを見る", url: "https://www.sonymusic.co.jp/artist/equal-love/discography/VVXL-186", sourceType: "official" },
      { label: "DVDを見る", url: "https://www.sonymusic.co.jp/artist/equal-love/discography/VVBL-203", sourceType: "official" },
    ],
    setlist: null,
    episodeNote: null,
    sourceType: "official",
    sourceUrls: ["https://equal-love.jp/schedule/detail/6259"],
    lastVerifiedDate: "2026-08-03",
  },
  {
    id: "live-6th-anniversary",
    title: "＝LOVE 6th ANNIVERSARY PREMIUM CONCERT",
    type: LIVE_TYPE.SOLO,
    isAnniversary: true,
    isGraduation: false,
    status: LIVE_STATUS.HELD,
    startDate: "2023-10-18",
    endDate: "2023-10-19",
    venues: [{ name: "さいたまスーパーアリーナ（2DAYS）", city: "さいたま市", date: "2023-10-18" }],
    blurayReleased: true,
    productLinks: [
      { label: "TYPE-Aを見る", url: "https://www.sonymusic.co.jp/artist/equal-love/discography/VVXL-205", sourceType: "official" },
    ],
    setlist: null,
    episodeNote: null,
    sourceType: "official",
    sourceUrls: ["https://equal-love.jp/feature/specialsite_6thconcert", "https://equal-love.jp/news/detail/7190"],
    lastVerifiedDate: "2026-08-03",
  },
  {
    id: "live-arena-tour-2024",
    title: "＝LOVEアリーナツアー2024「Tell me what's more than \"LOVE\"」",
    type: LIVE_TYPE.TOUR,
    isAnniversary: false,
    isGraduation: false,
    status: LIVE_STATUS.HELD,
    startDate: "2024-02-03",
    endDate: "2024-04-14",
    venues: [
      { name: "神戸ワールド記念ホール（初日）", city: "神戸", date: "2024-02-03" },
      { name: "有明アリーナ（ファイナル）", city: "東京", date: "2024-04-14" },
    ],
    blurayReleased: true,
    productLinks: [
      { label: "Blu-rayを見る", url: "https://www.sonymusic.co.jp/artist/equal-love/discography/VVXL-252", sourceType: "official" },
    ],
    setlist: null,
    episodeNote: null,
    sourceType: "reliable",
    sourceUrls: ["https://prtimes.jp/main/html/rd/p/000004153.000013546.html"],
    lastVerifiedDate: "2026-08-03",
  },
  // 【2026-12-07 v442 追加・本人の判断（REQUEST_2026-12-07c 1章）】＝LOVE×LIVE（冠番組「＝LOVE×LOVE」から生まれたライブ）。
  // 開催の事実と、セットリストの確かさを分けて持つ：
  // - 開催：公式 SCHEDULE 8401・8402（日付・開演・会場・出演）、公式 NEWS 8474（一般発売。主催 日本テレビ）、
  //   ソニー・ミュージックレーベルズの発表（PR TIMES 2024-05-22 10:00「初日が大盛況で終了」＝5/21 夜の開催を確認）。
  //   5/22 の昼・夜の2公演は公式の日程の告知で確かめた（開催のあとの公式・報道の記事は見つけていない＝未確認）。
  // - セットリスト：公式の発表は 5/21 の一部の曲を番号なしで挙げるだけ → setlists.js の UNVERIFIED_SETLIST_PERFORMANCES（推測しない）。
  // ゲストの出る対バン形式の公演なので「単独公演」とは呼ばず、種類 crossover（ゲスト・対バン公演）にした。ライブ履歴に載せるのは本人の判断。
  {
    id: "live-equal-love-x-live-2024",
    title: "＝LOVE×LIVE",
    type: LIVE_TYPE.CROSSOVER,
    isAnniversary: false,
    isGraduation: false,
    status: LIVE_STATUS.HELD,
    startDate: "2024-05-21",
    endDate: "2024-05-22",
    // 同じ会場の2日間（5/21 夜・5/22 昼・夜の3公演）。ほかの 2DAYS の公演と同じく1件にまとめる
    venues: [{ name: "ぴあアリーナMM（全3公演）", city: "神奈川", date: "2024-05-21" }],
    blurayReleased: false,
    productLinks: [],
    setlist: null,
    // 開催の確かさ（held）とセットリストの確かさ（setlist）を分けて持つ（任意の欄。無い公演は今までどおり）。
    // 値は setlists.js の verification と同じ言葉："official"（公式）／"press"（報道）／"unverified"（確かめられていない）
    confirmation: {
      held: "official",
      heldNote: "5/21 夜の開催は公式レーベルの発表で確認。5/22 の2公演は公式の日程の告知で確認（開催後の記事は未確認）",
      setlist: "unverified",
      setlistNote: "曲順は公式・報道で確認できていない（ファンのまとめのみ）",
    },
    episodeNote: "冠番組「＝LOVE×LOVE」から生まれたライブ。5月21日（夜）・22日（昼・夜）の全3公演で、≠ME・≒JOY との対バン形式、公演ごとにゲストが出演。セットリストは公式・報道で曲順を確かめられていないため載せていません。",
    sourceType: "official",
    sourceUrls: [
      "https://equal-love.jp/schedule/detail/8401",
      "https://equal-love.jp/schedule/detail/8402",
      "https://equal-love.jp/news/detail/8474",
      "https://prtimes.jp/main/html/rd/p/000004205.000013546.html",
    ],
    lastVerifiedDate: "2026-12-07",
  },
  {
    id: "live-7th-anniversary",
    title: "＝LOVE 7th ANNIVERSARY PREMIUM CONCERT",
    type: LIVE_TYPE.SOLO,
    isAnniversary: true,
    isGraduation: false,
    status: LIVE_STATUS.HELD,
    startDate: "2024-09-07",
    endDate: "2024-09-08",
    venues: [{ name: "Kアリーナ横浜（2DAYS）", city: "横浜", date: "2024-09-07" }],
    blurayReleased: true,
    productLinks: [
      { label: "TYPE-Aを見る", url: "https://www.sonymusic.co.jp/artist/equal-love/discography/VVXL-237", sourceType: "official" },
    ],
    setlist: null,
    episodeNote: null,
    sourceType: "reliable",
    sourceUrls: ["https://ototoy.jp/news/119585"],
    lastVerifiedDate: "2026-08-03",
  },
  {
    id: "live-arena-tour-2025",
    title: "＝LOVE ARENA TOUR 2025「～Timeless Tales～」",
    type: LIVE_TYPE.TOUR,
    isAnniversary: false,
    isGraduation: false,
    status: LIVE_STATUS.HELD,
    // 【2026-12-06 v439】以前はファイナル（5/5・6）だけの日付で、さいたま（2/2）・追加公演の有明（7/13）の
    // セットリストが範囲の外だった。公式のツアー特設ページの日程（全9日）で、初日〜追加公演の最終日にした
    // （周年ヒストリー anv-2025-timeless-tales と同じ範囲）。
    startDate: "2025-02-02",
    endDate: "2025-07-13",
    venues: [
      { name: "さいたまスーパーアリーナ（初日）", city: "さいたま市", date: "2025-02-02" },
      { name: "国立代々木競技場 第一体育館（ファイナル）", city: "東京", date: "2025-05-05" },
      { name: "有明アリーナ（追加公演）", city: "東京", date: "2025-07-12" },
    ],
    blurayReleased: true,
    productLinks: [
      { label: "Blu-rayを見る", url: "https://www.sonymusic.co.jp/artist/equal-love/discography/VVXL-274", sourceType: "official" },
    ],
    setlist: null,
    episodeNote: null,
    sourceType: "official",
    sourceUrls: ["https://equal-love.jp/feature/specialsite_tour2025", "https://www.thefirsttimes.jp/report/0000612633/"],
    lastVerifiedDate: "2026-12-06",
  },
  {
    // 【2026-08-23分割】以前はこのツアーの開催会場が異なる2公演（IGアリーナ・横浜スタジアム
    // FINAL）を1枚のカードにまとめ、映像商品も形態ごとに複数ボタンを並べていたが、
    // 「1公演＝1カード」で見やすくしてほしいという本人指示を受けて、公演ごとに
    // 別カードへ分割した（このカードはIGアリーナ公演分）。
    id: "live-8th-anniversary-tour-ig-arena",
    title: "＝LOVE 8th ANNIVERSARY PREMIUM TOUR（愛知・IGアリーナ公演）",
    type: LIVE_TYPE.TOUR,
    isAnniversary: true,
    isGraduation: false,
    status: LIVE_STATUS.HELD,
    // 【2026-12-06 v439】公式 SCHEDULE 10114 では IGアリーナ公演は 11/15（土）・11/16（日）の2日間。
    // 以前は 11/16 だけになっていたので2日間にした（映像商品・セットリストは 11/16 の DAY2）。
    // 会場名に「（2DAYS）」を付けると質問AI の会場の照合が外れる（R27 のテストで確かめた）ので、会場名はそのまま。
    startDate: "2025-11-15",
    endDate: "2025-11-16",
    venues: [{ name: "IGアリーナ", city: "愛知", date: "2025-11-15" }],
    blurayReleased: true,
    productLinks: [
      {
        label: "Blu-ray/DVDを見る（2026.06.17発売）",
        url: "https://www.sonymusic.co.jp/artist/equal-love/discography/VVXL-290",
        sourceType: "official",
      },
    ],
    setlist: null,
    episodeNote: null,
    sourceType: "official",
    // 【2026-12-06 v439】出典の NEWS 9827 は別のお知らせ（佐々木舞香「Trailblazers」のナビゲーター）だったので、
    // この公演の公式 SCHEDULE 10114（ツアー全18公演の日程）に差し替えた
    sourceUrls: ["https://equal-love.jp/schedule/detail/10114", "https://equal-love.jp/news/detail/11345"],
    lastVerifiedDate: "2026-12-06",
  },
  {
    id: "live-8th-anniversary-tour-yokohama-final",
    title: "＝LOVE 8th ANNIVERSARY PREMIUM TOUR FINAL in 横浜スタジアム",
    type: LIVE_TYPE.TOUR,
    isAnniversary: true,
    isGraduation: false,
    status: LIVE_STATUS.HELD,
    startDate: "2026-04-18",
    endDate: "2026-04-19",
    venues: [{ name: "横浜スタジアム（ファイナル）", city: "横浜", date: "2026-04-18" }],
    blurayReleased: true,
    // 【本人指示】完全生産限定盤/初回仕様限定盤Blu-ray/初回仕様限定盤DVDの3形態は、
    // 別々のボタンに分けず「Blu-ray / DVD発売（発売日）」の1本にまとめ、押すと
    // 公式の映像商品発売決定ページ（形態・価格の詳細はここに掲載）へ飛ぶようにする。
    productLinks: [
      {
        label: "Blu-ray / DVD（2026.10.14発売）を見る",
        url: "https://equal-love.jp/news/detail/11855",
        sourceType: "official",
      },
    ],
    // 収録内容（セットリスト等）の詳細は、本人指示により未発表のまま推測で書かず、
    // 公式サイトの続報を待ってから追記する（setlistは他カード同様、確認できるまでnull）。
    setlist: null,
    episodeNote: null,
    sourceType: "official",
    sourceUrls: ["https://natalie.mu/music/news/668885", "https://equal-love.jp/news/detail/11855"],
    // 【2026-10-23確認】公式ニュース（11855）の発売日 2026-10-14 を過ぎ、発売済み。
    lastVerifiedDate: "2026-10-23",
  },
  {
    id: "live-stadium-beyond-kyun",
    title: "＝LOVE STADIUM LIVE「Beyond \"KYUN\"♡」",
    type: LIVE_TYPE.SOLO,
    isAnniversary: false,
    isGraduation: false,
    status: LIVE_STATUS.HELD,
    startDate: "2026-06-20",
    endDate: "2026-06-21",
    venues: [{ name: "MUFGスタジアム（国立競技場）", city: "東京", date: "2026-06-20" }],
    // 【2026-10-23更新】映像商品の発売が決定（2026年12月23日発売予定、公式ニュース 12281）。
    // まだ発売前なので blurayReleased は false のまま。videoReleaseDate を見て画面に「映像化決定（発売予定）」を出す。
    // 【2026-12-23 v460 auto9】発売日（12/23）を迎えた。画面の言い方は日付で変わる（js/releaseStatus.js）。
    // blurayReleased を true にするのは、人が公式で発売を確かめたとき（自動の点検 check:live-video-date:… が知らせる）。
    // 【2026-12-25 v465 info12】公式の DISCOGRAPHY に5形態とも「RELEASE 2026.12.23」で載り（discography/detail/153〜157）、
    // 公式 NEWS 12483・12550・12551（発売記念のキャンペーン・店舗特典）にも延期・中止の記載が無いので、発売済みにした。
    blurayReleased: true,
    videoReleaseDate: "2026-12-23",
    productLinks: [
      {
        // 【2026-12-23 v460 auto9】題に「発売予定」を書かない（日付を過ぎても古い言い方が残るため）。予定かどうかは画面が日付で決める
        label: "Blu-ray / DVD（2026.12.23発売）を見る",
        url: "https://equal-love.jp/news/detail/12281",
        sourceType: "official",
      },
    ],
    setlist: null,
    episodeNote: null,
    sourceType: "official",
    sourceUrls: ["https://prtimes.jp/main/html/rd/p/000004904.000013546.html", "https://equal-love.jp/news/detail/12281"],
    lastVerifiedDate: "2026-12-25",
  },
  {
    id: "live-9th-anniversary-premium-concert",
    title: "＝LOVE 9th ANNIVERSARY PREMIUM CONCERT",
    type: LIVE_TYPE.SOLO,
    isAnniversary: true,
    isGraduation: false,
    // 【2026-10-23更新】2026年10月15日・16日に開催（2日間で約2万人を動員）。ライブレポートで確認。
    status: LIVE_STATUS.HELD,
    startDate: "2026-10-15",
    endDate: "2026-10-16",
    venues: [{ name: "TOYOTA ARENA TOKYO", city: "東京", date: "2026-10-15" }],
    blurayReleased: null,
    // 【v466 info13】DAY2（2026-10-16）の「恋、はじめました。」のコンサート音源が、2026年12月18日 0:00 から
    // 各種ダウンロード・ストリーミングで配信されている（公式 NEWS 12566・2026.12.17）。映像の商品ではないので
    // blurayReleased は変えない。案内は公式のお知らせのページへ（kind: "audio"。音源そのものはアプリに入れない）。
    productLinks: [
      {
        label: "DAY2の「恋、はじめました。」コンサート音源（2026年12月18日から配信）を見る",
        url: "https://equal-love.jp/news/detail/12566",
        sourceType: "official",
        kind: "audio",
      },
    ],
    setlist: null,
    episodeNote: "開場16:30／開演18:00（2日間とも）。東京ドーム公演を控えた9周年記念の単独公演で、2日間で約2万人を動員した。DAY2で歌った「恋、はじめました。」のコンサート音源が、2026年12月18日から各種ダウンロード・ストリーミングで配信されている（公式のお知らせ）。",
    sourceType: "official",
    sourceUrls: [
      "https://equal-love.jp/news/detail/11612",
      "https://news.yahoo.co.jp/articles/39890f831a22ddb8aa4c519c40982d636fbe2e26",
      "https://news.yahoo.co.jp/articles/142bf53279c948ad475949f6bf2cfac7a92454cc",
      "https://entameclip.com/news/491354/",
      "https://equal-love.jp/news/detail/12566",
    ],
    lastVerifiedDate: "2026-12-26",
  },
  {
    id: "live-tokyo-dome-announced",
    // 【2026-10-23更新】公式の公演名「＝LOVE in TOKYO DOME」に合わせた（公式ニュース 11613・12269）。
    // 【2026-12-05 v438 更新漏れの修正】9周年公演（2026-10-16）で公演名「全ては＝LOVE」が発表され、公式の告知・予定は
    // 「＝LOVE in TOKYO DOME「全ては＝LOVE」」になっている（公式 NEWS 12299・12474、SCHEDULE 11617・11618）ので合わせた。
    title: "＝LOVE in TOKYO DOME「全ては＝LOVE」",
    type: LIVE_TYPE.SOLO,
    isAnniversary: false,
    isGraduation: false,
    status: LIVE_STATUS.ANNOUNCED,
    startDate: "2027-01-19",
    endDate: "2027-01-20",
    venues: [{ name: "東京ドーム", city: "東京", date: "2027-01-19" }],
    blurayReleased: null,
    productLinks: [],
    setlist: null,
    episodeNote: "＝LOVE初の東京ドーム公演。開場16:00／開演18:00（2日間とも）。",
    sourceType: "official",
    sourceUrls: [
      "https://equal-love.jp/news/detail/11613",
      "https://equal-love.jp/news/detail/12269",
      "https://equal-love.jp/news/detail/12299",
      "https://equal-love.jp/schedule/detail/11617",
      "https://news.yahoo.co.jp/articles/b12009da8bcb7ac318d921770128010c8f26cd4e",
    ],
    lastVerifiedDate: "2026-12-05",
  },
  {
    // 【2026-10-23追加】9周年公演（2026-10-16）で発表。公式ニュース 12275 で公演名・日程・会場を確認。
    // 開場・開演時間は公式未発表のため載せていない。
    id: "live-nagoya-dome-announced",
    title: "＝LOVE DOME LIVE in NAGOYA「全ては＝LOVE」",
    type: LIVE_TYPE.SOLO,
    isAnniversary: false,
    isGraduation: false,
    status: LIVE_STATUS.ANNOUNCED,
    startDate: "2027-02-24",
    endDate: "2027-02-25",
    venues: [{ name: "バンテリンドーム ナゴヤ", city: "愛知", date: "2027-02-24" }],
    blurayReleased: null,
    productLinks: [],
    setlist: null,
    episodeNote: null,
    sourceType: "official",
    sourceUrls: ["https://equal-love.jp/news/detail/12275"],
    lastVerifiedDate: "2026-10-23",
  },
];
