// 確認待ちの候補（scripts/candidates/candidatesCore.mjs）のテスト（2026-12-04新設）
import { buildReviewCandidates, collectRegisteredNewsNumbers, describeCandidatesForIssue, matchCandidateKinds, CANDIDATES_NOTE } from "../scripts/candidates/candidatesCore.mjs";
import { COMMERCIALS } from "../js/data/commercials.js";
import { MEMBER_ACTIVITIES } from "../js/data/memberActivities.js";
import { GROUP_ACTIVITIES } from "../js/data/groupActivities.js";
import { GOODS_ITEMS } from "../js/data/goods.js";
import { assertEqual } from "./test-utils.js";

async function fetchText(path) {
  const response = await fetch(path, { cache: "no-store" });
  return response.text();
}

export async function runReviewCandidatesTests() {
  // 言葉の決まり
  assertEqual(matchCandidateKinds("野口衣織 ＣＭ 出演決定", ["noguchi-iori"]), ["role"], "候補：メンバー名＋CM出演（全角・空白があっても）");
  assertEqual(matchCandidateKinds("ＣＭ出演決定", []), [], "候補：役目の言葉でも、メンバー名が無ければ拾わない");
  assertEqual(matchCandidateKinds("＝LOVE 全国ツアー開催決定", []), ["live"], "候補：ツアー＋開催決定");
  assertEqual(matchCandidateKinds("20thシングル発売決定", []), ["release"], "候補：シングル＋発売決定");
  assertEqual(matchCandidateKinds("新グッズ発売のお知らせ", []), ["goods"], "候補：グッズ＋発売");
  assertEqual(matchCandidateKinds("ライブのお知らせ", []), [], "候補：決定・開催の無いライブの話題は拾わない");
  // 【2026-12-04】セットリスト：自動で確定しない。公式の記事・告知の題にセットリスト・ライブレポートがあれば「確認待ち」の候補にするだけ
  assertEqual([matchCandidateKinds("＝LOVE 全国ツアー 東京公演 セットリスト公開", []), matchCandidateKinds("「＝LOVE 10th ANNIVERSARY」ライブレポート", []), matchCandidateKinds("LIVE REPORT 公開", [])], [["setlist"], ["setlist"], ["setlist"]], "候補：セットリスト・ライブレポートの記事は「セットリスト確認待ち」");
  const setlistIssue = describeCandidatesForIssue({ candidates: [{ isNew: true, publishedOn: "2026-12-04", kinds: ["setlist"], title: "東京公演 セットリスト", url: "https://equal-love.jp/news/detail/90020" }] });
  assertEqual(setlistIssue.includes("［セットリスト確認待ち］東京公演 セットリスト") && setlistIssue.includes("図鑑には入れていません"), true, "候補：Issue に「セットリスト確認待ち」として出す（確定しない）");

  // 登録済みのもの（AOKI＝news 12508）は外す
  const registered = collectRegisteredNewsNumbers([COMMERCIALS, MEMBER_ACTIVITIES, GROUP_ACTIVITIES]);
  assertEqual(registered.has("12508"), true, "候補：図鑑の出典に AOKI のお知らせ（12508）がある");
  const newsData = {
    fetchedAt: "2026-12-04T00:00:00Z",
    items: [
      { id: "news-12508", title: "「AOKIレディースフレッシャーズ」の新キャンペーンキャラクターに大谷映美里、大場花菜、音嶋莉沙、髙松瞳、野口衣織の就任が決定！", publishedOn: "2026-12-01", url: "https://equal-love.jp/news/detail/12508", memberIds: ["otani-emiri", "oba-hana"], fetchedAt: "2026-12-01T00:00:00Z" },
      { id: "news-90001", title: "野口衣織 ブランドモデル就任", publishedOn: "2026-12-03", url: "https://equal-love.jp/news/detail/90001", memberIds: ["noguchi-iori"], fetchedAt: "2026-12-04T00:00:00Z" },
      { id: "news-90002", title: "＝LOVE 全国ツアー開催決定", publishedOn: "2026-12-02", url: "https://equal-love.jp/news/detail/90002", memberIds: [], fetchedAt: "2026-12-02T00:00:00Z" },
      { id: "news-90003", title: "メンバー出演情報", publishedOn: "2026-12-02", url: "https://equal-love.jp/news/detail/90003", memberIds: ["oba-hana"], fetchedAt: "2026-12-04T00:00:00Z" },
      { id: "news-90004", title: "大場花菜 レギュラー番組開始", publishedOn: "2026-01-01", url: "https://equal-love.jp/news/detail/90004", memberIds: ["oba-hana"], fetchedAt: "2026-12-04T00:00:00Z" },
    ],
  };
  const result = buildReviewCandidates({ newsData, registeredNumbers: registered, today: "2026-12-04" });
  assertEqual(result.candidates.map((candidate) => candidate.newsId), ["news-90001", "news-90002"], "候補：登録済み（AOKI）・言葉の無いお知らせ・90日より前のお知らせは外し、新しい順");
  assertEqual(result.candidates.map((candidate) => [candidate.isNew, candidate.review]), [[true, "pending"], [false, "pending"]], "候補：今回初めて見つけたものだけ isNew。どれも確認待ち（pending）");
  assertEqual(result.note, CANDIDATES_NOTE, "候補：JSON に「確認待ちの候補・図鑑には入れていない」と書く");
  const issue = describeCandidatesForIssue(result);
  assertEqual(issue.includes("新しい候補 1件") && issue.includes("野口衣織 ブランドモデル就任") && !issue.includes("ツアー"), true, "候補：Issue には新しい候補だけを「新しい候補 N件」として載せる");
  assertEqual(describeCandidatesForIssue({ candidates: [] }), "", "候補：新しい候補が無ければ Issue に何も足さない");

  // 【2026-12-04】グッズ：公式ショップは読まず（利用規約 第13条）、公式の最新情報のグッズ発売の告知だけを候補にする。グッズ図鑑に登録済みのお知らせは外す
  const goodsRegistered = collectRegisteredNewsNumbers([GOODS_ITEMS]);
  assertEqual(goodsRegistered.has("357"), true, "候補：グッズ図鑑のお知らせ（newsUrl）も登録済みとして集める");
  const goodsResult = buildReviewCandidates({
    newsData: { fetchedAt: "2026-12-04T00:00:00Z", items: [
      { id: "news-357", title: "生写真セット 発売のお知らせ（グッズ）", publishedOn: "2026-12-01", url: "https://equal-love.jp/news/detail/357", memberIds: [], fetchedAt: "2026-12-04T00:00:00Z" },
      { id: "news-90010", title: "新グッズ発売のお知らせ", publishedOn: "2026-12-02", url: "https://equal-love.jp/news/detail/90010", memberIds: [], fetchedAt: "2026-12-04T00:00:00Z" },
    ] },
    registeredNumbers: goodsRegistered,
    today: "2026-12-04",
  });
  assertEqual(goodsResult.candidates.map((candidate) => [candidate.newsId, candidate.kinds]), [["news-90010", ["goods"]]], "候補：グッズ発売の告知を候補にし、図鑑に登録済みのお知らせは外す");
  const finder = await fetchText("./scripts/candidates/find-candidates.mjs");
  assertEqual(finder.includes("GOODS_ITEMS") && !/plusmember/.test(finder), true, "候補：グッズ図鑑を登録済みに入れ、公式ショップは読まない");

  // 【2026-12-04 第2版】初めての毎日の実行のあと、過去90日の実際の公式の題で直した決まり（拾いすぎ・拾い漏れ）
  const kindsOf = (title, memberIds = [], category = null) => matchCandidateKinds(title, memberIds, category);
  assertEqual([
    kindsOf("＝LOVE 諸橋沙夏 2nd Solo concert ～ Serenade For You ～ 配信チケット発売のお知らせ", [], "live-event"),
    kindsOf("＝LOVE映像商品 『＝LOVE STADIUM LIVE「Beyond \"KYUN\"♡」』 発売記念オンライン個別サイン会 開催決定！", [], "meet"),
    kindsOf("10月14日(水)発売 『＝LOVE 8周年ツアー「＝LOVE 8th ANNIVERSARY PREMIUM TOUR」FINAL in 横浜スタジアム』 店舗購入者特典決定！", [], "notice"),
    kindsOf("＝LOVE 9周年コンサート「＝LOVE 9th ANNIVERSARY PREMIUM CONCERT」ライブ会場にて、＝LOVE CD＆映像商品購入抽選会開催決定！", [], "notice"),
    kindsOf("【出演情報】TBS系「CDTVライブ！ライブ！クリスマス LOVE SONG Fes.」出演決定", [], "media"),
    kindsOf("【掲載情報】宝島社「sweet 12月号」※大谷映美里", ["otani-emiri"], "media"),
  ], [[], [], [], [], [], []], "候補 第2版：配信チケット・サイン会・映像の特典・会場の抽選会・テレビの音楽番組・雑誌の掲載は拾わない");
  assertEqual([
    kindsOf("＝LOVE STADIUM LIVE「Beyond \"KYUN\"♡」 映像商品発売決定！", [], "release"),
    kindsOf("＝LOVE STADIUM LIVE「Beyond \"KYUN\"♡」 映像商品アートワーク・収録内容公開！", [], "release"),
    kindsOf("＝LOVE 22nd Single「〇〇」発売決定！", [], "release"),
    kindsOf("＝LOVE DOME LIVE in NAGOYA「全ては＝LOVE」開催決定！！", [], "live-event"),
    kindsOf("＝LOVE 9周年コンサート「＝LOVE 9th ANNIVERSARY PREMIUM CONCERT」開催決定！", [], "live-event"),
    kindsOf("【出演情報】「TOKYO IDOL FESTIVAL 2027」出演決定！", [], "media"),
  ], [["video"], ["video"], ["release"], ["live"], ["live"], ["live"]], "候補 第2版：映像商品はライブ・CD と分けて「映像商品」。コンサート・フェスの出演決定はライブ");
  assertEqual([
    kindsOf("【出演情報】日本マクドナルド『ザクザクジューシーマック』のWebCMに佐々木舞香の出演が決定しました！", ["sasaki-maika"], "media"),
    kindsOf("【出演情報】TVアニメ『勇者パーティーにかわいい⼦がいたので、告⽩してみた。』第2期制作決定！ハピネス役として野口衣織が出演いたします！", ["noguchi-iori"], "media"),
    kindsOf("【出演情報】NHK「第77回NHK紅白歌合戦」に＝LOVEが初出場決定！！", [], "media"),
    kindsOf("生写真セット(21stcw「夏名残サマーチューン」)発売！", [], "goods"),
    kindsOf("＝LOVE Official Fan Light 発売決定‼", [], "goods"),
    kindsOf("生写真セット 発売", [], null),
  ], [["role"], ["role"], ["milestone"], ["goods"], ["goods"], ["goods"]], "候補 第2版：「CMに〇〇の出演が決定」「〇〇役として出演」・紅白の初出場・生写真・ファンライトを拾う");
  assertEqual(kindsOf("【出演情報】TBS系「ラヴィット！」※齋藤樹愛羅", ["saito-kiara"], "media"), [], "候補 第2版：ふだんのテレビ出演（役目の言葉なし）は拾わない（カレンダー・出演履歴だけ）");
  // 登録済み：項目の中のどこにある公式 NEWS の URL でも拾う（舞台と声の出演の links、ライブ履歴など）
  const deepRegistered = collectRegisteredNewsNumbers([[{ id: "a", links: [{ url: "https://equal-love.jp/news/detail/10845" }] }], [{ id: "b", sources: [{ label: "公式", href: "https://equal-love.jp/news/detail/777" }] }], { nested: { note: "出典 https://equal-love.jp/news/detail/888 ほか" } }]);
  assertEqual(["10845", "777", "888"].map((number) => deepRegistered.has(number)), [true, true, true], "候補 第2版：出典の持ち方が違うデータでも、公式 NEWS の番号を登録済みとして集める");
  const finderV2 = await fetchText("./scripts/candidates/find-candidates.mjs");
  assertEqual(["LIVE_EVENTS", "LIVE_VIDEO_PRODUCTS", "STAGE_PRODUCTIONS", "VOICE_APPEARANCES", "TV_APPEARANCE_RECORDS", "HISTORY_EVENTS", "DISCOGRAPHY"].every((name) => finderV2.includes(name)), true, "候補 第2版：ライブ履歴・映像商品・舞台と声・テレビ出演・年表・CD 図鑑に登録済みのお知らせも外す");
  const categoryResult = buildReviewCandidates({
    newsData: { fetchedAt: "2026-12-04T00:00:00Z", items: [{ id: "news-90030", title: "生写真セット(21stcw)発売！", category: "goods", publishedOn: "2026-12-02", url: "https://equal-love.jp/news/detail/90030", memberIds: [], fetchedAt: "2026-12-04T00:00:00Z" }] },
    today: "2026-12-04",
  });
  assertEqual(categoryResult.candidates.map((candidate) => [candidate.newsId, candidate.kinds, candidate.isNew]), [["news-90030", ["goods"], true]], "候補 第2版：公式サイトの分類（category）も使って候補にする");
  const videoIssue = describeCandidatesForIssue({ candidates: [{ isNew: true, publishedOn: "2026-12-04", kinds: ["video"], title: "映像商品発売決定", url: "https://equal-love.jp/news/detail/90031" }, { isNew: true, publishedOn: "2026-12-04", kinds: ["milestone"], title: "初出場決定", url: "https://equal-love.jp/news/detail/90032" }] });
  assertEqual(videoIssue.includes("［映像商品］映像商品発売決定") && videoIssue.includes("［大きな出来事（年表）］初出場決定"), true, "候補 第2版：Issue に新しい種類の名前（映像商品・大きな出来事）を出す");

  // 手順：外へアクセスしない・独立・失敗してもほかを止めない・図鑑のデータに書かない
  const script = await fetchText("./scripts/candidates/find-candidates.mjs");
  const core = await fetchText("./scripts/candidates/candidatesCore.mjs");
  // 【v437】読みに行くのは「前に公開した索引」（--previous-url で渡す自分の公開サイト）だけ。公式サイト・YouTube の URL は書かない
  const scriptWithoutPrevious = script.replace(/async function loadPreviousFeed\(\)[\s\S]*?\n}\n/, "");
  assertEqual([/fetch\(|https?:\/\/(?!equal-love\.jp\/news\/detail)/.test(scriptWithoutPrevious + core.replace(/https:\/\/equal-love\.jp\/news\/detail\/\d+/g, "")), /fetch(?:WithRetry)?\(previousUrl/.test(script), /https?:\/\//.test(script.replace(/https:\/\/equal-love\.jp\/news\/detail/g, ""))], [false, true, false], "候補の手順：公式サイト・YouTube へアクセスしない（fetch は前に公開した索引を読むときだけ）");
  assertEqual(/writeFile\([^)]*js\/data/.test(script), false, "候補の手順：図鑑のデータ（js/data）には書かない");
  const workflow = await fetchText("./.github/workflows/deploy-pages.yml");
  const start = workflow.indexOf("- name: 確認待ちの候補を探し、自動取得の索引を作る");
  const step = workflow.slice(start, workflow.indexOf("- name:", start + 10));
  assertEqual(step.includes("id: candidates") && step.includes("continue-on-error: true") && step.includes('--out "$RUNNER_TEMP/review-candidates.json"'), true, "ワークフロー：候補は独立した手順。失敗しても続ける。出力は公開しない場所");
  assertEqual(workflow.indexOf("id: news") < start && workflow.includes("steps.candidates.outputs.found == 'true'"), true, "ワークフロー：最新情報のあとに動き、新しい候補があれば最新情報の Issue で知らせる");
}
