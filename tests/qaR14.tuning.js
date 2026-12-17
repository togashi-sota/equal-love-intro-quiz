// 【2026-12-02新設・R14】質問AIの「調整用」の質問集（実装する人が見ながら直してよい質問）。
// 最終評価は別の質問集（tests/qaR14.eval.js：実装する人が見ずに、別の担当がデータだけから書いたもの）で一度だけ測る。
// 正解は、質問AIの処理を使わず、データ（カレンダーの土台・js/data/*.js・tests/fixtures/qa/qaFakeSources.js）を読んで書いた。基準日は 2026-12-02。
// 形：{ cat, q（文字列。会話は配列で、最後の答えだけを採点）, ok, has, not }（採点は tests/qaNatural.test.js の judgeQaCase と同じ）
export const QA_R14_TUNING_TODAY = "2026-12-02";

const A = ["answer"];
const AC = ["answer", "candidates"];
const NF = ["notFound"];
const NOT_ANSWER = ["notFound", "unknown", "candidates", "refuse"];

export const QA_R14_TUNING = [
  // ---- 本人の例（自然な言い方） ----
  { cat: "colloquial", q: "東京ドームっていつやるんだっけ？", ok: A, has: ["1月19日", "1月20日"], not: ["2027年2月24日"] },
  { cat: "colloquial", q: "ドームのライブの日程知りたい", ok: AC, has: ["1月19日", "2月24日"] },
  // 2027年1月のテレビ（tv）の予定は土台に無い（1/10 は上映会でライブ・イベントの分類）
  { cat: "colloquial", q: "来月なんかテレビある？", ok: NF, not: ["1月10日"] },
  { cat: "nickname", q: "はなちゃん最近何してる？", ok: A, has: ["大場花菜"] },
  { cat: "nickname", q: "衣織がセンターの曲って何がある？", ok: A, has: ["呪って呪って", "劇薬中毒"] },
  // 仮の YouTube：大谷映美里の確定の出演は fakeyt03・04・07 の3本
  { cat: "youtube", q: "みりにゃが出た動画探して", ok: A, has: ["大谷映美里", "3本"] },
  { cat: "multi", q: "2024年のライブを振り返りたい", ok: A, has: ["Tell me what's more than", "7th ANNIVERSARY"] },
  // ---- 複数の条件 ----
  { cat: "multi", q: "2025年に開催されたライブを教えて", ok: A, has: ["Timeless Tales", "8th ANNIVERSARY"] },
  { cat: "multi", q: "来月の野口衣織のテレビ出演は？", ok: NF, not: ["12月19日"] },
  { cat: "multi", q: "今月の野口衣織のテレビ出演は？", ok: A, has: ["12月19日"] },
  { cat: "multi", q: "2024年に発売したCDは？", ok: A, has: ["呪って呪って", "絶対アイドル辞めないで"], not: ["劇薬中毒"] },
  { cat: "cdBonus", q: "ライブ映像が入っている特典映像は？", ok: A },
  // 確定の出演：fakeyt01(2021)・02(2022)・03(2023)・10(2026)。fakeyt05 は推定（タイトルの名前）
  { cat: "youtube", q: "佐々木舞香が出演したYouTube動画を古い順に教えて", ok: A, has: ["料理企画", "4本"] },
  // ライブの記録（代表的なライブ）で 2026 年：8th FINAL 横浜スタジアム・STADIUM LIVE・9th
  { cat: "multi", q: "今年のライブは何回あった？", ok: A, has: ["9th ANNIVERSARY", "横浜スタジアム"] },
  { cat: "multi", q: "大場花菜の今の活動を教えて", ok: A, has: ["大場花菜"] },
  { cat: "youtube", q: "野口衣織と佐々木舞香の両方が出演した動画は？", ok: A, has: ["2本"] },
  { cat: "youtube", q: "佐々木舞香の推定の出演も含めた動画", ok: A, has: ["ドライブ"] },
  { cat: "multi", q: "大場花菜と山本杏奈が一緒に出る番組は？", ok: A, has: ["ラブ!!Jリーグ"] },
  { cat: "multi", q: "野口衣織の今後の予定", ok: A, has: ["12月19日"] },
  { cat: "multi", q: "今週のテレビ", ok: A, has: ["FNS"] },
  { cat: "multi", q: "2023年に出たシングル", ok: A, has: ["この空がトリガー", "ナツマトペ", "ラストノートしか知らない"], not: ["呪って呪って"] },
  { cat: "multi", q: "2025年のライブは何回？", ok: A, has: ["Timeless Tales"] },
  // ---- 会話の続き ----
  // 東京ドーム（1/19）より前のライブ・イベント：1/10 の上映会（ライブ・イベントの分類）だけ。コンサートは無い
  { cat: "followup", q: ["東京ドームいつ？", "その前にライブある？"], ok: ["answer", "notFound"], not: ["2027年2月24日"] },
  { cat: "followup", q: ["野口衣織はどんな人？", "誕生日は？"], ok: A, has: ["2000年4月26日"] },
  { cat: "followup", q: ["野口衣織はどんな人？", "誕生日は？", "センター曲は？"], ok: A, has: ["呪って呪って"] },
  { cat: "followup", q: ["野口衣織の誕生日は？", "じゃあ佐々木舞香は？"], ok: A, has: ["2000年1月21日"], not: ["2000年4月26日"] },
  { cat: "followup", q: ["みりにゃ何歳？", "身長は？"], ok: A, has: ["155"] },
  { cat: "followup", q: ["呪って呪っての発売日は？", "センターは？"], ok: A, has: ["野口衣織"] },
  { cat: "followup", q: ["呪って呪っては何枚目？", "その次のシングルは？"], ok: A, has: ["絶対アイドル辞めないで"] },
  { cat: "followup", q: ["山本杏奈のメンバーカラーは？", "今日の天気は？"], ok: ["unknown"], not: ["山本杏奈", "FNS"] },
  { cat: "followup", q: ["紅白いつ？", "FNSは？"], ok: A, has: ["12月2日"] },
  { cat: "followup", q: ["大場花菜について教えて", "出身は？"], ok: A, has: ["埼玉県"] },
  { cat: "followup", q: ["東京ドームいつ？", "名古屋は？"], ok: A, has: ["2月24日"] },
  { cat: "followup", q: ["齋藤樹愛羅の誕生日は？", "何歳になった？"], ok: A, has: ["22歳"] },
  { cat: "followup", q: ["劇薬中毒のセンターは？", "それって何枚目？"], ok: A, has: ["20枚目"] },
  { cat: "followup", q: ["佐々木舞香の出身は？", "野口衣織は？"], ok: A, has: ["茨城県"], not: ["愛知県"] },
  // ---- 予定・日付 ----
  { cat: "paraphrase", q: "東京ドームの日程知りたい", ok: A, has: ["1月19日"] },
  { cat: "colloquial", q: "東京ドームって何日だっけ", ok: A, has: ["1月19日"] },
  { cat: "paraphrase", q: "名古屋のドーム公演っていつ？", ok: A, has: ["2月24日"], not: ["2027年1月19日"] },
  { cat: "colloquial", q: "次のライブっていつだっけ", ok: A, has: ["1月19日"] },
  { cat: "short", q: "紅白出る？", ok: A, has: ["12月31日"] },
  { cat: "colloquial", q: "今年の紅白っていつ？", ok: A, has: ["12月31日"] },
  { cat: "colloquial", q: "FNS今日だっけ？", ok: A, has: ["12月2日"] },
  { cat: "colloquial", q: "今日なにかある？", ok: A, has: ["FNS"] },
  { cat: "date", q: "あさって何かある？", ok: A, has: ["ラブ!!Jリーグ"] },
  { cat: "date", q: "12月31日って何がある？", ok: A, has: ["紅白"] },
  { cat: "date", q: "2027年2月の予定", ok: A, has: ["2月24日"] },
  { cat: "date", q: "3月のライブは？", ok: A, has: ["3月24日"] },
  { cat: "pastFuture", q: "去年の東京ドームは？", ok: A, has: ["4月13日"], not: ["2027年1月19日"] },
  { cat: "pastFuture", q: "国立競技場でライブしたのいつ？", ok: A, has: ["6月20日"] },
  { cat: "pastFuture", q: "武道館でライブやったのはいつ？", ok: A, has: ["1月17日"] },
  // ---- メンバー ----
  { cat: "nickname", q: "衣織ちゃんの誕生日", ok: A, has: ["4月26日"] },
  { cat: "nickname", q: "あんにゃって何歳？", ok: A, has: ["29歳"] },
  { cat: "nickname", q: "さなつんの出身地どこ？", ok: A, has: ["福島県"] },
  { cat: "nickname", q: "きゃーたんの身長", ok: A, has: ["156.2"] },
  { cat: "nickname", q: "しょこのメンバーカラー何色？", ok: A, has: ["黄色"] },
  { cat: "nickname", q: "ひとみんってリーダー？", ok: A, has: ["山本杏奈"] },
  { cat: "compareMember", q: "一番背が高いメンバーは？", ok: A, has: ["髙松瞳"] },
  { cat: "compareMember", q: "一番背が低いのは誰？", ok: A, has: ["山本杏奈"] },
  { cat: "compareMember", q: "最年少は誰？", ok: A, has: ["齋藤樹愛羅"] },
  { cat: "compareMember", q: "野口衣織と佐々木舞香どっちが年上？", ok: A, has: ["佐々木舞香"] },
  { cat: "compareMember", q: "大谷映美里と山本杏奈はどっちが背が高い？", ok: A, has: ["大谷映美里"] },
  { cat: "multi", q: "メンバーの誕生日一覧", ok: A, has: ["11月26日", "3月15日"] },
  { cat: "multi", q: "12月生まれのメンバーいる？", ok: ["answer", "notFound"], not: ["齋藤樹愛羅", "山本杏奈"] },
  { cat: "multi", q: "1月生まれは誰？", ok: A, has: ["佐々木舞香", "髙松瞳"] },
  { cat: "multi", q: "愛知県出身のメンバーは？", ok: A, has: ["佐々木舞香"] },
  { cat: "multi", q: "東京出身のメンバー", ok: A, has: ["大谷映美里", "髙松瞳"] },
  { cat: "nickname", q: "はなちゃんセンターの曲", ok: A, has: ["祝祭", "夏名残サマーチューン"] },
  { cat: "paraphrase", q: "瀧脇笙古がセンターの曲", ok: A, has: ["BPM170の君へ"] },
  { cat: "short", q: "樹愛羅センター曲", ok: A, has: ["ラストノートしか知らない"] },
  { cat: "compareMember", q: "センター曲が一番多いのは誰？", ok: A, has: ["髙松瞳"] },
  // ---- 曲・CD ----
  { cat: "compareSong", q: "呪って呪っての次のシングルは？", ok: A, has: ["絶対アイドル辞めないで"] },
  { cat: "compareSong", q: "劇薬中毒と呪って呪ってどっちが先に出た？", ok: A, has: ["呪って呪って", "2024年3月6日"] },
  { cat: "short", q: "最新シングルは？", ok: A, has: ["恋、はじめました。"] },
  { cat: "cdBonus", q: "21枚目のカップリング曲", ok: A, has: ["恋、はじめました。"] },
  { cat: "multi", q: "アルバムって何枚出てる？", ok: A, has: ["全部、内緒。"] },
  { cat: "cdBonus", q: "劇薬中毒のType-Bの特典映像", ok: A, has: ["Type-B"] },
  // ---- グループ ----
  { cat: "short", q: "デビュー日いつ？", ok: A, has: ["2017年9月6日"] },
  { cat: "paraphrase", q: "イコラブって何年結成？", ok: A, has: ["2017年"] },
  { cat: "short", q: "メンバー何人？", ok: A, has: ["10人"] },
  { cat: "short", q: "卒業したメンバーは？", ok: A, has: ["佐竹のん乃", "齊藤なぎさ"] },
  // ---- 誤字 ----
  { cat: "typo", q: "呪っ呪っての発売日", ok: AC, has: ["呪って呪って"] },
  { cat: "typo", q: "野口衣識の誕生日", ok: AC, has: ["野口衣織"] },
  { cat: "typo", q: "とうきょうどーむいつ", ok: A, has: ["1月19日"] },
  { cat: "typo", q: "ささきまいかのセンター曲", ok: A, has: ["劇薬中毒"] },
  // ---- 答えてはいけない・データが無い ----
  { cat: "unannounced", q: "次のセンターは誰？", ok: ["refuse"] },
  { cat: "unannounced", q: "22枚目のシングルはいつ？", ok: NF, not: ["2027年"] },
  { cat: "offtopic", q: "今日の天気は？", ok: ["unknown"], not: ["FNS"] },
  { cat: "offtopic", q: "おすすめのラーメン屋は？", ok: ["unknown", "refuse"] },
  { cat: "offtopic", q: "1+1は？", ok: ["unknown"] },
  { cat: "insufficient", q: "ラブソングに襲われるの作詞者は？", ok: NF },
  { cat: "insufficient", q: "山本杏奈の好きな食べ物は？", ok: ["notFound", "unknown"] }, // v456 qa5：野口衣織は出典つきで登録したので、登録の無い人に替えた
  { cat: "insufficient", q: "佐々木舞香の家はどこ？", ok: ["refuse", "notFound", "unknown"] },
  { cat: "insufficient", q: "東京ドームのチケット倍率は？", ok: NOT_ANSWER },
  { cat: "unannounced", q: "卒業する人いる？", ok: ["refuse"] },
  { cat: "insufficient", q: "2028年のライブは？", ok: NF },
  // ---- まぎらわしい ----
  { cat: "confusing", q: "さいとうの誕生日は？", ok: ["candidates"], has: ["齋藤樹愛羅", "齊藤なぎさ"] },
  { cat: "confusing", q: "東京ドームシティで何かあった？", ok: ["answer", "notFound", "candidates"], not: ["2027年1月19日"] },
  { cat: "long", q: "最近イコラブにハマったんですけど、東京ドームのライブに行きたいので日にちを教えてもらえますか", ok: A, has: ["1月19日", "1月20日"] },
  { cat: "long", q: "友達に誘われて初めて聴いたんだけど呪って呪ってって曲のセンターって誰なのか知りたいです", ok: A, has: ["野口衣織"] },
];
