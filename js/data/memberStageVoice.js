// 【2026-10-01新設・本人指示】メンバー個人ページの「STAGE（舞台・ミュージカル・朗読劇）」と
// 「VOICE（声優・ボイス出演）」セクションに表示するデータ。
//
// ■ 構造の考え方
//   memberActivities.js は「1メンバー1件」のデータだが、舞台・声優作品は
//   「1作品に複数メンバーが出演する」（駅メモ！＝12人、けものフレンズ＝12人など）ため、
//   ここでは「作品ごとに1件、出演メンバーは casts 配列」という形にしている。
//   こうすると作品名・公式リンク・説明を作品ごとに1か所だけ書けば済み、
//   各メンバーのページには membersScreen 側が該当メンバーの出演だけを抜き出して表示する。
//
// ■ 新しい出演が決まったとき
//   STAGE_PRODUCTIONS または VOICE_APPEARANCES の配列に1件オブジェクトを足すだけでよい
//   （並び順は sortKey から自動で新しい順になるので、書く場所は問わない）。
//
// ■ 掲載ルール（本人指示）
//   ・公式情報（作品公式 → ＝LOVE公式 → 制作・出版・放送局公式 → 信頼できる報道）で
//     確認できたものだけを載せる。Wikipediaやまとめだけが根拠のものは載せない（保留）。
//   ・役名が公式情報で確認できないものは role を null にし、credit に「出演」等を書く。
//   ・単なるライブ・トークイベントは載せない。ナレーションのみは category を「ナレーション」にして区別する。

// 現役10人＋2018年の舞台に出演していた2人のID（members.jsのidと一致させる）。
// 【本人方針】キャスト一覧は当時の出演者を全員同列に表示し、現在の在籍状況（現役／卒業）で
// ラベル付け・区別をしない。今後同形式のデータを足すときも同じルールにする。
const ID = {
  otani: "otani-emiri",
  oba: "oba-hana",
  otoshima: "otoshima-risa",
  saito: "saito-kiara",
  sasaki: "sasaki-maika",
  takamatsu: "takamatsu-hitomi",
  takiwaki: "takiwaki-shoko",
  noguchi: "noguchi-iori",
  morohashi: "morohashi-sana",
  yamamoto: "yamamoto-anna",
  nagisa: "saito-nagisa",
  nonno: "satake-nonno",
};

// 配役1件を作る小さな補助関数。role＝役名（表示時に「〜役」が付く）、credit＝役名が無いときの表記。
function cast(memberId, role, credit = null) {
  return { memberId, role, credit };
}

export const STAGE_CATEGORY = {
  STAGE: "舞台",
  MUSICAL: "ミュージカル",
  READING: "朗読劇",
};

export const VOICE_CATEGORY = {
  TV_ANIME: "TVアニメ",
  MOVIE_ANIME: "劇場アニメ",
  GAME: "ゲーム",
  DUBBING: "日本語吹替",
  VOICE_DRAMA: "ボイスドラマ",
  CHARACTER: "キャラクターボイス",
  NARRATION: "ナレーション",
};

// 公式リンクのラベル。作品公式サイトと＝LOVE公式の出演情報で表記を統一する。
const OFFICIAL = "公式サイト";
const EL_INFO = "出演情報を見る";
const REPORT = "関連記事";

const LAST_VERIFIED = "2026-10-01";

// ---------------- STAGE ----------------

