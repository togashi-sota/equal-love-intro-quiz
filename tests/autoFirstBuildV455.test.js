// 【2026-12-17 v455 ops4】最新情報の「作り直し（404 を初回とみなす）」の許可を、その1回の手動の実行だけにする。
// v454 ではリポジトリの変数 NEWS_FIRST_BUILD=allow で許可していた。変数は消し忘れると効き続け、
// 一時的な 404 が2回続いただけで、公開中の古い記事（公式の一覧の5ページより前）を落としていた（手元の再現 S34：110件 → 50件）。
// v455 からは、手動の実行の入力 news_first_build に印を付けた回だけ許可する。入力はその実行が終われば残らない。
// 変数は許可に使わず、残っていたら知らせる（Issue・Summary）だけ。
// 公式サイト・GitHub には繋がない（ファイルを文字で読むだけ）。
import { decideNewsFirstBuild, decideNewsPublication, NEWS_PREVIOUS_STATE, NEWS_FIRST_BUILD_HINT, NEWS_FIRST_BUILD_LEFTOVER_NOTE } from "./../js/officialNewsCore.js";
import { assertEqual } from "./test-utils.js";

const fetchText = async (file) => (await fetch(file, { cache: "no-store" })).text();

export function runNewsFirstBuildDecisionTests() {
  // 許可は「手動の実行（dispatch）」＋「入力が true」のときだけ
  assertEqual(decideNewsFirstBuild({ trigger: "dispatch", request: "true" }).allow, true, "手動の実行で印あり：この1回だけ許可");
  assertEqual(decideNewsFirstBuild({ trigger: "dispatch", request: "false" }).allow, false, "手動の実行で印なし（外からの合図も同じ）：許可しない");
  assertEqual(decideNewsFirstBuild({ trigger: "dispatch", request: "" }).allow, false, "入力が無い（Apps Script の合図）：許可しない");
  assertEqual(decideNewsFirstBuild({ trigger: "schedule", request: "true" }).allow, false, "定期実行：入力があっても許可しない（定期実行に入力は無い）");
  assertEqual(decideNewsFirstBuild({ trigger: "push", request: "true" }).allow, false, "アプリの更新（push）：許可しない");
  assertEqual(decideNewsFirstBuild({ trigger: "dispatch", request: "TRUE " }).allow, false, "true 以外の書き方は許可しない（GitHub の真偽の入力は true／false だけ）");
  assertEqual(decideNewsFirstBuild().allow, false, "何も渡さない：許可しない");
  // 変数（v454 の作り方）は、どの値でも許可しない。残っていれば知らせる
  for (const value of ["allow", "ALLOW", "true", "allow-until-2099-01-01", "1"]) {
    const result = decideNewsFirstBuild({ trigger: "schedule", request: "", variable: value });
    assertEqual(result.allow === false && result.leftover === true && result.notes[0] === NEWS_FIRST_BUILD_LEFTOVER_NOTE, true, `変数 NEWS_FIRST_BUILD=${value} が残っていても許可しない・知らせる`);
  }
  const both = decideNewsFirstBuild({ trigger: "dispatch", request: "true", variable: "allow" });
  assertEqual(both.allow && both.leftover, true, "手動の実行の印は効く（変数が残っていることも知らせる）");
  const none = decideNewsFirstBuild({ trigger: "schedule", request: "", variable: "" });
  assertEqual(none.leftover === false && none.notes.length === 0, true, "変数が無い：知らせない");
  const spaces = decideNewsFirstBuild({ trigger: "schedule", variable: "   " });
  assertEqual(spaces.leftover, false, "空白だけの値は「無い」と同じ（GitHub は空の変数を作れない）");
}

// 判断とのつながり：許可されない回は、404 でも hold（作り直さない・書かない）。許可された回だけ初回として作り、知らせる
export function runNewsFirstBuildFlowTests() {
  const now = new Date("2026-12-17T03:00:00Z");
  const fresh = { ok: true, data: { schema: 1, items: [{ id: "n1" }] } };
  for (const [trigger, request, variable, expected] of [
    ["schedule", "", "allow", "hold"],
    ["push", "", "allow", "hold"],
    ["dispatch", "", "allow", "hold"],
    ["dispatch", "false", "", "hold"],
    ["dispatch", "true", "", "write-fresh"],
  ]) {
    const firstBuild = decideNewsFirstBuild({ trigger, request, variable });
    const decision = decideNewsPublication({ fresh, now, previousState: NEWS_PREVIOUS_STATE.ABSENT, holdIfPreviousUnreadable: true, holdIfPreviousAbsent: !firstBuild.allow });
    assertEqual(decision.action, expected, `404・${trigger}・入力「${request}」・変数「${variable}」→ ${expected}`);
    assertEqual(decision.alert, true, `404・${trigger}：どちらでも知らせる`);
  }
  // 許可は 404 のときだけ。読めない（503 など）ときは、許可があっても作り直さない
  const unreadable = decideNewsPublication({ fresh, now, previousState: NEWS_PREVIOUS_STATE.UNREADABLE, holdIfPreviousUnreadable: true, holdIfPreviousAbsent: !decideNewsFirstBuild({ trigger: "dispatch", request: "true" }).allow });
  assertEqual(unreadable.action, "hold", "許可があっても、前のデータが「読めない」ときは作り直さない");
  assertEqual(NEWS_FIRST_BUILD_HINT.includes("news_first_build") && NEWS_FIRST_BUILD_HINT.includes("1回だけ") && !NEWS_FIRST_BUILD_HINT.includes("allow にして"), true, "知らせの手順は、手動の実行の印（変数を作らせない）");
}

