// 全体検索（アプリ内検索）で「機能」「設定」として見つけられる項目（2026-10-23新設）。
// 他のデータファイル（曲・メンバー・CM等）から組み立てられない「アプリの機能そのもの」だけをここに書く。
// 特別モード（苦手曲モード等）は js/specialModesScreen.js の SPECIAL_MODES から自動で組み立てるため、
// ここには書かない（名前・説明の二重管理を避けるため）。
//
// action（「この機能を開く」ボタンで何をするか）：
//   { type: "click", selector }        … ホーム画面の既存ボタンを押したのと同じ動きをする（画面の準備処理を共通化するため）
//   { type: "homeSection", selector }  … ホーム画面の該当欄（折りたたみ）を開いてその位置へ移動する
//   { type: "specialMode", modeId }    … 特別モードを開く（ホームのモードカードを押したのと同じ）
//   { type: "lyricsSearch" }           … 歌詞検索を開く（歌詞データの読み込みを待ってから画面を判定するため専用）
// aliases：利用者が入力しそうな別の言い方（表記揺れ・略称）。

export const APP_SEARCH_FEATURE_CATEGORY = {
  FEATURE: "feature",
  SETTING: "setting",
};

const FEATURE = APP_SEARCH_FEATURE_CATEGORY.FEATURE;
const SETTING = APP_SEARCH_FEATURE_CATEGORY.SETTING;

