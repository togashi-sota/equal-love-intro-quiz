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