export async function runNewsFirstBuildWiringTests() {
  const workflow = await fetchText("./.github/workflows/deploy-pages.yml");
  const code = workflow.split("\n").filter((line) => !line.trim().startsWith("#")).join("\n");
  // 入力：真偽・既定は false・必須ではない（外からの合図が送らなくても動く）
  const input = /\n {6}news_first_build:\n((?: {8}.*\n)+)/.exec(code)?.[1] ?? "";
  assertEqual(/type: boolean/.test(input) && /default: false/.test(input) && /required: false/.test(input), true, "ワークフロー：入力 news_first_build は真偽・既定 false・必須でない");
  const dispatchAt = code.indexOf("  workflow_dispatch:");
  const scheduleAt = code.indexOf("  schedule:");
  assertEqual(dispatchAt > 0 && code.indexOf("news_first_build:") > dispatchAt && code.indexOf("news_first_build:") < scheduleAt, true, "ワークフロー：入力は手動の実行（workflow_dispatch）の下にある");
  const newsStep = workflow.slice(workflow.indexOf("id: news\n"), workflow.indexOf("- name:", workflow.indexOf("id: news\n")));
  assertEqual(newsStep.includes("NEWS_FIRST_BUILD_REQUEST: ${{ inputs.news_first_build }}") && newsStep.includes("NEWS_FIRST_BUILD_VARIABLE: ${{ vars.NEWS_FIRST_BUILD }}"), true, "ワークフロー：入力と変数は env で受ける");
  const runLines = newsStep.slice(newsStep.indexOf("run: |"));
  assertEqual(runLines.includes("${{"), false, "ワークフロー：run の中に ${{ }} を書かない");
  assertEqual(/--hold-if-previous-absent --first-build-request "\$NEWS_FIRST_BUILD_REQUEST" --first-build-variable "\$NEWS_FIRST_BUILD_VARIABLE"/.test(runLines), true, "ワークフロー：404 で止める指定はいつも付け、入力と変数をスクリプトに渡す");
  assertEqual(/HOLD_ABSENT=""|= "allow" \]/.test(runLines), false, "ワークフロー：変数 allow で止める指定を外す道が残っていない");
  assertEqual(/vars\.NEWS_FIRST_BUILD/.test(code.replace(/NEWS_FIRST_BUILD_VARIABLE: \$\{\{ vars\.NEWS_FIRST_BUILD \}\}/, "")), false, "ワークフロー：変数を読むのは、残っていることを知らせる所だけ");
  const script = await fetchText("./scripts/news/refresh-news.mjs");
  assertEqual(script.includes("core.decideNewsFirstBuild(") && script.includes('process.argv.includes("--hold-if-previous-absent") && !firstBuild.allow'), true, "スクリプト：許可はこの実行の判断（decideNewsFirstBuild）だけで外す");
  assertEqual(script.includes("const warnings = [...firstBuild.notes];"), true, "スクリプト：変数が残っていたら知らせる（Issue に載る）");
  const readme = await fetchText("./scripts/news/README.md");
  assertEqual(readme.includes("news_first_build") && readme.includes("その1回だけ"), true, "README：作り直しは手動の実行の印で、その1回だけ");
  const runner = await fetchText("./scripts/checks/n1/run-n1-scenarios.mjs");
  assertEqual(["S34", "S35", "S36", "S37", "S38", "S39"].every((id) => runner.includes(`id: "${id}"`)), true, "手元の再現：変数の消し忘れ・印の無い合図・印があっても読めない（S34〜S39）を残している");
}

export async function runAutoFirstBuildV455Tests() {
  console.log("--- 自動更新：最新情報の作り直しの許可は、その1回の手動の実行だけ（v455 ops4） ---");
  runNewsFirstBuildDecisionTests();
  runNewsFirstBuildFlowTests();
  await runNewsFirstBuildWiringTests();
}
