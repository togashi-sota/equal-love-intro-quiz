// 【v466 wf13】公開物の控え（YouTube API のデータを含まない）と、期限の日の「最後に正常に公開した版」からの公開（2026-12-26 本人の依頼【5】）。
// 確かめること（判断の部品 scripts/youtube/safeCopyCore.mjs だけ。通信・ファイル・git には触れない）：
//   1. 公開物に入る場所（dev・tests・tests.html・scripts・「.」で始まる名前は入れない）・索引から MV の項目を外す
//   2. 控えを作る計画：git に無い決めていないファイル・git に入った API のデータ・コミットが読めない・index.html／sw.js が無い・ファイルが少ない → 作らない。
//      控えに API のデータのファイルを入れない・索引は MV の項目を外した形の指紋
//   3. 取り出した控えの確かめ：形・作った日時・数・index.html と sw.js・API のデータが無い・公開しない場所が無い・指紋・成果物の中のファイル・索引の MV の項目
//   4. 作り直した版と控えの比べ・控えの候補の選び方（成功した公開の実行・master・このワークフロー・新しい順に3つ）・公開中のサイトと同じ版か
//   5. Summary・Issue の文：題・再生回数を書かない・できなかったときは「手動の対応が要ります（期限まであと N 日）」とすること
//   6. ワークフローと同じ決まり（除外するフォルダ・git に無くてよいファイル・成果物の名前と35日）
// 【2段階の公開】1段目（tests）だけが入った版では scripts/youtube/safeCopyCore.mjs とワークフローの手順がまだ無い。
//   ワークフローに id: safecopy_restore があるときだけ確かめる（あるのに safeCopyCore.mjs が読めなければ失敗にする）。
import { assertEqual } from "./test-utils.js";

let core = null;
let guard = null;
const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date("2027-01-20T03:00:00.000Z");
const SHA = "0123456789abcdef0123456789abcdef01234567";
const OTHER_SHA = "fedcba9876543210fedcba9876543210fedcba98";
const hex = (n) => n.toString(16).padStart(64, "0");
const SECRET_TITLE = "＝LOVE『控えテストの曲』MV";

// 合成の公開物（本物のファイルではない）：index.html・sw.js・js/ の 120 ファイルと、git に無い5つ
function publishFiles({ extra = [] } = {}) {
  const files = [
    { path: "index.html", size: 10, sha256: hex(1) },
    { path: "sw.js", size: 20, sha256: hex(2) },
    ...Array.from({ length: 120 }, (_, i) => ({ path: `js/part${i}.js`, size: 30 + i, sha256: hex(100 + i) })),
    { path: "data/official-news.json", size: 40, sha256: hex(3) },
    { path: "data/official-schedule.json", size: 50, sha256: hex(4) },
    { path: "data/auto-feed.json", size: 60, sha256: hex(5) },
    { path: "data/youtube-appearances.json", size: 70, sha256: hex(6) },
    { path: "data/official-video-stats.json", size: 80, sha256: hex(7) },
    ...extra,
  ];
  return files;
}
const TRACKED = new Set(["index.html", "sw.js", ...Array.from({ length: 120 }, (_, i) => `js/part${i}.js`)]);
const STORED = { "data/official-news.json": { size: 40, sha256: hex(3) }, "data/official-schedule.json": { size: 50, sha256: hex(4) }, "data/auto-feed.json": { size: 55, sha256: hex(8) } };

function makeManifest(overrides = {}) {
  const plan = core.planSafeCopy({ publishFiles: publishFiles(), tracked: TRACKED, storedHashes: STORED, sha: SHA, runId: "111", createdAt: new Date(NOW.getTime() - 3 * DAY).toISOString(), feedMvRemoved: 2 });
  return { ...plan.manifest, ...overrides };
}
const goodEntries = ["manifest.json", "data/official-news.json", "data/official-schedule.json", "data/auto-feed.json"];
const goodStored = { "data/official-news.json": { size: 40, sha256: hex(3) }, "data/official-schedule.json": { size: 50, sha256: hex(4) }, "data/auto-feed.json": { size: 55, sha256: hex(8), mvItems: 0 } };

