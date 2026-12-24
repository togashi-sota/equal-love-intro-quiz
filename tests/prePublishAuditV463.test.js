// 【v463 audit11 新設】公開前のデータ点検（2026-12-24・本人の依頼【2】「公開前のデータ自動点検」）。
//   1. 重さの決まり（scripts/checks/prePublishAuditCore.mjs の gateOf）：止める（block）のは重大な食い違いだけ。書き漏れ・揺れ・候補は知らせるだけ
//   2. 足した点検（tools/data-check/auditChecks.mjs）：今のデータで止める理由 0 件・見本の食い違いで止める・止めない見本は止めない
//   3. 日がたつだけで止める理由は増えない（3年後の今日）・明日の日付の発表は、あさってには止めない
//   4. 止めるかの決まり（decideAudit）：手動の実行の印（audit_override）は workflow_dispatch のときだけ・道具が落ちても止めない
//   5. 知らせの文（Summary・Issue）：「何が・どこ・なぜ直す・直し方」と印・印は並びの順に左右されない
//   6. データを書き換えない（点検の前後で、データの写しが同じ）
//   7. ワークフロー（.github/workflows/deploy-pages.yml）：点検の手順（id: audit）の場所・止める分岐・run に ${{ }} が無い
// データは読むだけ。Firebase・端末の保存場所・外の通信には触れない（同じサイトのファイルを fetch で読むだけ）。
import { runAuditDataChecks, defaultAuditSources, HTTPS_HOSTS } from "../tools/data-check/auditChecks.mjs";
import { runDataChecks, INCOMPLETE } from "../tools/data-check/checks.mjs";
import { runPropagationChecks } from "../tools/data-check/propagationChecks.mjs";
import {
  AUDIT_ISSUE_TITLE,
  AUDIT_TOOL_ISSUE_TITLE,
  AUDIT_KEY_PREFIX,
  GATE,
  auditKey,
  classifyFindings,
  decideAudit,
  decisionForToolFailure,
  gateOf,
  renderIssueBody,
  renderOutputs,
  renderSummary,
  renderToolIssueBody,
  toolKey,
} from "../scripts/checks/prePublishAuditCore.mjs";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-24";
const readText = async (file) => {
  try {
    const response = await fetch(`./${file}`, { cache: "no-store" });
    return response.ok ? await response.text() : null;
  } catch {
    return null;
  }
};

// js/data のファイル（アプリが読む一覧＝sw.js の文から取る）を1つずつ読み、{ ファイル名: export } にする
async function loadDataModules() {
  const sw = (await readText("sw.js")) ?? "";
  const names = [...new Set([...sw.matchAll(/"\.\/js\/data\/([\w-]+\.js)"/g)].map((match) => match[1]))].sort();
  const modules = {};
  const failed = [];
  for (const name of names) {
    try {
      modules[name] = await import(`../js/data/${name}`);
    } catch (problem) {
      failed.push(`${name}：${problem?.message ?? problem}`);
    }
  }
  return { modules, failed, count: names.length };
}

const hasError = (result, area, text) => result.errors.some((finding) => finding.area === area && finding.message.includes(text));
const blocks = (result, source = "audit") => decideAudit({ items: classifyFindings([{ source, findings: result.findings }]) }).block;
const ofFile = (result, file) => result.findings.filter((finding) => finding.file === file);
const levelsOf = (findings) => findings.map((finding) => `${finding.level}:${finding.area}`).sort();

