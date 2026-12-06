// 「アプリのお知らせ」のデータ（2026-12-07 v441 新設）。人が書く小さなデータ。
//
// ・一般の利用者に「新しく何ができるようになったか」を、機能の単位で知らせる（js/appUpdatesPanel.js）。
//   しばらく使っていなかった人・初めての人が読んでも分かる言葉で書く。版の番号・件数の増減・小さな直しは書かない。
// ・細かい更新（聖地が数か所増えた・メンバーの活動を足した・直した 等）は、ここではなく js/data/appUpdates.js
//   （お知らせの下の「詳しい更新の履歴」）に書く。
// ・＝LOVE 公式の NEWS（js/officialNewsScreen.js）とは別物。公式のお知らせをここに写さない。
// ・公開していない機能（試験中の機能・本人の確認待ちの機能）は載せない。
// ・項目の形：
//     id      ：変えない名前（既読の記録に使う。一度出したら変えない）
//     date    ：その機能を公開した日（YYYY-MM-DD。新しい順に並べる・「新着」の印の期間に使う）
//     datePrecision："month" のとき「2026年11月」のように月までだけ出す（日まで確かでないとき）
//     icon    ：小さな絵文字1つ（機能の目印）
//     title   ：短い見出し（20字くらいまで）
//     lead    ：閉じているときも見える1行の説明
//     details ：タップで開く説明（短い段落の配列）
//     action  ：その機能を開くボタン { label, target }。target は全体検索と同じ形（main.js の openSearchTarget）か、
//               { kind: "photoStudioMode", mode: "top" | "album" }（推しフォトスタジオの入口の単位。js/photoStudioEntry.js の openPhotoStudio）。
//               行き先は、ホームから押せる実在の画面だけにする（tests/appUpdates.test.js が確かめる）。
// ・新しく足すときは、配列の先頭に1件足すだけでよい。

const homeClick = (selector) => ({ kind: "feature", action: { type: "click", selector } });

// 初めての人向けの1件（日付なし・新着の印なし・いつもいちばん上）
export const APP_NEWS_WELCOME = {
  id: "welcome",
  icon: "🔰",
  title: "はじめての方へ",
  lead: "＝LOVE の曲で遊ぶ・知る・思い出を残すアプリです。",
  details: [
    "遊ぶ：曲のイントロや歌詞を当てるクイズ、友達や家族との対戦。",
    "知る：メンバー・ライブ・番組・CD などの図鑑、＝LOVE カレンダー、質問AI。",
    "思い出を残す：聖地巡礼、推しフォトスタジオ、思い出アルバム。",
    "使い方に迷ったら、遊び方・機能ガイドを見てください。",
  ],
  action: { label: "遊び方・機能ガイドを開く", target: homeClick("#guide-link") },
};

export const APP_NEWS = [
  {
    id: "news-memory-album",
    date: "2026-12-07",
    icon: "🖼️",
    title: "思い出アルバムが登場！",
    lead: "ライブや推し活の写真・動画をまとめて残して、スライドショーで見返せます。",
    details: [
      "写真も動画も、一度にまとめて（最大200件まで）アルバムに入れられます。",
      "写真のスライドショー、動画の続けての再生、写真と動画を混ぜた再生で、思い出を見返せます。",
      "写真と動画はこの端末の中だけに保存されます（外へ送りません）。機種変更に備えて、バックアップも書き出せます。",
    ],
    action: { label: "思い出アルバムを開く", target: { kind: "photoStudioMode", mode: "album" } },
  },
  {
    id: "news-qa-more",
    date: "2026-12-05",
    icon: "💬",
    title: "質問AI がさらに便利に！",
    lead: "声で質問したり、聖地や MV の撮影地についても聞けたりします。",
    details: [
      "入力欄の横のマイクを押すと、話した言葉が入力欄に入ります（録音は保存しません。声を文字にする仕組みは、使う前に説明します）。",
      "「〇〇の MV のロケ地は？」「近くの聖地は？」のように、聖地巡礼のことも聞けます。",
      "答えはこの端末の中で、アプリの中の情報から探します。",
    ],
    action: { label: "質問AI を開く", target: homeClick("#qa-home-link") },
  },
  {
    id: "news-photo-studio",
    date: "2026-12-04",
    icon: "📷",
    title: "推しフォトスタジオが登場！",
    lead: "写真を推しカラーやライブ参戦記念のカードで、かわいく飾れます。",
    details: [
      "写真を選ぶと、すぐに完成イメージが出ます。推しメンカード・ライブ参戦記念・聖地巡礼の記念・何枚かをまとめたデザインなどから選べます。",
      "飾った写真は、思い出アルバムに残せます。",
    ],
    action: { label: "推しフォトスタジオを開く", target: { kind: "photoStudioMode", mode: "top" } },
  },
  {
    id: "news-seichi",
    date: "2026-12-03",
    icon: "📍",
    title: "聖地巡礼が登場！",
    lead: "MV の撮影地やライブ会場などを、地図・写真・今いる場所から探せます。",
    details: [
      "MV から、メンバーから、地域から、近くから、の好きな探し方で探せます。12月5日から海外の場所も見られます。",
      "行った場所には写真を残せます（マイ巡礼）。今いる場所は、押したときに1回だけ使い、保存しません。",
      "訪れるときは、施設のルールやほかの人の迷惑にならないように気をつけてください。",
    ],
    action: { label: "聖地巡礼を開く", target: homeClick("#seichi-home-link") },
  },
  {
    id: "news-calendar",
    date: "2026-11-25",
    icon: "📅",
    title: "＝LOVE カレンダーが登場！",
    lead: "今日の予定や、過去のこの日の活動を、月のカレンダーで見られます。",
    details: ["公式サイトのスケジュールをもとに、出演・ライブ・発売日などを日ごとに見られます。メンバーの誕生日や記念日も分かります。"],
    action: { label: "カレンダーを開く", target: homeClick("#calendar-home-link") },
  },
  {
    id: "news-qa",
    date: "2026-11-03",
    icon: "🤖",
    title: "質問AI が登場！",
    lead: "曲・メンバー・ライブのことを、ふだんの言葉で聞けます。",
    details: ["「〇〇のセンターは？」「〇〇が歌った曲は？」のように聞くと、アプリの中の情報から答えて、くわしいページへ案内します。"],
    action: { label: "質問AI を開く", target: homeClick("#qa-home-link") },
  },
  {
    id: "news-official-news",
    date: "2026-11-03",
    icon: "📰",
    title: "＝LOVE 最新情報が見られるように",
    lead: "＝LOVE 公式サイトの新しいお知らせを、アプリから見られます。",
    details: ["公式サイトの NEWS の見出しを毎日自動で取り込んで並べます。くわしい内容は公式サイトで確かめてください。"],
    action: { label: "最新情報を開く", target: homeClick("#official-news-home-link") },
  },
  {
    id: "news-zukan",
    date: "2026-11-02",
    datePrecision: "month",
    icon: "📚",
    title: "図鑑が増えました",
    lead: "グッズ・YouTube の出演・テレビ番組の出演を、年やメンバーで探せます。",
    details: ["歴代グッズ図鑑・YouTube 出演・テレビ出演（バラエティ・情報番組）・音楽番組などの図鑑で、＝LOVE の活動をふり返れます。"],
    action: { label: "グッズ図鑑を開く", target: homeClick("#goods-home-link") },
  },
];
