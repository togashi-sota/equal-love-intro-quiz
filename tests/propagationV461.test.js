// 【v461 auto10 新設】公式情報の「反映先の対応表」・反映漏れの点検・更新失敗の守り・確認待ちの Issue の書き方（2026-12-23）。
//   1. 対応表（tools/data-check/propagationMap.mjs）：書いた「反映されるはずの機能」が、本当に入れる先のファイルを import でたどって読んでいる
//   2. 反映漏れの点検（tools/data-check/propagationChecks.mjs）：今のデータで error 0 件・見本の直し忘れを見つける
//   3. 判断のファイル（data/review/decisions.json）が壊れた日は、索引を作らない（scripts/candidates/decisionsFile.mjs）
//   4. 確認待ちの Issue に「反映先」と「判断の行」が付く（scripts/candidates/reviewHints.mjs）。YouTube の題は書かない
// データは読むだけ。Firebase・端末の保存場所・外の通信には触れない（同じサイトのファイルを fetch で読むだけ）。
import {
  PROPAGATION_FEATURES,
  PROPAGATION_KINDS,
  buildPropagationReport,
  collectReachable,
  describePropagationMarkdown,
  describeReflectTargets,
  parseImports,
  propagationKindForQueueItem,
  resolveRelative,
} from "../tools/data-check/propagationMap.mjs";
import { runPropagationChecks, DAILY_REGISTERED_SOURCES } from "../tools/data-check/propagationChecks.mjs";
import { assessDecisionsText, describeBrokenDecisions } from "../scripts/candidates/decisionsFile.mjs";
import { reviewHintLines, decisionLineForIssue } from "../scripts/candidates/reviewHints.mjs";
import { describeQueueList, describeDailyNotice } from "../scripts/candidates/reviewQueueCore.mjs";
import { suggestDataFile } from "../scripts/candidates/candidatesCore.mjs";
import { TV_APPEARANCE_RECORDS } from "../js/data/tvAppearances.js";
import { assertEqual } from "./test-utils.js";

const readText = async (file) => {
  const response = await fetch(`./${file}`, { cache: "no-store" });
  return response.ok ? await response.text() : null;
};

