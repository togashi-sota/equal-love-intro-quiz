# YouTube 出演図鑑の自動更新：最初の設定（本人用）

一度だけ設定すれば、あとは毎週自動で YouTube のデータが取り直され、規約（取得から30日まで）どおりに公開されます。
**キーやトークンは、このチャットや Claude・ChatGPT には貼らないでください。** 下の画面に直接入れます。

所要時間の目安：20〜30分（パソコンのブラウザで。コマンドの入力は要りません）

---

## 全体の形（なにが自動か）
```
毎週月曜 3時（日本時間）  Google Apps Script（本人の Google アカウント）
        │  GitHub に「今週の更新をして」と合図（workflow_dispatch）
        ▼
GitHub Actions（このリポジトリ）
        │  YouTube API で動画を取り直す → 出演を判定 → 検査
        │  → data/youtube-appearances.json を作り、Pages にだけ載せる（git にはコミットしない）
        ▼
アプリ（GitHub Pages）  取得から30日を過ぎたデータは表示しない
```
- 失敗したら：GitHub に Issue が自動でできる（メールが届く）。前の週の更新が止まっていたら、Apps Script からもメールが届く
- 毎日：GitHub の定期実行（毎日 3時台。2026-11-09 から）も動く（リポジトリを60日更新しないと、定期実行は止まる。2026-12-25 直し：60日で workflow ごと無効になり、外からの合図も HTTP 422 で断られる、という開発者の報告がある〈GitHub の文書には明記なし・未確認〉。そのときは Apps Script のメールが届くので、GitHub の Actions で［Enable workflow］を押して戻す）

---

## 1. GitHub に YouTube の API キーを登録する
1. https://github.com/togashi-sota/equal-love-intro-quiz を開く
2. 上の［Settings］→ 左の［Secrets and variables］→［Actions］
3. ［New repository secret］
4. Name に `YOUTUBE_API_KEY`、Secret に API キー（パソコンの `C:\EqualLove-tools\youtube_api_key.txt` の1行目）を貼る →［Add secret］
   - 一度保存すると、GitHub の画面でも中身は見えません（ログでも伏せ字になります）

## 2. GitHub の「合図用のトークン」を作る（期限なし・このリポジトリだけ・最小の権限）
1. GitHub の右上の自分のアイコン →［Settings］→ 左の一番下［Developer settings］
2. ［Personal access tokens］→［Fine-grained tokens］→［Generate new token］
3. 次のように選ぶ
   - Token name：`youtube-weekly-dispatch`
   - Expiration：**No expiration**（期限なし）
   - Repository access：**Only select repositories** → `equal-love-intro-quiz`
   - Permissions →［Repository permissions］→ **Actions：Read and write** だけ（Metadata：Read-only は自動で付く。ほかは触らない）
4. ［Generate token］→ 表示された文字列をコピー（この画面を閉じると二度と見られません。次の 3 ですぐ使う）
   - このトークンでできるのは「このリポジトリの Actions を動かす・止める」ことだけです。コードの書き換え・公開の設定はできません

## 3. Google Apps Script に「毎週の合図」を置く
1. https://script.google.com を開く（API キーを作ったのと同じ Google アカウント）→［新しいプロジェクト］
2. 名前を `EqualLove YouTube 週1の合図` にする
3. 最初からある中身を消して、リポジトリの `scripts/youtube/apps-script/Code.gs` の中身を全部貼る → 保存（Ctrl＋S）
4. 左の歯車［プロジェクトの設定］→ 一番下の［スクリプト プロパティを追加］
   - プロパティ：`GITHUB_TOKEN`、値：2 でコピーしたトークン →［スクリプト プロパティを保存］
5. 左の［エディタ］に戻る → 上の関数の選択で `installWeeklyTrigger` を選ぶ →［実行］
   - 初回は「承認が必要です」と出るので、自分のアカウントを選び、［許可］（外部への接続：GitHub と、公開中のアプリのデータの確認に使います）
6. 左の時計［トリガー］に `weeklyRefresh`（週ごと・月曜・午前3時〜4時）が1つあれば完了

