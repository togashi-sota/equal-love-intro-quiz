# vendor（外部のライブラリをそのまま置く場所）

聖地巡礼モードの地図（js/seichiMap.js）と、フォトスタジオの試験中の「動画を作る」（js/photoStudioMovieExport.js）が使う。CDN には頼らず、アプリと一緒に配る。
中身は npm の公式の配布物（registry.npmjs.org の tarball の `dist/`）から、変えずに取り出したもの。
ライセンスの文（LICENSE・MIT-LICENCE.txt）も一緒に置いている（消さないこと）。

| フォルダ | 元 | ライセンス | 取り出したもの |
| --- | --- | --- | --- |
| `leaflet-1.9.4/` | https://registry.npmjs.org/leaflet/-/leaflet-1.9.4.tgz （integrity sha512-nxS1ynzJOmOlHp+iL3FyWqK89GtNL8U8rvlMOsQdTTssxZwCXh8N2NB3GDQOL+YR3XnWyZAxwQixURb+FA74PA==） | BSD-2-Clause（`LICENSE`） | `dist/leaflet.js`・`dist/leaflet.css`・`dist/images/*` |
| `leaflet.markercluster-1.5.3/` | https://registry.npmjs.org/leaflet.markercluster/-/leaflet.markercluster-1.5.3.tgz （integrity sha512-vPTw/Bndq7eQHjLBVlWpnGeLa3t+3zGiuM7fJwCkiMFq+nmRuG3RI3f7f4N4TDX7T4NpbAXpR2+NTRSEGfCSeA==） | MIT（`MIT-LICENCE.txt`） | `dist/leaflet.markercluster.js`・`dist/MarkerCluster.css`・`dist/MarkerCluster.Default.css` |
| `mp4-muxer-5.2.2/` | https://registry.npmjs.org/mp4-muxer/-/mp4-muxer-5.2.2.tgz （integrity sha512-dhozjTywI0h2qFzeShagt8YYw811fh1XlwiDCE2f6Aeqf6xG2CyuShoSa5E0AZDO8pPF0JOZ3wOmWBNWIGdSpQ==） | MIT（`LICENSE`） | `build/mp4-muxer.mjs`（69KB・gzip 14KB） |
| `mediabunny-1.66.5/` | https://registry.npmjs.org/mediabunny/-/mediabunny-1.66.5.tgz （integrity sha512-g2H+TdA0cKszM4ZKae9JszxWKLUpmte1Je/F9TY5Et0uO9a6k82V7HGrI3X9RT6ILFOK3Vi2nB9SjifWn5yyPw==）・ソース https://github.com/Vanilagy/mediabunny （タグ v1.66.5） | MPL-2.0（`LICENSE`） | 使う所だけを esbuild 0.28.2 でまとめた `mediabunny-lab.min.mjs`（改変なし・383KB） |

- 2026-12-03 取得（`npm pack leaflet@1.9.4 leaflet.markercluster@1.5.3`）。ソースマップ（*.map）は入れていない
  （開発者ツールを開いたときだけ「.map が無い」と出るが、動きには関係ない）。
- 版を上げるときは、フォルダ名に版の番号を入れたまま新しいフォルダを作り、js/seichiMap.js の読み込み先と sw.js の APP_SHELL_FILES を直す。
- 地図の画像（タイル）は OpenStreetMap の公共タイル（tile.openstreetmap.org）。ここには置かない・Service Worker でも保存しない
  （利用規約 https://operations.osmfoundation.org/policies/tiles/ ：クレジットの表示・一括取得の禁止）。

## mp4-muxer について（2026-12-06 追加）
- WebCodecs で作った映像・音のかたまりを、写真アプリで再生できる MP4 の入れ物にまとめるだけの小さなライブラリ。
  「動画を作る」を押したときだけ読み込む（js/photoStudioMovieExport.js の MUXER_URL）。
- 保守：作者がこの版で開発を終え、後継の Mediabunny（MPL-2.0）へ移るよう案内している（npm の deprecated 表示）。
  5.2.2 は最後の版。入れ物を作るだけなので、このまま使う。不具合が見つかったら Mediabunny（約760KB の1ファイル）へ移るかを決める。

## フォント（`assets/fonts/`・2026-12-06 追加）
- アプリの字体「M PLUS Rounded 1c」（Copyright 2016 The Rounded M+ Project Authors・SIL Open Font License 1.1・本文は `assets/fonts/OFL.txt`）。
  前は Google Fonts から読んでいた。今は、アプリと一緒に配る（`css/fonts.css`）。
