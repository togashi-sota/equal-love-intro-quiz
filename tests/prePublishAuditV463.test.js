// 【v463 audit11 新設】公開前のデータ点検（2026-12-24・本人の依頼【2】「公開前のデータ自動点検」）。
//   1. 重さの決まり（scripts/checks/prePublishAuditCore.mjs の gateOf）：止める（block）のは重大な食い違いだけ。書き漏れ・揺れ・候補は知らせるだけ
//   2. 足した点検（tools/data-check/auditChecks.mjs）：今のデータで止める理由 0 件・見本の食い違いで止める・止めない見本は止めない
//   3. 日がたつだけで止める理由は増えない（3年後の今日）・明日の日付の発表は、あさってには止めない
//   4. 止めるかの決まり（decideAudit）：手動の実行の印（audit_override）は workflow_dispatch のときだけ・道具が落ちても止めない
//   5. 知らせの文（Summary・Issue）：「何が・どこ・なぜ直す・直し方」と印・印は並びの順に左右されない
//   6. データを書き換えない（点検の前後で、データの写しが同じ）
//   7. ワークフロー（.github/workflows/deploy-pages.yml）：点検の手順（id: audit）の場所・止める分岐・run に ${{ }} が無い
//   【v465 audit12】4・5・7 を「点検できていない日（道具の失敗）も公開を止める・3つの分け方（block・warn・incomplete）・例外は audit_override の1回だけ」に合わせた
//     （v463 の「道具が落ちても止めない」の確かめは、本人の依頼【5】で意図して変えた。変えた期待値は v465\audit12\NOTES.md に一覧）
//   【v466 wf13】8. 架空のデータが本番に混ざらない（tools/data-check/fakeDataChecks.mjs）：撮影・試験用の再生記念・架空の宛先・js/data の再生回数・
//     撮影用と API のデータのファイル・公開の直前の YouTube のデータの本物の確かめ。今のデータで 0 件・見本で止める／知らせるだけ
// データは読むだけ。Firebase・端末の保存場所・外の通信には触れない（同じサイトのファイルを fetch で読むだけ）。
import { runAuditDataChecks, defaultAuditSources, HTTPS_HOSTS } from "../tools/data-check/auditChecks.mjs";
import { runFakeDataChecks, checkMilestonesForFakeData, checkModulesForFakeData, checkDataFilesForFakeData, checkPublishedApiData, isFakeHost } from "../tools/data-check/fakeDataChecks.mjs";
import { runDataChecks, INCOMPLETE } from "../tools/data-check/checks.mjs";
import { runPropagationChecks } from "../tools/data-check/propagationChecks.mjs";
import * as AUDIT_CORE from "../scripts/checks/prePublishAuditCore.mjs";
import {
  AUDIT_ISSUE_TITLE,
  AUDIT_TOOL_ISSUE_TITLE,
  AUDIT_TOOL_ISSUE_LEGACY_TITLE,
  AUDIT_KEY_PREFIX,
  AUDIT_STATUS,
  EXPECTED_SOURCES,
  GATE,
  OUTPUT_KEYS,
  auditKey,
  classifyFindings,
  decideAudit,
  decisionForToolFailure,
  findMissingChecks,
  gateOf,
  isOverrideRequest,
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
  // 【v466 wf13】この見本の宛先 example.org（試験用に決められた名前）は、足した「架空のデータ」の点検（area: fake）が止める（本番の js/data に入れば架空のリンクになる）。
  //   リンクの点検の期待は v465 のまま（架空のデータの点検の分を除いて比べる）。架空のデータの点検が見つけることは別に確かめる
  const notFake = (findings) => findings.filter((finding) => finding.area !== "fake");
  assertEqual(levelsOf(notFake(ofFile(softLinks, FIXTURE))), ["info:link", "warn:link", "warn:link", "warn:link", "warn:link", "warn:link"], "公開前の点検：アプリの中のページは見ない・空・空白・重複・https で開けるサイトの http は知らせるだけ・ほかの http はファイルごとに参考1件");
  assertEqual(blocks({ findings: notFake(softLinks.findings) }), false, "公開前の点検：知らせるだけのリンクでは公開を止めない");
  assertEqual([ofFile(softLinks, FIXTURE).filter((finding) => finding.area === "fake").map((finding) => finding.level), blocks(softLinks)], [["error", "error", "error", "error", "error", "error"], true], "公開前の点検（v466）：同じ見本の example.org の宛先6か所は、架空のデータの点検が止める（試験用の宛先を本番の js/data に入れない）");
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
  const toolError = { source: "index", label: "索引", message: "落ちた" };
  const pick = (decision) => [decision.block, decision.found, decision.overridden, decision.completed, decision.status];
  assertEqual(
    [
      pick(decideAudit({ items: [blockItem, warnItem], event: "push" })),
      pick(decideAudit({ items: [blockItem], event: "schedule", override: "true" })),
      pick(decideAudit({ items: [blockItem], event: "workflow_dispatch", override: "true" })),
      pick(decideAudit({ items: [blockItem], event: "workflow_dispatch", override: "false" })),
      pick(decideAudit({ items: [warnItem], event: "workflow_dispatch", override: "true" })),
      pick(decideAudit({ items: [] })),
    ],
    [
      [true, true, false, true, AUDIT_STATUS.BLOCK],
      [true, true, false, true, AUDIT_STATUS.BLOCK],
      [false, true, true, true, AUDIT_STATUS.BLOCK],
      [true, true, false, true, AUDIT_STATUS.BLOCK],
      [false, false, false, true, AUDIT_STATUS.WARN],
      [false, false, false, true, AUDIT_STATUS.OK],
    ],
    "公開前の点検：重大な食い違いで止める・印は手動の実行のときだけ効く・軽い警告では止めない（status は block・warn・ok）"
  );
  // 【v465 audit12】点検できていない（道具が落ちた）日は止める（v463 は止めなかった。本人の依頼【5】で変えた）
  assertEqual(
    [
      pick(decideAudit({ items: [warnItem], toolErrors: [toolError] })),
      pick(decideAudit({ items: [warnItem], toolErrors: [toolError], event: "schedule" })),
      pick(decideAudit({ items: [warnItem], toolErrors: [toolError], event: "push", override: "true" })),
      pick(decideAudit({ items: [warnItem], toolErrors: [toolError], event: "workflow_dispatch", override: "true" })),
      pick(decideAudit({ items: [blockItem], toolErrors: [toolError], event: "push" })),
      pick(decisionForToolFailure()),
      pick(decisionForToolFailure({ event: "schedule", override: "true" })),
      pick(decisionForToolFailure({ event: "workflow_dispatch", override: "true" })),
    ],
    [
      [true, false, false, false, AUDIT_STATUS.INCOMPLETE],
      [true, false, false, false, AUDIT_STATUS.INCOMPLETE],
      [true, false, false, false, AUDIT_STATUS.INCOMPLETE],
      [false, false, true, false, AUDIT_STATUS.INCOMPLETE],
      [true, true, false, false, AUDIT_STATUS.BLOCK],
      [true, false, false, false, AUDIT_STATUS.INCOMPLETE],
      [true, false, false, false, AUDIT_STATUS.INCOMPLETE],
      [false, false, true, false, AUDIT_STATUS.INCOMPLETE],
    ],
    "公開前の点検（v465）：点検できていない日（道具の一部・スクリプトそのものが落ちた）は止める（status=incomplete）・印は手動の実行のときだけ効く・食い違いと道具の失敗が両方の日は status=block・completed=false"
  );
  assertEqual(
    [isOverrideRequest("workflow_dispatch", "true"), isOverrideRequest("workflow_dispatch", true), isOverrideRequest("workflow_dispatch", "false"), isOverrideRequest("workflow_dispatch", ""), isOverrideRequest("push", "true"), isOverrideRequest("schedule", "true"), isOverrideRequest("workflow_dispatch", " true")],
    [true, true, false, false, false, false, false],
    "公開前の点検：audit_override の印は、手動の実行で値がちょうど true のときだけ（bash の [ = \"true\" ] と同じ）"
  );
  assertEqual(renderOutputs(decideAudit({ items: [blockItem] })), "block=true\nfound=true\ncompleted=true\noverridden=false\nstatus=block\n", "公開前の点検：GITHUB_OUTPUT の行（block は 'true' か 'false'・status は分け方）");
  assertEqual(renderOutputs(decideAudit({ items: [warnItem] })), "block=false\nfound=false\ncompleted=true\noverridden=false\nstatus=warn\n", "公開前の点検：軽い警告だけの日の GITHUB_OUTPUT（止めない）");
  assertEqual(renderOutputs(decisionForToolFailure()), "block=true\nfound=false\ncompleted=false\noverridden=false\nstatus=incomplete\n", "公開前の点検（v465）：道具が落ちたときの GITHUB_OUTPUT（点検できていない → 止める）");
  assertEqual(
    [OUTPUT_KEYS, renderOutputs(decisionForToolFailure()).trim().split("\n").map((line) => line.split("=")[0]), Object.values(AUDIT_STATUS).sort()],
    [["block", "found", "completed", "overridden", "status"], ["block", "found", "completed", "overridden", "status"], ["block", "incomplete", "ok", "warn"]],
    "公開前の点検：出力の名前は5つ（この順）・分け方は4つ"
  );
  // 黙って飛ばされた点検は「最後まで動いた」と数えない
  const allGroups = EXPECTED_SOURCES.map((source) => ({ source, findings: [] }));
  assertEqual(
    [
      findMissingChecks({ groups: allGroups }),
      findMissingChecks({ groups: allGroups.filter((group) => group.source !== "index") }),
      findMissingChecks({ groups: allGroups.filter((group) => group.source !== "audit"), toolErrors: [{ source: "audit", label: "x", message: "読めない" }] }),
      findMissingChecks({ groups: [{ source: "load", findings: [{ level: "error", area: "load" }] }] }),
      findMissingChecks({ groups: [{ source: "load", findings: [{ level: "warn", area: "load" }] }] }),
    ],
    [[], ["index"], [], [], EXPECTED_SOURCES.filter((source) => source !== "load")],
    "公開前の点検（v465）：結果も失敗の記録も無い点検を見つける（読み込みで止めた日は、わざと飛ばすので数えない）"
  );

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
  const indexError = [{ source: "index", label: "作り直し忘れの索引", message: "時間切れ" }];
  const toolIssue = renderToolIssueBody(indexError);
  const toolIssueOverridden = renderToolIssueBody(indexError, { overridden: true });
  assertEqual(
    [
      toolIssue.startsWith(`## ${AUDIT_TOOL_ISSUE_TITLE}\n`),
      toolIssue.includes("この回は公開しませんでした（サイトは前のまま）"),
      toolIssue.includes("重大なデータの食い違い」ではなく"),
      toolIssue.includes("audit_override"),
      toolIssue.includes("自動でやり直します"),
      toolIssue.includes(`<!-- ${toolKey(indexError)} -->`),
      toolKey([]).startsWith(`${AUDIT_KEY_PREFIX}tool-`),
      toolIssue.includes("これだけでは公開を止めていません"),
    ],
    [true, true, true, true, true, true, true, false],
    "公開前の点検（v465）：道具の Issue は「点検できなかったので公開しなかった」「食い違いではない」「自動でやり直す」「急ぐときは audit_override」と書き、印を付ける（v463 の「止めていない」は書かない）"
  );
  assertEqual(
    [toolIssueOverridden.includes("この1回は点検できていないまま公開しました"), toolIssueOverridden.includes("この回は公開しませんでした"), toolKey(indexError) === toolKey(indexError, { overridden: true }), toolIssueOverridden.includes(`<!-- ${toolKey(indexError, { overridden: true })} -->`)],
    [true, false, false, true],
    "公開前の点検（v465）：印で止めなかった回の道具の Issue は「点検できていないまま公開した」と書き、別の印（同じ知らせにまとめない）"
  );
  assertEqual([AUDIT_TOOL_ISSUE_TITLE === AUDIT_TOOL_ISSUE_LEGACY_TITLE, AUDIT_TOOL_ISSUE_LEGACY_TITLE, AUDIT_ISSUE_TITLE], [false, "公開前のデータ点検：点検の道具が途中で終わりました", "公開前のデータ点検：公開を止めました"], "公開前の点検（v465）：道具の Issue の題を変えた（v463 の題は閉じるために覚えておく）・食い違いの Issue の題は今までどおり");
  // Summary の結果の1行と分け方（3つをはっきり分ける）
  const summaryOf = (items, toolErrors = [], extra = {}) => renderSummary({ items, decision: decideAudit({ items, toolErrors, ...extra }), groups: [], toolErrors, today: TODAY });
  const sBlock = summaryOf([blockItem]);
  const sWarn = summaryOf([warnItem]);
  const sOk = summaryOf([]);
  const sTool = summaryOf([warnItem], [toolError]);
  const sToolOverride = summaryOf([], [toolError], { event: "workflow_dispatch", override: "true" });
  const sBoth = summaryOf([blockItem], [toolError]);
  assertEqual(
    [
      sBlock.includes("**重大なデータの食い違い 1件 → 公開を止める**"),
      sBlock.includes("#### 重大なデータの食い違い（公開を止める理由・1件）"),
      sWarn.includes("軽い警告だけ。公開は止めない") && sWarn.includes("#### 軽い警告：知らせるだけ（公開は止めない・1件）"),
      sOk.includes("公開を止める食い違いは無い（問題なし）"),
      sTool.includes("**点検できていない（道具の失敗）→ 公開を止める**") && sTool.includes("#### 点検できていない部分（道具の失敗・1件。データの食い違いではない）") && sTool.includes("この回は公開しない（サイトは前のまま）"),
      sToolOverride.includes("点検できていない部分（道具の失敗）があるが、**手動の実行の印（audit_override）で、この1回は止めずに公開する**"),
      sBoth.includes("重大なデータの食い違い 1件 → 公開を止める**（点検できていない部分もある）"),
      [sBlock, sWarn, sOk, sTool].every((text) => text.includes("分け方：**重大なデータの食い違い（block）**＝公開を止める／**軽い警告（warn）**＝知らせるだけ")),
    ],
    [true, true, true, true, true, true, true, true],
    "公開前の点検（v465）：Summary の結果の1行で、重大な食い違い・軽い警告・点検できていない・問題なし・印で止めない、を書き分け、分け方の説明を毎回出す"
  );
  const issueBoth = renderIssueBody({ items: [blockItem], decision: decideAudit({ items: [blockItem], toolErrors: [toolError] }) });
  assertEqual([issueBoth.includes("「重大なデータの食い違い（block）」"), issueBoth.includes("点検できていない部分もあります"), issue.includes("点検できていない部分もあります")], [true, true, false], "公開前の点検（v465）：食い違いの Issue に「重大なデータの食い違い」と書き、道具の失敗もある日はそう書く");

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
  const auditRun = runOf(auditStep);
  assertEqual(
    [/\n {8}id: audit\n/.test(auditStep), /continue-on-error: true/.test(auditStep), /timeout-minutes: \d+/.test(auditStep), auditRun.includes('DIR="$RUNNER_TEMP/pre-publish-audit"'), auditRun.includes('--out-dir "$DIR"')],
    [true, true, true, true, true],
    "ワークフロー：点検は id: audit・失敗しても次へ進む・時間の上限・結果は $RUNNER_TEMP"
  );
  // 【v465 audit12】道具が落ちた・時間切れ・出力が欠けたときは「点検できていない」として止める（印のときだけ止めない）
  const stepMinutes = Number((/timeout-minutes: (\d+)/.exec(auditStep) ?? [])[1]);
  const innerSeconds = Number((/AUDIT_TIME_LIMIT_SECONDS: "(\d+)"/.exec(auditStep) ?? [])[1]);
  assertEqual(
    [
      auditRun.includes('timeout --kill-after=10s "${AUDIT_TIME_LIMIT_SECONDS:-150}s" node scripts/checks/pre-publish-audit.mjs'),
      innerSeconds > 0 && innerSeconds + 10 < stepMinutes * 60,
      auditRun.includes('if [ "$EVENT_NAME" = "workflow_dispatch" ] && [ "$AUDIT_OVERRIDE_REQUEST" = "true" ]; then OVERRIDE=true; fi'),
      auditRun.includes('if [ "$OVERRIDE" = "true" ]; then BLOCK=false; else BLOCK=true; fi'),
      auditRun.includes('echo "block=$BLOCK"') && auditRun.includes('echo "status=incomplete"') && auditRun.includes('echo "completed=false"'),
      auditRun.includes('echo "block=false"'),
      auditRun.includes(`for KEY in ${OUTPUT_KEYS.join(" ")}; do`),
      auditRun.includes(`status=(${[AUDIT_STATUS.OK, AUDIT_STATUS.WARN, AUDIT_STATUS.BLOCK, AUDIT_STATUS.INCOMPLETE].join("|")})`),
      auditRun.includes('[ "$(wc -l < "$F" | tr -d \' \')" = "5" ]') && OUTPUT_KEYS.length === 5,
      auditRun.includes('rm -f "$DIR/outputs.txt"'),
    ],
    [true, true, true, true, true, false, true, true, true, true],
    "ワークフロー（v465）：点検は timeout の中で動かし（手順の上限より短い）、落ちた・時間切れ・出力が欠けた／形が違うときは status=incomplete・block=true（印〈手動の実行〉のときだけ false）。出力の名前と値は点検の道具と同じ"
  );
  assertEqual([runOf(auditStep).includes("${{"), runOf(noticeStep).includes("${{"), runOf(auditStep) !== "" && runOf(noticeStep) !== ""], [false, false, true], "ワークフロー：点検と知らせの run に ${{ }} を直接書かない（値は環境変数で受ける）");
  const noticeRun = runOf(noticeStep);
  assertEqual(
    [
      noticeStep.includes(`TITLE="${AUDIT_ISSUE_TITLE}"`),
      noticeStep.includes(`TOOL_TITLE="${AUDIT_TOOL_ISSUE_TITLE}"`),
      noticeStep.includes(`LEGACY_TOOL_TITLE="${AUDIT_TOOL_ISSUE_LEGACY_TITLE}"`),
      noticeStep.includes(`grep -o '${AUDIT_KEY_PREFIX}[0-9a-z-]*'`),
      noticeStep.includes("回復しました"),
      /continue-on-error: true/.test(noticeStep),
      noticeStep.includes("AUDIT_OVERRIDDEN: ${{ steps.audit.outputs.overridden }}"),
      noticeRun.indexOf('if [ "$AUDIT_FOUND" = "true" ]') >= 0 && noticeRun.indexOf('if [ "$AUDIT_FOUND" = "true" ]') < noticeRun.indexOf('if [ "$AUDIT_COMPLETED" != "true" ]'),
      noticeRun.includes('close_issue "$LEGACY_TOOL_TITLE"'),
      noticeRun.includes('grep -qF -- "$KEY -->"') && !noticeRun.includes('grep -q "$KEY"'),
    ],
    [true, true, true, true, true, true, true, true, true, true],
    "ワークフロー：Issue の題・印の探し方が点検の道具と同じ・回復で閉じる・知らせの失敗で止めない・（v465）食い違いは道具が一部落ちた回でも知らせる・v463 の題の Issue は閉じる・前と同じ印かは「印 -->」のまるごと一致で見る（tool-crash と tool-crash-overridden を取り違えない）"
  );
  const publishRun = runOf(publishStep);
  const dryAt = publishRun.indexOf('"$DRY_RUN" = "true"');
  const auditBranchAt = publishRun.indexOf('elif [ "$AUDIT_BLOCK" != "false" ]; then');
  const newsBranchAt = publishRun.indexOf('elif [ "$NEWS_BLOCK" != "false" ]; then');
  assertEqual(
    [
      publishStep.includes("AUDIT_BLOCK: ${{ steps.audit.outputs.block }}"),
      publishStep.includes("AUDIT_STATUS: ${{ steps.audit.outputs.status }}"),
      dryAt >= 0 && auditBranchAt > dryAt,
      auditBranchAt >= 0 && auditBranchAt < newsBranchAt,
      publishRun.slice(auditBranchAt, newsBranchAt).includes('echo "deploy=false" >> "$GITHUB_OUTPUT"'),
      publishRun.slice(auditBranchAt, newsBranchAt).includes("deploy=true"),
      publishRun.includes('elif [ "$AUDIT_BLOCK" = "true" ]; then'),
    ],
    [true, true, true, true, true, false, false],
    "ワークフロー（v465）：「公開するかを決める」は dry_run の次（最新情報・カレンダーより前。順番は v463 のまま）に、AUDIT_BLOCK が 'false' でなければ（true・空・おかしな値）deploy=false"
  );
  const ytexpiryStep = steps[stepIndex("YouTube のデータの期限の守り")] ?? "";
  assertEqual([ytexpiryStep.includes("AUDIT_STATUS: ${{ steps.audit.outputs.status }}"), runOf(ytexpiryStep).includes('--audit-status "$AUDIT_STATUS"')], [true, true], "ワークフロー（v465）：期限の守りに点検の分け方（status）を渡す（v465：点検できていないだけの回は HEAD の強制を許す／v466：HEAD は出さず控えから）");
  const overrideInput = (/\n {6}audit_override:\n([\s\S]*?)\n {6}\S/.exec(workflow) ?? ["", ""])[1];
  assertEqual([/type: boolean/.test(overrideInput), /default: false/.test(overrideInput), /required: false/.test(overrideInput)], [true, true, true], "ワークフロー：手動の入力 audit_override は真偽・既定 false（その1回だけ効く）");

  // ---- 8.【v466 wf13】架空のデータが本番に混ざらない ----
  await testFakeData({ base, run, data, real });
}

