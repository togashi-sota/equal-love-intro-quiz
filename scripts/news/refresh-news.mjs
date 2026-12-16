// ＝LOVE 最新情報：公開のたびに、公式サイト（equal-love.jp）の NEWS の一覧からデータを作る（2026-11-03新設・R11 D）。
// YouTube 出演図鑑の自動更新（scripts/youtube/refresh.mjs）とは別の手順。どちらが失敗しても、もう一方は止めない。
//
// 使い方：
//   node scripts/news/refresh-news.mjs --trigger schedule                    … 公式サイトを読む（NEWS 1〜5ページ＋DISCOGRAPHY 1ページ。3秒ずつ空ける）
//   node scripts/news/refresh-news.mjs --trigger push --from-html <フォルダ>  … 保存した HTML（news-page1.html…・discography.html）から作る（ネットを使わない）
//   追加の指定：--previous-url <公開中のデータの URL> または --previous-file <ファイル>（前に公開したデータ。無ければ無しで作る）
//              --report <ファイル>（Issue の本文を書く所）
//              --hold-if-previous-unreadable（【v448 ops2・N1】前のデータが「読めない」とき、作り直さずに hold を返す。
//                ワークフローが hold=true を見て公開を止めるときだけ付ける。付けないと今までどおり作り直す〈ただし知らせる〉）
//              --hold-if-previous-absent（【v454 ops3】前のデータが「無い（2回とも 404）」ときも、初回として作り直さずに hold を返す。
//                最新情報はすでに公開しているので、404 は初回ではなく障害・誤った公開とみなす。本当の初回・作り直しのときだけ外す）
//              --first-build-request <手動の実行の入力 news_first_build の値> --first-build-variable <リポジトリの変数 NEWS_FIRST_BUILD の値>
//                【v455 ops4】作り直しの許可は「手動の実行で news_first_build に印を付けた、その1回」だけ（core.decideNewsFirstBuild）。
//                許可された回だけ --hold-if-previous-absent を外す。変数は許可に使わず、残っていたら知らせる（消し忘れても古い記事を落とさない）
//              --site-check-url <公開中の自動取得の索引 auto-feed.json の URL> --absent-grace-hours <時間>（【v454 ops3】猶予の期限）
//                404 で止める回でも、同じサイトの索引が読めて（サイトは動いている）、その作成時刻（＝最後に公開できた時刻）が
//                この時間より前なら、止め続けずに初回として作り直す（知らせる）。人がいない日に公開が何日も止まり続けないため
//
// 書き出すのは data/official-news.json だけ（git に入れない。.gitignore 済み）。ほかのファイルには一切触れない。
// 外の障害（公式サイトが落ちている・形が変わった）では失敗にしない（終わりのコードは 0）。結果は GITHUB_OUTPUT に書く：
//   fresh（取り直せたか）・wrote（データを書いたか）・alert（本人に知らせるか）・action（何をしたか）
//   【v448 ops2】hold（公開を止めてほしいか）・previous（前のデータの状態：ok・repaired・absent・unreadable・invalid・empty）
//   【v449 ops3】previous_kind（前のデータ：ok・absent・fetch-failed・empty・corrupt・partial）・
//                fetch（今回の取得：ok・partial・empty・corrupt・drop・fetch-failed・absent・not-fetched）
// 取れなかったときに成功したふりをしない：前のデータを使うときは lastAttempt.ok=false を書き、アプリが「直近の取得に失敗」と出す。
import { readFile, writeFile, mkdir, rm, appendFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { fetchWithRetry, isPermanentStatus, DEFAULT_RETRY } from "../lib/fetchRetry.mjs";
import { readPreviousJson, readPreviousText, OWN_SITE_RETRY } from "../lib/previousData.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "..", "..");
const load = (relative) => import(pathToFileURL(path.join(REPO, relative)).href);

const core = await load("js/officialNewsCore.js");
const { OFFICIAL_NEWS_DATA_PATH, OFFICIAL_NEWS_LIST_URL, validateOfficialNewsData } = await load("js/officialNewsData.js");
const { MEMBERS } = await load("js/data/members.js");
const cdBonus = await load("js/data/cdBonus.js");
// 【2026-12-04追加】アプリにすでにある作品（URL・曲名）。この3つと CD・特典映像図鑑にあるものは候補にしない
const discographyData = await load("js/data/discography.js");
const upcomingReleaseData = await load("js/data/upcomingRelease.js");
const { SONGS } = await load("js/data/songs.js");
// 【2026-12-05 v438】ライブの映像作品（Blu-ray・DVD）は setlists.js の LIVE_VIDEO_PRODUCTS に登録する。
// ここに公式の作品ページ（discography/detail/N）がある作品も「アプリにある」とみなす（例：150〜152 が確認待ちに残り続けた）
const { LIVE_VIDEO_PRODUCTS } = await load("js/data/setlists.js");

function argValue(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : null;
}

const trigger = argValue("--trigger") ?? "push";
const fromHtml = argValue("--from-html");
const previousUrl = argValue("--previous-url");
const previousFile = argValue("--previous-file");
const reportFile = argValue("--report");
const holdIfPreviousUnreadable = process.argv.includes("--hold-if-previous-unreadable");
// 【v455 ops4】作り直しの許可（この実行だけ）。許可された回は、404 でも止めずに初回として作る（v454 の「変数 allow」の代わり）
const firstBuild = core.decideNewsFirstBuild({ trigger, request: argValue("--first-build-request") ?? "", variable: argValue("--first-build-variable") ?? "" });
if (firstBuild.allow) console.log("手動の実行で「最新情報を作り直す（news_first_build）」が選ばれた：この1回だけ、前のデータが 404 なら初回として作り直す");
const holdIfPreviousAbsentFlag = process.argv.includes("--hold-if-previous-absent") && !firstBuild.allow;
const siteCheckUrl = argValue("--site-check-url");
const absentGraceHours = Number(argValue("--absent-grace-hours") ?? "48");
const outRelative = OFFICIAL_NEWS_DATA_PATH;
if (!core.isAllowedNewsOutput(outRelative)) throw new Error("書き出し先が決まりと違う");
const outFile = path.join(REPO, outRelative);
const memberIds = new Set(MEMBERS.map((member) => member.id));

// 公式サイトへの負荷を小さくする：1回ずつ3秒空ける・20秒で打ち切る・一時的な失敗だけ最大2回やり直す（v444 候補。前は1回）
const WAIT_MS = 3000;
const TIMEOUT_MS = 20000;
const USER_AGENT = "EqualLoveIntroQuiz-NewsCheck/1.0 (personal fan app; https://togashi-sota.github.io/equal-love-intro-quiz/)";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const OFFICIAL_SITE_RETRY = DEFAULT_RETRY; // 最大2回・10秒→20秒・待ちの上限60秒
let requestCount = 0;

// 【v444 候補】やり直しを共通の決まり（scripts/lib/fetchRetry.mjs）に：通信の失敗・時間切れ・429・5xx は最大2回（10秒→20秒、
// Retry-After があればそれ以上・60秒より長く待てと言われたらあきらめる）。401・403・404 などはやり直さずに失敗として知らせる
async function getHtml(url) {
  const where = new URL(url).pathname;
  if (requestCount > 0) await sleep(WAIT_MS);
  let result;
  try {
    result = await fetchWithRetry(url, () => ({ headers: { "User-Agent": USER_AGENT, Accept: "text/html" }, redirect: "follow", signal: AbortSignal.timeout(TIMEOUT_MS) }), OFFICIAL_SITE_RETRY);
  } catch (error) {
    requestCount += error?.attempts ?? 1;
    throw new Error(`${where} に繋がらない（${error?.name ?? "通信の失敗"}・${error?.attempts ?? 1}回試した）`);
  }
  requestCount += result.attempts;
  if (result.response.ok) return result.response.text();
  throw new Error(`${where} が HTTP ${result.response.status}${isPermanentStatus(result.response.status) ? "（やり直しても直らない種類）" : `（${result.attempts}回試した）`}`);
}

async function readSaved(name) {
  const file = path.join(fromHtml, name);
  if (!existsSync(file)) throw new Error(`保存した HTML が無い：${name}`);
  return readFile(file, "utf8");
}

const newsPageUrl = (pageNumber) => (pageNumber === 1 ? OFFICIAL_NEWS_LIST_URL : `${OFFICIAL_NEWS_LIST_URL}?page=${pageNumber}`);
const newsPageHtml = (pageNumber) => (fromHtml ? readSaved(`news-page${pageNumber}.html`) : getHtml(newsPageUrl(pageNumber)));
const discographyHtml = () => (fromHtml ? readSaved("discography.html") : getHtml("https://equal-love.jp/discography/"));

async function setOutput(values) {
  const lines = Object.entries(values).map(([name, value]) => `${name}=${value}`);
  console.log(lines.join("\n"));
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `${lines.join("\n")}\n`, "utf8");
}

