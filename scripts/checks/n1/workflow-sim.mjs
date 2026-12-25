// 【v451 ops・N1 の手元の検証】.github/workflows/deploy-pages.yml の build の仕事の手順を、手元で順に動かす小さな再現（本番では使わない）。
//
// - ワークフローの YAML から、手順（name・id・if・env・run・uses）を読み出す（YAML の全部ではなく、このファイルで使う書き方だけ）。
// - run の中身は bash（GitHub と同じ --noprofile --norc -eo pipefail）で、YAML に書いてあるまま動かす。
//   curl は、決めた住所だけを手元の模擬のサーバーへ向ける関数に差し替える（ほかの住所は送る前に失敗にする）。
// - if: の式は、このワークフローで使っている形（always()・failure()・==・!=・&&・||・括弧）だけを評価する。
// - Issue を書く手順・git を使う手順・自動取得の索引の手順は動かさない（N1 の「前のデータを失わないか」に関係しない。gh・git が要る）。
//   「古いコードで公開しない」は、検証ではいつも stale=false（コードは最新）として扱う。
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { spawn } from "node:child_process";
import path from "node:path";

// ---- YAML から build の仕事の手順を読む ----
function indentOf(line) {
  return line.match(/^\s*/)[0].length;
}

function readBlock(lines, start, minIndent) {
  // start の次の行から、minIndent より深い行（と空行）を集める
  const out = [];
  for (let i = start + 1; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.trim() !== "" && indentOf(line) < minIndent) break;
    out.push(line);
  }
  while (out.length && out.at(-1).trim() === "") out.pop();
  return out;
}

