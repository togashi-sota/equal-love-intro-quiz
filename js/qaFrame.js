// 質問AI：質問を「型（フレーム）」として読む部品（R21・2026-12-03新設）。DOM に触れない・データを持たない。
//
// 質問を、次のまとまりとして読む：
//   対象（曲・人・作品・ライブ）／求める答えの種類／関係（曲順・センターなど）／演算（比べる・差・並べる・何番目）／条件（期間など）
// ここでは、言い方がばらばらになりやすい「演算」の部分を、エンジンが読める決まった言い方（正規形）にそろえる。
//   1. 曲順の位置（「Overtureの次」「5番目にやった曲」「ラストを飾った曲」「締めくくった曲」）→「1曲目」「5曲目」「最後の曲」
//   2. 2つの値の差（「何日早い」「何枚多い」「何歳差」「いくつ離れてる」）→ 差を求める演算と、比べる2つ・性質
//   3. 日付の計算（「何曜日」「今日まで何日」「あと何日」「そのとき何歳」）→ 日付の演算
// 読んだ型で答えるのは qaEngine.js（ここは読むだけ）。曲名の中の言葉（「ラストノートしか知らない」の「ラスト」）は演算の言葉にしない。

// ---- 1. 曲順の位置 ----
// ライブの話だと分かる言葉（無ければ、曲順の言い方としては読まない）
const LIVE_CONTEXT = /ライブ|公演|コンサート|周年|ツアー|卒コン|フェス|アリーナ|ドーム|スタジアム|ホール|DAY\s*\d|日目|初日|最終日|本編|アンコール|セトリ|ステージ|夜公演|昼公演|[12１２]部|武道館|競技場|体育館|フェスティバル/i;
// 曲名に入っている言葉（「ラストノート」）は、位置の言葉にしない
const TITLE_GUARD = /ラストノート/;

// [言い方, 正規形]。正規形は qaSetlist.js の positionAsked が読める言い方
const POSITION_PHRASES = [
  // 「（Overtureの次）」の注は、ほかに位置の言葉があれば外す（「オープニングの曲（Overtureの次）」）
  [/[（(]\s*(Overture|オーバーチュア|overture)\s*の(次|あと|後)\s*[）)]/g, ""],
  [/(Overture|オーバーチュア)(の|が終わった)?(次|あと|後|明け)(に|で|は|って)?(最初に)?(歌った|やった|披露した|歌われた|披露された)?(曲)?(は|って)?(何から始まった|何から始まる)?/gi, "1曲目は"],
  [/(オープニングから|最初から|頭から|1曲目から)数えて(\d+)(番目|曲目)(に)?(やった|歌った|歌われた|披露された|披露した|演奏された)?(曲)?/g, "$2曲目"],
  [/(\d+)番目に(やった|歌った|歌われた|披露された|披露した|演奏された|演奏した|やってた|歌ってた)(曲|の)?/g, "$1曲目"],
  [/(\d+)番目の曲/g, "$1曲目"],
  [/オープニング(の)?(曲|ナンバー)|幕開け(に|の|を飾った)(歌った|歌ってた|やった|披露した|歌われた)?(曲)?|トップバッター(の曲)?/g, "1曲目"],
  [/ラストを飾った曲|ラストを飾ったの|締めくくった曲|締めくくりに(歌われた|歌った|やった)曲|締めくくりの曲|を締めた曲|を締めたの|最後を飾った曲/g, "最後の曲"],
  [/(本編|アンコール)(の)?ラスト(って|は)?(何の曲|なんの曲|どの曲)?/g, "$1の最後の曲は"],
  [/(いちばん|一番)最後に(歌った|歌われた|やった|披露した|披露された)(曲)?/g, "最後の曲"],
  [/最後に何を歌って終わった/g, "最後の曲は"],
];

// 曲順の位置の言い方を、決まった言い方にそろえた質問を返す（変わらなければ null）
export function canonicalizeSetlistPosition(rawText) {
  const raw = String(rawText ?? "").normalize("NFKC");
  if (!LIVE_CONTEXT.test(raw) || TITLE_GUARD.test(raw)) return null;
  let text = raw;
  for (const [pattern, replacement] of POSITION_PHRASES) text = text.replace(pattern, replacement);
  text = text.replace(/(曲目|最後の曲)(は)?(は|って)(何|なに|なん)?(だった|でした|ですか)?/g, "$1は").replace(/は(は)+/g, "は").replace(/\s+/g, " ").trim();
  return text !== raw.trim() ? text : null;
}

