// 「質問AI」のおすすめ質問（2026-11-03新設・R11-C）。押すとその質問で答える。
// ここに載せるのは、tests/qaEngine.test.js で「答えられる」ことを確かめた質問だけ（答えられない質問を、おすすめに出さない）。
// youtube と news は、データを読み込めたときだけ答えられる（読み込めないときは、その旨を正直に答える）。
export const QA_SUGGESTION_CATEGORIES = [
  {
    id: "songs",
    label: "楽曲",
    questions: ["呪って呪っては何枚目のシングル？", "16枚目のシングルのセンターは？", "野口衣織がセンターを務めた曲は？", "ナツマトペの収録曲は？"],
  },
  {
    id: "members",
    label: "メンバー",
    questions: ["佐々木舞香はなぜイコラブに入ったの？", "大場花菜はどんな人？", "みりにゃ何歳？", "＝LOVEのリーダーは誰？"], // 【2026-12-02】年齢の質問に入れ替え（tests/qaEngine.test.js で答えられると確認）
  },
  {
    id: "cd",
    label: "CD・特典映像",
    questions: ["人狼の特典映像はどのCD？", "呪って呪ってのType-Dには何が入ってる？", "2024年のCDでライブ映像が入ったものは？", "旅行の特典映像は？"],
  },
  {
    id: "tv",
    label: "テレビ・CM",
    questions: ["今のメンバーのレギュラー番組は？", "野口衣織のテレビ出演は？", "最近の企業コラボは？", "大谷映美里のCMは？"],
  },
  {
    id: "youtube",
    label: "YouTube",
    questions: ["野口衣織が出ているYouTubeの動画は？", "山本杏奈の昔のYouTube動画は？"],
    needs: "youtube",
  },
  {
    id: "live",
    label: "ライブ",
    questions: ["2024年に行われたライブは？", "2019年のライブは？"],
  },
  {
    id: "news",
    label: "最新情報",
    questions: ["22枚目のシングルについて何か発表された？", "最近の公式の発表は？"],
    needs: "news",
  },
  // 【2026-11-24追加】＝LOVEカレンダー（公式 SCHEDULE）。tests/calendar.test.js・tests/qaEngine.test.js で答えられることを確かめた質問だけ
  {
    id: "calendar",
    label: "予定",
    questions: ["今週のイコラブの予定は？", "東京ドームいつ？", "野口衣織の今後の予定は？", "2025年8月に何があった？"], // 【2026-12-02】「東京ドームいつ？」（予定の名前で探す）に入れ替え
    needs: "calendar",
  },
];
