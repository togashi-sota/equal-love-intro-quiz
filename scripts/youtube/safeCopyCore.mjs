// 公開物の控え（YouTube API のデータを含まない）と、期限の日の「最後に正常に公開した版」からの公開（2026-12-26 v466 wf13 新設・本人の依頼【5】）。
// 判断だけを置く（通信・ファイル・git に触れない。tests.html からも import できる）。読む・書く・取りに行くのは scripts/youtube/safe-copy.mjs。
//
// 【なぜ要るか】YouTube API のデータ（再生回数・題・公開日）は、取得から30日を超えて残さない（開発者ポリシー III.E.4）。公開しない日が続いて、
//   公開中のデータが取得から27日以上になったとき、v465 までは「この回の版（HEAD）」から YouTube のデータを外して公開を強制していた。
//   公開前の点検ができていない日は、点検していない新しい版が出てしまう → 本人は反対（2026-12-25 の依頼）。
// 【本人の案（この係が作ったもの）】
//   - ふだんの公開のたびに、公開物から YouTube API のデータを外した「控え」を、成果物 pages-safe-copy として残す。
//     ただし公開物まるごと（約50MB）ではなく、git に入っていないファイル（最新情報・カレンダー・索引〈MV の項目を外したもの〉）と、
//     公開したファイルすべての指紋（sha256）の一覧（manifest.json）だけ（1回 数百KB）。プログラムと git の中のデータは、git のその版（コミット）から作り直す
//   - 期限の日に、この回の版を出せない（点検が止めた・点検できていない・最新情報やカレンダーを入れ直せない）ときは、いちばん新しい「正常に公開された回」の控えを取り出し、
//     その版を作り直して、①指紋が控えと全部同じ ②公開中のサイトと同じ（index.html・sw.js・最新情報・カレンダー・索引）③ API のデータが無い・ファイルの数・index.html と sw.js がある
//     を確かめてから、期限に近い YouTube のデータだけを外した版を公開する（ほかのプログラム・データは公開中のまま変えない）
//   - 控えが無い・壊れている・確かめに落ちたときは、強制しない。Issue で「手動の対応が要る（期限まであと N 日・すること）」を知らせる
// 【控えに YouTube API のデータを入れない】出演図鑑（data/youtube-appearances.json）・再生回数（data/official-video-stats.json）はファイルごと入れない。
//   索引（data/auto-feed.json）は MV の項目（題・公開日）を外して入れる（台帳の印は動画 ID と日時だけ。公開中の索引と同じ扱い）。
//   だから控えは 35日残してよい（YouTube のデータの30日の決まりの外）。外した YouTube のデータは、公開の日に公開中のサイトから読み直し、27日未満の分だけを戻す
import { YOUTUBE_DATA_MAX_AGE_DAYS } from "../../js/youtubeAppearanceData.js";

export const SAFE_COPY_ARTIFACT = "pages-safe-copy";
// 控えを残す日数。期限の守りが働くのは、公開中のデータの取得から27日〜（実行の遅れを足して）およそ29日。控えはそれより前の公開で作られるので、
// 35日あれば足りる（公開リポジトリの成果物は 1〜90日。GitHub Docs「Managing GitHub Actions settings for a repository」2026-12-26 確認）
export const SAFE_COPY_RETENTION_DAYS = 35;
export const SAFE_COPY_SCHEMA = 1;
export const SAFE_COPY_KIND = "equal-love-pages-safe-copy";
export const SAFE_COPY_MANIFEST = "manifest.json";
// ワークフローの手順「公開しないフォルダ・ファイルを除外する」と同じ（tests でワークフローの rm の行と同じかを確かめる）
export const PUBLISH_EXCLUDED = Object.freeze(["dev", "tests", "tests.html", "scripts"]);
// YouTube API のデータのファイル（控えに入れない）
export const SAFE_COPY_API_FILES = Object.freeze(["data/youtube-appearances.json", "data/official-video-stats.json"]);
export const SAFE_COPY_FEED_FILE = "data/auto-feed.json";
// git に入っていない公開物のうち、控えに入れるもの（索引は MV の項目を外して入れる）
export const SAFE_COPY_STORED_FILES = Object.freeze(["data/official-news.json", "data/official-schedule.json", SAFE_COPY_FEED_FILE]);
// 公開物にあってよい「git に入っていないファイル」（ワークフローの「自動の更新が YouTube のデータ以外を変えていないか確かめる」と同じ5つ）
export const SAFE_COPY_GENERATED_FILES = Object.freeze([...SAFE_COPY_STORED_FILES, ...SAFE_COPY_API_FILES]);
export const SAFE_COPY_REQUIRED_FILES = Object.freeze(["index.html", "sw.js"]);
// ファイルの数の下限（今は約1,300。半分の版が来たら、何かが欠けている）
export const SAFE_COPY_MIN_FILES = 100;
export const SAFE_COPY_MAX_STORED_BYTES = 20 * 1024 * 1024;
// 控えを探すとき、新しい方から何個まで見るか
export const SAFE_COPY_MAX_CANDIDATES = 3;
export const SAFE_COPY_WORKFLOW_PATH = ".github/workflows/deploy-pages.yml";

