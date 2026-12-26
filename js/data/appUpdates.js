// 「アプリに最近追加された情報」のデータ（2026-12-04新設）。人が書く小さなデータ。
//
// ・アプリの図鑑・機能で最近増えたものを、新しい順に並べて見せるためのもの（js/appUpdatesPanel.js）。
// ・＝LOVE 公式の NEWS（js/officialNewsScreen.js）とは別物。公式のお知らせをここに写さない。
// ・各項目の links の target は、全体検索の行き先と同じ形（main.js の openSearchTarget がそのまま開く）：
//     { kind: "member", memberId, focusSelector }            … メンバーのページ（focusSelector の所まで移る）
//     { kind: "feature", action: { type: "click", selector } } … ホームの入口のボタンを押したのと同じ
// ・新しく足すときは、この配列の先頭に1件足すだけでよい（並びは date の新しい順に自動で決まる）。
// ・【2026-12-04 v437】次の項目は省略できる（あれば画面に出す）：
//     change："added"（追加）／"changed"（変更）… 何が増えた・変わったか
//     memberIds：関係するメンバーの id（js/data/members.js）… 画面に名前を出す
//     songIds：関係する曲の id（js/data/songs.js）… 画面に曲名を出す
//     checkedOn：公式で確かめた日（YYYY-MM-DD）… 「公式で確認：〇年〇月〇日」
// ・公式サイトから自動で見つけたもの（人の確認前）は、ここには書かない（data/auto-feed.json から別の欄に自動で出る）。

const AOKI_CARD = '[data-activity-id="campaign-character-aoki-ladies-freshers-2026"]';
const memberLink = (label, memberId) => ({ label, target: { kind: "member", memberId, focusSelector: AOKI_CARD } });