export async function runPrePublishAuditV463Tests() {
  const base = defaultAuditSources();
  const run = (sources = {}, extra = {}) => runAuditDataChecks({ today: TODAY, sources, ...extra });

  // ---- 1. 重さの決まり ----
  const table = [
    ["load", { level: "error" }, GATE.BLOCK],
    ["load", { level: "warn" }, GATE.WARN],
    ["data-check", { level: "error" }, GATE.BLOCK],
    ["data-check", { level: "error", kind: INCOMPLETE }, GATE.WARN],
    ["data-check", { level: "warn" }, GATE.WARN],
    ["propagation", { level: "error" }, GATE.BLOCK],
    ["propagation", { level: "warn" }, GATE.WARN],
    ["propagation", { level: "info" }, GATE.INFO],
    ["audit", { level: "error" }, GATE.BLOCK],
    ["audit", { level: "warn" }, GATE.WARN],
    ["audit", { level: "info" }, GATE.INFO],
    ["index", { level: "error" }, GATE.BLOCK],
    ["map", { level: "error" }, GATE.WARN],
    ["song-add", { level: "error" }, GATE.WARN],
    ["song-add", { level: "warn" }, GATE.WARN],
    ["知らない元", { level: "error" }, GATE.WARN],
  ];
  assertEqual(table.map(([source, finding]) => gateOf(source, finding)), table.map((row) => row[2]), "公開前の点検：重さの表（止めるのは load・data-check・propagation・audit・index の error だけ。書き漏れ〈incomplete〉・対応表・新曲の反映・知らない元は止めない）");
  assertEqual(INCOMPLETE, "incomplete", "公開前の点検：checks.mjs の書き漏れの印（kind）は incomplete");

  // ---- 2. 今のデータ：止める理由 0 件 ----
  const data = await loadDataModules();
  assertEqual([data.failed, data.count > 40], [[], true], "公開前の点検：アプリが読む js/data のファイル（sw.js の一覧）が全部読める");
  const real = runAuditDataChecks({ today: TODAY, modules: data.modules });
  assertEqual(real.errors.map((finding) => `[${finding.area}] ${finding.file} ${finding.id}：${finding.message}`), [], "公開前の点検：今のデータで、足した点検（公式動画・何の日・雑誌と出演・ID・日付・リンク）の error が 0 件");
  assertEqual(blocks(real), false, "公開前の点検：今のデータで、足した点検は公開を止めない");

  // ---- 2. 止める見本（データを差し替えて。本物のファイルは変えない） ----
  const videos = base.officialVideos;
  const songVideo = videos.find((video) => video.scope === "song" && video.channel === "equallove");
  const mvSongs = base.songs.filter((song) => song.youtubeUrl && !song.youtubeKind);
  const [songA, songB] = mvSongs;
  const blockCases = [
    ["動画 ID の重なり", run({ officialVideos: [...videos, videos[0]] }), "video", "同じ動画 ID"],
    ["動画の曲 ID が無い", run({ officialVideos: [{ ...songVideo, songIds: ["no-such-song"] }] }), "video", "曲 ID no-such-song"],
    ["動画の公演（show）が無い", run({ officialVideos: [{ ...songVideo, show: "no-such-show" }] }), "video", "公演「no-such-show」"],
    ["Topic の音源を MV にした", run({ officialVideos: [{ id: "AAAAAAAAAAA", channel: "topic", kind: "mv", scope: "song", songIds: [songA.id], variant: "official-audio" }] }), "video", "Topic のチャンネル"],
    ["2曲が同じ動画", run({ songs: base.songs.map((song) => (song.id === songB.id ? { ...song, youtubeUrl: songA.youtubeUrl } : song)) }), "video", "と同じ動画"],
    ["公演の日があり得ない", run({ officialVideos: [{ ...songVideo, performedOn: "2026-02-30" }] }), "video", "公演の日（performedOn）"],
    ["公演の liveId がライブ履歴に無い", run({ videoShows: { ...base.videoShows, fixture: { name: "見本", liveId: "no-such-live" } } }), "video", "公演の liveId no-such-live"],
    ["節目の曲が無い", run({ milestones: [{ ...base.milestones[0], songId: "no-such-song" }] }), "milestone", "曲 ID no-such-song"],
    ["節目が別の動画", run({ milestones: [{ ...base.milestones[0], videoId: "BBBBBBBBBBB" }] }), "milestone", "MV の節目の動画"],
    ["節目の重なり", run({ milestones: [base.milestones[0], { ...base.milestones[0] }] }), "milestone", "2回書いている"],
    ["何の日の作品が無い", run({ discography: [] }), "otd", "行き先の作品"],
    ["何の日が途中で止まる", run({ anniversary: [null] }), "otd", "途中で止まった"],
    ["雑誌のまったく同じ行", run({ magazines: [...base.magazines, { ...base.magazines[0] }] }), "media", "2回書いている"],
  ];
  blockCases.forEach(([label, result, area, text]) => {
    assertEqual([hasError(result, area, text), blocks(result)], [true, true], `公開前の点検：止める見本「${label}」で error になり、公開を止める`);
  });

  // 全体を見る点検（id・参照・日付・リンク）は、見本のファイル（fixture.js）だけで流す
  const FIXTURE = "js/data/fixture.js";
  const withModule = (exports) => run({}, { modules: { "fixture.js": exports } });
  const idDup = withModule({ LIST: [{ id: "a" }, { id: "b" }, { id: "a" }] });
  assertEqual(levelsOf(ofFile(idDup, FIXTURE)), ["error:id"], "公開前の点検：同じ並びの id の重なりで止める");
  const refs = withModule({ ROWS: [{ id: "r1", songId: "no-such-song", memberIds: ["no-such-member"], liveId: "no-such-live" }, { id: "r2", songIds: [songA.id, "collab-triple-date"], memberId: base.members[0].id, liveIds: [base.lives[0].id] }] });
  assertEqual(levelsOf(ofFile(refs, FIXTURE)), ["error:ref", "error:ref", "error:ref"], "公開前の点検：無い曲・メンバー・ライブの参照で止める（ある ID・姉妹グループとの合同曲は止めない）");
  const dates = withModule({ ROWS: [{ id: "d1", date: "2026-02-30" }, { id: "d2", releaseDate: "2026-2-3" }, { id: "d3", startDate: "2026-05-02", endDate: "2026-05-01" }, { id: "d4", announcedOn: "2026/12/01" }] });
  assertEqual(levelsOf(ofFile(dates, FIXTURE)), ["error:date", "error:date", "error:date", "error:date"], "公開前の点検：暦に無い日・0 の無い日付・/ の日付・開始より前の終了で止める");
  const badLinks = withModule({ ROWS: [{ id: "l1", url: "htps://equal-love.jp/" }, { id: "l2", url: "javascript:alert(1)" }, { id: "l3", url: "www.equal-love.jp/" }, { id: "l4", url: "https://" }] });
  assertEqual(levelsOf(ofFile(badLinks, FIXTURE)), ["error:link", "error:link", "error:link", "error:link"], "公開前の点検：開けないリンク（htps・javascript:・https:// の抜け・URL として読めない）で止める");

  // ---- 2. 止めない見本 ----
  const okDates = withModule({ ROWS: [{ id: "n1", date: "2019-04" }, { id: "n2", date: "2019" }, { id: "n3", startDate: "2026-05-01", endDate: "2026-05-01" }, { id: "n4", note: "2026-2-3" }] });
  assertEqual(ofFile(okDates, FIXTURE), [], "公開前の点検：年だけ・年月だけの日付、同じ日の開始と終了、日付でない項目は止めない・知らせない");
  const softLinks = withModule({
    ROWS: [
      { id: "s1", url: "guide-data-pack.html" },
      { id: "s2", url: "" },
      { id: "s3", url: " https://equal-love.jp/" },
      { id: "s4", officialUrls: ["https://example.org/a", "https://example.org/a"] },
      { id: "s5", url: "http://old.example.org/a" },
      { id: "s6", url: "http://old.example.org/b" },
      { id: "s7", url: "http://equal-love.jp/" },
      { id: "s8", links: [{ url: "https://example.org/x", label: "1" }, { url: "https://example.org/x", label: "2" }] },
    ],
  });
  assertEqual(levelsOf(ofFile(softLinks, FIXTURE)), ["info:link", "warn:link", "warn:link", "warn:link", "warn:link", "warn:link"], "公開前の点検：アプリの中のページは見ない・空・空白・重複・https で開けるサイトの http は知らせるだけ・ほかの http はファイルごとに参考1件");
  assertEqual(blocks(softLinks), false, "公開前の点検：知らせるだけのリンクでは公開を止めない");
  assertEqual(HTTPS_HOSTS.includes("equal-love.jp"), true, "公開前の点検：公式サイトは https で開けるサイトの一覧にある");
  const sameIssueOtherSource = run({ magazines: [...base.magazines, { ...base.magazines[0], officialUrls: ["https://equal-love.jp/schedule/detail/99999999"] }] });
  assertEqual([hasError(sameIssueOtherSource, "media", "2回"), sameIssueOtherSource.warnings.some((finding) => finding.area === "media" && finding.message.includes("出典は違う")), blocks(sameIssueOtherSource)], [false, true, false], "公開前の点検：雑誌の同じ日・同じ号でも出典が違えば（別の記事かもしれない）知らせるだけ");
  const liveNoShow = run({ officialVideos: [{ ...songVideo, kind: "live" }] });
  assertEqual([liveNoShow.warnings.some((finding) => finding.message.includes("公演（show）が無い")), blocks(liveNoShow)], [true, false], "公開前の点検：ライブ映像に公演が無いのは知らせるだけ");

  // ---- 3. 日付で変わるものは止めない ----
  const later = runAuditDataChecks({ today: "2029-12-24", modules: data.modules });
  assertEqual(later.errors.length, 0, "公開前の点検：3年後の今日でも、足した点検の止める理由は増えない（日がたつだけで止めない）");
  const calendarText = await readText("data/calendar/official-schedule-seed.json");
  const calendar = calendarText ? JSON.parse(calendarText) : null;
  const laterGroups = [
    { source: "data-check", findings: runDataChecks({ today: "2029-12-24", calendar }).findings },
    { source: "propagation", findings: runPropagationChecks({ today: "2029-12-24", calendar }).findings },
  ];
  assertEqual(decideAudit({ items: classifyFindings(laterGroups) }).counts.block, 0, "公開前の点検：3年後の今日でも、情報の点検・反映漏れの点検の止める理由は 0 件");
  const tomorrow = [{ ...base.milestones[0], announcedOn: "2026-12-25" }];
  assertEqual(
    [hasError(run({ milestones: tomorrow }), "milestone", "より後"), runAuditDataChecks({ today: "2026-12-26", sources: { milestones: tomorrow } }).errors.filter((finding) => finding.area === "milestone").length],
    [true, 0],
    "公開前の点検：明日の日付の発表は今日は止めるが、あさってには止めない（日がたてば消える向きだけ）"
  );

  // ---- 4. 止めるかの決まり ----
  const blockItem = { gate: GATE.BLOCK, source: "audit", area: "video", id: "OFFICIAL_VIDEOS[3]", message: "同じ動画 ID が1件目にもある", file: "js/data/officialVideos.js" };
  const warnItem = { gate: GATE.WARN, source: "audit", area: "link", id: "x", message: "空", file: "js/data/x.js" };
  const pick = (decision) => [decision.block, decision.found, decision.overridden, decision.completed];
  assertEqual(
    [
      pick(decideAudit({ items: [blockItem, warnItem], event: "push" })),
      pick(decideAudit({ items: [blockItem], event: "schedule", override: "true" })),
      pick(decideAudit({ items: [blockItem], event: "workflow_dispatch", override: "true" })),
      pick(decideAudit({ items: [blockItem], event: "workflow_dispatch", override: "false" })),
      pick(decideAudit({ items: [warnItem], event: "workflow_dispatch", override: "true" })),
      pick(decideAudit({ items: [warnItem], toolErrors: [{ source: "index", label: "索引", message: "落ちた" }] })),
      pick(decisionForToolFailure()),
    ],
    [
      [true, true, false, true],
      [true, true, false, true],
      [false, true, true, true],
      [true, true, false, true],
      [false, false, false, true],
      [false, false, false, false],
      [false, false, false, false],
    ],
    "公開前の点検：止めるのは止める理由があるときだけ・印は手動の実行のときだけ効く・知らせるだけでは止めない・道具が落ちても止めない"
  );
  assertEqual(renderOutputs(decideAudit({ items: [blockItem] })), "block=true\nfound=true\ncompleted=true\noverridden=false\n", "公開前の点検：GITHUB_OUTPUT の行（block は 'true' か 'false'）");
  assertEqual(renderOutputs(decisionForToolFailure()), "block=false\nfound=false\ncompleted=false\noverridden=false\n", "公開前の点検：道具が落ちたときの GITHUB_OUTPUT（止めない）");

  // ---- 5. 知らせの文 ----
  const decision = decideAudit({ items: [blockItem, warnItem] });
  const summary = renderSummary({ items: [blockItem, warnItem], decision, groups: [{ label: "公式動画", findings: [1, 2] }], seconds: 1.2, today: TODAY, loadedFiles: 59 });
  assertEqual(
    ["**何が**", "**どこ**", "**なぜ直す**", "**直し方**", "公開を止める", "js/data/officialVideos.js の OFFICIAL_VIDEOS[3]", "知らせるだけ（公開は止めない・1件）"].map((text) => summary.includes(text)),
    [true, true, true, true, true, true, true],
    "公開前の点検：Summary に、止めた理由ごとの「何が・どこ・なぜ直す・直し方」と、知らせるだけの一覧がある"
  );
  const issue = renderIssueBody({ items: [blockItem, warnItem], decision }, { runUrl: "https://example.invalid/run/1" });
  const key = auditKey([blockItem, warnItem], decision);
  assertEqual(
    [issue.includes(`<!-- ${key} -->`), new RegExp(`${AUDIT_KEY_PREFIX}[0-9a-z-]+`).test(key), issue.includes("KNOWN_EXCEPTIONS"), issue.includes("audit_override") || issue.includes("止めずに公開する"), issue.includes("実行の記録：https://example.invalid/run/1"), /\$\{\{/.test(summary + issue)],
    [true, true, true, true, true, false],
    "公開前の点検：Issue に止めた理由・すること（直す・手元で確かめる・本当の例外だけ足す・止めずに公開する方法）・印があり、${{ を含まない"
  );
  const otherBlock = { ...blockItem, id: "OFFICIAL_VIDEOS[9]", message: "曲 ID x が無い" };
  assertEqual(
    [
      auditKey([blockItem, otherBlock], decision) === auditKey([otherBlock, blockItem, warnItem], decision),
      auditKey([blockItem], decision) === auditKey([{ ...blockItem, message: "別の文" }], decision),
      auditKey([blockItem], decision) === auditKey([blockItem], { ...decision, overridden: true }),
      auditKey([blockItem, warnItem], decision) === auditKey([blockItem], decision),
    ],
    [true, false, false, true],
    "公開前の点検：印は並びの順に左右されない・止める理由が変われば変わる・印で止めなかった回は別の印・知らせるだけの件は印に入れない"
  );
  const toolIssue = renderToolIssueBody([{ source: "index", label: "作り直し忘れの索引", message: "時間切れ" }]);
  assertEqual([toolIssue.includes("これだけでは公開を止めていません"), toolIssue.includes(`<!-- ${toolKey([{ source: "index", label: "作り直し忘れの索引", message: "時間切れ" }])} -->`), toolKey([]).startsWith(`${AUDIT_KEY_PREFIX}tool-`)], [true, true, true], "公開前の点検：道具の Issue は「止めていない」と書き、印を付ける");

  // ---- 6. データを書き換えない ----
  const snapshot = () => JSON.stringify([defaultAuditSources(), Object.entries(data.modules).map(([name, exports]) => [name, Object.entries(exports)])]);
  const before = snapshot();
  const fixture = { ROWS: [{ id: "a", date: "2026-02-30", url: " https://equal-love.jp/ " }, { id: "a" }] };
  const fixtureBefore = JSON.stringify(fixture);
  runAuditDataChecks({ today: TODAY, modules: { ...data.modules, "fixture.js": fixture } });
  runAuditDataChecks({ today: "2029-12-24", sources: { milestones: [base.milestones[0], base.milestones[0]] } });
  assertEqual([snapshot() === before, JSON.stringify(fixture) === fixtureBefore], [true, true], "公開前の点検：点検の前後で、データ（と見本）の中身が変わらない（読むだけ・消さない）");

  // ---- 7. ワークフロー ----
  const workflow = await readText(".github/workflows/deploy-pages.yml");
  if (!workflow) {
    assertEqual(workflow !== null, true, "公開前の点検：deploy-pages.yml が読める");
    return;
  }
  const steps = workflow.split(/\n {6}- name: /);
  const stepIndex = (name) => steps.findIndex((step) => step.startsWith(name));
  const auditAt = stepIndex("公開前のデータを点検する");
  const noticeAt = stepIndex("知らせる（Issue・公開前のデータ点検）");
  const auditStep = steps[auditAt] ?? "";
  const noticeStep = steps[noticeAt] ?? "";
  const publishStep = steps[stepIndex("公開するかを決める")] ?? "";
  const runOf = (step) => step.split(/\n {8}run: \|\n/)[1] ?? "";
  assertEqual(
    [auditAt > stepIndex("Node を用意"), stepIndex("Node を用意") > stepIndex("リポジトリを取得"), noticeAt === auditAt + 1, auditAt < stepIndex("YouTube のデータを作る"), stepIndex("YouTube のデータを作る") < stepIndex("公開するかを決める")],
    [true, true, true, true, true],
    "ワークフロー：点検の手順は「Node を用意」の後・データを取る前、その次が点検の知らせ"
  );
  assertEqual(
    [/\n {8}id: audit\n/.test(auditStep), /continue-on-error: true/.test(auditStep), /timeout-minutes: \d+/.test(auditStep), runOf(auditStep).includes('DIR="$RUNNER_TEMP/pre-publish-audit"'), runOf(auditStep).includes('--out-dir "$DIR"'), runOf(auditStep).includes('echo "block=false"')],
    [true, true, true, true, true, true],
    "ワークフロー：点検は id: audit・失敗しても次へ進む・時間の上限・結果は $RUNNER_TEMP・道具が落ちたら block=false"
  );
  assertEqual([runOf(auditStep).includes("${{"), runOf(noticeStep).includes("${{"), runOf(auditStep) !== "" && runOf(noticeStep) !== ""], [false, false, true], "ワークフロー：点検と知らせの run に ${{ }} を直接書かない（値は環境変数で受ける）");
  assertEqual(
    [noticeStep.includes(`TITLE="${AUDIT_ISSUE_TITLE}"`), noticeStep.includes(`TOOL_TITLE="${AUDIT_TOOL_ISSUE_TITLE}"`), noticeStep.includes(`grep -o '${AUDIT_KEY_PREFIX}[0-9a-z-]*'`), noticeStep.includes("回復しました"), /continue-on-error: true/.test(noticeStep)],
    [true, true, true, true, true],
    "ワークフロー：Issue の題・印の探し方が点検の道具と同じ・回復で閉じる・知らせの失敗で止めない"
  );
  const publishRun = runOf(publishStep);
  const dryAt = publishRun.indexOf('"$DRY_RUN" = "true"');
  const auditBranchAt = publishRun.indexOf('elif [ "$AUDIT_BLOCK" = "true" ]; then');
  assertEqual(
    [publishStep.includes("AUDIT_BLOCK: ${{ steps.audit.outputs.block }}"), dryAt >= 0 && auditBranchAt > dryAt, auditBranchAt >= 0 && auditBranchAt < publishRun.indexOf('"$NEWS_BLOCK" != "false"'), publishRun.slice(auditBranchAt, publishRun.indexOf("elif", auditBranchAt + 5)).includes('echo "deploy=false" >> "$GITHUB_OUTPUT"')],
    [true, true, true, true],
    "ワークフロー：「公開するかを決める」は AUDIT_BLOCK を環境変数で受け、dry_run の次に、'true' のときだけ deploy=false"
  );
  const overrideInput = (/\n {6}audit_override:\n([\s\S]*?)\n {6}\S/.exec(workflow) ?? ["", ""])[1];
  assertEqual([/type: boolean/.test(overrideInput), /default: false/.test(overrideInput), /required: false/.test(overrideInput)], [true, true, true], "ワークフロー：手動の入力 audit_override は真偽・既定 false（その1回だけ効く）");
}
