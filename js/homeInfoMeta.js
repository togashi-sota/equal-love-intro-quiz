// ホームの4つの札（質問AI・最新情報・カレンダー・近くの聖地）の、名前の下の小さな説明（2026-12-19 v458 ui8 新設）。
//
// 【なぜ必要か】文字を大きくした端末（html 120% でまねた iPhone SE 375px・iPhone 13・Android）で、
// 「今日の発表12件」「推しの話題1件」などが1行に入らず「今日の発…」と切れていた（css/homeInfo.css の .home-info-meta）。
// 2行まで折り返せるようにしたが、日本語は字のどこでも折れるので、そのままだと「今日の発表1／2件」「まだ取得な／し」のように
// 言葉の途中で折れる。そこで、文の中の「言葉の境目」に <wbr>（ここで折ってよい印）を入れて、CSS は keep-all（境目でだけ折る）にする。
// 文字（textContent・読み上げ）は元の文のまま（<wbr> は字を足さない）。
//
// 中身は JS で変わる文（js/homeNewsSummary.js の describeNewsHome・js/calendarHome.js の describeHomeCalendar）なので、
// 決まった形の文だけを、決まった所で分ける。知らない文は分けずにそのまま（CSS の最後の守りで、はみ出さずに折る）。

// 文を「折ってよい所」で分けた配列にする（DOM に触れない。テストから呼ぶ）
export function homeInfoMetaParts(text) {
  const value = String(text ?? "");
  // 例：「今日の発表12件」→「今日の発表／12件」、「推しの話題1件」→「推しの話題／1件」、「今週13件」→「今週／13件」
  const counted = /^(.+?)(\d+件)$/.exec(value);
  if (counted) return [counted[1], counted[2]];
  // 例：「11/24時点」→「11/24／時点」（更新が止まっているときの、いつの時点の予定か）
  const asOf = /^(\d{1,2}\/\d{1,2})(時点)$/.exec(value);
  if (asOf) return [asOf[1], asOf[2]];
  // 決まった短い文（index.html の初めの文と、describeNewsHome・describeHomeCalendar が出す文）
  const fixed = FIXED_BREAKS[value];
  if (fixed) return fixed;
  return [value];
}

const FIXED_BREAKS = {
  情報から回答: ["情報から", "回答"],
  まだ取得なし: ["まだ", "取得なし"],
  ライブ情報あり: ["ライブ情報", "あり"],
  "新曲・発売の話題": ["新曲・", "発売の", "話題"],
  "週間・月間": ["週間・", "月間"],
  公式で確認: ["公式で", "確認"],
  読み込めず: ["読み", "込めず"],
};

// 要素の中身を、境目に <wbr> を入れた文にする（main.js の最新情報・calendarHome.js のカレンダーの札から呼ぶ）
export function setHomeInfoMetaText(element, text) {
  if (!element) return;
  element.replaceChildren();
  homeInfoMetaParts(text).forEach((part, index) => {
    if (index > 0) element.append(document.createElement("wbr"));
    element.append(part);
  });
}
