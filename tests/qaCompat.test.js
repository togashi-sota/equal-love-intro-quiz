// 【2026-12-03新設】古い iPhone（iOS 16.3 以前の Safari）でもアプリが起動するための確かめ。
//
// 正規表現の後読み（(?<= …) ／ (?<! …)）は、iOS 16.4 より前の Safari では「書いてあるだけで」読み込みエラーになり、
// そのファイルを読む画面（起動時に読むファイルならアプリ全体）が止まる。2026-12-03 に、カレンダー・質問AI の後読みを
// すべて、同じ結果になる書き方に置きかえた。ここでは：
//   1. アプリのファイル（Service Worker の一覧に入っているもの）に、後読みが残っていないこと
//   2. 置きかえた書き方が、前の書き方と同じ結果になること（たくさんの文字の組み合わせで比べる）
// を確かめる。前の書き方は new RegExp("…") の文字で作る（このテストのファイル自体も古い Safari で読めるように）。
// 古い iPhone で動くかの最終の確かめは実機でする（ここは「書き方」の確かめ。node の道具：tools/compat/check-safari.cjs）。
import { assertEqual } from "./test-utils.js";
import { splitAfterMaru } from "../js/qaText.js";
import { hasMadeNotAfterNow } from "../js/qaConditions.js";
import { THEME_SONG_PATTERN } from "../js/qaGuards.js";

const LOOKBEHIND = new RegExp("\\(\\?<[=!]");

// コメント（// と /* */）を除いた本文（文字列の中の // は気にしない：後読みはコメントの外に1つも無いことだけを見る）
function withoutComments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1");
}

// 文字の組み合わせを全部作る（長さ maxLength まで）
function* allStrings(alphabet, maxLength) {
  for (let length = 0; length <= maxLength; length++) {
    const total = alphabet.length ** length;
    for (let k = 0; k < total; k++) {
      let text = "";
      let x = k;
      for (let i = 0; i < length; i++) {
        text += alphabet[x % alphabet.length];
        x = Math.floor(x / alphabet.length);
      }
      yield text;
    }
  }
}

// 前の書き方（old）と新しい書き方（now）を、たくさんの文字で比べる。違った数を返す
function countDifferences(alphabet, maxLength, old, now) {
  let differences = 0;
  for (const text of allStrings(alphabet, maxLength)) if (JSON.stringify(old(text)) !== JSON.stringify(now(text))) differences++;
  return differences;
}