function testPaths() {
  const p = core.isPublishedPath;
  assertEqual(
    [p("index.html"), p("js/a.js"), p("data/auto-feed.json"), p("dev/x.html"), p("tests/a.test.js"), p("tests.html"), p("scripts/youtube/x.mjs"), p(".github/workflows/x.yml"), p("js/.hidden"), p(".nojekyll"), p("tools/data-check/README.md"), p("")],
    [true, true, true, false, false, false, false, false, false, false, true, false],
    "控え：公開物に入る場所は、ワークフローの除外（dev・tests・tests.html・scripts）と upload-pages-artifact の除外（「.」で始まる名前）と同じ"
  );
  const feed = { schema: 1, items: [{ key: "mv:a", kind: "mv", title: SECRET_TITLE }, { key: "news:1", kind: "news" }, { key: "mv:b", kind: "mv" }], ledger: { "mv:a": "2027-01-01" } };
  const stripped = core.stripFeedForSafeCopy(feed);
  assertEqual([stripped.removed, stripped.data.items.map((item) => item.key), JSON.stringify(stripped.data).includes(SECRET_TITLE), stripped.data.ledger["mv:a"], core.countMvItems(feed), core.countMvItems(stripped.data), core.countMvItems(null)], [2, ["news:1"], false, "2027-01-01", 2, 0, 0], "控え：索引から MV の項目（題・公開日）だけを外す（公式サイトの項目と、動画 ID と日時だけの台帳は残す）");
}

function testPlan() {
  const plan = core.planSafeCopy({ publishFiles: publishFiles(), tracked: TRACKED, storedHashes: STORED, sha: SHA, runId: "111", createdAt: NOW.toISOString(), feedMvRemoved: 2 });
  const files = plan.manifest.files;
  assertEqual(
    [plan.ok, plan.errors, plan.stored, plan.manifest.fileCount, Boolean(files["data/youtube-appearances.json"]), Boolean(files["data/official-video-stats.json"]), files["data/auto-feed.json"].sha256 === hex(8), files["index.html"].sha256 === hex(1), plan.manifest.sha, plan.manifest.kind, plan.manifest.excluded],
    [true, [], ["data/official-news.json", "data/official-schedule.json", "data/auto-feed.json"], 125, false, false, true, true, SHA, core.SAFE_COPY_KIND, ["dev", "tests", "tests.html", "scripts"]],
    "控え：公開物の指紋の一覧を作る。出演図鑑・再生回数は入れない・索引は MV の項目を外した形の指紋・git に無い3つだけを入れる"
  );
  const bad = (input) => core.planSafeCopy({ publishFiles: publishFiles(), tracked: TRACKED, storedHashes: STORED, sha: SHA, ...input }).errors.join("／");
  const strange = bad({ publishFiles: publishFiles({ extra: [{ path: "data/fake_stats.json", size: 1, sha256: hex(9) }] }) });
  const apiInGit = bad({ tracked: new Set([...TRACKED, "data/official-video-stats.json"]) });
  const noSha = bad({ sha: "HEAD" });
  const noIndex = core.planSafeCopy({ publishFiles: publishFiles().filter((file) => file.path !== "index.html"), tracked: TRACKED, storedHashes: STORED, sha: SHA }).errors.join("／");
  const few = core.planSafeCopy({ publishFiles: publishFiles().filter((file) => !file.path.startsWith("js/part1")), tracked: TRACKED, storedHashes: STORED, sha: SHA }).errors.join("／");
  const noHash = bad({ storedHashes: { ...STORED, "data/auto-feed.json": undefined } });
  const huge = bad({ storedHashes: { ...STORED, "data/official-schedule.json": { size: 30 * 1024 * 1024, sha256: hex(4) } } });
  assertEqual(
    [strange.includes("fake_stats.json"), apiInGit.includes("git に入っている"), noSha.includes("コミット"), noIndex.includes("index.html"), few.includes("少なすぎる"), noHash.includes("指紋が無い"), huge.includes("大きすぎる")],
    [true, true, true, true, true, true, true],
    "控え：git に無い決めていないファイル（撮影用など）・git に入った API のデータ・コミットが読めない・index.html が無い・ファイルが少ない・指紋が無い・大きすぎる → 作らない"
  );
}

