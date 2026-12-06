# vendor（外部のライブラリをそのまま置く場所）

聖地巡礼モードの地図（js/seichiMap.js）と、フォトスタジオの試験中の「動画を作る」（js/photoStudioMovieExport.js）が使う。CDN には頼らず、アプリと一緒に配る。
中身は npm の公式の配布物（registry.npmjs.org の tarball の `dist/`）から、変えずに取り出したもの。
ライセンスの文（LICENSE・MIT-LICENCE.txt）も一緒に置いている（消さないこと）。

| フォルダ | 元 | ライセンス | 取り出したもの |
| --- | --- | --- | --- |
| `leaflet-1.9.4/` | https://registry.npmjs.org/leaflet/-/leaflet-1.9.4.tgz （integrity sha512-nxS1ynzJOmOlHp+iL3FyWqK89GtNL8U8rvlMOsQdTTssxZwCXh8N2NB3GDQOL+YR3XnWyZAxwQixURb+FA74PA==） | BSD-2-Clause（`LICENSE`） | `dist/leaflet.js`・`dist/leaflet.css`・`dist/images/*` |
| `leaflet.markercluster-1.5.3/` | https://registry.npmjs.org/leaflet.markercluster/-/leaflet.markercluster-1.5.3.tgz （integrity sha512-vPTw/Bndq7eQHjLBVlWpnGeLa3t+3zGiuM7fJwCkiMFq+nmRuG3RI3f7f4N4TDX7T4NpbAXpR2+NTRSEGfCSeA==） | MIT（`MIT-LICENCE.txt`） | `dist/leaflet.markercluster.js`・`dist/MarkerCluster.css`・`dist/MarkerCluster.Default.css` |
| `mp4-muxer-5.2.2/` | https://registry.npmjs.org/mp4-muxer/-/mp4-muxer-5.2.2.tgz （integrity sha512-dhozjTywI0h2qFzeShagt8YYw811fh1XlwiDCE2f6Aeqf6xG2CyuShoSa5E0AZDO8pPF0JOZ3wOmWBNWIGdSpQ==） | MIT（`LICENSE`） | `build/mp4-muxer.mjs`（69KB・gzip 14KB） |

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
