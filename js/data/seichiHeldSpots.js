// 【2026-12-24 v463 seichi11】聖地の一覧から外した場所（確認候補に戻した場所）の、記録の画面に出す名前だけの表。
// 本人の依頼【5】：根拠の足りない場所は公開の一覧から外して確認候補（tools/seichi）へ。ただし、すでに［行きたい］［✓ 行った］に
//   入れた人の記録は壊さない（spotId は変えない）。記録の画面（マイ巡礼・日ごとのふり返り・共有のリンク）では場所の名前を出す。
// ・ここには名前・都道府県・外した理由の短い文（note）・外した日（heldOn）と版（heldIn）だけを書く。地図の位置・根拠・作品は書かない
//   （一覧・地図・検索・質問AI には出さない）。元の記録（根拠・情報源・登場）は tools/seichi/held-spots.json に残す
// ・根拠が見つかって一覧に戻すときは、tools/seichi/held-spots.json の記録を apply-edits の addSpots・addAppearances で足し、この行を消す
// ・検証：js/seichiSchema.js validateSeichiHeldSpots（spotId の形・公開の場所と重ならない・note は 120 字まで）
// ・私的な場所（宿泊先・自宅など）を外したときは、ここに書かない（名前も出さない。v440 R-18 と同じ）
export const SEICHI_HELD_SPOTS = [
  {
    spotId: "minatomirai-grand-central-tower",
    name: "みなとみらいグランドセントラルタワー（外観）",
    prefecture: "神奈川県",
    note: "MV の撮影地とする根拠（ファンの調査）が足りず、場面とされる屋上は一般の人が入れないため、確かめられるまで一覧から外しています。",
    heldOn: "2026-12-24",
    heldIn: "v463",
  },
];