- 元：github.com/google/fonts の `ofl/mplusrounded1c/` の `MPLUSRounded1c-Regular.ttf`・`-Bold.ttf`・`-ExtraBold.ttf`（Version 1.060。sha256 の先頭 fd003ca21668b7f1・c698330e24aadd0d・990f04475a93ef0c）。
- 変えたこと：字の形・幅・メトリクスは変えず、字を29の分に分けて WOFF2 にしただけ（fontTools の subset。名前の表＝著作権・ライセンスの文は残す）。
  Google Fonts と同じく2種類ある：端末用（ヒントなし。`mplusrounded1c-*`・`css/fonts.css`）と Windows 用（ヒントつき。`mplusrounded1c-hinted-*`・`css/fonts-hinted.css`）。
  どちらを使うかは index.html の先頭の小さな script が決める（Windows の Chrome・Edge・Firefox だけヒントつき）。
  入れる字は、今まで Google Fonts で出ていた 7,795字（1.060 で増えた ✔ ✕ ⌂ Ⅰ などは入れない＝今までどおり端末のフォントで出る）。
  ファイル名の最後は中身の指紋（sha256 の先頭10文字）。作り直すと名前が変わる。作り方の台本：`C:\EqualLove-ai-lab\v439\fonts\tools\build_fonts.py`（作り直したら `patch_sw.py` で sw.js の一覧も直す）。

## Mediabunny について（2026-12-14 v446 追加）
- 「動画を作る」（試験中）の作り方の1つ（js/photoStudioMovieExportMb.js が押したときだけ読み込む）。もう1つは mp4-muxer（js/photoStudioMovieExport.js）。
  どちらを使うかは、端末で短い試しの書き出しをして決める（js/movieCapability.js）。
- ライセンス MPL-2.0 の決まり（3.2 Executable Form の配布）：元のソースの入手先を知らせる → 上の表とアプリの `THIRD_PARTY_NOTICES.txt`（動画を作る画面の「この端末で確かめた結果」からも開ける）。
  LICENSE（全文）は消さない。中身を改変したら、改変したソースも同じように公開する必要がある（今は改変なし）。
- 元の版・変更の有無（2026-12-14 v447 movie2 で確認）：npm の mediabunny 1.66.5（license: MPL-2.0・integrity は上の表・
  ソースの commit 52ca0157194bad6ae3f2a4238cf7cffaa7b8449a〈npm の gitHead〉・GitHub のタグ v1.66.5 が開けることも確認）。
  **変更していない**（esbuild で使う所だけまとめて minify しただけ。ファイルの先頭に「Unmodified source」と書いてある）。
- MPL-2.0 の義務の確かめ（本文の 3.1・3.2）：
  - 3.2(a) 実行の形（minify したファイル）を配る → 元のソースを入手できるようにし、入手方法を受け取る人に知らせる：
    THIRD_PARTY_NOTICES.txt に GitHub のタグ・npm の tarball（integrity つき）・commit を書き、アプリから開ける（データ管理・作る画面の「この端末で確かめた結果」）。どちらも無料。
  - 3.2(b) 実行の形は MPL-2.0 のまま配る（別のライセンスにしていない）。受け取る人の権利を制限しない。
  - 3.1 ソースの形を配るときは MPL-2.0 の条件で・ライセンスの入手方法を知らせる：全文（LICENSE）を同梱。アプリはソースの形を配っていないが、表示は同じ所にある。
  - 3.3 アプリのほかのファイルは Larger Work（MPL にしなくてよい）。
  - 改変したら：改変したファイルのソースも同じように公開する（今は改変なし）。版を上げるときは、表・THIRD_PARTY_NOTICES.txt・commit を一緒に直す。
- 作り直し方：npm の mediabunny@1.66.5 で、入口のファイルに
  `export { Output, Mp4OutputFormat, BufferTarget, StreamTarget, CanvasSource, AudioBufferSource, Input, BlobSource, MP4, QTFF, CanvasSink, AudioBufferSink } from "mediabunny";`
  と書き、esbuild 0.28.2（--bundle --minify --format=esm）でまとめ、先頭に版・MPL-2.0・入手先の一行を付ける（2026-12-07 v443 movie で作成）。
