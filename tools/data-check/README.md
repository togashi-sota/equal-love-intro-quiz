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
