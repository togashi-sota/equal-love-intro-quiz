# v452 online係のエミュレーター検証（本番には繋がない）

- 前提：Java 11 以上、`firebase-database-emulator-v4.11.2.jar`（firebase-tools のキャッシュ）を java で直接起動、
  リポジトリの外のフォルダに `npm i firebase@10.7.1`（EMU_TOOLS_DIR）。Auth エミュレーターは使わない（試験用の署名なしトークン）。
- 起動：`java -jar firebase-database-emulator-v4.11.2.jar --host 127.0.0.1 --port 9924`
- Rules の網羅表：`node rules-matrix.mjs 出力.json`（RULESETS="名前=ファイル;..." で比べる Rules を選ぶ）
- 複数端末の模擬：`EMU_TOOLS_DIR=... node --import ./loader.mjs battle-flow.mjs "名前=ファイル;..." 出力.json`
- 前の回の検証（../friends-rules）も、`node --import ./online-v452/loader.mjs friends-rules/run.mjs` で Auth エミュレーターなしに動く
  （同じ名前空間を使うので、2回目はエミュレーターを起動し直してから）。
- lib.mjs が 127.0.0.1 以外への通信と名前解決を拒否し、試みた回数を出す（v452 の実行ではすべて 0 件）。