function testVerify() {
  const manifest = makeManifest();
  const ok = core.verifySafeCopy({ manifest, entries: goodEntries, storedFiles: goodStored, now: NOW });
  assertEqual(ok, [], "控え：正しい控えは確かめに通る");
  const v = (overrides, input = {}) => core.verifySafeCopy({ manifest: { ...manifest, ...overrides }, entries: goodEntries, storedFiles: goodStored, now: NOW, ...input }).join("／");
  const withFile = (path, value) => ({ files: { ...manifest.files, [path]: value }, fileCount: manifest.fileCount + 1 });
  const withoutFile = (path) => {
    const files = { ...manifest.files };
    delete files[path];
    return { files, fileCount: manifest.fileCount - 1 };
  };
  const cases = [
    ["manifest.json が無い・読めない", core.verifySafeCopy({ manifest: null }).join(""), "読めない"],
    ["形が違う", v({ schema: 2 }), "形"],
    ["コミットが読めない", v({ sha: "main" }), "コミット"],
    ["作った日時が未来", v({ createdAt: new Date(NOW.getTime() + 2 * 60 * 60 * 1000).toISOString() }), "未来"],
    ["古すぎる（残す日数を超えた）", v({ createdAt: new Date(NOW.getTime() - 40 * DAY).toISOString() }), "古すぎる"],
    ["ファイルの数が fileCount と違う", v({ fileCount: manifest.fileCount + 3 }), "fileCount"],
    ["sw.js が無い", v(withoutFile("sw.js")), "sw.js"],
    ["出演図鑑が一覧にある", v(withFile("data/youtube-appearances.json", { size: 1, sha256: hex(6) })), "YouTube API のデータ"],
    ["公開しない場所が一覧にある", v(withFile("scripts/youtube/x.mjs", { size: 1, sha256: hex(10) })), "公開しない場所"],
    ["指紋の形が違う", v(withFile("js/extra.js", { size: 1, sha256: "abc" })), "指紋の形"],
    ["控えに入れてよいもの以外が入っている", v({ stored: [...manifest.stored, "data/official-video-stats.json"] }), "以外"],
    ["成果物に余分なファイルがある", v({}, { entries: [...goodEntries, "data/official-video-stats.json"] }), "成果物の中のファイル"],
    ["成果物のファイルが足りない", v({}, { entries: goodEntries.slice(0, 3) }), "成果物の中のファイル"],
    ["中身が壊れている（指紋が違う）", v({}, { storedFiles: { ...goodStored, "data/official-news.json": { size: 40, sha256: hex(99) } } }), "壊れている"],
    ["索引に MV の項目がある", v({}, { storedFiles: { ...goodStored, "data/auto-feed.json": { ...goodStored["data/auto-feed.json"], mvItems: 1 } } }), "MV の項目"],
  ];
  assertEqual(cases.filter(([, got, want]) => !got.includes(want)).map(([label, got]) => `${label}：${got || "（通った）"}`), [], `控え：壊れた・違う控えは確かめで落とす（${cases.length}通り）`);
  const fewFiles = Object.fromEntries(Object.entries(manifest.files).slice(0, 50));
  assertEqual(v({ files: fewFiles, fileCount: 50 }).includes("少なすぎる"), true, "控え：ファイルの数が少なすぎる控えは使わない");
}

