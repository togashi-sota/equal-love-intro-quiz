// 自動更新の「前に公開したデータ」を読む共通の決まり（2026-12-14 v448 ops2・本番には未適用の候補）
//
// なぜ要るか（N1）：
// - 自動更新は、前に公開したデータ（自分の GitHub Pages）を「前のデータ」として読み、新しく取れた分を足して公開する。
// - これまでは、読めなかった理由を区別していなかった。404（まだ公開したことが無い）も、通信の失敗・5xx・壊れた JSON も、
//   同じ「前のデータは無い」として扱っていた。
// - 最新情報（NEWS）は公式の一覧を最大5ページ（50件）しか読まないので、「無い」と思って作り直すと、それより古い記事が公開から落ち、
//   二度と戻らない（NEWS には、カレンダーのような git の土台・記録の枝が無い）。
// - そこで、「無い（absent）」と「読めない（unreadable）」を分けて返す。読めないときに作り直すかどうかは、呼ぶ側が決める。
//
// 返り値：{ state, data, detail, attempts }
// - state "ok"：読めた（data に中身）
// - state "absent"：404・410（本当に無い）・ファイルが無い
// - state "unreadable"：通信の失敗・時間切れ・5xx・429・そのほかの HTTP の失敗・JSON が壊れている（あるはずなのに読めない）
//
// ブラウザ（tests.html）でも Node（ワークフロー）でも動くように、Node の部品は使わない（ファイルは呼ぶ側が読んで readPreviousText に渡す）。
//
// 【2026-12-14 v449 ops3・N1】返り値に kind（なぜ読めないか）を足した。state は今までのまま（呼ぶ側の判断は state で足りる）。
// - kind "ok"：読めた
// - kind "absent"：本当に無い（404・410・ファイルが無い）
// - kind "fetch-failed"：取得失敗（通信の失敗・時間切れ・5xx・429・そのほかの HTTP の失敗）
// - kind "empty"：空データ（200 だが本文が空。中身の件数が 0 の判定は classifyPreviousContent で呼ぶ側が足す）
// - kind "corrupt"：破損データ（JSON が壊れている。形の検査に合わないのは呼ぶ側が決める）
// - kind "partial"：部分的（形の合わない一部を外して、9割以上が残った。呼ぶ側の salvage が付ける）
import { fetchWithRetry } from "./fetchRetry.mjs";

export const PREVIOUS_STATE = Object.freeze({ OK: "ok", ABSENT: "absent", UNREADABLE: "unreadable" });
export const PREVIOUS_KIND = Object.freeze({ OK: "ok", ABSENT: "absent", FETCH_FAILED: "fetch-failed", EMPTY: "empty", CORRUPT: "corrupt", PARTIAL: "partial" });

// 「読めない」のうち、作り直してはいけないもの（＝前のデータがあるはずなのに使えない）
export const PREVIOUS_BLOCKING_KINDS = Object.freeze([PREVIOUS_KIND.FETCH_FAILED, PREVIOUS_KIND.EMPTY, PREVIOUS_KIND.CORRUPT]);

// 読めた中身の件数が 0 なら「空データ」に直す（公開する側は 0 件のデータを公開しないので、0 件が来たら壊れている）
export function classifyPreviousContent(read, countOf) {
  if (read?.state !== PREVIOUS_STATE.OK) return read;
  let count = null;
  try {
    count = countOf(read.data);
  } catch {
    count = null;
  }
  if (count === 0) return { ...read, state: PREVIOUS_STATE.UNREADABLE, kind: PREVIOUS_KIND.EMPTY, data: null, detail: `${read.detail}が、中身が0件（空データ）` };
  return read;
}

// 自分の公開サイトの一時的な失敗のやり直し（今までと同じ：最大2回・5秒→10秒・待ちの上限30秒）
export const OWN_SITE_RETRY = Object.freeze({ retries: 2, baseDelayMs: 5000, maxWaitMs: 30000 });

// 「本当に無い」とみなす HTTP の状態（これ以外の失敗は「読めない」）
export const ABSENT_STATUS = Object.freeze([404, 410]);

// キャッシュを通さずにもう1回読むための URL（GitHub Pages の配信のキャッシュが古い・壊れているとき用。中身は同じファイル）
export function cacheBustedUrl(url, nowMs = Date.now()) {
  const separator = String(url).includes("?") ? "&" : "?";
  return `${url}${separator}previous-check=${nowMs}`;
}

// 文字列（ファイルの中身など）から。null・undefined はファイルが無い＝absent
export function readPreviousText(text) {
  if (text === null || text === undefined) return { state: PREVIOUS_STATE.ABSENT, kind: PREVIOUS_KIND.ABSENT, data: null, detail: "ファイルが無い", attempts: 0 };
  return parseBody(String(text), "ファイルから読めた", 0);
}

// 本文（文字列）を読む：空なら empty、JSON が壊れていれば corrupt
function parseBody(text, okDetail, attempts) {
  if (!text.trim()) return { state: PREVIOUS_STATE.UNREADABLE, kind: PREVIOUS_KIND.EMPTY, data: null, detail: "本文が空（空データ）", attempts };
  try {
    return { state: PREVIOUS_STATE.OK, kind: PREVIOUS_KIND.OK, data: JSON.parse(text), detail: okDetail, attempts };
  } catch (error) {
    return { state: PREVIOUS_STATE.UNREADABLE, kind: PREVIOUS_KIND.CORRUPT, data: null, detail: `JSON が壊れている（${error?.name ?? "エラー"}）`, attempts };
  }
}

