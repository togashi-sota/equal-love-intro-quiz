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
// 【行番号のずれ】歌詞が直されて行番号が変わると、行番号が別の行を指してしまう。
// 【2026-12-15 v452】その守りとして、各行の「短い照合値」（下の LYRICS_UNIQUENESS_MANUAL_FINGERPRINTS）を
// 一緒に書く。端末の中で今の歌詞から同じ値を計算して比べ、ずれていれば照合値の一致する行を外す
// （js/lyricsQuestionUniqueness.js の resolveManualExclusionLines）。照合値は 16進3桁（12bit）で、
// 値から歌詞を逆算することはできない（理由は同じファイルの computeManualLineFingerprint の説明）。
// 行を足したら照合値も足す（開発用の道具で、端末の歌詞から計算する）。歌詞を直したら、この一覧も見直す。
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
//
// 【2026-12-15 v452：残していた D の3組の判断】
//   ・向きが逆の2行（互いに相手）：違いが助詞2〜3文字だけで、共通の名詞句は5〜6文字と短く、
//     2曲とも同じ季節を歌う曲のため取り違える理由がある → C と同じ扱いで2行とも外す。
//   ・後ろの1語が違う組：片方は「4文字の言葉＋かけ声」だけで、その4文字の言葉を持つのは相手の曲だけ
//     → 情報が足りないので外す。相手側（4文字の言葉＋英語の2文字）は、英語の2文字で正解がはっきり
//     分かれ、知っていれば答えられるので「難しい問題」として残す。
export const LYRICS_UNIQUENESS_MANUAL_EXCLUSIONS = Object.freeze({
  "ano-ko-complex": [33], // A：別の曲（3曲）の行に助詞1文字が入っただけ
  "be-selfish": [39], // B：takaramono-wa-green と英語の縮め方だけ違う
  "bpm170-no-kimi-e": [9], // A：別の曲（2曲）の行から助詞が抜け、語尾の形だけ違う
  "bukatsuchu-ni-megaau-natte-omotteta-nda": [19], // C（v452）：natsumatsuri-koishitau と助詞だけ違う（向きが逆の短い名詞句）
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
  "natsumatsuri-koishitau": [34], // C（v452）：bukatsuchu-ni-megaau-natte-omotteta-nda と助詞だけ違う（向きが逆の短い名詞句）
  "natsunagori-summer-tune": [41], // C：shukusai と活用だけ違う（同じ意味）
  "oh-darling": [7], // A：nakanaori-shu-cream・weekend-citron と助詞1〜2文字違い（同じ意味）
  "ohimesama-ni-shiteyo": [33], // C（v452）：koibito-ijou-suki-miman と同じ4文字の言葉＋かけ声だけ（情報が足りない）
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

// 【2026-12-15 v452】上の各行の「短い照合値」（{ 曲ID: { 行番号: 照合値 } }）。行番号のずれを見つけるために使う。
// 値は js/lyricsQuestionUniqueness.js の computeManualLineFingerprint(曲ID, その行の文) の結果（16進3桁）。
// 歌詞本文・正規化した歌詞・曲全体のハッシュではない。値から歌詞は逆算できない（同じ関数の説明を参照）。
// 上の一覧に行を足したら、ここにも足す（足さなければ、その行は今までどおり行番号だけで外す）。
// 歌詞パックを更新したら tools/lyrics-uniqueness/check-manual-fingerprints.mjs で、全行が「OK」（同じ行番号で一致）か確かめる。
export const LYRICS_UNIQUENESS_MANUAL_FINGERPRINTS = Object.freeze({
  "ano-ko-complex": { 33: "6e5" },
  "be-selfish": { 39: "35a" },
  "bpm170-no-kimi-e": { 9: "7d7" },
  "bukatsuchu-ni-megaau-natte-omotteta-nda": { 19: "2df" },
  cameo: { 45: "c9e" },
  dakaratote: { 15: "63e", 20: "63e", 45: "63e", 50: "e5b", 51: "e5b" },
  "doko-ga-suki-ka-itte": { 14: "72f", 39: "72f" },
  "drive-date-tonai": { 2: "606" },
  heroines: { 60: "908" },
  "kiara-tasuke-ni-kita-zo": { 14: "cae" },
  "kimi-dake-no-hanamichi": { 37: "731" },
  "koibito-ijou-suki-miman": { 16: "708", 51: "708" },
  "kono-sora-ga-trigger": { 2: "22d" },
  "love-locke": { 22: "50b" },
  natsumatope: { 82: "393" },
  "nakanaori-shu-cream": { 35: "a34", 52: "6ee" },
  "natsumatsuri-koishitau": { 34: "bb7" },
  "natsunagori-summer-tune": { 41: "c4a" },
  "oh-darling": { 7: "3dc" },
  "ohimesama-ni-shiteyo": { 33: "02e" },
  "seishun-subliminal": { 46: "c52", 47: "c52", 48: "c52" },
  "senobi-in-love": { 40: "99c" },
  shukipi: { 16: "0d8" },
  shukusai: { 46: "bc7" },
  start: { 1: "19a" },
  "sukitte-ienakatta": { 47: "651" },
  "takaramono-wa-green": { 16: "1a2", 26: "86b", 39: "1a2" },
  "umi-to-lemon-tea": { 46: "3bd" },
  "want-you-want-you": { 19: "0ef", 47: "0ef" },
  "weekend-citron": { 68: "28f" },
  "zurui-yo-zurui-ne": { 18: "3e4" },
});
