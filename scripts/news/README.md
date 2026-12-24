# ＝LOVE 最新情報の自動取得（本人用の説明）

公式サイト（https://equal-love.jp/）の NEWS の一覧から、**タイトル・発表日・カテゴリ・記事の URL だけ**を集めて、
アプリの「＝LOVE 最新情報」に出します。YouTube 出演図鑑の自動更新（scripts/youtube/）と同じ公開の仕組みに乗っていますが、手順は別です。

**新しい設定・キー・アカウントは要りません。**（公式サイトの公開のページを読むだけ。YouTube のキーも使いません）

---

## 全体の形
```
毎週月曜 3時（Apps Script の合図）・毎日 3時台（GitHub の定期実行。2026-11-09 から）・master への push
        ▼
GitHub Actions「Deploy to GitHub Pages」
  1. YouTube のデータを作る（前のまま・変えていない）
  2. ＝LOVE 最新情報のデータを作る（scripts/news/refresh-news.mjs）← 失敗しても 1 と公開は止めない
     - NEWS の一覧の1ページ目（新しい記事が続けば最大5ページ）と DISCOGRAPHY の1ページ目を読む。3秒ずつ空ける
     - 前に公開したデータ（公開中のサイトの data/official-news.json）から過去の分を引き継ぐ
     - data/official-news.json を作り、Pages にだけ載せる（git にはコミットしない）
  3. YouTube の取得に失敗して「公開しない」と決めたときでも、ニュースが新しく取れたら、
     YouTube は前のデータ（30日以内）のままでサイトを公開し直す（YouTube の API は呼ばない）
        ▼
アプリ「＝LOVE 最新情報」：最終取得の日時を出す。8日以上取れていなければ「更新が止まっています」
```
- ふだんの1回のアクセスは2回（NEWS の1ページ目・DISCOGRAPHY の1ページ目）。週に2〜3回
- 費用：無料（GitHub Actions は公開リポジトリなら無料。公式サイトの公開ページを読むだけ）

## 取るもの・取らないもの
| 取る | 取らない |
|---|---|
| 記事の ID・タイトル（一覧の表示のまま）・発表日・カテゴリ・公式の URL・取得した日時 | 本文・画像・サムネイル |
| 関連メンバー（タイトルに ＝LOVE のメンバーの姓名があるときだけ） | 名前が書いていないメンバーの推定 |
| 印：訂正・延期・中止・変更・終了（タイトルに書いてあるときだけ） | 本文を読んでの判断 |
| DISCOGRAPHY の作品名・種類・発売日（アプリの図鑑に無い作品を「確認待ち」に出すだけ） | 図鑑・個人ページのデータの自動の書き換え |

## 規約・負荷
- robots.txt（2026-11-03 確認）：`User-agent: *` だけで、禁止の場所は無い
- robots.txt（2026-12-04 再確認）：変わらず `User-agent: *` だけ。DISCOGRAPHY は一覧の1ページだけ（3秒空ける・20秒の時間切れ）。画像・音源・歌詞は取らない
- 【2026-12-04 第2段】確認待ちの作品の公式の作品ページ（discography/detail/N/）を1日に最大3ページ読み（7日は読み直さない・ライブ映像は読まない・同じ getHtml で3秒空ける）、TYPE と収録曲を公式の表記のまま候補の contents に付ける。読めないときは前のまま
- 【2026-12-04】DISCOGRAPHY の候補：CD・特典映像図鑑・discography.js・upcomingRelease.js の URL と songs.js の曲名にあるものは外す。確認状態 review: "auto"・details: "詳細未発表"。作品数が前の半分未満になったら前の候補を守る（DISCOGRAPHY_SUDDEN_DROP_RATIO）。CD 図鑑の作品一覧に「公式サイトで発表（詳細未発表）」として出す（js/autoReleaseSection.js）
- 公式サイトのページから利用規約・転載の決まりのページは見つからなかった。事実の情報（タイトル・日付）だけを、出典のリンク付きで出す
- 名乗る：User-Agent に「EqualLoveIntroQuiz-NewsCheck/1.0（個人のファンアプリ・アプリの URL）」
- 3秒空ける・20秒で打ち切る・やり直しは1回だけ・最大6回のアクセス