function parseMap(lines) {
  const map = {};
  for (const line of lines) {
    const match = /^\s*([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    if (match && !line.trim().startsWith("#")) map[match[1]] = match[2].replace(/^"(.*)"$/, "$1");
  }
  return map;
}

export function parseBuildJob(yamlText) {
  const lines = yamlText.replace(/\r\n/g, "\n").split("\n");
  const jobAt = lines.findIndex((line) => line === "  build:");
  if (jobAt < 0) throw new Error("build の仕事が見つからない");
  const job = readBlock(lines, jobAt, 4);
  const envAt = job.findIndex((line) => line === "    env:");
  const jobEnv = envAt >= 0 ? parseMap(readBlock(job, envAt, 6)) : {};
  const stepsAt = job.findIndex((line) => line === "    steps:");
  const steps = [];
  let current = null;
  for (let i = stepsAt + 1; i < job.length; i += 1) {
    const line = job[i];
    const start = /^ {6}- name: (.*)$/.exec(line);
    if (start) {
      current = { name: start[1].trim(), env: {}, run: null };
      steps.push(current);
      continue;
    }
    if (!current) continue;
    const prop = /^ {8}([a-z-]+):\s*(.*)$/.exec(line);
    if (!prop) continue;
    const [, key, value] = prop;
    if (key === "run" && value.trim() === "|") {
      const body = readBlock(job, i, 10);
      current.run = body.map((text) => text.slice(10)).join("\n");
    } else if (key === "env") {
      current.env = parseMap(readBlock(job, i, 10));
    } else if (key === "with") {
      current.with = parseMap(readBlock(job, i, 10));
    } else {
      current[key] = value.trim();
    }
  }
  return { jobEnv, steps };
}

// ---- ${{ }} と if: の評価 ----
function lookup(expr, ctx) {
  const text = expr.trim();
  let match;
  if ((match = /^steps\.([\w-]+)\.outputs\.([\w-]+)$/.exec(text))) return ctx.steps[match[1]]?.outputs?.[match[2]] ?? "";
  if ((match = /^steps\.([\w-]+)\.outcome$/.exec(text))) return ctx.steps[match[1]]?.outcome ?? "";
  if (text === "github.event_name") return ctx.event;
  if (text === "github.event.schedule") return "";
  if (text === "github.token") return "local-check-no-token";
  if ((match = /^inputs\.([\w-]+)$/.exec(text))) return ctx.inputs?.[match[1]] ?? "";
  if ((match = /^vars\.([\w-]+)$/.exec(text))) return ctx.vars?.[match[1]] ?? "";
  if ((match = /^secrets\.([\w-]+)$/.exec(text))) return ctx.secrets?.[match[1]] ?? "";
  if (/^github\./.test(text)) return "local";
  throw new Error(`知らない式：${text}`);
}

export function resolveTemplate(value, ctx) {
  return String(value).replace(/\$\{\{([^}]*)\}\}/g, (_, expr) => lookup(expr, ctx));
}

// if: の式（このワークフローで使う形だけ）
export function evaluateIf(source, ctx) {
  const text = String(source ?? "").replace(/^\$\{\{\s*/, "").replace(/\s*\}\}$/, "").trim();
  // if: が無い手順は success()（前の手順が失敗していなければ動く）
  if (!text) return !ctx.failed;
  const tokens = text.match(/\(|\)|&&|\|\||==|!=|!|'[^']*'|[\w.()-]+\(\)|[\w.-]+/g) ?? [];
  let index = 0;
  const peek = () => tokens[index];
  const next = () => tokens[index++];
  const value = (token) => {
    if (token === "always()") return true;
    if (token === "failure()") return ctx.failed;
    if (token === "success()") return !ctx.failed;
    if (token === "cancelled()") return false;
    if (token.startsWith("'")) return token.slice(1, -1);
    if (token === "true") return true;
    if (token === "false") return false;
    return lookup(token, ctx);
  };
  const primary = () => {
    const token = next();
    if (token === "(") {
      const inner = or();
      next();
      return inner;
    }
    if (token === "!") return !truthy(primary());
    let left = value(token);
    if (peek() === "==" || peek() === "!=") {
      const op = next();
      const right = value(next());
      left = op === "==" ? String(left) === String(right) : String(left) !== String(right);
    }
    return left;
  };
  const truthy = (item) => item !== false && item !== "" && item !== null && item !== undefined;
  const and = () => {
    let left = primary();
    while (peek() === "&&") {
      next();
      const right = primary();
      left = truthy(left) && truthy(right);
    }
    return left;
  };
  const or = () => {
    let left = and();
    while (peek() === "||") {
      next();
      const right = and();
      left = truthy(left) || truthy(right);
    }
    return left;
  };
  const result = truthy(or());
  // 状態の関数（always・failure・cancelled）が無い式は、GitHub と同じく success() && 式
  return /always\(\)|failure\(\)|cancelled\(\)/.test(text) ? result : !ctx.failed && result;
}

// ---- bash で1つの手順を動かす ----
function curlWrapper(port, scale) {
  // 決めた住所だけを模擬のサーバーへ。待ち（--retry-delay）・時間切れ（--max-time）は scale 分の1（最低1秒）
  return `curl() {
  local args=() value
  while [ $# -gt 0 ]; do
    value="$1"
    case "$value" in
      --max-time|--retry-delay) args+=("$value"); shift; value=$(( ($1 + ${scale} - 1) / ${scale} )); [ "$value" -lt 1 ] && value=1 ;;
      https://equal-love.jp/*|https://togashi-sota.github.io/*|https://raw.githubusercontent.com/*) value="http://127.0.0.1:${port}/\${value#https://}" ;;
      http://127.0.0.1:${port}/*) ;;
      http://*|https://*) echo "【検証】外部への接続は止めた：$value" >&2; return 7 ;;
    esac
    args+=("$value"); shift
  done
  command curl "\${args[@]}"
}
`;
}

function runBash(script, { cwd, env }) {
  return new Promise((resolve) => {
    const child = spawn("bash", ["--noprofile", "--norc", "-eo", "pipefail", "-c", script], { cwd, env, stdio: ["ignore", "pipe", "pipe"] });
    let log = "";
    child.stdout.on("data", (chunk) => (log += chunk));
    child.stderr.on("data", (chunk) => (log += chunk));
    child.on("close", (code) => resolve({ code, log }));
  });
}

function readOutputs(file) {
  const outputs = {};
  if (!existsSync(file)) return outputs;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const at = line.indexOf("=");
    if (at > 0) outputs[line.slice(0, at)] = line.slice(at + 1);
  }
  return outputs;
}

// 動かす手順（N1 に関係するもの）。ほかは skipped として記録する
export const RUN_STEP_IDS = new Set(["youtube", "news", "news_keep", "calendar", "calendar_keep", "youtube_keep", "publish"]);
// 動かさない「公開前のデータを点検する」（id: audit）の出力（止めていない・最後まで動いた）
const AUDIT_PASSED_OUTPUTS = Object.freeze({ block: "false", found: "false", completed: "true", overridden: "false", status: "ok" });

