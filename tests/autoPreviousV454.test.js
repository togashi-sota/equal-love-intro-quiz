// 【2026-12-16 v454 ops3】自動更新の本番準備（A 案）：
// 1. 最新情報の前のデータが「2回とも 404」でも、初回として作り直さない（hold）。作り直してよいのは変数 NEWS_FIRST_BUILD=allow の回だけ
//    （作り直すと公式の一覧の5ページ〈50件〉より古い記事が公開から落ち、二度と戻らない。手元の再現 S29〜S31）
// 2. Dependabot は知らせ（PR）だけ：github-actions だけを見る・自動マージ無し・PR のきっかけで動くワークフローが無い
// 公式サイト・GitHub には繋がない（ファイルを文字で読むだけ）。
import { decideNewsPublication, NEWS_PREVIOUS_STATE, NEWS_FIRST_BUILD_HINT, isNewsAbsentGraceExpired, NEWS_ABSENT_GRACE_HOURS } from "./../js/officialNewsCore.js";
import { assertEqual } from "./test-utils.js";

const fetchText = async (file) => (await fetch(file, { cache: "no-store" })).text();
const NOW = new Date("2026-12-16T03:00:00Z");
const FRESH = { ok: true, data: { schema: 1, items: [{ id: "n1" }] } };

export function runNewsAbsentHoldTests() {
  // 404（absent）＋指定あり → hold（書かない・知らせる・作り直さない）
  const held = decideNewsPublication({ fresh: FRESH, now: NOW, previousState: NEWS_PREVIOUS_STATE.ABSENT, previousDetail: "HTTP 404（確かめ直しても 404）", holdIfPreviousUnreadable: true, holdIfPreviousAbsent: true });
  assertEqual(held.action, "hold", "2回とも 404・指定あり：作り直さず hold");
  assertEqual(held.hold && held.alert && held.data === null, true, "hold のときは書かない・公開を止めてもらう・知らせる");
  // 【v455 ops4】作り直しの手順は、変数 NEWS_FIRST_BUILD から手動の実行の入力 news_first_build（その1回だけ効く）に変えた
  assertEqual(held.reason.includes("news_first_build") && held.reason.includes(NEWS_FIRST_BUILD_HINT), true, "知らせに、本当に作り直すときの手順（手動の実行の news_first_build）を書く");
  // 取得に失敗した回も同じ（前のデータが無いまま「データなし」で公開しない）
  const heldFail = decideNewsPublication({ fresh: { ok: false, error: "x" }, now: NOW, previousState: NEWS_PREVIOUS_STATE.ABSENT, holdIfPreviousAbsent: true });
  assertEqual(heldFail.action, "hold", "2回とも 404＋公式も失敗・指定あり：データなしで公開せず hold");
  // 指定なし（手動の実行で news_first_build に印を付けた回〈v454 は変数 NEWS_FIRST_BUILD=allow の回〉・前の版）→ 今までどおり作り直す（ただし知らせる）
  const firstBuild = decideNewsPublication({ fresh: FRESH, now: NOW, previousState: NEWS_PREVIOUS_STATE.ABSENT, holdIfPreviousUnreadable: true });
  assertEqual(firstBuild.action === "write-fresh" && firstBuild.alert === true, true, "指定なし：今までどおり初回として作り、知らせる");
  // 指定は 404 のときだけ効く（読めた・読めないの判断は変えない）
  const ok = decideNewsPublication({ fresh: FRESH, now: NOW, previousState: NEWS_PREVIOUS_STATE.OK, holdIfPreviousAbsent: true });
  assertEqual(ok.action === "write-fresh" && ok.alert === false, true, "前のデータが読めた回は、指定があっても今までどおり");
  const unreadable = decideNewsPublication({ fresh: FRESH, now: NOW, previousState: NEWS_PREVIOUS_STATE.UNREADABLE, holdIfPreviousUnreadable: true, holdIfPreviousAbsent: true });
  assertEqual(unreadable.action, "hold", "読めない回は今までどおり hold");
}

// 猶予の期限：最後に公開できた時刻（同じサイトの索引の作成時刻）から48時間たったら、止め続けない
export function runNewsAbsentGraceTests() {
  const nowMs = NOW.getTime();
  const hour = 3600000;
  assertEqual(NEWS_ABSENT_GRACE_HOURS, 48, "猶予は48時間（定期の遅れ〈最大約21時間〉を2回分見込む）");
  assertEqual(isNewsAbsentGraceExpired({ lastPublishedMs: nowMs - 47 * hour, nowMs }), false, "47時間：まだ止める");
  assertEqual(isNewsAbsentGraceExpired({ lastPublishedMs: nowMs - 48 * hour, nowMs }), true, "48時間：止め続けない");
  assertEqual(isNewsAbsentGraceExpired({ lastPublishedMs: NaN, nowMs }), false, "時刻が分からない（索引が読めない・サイトごと 404）：止める側");
  assertEqual(isNewsAbsentGraceExpired({ lastPublishedMs: nowMs + 5 * hour, nowMs }), false, "未来の時刻（時計のずれ・壊れた索引）は信じない");
  assertEqual(isNewsAbsentGraceExpired({ lastPublishedMs: nowMs - 100 * hour, nowMs, graceHours: 0 }), false, "猶予の指定がおかしいときは止める側");
}