## X（旧 Twitter）は使わない
- X の API は 2026年2月から従量課金で、新しい無料枠が無い（読み取りも有料。カードの登録が要る）
- ログインせずに読む（スクレイピング）は X の規約で禁止 → どちらも採用しない

## 困ったとき
| 届いたもの | 意味 | すること |
|---|---|---|
| GitHub の Issue「＝LOVE 最新情報の自動取得：確認が必要です」の「取得に失敗」 | 公式サイトが落ちていた・形が変わった | 1回だけなら様子を見る（次の回で直れば OK）。続くなら、公式サイトの形が変わった可能性 → Claude に「scripts/news の一覧の読み方を直して」と頼む |
| 同じ Issue の「確認待ちの作品」 | 公式の DISCOGRAPHY に、アプリの CD・特典映像図鑑に無い作品がある | 作品のページで収録内容を確かめ、図鑑に足すか決める（足すのは手で。Claude に頼んでよい） |
| 同じ Issue の「見当たらなくなった記事」 | 公式の一覧から記事が消えた（削除・差し替え） | 公式サイトで確かめる。アプリでは消さずに「見当たらない」の印を付けて出している |
| 同じ Issue の「知らないカテゴリ」 | 公式の NEWS のカテゴリが増えた | アプリでは「その他」に入れている。必要なら js/officialNewsData.js のカテゴリに足す |
| 同じ Issue の「確認待ち：新しく見つけたもの」（v437） | 公式サイト・公式 YouTube から、図鑑にまだ無い作品・曲・ライブ・MV・お知らせ・更新漏れを見つけた | 公式で確かめ、図鑑に足すか決める。決めたら `data/review/decisions.json` に【 】の印と state を書く（下の「確認待ちの決め方」）。同じものは次の日から並ばない |
| Issue「＝LOVE 自動更新の状況：確認が必要です」（v437） | 公式サイト（NEWS・DISCOGRAPHY・SCHEDULE）か YouTube が数日取れていない／前の実行から50時間以上あいた | 表の「最後に取得できた日時」を見る。1日だけなら様子見。続くなら、その情報源の「困ったとき」へ。アプリは最後に取れたデータを出し続けている |
| 同じ Issue の「前に公開したデータが読めない（…）。今回は公開しない」（v448 ops2 の案。ワークフローに入れたあと） | 自分の公開サイト（GitHub Pages）の前のデータが、通信の失敗・5xx・壊れた JSON で読めなかった。「無い」と取り違えて作り直すと、公式の一覧の5ページ（50件）より古い記事が公開から落ちるので、その回は公開しなかった（サイトは前のまま） | 1回だけなら様子を見る（次の実行で読めれば、いつもどおり公開される）。続くなら GitHub Pages の障害（githubstatus.com）か、公開中の data/official-news.json が壊れていないかを見る |
| 同じ Issue の「前に公開したデータが 404（…）。最新情報は前から公開しているので初回とはみなさず…今回は公開しない」（v454 ops3） | 自分の公開サイトの data/official-news.json が、10秒あけた2回とも・入れ直しの時も 404 だった。最新情報は 2026-11-03 から公開しているので、404 は配信の障害か誤った公開とみなし、作り直さずにその回は公開しなかった（サイトは前のまま。アプリの更新〈push〉の公開も止まる） | 1回だけなら様子を見る（サイトが動いたまま最新情報だけが 404 で、最後の公開から48時間たつと、自動で作り直して公開が再開する＝猶予の期限。そのとき「作り直した」の知らせが出る）。急ぐときや続くときは、ブラウザで `https://togashi-sota.github.io/equal-love-intro-quiz/data/official-news.json` を開く。<br>・開ける → 配信の一時的な障害。次の実行で戻る。<br>・本当に無い（サイトを作り直した等）→ 古い記事はもう公開に無いので、作り直してよい：［Actions］→「Deploy to GitHub Pages」→［Run workflow］で「最新情報を作り直す（news_first_build）」に印を付けて実行（**その1回だけ効く**。v455 ops4 から。設定は何も残らない）。<br>・v454 のやり方（リポジトリの変数 `NEWS_FIRST_BUILD=allow`）は v455 から使わない。変数が残っていると「変数が残っています」の知らせが出るので、［Settings］→［Secrets and variables］→［Actions］→［Variables］から**変数を消す**（消し忘れても、もう作り直しには使われない＝古い記事は落ちない） |
| 同じ Issue の「前に公開したデータが読めないまま作り直した」「前に公開したデータが無かった」 | 前のデータ無しで作った（初回、または上の止める仕組みが入っていない時） | 古い記事が落ちた可能性。続けて起きるなら Claude に知らせる |
| アプリに「最新情報の更新が止まっています」 | 8日以上、取得できていない | GitHub の［Actions］で「Deploy to GitHub Pages」が動いているか見る。YouTube の更新も止まっていれば、合図（Apps Script）のトークンを確かめる（scripts/youtube/SETUP.md） |