const DAY_MS = 24 * 60 * 60 * 1000;
const SHA_PATTERN = /^[0-9a-f]{40}$/;
const HASH_PATTERN = /^[0-9a-f]{64}$/;

// 公開物に入る場所か（upload-pages-artifact は .git・.github と「.」で始まる名前を入れない。ワークフローは dev・tests・tests.html・scripts を消す）
export function isPublishedPath(relative) {
  const parts = String(relative ?? "").replace(/\\/g, "/").split("/").filter(Boolean);
  if (!parts.length) return false;
  if (parts.some((part) => part.startsWith("."))) return false;
  return !PUBLISH_EXCLUDED.includes(parts[0]);
}

// 索引から MV の項目（YouTube API の題・公開日）を外す。戻り値：{ data, removed }
export function stripFeedForSafeCopy(feed) {
  const items = Array.isArray(feed?.items) ? feed.items : [];
  const kept = items.filter((item) => item?.kind !== "mv");
  return { data: { ...feed, items: kept }, removed: items.length - kept.length };
}
export const countMvItems = (feed) => (Array.isArray(feed?.items) ? feed.items.filter((item) => item?.kind === "mv").length : 0);

// 控えを作る計画。
//   publishFiles：公開物のファイル [{ path, size, sha256 }]（isPublishedPath のものだけ。API のデータのファイルも含めて渡す）
//   tracked：git に入っているファイルの場所の Set
//   storedHashes：{ 場所: { size, sha256 } }（控えに入れる形〈索引は MV の項目を外した形〉の指紋）
// 戻り値：{ ok, errors, manifest, stored（控えに入れるファイルの場所） }
export function planSafeCopy({ publishFiles = [], tracked = new Set(), storedHashes = {}, sha = "", runId = "", createdAt = new Date().toISOString(), feedMvRemoved = 0 } = {}) {
  const errors = [];
  const byPath = new Map(publishFiles.map((file) => [file.path, file]));
  const generated = publishFiles.map((file) => file.path).filter((file) => !tracked.has(file));
  const unknown = generated.filter((file) => !SAFE_COPY_GENERATED_FILES.includes(file));
  if (unknown.length) errors.push(`git に無い、決めていないファイルが公開物にある（${unknown.slice(0, 5).join("・")}${unknown.length > 5 ? " ほか" : ""}）`);
  const apiInGit = SAFE_COPY_API_FILES.filter((file) => tracked.has(file));
  if (apiInGit.length) errors.push(`YouTube API のデータのファイルが git に入っている（${apiInGit.join("・")}）。控えを作り直すと API のデータが戻るので作らない`);
  if (!SHA_PATTERN.test(String(sha))) errors.push("この回のコミット（GITHUB_SHA）が読めない");
  const stored = SAFE_COPY_STORED_FILES.filter((file) => byPath.has(file));
  stored.forEach((file) => {
    if (!storedHashes[file] || !HASH_PATTERN.test(storedHashes[file].sha256 ?? "")) errors.push(`控えに入れる ${file} の指紋が無い`);
  });
  const files = {};
  publishFiles.forEach((file) => {
    if (SAFE_COPY_API_FILES.includes(file.path)) return;
    files[file.path] = stored.includes(file.path) ? { size: storedHashes[file.path]?.size ?? 0, sha256: storedHashes[file.path]?.sha256 ?? "" } : { size: file.size, sha256: file.sha256 };
  });
  SAFE_COPY_REQUIRED_FILES.forEach((file) => {
    if (!files[file]) errors.push(`${file} が公開物に無い`);
  });
  const count = Object.keys(files).length;
  if (count < SAFE_COPY_MIN_FILES) errors.push(`公開物のファイルが少なすぎる（${count}・${SAFE_COPY_MIN_FILES} 未満）`);
  const storedBytes = stored.reduce((sum, file) => sum + (storedHashes[file]?.size ?? 0), 0);
  if (storedBytes > SAFE_COPY_MAX_STORED_BYTES) errors.push(`控えに入れるファイルが大きすぎる（${storedBytes} バイト）`);
  const manifest = {
    schema: SAFE_COPY_SCHEMA,
    kind: SAFE_COPY_KIND,
    note: "公開物の控え（YouTube API のデータを含まない）。プログラムと git の中のデータは sha のコミットから作り直す。files は公開したファイルの指紋（API のデータのファイルを除く・索引は MV の項目を外した形）",
    sha: String(sha),
    runId: String(runId),
    createdAt,
    apiDataRemoved: [...SAFE_COPY_API_FILES, `${SAFE_COPY_FEED_FILE} の MV の項目（${feedMvRemoved}件）`],
    excluded: [...PUBLISH_EXCLUDED],
    stored,
    fileCount: count,
    files,
  };
  return { ok: errors.length === 0, errors, manifest, stored };
}

