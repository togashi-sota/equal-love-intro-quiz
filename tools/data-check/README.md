# tools/data-check（＝LOVE の情報の点検・2026-12-15 v452 data）

アプリの情報（js/data）の「ファイルどうし・画面どうしの食い違い」と「追加したときの書き漏れ」を、ローカルで見つける道具。npm の部品は使わない。データは読むだけで、書き換えない。

## 使い方（リポジトリの一番上で）
| コマンド | すること |
|---|---|
| `node tools/data-check/run.mjs` | 全部の点検。error があれば終了コード 1 |
| `node tools/data-check/run.mjs --warn` | 人の目で確かめる所（warn）も出す |
| `node tools/data-check/run.mjs --qa` | 質問AIの答えも、データ・個人ページ・歴代センターと同じか確かめる（約 280 問・20秒ほど） |
| `node tools/data-check/run.mjs --today=2026-12-15` | 「今日」を決めて流す（開催済み・予定の確かめ） |
| `node tools/data-check/run.mjs --json` | 結果を JSON で |

tests.html の `tests/dataCheckV452.test.js` も同じ点検（checks.mjs）を使う（error が 1 件でもあれば落ちる）。

## 何を確かめるか（checks.mjs）
- 曲：必須の項目・曲 ID の重なり・作品（discography.js）・音源の情報（audioMetadata.js）・MV の台帳（seichiMvLedger.js）・歌唱メンバーの名前・同じ作品の発売日・シングルの表題曲（両A面は作品名に両方の曲名があるとき）
- CD 図鑑（cdBonus.js）：曲 ID・発売日・どの TYPE にも入っていない曲・「収録（Type-〇）」の書き漏れ／食い違い・楽曲一覧の曲なのに曲 ID が無い曲目
- センター：未設定（ソロ曲・2人の曲・特別収録曲のほか）・根拠（centerSources.js）・センターが歌唱メンバーにいるか・centerType と人数・歴代センターに出るか・個人ページの2つの数え方（memberUtils と centerChart）が同じ数と初センターになるか
- メンバー：誕生日・加入日・卒業日の形・現役と卒業の状態・加入前／卒業後の曲（例外は KNOWN_EXCEPTIONS に理由つき）・休止と参加の例外の参照・紹介文と呼び名の辞書
- ライブ履歴：日付・会場の日・「開催済み」なのに未来・「予定」のまま終わった公演（warn）
- セトリ：ライブ・ソロ公演の活動とのつながり・未来の公演のセトリ・曲順の重なり・曲 ID・楽曲一覧の曲なのに曲 ID が無い行・カバー／未収録の印（warn）・同じ日の2公演を dayLabel（DAY・昼夜）で区別できるか・映像の公演
- ほかの参照：テレビ・CM・個人の活動・聖地の登場・MV の台帳・CD 図鑑の songId／memberId／liveId
- 聖地：js/seichiSchema.js の検証・写真の権利の項目（作者・ライセンス・出典。パブリックドメインは URL なしを認める）・作り直し忘れ（全体検索の索引・ホームの数・質問AIの聖地の表）
- カレンダー：ライブ履歴が出典にしている公式 SCHEDULE の予定が、カレンダーの写しで同じ期間にあるか

## 直し方の目安
- error の文に、直す先のファイル（または動かし直す道具）を書いている。
- 本当の例外（公式で確かめた特別な事情）だけ、checks.mjs の KNOWN_EXCEPTIONS に理由と出典を書いて足す。数字を合わせるために例外を足さない。

## 反映先の対応表と反映漏れの点検（2026-12-23 v461 auto10）
| コマンド | すること |
|---|---|
| `node tools/data-check/propagation.mjs` | 反映漏れの点検（error があれば終了コード 1。warn＝人が確かめる候補、info＝参考の数） |
| `node tools/data-check/propagation.mjs --map` | 対応表（公式情報 → 入れる先のファイル → 反映される機能）を Markdown で出す |
| `node tools/data-check/propagation.mjs --calendar=<公開中の official-schedule.json>` | 新しいカレンダーで音楽番組の追加漏れを見る（省略時は data/calendar の土台） |

