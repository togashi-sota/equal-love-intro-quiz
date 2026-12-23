// 人の判断のファイル（data/review/decisions.json）の読み方（2026-12-23 v461 auto10 新設）。
//
// 【なぜ分けて読むか】
//   このファイルは人が手で書く（GitHub の画面で直接直すこともある）。カンマの付け忘れなどで JSON として壊れると、
//   今までの読み方（壊れていたら「判断なし」）では、人の判断（registered＝図鑑に登録した・rejected＝誤検出）が全部消えた扱いになる。
//   すると、却下したものがアプリの「自動の欄」に戻り、毎日の Issue にも同じ候補が「新しく見つけたもの」として並び直す（誤った表示・人の手間）。
// 【決まり】
//   ・ファイルが無い（absent）：判断がまだ1件も無い状態として、今までどおり進める。
//   ・ファイルはあるが JSON として読めない・{ decisions: [ ] } の形でない（broken）：その日は索引を作らない
//     （find-candidates.mjs が止まる → ワークフローは公開中の索引をそのまま入れ直し、「自動更新の状況」の Issue で知らせる）。
//   ・1行ずつの間違い（state の書き違いなど）は今までどおり readDecisionsV438 が理由つきで知らせ、ほかの行は使う。
//   ・理由の文は短くする（JSON.parse の説明は前後の数文字を含むことがあるが、このファイルは公開サイトにも載る判断の一覧なので、ログに出してよい）。

// text：ファイルの中身（ファイルが無いときは null）
export function assessDecisionsText(text) {
  if (text == null) return { state: "absent", json: null, error: null };
  if (String(text).trim() === "") return { state: "broken", json: null, error: "ファイルが空" };
  let json;
  try {
    json = JSON.parse(String(text).replace(/^\uFEFF/, "")); // 先頭の BOM（メモ帳などが付ける）は許す
  } catch (error) {
    return { state: "broken", json: null, error: `JSON として読めない（${String(error?.message ?? error).slice(0, 120)}）` };
  }
  if (!json || typeof json !== "object" || Array.isArray(json) || !Array.isArray(json.decisions)) {
    return { state: "broken", json: null, error: "{ \"schema\": 1, \"decisions\": [ ] } の形ではない" };
  }
  return { state: "ok", json, error: null };
}

// 止めるときの理由の文（ログ・実行のまとめに出す）
export function describeBrokenDecisions(assessed, file = "data/review/decisions.json") {
  return `人の判断のファイル（${file}）が${assessed.error}。人の判断が消えた扱いにならないよう、今日は確認待ちの索引を作らない（公開中の索引のまま）。ファイルを直すと次の実行で戻る`;
}