// 取り出した控えの確かめ（作り直す前）。
//   manifest：manifest.json の中身
//   entries：成果物の中のファイルの場所の並び（manifest.json を含む）
//   storedFiles：{ 場所: { size, sha256, mvItems（索引だけ） } }（成果物の中のファイルの指紋）
export function verifySafeCopy({ manifest, entries = [], storedFiles = {}, now = new Date() } = {}) {
  const errors = [];
  if (!manifest || typeof manifest !== "object" || Array.isArray(manifest)) return ["manifest.json が読めない"];
  if (manifest.schema !== SAFE_COPY_SCHEMA || manifest.kind !== SAFE_COPY_KIND) errors.push("manifest.json の形（schema・kind）が違う");
  if (!SHA_PATTERN.test(String(manifest.sha ?? ""))) errors.push("manifest.json のコミット（sha）が読めない");
  const created = Date.parse(manifest.createdAt ?? "");
  if (!Number.isFinite(created)) errors.push("manifest.json の作った日時が読めない");
  else if (created > now.getTime() + 60 * 60 * 1000) errors.push("manifest.json の作った日時が未来");
  else if (now.getTime() - created > (SAFE_COPY_RETENTION_DAYS + 3) * DAY_MS) errors.push("控えが古すぎる（残す日数を超えている）");
  const files = manifest.files && typeof manifest.files === "object" && !Array.isArray(manifest.files) ? manifest.files : null;
  if (!files) return [...errors, "manifest.json に files が無い"];
  const paths = Object.keys(files);
  if (paths.length < SAFE_COPY_MIN_FILES) errors.push(`ファイルの数が少なすぎる（${paths.length}）`);
  if (paths.length !== manifest.fileCount) errors.push("ファイルの数が manifest.json の fileCount と違う");
  SAFE_COPY_REQUIRED_FILES.forEach((file) => {
    if (!files[file]) errors.push(`${file} が控えの一覧に無い`);
  });
  const apiListed = paths.filter((file) => SAFE_COPY_API_FILES.includes(file));
  if (apiListed.length) errors.push(`YouTube API のデータのファイルが控えの一覧にある（${apiListed.join("・")}）`);
  const notPublished = paths.filter((file) => !isPublishedPath(file));
  if (notPublished.length) errors.push(`公開しない場所が控えの一覧にある（${notPublished.slice(0, 3).join("・")}）`);
  const badHash = paths.filter((file) => !HASH_PATTERN.test(String(files[file]?.sha256 ?? "")));
  if (badHash.length) errors.push(`指紋の形が違うファイルがある（${badHash.length}）`);
  const stored = Array.isArray(manifest.stored) ? manifest.stored : [];
  const strange = stored.filter((file) => !SAFE_COPY_STORED_FILES.includes(file));
  if (strange.length) errors.push(`控えに入れてよいファイル以外が入っている（${strange.join("・")}）`);
  const expectedEntries = [SAFE_COPY_MANIFEST, ...stored].sort();
  const actualEntries = [...entries].map((entry) => String(entry).replace(/\\/g, "/")).sort();
  if (JSON.stringify(expectedEntries) !== JSON.stringify(actualEntries)) errors.push(`成果物の中のファイルが manifest.json と違う（${actualEntries.filter((entry) => !expectedEntries.includes(entry)).slice(0, 3).join("・") || "足りない"}）`);
  let storedBytes = 0;
  stored.forEach((file) => {
    const got = storedFiles[file];
    if (!got) return;
    storedBytes += got.size ?? 0;
    if (!files[file] || files[file].sha256 !== got.sha256) errors.push(`${file} の指紋が manifest.json と違う（壊れている）`);
    if (file === SAFE_COPY_FEED_FILE && got.mvItems !== 0) errors.push("控えの索引に MV の項目（YouTube のデータ）がある");
  });
  if (storedBytes > SAFE_COPY_MAX_STORED_BYTES) errors.push("控えのファイルが大きすぎる");
  return errors;
}