export const STAGE_PRODUCTIONS = [
  {
    id: "stage-kemono-friends-2018",
    category: STAGE_CATEGORY.STAGE,
    title: "あにてれ×＝LOVE ステージプロジェクト「けものフレンズ」",
    yearLabel: "2018年",
    sortKey: "2018-02-15",
    period: "2018年2月15日〜18日　AiiA 2.5 Theater Tokyo",
    description: "＝LOVE結成当時の12人全員が出演",
    showFullCast: true,
    casts: [
      cast(ID.otani, "リョコウバト"),
      cast(ID.oba, "オーストラリアデビル"),
      cast(ID.otoshima, "ニホンカワウソ"),
      cast(ID.saito, "アリゾナジャガー"),
      cast(ID.nagisa, "ツチノコ"),
      cast(ID.sasaki, "シヴァテリウム"),
      cast(ID.nonno, "ケープライオン"),
      cast(ID.takamatsu, "ニホンオオカミ"),
      cast(ID.takiwaki, "オオウミガラス"),
      cast(ID.noguchi, "オーロックス"),
      cast(ID.morohashi, "ディアトリマ"),
      cast(ID.yamamoto, "ダイアウルフ"),
    ],
    links: [
      { label: OFFICIAL, url: "https://www.nelke.co.jp/stage/anitele=love_kemono-friends/" },
      { label: EL_INFO, url: "https://equal-love.jp/news/detail/389" },
    ],
    // 「＝LOVEについて」画面の舞台カード用。個人ページと共通のcasts・linksを再利用し、ここには追加の概要だけを持たせる。
    groupStage: {
      dateText: "2018年2月15日〜18日",
      venue: "AiiA 2.5 Theater Tokyo",
      summary: "テレビ東京「あにてれ」と＝LOVEによるステージプロジェクト第1弾。結成当時の＝LOVEメンバー12人が『けものフレンズ』のキャラクターを演じ、芝居・歌・ダンスを組み合わせたステージに挑戦した。",
      credit: "脚本・演出：川尻恵太",
    },
    lastVerifiedDate: LAST_VERIFIED,
  },
  {
    id: "stage-girlfriend-kari-2018",
    category: STAGE_CATEGORY.STAGE,
    title: "あにてれ×＝LOVE ステージプロジェクト「ガールフレンド（仮）」",
    yearLabel: "2018年",
    sortKey: "2018-07-16",
    period: "2018年7月16日〜22日　品川プリンスホテル クラブeX",
    description: "＝LOVE結成当時の12人全員が出演",
    showFullCast: true,
    casts: [
      cast(ID.otani, "村上文緒"),
      cast(ID.oba, "望月エレナ"),
      cast(ID.otoshima, "天都かなた"),
      cast(ID.saito, "朝比奈桃子"),
      cast(ID.nagisa, "クロエ・ルメール"),
      cast(ID.sasaki, "一ノ瀬友恵"),
      cast(ID.nonno, "押井知"),
      cast(ID.takamatsu, "椎名心実"),
      cast(ID.takiwaki, "鴫野睦"),
      cast(ID.noguchi, "風町陽歌"),
      cast(ID.morohashi, "櫻井明音"),
      cast(ID.yamamoto, "篠宮りさ"),
    ],
    links: [
      { label: OFFICIAL, url: "https://www.nelke.co.jp/stage/anitele=love_girlfriend-kari/" },
      { label: EL_INFO, url: "https://equal-love.jp/news/detail/765" },
    ],
    groupStage: {
      dateText: "2018年7月16日〜22日",
      venue: "品川プリンスホテル クラブeX",
      summary: "「あにてれ×＝LOVE ステージプロジェクト」第2弾。結成当時の＝LOVEメンバー12人が人気ゲーム『ガールフレンド（仮）』のキャラクターを演じた舞台作品。舞台本編に加えて、＝LOVE楽曲を披露するアフターミニライブも行われた。",
      credit: null,
    },
    lastVerifiedDate: LAST_VERIFIED,
  },
  {
    id: "stage-noshokusakuretsu-2019",
    category: STAGE_CATEGORY.STAGE,
    title: "舞台「脳漿炸裂ガール 〜人間動物園〜」",
    yearLabel: "2019年",
    sortKey: "2019-07-11",
    period: "2019年7月11日〜15日　六行会ホール",
    description: "ボカロ曲「脳漿炸裂ガール」の舞台化。佐々木舞香にとって個人での舞台初出演。",
    casts: [cast(ID.sasaki, "文明開花ガール")],
    links: [{ label: EL_INFO, url: "https://equal-love.jp/news/detail/1709" }],
    lastVerifiedDate: LAST_VERIFIED,
  },
  {
    id: "stage-dustbunnyshow-2021",
    category: STAGE_CATEGORY.STAGE,
    title: "Juliet aria『DustBunnySHOW』",
    yearLabel: "2021年",
    sortKey: "2021-11-07",
    period: "2021年11月7日・8日　品川プリンスホテル クラブeX",
    description: "多彩な女性パフォーマーが集うダークファンタジーショー。2021年4月の公演は中止となり、11月に上演された。",
    casts: [cast(ID.morohashi, "シアン")],
    links: [{ label: OFFICIAL, url: "https://www.nelke.co.jp/stage/DustBunnySHOW/" }],
    lastVerifiedDate: LAST_VERIFIED,
  },
  {
    id: "stage-kimiuso-reading-2023",
    category: STAGE_CATEGORY.READING,
    title: "音楽朗読劇「四月は君の嘘」",
    yearLabel: "2023年",
    sortKey: "2023-03-31",
    period: "2023年3月27日〜4月2日（大場花菜の出演は3月31日の昼・夜公演）",
    description: "新川直司の漫画を音楽朗読劇化。公演ごとに出演の組み合わせが変わる形式で上演された。",
    casts: [cast(ID.oba, "宮園かをり")],
    links: [
      { label: OFFICIAL, url: "https://kimiuso-reading.jp/" },
      { label: EL_INFO, url: "https://equal-love.jp/news/detail/6354" },
    ],
    lastVerifiedDate: LAST_VERIFIED,
  },
  {
    id: "stage-seven-otaku-2023",
    category: STAGE_CATEGORY.STAGE,
    title: "舞台「七人のおたく cult seven THE STAGE」",
    yearLabel: "2023年",
    sortKey: "2023-03-04",
    period: "2023年3月4日〜19日　東京・紀伊國屋サザンシアター／大阪・サンケイホールブリーゼ",
    description: "無線おたく・水上令子役で出演。",
    casts: [cast(ID.morohashi, "水上令子")],
    links: [
      { label: OFFICIAL, url: "https://www.mmj-pro.co.jp/cult-seven/" },
      { label: EL_INFO, url: "https://equal-love.jp/news/detail/6022" },
    ],
    lastVerifiedDate: LAST_VERIFIED,
  },
  {
    id: "stage-jingi-nakinai-gal-2023",
    category: STAGE_CATEGORY.STAGE,
    title: "舞台「仁義なきギャル組長〜ジャーナリスト土門瑛太の“M資金”真相解明ファイル〜」",
    yearLabel: "2023年",
    sortKey: "2023-04-12",
    period: "2023年4月12日〜16日　日本橋公会堂",
    description: "17歳のギャル組長・金崎龍子役で出演。",
    casts: [cast(ID.morohashi, "金崎龍子")],
    links: [{ label: EL_INFO, url: "https://equal-love.jp/news/detail/6265" }],
    lastVerifiedDate: LAST_VERIFIED,
  },
  {
    id: "stage-fruits-basket-2nd-2023",
    category: STAGE_CATEGORY.STAGE,
    title: "舞台「フルーツバスケット 2nd season」",
    yearLabel: "2023年",
    sortKey: "2023-10-06",
    period: "2023年10月6日〜15日　大手町三井ホール",
    description: "高屋奈月の人気漫画の舞台化第2弾。",
    casts: [cast(ID.noguchi, "草摩依鈴")],
    links: [
      { label: OFFICIAL, url: "https://fruba-stage.jp/" },
      { label: EL_INFO, url: "https://equal-love.jp/news/detail/6666" },
    ],
    lastVerifiedDate: LAST_VERIFIED,
  },
  {
    id: "stage-tokyo-revengers-musical-2023",
    category: STAGE_CATEGORY.MUSICAL,
    title: "ミュージカル「東京リベンジャーズ」",
    yearLabel: "2023年",
    sortKey: "2023-11-24",
    period: "2023年11月24日〜12月3日　東京・天王洲 銀河劇場／大阪・メルパルクホール大阪",
    description: "和久井健の漫画『東京卍リベンジャーズ』のミュージカル化。",
    casts: [cast(ID.sasaki, "橘日向")],
    links: [
      { label: OFFICIAL, url: "https://tokyo-revengers-musical.com/" },
      { label: EL_INFO, url: "https://equal-love.jp/news/detail/7010" },
    ],
    lastVerifiedDate: LAST_VERIFIED,
  },
  {
    id: "stage-most-distant-day-2024",
    category: STAGE_CATEGORY.READING,
    title: "朗読劇「THE MOST DISTANT DAY FROM YOU」",
    yearLabel: "2024年",
    sortKey: "2024-07-09",
    period: "2024年7月9日　サントリーホール ブルーローズ（諸橋沙夏の出演は7月9日の回）",
    description: "別所哲也・宮田大（チェロ）・野村万之丞（狂言）らと共演する、演劇×音楽×伝統芸能の朗読劇。",
    casts: [cast(ID.morohashi, null, "出演")],
    links: [
      { label: OFFICIAL, url: "https://the-most-distant-day-from-you.jimdosite.com/" },
      { label: EL_INFO, url: "https://equal-love.jp/news/detail/8408" },
    ],
    lastVerifiedDate: LAST_VERIFIED,
  },
  {
    id: "stage-kizame-byoushin-2024",
    category: STAGE_CATEGORY.READING,
    title: "朗読劇「刻め！秒針よりも速く！！」",
    yearLabel: "2024年",
    sortKey: "2024-11-30",
    period: "2024年11月30日12:00の回　シアター・アルファ東京",
    description: "日替わりゲストとして出演。",
    casts: [cast(ID.morohashi, null, "ゲスト出演")],
    links: [{ label: EL_INFO, url: "https://equal-love.jp/news/detail/9109" }],
    lastVerifiedDate: LAST_VERIFIED,
  },
];

