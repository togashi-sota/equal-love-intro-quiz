// 曲の YouTube 動画の「種類」を1か所で決める部品（2026-12-15 v450 data 新設）。DOM に触れない。
//
// 【なぜ必要か】songs.js の youtubeUrl には、公式 MV が無い曲だけ、MV の代わりの公式の動画
//   （振り付け動画・ライブ映像・YouTube の公式の音源）が入っている。以前は収録曲一覧がどの曲にも「MVを見る」と出し、
//   質問AI・聖地巡礼の MV の台帳（js/data/seichiMvLedger.js）の「公式の MV はありません」と食い違っていた。
//   画面ごとに言い方を決めず、ここで決めた名前を使う（tests/songDataConsistency.test.js で台帳と食い違わないか確かめる）。
//
// 【データ】songs.js の任意項目 youtubeKind（省略＝公式 MV）。
//   "choreography"：公式の振り付け動画／"live"：公式のライブ映像／"audio"：YouTube の公式の音源（「=LOVE - Topic」）

export const SONG_VIDEO_KINDS = Object.freeze({
  // label：短い名前／buttonLabel：収録曲一覧のボタン／linkLabel：リンクの文（音源は「見る」でなく「聴く」）
  mv: Object.freeze({ label: "MV", buttonLabel: "MVを見る", linkLabel: "MVを見る" }),
  choreography: Object.freeze({ label: "振り付け動画", buttonLabel: "振り付け動画", linkLabel: "振り付け動画を見る" }),
  live: Object.freeze({ label: "ライブ映像", buttonLabel: "ライブ映像", linkLabel: "ライブ映像を見る" }),
  audio: Object.freeze({ label: "公式の音源", buttonLabel: "音源を聴く", linkLabel: "公式の音源を聴く" }),
});

// 曲の動画の種類（"mv"・"choreography"・"live"・"audio"）。動画が無い曲は null
export function songVideoKind(song) {
  if (!song?.youtubeUrl) return null;
  return Object.hasOwn(SONG_VIDEO_KINDS, song.youtubeKind ?? "mv") ? song.youtubeKind ?? "mv" : "mv";
}

// 公式 MV のリンクか（MV でない公式の動画は false）
export function isOfficialMvLink(song) {
  return songVideoKind(song) === "mv";
}

// 動画の短い名前（「MV」「振り付け動画」など）。動画が無い曲は null
export function songVideoLabel(song) {
  const kind = songVideoKind(song);
  return kind ? SONG_VIDEO_KINDS[kind].label : null;
}

// リンク・読み上げの文（「MVを見る」「振り付け動画を見る」「公式の音源を聴く」など）。動画が無い曲は null
export function songVideoLinkLabel(song) {
  const kind = songVideoKind(song);
  return kind ? SONG_VIDEO_KINDS[kind].linkLabel : null;
}

// 収録曲一覧などのボタンの文字（「MVを見る」「振り付け動画」など）。動画が無い曲は null
export function songVideoButtonLabel(song) {
  const kind = songVideoKind(song);
  return kind ? SONG_VIDEO_KINDS[kind].buttonLabel : null;
}