export async function runQaCompatTests() {
  console.log("--- 古い iPhone の Safari：後読みの正規表現を使わない ---");

  // 1. アプリのファイルに後読みが残っていない
  const sw = await (await fetch("sw.js")).text();
  const shell = sw.slice(sw.indexOf("const APP_SHELL_FILES = ["), sw.indexOf("];", sw.indexOf("const APP_SHELL_FILES = [")));
  const jsFiles = [...shell.matchAll(/"\.\/((?:js|vendor)\/[^"]+\.js)"/g)].map((match) => match[1]);
  const found = [];
  // 40 ファイルずつまとめて読む（1つずつ 380 回続けて読むと、テスト用の headless の Edge が途中で落ちることがあったため）
  for (let start = 0; start < jsFiles.length; start += 40) {
    const batch = jsFiles.slice(start, start + 40);
    const texts = await Promise.all(batch.map((file) => fetch(file).then((response) => response.text())));
    texts.forEach((text, index) => {
      if (LOOKBEHIND.test(withoutComments(text))) found.push(batch[index]);
    });
  }
  assertEqual([jsFiles.length > 300, found], [true, []], "アプリのファイル（Service Worker の一覧の JS）に後読みの正規表現が無い（古い iPhone でも読み込める）");

  // 2. 置きかえた書き方が同じ結果になる
  const kana = ["あ", "さ", "っ", "て", "ア", "日", "1", "の"];
  // カレンダー・質問AI：「あさって」などの前の1文字（.test()）
  assertEqual(
    countDifferences(kana, 5, (t) => new RegExp("明後日|(?<![ぁ-んァ-ン])あさって").test(t), (t) => /明後日|(?:^|[^ぁ-んァ-ン])あさって/.test(t)),
    0,
    "「あさって」の前がかなでないか：前の書き方と同じ結果"
  );
  // 曜日（グループだけを使う .exec()）
  const week = ["先", "月", "曜", "日", "か", "ら", "来"];
  assertEqual(
    countDifferences(week, 5, (t) => new RegExp("(?<![週先今来])([月火水木金土日])曜(日)?(?!日?から)").exec(t)?.slice(1) ?? null, (t) => /(?:^|[^週先今来])([月火水木金土日])曜(日)?(?!日?から)/.exec(t)?.slice(1) ?? null),
    0,
    "曜日の取り出し（グループ）：前の書き方と同じ結果"
  );
  // 「N月N日」「N月」（数字の前が数字でない）
  const digits = ["1", "2", "月", "日", "年", "a"];
  assertEqual(
    countDifferences(digits, 6, (t) => new RegExp("(?<!\\d)(\\d{1,2})月(\\d{1,2})日").exec(t)?.slice(1) ?? null, (t) => /(?:^|\D)(\d{1,2})月(\d{1,2})日/.exec(t)?.slice(1) ?? null),
    0,
    "「N月N日」の取り出し：前の書き方と同じ結果"
  );
  assertEqual(
    countDifferences(digits, 6, (t) => new RegExp("(?<!\\d)(\\d{1,2})月(?!\\d*日)").exec(t)?.[1] ?? null, (t) => /(?:^|\D)(\d{1,2})月(?!\d*日)/.exec(t)?.[1] ?? null),
    0,
    "「N月」の取り出し（日が続かない）：前の書き方と同じ結果"
  );
  // 年（4桁）
  const years = ["2", "0", "6", "年", "x"];
  assertEqual(
    countDifferences(years, 7, (t) => new RegExp("(?<!\\d)(20\\d{2})(?!\\d|年)").exec(t)?.[1] ?? null, (t) => /(?:^|\D)(20\d{2})(?!\d|年)/.exec(t)?.[1] ?? null),
    0,
    "年（20XX）の取り出し：前の書き方と同じ結果"
  );
  // 関東（北関東は除く）
  assertEqual(countDifferences(["北", "関", "東", "南", "の"], 6, (t) => new RegExp("(?<!北)関東").test(t), (t) => /(?:^|[^北])関東/.test(t)), 0, "「関東」（北関東を除く）：前の書き方と同じ結果");
  // 「まで」（今・現在・今日・これ の後ろは除く）
  assertEqual(countDifferences(["今", "日", "現", "在", "こ", "れ", "ま", "で"], 6, (t) => new RegExp("(?<!今|現在|今日|これ)まで").test(t), (t) => hasMadeNotAfterNow(t)), 0, "「まで」の判定：前の書き方と同じ結果");
  // 主題歌・タイアップ（ライブ・公演のオープニング曲は除く）
  const themeAlphabet = ["ライブ", "ツアー", "の", "、", " ", "オープニング曲", "主題歌", "x"];
  assertEqual(
    countDifferences(themeAlphabet, 5, (t) => new RegExp("主題歌|(?<!(コンサート|ライブ|公演|ツアー|周年)[^\\s、。]{0,6})(エンディング曲|オープニング曲)|テーマソング|タイアップ").test(t), (t) => THEME_SONG_PATTERN.test(t)),
    0,
    "主題歌・タイアップの判定：前の書き方と同じ結果"
  );
  // 助詞を空白にする（前後が名前の文字のとき）
  assertEqual(
    countDifferences(["A", "の", "B", "で", "あ", "曲"], 6, (t) => t.replace(new RegExp("(?<=[一-龯々ァ-ヶーA-Za-z0-9])[でのをにとがへやも](?=[一-龯々ァ-ヶーA-Za-z0-9])", "g"), " "), (t) => t.replace(/([一-龯々ァ-ヶーA-Za-z0-9])[でのをにとがへやも](?=[一-龯々ァ-ヶーA-Za-z0-9])/g, "$1 ")),
    0,
    "助詞を空白にする置きかえ：前の書き方と同じ結果"
  );
  // 「。」で文に分ける
  assertEqual(countDifferences(["。", "A", "あ", " "], 7, (t) => t.split(new RegExp("(?<=。)")), (t) => splitAfterMaru(t)), 0, "「。」で文に分ける：前の書き方と同じ結果");
  // 「1st」「1回目」（数字の前が数字でない）・英数字の言葉の区切り（new RegExp の文字で作るもの）
  assertEqual(
    countDifferences(["1", "2", "s", "t", "回", "目", "x"], 5, (t) => new RegExp("(?<!\\d)1(st|nd|rd|th)|(?<!\\d)1回目|(?<!\\d)1度目", "i").test(t), (t) => new RegExp("(?:^|\\D)1(st|nd|rd|th)|(?:^|\\D)1回目|(?:^|\\D)1度目", "i").test(t)),
    0,
    "「1st」「1回目」の判定：前の書き方と同じ結果"
  );
  assertEqual(
    countDifferences(["T", "I", "F", "a", " ", "1"], 6, (t) => new RegExp("(?<![A-Za-z0-9])TIF(?![A-Za-z0-9])", "i").test(t), (t) => new RegExp("(?:^|[^A-Za-z0-9])TIF(?![A-Za-z0-9])", "i").test(t)),
    0,
    "英数字の言葉の区切り（イベント名）：前の書き方と同じ結果"
  );
}