// 【v466 wf13】8. 架空のデータ（撮影・試験用）が本番に混ざらない
//   重さ：git の中のデータ（js/data・git に入ったファイル）の架空の印は止める（block）。手元だけのファイルは知らせるだけ（warn）。
//   公開の直前に作るファイル（再生回数・出演図鑑・索引）は、止めずにそのファイル・項目だけ外す（ほかの更新まで止めない。scripts/youtube/expiry-guard.mjs）
async function testFakeData({ base, run, data, real }) {
  const fakeOf = (findings) => findings.filter((finding) => finding.area === "fake");
  // 今のデータ：0 件（本物の再生記念・番組の説明の「架空」の文〈groupActivities.js〉は止めない）
  assertEqual(fakeOf(real.findings).map((finding) => `${finding.file} ${finding.id}：${finding.message}`), [], "架空のデータ（v466）：今のデータで、架空のデータの点検の食い違いが 0 件（js/data 全体・再生記念）");
  assertEqual(runFakeDataChecks({ milestones: base.milestones, modules: data.modules }).length, 0, "架空のデータ（v466）：本物の再生記念（出典は公式 X・レーベルのプレスリリース・公式サイト）は通る");
  // 撮影で使った形の架空の再生記念（v465 gal12 の道具と同じ形）
  const [first] = base.milestones;
  const fakeMilestone = { ...first, views: 100_000_000, source: { type: "test", label: "テスト用の架空の発表", url: "https://example.com/mv-gallery-test" } };
  const withFake = run({ milestones: [...base.milestones, fakeMilestone] });
  const fakeFound = fakeOf(withFake.findings);
  assertEqual(
    [fakeFound.filter((finding) => finding.level === "error").length >= 3, fakeFound.some((finding) => finding.message.includes("出典の種類が「test」")), fakeFound.some((finding) => finding.message.includes("「テスト用」")), fakeFound.some((finding) => finding.message.includes("example.com")), blocks(withFake)],
    [true, true, true, true, true],
    "架空のデータ（v466）：撮影用の架空の再生記念（出典の種類 test・「テスト用」・example.com）は公開を止める"
  );
  const unknownType = checkMilestonesForFakeData([{ ...first, source: { ...first.source, type: "official-instagram" } }]);
  assertEqual(unknownType.map((finding) => finding.level), ["warn"], "架空のデータ（v466）：決めていない出典の種類は知らせるだけ（新しい本物の種類かもしれない）");
  // js/data 全体：架空の宛先・再生回数の項目
  const modules = checkModulesForFakeData({ "x.js": { LINKS: [{ url: "https://foo.example.com/a" }, { url: "http://localhost:9983/x" }, { url: "https://www.youtube.com/watch?v=abc" }], STATS: [{ id: "a", viewCount: 5 }] } });
  assertEqual(modules.map((finding) => `${finding.level}:${finding.id}`), ["error:LINKS[0].url", "error:LINKS[1].url", "error:STATS[0].viewCount"], "架空のデータ（v466）：js/data の架空の宛先（example・localhost）と YouTube の統計の項目（viewCount）は止める（本物の宛先は通す）");
  assertEqual([isFakeHost("example.com"), isFakeHost("a.example.org"), isFakeHost("x.invalid"), isFakeHost("127.0.0.1"), isFakeHost("equal-love.jp"), isFakeHost("examples.co.jp"), isFakeHost("")], [true, true, true, true, false, false, false], "架空のデータ（v466）：架空・試験用の宛先の見分け（似た本物の名前は通す）");
  // js/data・data/ のファイル
  const files = (present, tracked) => checkDataFilesForFakeData({ present, tracked, contents: { "data/official-video-stats.json": { source: "youtube-data-api-v3", note: "撮影用の架空のデータ（gal12）", videos: {} } } });
  const shot = files(["js/data/fake_stats.json", "data/official-video-stats.json"], new Set(["js/data/fake_stats.json", "data/official-video-stats.json"]));
  const local = files(["js/data/fake_stats.json", "data/official-video-stats.json"], new Set());
  const noGit = files(["data/official-video-stats.json"], null);
  assertEqual(
    [shot.map((finding) => finding.level), local.map((finding) => finding.level), noGit.map((finding) => finding.level), local[1].message.includes("撮影用"), files(["js/data/songs.js", "data/review/decisions.json"], new Set(["js/data/songs.js"])).length],
    [["error", "error"], ["warn", "warn"], ["error"], true, 0],
    "架空のデータ（v466）：撮影用の名前・API のデータのファイルは、git にあれば止める・手元だけなら知らせる・git が読めなければ止める側。ふつうのファイルは何も言わない"
  );
  // 公開の直前の YouTube のデータの本物の確かめ（scripts/youtube/expiry-guard.mjs・safe-copy.mjs が使う）
  const NOW = new Date("2027-01-20T03:00:00.000Z");
  const at = (days) => new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000).toISOString();
  const stats = (extra = {}) => ({ schema: 1, source: "youtube-data-api-v3", fetchedAt: at(1), videos: { AAAAAAAAAAA: { viewCount: 10, fetchedAt: at(1) }, BBBBBBBBBBB: { viewCount: 20, fetchedAt: at(2) } }, ...extra });
  const known = ["AAAAAAAAAAA"];
  const realStats = checkPublishedApiData("stats", stats(), { now: NOW, knownVideoIds: ["AAAAAAAAAAA", "BBBBBBBBBBB"] });
  const unknownId = checkPublishedApiData("stats", stats(), { now: NOW, knownVideoIds: known });
  const futureEntry = checkPublishedApiData("stats", stats({ videos: { AAAAAAAAAAA: { viewCount: 1, fetchedAt: new Date(NOW.getTime() + 3 * 60 * 60 * 1000).toISOString() } } }), { now: NOW });
  const shotStats = checkPublishedApiData("stats", stats({ note: "撮影用の架空のデータ（gal12）" }), { now: NOW });
  const otherSource = checkPublishedApiData("stats", stats({ source: "test" }), { now: NOW });
  assertEqual(
    [realStats.ok && !realStats.dropIds.length, unknownId.ok, unknownId.dropIds, futureEntry.dropIds, shotStats.ok, shotStats.errors.join("").includes("撮影用"), otherSource.ok, checkPublishedApiData("stats", null).ok],
    [true, true, ["BBBBBBBBBBB"], ["AAAAAAAAAAA"], false, true, false, false],
    "架空のデータ（v466）：再生回数は本物の取得の印（source）が要る・撮影用の印は外す・アプリが知らない動画 ID と未来の日時の数字はその本だけ外す"
  );
  const appearances = (extra = {}) => ({ schema: 1, source: "YouTube Data API v3", fetchedAt: at(1), videos: [], ...extra });
  assertEqual(
    [checkPublishedApiData("appearances", appearances(), { now: NOW }).ok, checkPublishedApiData("appearances", appearances({ source: "fixture" }), { now: NOW }).ok, checkPublishedApiData("appearances", appearances({ note: "ダミーの出演" }), { now: NOW }).ok, checkPublishedApiData("appearances", appearances({ fetchedAt: "昨日" }), { now: NOW }).ok],
    [true, false, false, false],
    "架空のデータ（v466）：出演図鑑は本物の取得の印・日時が要る（ダミーの印・読めない日時は外す）"
  );
  const feed = { items: [
    { key: "mv:AAAAAAAAAAA", kind: "mv", source: { url: "https://www.youtube.com/watch?v=AAAAAAAAAAA" }, fetchedAt: at(1) },
    { key: "mv:BBBBBBBBBBB", kind: "mv", source: { url: "https://example.com/watch" }, fetchedAt: at(1) },
    { key: "mv:CCCCCCCCCCC", kind: "mv", source: { url: "https://youtu.be/CCCCCCCCCCC" }, expiresAt: at(-20) },
    { key: "mv:DDDDDDDDDDD", kind: "mv", source: { url: "https://youtu.be/DDDDDDDDDDD" } },
    { key: "news:1", kind: "news", source: { url: "https://example.com/news" } },
  ] };
  assertEqual(checkPublishedApiData("feed", feed, { now: NOW }).dropKeys, ["mv:BBBBBBBBBBB", "mv:DDDDDDDDDDD"], "架空のデータ（v466）：索引は MV の項目だけ見る（YouTube でない宛先・日時の無い項目は外す。期限だけの古い形は残す。公式サイトの項目は見ない）");
  // 1段目の道具だけで動く（2段目の scripts に頼らない。2段階の公開の1段目でも読める）
  const fakeText = (await (await fetch("./tools/data-check/fakeDataChecks.mjs", { cache: "no-store" })).text()) ?? "";
  assertEqual(/^import\s/m.test(fakeText), false, "架空のデータ（v466）：点検の本体（tools/data-check/fakeDataChecks.mjs）は何も import しない（1段目だけの版・壊れた js/data の日でも読める）");
  // 知らせの文（2段目の点検の道具が v466 のときだけ。v465 の2段目には「架空のデータ」の説明がまだ無い）
  if (AUDIT_CORE.AREA_GUIDE?.fake) {
    assertEqual([AUDIT_CORE.AREA_GUIDE.fake.label, AUDIT_CORE.AREA_GUIDE.fake.file.includes("fakeDataChecks.mjs") || AUDIT_CORE.AREA_GUIDE.fake.file.includes("js/data")], ["架空のデータ", true], "架空のデータ（v466）：点検の知らせに「架空のデータ」の何が・どこ・直し方の説明がある");
  }
}
