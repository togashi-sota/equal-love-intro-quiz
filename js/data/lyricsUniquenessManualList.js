// 歌詞クイズで「機械的には他の曲と重複していないが、出題すると答えが1曲に決まらない・
// 紛らわしい」と本人が判断した行を、手作業で除外するための一覧。
// js/lyricsQuestionUniqueness.jsが読み込み、全モード（1人用・オンライン対戦・パーティー）の
// 歌詞クイズのヒント候補から外す。
//
// 【重要・著作権】ここには歌詞本文を絶対に書かない。曲IDと行番号（歌詞データの line の値）だけを書く。
// 理由はコメントで短く（歌詞を引用せずに）書く。
// 候補の洗い出しは tools/feature-research/2026-10-28/lyrics-uniqueness/ の分析スクリプトが出力する
// 「要確認候補」一覧を参考にする。
//
// 【変更したら】js/lyricsQuizBattleCompatibility.jsのLYRICS_QUESTION_ENGINE_VERSIONを1つ上げる
// （オンライン対戦で、新旧の一覧を持つ端末が同じ部屋に入ったときに問題がずれるのを防ぐため。
// 除外ルールの版 LYRICS_UNIQUENESS_RULES_VERSION は v383 との互換のため上げない。理由は
// js/lyricsQuestionUniqueness.js の 2026-10-29 の説明を参照）。一覧の中身は端末どうしの照合
// （computeLyricsTablesSignature）にも入るので、上げ忘れても違う一覧の端末どうしでは開始しない。
//
// 【行番号のずれ】歌詞が直されて行番号が変わると、別の行を除外することがある（出題できる行が
// 1行減るだけで、答えが決まらない問題は増えない）。歌詞を直したら、この一覧も見直す。
//
// 形式: { "曲ID": [行番号, 行番号, ...] }
//
// 【2026-12-15 v451：境目B の判断】自動の判定（完全一致・部分一致・端の1〜2文字違い・長音だけ違う）を
// すり抜けた「別の曲の行と2文字以内の違い」の行を、1行ずつ見て決めた（記録は開発用ノートに曲ID・行番号・
// 文字数・違いの種類だけで残している）。分類：
//   A＝明確に別の曲と重なる（別の曲の1行に、意味の変わらない、または意味を少し足すだけの1〜2文字が付いた・抜けただけ）
//   B＝表記揺れ程度（略し方・英語の縮め方だけ違う）
//   C＝回答時点で正解を特定しにくい（違いが助詞・語尾・活用だけで、知っていても迷う）
// 意味が変わる違い（打ち消し・向きが逆・後ろの1語が別）で、知っていれば答えられる行は「難しい問題」として残した。
export const LYRICS_UNIQUENESS_MANUAL_EXCLUSIONS = Object.freeze({
  "ano-ko-complex": [33], // A：別の曲（3曲）の行に助詞1文字が入っただけ
  "be-selfish": [39], // B：takaramono-wa-green と英語の縮め方だけ違う
  "bpm170-no-kimi-e": [9], // A：別の曲（2曲）の行から助詞が抜け、語尾の形だけ違う
  cameo: [45], // A：shukipi#16 の行に、意味を少し足す2文字が入っただけ
  dakaratote: [15, 20, 45, 50, 51], // A：別の曲（2曲）の行に1文字の強調語が付いた・語尾1文字違い（同じ意味）
  "doko-ga-suki-ka-itte": [14, 39], // C：koibito-ijou-suki-miman と語尾の2文字だけ違う
  "drive-date-tonai": [2], // A：別の曲（2曲）の1行に、先頭の2文字（時を表す副詞）が足されただけ
  heroines: [60], // C：kono-sora-ga-trigger と活用だけ違う（同じ意味）
  "kiara-tasuke-ni-kita-zo": [14], // C：love-create と活用・語尾だけ違う（同じ意味）
  "kimi-dake-no-hanamichi": [37], // C：natsumatope と1文字の強調語・語尾だけ違う（同じ意味）
  "koibito-ijou-suki-miman": [16, 51], // C：doko-ga-suki-ka-itte と語尾の2文字だけ違う
  "kono-sora-ga-trigger": [2], // C：heroines と活用だけ違う（同じ意味）
  "love-locke": [22], // C：7曲にある短いかけ声に、接続の言葉が付いただけ
  natsumatope: [82], // C：kimi-dake-no-hanamichi と1文字の強調語・語尾だけ違う（同じ意味）
  "nakanaori-shu-cream": [35, 52], // 35＝C：別の曲と語尾1文字だけ違う／52＝A：oh-darling・weekend-citron と助詞1〜2文字違い
  "natsunagori-summer-tune": [41], // C：shukusai と活用だけ違う（同じ意味）
  "oh-darling": [7], // A：nakanaori-shu-cream・weekend-citron と助詞1〜2文字違い（同じ意味）
  "seishun-subliminal": [46, 47, 48], // C：love-create・natsumatope と語尾の助詞だけ違う（同じ意味）
  "senobi-in-love": [40], // A：別の曲（2曲）の1行に1文字が付いただけ
  shukipi: [16], // A：cameo#45 と、意味が足された2文字だけ違う
  shukusai: [46], // C：natsunagori-summer-tune と活用だけ違う（同じ意味）
  start: [1], // C：genneki-idol-chu の短いかけ声と語尾だけ違う
  "sukitte-ienakatta": [47], // A：別の曲（2曲）の行と語尾の言い方（丁寧さ）だけ違う
  "takaramono-wa-green": [16, 26, 39], // 16・39＝A：weekend-citron の1行に呼びかけ2文字が付いただけ／26＝B：be-selfish と英語の縮め方だけ違う
  "umi-to-lemon-tea": [46], // A：別の曲（2曲）の行に2文字が入っただけ（同じ意味）
  "want-you-want-you": [19, 47], // B：グループ名を呼ぶ行（別の5曲は略した呼び方。略し方だけの違い）
  "weekend-citron": [68], // A：oh-darling・nakanaori-shu-cream と助詞1〜2文字違い（同じ意味）
  "zurui-yo-zurui-ne": [18], // C：weekend-citron と助詞2文字だけ違う（中身の言葉は多くの曲にある1語）
});