export const APP_UPDATES = [
  {
    // 【v466】公開した日（2026-12-26）で書く
    id: "v466-mv-today",
    version: "v466",
    date: "2026-12-26",
    title: "MVギャラリー：今日のMV・何の日にMV公開記念日",
    change: "added",
    description: "MV・公式動画図鑑のMVギャラリーに「今日のMV」を足しました。日付で決まる1本で、人気や再生回数では選ばず、昔の曲やカップリングの曲も同じように順番に出ます。「今日はイコラブの何の日？」には、過去の同じ日に公開されたMVを出し、図鑑のそのMVへすぐ移れるようにしました（公開日が確かめられているMVだけ。サムネイルは YouTube の機能に同意したあとだけ出します）。",
    links: [{ label: "MVギャラリーを開く", target: { kind: "feature", action: { type: "officialVideos", songId: null, tab: "gallery" } } }],
  },
  {
    id: "v466-youtube-consent-scope",
    version: "v466",
    date: "2026-12-26",
    title: "YouTube から取った情報は、同意のあとに表示",
    change: "changed",
    description: "YouTube から取った情報（出演の動画・再生回数など）は、MV・公式動画図鑑か YouTube 出演図鑑で YouTube の機能に同意したあとに、ホーム・全体検索・メンバーのページ・質問AIなどにも出すようにしました。同意しなくても、ほかの機能はそのまま使えます（すでに同意した人には、もう一度は聞きません）。プライバシーポリシーの、記録を消してほしいときの確かめ方の説明を直し、不具合の報告のひな形を用意しました。",
    links: [{ label: "プライバシーポリシーを開く", target: { kind: "feature", action: { type: "click", selector: "#settings-privacy-link" } } }],
  },
  {
    id: "v466-info-drama",
    version: "v466",
    date: "2026-12-26",
    title: "個人の活動に「ドラマ」・聖地とライブ情報の直し",
    change: "changed",
    description: "メンバーの個人の活動に「ドラマ」の種類を分けて足しました。聖地巡礼では、コラボの場所・観光地・期間限定の展示の終わりの日など、種類と確かさの表示を公式の情報に合わせて直しました。9周年公演の詳しい情報に、公式のコンサート音源の配信のお知らせへの案内を足し、ほかの主催の番組・イベントへの出演はライブ履歴とは分けて書くようにしました。",
    links: [{ label: "聖地巡礼を開く", target: { kind: "feature", action: { type: "click", selector: "#seichi-home-link" } } }],
  },
  {
    // 【v465】公開した日（2026-12-25）で書く
    id: "v465-mv-gallery-music",
    version: "v465",
    date: "2026-12-25",
    title: "MVギャラリー：「最近公開」を音楽の動画中心に",
    change: "changed",
    description: "MVギャラリーの「最近公開された公式動画」に、MV・ライブ映像・ダンス映像・Dance Practice・歌唱映像・FAN CAM・メイキングなど音楽の動画だけを、公開から1年以内・新しい順で並べるようにしました。同じ曲・同じ公演の動画は2本までにしています。「それでは聴いてください」はトークの動画として分け、トークや YouTube の「音源」（Topic）は［すべて見る］の種類の選ぶ欄から見られます。再生記念は、最近60日に公式の発表が無いときは1行にまとめ、新しい発表があったときは大きなお祝いのカードで出します。",
    links: [{ label: "MVギャラリーを開く", target: { kind: "feature", action: { type: "officialVideos", songId: null, tab: "gallery" } } }],
  },
  {
    id: "v465-youtube-consent",
    version: "v465",
    date: "2026-12-25",
    title: "YouTube の機能を使う前の確認・プライバシーポリシーの書き足し",
    change: "added",
    description: "MV・公式動画図鑑と YouTube 出演図鑑を初めて開くときに、YouTube 利用規約とプライバシーポリシーへの同意を1回だけ確かめるようにしました（記録はこの端末の中だけ。同意しなくても、ほかの機能はそのまま使えます）。プライバシーポリシーには、問い合わせのしかた（GitHub の Issues は誰でも見られるので、連絡先・ID・引き継ぎコードなどは書かないこと）と、自分では消せないオンラインの記録を消してほしいときの方法を書き足しました。",
    links: [{ label: "プライバシーポリシーを開く", target: { kind: "feature", action: { type: "click", selector: "#settings-privacy-link" } } }],
  },
  {
    id: "v465-seichi-pin-guide",
    version: "v465",
    date: "2026-12-25",
    title: "聖地巡礼：ピンの見方・カラフルタウン岐阜",
    change: "added",
    description: "地図の凡例の下に［ピンの見方］を足し、印の字（予・コ・会・撮・訪）や色の意味をその場で確かめられるようにしました。期間限定のコラボの場所に、カラフルタウン岐阜（2027年1月8日〜20日）を足し、全部で586か所です（行った記録・お気に入りはそのまま残ります）。",
    links: [{ label: "聖地巡礼を開く", target: { kind: "feature", action: { type: "click", selector: "#seichi-home-link" } } }],
  },
  {
    // 【v463】公開した日（2026-12-24）で書く
    id: "v463-mv-gallery",
    version: "v463",
    date: "2026-12-24",
    title: "MVギャラリー：すべての MV を再生回数つきで",
    change: "changed",
    description: "MV・公式動画図鑑の「MVメモリアル」を「MVギャラリー」に作り直しました。最近公開された公式動画、公式が発表した再生の節目（再生記念）、すべての MV をサムネイルの一覧で見られます。表題曲・カップリング・作品・お気に入り・再生回数の節目（1,000万回以上など）で絞り込めます。再生回数は取得した時刻つきで、取れていない MV を 0 回として扱ったり、順位を付けたりはしません。カードを押すと、その曲の公式動画のページが開きます。質問AI でも「最近公開されたMVは？」「1,000万回以上再生されているMVは？」のように聞けます。",
    links: [{ label: "MVギャラリーを開く", target: { kind: "feature", action: { type: "officialVideos", songId: null, tab: "gallery" } } }],
  },
  {
    id: "v463-privacy-policy",
    version: "v463",
    date: "2026-12-24",
    title: "プライバシーポリシー",
    change: "added",
    description: "このアプリのプライバシーポリシーを作りました。YouTube API サービスの使い方（再生回数の取り方・保存のしかた）、動画やサムネイルを読み込むときの通信、オンライン機能（Firebase）、端末の中に保存するもの、写真・質問AI・マイク・位置情報の扱い、データの消し方などを書いています。設定・使い方・MV・公式動画図鑑から開けます。",
    links: [{ label: "プライバシーポリシーを開く", target: { kind: "feature", action: { type: "click", selector: "#settings-privacy-link" } } }],
  },
  {
    id: "v463-video-playback",
    version: "v463",
    date: "2026-12-24",
    title: "公式動画の再生：別の画面へ移ると止まるように",
    change: "changed",
    description: "公式動画を再生したまま別の画面へ移ると、動画が裏で流れ続けることがあったのを直しました。ボタンを押しやすい大きさにし、YouTube の「音源」の動画（Topic）には「音源」と出すようにしました。ほかのアプリの中で再生できない動画・日本から見られない動画・電波が無いときは、その理由と［YouTube で開く］を出します。",
    links: [{ label: "MV・公式動画図鑑を開く", target: { kind: "feature", action: { type: "click", selector: "#official-videos-hub-link" } } }],
  },
  {
    id: "v463-seichi-types",
    version: "v463",
    date: "2026-12-24",
    title: "聖地巡礼：場所の種類が地図で分かるように",
    change: "changed",
    description: "聖地巡礼の地図の印に、場所の種類（メンバーが訪れた場所・MV の撮影地・ライブ会場・これからの公演・期間限定のコラボ）を出すようにしました。コラボの施設を「メンバーが訪れた場所」と見まちがえないようにしています。推定の場所には、根拠・はっきりしない理由・位置の細かさを出します。確かな根拠が見つからなかった1か所は候補に戻し、全部で585か所です（行った記録・お気に入りはそのまま残ります）。",
    links: [{ label: "聖地巡礼を開く", target: { kind: "feature", action: { type: "click", selector: "#seichi-home-link" } } }],
  },
  {
    id: "v463-member-events",
    version: "v463",
    date: "2026-12-24",
    title: "個人イベントの区別・音楽番組の追加",
    change: "added",
    description: "歌の無いサイン会・トークイベントなどを「個人イベント」として、ソロ公演の一覧・数とは分けて載せました。音楽番組の記録に、2026年12月の Venue101・CDTV ライブ！ライブ！（12月14日・21日）を足しました。",
    links: [{ label: "メンバー一覧を開く", target: { kind: "feature", action: { type: "click", selector: "#members-link" } } }],
  },
  {
    // 【2026-12-24 v462】v461 の公開（2026-12-24）で増えた・変わったことを、公開した日で書く（v461 の時点では1件だけで、日付も作った日だった）
    id: "v461-official-video-views",
    version: "v461",
    date: "2026-12-24",
    title: "公式動画図鑑：再生回数とサムネイル",
    change: "changed",
    description: "MV・公式動画図鑑の動画に、YouTube の再生回数を「2026年12月24日 01:34 時点」のように取得した時刻つきで出すようにしました（サイトの自動更新が1日に最大2回取り直します。取れなかったときに 0 と出したり、古い数を最新のように出したりはしません。順位にもしません）。動画は公式のサムネイルで並び、押したときだけその場で再生します。電波が無いときや読み込めないときは［YouTube で開く］で見られます。",
    links: [{ label: "MV・公式動画図鑑を開く", target: { kind: "feature", action: { type: "click", selector: "#official-videos-hub-link" } } }],
  },
  {
    id: "v461-official-video-links",
    version: "v461",
    date: "2026-12-24",
    title: "ライブ履歴・メンバーのページから公式動画へ",
    change: "added",
    description: "ライブ履歴の公演のうち、公式の映像がある公演に［▶ YouTube の公式映像］のボタンを足しました。メンバーのページには「公式動画（MV・ダンス映像など）」の欄を足し、その人が中心の映像（FAN CAM など）と、センター曲の公式動画を見られます。",
    links: [{ label: "ライブ履歴・セトリを開く", target: { kind: "feature", action: { type: "click", selector: "#live-hub-link" } } }],
  },
  {
    id: "v461-seichi-586",
    version: "v461",
    date: "2026-12-24",
    title: "聖地巡礼に13か所（全部で586か所）・最近追加した順",
    change: "added",
    description: "東京ドーム公演の開催記念コラボの三井アウトレットパークなどの施設（2027年1月8日〜20日）、東京ドームシティのコラボ、舞台挨拶付きの先行上映会の会場など、13か所を聖地巡礼に足しました。一覧の［並び］で「最近追加した順」を選ぶと、新しく載せた場所から見られます。",
    links: [{ label: "聖地巡礼を開く", target: { kind: "feature", action: { type: "click", selector: "#seichi-home-link" } } }],
  },
  {
    // 【v461 otd10】公開の日は取りまとめ役が公開した日に合わせる → 【2026-12-24 v462】公開した日（2026-12-24）に直した
    id: "v461-on-this-day-dates",
    version: "v461",
    date: "2026-12-24",
    title: "今日は何の日：日付を選べるように",
    change: "changed",
    description: "「今日はイコラブの何の日？」で、日付を直接選んだり［今日に戻る］で戻ったりできるようにしました。カレンダーの画面からも開けます。公式が発表した MV の再生の節目（発表の日）・音楽番組の初出演・フェスの出演も載せ、出来事から曲・ライブの記録・公式動画へ移れます。前回の利用からしばらくたった人には、このお知らせの上に「前回の利用から増えた機能」を出します（記録は端末の中だけ）。",
    links: [{ label: "今日は何の日を見る", target: { kind: "feature", action: { type: "click", selector: "#home-otd-line" } } }],
  },
  {
    id: "v460-official-videos",
    version: "v460",
    date: "2026-12-23",
    title: "MV・公式動画図鑑",
    change: "added",
    description: "＝LOVE の公式 YouTube などで公開されている MV・ダンス・ライブ映像・メイキングを、曲ごとに見られる図鑑を足しました（公式で確かめた動画だけ。公演まるごとの映像は「公演の映像」として分けています）。再生回数は順位にせず、公式が発表した再生回数の節目は、発表の日と出典を付けて残しています。楽曲・歌詞の画面の［MV・公式動画図鑑］や、楽曲一覧の各曲から開けます。",
    links: [{ label: "MV・公式動画図鑑を開く", target: { kind: "feature", action: { type: "click", selector: "#official-videos-hub-link" } } }],
  },
  {
    id: "v460-on-this-day",
    version: "v460",
    date: "2026-12-23",
    title: "今日はイコラブの何の日？",
    change: "added",
    description: "過去の同じ日にあった＝LOVE の出来事（発売日・ライブ・記念日など、日付を確かめられたものだけ）を、ホームの［プレイ履歴］［遊び方］の下に小さく出すようにしました。押すと、その日の一覧と出典へのリンクが見られます。出来事の無い日は何も出しません。",
    links: [{ label: "今日は何の日を見る", target: { kind: "feature", action: { type: "click", selector: "#home-otd-line" } } }],
  },
  {
    id: "v460-seichi-573",
    version: "v460",
    date: "2026-12-23",
    title: "聖地巡礼に11か所（全部で573か所）",
    change: "added",
    description: "東京ドーム公演の開催記念コラボの会場（2027年1月8日〜20日）や GIFT 2026 の会場など、公式の発表で確かめられた11か所を聖地巡礼に足しました。紅白歌合戦（NHKホール）など、前からある場所の新しい登場も足しています。",
    links: [{ label: "聖地巡礼を開く", target: { kind: "feature", action: { type: "click", selector: "#seichi-home-link" } } }],
  },
  {
    id: "v437-seichi-overseas",
    version: "v437",
    date: "2026-12-05",
    title: "聖地巡礼に海外の場所（21か所）",
    change: "added",
    songIds: ["natsumatope", "be-selfish"],
    description: "台湾・フランス・中国・アメリカ・韓国・フィリピンの21か所を、聖地巡礼に足しました（ライブ・イベントの会場、「ナツマトペ」「Be Selfish」の MV の撮影地など。全部で283か所）。［さがす］の一覧や地図で［海外］を選ぶと、国ごとに見られます。島・都市・国までしか分からない場所は、地図にピンを出さず「広い範囲の情報」として載せています。",
    links: [{ label: "聖地巡礼を開く", target: { kind: "feature", action: { type: "click", selector: "#seichi-home-link" } } }],
  },
  {
    id: "v437-seichi-262",
    version: "v437",
    date: "2026-12-05",
    title: "聖地巡礼の場所が262か所に",
    change: "changed",
    songIds: ["heroines"],
    description: "聖地巡礼で探せる場所が262か所になりました。「ヒロインズ」の MV の撮影地（御殿場市民会館など）を足し、MV の場面の再生位置・撮影ガイドも増やしました。",
    links: [{ label: "聖地巡礼を開く", target: { kind: "feature", action: { type: "click", selector: "#seichi-home-link" } } }],
  },
  {
    id: "v431-aoki-campaign-character",
    version: "v431",
    date: "2026-12-04",
    title: "メンバーの「今の主な活動」に AOKI のキャンペーンキャラクター",
    change: "added",
    memberIds: ["otani-emiri", "oba-hana", "otoshima-risa", "takamatsu-hitomi", "noguchi-iori"],
    checkedOn: "2026-12-04",
    description: "大谷映美里・大場花菜・音嶋莉沙・髙松瞳・野口衣織の5人が「AOKIレディースフレッシャーズ」のキャンペーンキャラクターに（＝LOVE公式の発表：2026年12月1日）。5人それぞれのページで見られます。",
    links: [
      memberLink("大谷映美里", "otani-emiri"),
      memberLink("大場花菜", "oba-hana"),
      memberLink("音嶋莉沙", "otoshima-risa"),
      memberLink("髙松瞳", "takamatsu-hitomi"),
      memberLink("野口衣織", "noguchi-iori"),
    ],
  },
  {
    id: "v430-photo-studio",
    version: "v430",
    date: "2026-12-04",
    title: "推しフォトスタジオ",
    change: "added",
    description: "写真にフレームを付けて飾り、思い出アルバムに残せるモード。写真はこの端末の中だけに保存されます。",
    links: [{ label: "推しフォトスタジオを開く", target: { kind: "feature", action: { type: "click", selector: "#photo-studio-home-link" } } }],
  },
  {
    id: "v429-seichi-240",
    version: "v429",
    date: "2026-12-03",
    title: "聖地巡礼の場所が240か所に",
    change: "changed",
    description: "聖地巡礼で探せる場所が240か所になりました。",
    links: [{ label: "聖地巡礼を開く", target: { kind: "feature", action: { type: "click", selector: "#seichi-home-link" } } }],
  },
];
