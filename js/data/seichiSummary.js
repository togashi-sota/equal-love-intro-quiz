// 聖地巡礼モードの件数だけのファイル（ホームの［聖地巡礼］の札「N か所」に使う。起動時に読むのはこれだけ）。
// 【このファイルは tools/seichi/import-research.mjs が作る。手で直さない】データ本体は js/data/seichiSpots.js（開いたときに読み込む）。
// 画面に出す場所（確認済み・ファン調査による推定）の数。tests/seichiEntry.test.js で、データ本体から数えた数と同じことを確かめる。
export const SEICHI_SHOWN_SPOT_COUNT = 240;
