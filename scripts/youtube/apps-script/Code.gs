/**
 * YouTube 出演図鑑の自動更新の「外からの合図」（Google Apps Script。2026-11-03）
 *
 * 本人の Google アカウントの Apps Script で、週1回、GitHub の公開の仕組み（workflow_dispatch）を動かす。
 * GitHub の定期実行（schedule）は、公開リポジトリで60日間動きが無いと止まる。
 * 【2026-12-25 v465 直し】前は「外からの合図（workflow_dispatch）には、その決まりが無い」と書いていたが、
 * 60日でこの workflow ごと無効になり、外からの合図も HTTP 422 で断られる、という開発者の報告がある（GitHub の文書には明記なし・本番では未確認）。
 * 安全側に「合図も止まることがある」と考える。422 はやり直さずにメールで知らせるので、届いたら GitHub の Actions で［Enable workflow］を押して戻す。
 * （この注記を直しただけで、動きは変えていない。Apps Script に貼ってあるものを貼り直す必要はない）
 *
 * 置くもの（scripts/youtube/SETUP.md の手順）：
 *  - スクリプト プロパティ GITHUB_TOKEN：fine-grained personal access token（このリポジトリだけ・Actions: Read and write だけ・期限なし）
 *    ※コードやチャットには書かない。Apps Script の［プロジェクトの設定］→［スクリプト プロパティ］に入れる
 *  - 時間主導型のトリガー：weeklyRefresh を毎週月曜 3〜4時（installWeeklyTrigger を1回実行すると作られる）
 *
 * 失敗したとき：Apps Script は、トリガーで動いた関数が失敗すると、本人にメールを送る（Google の仕組み）。
 * この関数は、次のときにわざと失敗して、メールで知らせる：
 *  - GitHub への合図が通らない（トークンの期限切れ・取り消し・権限の不足など）
 *  - 公開中のサイトの YouTube のデータが10日以上古い（前の週の更新が失敗した・止まっている）
 *  - 【2026-12-05 v438 候補】公開中の自動取得の索引（data/auto-feed.json）が3日以上古い・止まっている情報源がある・判断のファイルが壊れている
 *
 * 【v438 候補】毎日の合図にもできる（installDailyTrigger を1回実行：毎日 3〜4時）。
 *  GitHub の定期実行は数時間遅れることがある（実測：中央 6時間・最大 21時間・落ちた日もあった）ので、毎日の合図にすると朝の早い時間に更新がそろう。
 *  ワークフローの候補（v438）は、その日にもう更新できていれば遅れて来た定期実行を何もしないで終える（重ならない）。
 *  Apps Script の無料の範囲（URL の取得 1日 2万回・トリガーの合計 1日 90分）に対して、1日2回の取得・数秒なので十分小さい
 *
 * 【v444 候補（ops）】
 *  - 合図（workflow_dispatch）を先に送り、公開中のデータの確かめはそのあとにする。
 *    前は、確かめの読み取り（UrlFetchApp）が通信の一時的な失敗で例外になると、合図を送る前に止まり、その日の更新が無くなった。
 *  - 一時的な失敗（通信の失敗・429・5xx）だけ、最大2回やり直す（10秒→20秒。Retry-After が60秒より長ければあきらめる）。
 *    401・403・404・422（トークンの期限切れ・権限・名前の間違い）はやり直さずに知らせる。
 *  - トークンの期限の知らせ（任意）：スクリプト プロパティ GITHUB_TOKEN_EXPIRES_ON に期限の「日付だけ」（例 2027-12-01）を入れると、
 *    30日前・7日前・1日前・期限の後に、失敗のメールで知らせる。トークンの値そのものは読まない・書かない。入れなければ何もしない。
 */

var REPOSITORY = "togashi-sota/equal-love-intro-quiz";
var WORKFLOW_FILE = "deploy-pages.yml";
var DATA_URL = "https://togashi-sota.github.io/equal-love-intro-quiz/data/youtube-appearances.json";
var STALE_DAYS = 10;
// 【v438 候補】自動取得の索引（確認待ち・情報源の状況）
var FEED_URL = "https://togashi-sota.github.io/equal-love-intro-quiz/data/auto-feed.json";
var FEED_STALE_DAYS = 3;