// ---------------- VOICE ----------------

// 駅メモ！の配役（2017年の公式発表＝代々木アニメーション学院 2017-09-12 で12人全員の配役を確認済み）。
// 【2026-10-27修正】以前は現役10人分だけだったが、冒頭の本人方針「当時の出演者を全員同列に表示」に合わせ、
// 在籍当時に担当していた齊藤なぎさ（新阪ルナ）・佐竹のん乃（象潟いろは）を追加した（並びは12人の指定順）。
// 【2026-10-28修正】齋藤樹愛羅にだけ付いていた credit「（初代）」を外した。2020年のボイスリニューアル（運営会社の発表 2020-06-26）で
// ＝LOVE担当キャラクターの声が交代したことは読み取れるが、キャラクターごとの交代は公式で確認しきれず、1人だけ付けると不揃いになるため。
// 交代の事実は作品の説明文（description）の1文で示す。memberActivities.js にあった齋藤樹愛羅の重複カード（旧id: saito-kiara-stage）は
// このVOICE側にまとめて削除した。
const EKIMEMO_CASTS = [
  cast(ID.otani, "黄陽セリア"),
  cast(ID.oba, "汀良いちほ"),
  cast(ID.otoshima, "作草部チコ"),
  cast(ID.saito, "黄陽レイカ"),
  cast(ID.nagisa, "新阪ルナ"),
  cast(ID.sasaki, "恋浜みろく"),
  cast(ID.nonno, "象潟いろは"),
  cast(ID.takamatsu, "王子しぐれ"),
  cast(ID.takiwaki, "新居浜ありす"),
  cast(ID.noguchi, "為栗メロ"),
  cast(ID.morohashi, "新居浜いずな"),
  cast(ID.yamamoto, "シャルロッテ＝フォン＝ハノーファー"),
];

