// 【2026-12-15 v451 ops・N1】手元の再現（scripts/checks/n1/run-n1-scenarios.mjs）で見つけた3つの穴の直しを、tests.html の組でも確かめる。
// 1. 一時的な 404 を「本当に無い」と決めない（待ってもう1回確かめる）→ 古い記事を公開から落とさない（再現 S08）
// 2. 前のデータは、まずキャッシュを通さない URL で読む → 続けて動いた2回目が、配信の古い写しで1回目の新着を外さない（再現 C02〜C05）
// 3. 記録の枝を、記録より古い実行のデータで書きかえない（再現 C06）
// 公式サイト・GitHub には繋がない（fetch はテストの中の偽物）。
import { ABSENT_RECHECK_MS, PREVIOUS_KIND, PREVIOUS_STATE, readPreviousJson } from "../scripts/lib/previousData.mjs";
import { isOlderThanArchive } from "../scripts/lib/calendarPrevious.mjs";
import { assertEqual } from "./test-utils.js";

const fetchText = async (file) => (await fetch(file, { cache: "no-store" })).text();
const URL_PLAIN = "https://example.test/data/official-news.json";

// 偽の fetch：URL ごとの答えを順番に返す。数字＝その HTTP の状態、"throw"＝通信の失敗、文字列＝200 でその本文
function fakeFetch(sequence) {
  const calls = [];
  const impl = async (url) => {
    calls.push(url);
    const next = sequence[Math.min(calls.length - 1, sequence.length - 1)];
    if (next === "throw") throw Object.assign(new Error("通信の失敗"), { name: "TypeError" });
    if (typeof next === "number") return { ok: next >= 200 && next < 300, status: next, headers: { get: () => null }, text: async () => "" };
    return { ok: true, status: 200, headers: { get: () => null }, text: async () => next };
  };
  return { impl, calls };
}

// 配信のキャッシュの再現：ふつうの URL は古い本文、キャッシュを通さない URL（?previous-check=）は今の本文
function cdnFetch({ stale, fresh }) {
  const calls = [];
  const impl = async (url) => {
    calls.push(url);
    const body = String(url).includes("previous-check=") ? fresh : stale;
    return { ok: true, status: 200, headers: { get: () => null }, text: async () => body };
  };
  return { impl, calls };
}