// 2つの指紋の一覧を比べる（作り直した版と控え）。戻り値：{ same, missing, extra, changed }
export function compareFileLists(expected = {}, actual = {}) {
  const missing = Object.keys(expected).filter((file) => !actual[file]);
  const extra = Object.keys(actual).filter((file) => !expected[file]);
  const changed = Object.keys(expected).filter((file) => actual[file] && (actual[file].sha256 !== expected[file].sha256 || actual[file].size !== expected[file].size));
  return { same: !missing.length && !extra.length && !changed.length, missing, extra, changed };
}

// 控えの候補を選ぶ（新しい順）。
//   artifacts：GitHub の「List artifacts for a repository」（name=pages-safe-copy）の artifacts
//   runs：{ 実行の id: GitHub の「Get a workflow run」の答え }
//   戻り値：{ candidates（使ってよい順の成果物）, rejected: [{ id, reason }] }
export function chooseSafeCopyCandidates({ artifacts = [], runs = {}, currentRunId = "", now = new Date(), limit = SAFE_COPY_MAX_CANDIDATES } = {}) {
  const rejected = [];
  const ok = [];
  [...artifacts]
    .sort((a, b) => (Date.parse(b?.created_at ?? "") || 0) - (Date.parse(a?.created_at ?? "") || 0))
    .forEach((artifact) => {
      const id = artifact?.id;
      const run = artifact?.workflow_run ?? null;
      const detail = run ? runs[String(run.id)] ?? null : null;
      const reject = (reason) => rejected.push({ id, reason });
      if (artifact?.name !== SAFE_COPY_ARTIFACT) return reject("名前が違う");
      if (artifact.expired || !(Date.parse(artifact.expires_at ?? "") > now.getTime())) return reject("期限が切れている");
      if (!run || String(run.id) === String(currentRunId)) return reject("この回の実行のもの・実行が分からない");
      if (run.head_branch !== "master") return reject("master の実行ではない");
      if (!detail) return reject("実行の結果を読めない");
      if (detail.conclusion !== "success") return reject(`実行が成功していない（${detail.conclusion ?? "動いている"}）＝公開が終わったか分からない`);
      if (String(detail.path ?? "") !== SAFE_COPY_WORKFLOW_PATH) return reject("公開のワークフローの実行ではない");
      if (detail.head_sha !== run.head_sha) return reject("コミットが合わない");
      ok.push(artifact);
    });
  return { candidates: ok.slice(0, limit), rejected };
}