function testCompareAndChoose() {
  const a = { "index.html": { size: 1, sha256: hex(1) }, "sw.js": { size: 2, sha256: hex(2) }, "js/x.js": { size: 3, sha256: hex(3) } };
  const same = core.compareFileLists(a, { ...a });
  const diff = core.compareFileLists(a, { "index.html": a["index.html"], "sw.js": { size: 2, sha256: hex(9) }, "js/y.js": { size: 1, sha256: hex(4) } });
  assertEqual([same.same, diff.same, diff.missing, diff.extra, diff.changed], [true, false, ["js/x.js"], ["js/y.js"], ["sw.js"]], "控え：作り直した版と控えの指紋を比べる（無い・余分・違う）");

  const iso = (days) => new Date(NOW.getTime() - days * DAY).toISOString();
  const artifact = (id, days, run, extra = {}) => ({ id, name: "pages-safe-copy", created_at: iso(days), expires_at: iso(days - 35), expired: false, workflow_run: { id: run, head_branch: "master", head_sha: SHA }, ...extra });
  const runOk = (sha = SHA, extra = {}) => ({ conclusion: "success", path: ".github/workflows/deploy-pages.yml", head_sha: sha, ...extra });
  const artifacts = [
    artifact(1, 5, 501),
    artifact(2, 1, 502),
    artifact(3, 2, 503),
    artifact(4, 0.5, 504, { name: "github-pages" }),
    artifact(5, 0.2, 505, { workflow_run: { id: 505, head_branch: "feature/x", head_sha: SHA } }),
    artifact(6, 0.3, 506),
    artifact(7, 0.4, 507),
    artifact(8, 40, 508, { expires_at: iso(5) }),
    artifact(9, 0.1, 999),
    artifact(10, 3, 510),
    artifact(11, 4, 511),
    artifact(12, 4.5, 512),
  ];
  const runs = { 501: runOk(), 502: runOk(), 503: runOk(), 505: runOk(), 506: runOk(SHA, { conclusion: "failure" }), 507: runOk(SHA, { path: ".github/workflows/calendar-archive.yml" }), 510: runOk(OTHER_SHA), 511: runOk(), 512: runOk() };
  const chosen = core.chooseSafeCopyCandidates({ artifacts, runs, currentRunId: "999", now: NOW });
  const reasonOf = (id) => chosen.rejected.find((entry) => entry.id === id)?.reason ?? "";
  assertEqual(chosen.candidates.map((entry) => entry.id), [2, 3, 11], "控え：候補は新しい順・成功した公開の実行のものだけ・3つまで");
  assertEqual(
    [reasonOf(4).includes("名前"), reasonOf(5).includes("master"), reasonOf(6).includes("成功していない"), reasonOf(7).includes("公開のワークフロー"), reasonOf(8).includes("期限"), reasonOf(9).includes("この回"), reasonOf(10).includes("コミット")],
    [true, true, true, true, true, true, true],
    "控え：名前が違う・master でない・失敗した実行・別のワークフロー・期限切れ・この回の実行・コミットが合わない控えは使わない"
  );
  assertEqual(core.chooseSafeCopyCandidates({ artifacts: [artifact(1, 1, 601)], runs: {}, now: NOW }).rejected[0].reason.includes("読めない"), true, "控え：実行の結果を読めない控えは使わない");
}

function testLive() {
  const manifest = makeManifest();
  const live = (overrides = {}) => ({
    "index.html": { state: "ok", sha256: hex(1) },
    "sw.js": { state: "ok", sha256: hex(2) },
    "data/official-news.json": { state: "ok", sha256: hex(3) },
    "data/official-schedule.json": { state: "ok", sha256: hex(4) },
    "data/auto-feed.json": { state: "ok", sha256: hex(8) },
    ...overrides,
  });
  const c = (overrides, man = manifest) => core.compareWithLive({ manifest: man, live: live(overrides) }).join("／");
  const noNews = { ...manifest, files: Object.fromEntries(Object.entries(manifest.files).filter(([file]) => file !== "data/official-news.json")) };
  assertEqual(
    [c({}), c({ "index.html": { state: "ok", sha256: hex(77) } }).includes("別の公開"), c({ "sw.js": { state: "unreadable" } }).includes("読めない"), c({ "data/official-news.json": { state: "absent" } }).includes("404"), c({ "data/official-news.json": { state: "absent" } }, noNews), c({}, noNews).includes("控えの版には無い"), c({ "data/auto-feed.json": { state: "ok", sha256: hex(78) } }).includes("data/auto-feed.json")],
    ["", true, true, true, "", true, true],
    "控え：公開中のサイトが控えの版と同じときだけ使う（index.html・sw.js・最新情報・カレンダー・索引。読めない・違う・片方だけ無い → 使わない）"
  );
}

