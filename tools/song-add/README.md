# tools/song-add（新曲を足すときのチェックリストと点検・2026-12-17 v456 song5）

新曲を足したときに「どこかの画面・モードに出ない」「データどうしが食い違う」を防ぐための、順番どおりのチェックリストと、1曲ずつ反映漏れを出す道具。
データは読むだけで書き換えない。音源・歌詞・コールは、ファイルの名前と配布用データの manifest の曲 ID だけを見る（中身は読まない）。

## 道具の使い方（リポジトリの一番上で）
| コマンド | すること |
|---|---|
| `node tools/song-add/check-new-song.mjs <曲id>` | その曲が、どこに反映されていて、どこが漏れているかを出す。漏れがあれば終了コード 1 |
| `node tools/song-add/check-new-song.mjs <曲id> --local=<個人アーカイブのあるリポジトリ>` | 音源 `assets/audio/local/<曲id>.mp3`・歌詞 `assets/lyrics/local/<曲id>-timing.json` があるか、`data-packs/*/manifest.json` に入っているかも確かめる |
| `node tools/song-add/check-new-song.mjs <曲id> --base=master` | 前の版と曲の一覧を比べ、`SONGS_DATA_VERSION` の上げ忘れ・差分パックの入れ忘れを確かめる |
| `node tools/song-add/check-new-song.mjs --all` | 今の全曲（漏れのある曲だけ詳しく出す。`--verbose` で全部） |
| `--json` / `--today=YYYY-MM-DD` | JSON で出す／発売前の判定の日を決める |

表示の印：`漏れ`＝直す／`確認`＝人の目で確かめる／`参考`＝自動で反映される所・この曲には関係しない所／`OK`。
点検の中身は `songAddCheck.mjs`（tests.html の `tests/songAddCheckV456.test.js` も同じものを使う）。データ全体の点検 `tools/data-check` と合わせて使う（こちらは CD 図鑑に作品が無い・読みが無い・音源ファイル・配布用データ・対戦の版まで見る）。

## チェックリスト（この順番で）
曲 ID は半角の英小文字・数字をハイフンでつなぐ（例：`koi-hajimemashita`）。音源のファイル名にもそのまま使う。

1. **公式の発表を確かめる**：曲名の公式表記・発売日・収録作品・表題曲かカップリングか・歌唱メンバー・センター。出典の URL を控える。推測で書かない。存在しない曲を足さない。
2. **`js/data/songs.js` に足す**（必須）：`id`・`workId`（例 `single-22`。作品の枠は自動でできる）・`title`・`searchReading`（漢字・英字の曲名）・`category`・`releaseDate`・`single`（一部の TYPE だけなら「（Type-A/C）」）・`difficulty`・`introLeadInSec`。ユニット曲は `members`、3人以上の曲は `center`・`centerType`。任意：`searchAliases`（ファンの呼び方）・`youtubeUrl`（MV 公開後。公式 MV でなければ `youtubeKind`）・音源の前なら `announcedOn`・`readiness`。
3. **ほかのデータ**：
   - センターの根拠 `js/data/centerSources.js`（センターを書いた曲は必須）
   - MV の台帳 `js/data/seichiMvLedger.js`（必須。MV が無ければ `mv: "none"`）
   - CD 図鑑 `js/data/cdBonus.js`（CD の作品なら必須。公式 DISCOGRAPHY の TYPE ごとの曲目を `songId` つきで写す）
   - 売上 `js/data/cdSales.js`（発売後、公表された数が出てから）
   - セトリ `js/data/setlists.js`（ライブで歌われ、確かめた過去の公演だけ。曲 ID つき）
   - 発売前の予告 `js/data/upcomingRelease.js`・年表 `js/data/anniversaryHistory.js` などは、必要なときだけ
   - 【v461】**公式動画図鑑** `js/data/officialVideos.js`：MV の本編は songs.js の `youtubeUrl` だけでよい（図鑑に同じ動画を書かない）。
     Dance Practice・FAN CAM・ライブ映像・メイキングなどが公開されたら、投稿したチャンネルが公式か・曲・公演・メンバーを題と説明で確かめてから足す
     （候補は `node scripts/candidates/official-video-candidates.mjs --youtube-file data/youtube-appearances.json` で出る。自動では足さない）。
     API で読んだ題・公開日・再生回数は写さない（30日の決まり）
   - 【v461】**MV メモリアル** `js/data/mvMilestones.js`：公式（＝LOVE 公式 X・レーベルの PR TIMES・公式サイト）が再生回数の節目を発表したら、出典の URL と発表の日を書く。達成の日は公式の文に書いてあるときだけ