// ---- 4. 否定の言い方（「Wセンターじゃないのは？」「表題曲じゃない全員曲」）を、条件の読み方が読める「〜を除く」にそろえる ----
// 曲の種類の言葉だけ（人の「〜じゃない」は qaSongFilter が自分で読む）
const NEGATABLE = "(Wセンター|ダブルセンター|表題曲|全員曲|ユニット曲|ソロ曲|カップリング曲|カップリング|配信限定シングル|配信限定|アルバムの曲)";
const NEGATION = new RegExp(`${NEGATABLE}(の曲)?(じゃない|ではない|でない|以外の|以外)(の|曲)?`, "g");
// 「アルバムと配信限定は除く」：「と」でつないだ2つの除く言葉は、1つずつ「〜は除く」に分ける（条件の読み方は1つずつ読む）
const COORDINATED_EXCLUDE = /(アルバム|配信限定|表題曲|全員曲|ユニット曲|ソロ曲|カップリング曲|カップリング|Wセンター|ダブルセンター)(と|や|・|、)(アルバム|配信限定|表題曲|全員曲|ユニット曲|ソロ曲|カップリング曲|カップリング|Wセンター|ダブルセンター)(は|を)?(除く|除いて|除き|以外)/g;
export function canonicalizeNegation(rawText) {
  const raw = String(rawText ?? "").normalize("NFKC");
  const text = raw.replace(COORDINATED_EXCLUDE, (whole, a, _and, b, _p, verb) => `${a}は${verb}、${b}は${verb}`).replace(NEGATION, (whole, word, _songs, _neg, tail) => `${word}を除く${tail === "曲" ? "曲" : tail === "の" ? "の" : ""}`);
  return text !== raw ? text : null;
}

// 決まった言い方にそろえた質問（曲順の位置・否定）。変わらなければ null
export function canonicalizeQuestion(rawText) {
  // 「メインの曲」は表題曲のこと
  // 「2026年11月に誕生日を迎えた」は、その月に生まれた人（誕生日の月）
  const first = (canonicalizeSetlistPosition(rawText) ?? String(rawText ?? "")).normalize("NFKC").replace(/メインの曲|メイン曲/g, "表題曲").replace(/(20\d{2})年(\d{1,2})月に誕生日を迎え(た|る)/g, "$2月生まれの").replace(/(\d{1,2})月に誕生日を迎え(た|る)/g, "$1月生まれの").replace(/生まれの(の)?(現役)?メンバー/g, "生まれの$2メンバー");
  const second = canonicalizeNegation(first) ?? first;
  // 文字の形をそろえただけ（「？」→「?」）なら、もとの質問のまま
  return second !== String(rawText ?? "").normalize("NFKC") && second !== String(rawText ?? "") ? second : null;
}

// ---- 5. 曲名に入っている言葉（「タイトルに『レモン』が入ってる曲」）：曲名の文字で探す条件 ----
// 戻り値：null／{ term（探す言葉）}
const TITLE_HAS = /(タイトル|曲名|題名)(に|で|の中に)[、,\s]*[『「"]?([^』」"、,\s]{1,12}?)[』」"]?(という(言葉|文字)?|って(言葉|文字)?)?(が|の)?(入って|入る|含まれ|つい|付い|ある)(る|いる|てる|ている|た)?/;
// 曲そのものを聞く終わり方（「〜曲は？」「どれ？」）のときだけ。「〜曲のセンターは？」のように曲の性質を聞くときは、ふつうの答え方に任せる
const ASKS_SONGS = /^(の)?(曲|もの|やつ|の)?(は|って|を|が)?[、,\s]*(どれ|何|なに|ある|あります|教えて|全部|挙げて)?(か|の)?(教えて)?[？?。]*$/;
export function readTitleContains(rawText) {
  const raw = String(rawText ?? "").normalize("NFKC").trim();
  const match = TITLE_HAS.exec(raw);
  if (!match || !ASKS_SONGS.test(raw.slice(match.index + match[0].length))) return null;
  return { term: match[3] };
}