function testTexts() {
  const published = { appearances: { present: true, ageDays: 27.4, count: 3 }, stats: { present: true, ageDays: 28.2, count: 5 }, feed: { present: false, ageDays: null, count: 0 } };
  assertEqual([core.daysLeftOf(published), core.daysLeftOf({}), core.daysLeftOf({ stats: { present: true, ageDays: 31 } })], [1, null, 0], "控え：期限（取得から30日）まであと何日（いちばん近いもの。過ぎていれば0）");
  const manifest = makeManifest();
  const okSummary = core.describeRestoreSummary({ ok: true, manifest, counts: { appearances: "3本", stats: 2, mvItems: 1 } });
  const ngSummary = core.describeRestoreSummary({ ok: false, reasons: ["控え（成果物 pages-safe-copy）が1つも無い"] });
  const okIssue = core.describeRestoreForIssue({ ok: true, manifest, published, runUrl: "https://example.invalid/run" });
  const ngIssue = core.describeRestoreForIssue({ ok: false, reasons: ["公開中の index.html が控えの版と違う（控えのあとに別の公開があった）"], published });
  const all = [okSummary, ngSummary, okIssue, ngIssue];
  assertEqual(all.map((text) => [text.includes(SECRET_TITLE), /viewCount|再生回数 \d{4,}/.test(text)]), [[false, false], [false, false], [false, false], [false, false]], "控え：Summary・Issue に題・再生回数を書かない（数と日数だけ）");
  assertEqual(
    [okSummary.includes("最後に正常に公開した版"), okSummary.includes(SHA.slice(0, 7)), ngSummary.includes("手動の対応が要る"), okIssue.includes("公開しました"), okIssue.includes("この回の版（点検していない・入れ直せない版）は出していません"), ngIssue.includes("手動の対応が要ります（YouTube のデータの期限まで あと 1 日）"), ngIssue.includes("公開はしていません"), ngIssue.includes("別の公開"), ["1. ", "2. ", "3. ", "4. "].every((step) => ngIssue.includes(step)), ngIssue.includes("［Settings］→［Pages］")],
    [true, true, true, true, true, true, true, true, true, true],
    "控え：できたときは元にした版と確かめたこと、できなかったときは「手動の対応が要ります（期限まであと N 日）」と理由と、することを順に書く"
  );
}

function testWorkflowRules(workflow) {
  const stepOf = (name) => {
    const start = workflow.indexOf(`- name: ${name}`);
    return start < 0 ? "" : workflow.slice(start, workflow.indexOf("\n      - name:", start + 10));
  };
  const exclude = stepOf("公開しないフォルダ・ファイルを除外する");
  const removed = [...exclude.matchAll(/^\s+rm -r?f (\S+)$/gm)].map((m) => m[1]).sort();
  assertEqual(removed, [...core.PUBLISH_EXCLUDED].sort(), "控え：除外するフォルダ・ファイルは、ワークフローの「除外する」と同じ（dev・tests・tests.html・scripts）");
  const gitCheck = stepOf("自動の更新が YouTube のデータ以外を変えていないか確かめる");
  const allowed = [...gitCheck.matchAll(/grep -v '\^!! (data\/[\w.-]+\.json)\$'/g)].map((m) => m[1]).sort();
  assertEqual(allowed, [...core.SAFE_COPY_GENERATED_FILES].sort(), "控え：git に無くてよい公開物は、ワークフローの git の確かめと同じ5つ");
  const keep = stepOf("公開物の控えを残す（35日）");
  assertEqual([keep.includes(`name: ${core.SAFE_COPY_ARTIFACT}`), keep.includes(`retention-days: ${core.SAFE_COPY_RETENTION_DAYS}`), core.SAFE_COPY_RETENTION_DAYS >= 30 && core.SAFE_COPY_RETENTION_DAYS <= 90, core.SAFE_COPY_WORKFLOW_PATH], [true, true, true, ".github/workflows/deploy-pages.yml"], "控え：成果物の名前と残す日数はワークフローと同じ（公開リポジトリの成果物は1〜90日）");
  assertEqual([core.SAFE_COPY_API_FILES.every((file) => Object.values(guard.EXPIRY_GUARD_FILES).includes(file)), core.SAFE_COPY_FEED_FILE === guard.EXPIRY_GUARD_FILES.feed], [true, true], "控え：外す YouTube のデータのファイルは、期限の守りと同じ");
}