export const APP_SEARCH_FEATURES = [
  {
    // 【2026-12-03 UX v2】聖地巡礼（ホームの「聖地巡礼」のカード。中身は開いたときに読み込む）
    id: "feature-seichi",
    category: FEATURE,
    title: "聖地巡礼する",
    aliases: ["聖地", "聖地巡礼", "巡礼", "ロケ地", "撮影地", "MV撮影地", "MV・写真集の撮影地", "写真集の撮影地", "写真集のロケ地", "MVのロケ地", "ゆかりの場所", "マイ巡礼", "聖地マップ", "せいち", "じゅんれい", "せいちじゅんれい"],
    description: "MV の撮影地・ライブ会場・メンバーゆかりの場所を、MV・作品、地図、メンバー、場所の名前で探せます。行きたい場所・行った記録・写真はこの端末だけに保存します。",
    action: { type: "click", selector: "#seichi-home-link" },
  },
  {
    // 【2026-12-06 v438 UX 直し I-08】近くの聖地（現在地から近い順の写真つきの一覧）。前は「近くの聖地」「近く」「現在地」で0件だった。
    // 行き先はホームの上の小さな行の［近くの聖地］と同じ（現在地は一覧の画面で1回だけ使う。保存・送信しない）
    id: "feature-seichi-near",
    category: FEATURE,
    title: "近くの聖地",
    aliases: ["近くの聖地", "近く", "近所", "この辺", "周辺", "現在地", "近い順", "近くのロケ地", "近くの撮影地", "近くの聖地を探す", "近所の聖地", "この辺の聖地", "周辺の聖地", "現在地の近く", "現在地から近い", "ちかく", "ちかくのせいち"],
    description: "今いる所（または選んだ場所）から近い順に、聖地を写真つきの一覧で見られます。距離は直線です。現在地は並べ替えに1回だけ使い、保存・送信しません。",
    action: { type: "click", selector: "#seichi-quick-near-link" },
  },
  {
    // 【v449 polish】ホームの上の4つの入口のうち、カレンダー・最新情報・質問AI が全体検索で見つからなかった（「カレンダー」で0件）。
    // 行き先はホームのボタンと同じ（新しい画面は作らない）
    id: "feature-calendar",
    category: FEATURE,
    title: "＝LOVEカレンダー",
    aliases: ["カレンダー", "予定", "今週の予定", "スケジュール", "SCHEDULE", "気になる予定", "かれんだー"],
    description: "公式サイトの SCHEDULE の予定を、週間・月間一覧・カレンダーで見られます。☆で気になる予定を集めたり、スマホのカレンダーに追加したりできます。",
    action: { type: "click", selector: "#calendar-home-link" },
  },
  {
    // 【v461 otd10・本人の依頼 6】今日はイコラブの何の日？：ホームの1行は出来事のある日だけ出るので、出来事の無い日でも全体検索から開けるように。
    // 行き先はホームの1行と同じボタン（隠れていても click() で同じシートが開く。js/onThisDayHome.js）
    id: "feature-on-this-day",
    category: FEATURE,
    title: "今日はイコラブの何の日？",
    aliases: ["何の日", "今日は何の日", "なんの日", "過去の今日", "去年の今日", "この日の出来事", "日付から探す"],
    description: "過去の同じ日にあった＝LOVE の出来事（発売日・ライブ・MV の公開日・公式が発表した MV の再生の節目など）を見られます。日付を選んで、ほかの日も調べられます。",
    action: { type: "click", selector: "#home-otd-line" },
  },
  {
    id: "feature-official-news",
    category: FEATURE,
    title: "＝LOVE 最新情報",
    aliases: ["最新情報", "ニュース", "NEWS", "公式ニュース", "新着"],
    description: "＝LOVE 公式サイトの NEWS の新しい発表を、新しい順に見られます（アプリのお知らせは、ホームの右上のベルです）。",
    action: { type: "click", selector: "#official-news-home-link" },
  },
  {
    id: "feature-qa",
    category: FEATURE,
    title: "質問AI",
    aliases: ["質問", "AI", "質問エーアイ", "聞く", "しつもん"],
    description: "アプリに入っている情報（メンバー・曲・ライブ・予定など）から、質問に答えます。質問は外へ送りません。",
    action: { type: "click", selector: "#qa-home-link" },
  },
  {
    // 【v442】思い出の写真・動画（中に「思い出アルバム」＝保存して見る、「推しフォトスタジオ」＝写真をかわいく加工する）
    id: "feature-photo",
    category: FEATURE,
    title: "思い出の写真・動画",
    aliases: ["写真", "動画", "フォト", "思い出アルバム", "アルバム", "推しフォトスタジオ", "フォトスタジオ", "写真加工", "加工", "フレーム", "写真を飾る", "スライドショー", "写真を保存", "まとめて保存"],
    description: "ライブや聖地の写真・動画をまとめて保存して見る「思い出アルバム」と、写真をかわいく加工する「推しフォトスタジオ」。スライドショーで見返せます。写真・動画はこの端末の中だけに保存します。",
    action: { type: "click", selector: "#photo-studio-home-link" },
  },
  {
    id: "feature-intro-quiz",
    category: FEATURE,
    title: "イントロクイズ（通常プレイ）",
    aliases: ["クイズ", "スタート", "出題数", "カテゴリ"],
    description: "曲のイントロを聴いて曲名を4択から当てる、基本の遊び方です。ホームの「ゲームで遊ぶ」の「イントロクイズ」で出題数とカテゴリを選んで「この設定でスタート」を押します（前回の設定を覚えています）。",
    action: { type: "homeSection", selector: "#home-intro-panel" },
  },
  {
    id: "feature-songlist",
    category: FEATURE,
    // 【v449 polish】題をホーム・画面の題と同じ「楽曲一覧」に（前は「収録曲一覧」。言い方として aliases に残す）
    title: "楽曲一覧",
    aliases: ["収録曲一覧", "曲一覧", "曲を聴く", "試聴", "曲検索"],
    description: "全曲を作品ごとに一覧できます。曲名で探したり、試聴・お気に入り登録ができます。",
    action: { type: "click", selector: "#songlist-link" },
  },
  {
    id: "feature-lyrics-search",
    category: FEATURE,
    title: "歌詞検索",
    aliases: ["歌詞", "歌詞から探す", "歌詞を検索"],
    description: "歌詞の一部から曲を探せます。端末に読み込んだ歌詞データだけを使い、検索した言葉は外部へ送りません。",
    action: { type: "lyricsSearch" },
  },
  {
    // 【2026-10-31追加】CD売上・チャート記録
    id: "feature-cd-sales",
    category: FEATURE,
    title: "CD売上・チャート記録",
    aliases: ["CD売上", "売上", "初週", "初週売上", "チャート", "オリコン", "ビルボード", "Billboard", "ゴールドディスク", "認定"],
    description: "デビューから今までのシングルの初週の CD 売上（Billboard JAPAN）を、発売順のグラフで見られます。作品ごとに、オリコンの初週・最高順位・累計・RIAJ の認定・出典も見られます。",
    action: { type: "click", selector: "#cd-sales-home-link" },
  },
  {
    // 【2026-11-01追加】テレビ出演（バラエティ・情報番組）
    id: "feature-tv-variety",
    category: FEATURE,
    title: "テレビ出演（バラエティ・情報番組）",
    aliases: ["テレビ出演", "テレビ", "バラエティ", "情報番組", "TV出演", "出演番組", "テレビ番組"],
    description: "バラエティ・情報番組などに単発で出演した記録を、新しい順に見られます。出演の形・メンバー・年・放送局で絞り込み、番組名で探せます。歌の披露は「音楽番組」のページです。",
    action: { type: "click", selector: "#tv-variety-home-link" },
  },
  {
    // 【2026-11-01追加】歴代グッズ図鑑（画像は公式 X の投稿の埋め込みだけ）
    id: "feature-goods",
    category: FEATURE,
    title: "歴代グッズ図鑑",
    aliases: ["グッズ", "公式グッズ", "グッズ図鑑", "生写真", "生写真セット", "証明写真", "ID PHOTO", "4カット", "4カットフォトカード", "アクスタ", "アクリルスタンド", "ライブグッズ", "物販"],
    description: "公式グッズ（生写真・証明写真・4カット・アクリルスタンド・ライブ／周年グッズ）を、カテゴリと年で振り返れます。衣装名で探せて、公式 X の告知の投稿と公式ショップのページを開けます。",
    action: { type: "click", selector: "#goods-home-link" },
  },
  {
    // 【2026-11-02追加】YouTube 出演図鑑（公式チャンネルの動画を推しメン別に）
    id: "feature-youtube-appearances",
    category: FEATURE,
    title: "YouTube 出演",
    aliases: ["YouTube", "ユーチューブ", "YouTube出演", "YouTube出演図鑑", "イコノイジョイチャンネル", "いこのいじょいch", "公式チャンネル", "企画動画", "Shorts", "ショート動画"],
    description: "公式 YouTube「イコラブ ノイミー ニアジョイ チャンネル」の企画動画のうち、＝LOVE のメンバーが出ている動画を、メンバー・年・種類（通常／Shorts）で探せます。古い順にすると初期の動画から見られます。",
    action: { type: "click", selector: "#youtube-appearances-home-link" },
  },
  {
    // 【2026-11-02追加】CD・特典映像図鑑（ジャケットの画像は出さない）
    id: "feature-cd-bonus",
    category: FEATURE,
    title: "CD・特典映像図鑑",
    aliases: ["特典映像", "特典映像図鑑", "CD図鑑", "初回限定盤", "封入特典", "TYPE", "タイプ", "Blu-ray", "DVD", "社員旅行", "品番"],
    description: "1st〜21st シングルとアルバムの TYPE ごとの中身（特典映像・CD の曲・封入特典・品番）を見られます。特典映像は分類（旅行・ゲーム・ライブなど）と企画名・地名で探せて、どの TYPE に入っているかが分かります。",
    action: { type: "click", selector: "#cd-bonus-home-link" },
  },
  {
    id: "feature-favorites",
    category: FEATURE,
    title: "お気に入り",
    aliases: ["ハート", "好きな曲"],
    description: "♡を付けた曲をまとめて見られます。",
    action: { type: "click", selector: "#songlist-favorites-link" },
  },
  {
    id: "feature-playlist",
    category: FEATURE,
    title: "プレイリスト",
    aliases: ["プレイリスト作成", "曲をまとめる"],
    description: "好きな曲を集めたプレイリストを作れます。",
    action: { type: "click", selector: "#playlist-link" },
  },
  {
    id: "feature-offline-player",
    category: FEATURE,
    // 【v449 polish】ホームの［曲を聴く］・開く画面の題「連続再生」・楽曲・歌詞の画面の［オフラインプレイヤー］の3つの名前を題に入れる（名前を1つにするかは本人の判断）
    title: "曲を聴く",
    aliases: ["連続再生", "プレイヤー", "通信なし", "オフラインプレイヤー", "曲を聴く", "音楽プレイヤー"],
    description: "端末に読み込んだ音源を、通信なしで続けて再生できます。",
    action: { type: "click", selector: "#continuous-play-link" },
  },
  {
    id: "feature-fan-profiles",
    category: FEATURE,
    title: "フレンド",
    aliases: ["友達", "フレンド一覧", "オンライン状態", "招待"],
    description: "同じアプリで遊んでいる人の一覧です。オンライン中の人を対戦に招待できます。",
    action: { type: "click", selector: "#fan-profiles-link" },
  },
  {
    id: "feature-leaderboard",
    category: FEATURE,
    title: "ランキング",
    aliases: ["順位", "タイムアタックランキング", "クリアタイム"],
    description: "タイムアタックのクリアタイムの順位を見られます。",
    action: { type: "click", selector: "#home-leaderboard-link" },
  },
  {
    id: "feature-achievements",
    category: FEATURE,
    title: "称号一覧",
    aliases: ["称号", "実績", "トロフィー"],
    description: "獲得した称号と、まだ獲得していない称号の条件を見られます。",
    action: { type: "click", selector: "#title-list-link" },
  },
  {
    id: "feature-play-history",
    category: FEATURE,
    title: "プレイ履歴",
    aliases: ["履歴", "記録", "成績"],
    description: "これまでに遊んだクイズの結果を振り返れます。",
    action: { type: "click", selector: "#history-link" },
  },
  {
    id: "feature-about",
    category: FEATURE,
    title: "＝LOVEについて",
    aliases: ["イコラブ", "イコールラブ", "年表", "作品一覧", "ディスコグラフィー"],
    description: "＝LOVEのプロフィール・年表・作品一覧・CM・広告をまとめたページです（ライブの記録は【ライブ履歴・セトリ】のページにまとめています）。",
    action: { type: "click", selector: "#discography-link" },
  },
  {
    // 【2026-10-28新設】【ライブ】ページ（js/liveHubScreen.js）
    id: "feature-live-hub",
    category: FEATURE,
    title: "ライブ履歴・セトリ（過去の公演・ライブ映像）",
    aliases: ["ライブ", "ライブ履歴", "過去のライブ", "公演", "セットリスト", "セトリ", "ライブ映像", "ブルーレイ", "Blu-ray", "DVD", "映像作品"],
    description: "過去の公演・セットリスト・曲からライブを探す・ライブ映像（Blu-ray／DVD・公式配信）を、目的から調べられるページです。",
    action: { type: "click", selector: "#live-hub-link" },
  },
  {
    id: "feature-members",
    category: FEATURE,
    title: "メンバー紹介",
    aliases: ["メンバー", "プロフィール", "ペンライトカラー", "メンバーカラー"],
    description: "メンバーのプロフィール・メンバーカラー・ペンライトカラー・個人活動を見られます。",
    action: { type: "click", selector: "#members-link" },
  },
  {
    // 【2026-10-27新設】歴代センター一覧（js/centersScreen.js）。入口は「＝LOVEについて」の作品一覧タブ
    id: "feature-centers",
    category: FEATURE,
    title: "歴代センター一覧",
    aliases: ["センター", "歴代センター", "センター一覧", "センター曲", "Wセンター", "ダブルセンター", "センター1枚表", "1枚表", "センター表"],
    description: "シングル・アルバム・配信曲のセンターを発売順に一覧できます。メンバーで絞り込めて、根拠（公式・報道・ファン資料のみ 等）も表示します。",
    action: { type: "click", selector: "#centers-link" },
  },
  {
    id: "feature-call-guide",
    category: FEATURE,
    // 【v449 polish】題をホーム・画面の題「コールを覚える」に（前は画面に出ていない「コールガイド（ライブコールモード）」）
    title: "コールを覚える（コール表・ライブコール・カラオケ）",
    aliases: ["コール", "ミックス", "口上", "コール表", "コールガイド", "ライブコール", "カラオケ"],
    description: "歌詞と一緒に、ライブでのコールのタイミングを確認できます（コールデータが必要です）。",
    action: { type: "specialMode", modeId: "liveCallMode" },
  },
  {
    // 【2026-10-24新設】ライブ初心者ガイド（js/liveGuideScreen.js）
    id: "feature-live-guide",
    category: FEATURE,
    title: "ライブ初心者ガイド",
    aliases: [
      "ライブ",
      "初ライブ",
      "初参戦",
      "ライブ初心者",
      "持ち物",
      "ペンライト",
      "メンバーカラー",
      "マナー",
      "注意事項",
      "モバイルオーダー",
      "グッズ",
      "物販",
      "何時に行く",
      "電子チケット",
      "本人確認",
      "レス",
      "ファンサ",
      "声出し",
    ],
    description: "初めて＝LOVEのライブに行く人向けのガイドです。準備・持ち物チェック・到着時間の目安・グッズとモバイルオーダー・ペンライト・コール・マナーをまとめています。",
    action: { type: "click", selector: "#live-guide-link" },
  },
  {
    id: "feature-guide",
    category: FEATURE,
    // 【2026-10-31】アプリ全体の説明書に作り直した（名前もホームの入口と同じ「遊び方・機能ガイド」）
    title: "遊び方・機能ガイド",
    aliases: ["ガイド", "使い方", "使い方ガイド", "遊び方ガイド", "ヘルプ", "説明書", "よくある質問", "FAQ", "困ったとき", "検索の使い分け"],
    description: "アプリ全体の使い方（はじめての人の流れ・各機能・検索の使い分け・よくある質問・データの保存と引き継ぎ・困ったとき）をまとめたページです。",
    action: { type: "click", selector: "#guide-link" },
  },
  {
    // 【2026-10-31新設】ゲームの遊び方・記録（js/gameGuideScreen.js）。ホームの［ゲームの遊び方・記録］と同じ処理
    id: "feature-game-guide",
    category: FEATURE,
    title: "ゲームの遊び方・記録",
    aliases: ["遊び方", "ルール", "点数", "ゲームの説明", "あそびかた"],
    description: "全部のゲームのモードについて、正解の条件・操作・設定・点数・記録される場所などをまとめたページです。",
    action: { type: "click", selector: '[data-home-action="all-games"]' },
  },
  {
    id: "feature-rules",
    category: FEATURE,
    title: "あそびかた・とくてんのルール",
    aliases: ["ルール", "得点", "点数", "ランク"],
    description: "イントロクイズの得点の付き方とランクの区切りを確認できます。",
    action: { type: "click", selector: "#rules-link" },
  },
  {
    id: "setting-sound",
    category: SETTING,
    // 【v449 polish】題を開く画面の題「効果音設定」に（前は画面に無い「サウンド設定」）
    title: "効果音設定",
    aliases: ["効果音", "音量", "サウンド", "テーマ", "ミュート", "設定"],
    description: "効果音のON/OFF・音量・テーマなどを変更できます。",
    action: { type: "click", selector: "#sfx-settings-open-button" },
  },
  {
    id: "setting-player-name",
    category: SETTING,
    title: "プレイヤー名の変更",
    aliases: ["名前", "ニックネーム", "表示名", "プレイヤー"],
    description: "ホーム上部のプレイヤー名を押すと変更できます。",
    action: { type: "click", selector: "#player-name-chip" },
  },
  {
    id: "setting-oshi",
    category: SETTING,
    title: "推しメンの登録",
    aliases: ["推し", "推しメン", "推し変"],
    description: "推しメンを登録すると、ホームやプロフィールに表示されます。",
    action: { type: "click", selector: "#oshi-summary-chip" },
  },
  {
    id: "setting-friend-public",
    category: SETTING,
    title: "フレンドへの公開設定",
    aliases: ["公開", "非公開", "公開設定", "プロフィール公開"],
    description: "フレンド画面の「公開設定」で、自分をフレンド一覧に表示するかを切り替えられます。",
    action: { type: "click", selector: "#fan-profiles-link" },
  },
  {
    id: "setting-data-import",
    category: SETTING,
    // 【v449 polish】題をホームの［データを追加・更新］に（前は「音源・歌詞データの読み込み（データ管理）」）
    title: "データを追加・更新（音源・歌詞・コール）",
    aliases: ["データ管理", "音源・歌詞データの読み込み", "音源", "歌詞データ", "データパック", "読み込み", "インポート"],
    description: "音源・歌詞・コールのデータを端末に読み込みます。ホームの「マイページ・データ」の「データを追加・更新」から開けます（設定・データ管理の画面）。",
    action: { type: "homeSection", selector: ".data-management-section" },
  },
  {
    id: "setting-device-transfer",
    category: SETTING,
    // 【v442】バックアップの入口を1つに：種類（写真・動画／聖地巡礼／称号など／コール）を選んで、何が入るかの一覧も
    title: "バックアップ・引き継ぎ（機種変更）",
    aliases: ["機種変更", "引き継ぎ", "移行", "バックアップ", "写真のバックアップ", "動画のバックアップ", "データを守る", "書き出し"],
    description: "写真・動画、聖地巡礼の記録、称号・プレイ履歴・カレンダーの気になる予定（☆）、コールのバックアップを種類ごとに選べます。どのデータがどれに入るかの一覧と、新しい端末へプレイデータを引き継ぐコードもここです。",
    action: { type: "homeSection", selector: "#device-transfer-section" },
  },
  {
    id: "setting-data-recovery",
    category: SETTING,
    title: "データの復旧",
    aliases: ["復旧", "復元", "データが消えた", "バックアップ"],
    description: "旧端末が使えない・データが消えてしまった場合の復旧方法です。",
    action: { type: "homeSection", selector: "#data-recovery-section" },
  },
];