// 前に公開したデータ（公開中のサイトから、またはファイルから）
// 【v448 ops2・N1】「無い（404）」と「読めない（通信の失敗・5xx・壊れた JSON）」を分ける（scripts/lib/previousData.mjs）
async function loadPrevious() {
  if (previousFile && existsSync(previousFile)) return readPreviousText(await readFile(previousFile, "utf8"));
  if (previousUrl) return readPreviousJson(previousUrl, { retry: OWN_SITE_RETRY, timeoutMs: TIMEOUT_MS });
  if (previousFile) return readPreviousText(null);
  return { state: "absent", data: null, detail: "前のデータの指定が無い", attempts: 0 };
}

const now = new Date();
const previousRead = await loadPrevious();
const previousAssessed = core.assessNewsPrevious(previousRead, { now, memberIds });
// 【v454 ops3】2回とも 404 のときの猶予の期限：サイトが動いていて（索引が読める）、最後に公開できてから absentGraceHours 以上たったら、
// 止め続けない（このまま止めると、アプリの更新・YouTube・カレンダーの公開も止まり続ける）。索引が読めない・時刻が無いときは止める側
let holdIfPreviousAbsent = holdIfPreviousAbsentFlag;
if (holdIfPreviousAbsentFlag && previousAssessed.state === core.NEWS_PREVIOUS_STATE.ABSENT && siteCheckUrl) {
  const site = await readPreviousJson(siteCheckUrl, { retry: OWN_SITE_RETRY, timeoutMs: TIMEOUT_MS });
  const lastPublishedMs = Date.parse(site.state === "ok" ? site.data?.generatedAt ?? "" : "");
  const hours = Number.isFinite(lastPublishedMs) ? (now.getTime() - lastPublishedMs) / 3600000 : null;
  const expired = core.isNewsAbsentGraceExpired({ lastPublishedMs, nowMs: now.getTime(), graceHours: absentGraceHours });
  console.log(`2回とも 404：同じサイトの索引は ${site.state}${hours === null ? "" : `（最後に公開できてから ${hours.toFixed(1)} 時間）`} → ${expired ? "猶予の期限を過ぎたので作り直す" : "止める"}`);
  if (expired) {
    holdIfPreviousAbsent = false;
    previousAssessed.detail = `${previousAssessed.detail}。サイトは動いているが最新情報だけが 404 のまま、最後の公開から ${hours.toFixed(0)} 時間（猶予 ${absentGraceHours} 時間）たったので、止め続けずに作り直した`;
  }
}
console.log(`前に公開したデータ：${previousAssessed.state}（${previousAssessed.detail}）`);
const previous = previousAssessed.previous;
const previousIsValid = Boolean(previous);
const holdAbsentNow = holdIfPreviousAbsent && previousAssessed.state === core.NEWS_PREVIOUS_STATE.ABSENT;
const holdNow = (holdIfPreviousUnreadable && core.NEWS_PREVIOUS_BLOCKING_STATES.includes(previousAssessed.state)) || holdAbsentNow;
const knownIds = new Set(previousIsValid ? previous.items.map((item) => item.id) : []);
// 【2026-12-06 v439】週に1回は上限のページまで読み直す（2ページ目より古い記事の題の訂正・削除に気づくため。アクセスは週に +4 回）
const deepRead = previousIsValid && core.isDeepReadDue(previous, now);
let fresh;
let check = null;
let report = null;
const warnings = [...firstBuild.notes];
// 【v449 ops3】今回の取得の結果を分けるための記録
const fetchFacts = { error: null, firstPageCount: null, partialError: null, discographyError: null, detailWarnings: 0 };
try {
  // 【v448 ops2】前のデータが読めずに止めるときは、公式サイトにも行かない（負荷を増やさない）
  if (holdNow) throw new Error(holdAbsentNow ? "前に公開したデータが読めない（404。前から公開しているので初回とはみなさない）ので、今回は取得しない" : "前に公開したデータが読めないので、今回は取得しない");
  // NEWS：1ページ目は必ず。2ページ目からは、新しい記事がある間だけ（上限5ページ）
  const fetchedRaw = [];
  const problems = [];
  let firstPageCount = 0;
  let pagesRead = 0;
  let partialError = null;
  for (let pageNumber = 1; pageNumber <= core.NEWS_MAX_PAGES; pageNumber += 1) {
    let html;
    try {
      html = await newsPageHtml(pageNumber);
    } catch (error) {
      if (pageNumber === 1) throw error;
      partialError = `${pageNumber}ページ目が読めない（${error.message}）。それより古い新着を見落としている可能性`;
      warnings.push(partialError);
      break;
    }
    const page = core.parseNewsListHtml(html);
    pagesRead = pageNumber;
    if (pageNumber === 1) {
      firstPageCount = page.items.length;
      fetchFacts.firstPageCount = firstPageCount;
    }
    fetchedRaw.push(...page.items);
    problems.push(...page.problems);
    page.items.filter((item) => item.unknownCategory !== null).forEach((item) => warnings.push(`知らないカテゴリ「${item.unknownCategory}」（記事 ${item.sourceId}）→「その他」にした`));
    if (!core.shouldReadNextPage({ pageItems: page.items, hasNext: page.hasNext, pageNumber, knownIds, deep: deepRead })) break;
  }
  // 上限のページまで読んでも、まだ前のデータに無い記事が続いていた → それより古い新着を見落としている可能性（初回は除く）
  if (previousIsValid && pagesRead === core.NEWS_MAX_PAGES && core.hasUnreadNewItems({ fetchedRaw, knownIds, pagesRead })) {
    warnings.push(`${core.NEWS_MAX_PAGES}ページ目まで新着が続いた。それより古い新着を見落としている可能性`);
  }
  // DISCOGRAPHY（確認待ちの候補だけ。失敗しても NEWS は止めない）
  let discographyItems = null;
  let discographyError = null;
  try {
    const parsed = core.parseDiscographyListHtml(await discographyHtml());
    if (!parsed.items.length) throw new Error("作品が1件も読めない（形が変わった可能性）");
    discographyItems = parsed.items;
  } catch (error) {
    discographyError = String(error?.message ?? error).slice(0, 200);
    warnings.push(`DISCOGRAPHY が読めない（${discographyError}）。確認待ちの候補は前のまま`);
  }
  fetchFacts.partialError = partialError;
  fetchFacts.discographyError = discographyError;
  const built = core.buildOfficialNewsData({
    fetchedRaw,
    previous: previousIsValid ? previous : null,
    discographyItems,
    knownDiscographyIds: core.knownDiscographyIdsFrom({ cdBonus, discography: discographyData, upcoming: upcomingReleaseData, liveVideos: LIVE_VIDEO_PRODUCTS }),
    knownDiscographyTitles: core.knownReleaseTitlesFrom({ songs: SONGS, upcomingRelease: upcomingReleaseData.UPCOMING_RELEASE }),
    discographyError,
    now,
    pagesRead,
    partialError,
    deepRead,
  });
  report = built.report;
  if (built.report.discographyGuard) warnings.push(built.report.discographyGuard);
  // 【2026-12-04 第2段】公式の作品ページ（1日に最大3ページ・3秒ずつ空ける・20秒の時間切れ）から TYPE・収録曲を読む。
  // 読めなくても、ほかは止めない（前の中身のまま）。保存した HTML から作るときは discography-detail-<番号>.html があるものだけ
  for (const candidate of core.releaseCandidatesNeedingDetail(built.data.candidates, now)) {
    try {
      const file = `discography-detail-${candidate.sourceId}.html`;
      if (fromHtml && !existsSync(path.join(fromHtml, file))) continue;
      const html = fromHtml ? await readSaved(file) : await getHtml(candidate.url);
      const parsed = core.parseDiscographyDetailHtml(html);
      const index = built.data.candidates.indexOf(candidate);
      if (parsed.ok && index >= 0) built.data.candidates[index] = core.attachReleaseContents(candidate, parsed, now);
      else if (!parsed.ok) console.log(`作品ページ ${candidate.sourceId}：${parsed.error}`);
    } catch (error) {
      warnings.push(`作品ページ ${candidate.sourceId} が読めない（${String(error?.message ?? error).slice(0, 120)}）。前の中身のまま`);
      fetchFacts.detailWarnings += 1;
    }
  }
  check = core.checkNewsPublication({ data: built.data, firstPageCount, problems, previous: previousIsValid ? previous : null, now, memberIds });
  warnings.push(...check.warnings);
  fresh = check.ok ? { ok: true, data: built.data } : { ok: false, error: `検査に通らない：${check.errors.join("／")}` };
  console.log(`読んだページ：NEWS ${pagesRead}${deepRead ? "（週に1回の読み直し）" : ""}・アクセス ${requestCount} 回・記事 ${built.data.items.length} 件（新着 ${report.added.length}・掘り起こし ${report.backfilled.length}・表示の変化 ${report.revised.length}・見当たらない ${report.missing.length}）・確認待ちの候補 ${built.data.candidates.length} 件`);
} catch (error) {
  fresh = { ok: false, error: String(error?.message ?? error) };
  fetchFacts.error = fresh.error;
}
if (report?.discographyGuard) fetchFacts.discographyError = fetchFacts.discographyError ?? report.discographyGuard;
const fetchKind = core.classifyNewsFetch({ ...fetchFacts, check });
console.log(`今回の取得：${fetchKind}／前のデータ：${previousAssessed.kind}`);