export const VOICE_APPEARANCES = [
  {
    id: "voice-ekimemo-game-2017",
    category: VOICE_CATEGORY.GAME,
    title: "ステーションメモリーズ！（駅メモ！）",
    yearLabel: "2017年",
    sortKey: "2017-09-12",
    description: "＝LOVEのメンバーがゲーム内キャラクター（でんこ）の声を担当。2020年6月26日、運営会社が新たな声優の起用によるボイスリニューアルを発表した。",
    casts: EKIMEMO_CASTS,
    links: [
      { label: EL_INFO, url: "https://www.yoani.co.jp/20170912-2/" },
      { label: "ボイスリニューアルの発表（運営会社）", url: "https://www.mobilefactory.jp/newsrelease/2020/20200626/" },
    ],
    lastVerifiedDate: "2026-10-28",
  },
  {
    id: "voice-haikara-2017",
    category: VOICE_CATEGORY.MOVIE_ANIME,
    title: "劇場版「はいからさんが通る 前編 〜紅緒、花の17歳〜」",
    yearLabel: "2017年",
    sortKey: "2017-11-11",
    description: "声優としての初挑戦（声優デビュー）作品。",
    casts: [cast(ID.sasaki, null, "声の出演"), cast(ID.takamatsu, null, "声の出演"), cast(ID.takiwaki, null, "声の出演")],
    links: [{ label: OFFICIAL, url: "http://haikarasan.net/news/index00100000.html" }],
    lastVerifiedDate: LAST_VERIFIED,
  },
  {
    id: "voice-ekimemo-short-2018",
    category: VOICE_CATEGORY.TV_ANIME,
    title: "駅メモ！ショートアニメ",
    yearLabel: "2018年",
    sortKey: "2018-01-31",
    description: "ゲームのショートアニメ版（横手編）。＝LOVEメンバーが出演。",
    // 【2026-10-27修正】公式ニュース427の配役表どおり、在籍当時の齊藤なぎさ（ルナ）・佐竹のん乃（女生徒）を追加（並びも公式の表の順）
    casts: [
      cast(ID.sasaki, "みろく"),
      cast(ID.noguchi, "メロ"),
      cast(ID.nagisa, "ルナ"),
      cast(ID.otani, "愛美"),
      cast(ID.takamatsu, "静香"),
      cast(ID.otoshima, "女生徒"),
      cast(ID.oba, "女生徒"),
      cast(ID.takiwaki, "女生徒"),
      cast(ID.nonno, "女生徒"),
      cast(ID.saito, "女生徒"),
      cast(ID.morohashi, "女生徒"),
      cast(ID.yamamoto, "女生徒"),
    ],
    links: [{ label: EL_INFO, url: "https://equal-love.jp/news/detail/427" }],
    lastVerifiedDate: LAST_VERIFIED,
  },
  {
    id: "voice-starship-troopers-2018",
    category: VOICE_CATEGORY.DUBBING,
    title: "スターシップ・トゥルーパーズ レッドプラネット（日本語吹替版）",
    yearLabel: "2018年",
    sortKey: "2018-02-10",
    description: "＝LOVEメンバーが日本語吹替版に参加。",
    casts: [cast(ID.sasaki, "タミ・カマチョ"), cast(ID.morohashi, "サナ", "（空港グランドスタッフ）")],
    links: [
      { label: OFFICIAL, url: "https://sst-mars.jp/cast.html" },
      { label: REPORT, url: "https://natalie.mu/music/news/259497" },
    ],
    lastVerifiedDate: LAST_VERIFIED,
  },
  {
    id: "voice-sns-police-2018",
    category: VOICE_CATEGORY.TV_ANIME,
    title: "SNSポリス",
    yearLabel: "2018年",
    sortKey: "2018-04-08",
    casts: [cast(ID.noguchi, "けつ美"), cast(ID.morohashi, "リアル")],
    links: [{ label: EL_INFO, url: "https://equal-love.jp/news/detail/479" }],
    lastVerifiedDate: LAST_VERIFIED,
  },
  {
    id: "voice-yamishibai-6-2018",
    category: VOICE_CATEGORY.TV_ANIME,
    title: "闇芝居 六期",
    yearLabel: "2018年",
    sortKey: "2018-07-06",
    description: "テレビ東京のホラー短編アニメ。",
    casts: [cast(ID.sasaki, null, "声の出演"), cast(ID.noguchi, null, "声の出演")],
    links: [
      { label: OFFICIAL, url: "https://www.tv-tokyo.co.jp/anime/yamishibai6/staff/" },
      { label: EL_INFO, url: "https://equal-love.jp/news/detail/652" },
    ],
    lastVerifiedDate: LAST_VERIFIED,
  },
  {
    id: "voice-friday-13th-2018",
    category: VOICE_CATEGORY.GAME,
    title: "Friday the 13th: The Game（日本語版）",
    yearLabel: "2018年",
    // 【2026-10-28修正】sortKey を根拠の見当たらない 2018-08-02 から、＝LOVE公式ニュース553 の発売日 2018-07-13 に直し、公式553を出典に足した。
    sortKey: "2018-07-13",
    casts: [cast(ID.sasaki, "ジェニー・マイヤーズ"), cast(ID.noguchi, "ヴァネッサ・ジョーンズ")],
    links: [
      { label: EL_INFO, url: "https://equal-love.jp/news/detail/553" },
      { label: REPORT, url: "https://www.famitsu.com/news/201806/30159416.html" },
    ],
    lastVerifiedDate: "2026-10-28",
  },
  {
    id: "voice-hashiritsuzukete-2018",
    category: VOICE_CATEGORY.TV_ANIME,
    title: "走り続けてよかったって。",
    yearLabel: "2018年",
    sortKey: "2018-10-08",
    description: "代々木アニメーション学院をモチーフにしたオリジナルアニメ。",
    casts: [cast(ID.noguchi, "大森千歌子")],
    // 【2026-10-28】出典がPR TIMESだけだったため、＝LOVE公式ニュース934（役名・放送開始日を確認）を足した。
    links: [
      { label: OFFICIAL, url: "https://prtimes.jp/main/html/rd/p/000000054.000025517.html" },
      { label: EL_INFO, url: "https://equal-love.jp/news/detail/934" },
    ],
    lastVerifiedDate: "2026-10-28",
  },
  {
    // 【2026-10-27追加】＝LOVE公式ニュース1142（2018-11-06）を開いて確認。ゲーム内での実装日・入手方法は
    // ゲーム公式の告知を確認できなかったため書かない（sortKey は公式ニュースの掲載日）。
    id: "voice-othellonia-2018",
    category: VOICE_CATEGORY.GAME,
    title: "逆転オセロニア",
    yearLabel: "2018年",
    sortKey: "2018-11-06",
    description: "DeNAのスマートフォンゲーム。新キャラクター「レアー」（進化後［大地の息吹］レアー／闘化後［惠穣の女神］レアー）のキャラクターボイスを担当。",
    casts: [cast(ID.morohashi, "レアー")],
    links: [{ label: EL_INFO, url: "https://equal-love.jp/news/detail/1142" }],
    lastVerifiedDate: "2026-10-27",
  },
  {
    // 【2026-10-27追加】＝LOVE公式の告知は見つからなかったが、ゲーム専門メディア 4Gamer.net の記事（2017-11-14）を
    // 開いて確認した。このファイルの掲載ルール（作品公式 → ＝LOVE公式 → 制作側公式 → 信頼できる報道）の
    // 「信頼できる報道」に当たり、既存のファミ通・Gamer の記事と同じ扱い（REPORTラベル）にしている。
    // sortKey は記事の掲載日（起用の発表日）。サービスの現況は未確認のため書かない。
    id: "voice-minna-de-casino-2017",
    category: VOICE_CATEGORY.GAME,
    title: "みんなでカジノ",
    yearLabel: "2017年",
    sortKey: "2017-11-14",
    description: "エイジのソーシャルカジノゲーム。ナビゲートキャラクター「七星さくら」の声を担当。",
    casts: [cast(ID.morohashi, "七星さくら")],
    links: [{ label: REPORT, url: "https://www.4gamer.net/games/401/G040163/20171114036/" }],
    lastVerifiedDate: "2026-10-27",
  },
  {
    id: "voice-enoshimans-jellyfish-2019",
    category: VOICE_CATEGORY.TV_ANIME,
    title: "えのしまんず SPIN OFF「クラゲの相談」",
    yearLabel: "2019年",
    sortKey: "2019-03-01",
    description: "新江ノ島水族館のスピンオフアニメ。大場花菜はナレーションを担当。",
    casts: [cast(ID.noguchi, "たま"), cast(ID.oba, null, "ナレーション")],
    links: [{ label: EL_INFO, url: "https://equal-love.jp/news/detail/1264" }],
    lastVerifiedDate: LAST_VERIFIED,
    // 大場花菜はナレーションのみなので、このメンバーだけ区分を差し替えて表示する
    categoryOverrides: { [ID.oba]: VOICE_CATEGORY.NARRATION },
  },
  {
    id: "voice-monster-collect-2019",
    category: VOICE_CATEGORY.CHARACTER,
    title: "モンスターコレクト ＝LOVEコラボ",
    yearLabel: "2019〜2020年",
    sortKey: "2019-05-17",
    description: "メンバーがキャラクターを考案し、ボイスも担当した企画（第1弾〜第4弾で当時の12人全員が参加）。",
    // 【2026-10-27修正】公式ニュース1755（2020-01-14）の各弾の表記に合わせた：第1弾に齊藤なぎさ、
    // 第3弾-2に佐竹のん乃を追加し、第3弾を「-1（大場・山本）」「-2（音嶋・佐竹）」に分けて表記。
    // 担当キャラクター名は公式ページに記載が無い（画像のみ）ため、引き続き載せない。
    casts: [
      cast(ID.sasaki, null, "キャラクター考案・ボイス（第1弾）"),
      cast(ID.noguchi, null, "キャラクター考案・ボイス（第1弾）"),
      cast(ID.nagisa, null, "キャラクター考案・ボイス（第1弾）"),
      cast(ID.takiwaki, null, "キャラクター考案・ボイス（第1弾）"),
      cast(ID.takamatsu, null, "キャラクター考案・ボイス（第2弾）"),
      cast(ID.otani, null, "キャラクター考案・ボイス（第2弾）"),
      cast(ID.oba, null, "キャラクター考案・ボイス（第3弾-1）"),
      cast(ID.yamamoto, null, "キャラクター考案・ボイス（第3弾-1）"),
      cast(ID.otoshima, null, "キャラクター考案・ボイス（第3弾-2）"),
      cast(ID.nonno, null, "キャラクター考案・ボイス（第3弾-2）"),
      cast(ID.saito, null, "キャラクター考案・ボイス（第4弾）"),
      cast(ID.morohashi, null, "キャラクター考案・ボイス（第4弾）"),
    ],
    // 【2026-10-28】sortKey 2019-05-17 は、運営会社のプレスリリース・4Gamer で第1弾（2019年5月17日〜31日）を確認できたため正しい
    // （公式1755は第4弾までの一覧を後からまとめた告知）。根拠として4Gamerの記事を足した。
    links: [
      { label: EL_INFO, url: "https://equal-love.jp/news/detail/1755" },
      { label: REPORT, url: "https://www.4gamer.net/games/410/G041058/20190520035/" },
    ],
    lastVerifiedDate: "2026-10-28",
  },
  {
    // 【2026-10-28更新】＝LOVE公式ニュース2586（2020-01-27）で齋藤樹愛羅のトリシャ役（2020年1月30日実装）を確認し、
    // 同じ作品なので新規カードにせず配役を1件足した。
    id: "voice-latale-2019",
    category: VOICE_CATEGORY.GAME,
    title: "ゆめいろファンタジー ラテール",
    yearLabel: "2019・2020年",
    sortKey: "2019-10-16",
    description: "齋藤樹愛羅（トリシャ役）は2020年1月30日実装のキャラクター。",
    casts: [cast(ID.noguchi, "シャオ"), cast(ID.sasaki, "アネス"), cast(ID.takamatsu, "ユラ"), cast(ID.saito, "トリシャ")],
    links: [
      { label: REPORT, url: "https://www.gamer.ne.jp/news/201909200111/" },
      { label: EL_INFO, url: "https://equal-love.jp/news/detail/2586" },
    ],
    lastVerifiedDate: "2026-10-28",
  },
  {
    // 【2026-10-28追加】＝LOVE公式ニュース2101（2019-09-10）で確認。企業キャンペーンのキャラクターボイスなので、
    // 月見パイもち子と同じ「キャラクターボイス」で登録。キャンペーンサイトは終了している可能性があるためリンクは＝LOVE公式だけにした。
    id: "voice-qtta-uranaibu-2019",
    category: VOICE_CATEGORY.CHARACTER,
    title: "東洋水産「QTTA」エールプロジェクト「QTTA学園占い部」",
    yearLabel: "2019年",
    sortKey: "2019-09-09",
    description: "QTTA新フレーバー発売に合わせたキャンペーンサイト内コンテンツのキャラクターボイス。2019年9月9日〜20日、QTTA公式Twitterで占いボイス付きリプライが届くキャンペーンを実施。",
    casts: [cast(ID.sasaki, "辻井雪穂"), cast(ID.noguchi, "大喜閑子")],
    links: [{ label: EL_INFO, url: "https://equal-love.jp/news/detail/2101" }],
    lastVerifiedDate: "2026-10-28",
  },
  {
    id: "voice-santa-company-2019",
    category: VOICE_CATEGORY.MOVIE_ANIME,
    title: "劇場アニメ「サンタ・カンパニー 〜クリスマスの秘密〜」",
    yearLabel: "2019年",
    sortKey: "2019-11-29",
    casts: [cast(ID.sasaki, "カワイイ天使"), cast(ID.noguchi, "オネエ天使")],
    links: [
      { label: OFFICIAL, url: "http://santa-company.net/special/" },
      { label: EL_INFO, url: "https://equal-love.jp/schedule/detail/2245" },
    ],
    lastVerifiedDate: LAST_VERIFIED,
  },
  {
    id: "voice-megido72-2020",
    category: VOICE_CATEGORY.GAME,
    title: "メギド72",
    yearLabel: "2020年",
    sortKey: "2020-01-06",
    // 【2026-10-27追記】XRライブは別カードにせず、同じ作品の説明に1文足す（二重登録を避けるため）。公式ニュース11053で確認。
    description: "2026年1月9日の「メギド７２ 1st XR Live『幻境エンタングル -交錯する運命-』」にもネフィリム役で出演した（本人の登壇はなし）。",
    casts: [cast(ID.noguchi, "ネフィリム")],
    links: [
      { label: EL_INFO, url: "https://equal-love.jp/news/detail/2516" },
      { label: "XRライブの出演情報", url: "https://equal-love.jp/news/detail/11053" },
    ],
    lastVerifiedDate: LAST_VERIFIED,
  },
  {
    id: "voice-kemono-friends-3-2020",
    category: VOICE_CATEGORY.GAME,
    title: "けものフレンズ3",
    yearLabel: "2020年",
    sortKey: "2020-01-06",
    description: "ねずみ年にちなんで新登場したフレンズのCVを担当。",
    casts: [cast(ID.sasaki, "カピバラ"), cast(ID.noguchi, "チンチラ"), cast(ID.otani, "デグー")],
    links: [{ label: EL_INFO, url: "https://equal-love.jp/news/detail/2515" }],
    lastVerifiedDate: LAST_VERIFIED,
  },
  {
    id: "voice-zekkyou-gakkyuu-2020",
    category: VOICE_CATEGORY.VOICE_DRAMA,
    title: "絶叫学級 黄泉の誕生編 ボイスドラマ",
    yearLabel: "2020年",
    sortKey: "2020-02-21",
    description: "集英社みらい文庫『絶叫学級』100時間目突破記念のボイスドラマ（全4話）。",
    casts: [cast(ID.sasaki, "優美／黄泉"), cast(ID.noguchi, "瑞希悠"), cast(ID.saito, "田中詩織")],
    links: [{ label: EL_INFO, url: "https://equal-love.jp/news/detail/2687" }],
    lastVerifiedDate: LAST_VERIFIED,
  },
  {
    id: "voice-shinepost-2022",
    category: VOICE_CATEGORY.TV_ANIME,
    title: "シャインポスト",
    yearLabel: "2022年",
    sortKey: "2022-07-19",
    // 【2026-10-27追記】ゆらゆらシスターズは作品内（劇中）のユニット。本人がVTuber・別名義で活動したわけではないので、
    // 独立したカードにはせず、この作品の説明に1文足す形にしている（作品公式のキャラクターページ・RELEASEページで確認）。
    // 『ゆらゆらワンダフルワールド』の配信日は作品公式ページに記載が無い（配信サイトの表示のみ）ため、日付は書かない。
    description:
      "齋藤樹愛羅（広瀬実唯菜）は、劇中の2人組アイドルユニット「ゆらゆらシスターズ」（ナターリャ CV.古賀葵 とのユニット）の一員として歌唱も担当。配信曲『ゆらゆらワンダフルワールド』。",
    casts: [cast(ID.noguchi, "兎塚七海"), cast(ID.saito, "広瀬実唯菜")],
    links: [
      { label: EL_INFO, url: "https://equal-love.jp/news/detail/5116" },
      { label: "ゆらゆらシスターズ（作品公式）", url: "https://anime.shinepost.jp/character/yurayura/" },
      {
        label: "楽曲情報（作品公式）",
        url: "https://shinepost.jp/release/%E3%82%86%E3%82%89%E3%82%86%E3%82%89%E3%83%AF%E3%83%B3%E3%83%80%E3%83%95%E3%83%AB%E3%83%AF%E3%83%BC%E3%83%AB%E3%83%89/",
      },
    ],
    lastVerifiedDate: LAST_VERIFIED,
  },
  {
    id: "voice-tamon-voicedrama-2022",
    category: VOICE_CATEGORY.VOICE_DRAMA,
    title: "「多聞くん今どっち!?」ボイスドラマ",
    yearLabel: "2022年",
    sortKey: "2022-10-20",
    description: "花とゆめ22号ふろく・コミックス第3巻のボイスドラマ。",
    casts: [cast(ID.sasaki, "木下うたげ")],
    links: [
      { label: OFFICIAL, url: "https://hanayume.com/sakuhin/?id=34" },
      { label: EL_INFO, url: "https://equal-love.jp/news/detail/5750" },
    ],
    lastVerifiedDate: LAST_VERIFIED,
  },
  {
    id: "voice-nanashi-kaidan-2023",
    category: VOICE_CATEGORY.TV_ANIME,
    title: "ななし怪談（おはスタ）",
    yearLabel: "2023・2024年",
    sortKey: "2024-08-26",
    description: "2023年・2024年と2年続けてゲスト声優として新作エピソードに出演。",
    casts: [cast(ID.noguchi, "ななし（雷獣）／ななし（悪裏琉） ほか")],
    links: [
      { label: OFFICIAL, url: "https://www.ohast.jp/nanasikaidan/" },
      { label: EL_INFO, url: "https://equal-love.jp/news/detail/8634" },
    ],
    lastVerifiedDate: LAST_VERIFIED,
  },
  {
    id: "voice-maousama-retry-r-2024",
    category: VOICE_CATEGORY.TV_ANIME,
    title: "魔王様、リトライ！R",
    yearLabel: "2024年",
    sortKey: "2024-10-05",
    casts: [cast(ID.noguchi, "イーグル")],
    links: [{ label: EL_INFO, url: "https://equal-love.jp/news/detail/8327" }],
    lastVerifiedDate: LAST_VERIFIED,
  },
  {
    id: "voice-sosyoku-dragon-2-2024",
    category: VOICE_CATEGORY.TV_ANIME,
    title: "齢5000年の草食ドラゴン、いわれなき邪竜認定 season2",
    yearLabel: "2024年",
    sortKey: "2024-10-03",
    casts: [cast(ID.noguchi, "ロゼッタ")],
    links: [{ label: REPORT, url: "https://natalie.mu/comic/news/581698" }],
    lastVerifiedDate: LAST_VERIFIED,
  },
  {
    id: "voice-kurakon-2025",
    category: VOICE_CATEGORY.TV_ANIME,
    title: "クラスの大嫌いな女子と結婚することになった。",
    yearLabel: "2025年",
    sortKey: "2025-01-03",
    // 【2026-12-17 v455 qa4】＝LOVE 公式 SCHEDULE の出演情報（9533・9538・9539）で、第1話・第4話・第10話に3人の出演を確かめた
    // （前は「第4話に出演。」だけだった）。役名は第4話・第10話のページに書かれている。公式略称「クラ婚」（アニメ公式サイトの #クラ婚）
    description: "第1話（2025年1月3日）・第4話（1月24日）・第10話（3月7日）に出演（＝LOVE 公式スケジュールの出演情報）。",
    casts: [cast(ID.noguchi, "奥山梨央"), cast(ID.saito, "上園桃香"), cast(ID.takamatsu, "長谷川柚希")],
    links: [
      { label: OFFICIAL, url: "https://kura-kon.com/" },
      { label: EL_INFO, url: "https://equal-love.jp/schedule/detail/9538" },
      { label: "第1話の出演情報", url: "https://equal-love.jp/schedule/detail/9533" },
      { label: "第10話の出演情報", url: "https://equal-love.jp/schedule/detail/9539" },
    ],
    lastVerifiedDate: "2026-12-17",
  },
  {
    id: "voice-inazuma-eleven-2025",
    category: VOICE_CATEGORY.GAME,
    title: "イナズマイレブン 英雄たちのヴィクトリーロード",
    yearLabel: "2025年",
    sortKey: "2025-11-14",
    casts: [cast(ID.sasaki, "井馬里陽愛")],
    links: [{ label: EL_INFO, url: "https://equal-love.jp/schedule/detail/9857" }],
    lastVerifiedDate: LAST_VERIFIED,
  },
  {
    id: "voice-aharen-2-2025",
    category: VOICE_CATEGORY.TV_ANIME,
    title: "阿波連さんははかれない season2",
    yearLabel: "2025年",
    sortKey: "2025-06-02",
    description: "第9話にゲスト出演。",
    casts: [cast(ID.noguchi, "新垣")],
    links: [
      { label: OFFICIAL, url: "https://aharen-pr.com/" },
      { label: EL_INFO, url: "https://equal-love.jp/news/detail/9956" },
    ],
    lastVerifiedDate: LAST_VERIFIED,
  },
  {
    id: "voice-shinepost-game-2025",
    category: VOICE_CATEGORY.GAME,
    title: "シャインポスト Be Your アイドル！",
    yearLabel: "2025年",
    sortKey: "2025-06-05",
    // 【2026-10-27追記】ゲーム内楽曲の配信日は作品公式ニュース955（2025-04-04）で確認
    description:
      "齋藤樹愛羅（広瀬実唯菜）は劇中ユニット「ゆらゆらシスターズ」（ナターリャ CV.古賀葵 とのユニット）としても歌唱。ゲーム内楽曲『絶対王者チョコレート』（2025年4月11日配信）・『僕達には歌がある』（4月25日配信）・『あの日の夢を』（5月16日配信）。",
    casts: [cast(ID.noguchi, "兎塚七海"), cast(ID.saito, "広瀬実唯菜")],
    links: [
      { label: OFFICIAL, url: "https://www.konami.com/games/shinepost/" },
      { label: "楽曲配信のお知らせ（作品公式）", url: "https://shinepost.jp/news/955/" },
    ],
    lastVerifiedDate: LAST_VERIFIED,
  },
  {
    id: "voice-yuukawa-2026",
    category: VOICE_CATEGORY.TV_ANIME,
    title: "勇者パーティーにかわいい子がいたので、告白してみた。",
    yearLabel: "2026年",
    sortKey: "2026-01-06",
    // 【2026-12-05 v438】第2期の制作決定（ハピネス役で続投）を公式 NEWS 12391（2026-11-07）で確認して足した。放送時期は未発表
    description: "第2期の制作が決定し、ハピネス役で引き続き出演する（2026年11月7日発表。第2期の放送時期は未発表）。",
    casts: [cast(ID.noguchi, "ハピネス")],
    links: [
      { label: OFFICIAL, url: "https://yuukawa-anime.com/" },
      { label: EL_INFO, url: "https://equal-love.jp/news/detail/10845" },
      { label: "第2期 制作決定のお知らせ", url: "https://equal-love.jp/news/detail/12391" },
    ],
    lastVerifiedDate: "2026-12-05",
  },
  {
    id: "voice-tsukimi-pie-mochiko-2026",
    category: VOICE_CATEGORY.CHARACTER,
    title: "マクドナルド「月見パイもち子」",
    yearLabel: "2026年",
    sortKey: "2026-09-03",
    description: "マクドナルドの月見スイーツのキャラクター。キャラクターボイスと楽曲「ちゅきミー！」の歌唱を担当。",
    casts: [cast(ID.saito, "月見パイもち子")],
    // 【2026-10-28】リンクを＝LOVE公式X（読めない場合がある）から＝LOVE公式ニュース11913に差し替えた。
    links: [{ label: EL_INFO, url: "https://equal-love.jp/news/detail/11913" }],
    lastVerifiedDate: "2026-10-28",
  },
  {
    id: "voice-gacha-2027",
    category: VOICE_CATEGORY.TV_ANIME,
    title: "ガチャを回して仲間を増やす 最強の美少女軍団を作り上げろ",
    // 【2026-12-05 v438】放送開始日（2027年1月7日〈木〉21:25〜 TOKYO MX ほか順次）を公式 NEWS 12389 で確認した
    yearLabel: "2027年1月7日から放送予定",
    sortKey: "2027-01-07",
    description: "2027年1月7日（木）21:25から TOKYO MX ほかで順次放送予定。2027年1月10日にキャスト舞台挨拶付きの先行上映会がある（野口衣織が出演）。",
    casts: [cast(ID.noguchi, "エステル")],
    links: [
      { label: OFFICIAL, url: "https://gachanime.jp/" },
      { label: EL_INFO, url: "https://equal-love.jp/news/detail/11627" },
      { label: "先行上映会・放送日のお知らせ", url: "https://equal-love.jp/news/detail/12389" },
    ],
    lastVerifiedDate: "2026-12-05",
  },
  {
    // 【2026-12-25 v465 info12】＝LOVE 公式 NEWS 12524（2026-12-08）で確認：ラウラ役。地上波最速は TOKYO MX 2027年1月4日（月）22:00〜（ほか順次）
    id: "voice-zatsuyo-fuyo-2027",
    category: VOICE_CATEGORY.TV_ANIME,
    title: "雑用付与術師が自分の最強に気付くまで",
    yearLabel: "2027年1月4日から放送予定",
    sortKey: "2027-01-04",
    description: "2027年1月4日（月）22:00から TOKYO MX ほかで順次放送予定。",
    casts: [cast(ID.noguchi, "ラウラ")],
    links: [
      { label: OFFICIAL, url: "https://zatsuyofuyo-pr.com/" },
      { label: EL_INFO, url: "https://equal-love.jp/news/detail/12524" },
    ],
    lastVerifiedDate: "2026-12-25",
  },
  {
    id: "voice-houkago-idol-2027",
    category: VOICE_CATEGORY.TV_ANIME,
    title: "放課後のアイドルには秘密がある",
    yearLabel: "2027年4月放送予定",
    sortKey: "2027-04-01",
    casts: [cast(ID.noguchi, "赤井さくら")],
    links: [
      { label: OFFICIAL, url: "https://idol-afterschool.com/" },
      { label: EL_INFO, url: "https://equal-love.jp/news/detail/12162" },
    ],
    lastVerifiedDate: LAST_VERIFIED,
  },
];