// build の仕事を1回動かす。返り値：{ steps, deploy, uploadedCalendar, log }
// runStepIds：動かす手順の id（【v452 ops】長期の模擬では、gate が読む自動取得の索引も作るので candidates・auto_feed_keep を足す）
// vars：リポジトリの変数（【v454 ops3】NEWS_FIRST_BUILD など。省略すると「変数なし」＝本番のふだん）
// inputs：手動の実行の入力（【v455 ops4】news_first_build など。GitHub と同じく、手動の実行〈workflow_dispatch〉のときだけ値が入る）
export async function runBuild({ workflowText, repo, runnerTemp, event, port, scale, nodeOptions, extraEnv = {}, secrets = {}, vars = {}, inputs = {}, youtubeFromRaw = null, runStepIds = RUN_STEP_IDS }) {
  const { jobEnv, steps } = parseBuildJob(workflowText);
  const ctx = { event, steps: {}, inputs: event === "workflow_dispatch" ? { dry_run: "false", news_first_build: "false", ...inputs } : {}, vars, secrets, failed: false };
  const baseEnv = {
    ...process.env,
    ...Object.fromEntries(Object.entries(jobEnv).map(([key, value]) => [key, resolveTemplate(value, ctx)])),
    RUNNER_TEMP: runnerTemp,
    GITHUB_SHA: "local",
    NODE_OPTIONS: nodeOptions,
    ...extraEnv,
  };
  mkdirSync(runnerTemp, { recursive: true });
  const summary = path.join(runnerTemp, "summary.md");
  const log = [];
  let uploadedCalendar = false;
  let deploy = false;
  for (const [index, step] of steps.entries()) {
    const id = step.id ?? `step${index}`;
    const runIt = evaluateIf(step.if, ctx);
    if (!runIt) {
      ctx.steps[id] = { outputs: {}, outcome: "skipped" };
      continue;
    }
    if (step.uses) {
      // アクション：取得・Node の用意は手元の写しで済んでいる。成果物のアップロードだけを記録する
      if (/upload-artifact@/.test(step.uses) && step.with?.name === "calendar-data") uploadedCalendar = true;
      if (/upload-pages-artifact@/.test(step.uses)) deploy = true;
      ctx.steps[id] = { outputs: {}, outcome: "success" };
      continue;
    }
    if (!runStepIds.has(id)) {
      // 動かさない手順（Issue・git・索引）。「古いコードで公開しない」は stale=false。
      // 【v465 audit12】「公開前のデータを点検する」は止めていない（block=false・status=ok）として扱う
      //   （v465 から、点検の結果が無い〈空〉回は「公開するかを決める」が止める側に倒すため。N1 は前のデータを失わないかだけを見る）
      ctx.steps[id] = { outputs: id === "latest" ? { stale: "false" } : id === "audit" ? { ...AUDIT_PASSED_OUTPUTS } : {}, outcome: "success" };
      log.push(`（動かさない）${step.name}`);
      continue;
    }
    const outputFile = path.join(runnerTemp, `output-${id}.txt`);
    writeFileSync(outputFile, "");
    let run = step.run;
    if (id === "youtube" && youtubeFromRaw) run = run.replace('--trigger "$TRIGGER"', `--trigger "$TRIGGER" --from-raw "${youtubeFromRaw.replaceAll("\\", "/")}"`);
    const env = {
      ...baseEnv,
      ...Object.fromEntries(Object.entries(step.env).map(([key, value]) => [key, resolveTemplate(value, ctx)])),
      GITHUB_OUTPUT: outputFile,
      GITHUB_STEP_SUMMARY: summary,
    };
    const result = await runBash(curlWrapper(port, scale) + run, { cwd: repo, env });
    const outcome = result.code === 0 ? "success" : "failure";
    ctx.steps[id] = { outputs: readOutputs(outputFile), outcome };
    if (outcome === "failure" && step["continue-on-error"] !== "true") ctx.failed = true;
    log.push(`[${id}] ${outcome}\n${result.log.trim()}`);
  }
  return { steps: ctx.steps, deploy: deploy && !ctx.failed, uploadedCalendar, failed: ctx.failed, log: log.join("\n") };
}