4. **音源**（クイズに出すのに必須）：`assets/audio/local/<曲id>.mp3` に置き、`python dev/generate_audio_metadata.py` で `js/data/audioMetadata.js` を作り直す（手で書かない）。ここに載るまでは、どのクイズにも出ない（曲の一覧に「公式発表済み」の札が出るだけ）。
5. **歌詞・コール**（任意・あとからでよい）：歌詞のタイミングは `tools/lyrics-pipeline` で `assets/lyrics/local/<曲id>-timing.json` を作る。歌詞の重なりの手作業の除外が要るかは `node tools/lyrics-uniqueness/check-manual-fingerprints.mjs`。コールは本人が `dev/callEditor.html` で作る。
6. **点検**：`node tools/song-add/check-new-song.mjs <曲id> --local=<個人アーカイブ> --base=master` と `node tools/data-check/run.mjs` で「漏れ」0 件にする。
7. **アプリ全体で1回だけ**：
   - `js/data/songs.js` の `SONGS_DATA_VERSION` を1つ上げる（1台で対戦のコードの食い違いを防ぐ。上限 31）
   - 数の決め打ちがあるテストの期待値を新しい数に直す（理由をコメントに）：`tests/centerSheet.test.js`（1枚表の曲 83・行 23・シングル 21）・`tests/cdSales.test.js` と `tests/discographyAuto.test.js`（シングル 21）・`tests/cdBonus.test.js`（作品のカード 22）・`tests/onlineBattleQuizCatalog.test.js`（「今の署名＝古いアプリの署名」の期待値を「違う」に。`LEGACY_QUIZ_CATALOG_SIGNATURE` の値は変えない）
   - 関係するテスト（`songAddCheckV456`・`dataCheckV452`・`songDataConsistency`・`songReadiness`・上のテスト）を流す
8. **配布用データ**：`data-packs/<シングル名>/manifest.json`（`packKind: "incremental"`、`songIds` は新曲だけ）を作り、`cd dev && python generate_full_pack.py` → `python package_zip.py <シングル名>` と `python package_zip.py full`（詳しくは `data-packs/README.md`）。
   **先にアプリ（songs.js に新曲がある版）を公開してから配る**。古いアプリは「songs.js に登録されていない曲」として読み込みを断る。同じ曲の音源・歌詞は内容のハッシュで「新しい・同じ・入れ替え」を自動で決める。
9. **公開と実機**：CACHE_VERSION を上げて公開 → 実機で、曲の一覧・各モードの出題・歌詞クイズ・センター・CD 図鑑・質問AI（「〇〇のセンターは？」「〇〇はいつ発売？」）・配布用データの読み込みを確かめる。
   【v461】あわせて**公式動画図鑑**（曲から探す→新曲のページに MV が出る・投稿元・公開日）・**MV 台帳**（聖地巡礼の「MV の撮影地」の一覧に新曲がある）・**今日は何の日**（MV の公開日・発売日に新曲の行が出る。`node --input-type=module -e "import('./js/onThisDayData.js')"` が通る）への反映を確かめる。オンライン対戦は、相手も新しい版に更新するまで（音源を使うモード・歌詞クイズ対戦とも）始められない。

## 変えなくてよい所（自動で反映される）
- ゲームの全モードの出題（イントロ・ランダム再生・アウトロ・一瞬・タイムアタック・オリジナル問題・1台で対戦・オンライン対戦・パーティー）：songs.js と audioMetadata.js から
- 作品の枠（discography.js）・歴代センター・個人ページのユニット曲・質問AI・全体の検索・音声の答え：songs.js から
- バックアップ・引き継ぎ・統合：曲 ID だけを保存している（音源・歌詞はバックアップに入らない）
- sw.js：曲を足すだけなら一覧は変えない（新しい .js ファイルを作ったときだけ登録する）