// 公開中のサイトが、この控えの版と同じか（控えのあとに別の公開があったなら、古い版に戻してしまうので使わない）。
//   live：{ "index.html": { state, sha256, size }, "sw.js": …, "data/official-news.json": …, "data/official-schedule.json": …,
//           "data/auto-feed.json": { state, sha256, size }（MV の項目を外した形の指紋） }。state："ok"｜"absent"（404）｜"unreadable"
export function compareWithLive({ manifest, live = {} } = {}) {
  const errors = [];
  const files = manifest?.files ?? {};
  for (const file of [...SAFE_COPY_REQUIRED_FILES, ...SAFE_COPY_STORED_FILES]) {
    const got = live[file] ?? { state: "unreadable" };
    if (got.state === "unreadable") {
      errors.push(`公開中の ${file} が読めない（同じ版か確かめられない）`);
      continue;
    }
    if (!files[file]) {
      if (got.state !== "absent") errors.push(`公開中の ${file} が、控えの版には無い（控えのあとに別の公開があった）`);
      continue;
    }
    if (got.state === "absent") errors.push(`公開中の ${file} が無い（404。控えの版と違う）`);
    else if (got.sha256 !== files[file].sha256) errors.push(`公開中の ${file} が控えの版と違う（控えのあとに別の公開があった）`);
  }
  return errors;
}

// 公開中の YouTube のデータの「期限（取得から30日）まであと何日」（いちばん近いもの）。無ければ null
export function daysLeftOf(published) {
  const ages = Object.values(published ?? {}).filter((info) => info?.present && typeof info.ageDays === "number").map((info) => info.ageDays);
  if (!ages.length) return null;
  return Math.max(0, Math.floor(YOUTUBE_DATA_MAX_AGE_DAYS - Math.max(...ages)));
}

// 実行の記録（Summary）の1行。数だけ（題・再生回数は書かない）
export function describeRestoreSummary({ ok, manifest = null, reasons = [], counts = {} } = {}) {
  if (ok) {
    return `最後に正常に公開した版（控えの実行 ${manifest?.runId ?? "?"}・コミット ${String(manifest?.sha ?? "").slice(0, 7)}・ファイル ${manifest?.fileCount ?? "?"}）から、YouTube のデータを外した版を作った（指紋・公開中のサイトと同じこと・API のデータを確かめた）。` +
      `戻した YouTube のデータ（取得から27日未満）：出演図鑑 ${counts.appearances ?? "無し"}・再生回数 ${counts.stats ?? 0}本・索引の MV の項目 ${counts.mvItems ?? 0}件${counts.note ? `（${counts.note}）` : ""}`;
  }
  return `最後に正常に公開した版からの公開はしない（${reasons.slice(0, 3).join("／") || "理由不明"}）。手動の対応が要る（YouTube の Issue）`;
}

// 【v467 wf14】戻しの試し（手動の実行の入力 safecopy_test。公開しない）の Summary。数・パス・日時だけ（題・再生回数は書かない）
//   compared：{ same, differ: [場所], absent: [場所], unreadable: [場所] }（全ファイルを公開中のサイトと比べた結果）
//   artifact：{ id, bytes, expiresAt }（使った控え）
export function describeRestoreTestSummary({ ok, manifest = null, reasons = [], compared = null, artifact = null } = {}) {
  const lines = ["## 戻しの試し（公開しない）"];
  if (!manifest) {
    lines.push(`- 結果：**戻せない**（${reasons.slice(0, 3).join("／") || "理由不明"}）`);
    lines.push("- 期限の日に、この回の版を出せないと、手動の対応が要ります（scripts/youtube/SETUP.md の 6-0）。次の正常な公開で新しい控えができます。");
    return lines.join("\n");
  }
  const total = manifest.fileCount ?? Object.keys(manifest.files ?? {}).length;
  const head = (list = []) => list.slice(0, 5).join("・") + (list.length > 5 ? ` ほか ${list.length - 5}` : "");
  lines.push(`- 結果：${ok ? "**戻せる**（作り直した版が公開中のサイトと全部同じ）" : "**同じにならない**（下を見る）"}`);
  lines.push(`- 使った控え：成果物 ${artifact?.id ?? "?"}（${artifact?.bytes ?? "?"} バイト・消える日 ${String(artifact?.expiresAt ?? "?").slice(0, 10)}）・控えの実行 ${manifest.runId ?? "?"}・コミット ${String(manifest.sha ?? "").slice(0, 7)}・作った日時 ${manifest.createdAt ?? "?"}`);
  lines.push(`- 公開中のサイトと比べた：${total}ファイル中 同じ ${compared?.same ?? 0}・違う ${compared?.differ?.length ?? 0}・公開中に無い ${compared?.absent?.length ?? 0}・読めない ${compared?.unreadable?.length ?? 0}（YouTube API のデータのファイルは控えに無いので比べない。索引は MV の項目を外した形で比べる）`);
  if (compared?.differ?.length) lines.push(`  - 違う：${head(compared.differ)}`);
  if (compared?.absent?.length) lines.push(`  - 公開中に無い：${head(compared.absent)}`);
  if (compared?.unreadable?.length) lines.push(`  - 読めない（一時的な通信の失敗かもしれない）：${head(compared.unreadable)}`);
  if (reasons.length) lines.push(`- 先に試して使えなかった控え：${reasons.slice(0, 3).join("／")}`);
  return lines.join("\n");
}

