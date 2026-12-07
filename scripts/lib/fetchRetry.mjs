// 自動更新の取得で使う「回数と間隔を抑えた再試行」（2026-12-08 v444 ops・本番には未適用の候補）
//
// なぜ要るか：
// - 一時的な通信の失敗・HTTP 429（混んでいる）・5xx（相手の一時的な障害）・時間切れは、数十秒待つと直ることが多い。
//   これまでは「次の合図（予備の定期実行・翌日の Apps Script）に任せる」だけだったので、一度の瞬断でその日の更新が数時間〜1日遅れた。
// - 一方で、401・403・404 など「何度やり直しても同じ」失敗は、やり直さずにすぐ知らせる（相手に負担をかけない・原因を早く人に見せる）。
//
// 決まり（DEFAULT_RETRY）：
// - やり直すのは最大2回（最初と合わせて3回まで）。待ち時間は指数的に長くする（既定 10秒 → 20秒）。
// - 相手が Retry-After（秒または日時）を返したら、それより短くは待たない。ただし maxWaitMs（既定 60秒）より長く待てと言われたら、
//   やり直さずにあきらめる（相手の指示を守り、無理に叩かない。次の合図で取り返す）。
// - やり直すもの：通信の失敗・時間切れ・408・425・429・500・502・503・504。やり直さないもの：それ以外（401・403・404 など）。
//
// ブラウザ（tests.html）でも Node（ワークフロー）でも動くように、Node の部品は使わない。fetch・sleep・now は差し替えられる（テスト用）。

export const DEFAULT_RETRY = Object.freeze({ retries: 2, baseDelayMs: 10000, maxWaitMs: 60000 });

// やり直す価値がある HTTP の状態
export const RETRYABLE_STATUS = Object.freeze([408, 425, 429, 500, 502, 503, 504]);

export function isRetryableStatus(status) {
  return RETRYABLE_STATUS.includes(Number(status));
}

// 「やり直しても直らない」失敗（知らせる文に使う）
export function isPermanentStatus(status) {
  const value = Number(status);
  return value >= 400 && value < 500 && !isRetryableStatus(value);
}

// Retry-After の見方（秒の数字・HTTP の日時）。読めなければ null
export function parseRetryAfter(value, nowMs = Date.now()) {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  if (!text) return null;
  if (/^\d+$/.test(text)) return Number(text) * 1000;
  const at = Date.parse(text);
  if (Number.isNaN(at)) return null;
  return Math.max(0, at - nowMs);
}

// n 回目のやり直しの前に待つ時間（1回目 = base、2回目 = base×2 …）。Retry-After があれば、それより短くしない
export function retryDelayMs(attempt, { baseDelayMs = DEFAULT_RETRY.baseDelayMs, retryAfterMs = null } = {}) {
  const exponential = baseDelayMs * 2 ** Math.max(0, attempt - 1);
  return retryAfterMs === null ? exponential : Math.max(exponential, retryAfterMs);
}

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function headerOf(response, name) {
  try {
    return response?.headers?.get?.(name) ?? null;
  } catch {
    return null;
  }
}

// fetch に再試行をかぶせる。
// 返り値：{ response, attempts, retried, gaveUp, log }
// - response：最後に受け取った応答（やり直さない状態の応答もそのまま返す。呼ぶ側が ok を見て判断する）
// - 通信の失敗が最後まで続いたときは、最後のエラーを投げる（error.attempts に回数）
// - makeInit：毎回新しい init を作る関数（AbortSignal.timeout は1回ごとに作り直す必要があるため）
export async function fetchWithRetry(url, makeInit = () => ({}), options = {}) {
  const {
    retries = DEFAULT_RETRY.retries,
    baseDelayMs = DEFAULT_RETRY.baseDelayMs,
    maxWaitMs = DEFAULT_RETRY.maxWaitMs,
    fetchImpl = (...args) => globalThis.fetch(...args),
    sleep = defaultSleep,
    now = () => Date.now(),
    onRetry = null,
  } = options;
  const log = [];
  let lastError = null;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    let response = null;
    try {
      response = await fetchImpl(url, typeof makeInit === "function" ? makeInit() : makeInit);
    } catch (error) {
      lastError = error;
      log.push(`通信の失敗（${error?.name ?? "Error"}）`);
    }
    if (response) {
      if (response.ok || !isRetryableStatus(response.status)) {
        if (!response.ok) log.push(`HTTP ${response.status}（やり直しても直らない種類なので、やり直さない）`);
        return { response, attempts: attempt + 1, retried: attempt, gaveUp: false, log };
      }
      log.push(`HTTP ${response.status}`);
    }
    if (attempt === retries) {
      if (response) return { response, attempts: attempt + 1, retried: attempt, gaveUp: true, log };
      break;
    }
    const retryAfterMs = response ? parseRetryAfter(headerOf(response, "retry-after"), now()) : null;
    if (retryAfterMs !== null && retryAfterMs > maxWaitMs) {
      log.push(`Retry-After が ${Math.round(retryAfterMs / 1000)}秒（上限 ${Math.round(maxWaitMs / 1000)}秒より長い）ので、やり直さずにあきらめる`);
      return { response, attempts: attempt + 1, retried: attempt, gaveUp: true, log };
    }
    const wait = Math.min(retryDelayMs(attempt + 1, { baseDelayMs, retryAfterMs }), maxWaitMs);
    log.push(`${Math.round(wait / 1000)}秒待ってやり直す（${attempt + 1}回目）`);
    if (onRetry) onRetry({ attempt: attempt + 1, wait, status: response?.status ?? null, error: lastError });
    await sleep(wait);
  }
  const error = lastError ?? new Error("通信の失敗");
  error.attempts = retries + 1;
  error.retryLog = log;
  throw error;
}