export async function runAutoPreviousRecheckTests() {
  const waits = [];
  const recordSleep = async (ms) => waits.push(ms);
  const body = JSON.stringify({ schema: 1, items: [{ id: "a" }] });

  // 1. 一時的な 404
  let fake = fakeFetch([404, body]);
  let read = await readPreviousJson(URL_PLAIN, { fetchImpl: fake.impl, sleep: recordSleep, now: () => 1 });
  assertEqual([read.state, read.data?.items?.length, fake.calls.length], [PREVIOUS_STATE.OK, 1, 2], "前のデータ：1回だけ 404 → 待ってもう1回確かめると読めた → 使う（作り直さない）");
  assertEqual(waits.includes(ABSENT_RECHECK_MS), true, `前のデータ：404 のあと ${ABSENT_RECHECK_MS / 1000}秒待ってから確かめ直す`);
  fake = fakeFetch([404, 404]);
  read = await readPreviousJson(URL_PLAIN, { fetchImpl: fake.impl, sleep: async () => {}, now: () => 1 });
  assertEqual([read.state, read.kind, fake.calls.length], [PREVIOUS_STATE.ABSENT, PREVIOUS_KIND.ABSENT, 2], "前のデータ：2回とも 404 → 本当に無い（初回）");
  fake = fakeFetch([404, 503, 503]);
  read = await readPreviousJson(URL_PLAIN, { fetchImpl: fake.impl, sleep: async () => {}, now: () => 1 });
  assertEqual([read.state, read.kind], [PREVIOUS_STATE.UNREADABLE, PREVIOUS_KIND.FETCH_FAILED], "前のデータ：404 のあと確かめ直すと 503 → 「読めない」（無いとは決めない＝hold の側）");
  fake = fakeFetch([404, ""]);
  read = await readPreviousJson(URL_PLAIN, { fetchImpl: fake.impl, sleep: async () => {}, now: () => 1 });
  assertEqual([read.state, read.kind], [PREVIOUS_STATE.UNREADABLE, PREVIOUS_KIND.EMPTY], "前のデータ：404 のあと確かめ直すと空の本文 → 空データ（無いとは決めない）");
  assertEqual(fake.calls.every((url) => url.includes("previous-check=")), true, "前のデータ：404 の確かめ直しも、キャッシュを通さない URL で読む");

  // 2. 配信の古い写し
  const stale = JSON.stringify({ schema: 1, items: [{ id: "old" }] });
  const fresh = JSON.stringify({ schema: 1, items: [{ id: "new" }, { id: "old" }] });
  const cdn = cdnFetch({ stale, fresh });
  read = await readPreviousJson(URL_PLAIN, { fetchImpl: cdn.impl, sleep: async () => {}, now: () => 1 });
  assertEqual([read.data?.items?.length, cdn.calls.length, cdn.calls[0].includes("previous-check=")], [2, 1, true], "前のデータ：配信のキャッシュが古くても、キャッシュを通さない URL の今のデータを使う（1回目の新着を外さない）");
  fake = fakeFetch([503, 503, 503, body]);
  read = await readPreviousJson(URL_PLAIN, { fetchImpl: fake.impl, sleep: async () => {}, now: () => 1 });
  assertEqual([read.state, fake.calls.at(-1)], [PREVIOUS_STATE.OK, URL_PLAIN], "前のデータ：キャッシュを通さない URL が 5xx でも、配信の写しで読めれば使う（hold にしない）");
  fake = fakeFetch(["throw", "throw", "throw", 404]);
  read = await readPreviousJson(URL_PLAIN, { fetchImpl: fake.impl, sleep: async () => {}, now: () => 1 });
  assertEqual([read.state, read.kind], [PREVIOUS_STATE.UNREADABLE, PREVIOUS_KIND.FETCH_FAILED], "前のデータ：通信の失敗のあと配信の写しが 404 → 「読めない」のまま（無いとは決めない）");
  fake = fakeFetch([404]);
  read = await readPreviousJson(URL_PLAIN, { fetchImpl: fake.impl, sleep: async () => {}, cacheBust: false });
  assertEqual([read.state, fake.calls], [PREVIOUS_STATE.ABSENT, [URL_PLAIN]], "前のデータ：cacheBust=false はふつうの URL を1回だけ（今までの使い方）");

  // 3. 記録の枝の順番
  const archive = { fetchedAt: "2026-12-15T03:00:00.000Z" };
  assertEqual(
    [
      isOlderThanArchive({ archive, next: { fetchedAt: "2026-12-15T02:59:59.000Z" } }),
      isOlderThanArchive({ archive, next: { fetchedAt: "2026-12-15T03:00:00.000Z" } }),
      isOlderThanArchive({ archive, next: { fetchedAt: "2026-12-16T03:00:00.000Z" } }),
      isOlderThanArchive({ archive: { fetchedAt: null }, next: { fetchedAt: "2026-12-15T00:00:00.000Z" } }),
      isOlderThanArchive({ archive: null, next: { fetchedAt: "2026-12-15T00:00:00.000Z" } }),
    ],
    [true, false, false, false, false],
    "記録の枝：記録より前に取得したデータだけ「古い」（同じ時刻・新しい・日時が読めない・記録が無い は今までどおり）",
  );
}

// スクリプト・ワークフロー案が、直した決まりを使っているか（文字で確かめる）
export async function runAutoPreviousV451WiringTests() {
  const archiveScript = await fetchText("./scripts/calendar/archive-calendar.mjs");
  assertEqual(archiveScript.includes("isOlderThanArchive({ archive, next })"), true, "記録のスクリプト：記録より古い実行のデータでは書かない");
  const workflow = await fetchText("./.github/workflows/deploy-pages.yml");
  const newsKeep = workflow.slice(workflow.indexOf("id: news_keep"), workflow.indexOf("- name:", workflow.indexOf("id: news_keep")));
  assertEqual(newsKeep.includes('"$SITE/data/official-news.json?previous-check=$(date +%s)"'), true, "ワークフロー案：最新情報の入れ直しは、まずキャッシュを通さない URL で読む");
  const calendarKeep = workflow.slice(workflow.indexOf("id: calendar_keep"), workflow.indexOf("- name:", workflow.indexOf("id: calendar_keep")));
  assertEqual(calendarKeep.includes("official-schedule.json?previous-check=$(date +%s)"), true, "ワークフロー案：カレンダーの入れ直しも、まずキャッシュを通さない URL で読む");
  const runner = await fetchText("./scripts/checks/n1/run-n1-scenarios.mjs");
  assertEqual(["S08", "C02", "C06"].every((id) => runner.includes(`id: "${id}"`)), true, "手元の再現：見つけた穴の場合（S08・C02・C06）を残している");
}

export async function runAutoPreviousV451Tests() {
  console.log("--- 自動更新：一時的な 404・配信の古い写し・記録の順番の入れかわりで、前の正常なデータを失わない（v451 ops・N1） ---");
  await runAutoPreviousRecheckTests();
  await runAutoPreviousV451WiringTests();
}