### 3-2.【2026-12-05 v438 候補】毎日の合図にする・索引の見張りを足す（本人が決めてから）
- Apps Script の中身を新しい `Code.gs` に貼り直す（`GITHUB_TOKEN` のプロパティはそのまま）→ 関数の選択で `installDailyTrigger` →［実行］
- ［トリガー］に `weeklyRefresh`（日付ベース・毎日・午前3時〜4時）が1つあれば完了。週1に戻すときは `installWeeklyTrigger` を実行
- 足した見張り：公開中の `data/auto-feed.json` が3日以上古い／毎日の手順の注意（health）がある → いつものメールで知らせる
- ワークフローの候補（v438）を入れる前に毎日にしても害は無い（その日の定期実行と2回動くだけ。YouTube は1回約86ユニットで上限の1%未満）

## 4. 動き始めたかを確かめる（公開の仕組みが有効になったあと）
- 統合の担当が `.github/workflows/deploy-pages.yml` を新しい形に置き換えて公開したら、1回だけ：
  - Apps Script のエディタで `weeklyRefresh` を選んで［実行］→ エラーが出なければ OK
  - GitHub の［Actions］に「Deploy to GitHub Pages」が動いた記録が1つ増え、緑のチェックになれば成功
- アプリの YouTube 出演の画面の一番下に「○年○月○日に…調べ」と、その日の日付が出れば成功

## 5. 通知を受け取れるようにする（最初に1回確かめる）
- GitHub：右上のアイコン →［Settings］→［Notifications］で、「Watching」の Issues の通知がメールで届く設定になっているか
- リポジトリの上の［Watch］が「All Activity」か「Participating and @mentions」以外（Issues を含む）になっているか

## 6.【2026-12-24 v463】YouTube のデータの期限（取得から30日を超えて残さない）
YouTube API Services の開発者ポリシー（III.E.4）で、API から取ったデータ（題・公開日・再生回数など）は、取得から30日を超えて残さない決まりです。
- 公開物（Pages）：前に取ったデータを使い回すのは **取得から27日未満** まで（実行の抜け・遅れの余裕3日）。数字の置き場所は `js/youtubeAppearanceData.js` の `YOUTUBE_DATA_REUSE_DAYS`
- 自動の守り：毎回の実行の手順「YouTube のデータの期限の守り」が、公開中の出演図鑑・再生回数・索引の MV の項目の古さを見ます。
  27日以上のものがあれば、その回が「公開しない回」でも、外して公開します（新しい数字・題は作りません。外すだけ）
- 外せない回（最新情報・カレンダーの前のデータが読めない、公開前の点検が重大なデータの食い違いで止めた）は、Issue「YouTube 出演図鑑の自動更新：確認が必要です」に「止めた理由」と「すること」が書かれます
- 【2026-12-25 v465】公開前の点検が「点検できていない」（道具の失敗）だけで止めた回は、27日以上のときの自動の外した公開だけは行います
  （YouTube の決まりを先に守る。点検していない版が公開されることを Summary と上の Issue に書きます）。手動の remove_youtube_data だけの回は、audit_override にも印が要ります
- 利用者の端末：アプリが開かれたとき（Service Worker が動いたとき）に、取得から30日以上の写しを返さず消します。
  **アプリを開かない端末の写しは消せません**（Service Worker は開かれたときにしか動かないため）。その写しも、開いたときに使われずに消えます

### 6-1. 手で YouTube のデータを外して公開する
1. GitHub の［Actions］→ 左の「Deploy to GitHub Pages」→ 右の［Run workflow］
2. 「YouTube のデータを全部外して公開する（…）」（`remove_youtube_data`）に印を付ける（「確かめるだけ」〈dry_run〉には印を付けない）→［Run workflow］
3. 出演図鑑・再生回数のファイルを外し、索引の MV の項目を抜いて公開します（最新情報・カレンダー・索引のほかの項目は残ります）
   - 最新情報・カレンダーの前のデータが読めない日は、記事・予定を失わないために **公開しません**（Issue で知らせます）。直ってからもう一度動かす
   - 1回だけの指示です。次の定期実行でまた取り直して載せます。ずっと外したいときは、先に Secret の `YOUTUBE_API_KEY` を消してから 1〜2 を行う
     （キーが無いと取得に失敗し、前のデータも無いので「データを外して公開」が続きます。再生回数も前の数字が無いので出ません）