const decision = core.decideNewsPublication({ fresh, previous: previousIsValid ? previous : null, now, memberIds, previousState: previousAssessed.state, previousDetail: previousAssessed.detail, holdIfPreviousUnreadable, holdIfPreviousAbsent });
console.log(`判断：${decision.action}（${decision.reason}）`);
if (decision.data) {
  if (!validateOfficialNewsData(decision.data, { now, memberIds }).ok) throw new Error("公開するデータの形が正しくない");
  await mkdir(path.dirname(outFile), { recursive: true });
  await writeFile(outFile, JSON.stringify(decision.data), "utf8");
  console.log(`書き出し：${outRelative}（${decision.data.items.length} 件・最後に取得できた日時 ${decision.data.fetchedAt}）`);
} else if (!decision.hold) {
  await rm(outFile, { force: true });
}
// 知らせる：失敗したとき・形の変化の注意・見当たらない記事・新しい確認待ちの候補
const alert = decision.alert || warnings.length > 0 || Boolean(report?.missing?.length) || Boolean(report?.newCandidates?.length);
if (alert && reportFile) {
  await writeFile(reportFile, core.describeNewsRefreshForIssue({ decision, check, report, trigger, runUrl: process.env.RUN_URL ?? "", warnings }), "utf8");
}
await setOutput({ action: decision.action, fresh: decision.action === "write-fresh" ? "true" : "false", wrote: decision.data ? "true" : "false", alert: alert ? "true" : "false", hold: decision.hold ? "true" : "false", previous: previousAssessed.state, previous_kind: previousAssessed.kind, fetch: fetchKind });