- 対応表は `propagationMap.mjs`。「反映される機能」は手で書くだけでなく、機能の入り口のファイルから import をたどって、本当に入れる先のファイルを読んでいるかを確かめる（`tests/propagationV461.test.js`。読まなくなったら落ちる）。
- 点検の中身は `propagationChecks.mjs`：放送日を過ぎた音楽番組の回の追加漏れ・図鑑に書いた NEWS を毎日の候補探しが登録済みと数えない所・registered と書いたのに図鑑に無い判断・公式動画図鑑の公演とライブ履歴のつながり・開催済みでセトリも映像も無い公演・ライブ映像の節目の動画。
- 毎日の候補探しが「登録済み」と数えるデータの並び（`DAILY_REGISTERED_SOURCES`）は scripts/candidates/find-candidates.mjs と同じにしておく。

## 公開前のデータ点検（2026-12-24 v463 audit11）
公開の前（GitHub Actions の Deploy to GitHub Pages の手順「公開前のデータを点検する」・id: audit）に、git の中のデータを点検する。
**重大な食い違いだけ公開を止め**、それ以外は Summary に知らせるだけ。外のサイトへは行かない・データは1つも書き換えない。
【2026-12-25 v465 audit12】**点検できていない日（点検の道具が落ちた・時間切れ・Node が無い・出力が欠けた）も公開を止める**（v463 は止めなかった）。
結果は3つに分けて出す（出力 `status`・Summary の見出し・Issue の題）：

| 分け方 | status | 公開 | Summary の見出し | Issue |
|---|---|---|---|---|
| 重大なデータの食い違い | `block` | 止める | 「重大なデータの食い違い（公開を止める理由・N件）」 | 「公開前のデータ点検：公開を止めました」 |
| 点検できていない（道具の失敗） | `incomplete` | 止める（サイトは前のまま。定期の実行で自動でやり直す） | 「点検できていない部分（道具の失敗・N件。データの食い違いではない）」 | 「公開前のデータ点検：点検できなかったので公開を止めました」 |
| 軽い警告だけ | `warn` | 止めない | 「軽い警告：知らせるだけ（公開は止めない・N件）」 | 書かない |
| 問題なし | `ok` | 止めない | — | 開いていれば「回復しました」で閉じる |

- 例外は、手動の実行（Run workflow）で `audit_override`（「公開前のデータ点検で止めずに公開する」）に印を付けた1回だけ（push・定期の実行・外からの合図では効かない）。
- 「公開するかを決める」は `AUDIT_BLOCK` が `"false"` のときだけ止めていないと読む（空・おかしな値も止める側）。順番（dry_run → 点検 → 最新情報 → カレンダー → YouTube）は v463 のまま。
- YouTube のデータの期限の守り（ytexpiry）：重大なデータの食い違いの日は強制しない（v463 のまま）。点検できていない日は、公開中の YouTube のデータが取得から27日以上のときの自動の強制だけ許す（点検していない版が出ることを Summary と YouTube の Issue に書く）。手動の remove_youtube_data は audit_override も要る。
  → **【2026-12-26 v466 wf13】点検が止めている日（重大な食い違い・点検できていない）は、この回の版を出さない**。最後に正常に公開した版の控え（成果物 `pages-safe-copy`）から YouTube のデータだけを外した版を作って公開する。作れなければ公開せず、YouTube の Issue に「手動の対応が要ります（期限まであと N 日）」（scripts/youtube/SETUP.md の 6-0）。

| コマンド | すること |
|---|---|
| `node scripts/checks/pre-publish-audit.mjs` | 手元で公開前の点検を流す（止める理由・知らせるだけ・参考の件数。止める理由があっても終了コードは 0） |
| `node scripts/checks/pre-publish-audit.mjs --today=2029-12-24` | 「今日」を決めて流す（日がたつだけで止める理由が増えないかを確かめる） |
| `node scripts/checks/pre-publish-audit-selftest.mjs` | 点検そのものの自己点検（一時フォルダの写しを壊して、止める／止めない／道具が落ちたら「点検できていない」で止める・印のときだけ止めない／ワークフローの手順の時間切れ・出力が半分・Node が無い、を確かめる。1〜2分） |