export async function runPropagationV461Tests() {
  // ---- 1. import のたどり方（部品） ----
  assertEqual([resolveRelative("js/a/b.js", "../c.js"), resolveRelative("js/a.js", "./data/x.js"), resolveRelative("js/a.js", "https://x/y.js"), resolveRelative("js/a.js", "fs")], ["js/c.js", "js/data/x.js", null, null], "対応表：相対の import だけをたどる（部品名・URL はたどらない）");
  const sample = 'import { A } from "./data/a.js";\nexport { B } from "../b.js";\nimport "./side.js";\nconst c = await import("./lazy.js");\n// import { X } from "./comment.js";\n/* import "./block.js" */\nconst d = import(`./${name}.js`);';
  assertEqual(parseImports("js/x.js", sample).sort(), ["b.js", "js/data/a.js", "js/lazy.js", "js/side.js"].sort(), "対応表：static・export from・副作用・import() を読み、コメントと組み立ての import は数えない");
  const fake = { "js/e.js": 'import "./m.js";', "js/m.js": 'import "./data/d.js"; import "./e.js";', "js/data/d.js": "export const D = 1;" };
  const fakeReach = await collectReachable(["js/e.js", "js/none.js"], async (file) => fake[file] ?? null);
  assertEqual([[...fakeReach.reachable].sort(), fakeReach.missing], [["js/data/d.js", "js/e.js", "js/m.js", "js/none.js"], ["js/none.js"]], "対応表：輪になった import でも止まる・無いファイルは missing に");

  // ---- 1. 本物のコードで：出るはずの機能が、本当に入れる先のファイルを読む ----
  const report = await buildPropagationReport(readText);
  assertEqual(report.missingEntries, [], "対応表：機能の入り口のファイルが全部ある");
  assertEqual(report.unknownFeatureIds, [], "対応表：知らない機能の id を書いていない");
  assertEqual(report.kinds.filter((row) => row.notReached.length).map((row) => `${row.id}→${row.notReached.join(",")}`), [], "対応表：書いた反映先の機能は、すべて入れる先のファイルを読んでいる（読まなくなったら落ちる）");
  const reach = (featureId, file) => report.featureReach.get(featureId)?.has(file) === true;
  assertEqual(
    [reach("onThisDay", "js/data/songs.js"), reach("qa", "js/data/officialVideos.js"), reach("search", "js/data/liveHistory.js"), reach("officialVideos", "js/data/mvMilestones.js"), reach("dailyCheck", "js/data/historyEvents.js")],
    [true, true, true, true, true],
    "対応表：例（新しい作品 → 今日は何の日／公式動画 → 質問AI／ライブ → 全体検索／節目 → 図鑑／年表 → 毎日の点検）"
  );
  // 事実の記録：グッズは全体検索・質問AI に入っていない（表に「出る」と書かない。入れるかは提案）
  assertEqual([reach("search", "js/data/goods.js"), reach("qa", "js/data/goods.js")], [false, false], "対応表：グッズは全体検索・質問AI に入っていない（今の作り）");
  const markdown = describePropagationMarkdown(report);
  assertEqual([markdown.split("\n").length, markdown.includes("×")], [PROPAGATION_KINDS.length + 2, false], "対応表：Markdown の表（種類ごとに1行・反映されない印 × が無い）");
  assertEqual(PROPAGATION_KINDS.every((kind) => kind.sources.every((source) => /^js\/data\/\w+\.js$/.test(source.file)) && kind.expect.length > 0 && kind.auto && kind.decide), true, "対応表：どの種類にも入れる先・反映先・自動の所・人が決めることがある");
  assertEqual(new Set(PROPAGATION_FEATURES.map((feature) => feature.id)).size, PROPAGATION_FEATURES.length, "対応表：機能の id が重ならない");

  // ---- 2. 反映漏れの点検 ----
  const real = runPropagationChecks({ today: "2026-12-23" });
  assertEqual(real.errors, [], "反映漏れ：今のデータで error 0 件");
  assertEqual(real.infos.some((finding) => finding.area === "news-not-counted" && finding.id === "SEICHI_APPEARANCES"), true, "反映漏れ：毎日の候補探しが登録済みと数えない NEWS（聖地の出典など）を参考に出す");
  assertEqual(Object.keys(DAILY_REGISTERED_SOURCES).length, 13, "反映漏れ：毎日の候補探しと同じ13のデータを数える（find-candidates.mjs を変えたらここも）");
  // 音楽番組：放送日を過ぎて記録に無い回（見本のカレンダー）
  const last = TV_APPEARANCE_RECORDS.map((record) => record.date).sort().at(-1);
  const after = new Date(Date.parse(`${last}T00:00:00Z`) + 5 * 86400000).toISOString().slice(0, 10);
  const later = new Date(Date.parse(`${last}T00:00:00Z`) + 9 * 86400000).toISOString().slice(0, 10);
  const calendar = {
    schema: 1, compact: 1, fetchedAt: "2026-12-23T00:00:00Z", events: [
      { s: 90001, d: [after], t: "TBS系「CDTVライブ！ライブ！見本の回」 ※＝LOVE", c: "media", k: "tv", g: "group", u: "2026-12-23T00:00:00Z" },
      { s: 90002, d: [after], t: "見本の情報番組 ※＝LOVE", c: "media", k: "tv", g: "group", u: "2026-12-23T00:00:00Z" },
      { s: 90003, d: [after], t: "テレビ朝日系「ミュージックステーション」※大谷映美里", c: "media", k: "tv", g: "members", m: ["otani-emiri"], u: "2026-12-23T00:00:00Z" },
      { s: 90004, d: [later], t: "日本テレビ系「ベストアーティスト 見本」※＝LOVE", c: "media", k: "tv", g: "group", u: "2026-12-23T00:00:00Z" },
      { s: 90005, d: [last], t: "フジテレビ系列「FNS歌謡祭 見本」※＝LOVE", c: "media", k: "tv", g: "group", u: "2026-12-23T00:00:00Z" },
    ],
  };
  const tv = runPropagationChecks({ today: later, calendar }).warnings.filter((finding) => finding.area === "tv-music-missing").map((finding) => finding.id);
  assertEqual(tv, ["schedule-90001"], "反映漏れ：音楽番組の名前の・グループの・記録の最後より後で昨日までの回だけを出す（情報番組・個人・今日・記録済みの日は出さない）");
  assertEqual(runPropagationChecks({ today: later, calendar: { broken: true } }).warnings.some((finding) => finding.id === "calendar"), true, "反映漏れ：カレンダーが読めないときは、点検していないと言う（0件と言わない）");
  // 人の判断：registered なのに図鑑に無い
  const decisions = { schema: 1, decisions: [
    { key: "news:99999999", state: "registered", decidedOn: "2026-12-23" },
    { key: "news:12483", state: "registered", decidedOn: "2026-12-23" },
    { key: "mv:F3P8vcZkIh4", state: "registered", decidedOn: "2026-12-23" },
    { key: "mv:zzzzzzzzzzz", state: "registered", decidedOn: "2026-12-23" },
    { key: "news:99999998", state: "verified", decidedOn: "2026-12-23" },
  ] };
  assertEqual(runPropagationChecks({ today: "2026-12-23", decisions }).warnings.filter((finding) => finding.area === "decision-not-found").map((finding) => finding.id), ["news:99999999", "mv:zzzzzzzzzzz"], "反映漏れ：registered なのに出典の NEWS・動画が図鑑に無いものだけ（verified は図鑑に入れない判断なので出さない）");

  // ---- 3. 判断のファイルが壊れた日の守り ----
  assertEqual([assessDecisionsText(null).state, assessDecisionsText('{ "schema": 1, "decisions": [] }').state, assessDecisionsText('\uFEFF{ "schema": 1, "decisions": [] }').state], ["absent", "ok", "ok"], "判断のファイル：無い＝判断なしで進める・正しい形（BOM つきも）は読む");
  const broken = ['{ "schema": 1, "decisions": [ { "key": "news:1", "state": "verified" }, ] }', "", "   ", '{ "schema": 1 }', "[]", "null"].map((text) => assessDecisionsText(text).state);
  assertEqual(broken, ["broken", "broken", "broken", "broken", "broken", "broken"], "判断のファイル：カンマの付けすぎ・空・decisions が無い・配列・null は「壊れた」（判断が消えた扱いにしない）");
  assertEqual(describeBrokenDecisions(assessDecisionsText("{")).includes("今日は確認待ちの索引を作らない"), true, "判断のファイル：止める理由の文");
  const finder = await readText("scripts/candidates/find-candidates.mjs");
  assertEqual([finder.includes("assessDecisionsText("), /decisionsRead\.state === "broken"\) throw/.test(finder), finder.includes("GITHUB_STEP_SUMMARY, `\\n- 確認待ちの索引：作らなかった")], [true, true, true], "判断のファイル：find-candidates.mjs は壊れた日に止まり（索引を書かない → 公開中の索引のまま）、理由を実行のまとめに書く");

  // ---- 4. 確認待ちの Issue の書き方 ----
  const now = new Date("2026-12-23T03:00:00Z");
  assertEqual(decisionLineForIssue("news:12572", "registered", now), '{ "key": "news:12572", "state": "registered", "decidedOn": "2026-12-23" },', "Issue：判断の1行（アプリの［判断の行をコピー］と同じ形・日本時間の今日）");
  const newsItem = { key: "news:12572", kind: "news", title: "見本のお知らせ", date: "2026-12-18", state: "announced", review: "pending", queue: "unreviewed", memberIds: [], songIds: [], detail: { topics: ["milestone"], topicLabels: ["大きな出来事（年表）"], suggestedFile: "js/data/historyEvents.js（年表）" }, source: { url: "https://equal-love.jp/news/detail/12572" }, links: [] };
  const roleItem = { ...newsItem, key: "news:12548", detail: { topics: ["role"], suggestedFile: "js/data/memberStageVoice.js（舞台・声の出演）" } };
  const campaign = { ...newsItem, key: "news:12576", detail: { topics: ["live"], suggestedFile: suggestDataFile("＝LOVE『見本』コンサート音源 LINE MUSICキャンペーン実施決定！", ["live"]) } };
  const mvItem = { key: "mv:abcdefghijk", kind: "mv", title: "ひみつの題", date: "2027-03-01", state: "published", review: "auto", queue: "unreviewed", memberIds: [], songIds: [], detail: { videoId: "abcdefghijk" }, source: { url: "https://www.youtube.com/watch?v=abcdefghijk" }, links: [] };
  const checkItem = { key: "check:live-video-date:live-x", kind: "check", title: "見本の点検", date: "2026-12-23", state: "needs-update", review: "auto", queue: "unreviewed", memberIds: [], songIds: [], todo: "公式で発売を確かめて、liveHistory.js の blurayReleased を true にする", source: { url: null }, links: [] };
  assertEqual([propagationKindForQueueItem(newsItem), propagationKindForQueueItem(roleItem), propagationKindForQueueItem(campaign), propagationKindForQueueItem(mvItem), propagationKindForQueueItem(checkItem)], ["history", "stageVoice", "commercial", "mv", null], "Issue：種類は入れる先の目安のファイルから先に決める（キャンペーンはライブ履歴にしない）");
  assertEqual([suggestDataFile("＝LOVE 全国ツアー開催決定", ["live"]), suggestDataFile("見本 LINE MUSICキャンペーン", ["live"]).startsWith("js/data/commercials.js")], ["js/data/liveHistory.js（ライブ履歴）", true], "Issue：入れる先の目安：ふつうのライブはライブ履歴のまま、音源のキャンペーンは CM・コラボへ");
  assertEqual(reviewHintLines(newsItem, { now })[0].startsWith("  反映先：historyEvents.js・anniversaryHistory.js に入れると → "), true, "Issue：反映先（入れる先のファイル → 出る機能）");
  assertEqual([reviewHintLines(checkItem, { now }), describeReflectTargets("no-such-kind")], [[], ""], "Issue：点検には判断の行を付けない（データを直すと自動で片づく）");
  const list = describeQueueList({ items: [newsItem, mvItem, checkItem, { ...newsItem, key: "news:12000", queue: "needs-fix" }], rejectedKeys: [], resolved: [] }, { now });
  assertEqual(
    [list.includes('判断の行：`{ "key": "news:12572", "state": "registered", "decidedOn": "2026-12-23" },`'), list.includes("すること：公式で発売を確かめて"), list.includes("ひみつの題"), list.includes('"key": "news:12000"'), list.includes('"key": "mv:abcdefghijk"')],
    [true, true, false, false, true],
    "Issue（一覧）：判断の行・点検のすること。YouTube の題は書かない。訂正が必要なものには registered の行を付けない"
  );
  const daily = describeDailyNotice({ newItems: [newsItem, mvItem], recheckItems: [], changedItems: [], undecided: [newsItem, mvItem] }, { runUrl: "" });
  assertEqual([daily.includes("反映先："), daily.includes("判断の行："), daily.includes("ひみつの題"), /auto-feed-key:[0-9a-f]{8}/.test(daily)], [true, true, false, true], "Issue（毎日の知らせ）：反映先・判断の行がつく・題を書かない・重ねない印は前のまま");
}