### 6-2. 最後の手段：サイトの公開を止める（アプリ全体が見られなくなります）
- 自動の外しも手での外しも通らないまま、取得から30日に近づいたとき（本人の判断）
- ［Settings］→［Pages］→ 公開中のサイトの欄のメニュー（…）→［Unpublish site］。止める前に［Actions］→「Deploy to GitHub Pages」→（…）→［Disable workflow］で自動の公開も止める
  （画面の名前は GitHub の変更で変わることがあります。2026-12-24 時点では本人の画面で確かめていません）
- 戻すとき：［Enable workflow］→［Run workflow］

### 6-3. 止まっていないかの気づき方
- GitHub の Issue「YouTube 出演図鑑の自動更新：確認が必要です」（メールが届く。5 の設定）
- 実行が失敗したときの GitHub のメール（［Settings］→［Notifications］→［Actions］の「Failed workflows only」）
- Apps Script のメール（公開中の `data/auto-feed.json` が3日以上古い、など。3-2）
- 合図のトークンの期限の確かめ方（**値は見ない・Regenerate を押さない**）：GitHub の［Settings］→［Developer settings］→［Personal access tokens］→［Fine-grained tokens］の一覧で、`youtube-weekly-dispatch` の横の「Expires …」または「No expiration」を見るだけ
- Apps Script：［トリガー］と［実行数］の画面で、`weeklyRefresh` の最後の実行が「完了」か（失敗なら赤）

### 6-4. このしくみでも消せないもの
- 検索エンジン・Web のアーカイブ（Wayback Machine など）が自分で取った写し（こちらからは消せません。消す申し出は各サービスの窓口）
- 開かれない端末の Service Worker の写し・ブラウザの HTTP キャッシュ（v463 から読み込みは no-store。前の版で残った分は、ブラウザが自分で消すまで残ることがある）
- 過去の Issue・コメントと、その編集の履歴（v462 までは MV の公開日が書かれていたものがある。直す・消すかは本人の判断）
- Actions の実行の記録（件数・動画 ID・アプリの中の名前だけ。題・再生回数は書いていない）

---

## 困ったとき
| 届いたもの | 意味 | すること |
|---|---|---|
| GitHub の Issue「YouTube 出演図鑑の自動更新：確認が必要です」 | 取得・検査に失敗した／説明欄の出演者の表記が前と変わった動画がある | 本文の「結果」を読む。キーの問題なら 1 をやり直す。表記の変化なら、動画を見て `js/data/youtubeVerifiedJudgments.js` に書く（Claude に頼んでよい。キーは渡さない） |
| Apps Script のメール「Your script has recently failed…」 | GitHub への合図が通らない／前の週の更新が止まっている | メールの中の理由を読む。「HTTP 401／403」ならトークンが消えた・権限が足りない → 2 と 3-4 をやり直す |
| アプリに「YouTube の情報の更新が止まっています」 | 30日以上、更新できていない | 上の2つの通知を確かめる。GitHub の［Actions］→「Deploy to GitHub Pages」→［Run workflow］で手でも動かせる |
| Issue に「YouTube のデータの期限（取得から30日を超えて残さない決まり）」の節 | 取得が27日以上止まり、外して公開した／外したいが公開できなかった | 本文の「止めた理由」と「すること」を読む。直らないまま30日に近づいたら 6-2 |
| MV・公式動画図鑑に「自動の取得が止まっているため、最新の数ではありません」 | 再生回数を3日以上取り直せていない（30日を過ぎると数字を出さない） | ［Actions］の実行のまとめ（Summary）の「MV・公式動画図鑑の再生回数：…」の行を見る。「取得に失敗」が続くならキー・割り当て（Quota）を確かめる（2026-12-23 v461 で追加。キーは出演図鑑と同じ `YOUTUBE_API_KEY`） |

## キーが漏れたかもしれないとき
- Google Cloud Console →［API とサービス］→［認証情報］→ そのキーを削除 → 新しいキーを作る（API の制限：YouTube Data API v3 だけ）→ 1 で Secret を上書き
- トークンなら GitHub の［Fine-grained tokens］で削除 → 2・3-4 をやり直す