- 足した点検は `auditChecks.mjs`：公式動画図鑑（動画 ID の形・重なり・曲／メンバー／公演の参照・Topic と MV の食い違い・ライブ映像の公演の日）・MV メモリアル（曲・節目・発表の日・重なり・公式 MV か）・今日は何の日（アプリと同じ関数で出来事を作り、行き先があるか）・雑誌／テレビ／ラジオ／CM の同じ回の重なり・js/data 全体の id の重なり・参照・あり得ない日付・リンクの形。
- 重さの決まりは `scripts/checks/prePublishAuditCore.mjs` の1か所（`gateOf`）：
  - 止める（block）：データのファイルが読めない・ID の重なり・参照先が無い・あり得ない日付・開けないリンク・作り直し忘れの索引・checks.mjs と propagationChecks.mjs の error。
  - 知らせるだけ（warn）：checks.mjs の書き漏れ・途中の状態（`kind: "incomplete"`。音源の前の新曲など）・warn・新曲の反映の漏れ・反映先の対応表・人の判断のファイル（decisions.json）が壊れた。
  - 点検できていない（incomplete）：点検の道具が途中で終わった・読めない。v465 から**止める**（Summary の「点検できていない部分」と Issue「公開前のデータ点検：点検できなかったので公開を止めました」で知らせる。v463 の題「点検の道具が途中で終わりました」の Issue は、開いていれば新しい題へ移したと書いて閉じる）。
- 【2026-12-26 v466 wf13】**架空のデータ**（`fakeDataChecks.mjs`。何も import しない1つのファイル。`auditChecks.mjs` から呼ぶ・area は `fake`）：撮影・試験で使った架空のデータが本番に混ざらないか。
  - 止める（block）：MV メモリアルの出典の種類が `test`・`fake` など／文に「テスト用・架空・ダミー・撮影用…」の印／出典の宛先が架空（`example.com`・`.invalid`・`.test`・`localhost` など）・js/data 全体の架空の宛先・js/data に再生回数などの YouTube の統計（`viewCount` など）／撮影用らしい名前のファイル（`fake_stats.json` など）と YouTube API のデータのファイルが git に入っている（git が読めないときは入っているとみなす）。
  - 知らせるだけ（warn）：MV メモリアルの出典の種類が決めた3つ（`official-x`・`label-press`・`official-site`）でない（新しい本物の種類かもしれない）／撮影用・API のデータのファイルが手元にだけある（git に入っていない）。
  - **なぜ block か**：git の中のデータは、そのまま本番のアプリが出す（無いお祝い・作った数を本物のように見せる＝はっきり間違った情報）。直すのは人（自動では消さない）。
  - **公開の直前に作るファイル**（再生回数・出演図鑑・索引）は止めずに、そのファイル・その項目だけを外す（`checkPublishedApiData`。scripts/youtube/expiry-guard.mjs と safe-copy.mjs が使う）：本物の取得の印（`source`）が無い・撮影用の印・アプリが知らない動画 ID・未来や読めない日時。全体を止めると、最新情報・カレンダーの更新まで止まるため。外したら YouTube の Issue に数と動画 ID だけを書く。
  - YouTube の動画の題は見ない（本物の題に「テスト」などの言葉が入ることがあるので、本物を外さないため）。groupActivities.js の番組の説明の「架空」のような本物の文も、MV メモリアル以外では見ない。
  - 撮影で架空のデータが要るときは、ブラウザの route で返すだけ（js/data・data/ に書かない）。手元に置いたら、撮り終えてすぐ消す。
- checks.mjs に error を足すときは、「アプリが壊れる・はっきり間違った情報を出す」なら `err()`、書き漏れ・途中の状態なら `gap()`（kind incomplete）を使う。日がたつだけで error になる点検は入れない。
- 止めたときにすることは、Issue「公開前のデータ点検：公開を止めました」の「すること」に書いてある（直す → 手元でこの点検を流す → push。本当の例外だけ KNOWN_EXCEPTIONS に。点検のまちがいで急ぐときは、手動の実行で audit_override に印を付けると、その1回だけ止めずに公開する）。