// Issue（YouTube 出演図鑑の自動更新：確認が必要です）に足す文。数・日数・すること だけ（題・再生回数は書かない）
export function describeRestoreForIssue({ ok, manifest = null, reasons = [], published = {}, runUrl = "", mode = "trim" } = {}) {
  const left = daysLeftOf(published);
  const lines = [""];
  if (ok) {
    lines.push("## 最後に正常に公開した版から、YouTube のデータを外して公開しました", "");
    lines.push(`- 元にした版：控えの実行 ${manifest?.runId ?? "?"}（コミット ${String(manifest?.sha ?? "").slice(0, 7)}・ファイル ${manifest?.fileCount ?? "?"}）。この回の版（点検していない・入れ直せない版）は出していません。`);
    lines.push(`- 確かめたこと：作り直した版の全ファイルの指紋が控えと同じ／公開中のサイト（index.html・sw.js・最新情報・カレンダー・索引）と同じ／YouTube API のデータは${mode === "remove-all" ? "全部外した" : "取得から27日未満の分だけ戻した"}。`);
    lines.push("- ほかのプログラム・データは公開中のまま変えていません。止めている理由（点検・最新情報・カレンダー）は残っているので、直すと次の実行からふだんどおり公開されます。");
  } else {
    lines.push(`## 手動の対応が要ります（YouTube のデータの期限まで あと ${left === null ? "?" : left} 日）`, "");
    lines.push("- この回の版を出せない日なので、最後に正常に公開した版（控え）から YouTube のデータを外して公開しようとしましたが、できませんでした（**公開はしていません。サイトは前のまま**）。");
    reasons.slice(0, 6).forEach((reason) => lines.push(`  - できなかった理由：${reason}`));
    lines.push("- 本人がすること（上から順に）：");
    lines.push("  1. 止めている理由を直す（公開前の点検・最新情報・カレンダーの Issue と実行の記録を見る）。直れば次の実行で、YouTube のデータは自動で外れます。");
    lines.push("  2. 一時的な失敗（通信・GitHub の混み）なら、次の定期の実行（1日2回）でもう一度試します。急ぐときは Actions の［Run workflow］で動かし直す（印は付けない）。");
    lines.push("  3. それでもだめで期限が近いとき（本人の判断）：止めている理由が公開前の点検だけで、点検のまちがい・道具の失敗と確かめられたなら、［Run workflow］で audit_override と remove_youtube_data に印（その1回は、この回の版から YouTube のデータを全部外して公開します。点検を通っていない版が出ることを本人が引き受ける）。");
    lines.push(`  4. 期限（取得から30日）に間に合わないとき（本人の判断）：［Settings］→［Pages］で公開を止める（アプリ全体が見られなくなります）。詳しくは scripts/youtube/SETUP.md の「YouTube のデータの期限」。`);
  }
  if (runUrl) lines.push(`- 実行の記録：${runUrl}`);
  return `${lines.join("\n")}\n`;
}