function weeklyRefresh() {
  var problems = [];

  // 1. GitHub に「更新して」と合図する（【v444】確かめより先に。確かめの失敗で合図が送られない日を作らない）
  var token = PropertiesService.getScriptProperties().getProperty("GITHUB_TOKEN");
  if (!token) {
    problems.push("スクリプト プロパティに GITHUB_TOKEN がありません");
  } else {
    var result = fetchWithRetry_("https://api.github.com/repos/" + REPOSITORY + "/actions/workflows/" + WORKFLOW_FILE + "/dispatches", {
      method: "post",
      contentType: "application/json",
      headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
      payload: JSON.stringify({ ref: "master", inputs: { reason: "scheduled-dispatch" } }),
      muteHttpExceptions: true,
    });
    if (result.error) problems.push("GitHub への合図が通りませんでした（通信の失敗・" + result.attempts + "回試した：" + result.error + "）");
    else if (result.code === 401 || result.code === 403) problems.push("GitHub への合図が通りませんでした（HTTP " + result.code + "）。トークンの期限切れ・取り消し・権限の不足の可能性があります（やり直しても直らないので、やり直していません）");
    else if (result.code !== 204) problems.push("GitHub への合図が通りませんでした（HTTP " + result.code + "・" + result.attempts + "回試した）。トークンの期限・権限を確かめてください");
  }

  // 2. 前の更新が生きているか（公開中のデータの取得日）。読み取りの失敗も「知らせ」にするだけで、ほかを止めない
  try {
    var age = checkPublishedDataAgeDays_();
    if (age === null) problems.push("公開中のサイトに YouTube のデータがありません（期限切れで外されたか、まだ一度も作られていません）");
    else if (age >= STALE_DAYS) problems.push("公開中の YouTube のデータが " + Math.floor(age) + " 日前のままです（更新が失敗しているかもしれません）");
  } catch (error) {
    problems.push("公開中の YouTube のデータを確かめられませんでした（" + error + "）");
  }
  // 【v438 候補】自動取得の索引の古さと、毎日の手順が書いた状況（health）
  try {
    checkAutoFeed_().forEach(function (problem) { problems.push(problem); });
  } catch (error) {
    problems.push("公開中の自動取得の索引を確かめられませんでした（" + error + "）");
  }
  // 【v444】トークンの期限の知らせ（GITHUB_TOKEN_EXPIRES_ON があるときだけ）
  var expiry = checkTokenExpiry_();
  if (expiry) problems.push(expiry);

  if (problems.length) {
    // 失敗にすると、Apps Script が本人にメールで知らせる
    throw new Error("YouTube 出演図鑑の自動更新：" + problems.join(" ／ "));
  }
}

// 【v444】一時的な失敗（通信の失敗・429・5xx）だけ、最大2回やり直す。返り値：{ response, code, attempts, error }
function fetchWithRetry_(url, options) {
  var waits = [10000, 20000];
  var lastError = null;
  for (var attempt = 0; attempt <= waits.length; attempt++) {
    var response = null;
    try {
      response = UrlFetchApp.fetch(url, options);
    } catch (error) {
      lastError = String(error);
    }
    if (response) {
      var code = response.getResponseCode();
      var retryable = code === 429 || code === 408 || code >= 500;
      if (!retryable || attempt === waits.length) return { response: response, code: code, attempts: attempt + 1, error: null };
      var headers = response.getHeaders() || {};
      var after = Number(headers["Retry-After"] || headers["retry-after"]);
      if (after > 60) return { response: response, code: code, attempts: attempt + 1, error: null };
      Utilities.sleep(Math.max(waits[attempt], (after || 0) * 1000));
    } else if (attempt < waits.length) {
      Utilities.sleep(waits[attempt]);
    }
  }
  return { response: null, code: null, attempts: waits.length + 1, error: lastError };
}