export async function runNewsAbsentHoldWiringTests() {
  const script = await fetchText("./scripts/news/refresh-news.mjs");
  assertEqual(script.includes('process.argv.includes("--hold-if-previous-absent")') && script.includes("holdIfPreviousAbsent })"), true, "スクリプト：--hold-if-previous-absent を受けて判断に渡す");
  assertEqual(/holdNow = .*\|\| holdAbsentNow/.test(script), true, "スクリプト：404 で止める回は公式サイトにも行かない（負荷を増やさない）");
  const workflow = await fetchText("./.github/workflows/deploy-pages.yml");
  const newsStep = workflow.slice(workflow.indexOf("id: news\n"), workflow.indexOf("- name:", workflow.indexOf("id: news\n")));
  // 【v455 ops4】v454 の「変数 allow のときだけ指定を外す」は、「指定はいつも付け、外すのはスクリプトが手動の実行の入力を見て決める」に変えた。
  // 確かめる中身（ふだんは 404 でも作り直さない・値は env で受けて run の行に ${{ }} を書かない）は同じ。くわしくは autoFirstBuildV455.test.js
  assertEqual(/refresh-news\.mjs [^\n]*--hold-if-previous-absent/.test(newsStep), true, "ワークフロー：ふだんは 404 でも作り直さない指定を付ける（v455：いつも付ける）");
  assertEqual(newsStep.includes("NEWS_FIRST_BUILD_REQUEST: ${{ inputs.news_first_build }}") && !/run: \|[\s\S]*\$\{\{/.test(newsStep), true, "ワークフロー：作り直しの印は env で受ける（run の行に ${{ }} を書かない）");
  assertEqual(newsStep.includes('--site-check-url "https://togashi-sota.github.io/equal-love-intro-quiz/data/auto-feed.json" --absent-grace-hours 48'), true, "ワークフロー：猶予の期限（同じサイトの索引の時刻・48時間）を渡す");
  assertEqual(script.includes("core.isNewsAbsentGraceExpired("), true, "スクリプト：猶予の期限の決まりを使う");
  const readme = await fetchText("./scripts/news/README.md");
  assertEqual(readme.includes("NEWS_FIRST_BUILD") && readme.includes("変数を消す"), true, "README：本当に作り直すときの手順と、済んだら変数を消すこと");
  const runner = await fetchText("./scripts/checks/n1/run-n1-scenarios.mjs");
  assertEqual(["S02n", "S29", "S30", "S31", "S32", "S33"].every((id) => runner.includes(`id: "${id}"`)), true, "手元の再現：2回とも 404 の場合（S02n・S29〜S33）を残している");
}

export async function runDependabotSafetyTests() {
  const config = await fetchText("./.github/dependabot.yml");
  const body = config.split("\n").filter((line) => !line.trim().startsWith("#")).join("\n");
  const ecosystems = [...body.matchAll(/package-ecosystem:\s*"?([\w-]+)"?/g)].map((m) => m[1]);
  assertEqual(JSON.stringify(ecosystems), JSON.stringify(["github-actions"]), "Dependabot：見るのは GitHub Actions だけ");
  assertEqual(/auto-?merge|registries:|insecure-external-code-execution|target-branch:/i.test(body), false, "Dependabot：自動マージ・秘密の登録・外のコードの実行・別の枝への PR が無い");
  assertEqual(/open-pull-requests-limit:\s*2\b/.test(body) && /interval:\s*"monthly"/.test(body) && /default-days:\s*14\b/.test(body), true, "Dependabot：月1回・同時に2つまで・出てから14日待つ");
  for (const file of ["deploy-pages.yml", "calendar-archive.yml"]) {
    const text = await fetchText(`./.github/workflows/${file}`);
    const code = text.split("\n").filter((line) => !line.trim().startsWith("#")).join("\n");
    // on: の塊（行頭の on: から、次の行頭の項目の前まで）
    const on = /\non:\n([\s\S]*?)\n(?=\S)/.exec(code)?.[1] ?? "";
    assertEqual(on.length > 0, true, `${file}：きっかけ（on:）を読めた`);
    assertEqual(/\bpull_request(_target)?\b/.test(on), false, `${file}：pull_request・pull_request_target のきっかけが無い（Dependabot の PR で動かない）`);
    assertEqual(/gh pr (merge|review)|--approve|dependabot\/fetch-metadata/.test(code), false, `${file}：自動マージ・自動承認の手順が無い`);
  }
}

export async function runAutoPreviousV454Tests() {
  console.log("--- 自動更新：2回とも 404 でも最新情報を作り直さない・Dependabot は知らせだけ（v454 ops3） ---");
  runNewsAbsentHoldTests();
  runNewsAbsentGraceTests();
  await runNewsAbsentHoldWiringTests();
  await runDependabotSafetyTests();
}