- 手で動かす：GitHub の［Actions］→「Deploy to GitHub Pages」→［Run workflow］
- 手元で試す（ネットを使わない）：`node scripts/news/refresh-news.mjs --trigger push --from-html <保存した HTML のフォルダ>`

## 確認待ちの決め方と自動取得の索引（2026-12-04 v437）
- 毎日の公開で、`data/auto-feed.json`（自動取得の索引）を作って公開する（git には入れない）。作るのは `scripts/candidates/find-candidates.mjs`（公式サイト・YouTube へは行かない。すでに取ったデータと図鑑のデータを突き合わせるだけ）
  - 中身：図鑑にまだ無い作品・曲（音源の準備とは別。遊べるようにはしない）・ライブ・MV（撮影地は調査中）・公式のお知らせ（確認待ち）・図鑑の更新漏れ（開催予定のまま開催日を過ぎた 等）、情報源ごとの最後の成功の時刻
  - 質問AI・「アプリに最近追加された情報」・推しフォトスタジオの公演の選択が読む
- 確認待ちの決め方：`data/review/decisions.json` の decisions に1行足す（GitHub の画面で直してよい。間違えた行は使われないだけで、アプリは止まらない）
  ```json
  { "key": "news:12508", "state": "registered", "decidedOn": "2026-12-04", "note": "commercials.js に登録" }
  ```
  - registered：図鑑に登録した（アプリの自動の欄に出さない）／verified：公式で確かめた（図鑑には入れない）／on-hold：保留／rejected：誤検出（自動の欄にも出さない）
  - key は Issue の【 】の中をそのまま写す（例 news:12508・release:123・live:1a2b3c4d・mv:動画のID・check:live-past:live-xxx）
  - このファイルは公開サイトにも載るので、個人の情報・秘密は書かない
- 【2026-12-24 v463】確認待ちは「主要（ライブ・新曲・出演など）／その他／グッズ」に分けて数え、主要を先に並べる（グッズのお知らせは消さずに、一覧の Issue の一番下の畳んだ欄・毎日の知らせの1行と畳んだ欄・アプリの管理者の画面の閉じた欄に全部ある）
  - 分け方は `js/reviewCategory.js` の1か所（Issue・毎日の知らせ・実行の記録の Summary・アプリの管理者の画面が同じものを使う）。今ある項目（種類・お知らせの話題・点検の種類・お知らせの題）だけで決める
  - グッズと、ライブ・作品・出演などの話題を両方持つお知らせは主要。話題がグッズだけでも、題に公演の発表・中止・延期・チケットの言葉があれば主要。分からないものは「その他」（畳まない）
  - 候補探しの決まり（`scripts/candidates/candidatesCore.mjs` の CANDIDATE_RULES）や点検の種類を足したら、`js/reviewCategory.js` の表にも1行足す（足し忘れは tests/reviewCategoryV463.test.js が知らせる）
- 状況を確かめる：公開中の `data/auto-feed.json` の sources、［Actions］の実行の記録の Summary、アプリの「最近追加された情報」のいちばん下の「情報の確認」
- 公開せずに確かめる：［Actions］→［Deploy to GitHub Pages］→［Run workflow］で dry_run を on（取得・検査・索引・Issue まで動き、サイトは前のまま）
- 手元で試す：`node scripts/candidates/find-candidates.mjs --news-file <最新情報の JSON> --calendar-file <カレンダーの JSON> --youtube-file <YouTube の JSON> --previous-file <前の索引> --feed-out data/auto-feed.json`