// 【v444】トークンの期限（日付だけ。値は持たない）。30日前・7日前・1日前・期限の後に知らせる文。何も無ければ null
function checkTokenExpiry_() {
  var text = PropertiesService.getScriptProperties().getProperty("GITHUB_TOKEN_EXPIRES_ON");
  if (!text) return null;
  var match = String(text).trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return "スクリプト プロパティ GITHUB_TOKEN_EXPIRES_ON の形が違います（例 2027-12-01）";
  var today = Utilities.formatDate(new Date(), "Asia/Tokyo", "yyyy-MM-dd");
  var days = Math.round((Date.UTC(+match[1], +match[2] - 1, +match[3]) - Date.parse(today + "T00:00:00Z")) / (24 * 60 * 60 * 1000));
  if (days <= 0) return "GitHub のトークンの期限（" + text + "）を過ぎています。作り直してください（本番適用の手順書 v2 の 8 章）";
  if (days === 30 || days === 7 || days === 1) return "GitHub のトークンの期限まで あと " + days + " 日（" + text + "）。期限の前に作り直してください（本番適用の手順書 v2 の 8 章）。この知らせは合図の失敗ではありません（今日の合図は送れています）";
  return null;
}

function checkPublishedDataAgeDays_() {
  var response = fetchWithRetry_(DATA_URL + "?t=" + Date.now(), { muteHttpExceptions: true }).response;
  if (!response) throw new Error("公開中のサイトに繋がりませんでした");
  if (response.getResponseCode() !== 200) return null;
  try {
    var data = JSON.parse(response.getContentText());
    var fetched = Date.parse(data.fetchedAt);
    if (isNaN(fetched)) return null;
    return (Date.now() - fetched) / (24 * 60 * 60 * 1000);
  } catch (error) {
    return null;
  }
}

// 【v438 候補】公開中の索引を読み、古い・止まっている情報源がある・判断のファイルが壊れている、を知らせる文の一覧にする（無ければ空）
function checkAutoFeed_() {
  var response = fetchWithRetry_(FEED_URL + "?t=" + Date.now(), { muteHttpExceptions: true }).response;
  if (!response) return ["公開中の自動取得の索引に繋がりませんでした"];
  if (response.getResponseCode() === 404) return []; // まだ索引が無い（v437 より前の形）
  if (response.getResponseCode() !== 200) return ["公開中の自動取得の索引が読めません（HTTP " + response.getResponseCode() + "）"];
  try {
    var data = JSON.parse(response.getContentText());
    var problems = [];
    var generated = Date.parse(data.generatedAt);
    if (isNaN(generated)) problems.push("自動取得の索引に作った日時がありません");
    else if ((Date.now() - generated) / (24 * 60 * 60 * 1000) >= FEED_STALE_DAYS) problems.push("自動取得の索引が " + Math.floor((Date.now() - generated) / (24 * 60 * 60 * 1000)) + " 日前のままです（毎日の更新が止まっているかもしれません）");
    if (data.health && data.health.alerts && data.health.alerts.length) problems.push("毎日の更新の注意：" + data.health.alerts.slice(0, 3).join(" ／ "));
    return problems;
  } catch (error) {
    return ["公開中の自動取得の索引の形が読めません"];
  }
}

// 【v438 候補】1回だけ手で実行する：毎日 3〜4時（日本時間）に weeklyRefresh を動かすトリガーを作る（週1のトリガーは消して置きかえる）。
// 戻すときは installWeeklyTrigger を実行する
function installDailyTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (trigger) {
    if (trigger.getHandlerFunction() === "weeklyRefresh") ScriptApp.deleteTrigger(trigger);
  });
  ScriptApp.newTrigger("weeklyRefresh").timeBased().everyDays(1).atHour(3).inTimezone("Asia/Tokyo").create();
}

// 1回だけ手で実行する：毎週月曜 3〜4時（日本時間）に weeklyRefresh を動かすトリガーを作る（前のものは消してから作る）
function installWeeklyTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (trigger) {
    if (trigger.getHandlerFunction() === "weeklyRefresh") ScriptApp.deleteTrigger(trigger);
  });
  ScriptApp.newTrigger("weeklyRefresh").timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(3).inTimezone("Asia/Tokyo").create();
}