// 【v467 wf14】戻しの試しだけ（手動の実行の入力 safecopy_test・仕事 safecopy_test・safe-copy.mjs restore-test）。
// ワークフローに仕事 safecopy_test があるときだけ確かめる（v466 の2段目だけの版では飛ばす）
function testRestoreTestV467(workflow) {
  if (!/^ {2}safecopy_test:\s*$/m.test(workflow)) {
    console.log("（v467 の2段目がまだ入っていない版：戻しの試しの確かめは飛ばす）");
    return;
  }
  const manifest = { runId: "51946652224", sha: SHA, fileCount: 3, createdAt: "2026-12-26T12:20:26.000Z", files: { "index.html": {}, "sw.js": {}, "js/a.js": {} } };
  const okText = core.describeRestoreTestSummary({ ok: true, manifest, compared: { same: 3, differ: [], absent: [], unreadable: [] }, artifact: { id: 1, bytes: 201390, expiresAt: "2027-01-30T12:20:25Z" } });
  assertEqual([okText.includes("**戻せる**"), okText.includes("3ファイル中 同じ 3・違う 0"), okText.includes("201390 バイト"), okText.includes("2027-01-30"), okText.includes(SECRET_TITLE)], [true, true, true, true, false], "戻しの試し：戻せたときは、使った控え（大きさ・消える日）と全部同じ数を書く（題は書かない）");
  const diffText = core.describeRestoreTestSummary({ ok: false, manifest, compared: { same: 1, differ: ["js/a.js"], absent: ["sw.js"], unreadable: [] }, artifact: { id: 1, bytes: 10, expiresAt: "2027-01-30" } });
  assertEqual([diffText.includes("**同じにならない**"), diffText.includes("違う：js/a.js"), diffText.includes("公開中に無い：sw.js")], [true, true, true], "戻しの試し：公開中と違うファイル・無いファイルの場所を書く");
  const noneText = core.describeRestoreTestSummary({ ok: false, reasons: ["控え（成果物 pages-safe-copy）が1つも無い"] });
  assertEqual([noneText.includes("**戻せない**"), noneText.includes("1つも無い"), noneText.includes("6-0")], [true, true, true], "戻しの試し：控えが無いときは「戻せない」と理由・手動の対応の場所を書く");
  // ワークフローの決まり：印を付けた手動の実行だけ・読むだけの権限・公開の流れ（build）は動かない
  const lines = workflow.split("\n");
  const at = lines.findIndex((line) => line === "  safecopy_test:");
  const body = [];
  for (let i = at + 1; i < lines.length && !/^ {2}[\w-]+:\s*$/.test(lines[i]); i += 1) if (!lines[i].trim().startsWith("#")) body.push(lines[i]);
  const job = body.join("\n");
  const perms = [...job.matchAll(/^ {6}([\w-]+): (\w+)\s*$/gm)].map((m) => `${m[1]}: ${m[2]}`).filter((line) => /^(contents|actions|issues|pages|id-token|pull-requests|deployments|statuses|checks|packages): /.test(line)).sort();
  assertEqual(perms, ["actions: read", "contents: read"], "戻しの試し：仕事の権限は contents: read と actions: read だけ（書き込みは無い）");
  assertEqual([/if: github\.event_name == 'workflow_dispatch' && inputs\.safecopy_test == true/.test(job), /restore-test/.test(job), /secrets\.|upload-|gh issue|deploy-pages@/.test(job)], [true, true, false], "戻しの試し：印を付けた手動の実行だけ・restore-test を呼ぶ・秘密・成果物・Issue・公開を使わない");
  assertEqual([/inputs\.safecopy_test != true/.test(lines.find((line) => /^ {4}if: .*needs\.gate\.outputs\.skip/.test(line)) ?? ""), /safecopy_test:\s*\n(?:\s+#.*\n)*\s+description: .*\n\s+required: false\n\s+type: boolean\n\s+default: false/.test(workflow)], [true, true], "戻しの試し：その実行では build（取得・公開）が動かない・入力は真偽で既定 false");
}

export async function runSafeCopyV466Tests() {
  console.log("--- v466 wf13：公開物の控え（API のデータを含まない）と、期限の日の「最後に正常に公開した版」からの公開 ---");
  const workflow = await (await fetch("./.github/workflows/deploy-pages.yml", { cache: "no-store" })).text();
  if (!workflow.includes("id: safecopy_restore")) {
    console.log("（v466 の2段目〈scripts・.github〉がまだ入っていない版：控えの確かめは、2段目を入れたあとに流れる）");
    return;
  }
  let loaded = true;
  try {
    core = await import("../scripts/youtube/safeCopyCore.mjs");
    guard = await import("../scripts/youtube/expiryGuard.mjs");
  } catch (error) {
    loaded = false;
    console.log(`EXC safeCopyV466：scripts/youtube/safeCopyCore.mjs を読めない（${error?.message ?? error}）`);
  }
  assertEqual(loaded, true, "2段目：ワークフローに控えの手順があるなら、判断の部品（scripts/youtube/safeCopyCore.mjs）も読める");
  if (!loaded) return;
  testPaths();
  testPlan();
  testVerify();
  testCompareAndChoose();
  testLive();
  testTexts();
  testWorkflowRules(workflow);
  testRestoreTestV467(workflow);
}