async function readOnce(url, { fetchImpl, sleep, timeoutMs, retry }) {
  let result;
  try {
    result = await fetchWithRetry(url, () => ({ headers: { Accept: "application/json" }, signal: makeTimeoutSignal(timeoutMs) }), { ...retry, fetchImpl, sleep });
  } catch (error) {
    return { state: PREVIOUS_STATE.UNREADABLE, kind: PREVIOUS_KIND.FETCH_FAILED, data: null, detail: `通信の失敗（${error?.name ?? "エラー"}）`, attempts: error?.attempts ?? 1 };
  }
  const { response, attempts } = result;
  if (response.ok) {
    // 本文を文字で読めるときは、空（empty）と壊れた JSON（corrupt）を分ける
    if (typeof response.text === "function") {
      let text;
      try {
        text = await response.text();
      } catch (error) {
        return { state: PREVIOUS_STATE.UNREADABLE, kind: PREVIOUS_KIND.FETCH_FAILED, data: null, detail: `本文を読む途中で失敗（${error?.name ?? "エラー"}）`, attempts };
      }
      return parseBody(String(text ?? ""), "読めた", attempts);
    }
    try {
      return { state: PREVIOUS_STATE.OK, kind: PREVIOUS_KIND.OK, data: await response.json(), detail: "読めた", attempts };
    } catch (error) {
      return { state: PREVIOUS_STATE.UNREADABLE, kind: PREVIOUS_KIND.CORRUPT, data: null, detail: `JSON が壊れている（${error?.name ?? "エラー"}）`, attempts };
    }
  }
  if (ABSENT_STATUS.includes(Number(response.status))) return { state: PREVIOUS_STATE.ABSENT, kind: PREVIOUS_KIND.ABSENT, data: null, detail: `HTTP ${response.status}（公開されていない）`, attempts };
  return { state: PREVIOUS_STATE.UNREADABLE, kind: PREVIOUS_KIND.FETCH_FAILED, data: null, detail: `HTTP ${response.status}`, attempts };
}

function makeTimeoutSignal(ms) {
  return typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function" ? AbortSignal.timeout(ms) : undefined;
}

// 404 を「本当に無い」と決める前に待つ時間（公開の切りかえの途中などの一時的な 404 を、無いと決めないため）
export const ABSENT_RECHECK_MS = 10000;

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// URL から読む。
// 【2026-12-15 v451 ops・N1 の手元の検証で見つけた穴の直し】
// - 1回目は「キャッシュを通さない URL」で読む。続けて動いた2回目の実行が、配信のキャッシュに残った「1回目より前のデータ」を
//   前のデータとして読むと、公式が読めない日に1回目の新着を公開から外してしまうため（手元の再現 C02・C03）。
// - 1回目が読めない（通信の失敗・5xx・壊れた JSON）ときは、ふつうの URL（配信の写し）でもう1回だけ読む（今までの2段の読み方の順番を入れかえた）。
// - 1回目が 404 のときは、ABSENT_RECHECK_MS 待ってから、もう1回だけキャッシュを通さずに確かめる。2回とも 404 のときだけ「無い」。
//   一時的な 404 を「無い」と決めて作り直すと、公式の一覧の5ページより古い記事が公開から消え、二度と戻らないため（手元の再現 S08：110件 → 50件）。
//   確かめ直しが「読めない」なら「無い」とは決めない（読めないのと、無いのは違う）。
// cacheBust=false のときは、ふつうの URL を1回だけ（今までどおり）。
export async function readPreviousJson(url, options = {}) {
  const { fetchImpl = (...args) => globalThis.fetch(...args), sleep, timeoutMs = 20000, retry = OWN_SITE_RETRY, cacheBust = true, now = () => Date.now(), absentRecheckMs = ABSENT_RECHECK_MS } = options;
  if (!url) return { state: PREVIOUS_STATE.ABSENT, kind: PREVIOUS_KIND.ABSENT, data: null, detail: "URL の指定が無い", attempts: 0 };
  if (!cacheBust) return readOnce(url, { fetchImpl, sleep, timeoutMs, retry });
  const first = await readOnce(cacheBustedUrl(url, now()), { fetchImpl, sleep, timeoutMs, retry });
  if (first.state === PREVIOUS_STATE.OK) return first;
  // 確かめ直し・2回目は、やり直しを1回までにする（自分の公開サイトに負担をかけない）
  const lightRetry = { ...retry, retries: Math.min(1, retry.retries ?? 1) };
  if (first.state === PREVIOUS_STATE.ABSENT) {
    await (sleep ?? defaultSleep)(absentRecheckMs);
    const again = await readOnce(cacheBustedUrl(url, now() + 1), { fetchImpl, sleep, timeoutMs, retry: lightRetry });
    const attempts = first.attempts + again.attempts;
    if (again.state === PREVIOUS_STATE.OK) return { ...again, detail: `1回目は ${first.detail}、確かめ直すと読めた（一時的な 404）`, attempts };
    if (again.state === PREVIOUS_STATE.ABSENT) return { ...first, detail: `${first.detail}（確かめ直しても 404）`, attempts };
    return { state: PREVIOUS_STATE.UNREADABLE, kind: again.kind, data: null, detail: `1回目は ${first.detail}、確かめ直すと読めない（${again.detail}）。無いとは決めない`, attempts };
  }
  const second = await readOnce(url, { fetchImpl, sleep, timeoutMs, retry: lightRetry });
  if (second.state === PREVIOUS_STATE.OK) return { ...second, detail: `キャッシュを通さずには読めず（${first.detail}）、配信の写しで読めた`, attempts: first.attempts + second.attempts };
  // 2回目が 404 でも、1回目が「読めない」なら「無い」とは決めない（読めないのと、無いのは違う）。kind は1回目の訳
  return { state: PREVIOUS_STATE.UNREADABLE, kind: first.kind, data: null, detail: `${first.detail}／配信の写しでも読めない（${second.detail}）`, attempts: first.attempts + second.attempts };
}
