// 【2026-12-14 v449 friends】通信を待つ画面（フレンド・ランキング・友達を招待・参加者のプロフィール・
// バックアップ管理）で、「読み込み中…」のまま止まらないようにする共通の部品。
//
// 【なぜ必要か（本人の指示 6）】電波が無い・弱いと、Firebase の読み込み（get）は失敗を返さずに
// 待ち続けることがある（オフラインの間は、つながるまで答えが返らない）。今までは画面ごとに
// 「ログインを10秒・読み込みを20秒」待つ作りで、最悪30秒「読み込み中…」のままだった。
// また、失敗したときに［もう一度試す］が無く、画面を開き直すしか無かった。
//
// 【ここで決めること】
//   ・画面に答えを出すまでの上限：【v450 decide】通信状況から決める（pickNetworkTiming。既定 12秒・4G 10秒・3G 15秒・2G 20秒）。
//     NETWORK_LOAD_DEADLINE_MS（12秒）は「既定値」として残す（ログイン待ちとの関係の説明は下のまま）。
//     理由：①ふつうの遅い電波（4G の弱い所・地下鉄）でも Firebase の最初の接続＋読み込みは数秒で終わる
//     ②ログインの待ち（NETWORK_WAIT_TIMEOUT_MS＝10秒、js/asyncTimeout.js）より少し長くして、
//       ログインが9秒かかってもその後の読み込みに時間を残す ③本人の目安（10〜15秒）の中で、
//       人が「止まった」と感じて画面を閉じる前に案内を出す。
//   ・端末がオフライン（navigator.onLine が false）なら、待たずにすぐ「インターネットにつながっていません」。
//   ・時間切れの後で答えが届いたら（電波が戻った等）、まだその画面の最新の読み込みなら、その答えを使ってよい
//     （onLateResult。古い読み込みの答えは呼び出し側の番号で捨てる）。
//   ・この部品は Firebase も画面の状態も持たない（テストから安全に呼べる純粋な関数と、小さな DOM 部品だけ）。
//
// 【消さない約束】失敗（時間切れ・オフライン・エラー）は「0件」と別のものとして返す。
// 呼び出し側は、失敗のときに前に表示していた一覧・端末のデータ・Firebase のデータを消さない・上書きしない。

export const NETWORK_LOAD_DEADLINE_MS = 12000;

// ---- 【v450 decide・本人の判断】待ち時間を12秒の固定にしない ----
// 本人の判断（2026-12-15）：「12秒を絶対の固定値とせず、実際の通信状況と使いやすさを考える。オフラインはすぐ案内、
// 通信中は適切な時間で再試行。既存のフレンドデータは消さない」。
// 決め方：
//   ・オフライン（navigator.onLine === false）：待たない（今までどおり OFFLINE をすぐ返す）
//   ・通信中：navigator.connection（Android の Chrome など。iPhone の Safari には無い）があれば、その見込み
//     （effectiveType・rtt・saveData）で決める。無ければ控えめな既定値（ふつうの電波の想定）。
//   ・slowNoticeMs：この時間を過ぎたら、待ちながら「時間がかかっています」を出す（早めに知らせる。止めはしない）
//   ・deadlineMs：この時間で待つのをやめ、「読み込めませんでした」＋［もう一度試す］（遅れて届いた答えはそのまま使う）
// 数字の理由：Firebase の最初の接続＋1回の読み込みは、4G なら多くは1〜3秒、3G・混んだ所で5〜8秒（推定・実機では未確認）。
//   「止まった？」と感じ始める前（4〜6秒）に状況を伝え、遅い回線ほど長く待つ（すぐ失敗にすると、待てば読めた人に［もう一度試す］を
//   押させてしまうため）。上限 20秒は、2G でもそれ以上待つより［もう一度試す］の方が早いことが多いため。
export const NETWORK_TIMING_PRESETS = Object.freeze({
  fast: Object.freeze({ slowNoticeMs: 4000, deadlineMs: 10000, label: "4g" }),
  normal: Object.freeze({ slowNoticeMs: 5000, deadlineMs: 12000, label: "default" }),
  slow: Object.freeze({ slowNoticeMs: 6000, deadlineMs: 15000, label: "3g" }),
  verySlow: Object.freeze({ slowNoticeMs: 8000, deadlineMs: 20000, label: "2g" }),
});

// 通信状況（navigator.connection）から待ち時間を決める。connection が無い・読めないときは normal（控えめな既定値）
export function pickNetworkTiming(nav = typeof navigator !== "undefined" ? navigator : undefined) {
  const connection = nav?.connection ?? nav?.mozConnection ?? nav?.webkitConnection ?? null;
  if (!connection || typeof connection !== "object") return NETWORK_TIMING_PRESETS.normal;
  const type = String(connection.effectiveType ?? "");
  const rtt = Number(connection.rtt);
  if (type === "slow-2g" || type === "2g" || (Number.isFinite(rtt) && rtt >= 1500)) return NETWORK_TIMING_PRESETS.verySlow;
  if (type === "3g" || connection.saveData === true || (Number.isFinite(rtt) && rtt >= 600)) return NETWORK_TIMING_PRESETS.slow;
  if (type === "4g") return NETWORK_TIMING_PRESETS.fast;
  return NETWORK_TIMING_PRESETS.normal;
}

// 「時間がかかっています」の文（読み込み。待ち続けていること・やめずに待てることを伝える）
export function describeNetworkLoadSlow({ subject = "内容" } = {}) {
  return `${subject}の読み込みに時間がかかっています。このまま待つと、読み込めしだい表示します。`;
}

export const NETWORK_LOAD_STATUS = Object.freeze({
  OK: "ok", // 読み込めた（0件も含む。0件かどうかは呼び出し側が value で判断する）
  FAILED: "failed", // 通信のエラー・読み込みの失敗（ok:false が返った／例外）
  TIMEOUT: "timeout", // 決めた時間までに答えが無かった
  OFFLINE: "offline", // 端末がオフライン（読み込みを始めていない）
});

// 端末がオフラインか（navigator.onLine === false のときだけ true。分からないときは false＝試してみる）
export function isBrowserOffline(nav = typeof navigator !== "undefined" ? navigator : undefined) {
  return nav?.onLine === false;
}

// loader（Promise を返す関数）を、決めた時間までだけ待つ。
// 戻り値：Promise<{ status, value }>（失敗しても reject しない）
//   ・loader の答えが { ok: false } の形なら FAILED、それ以外は OK（value に答えをそのまま入れる）
//   ・時間切れなら TIMEOUT（loader は止めない。後で答えが届いたら onLateResult({status, value}) を1回だけ呼ぶ）
//   ・isOffline() が true なら loader を呼ばずに OFFLINE
// timers はテスト用の差し替え（{ setTimeout, clearTimeout }）。
export function loadWithDeadline(loader, options = {}) {
  // 【v450 decide】timeoutMs を渡さなければ、通信状況から決める（pickNetworkTiming）。onSlow を渡すと slowNoticeMs で1回呼ぶ
  const timing = pickNetworkTiming();
  const {
    timeoutMs = timing.deadlineMs,
    slowNoticeMs = timing.slowNoticeMs,
    onSlow = null,
    isOffline = isBrowserOffline,
    onLateResult = null,
    timers = { setTimeout: (fn, ms) => setTimeout(fn, ms), clearTimeout: (id) => clearTimeout(id) },
  } = options;
  if (isOffline()) return Promise.resolve({ status: NETWORK_LOAD_STATUS.OFFLINE, value: null });
  let slowTimerId = null;
  let finished = false;
  if (typeof onSlow === "function" && slowNoticeMs < timeoutMs) {
    slowTimerId = timers.setTimeout(() => {
      if (finished) return;
      try {
        onSlow();
      } catch {
        // 案内の描画に失敗しても、読み込みは続ける
      }
    }, slowNoticeMs);
  }

  let settledByTimeout = false;
  let timerId = null;
  const toOutcome = (value) =>
    value && typeof value === "object" && value.ok === false
      ? { status: NETWORK_LOAD_STATUS.FAILED, value }
      : { status: NETWORK_LOAD_STATUS.OK, value };

  let work;
  try {
    work = Promise.resolve(loader()).then(toOutcome, (error) => ({ status: NETWORK_LOAD_STATUS.FAILED, value: null, error }));
  } catch (error) {
    work = Promise.resolve({ status: NETWORK_LOAD_STATUS.FAILED, value: null, error });
  }
  const timeout = new Promise((resolve) => {
    timerId = timers.setTimeout(() => {
      settledByTimeout = true;
      resolve({ status: NETWORK_LOAD_STATUS.TIMEOUT, value: null });
    }, timeoutMs);
  });
  work.then((outcome) => {
    if (settledByTimeout && typeof onLateResult === "function") {
      try {
        onLateResult(outcome);
      } catch {
        // 遅れて届いた答えの描画に失敗しても、画面の今の案内はそのまま残す
      }
    }
  });
  return Promise.race([work, timeout]).finally(() => {
    finished = true;
    timers.clearTimeout(timerId);
    if (slowTimerId !== null) timers.clearTimeout(slowTimerId);
  });
}

// 「前の表示を残して読み直す」一覧の読み込みの進め方（フレンドの一覧で使う。画面の部品を持たないのでテストできる）。
//   load：読み込みの関数（{ ok, ... } を返す）
//   hasPrevious()：前に読み込めた一覧を今表示しているか（失敗のときに残すかどうか）
//   onLoading({ hasPrevious })：読み込みを始めた（前の一覧が無ければ「読み込み中…」を出す）
//   onSuccess(value)：読み込めた（0件を含む。時間切れの後で届いた最新の答えでも呼ぶ）
//   onFailure({ status, hasPrevious })：読み込めなかった（前の一覧は消さずに残す）
//   options：{ timeoutMs, isOffline }（テスト用の差し替え。省略で 12秒・navigator.onLine）
// reload() を何回呼んでも、使うのは最後の1回の答えだけ（もう一度試す・開き直しで、古い待ちの答えを捨てる）。
// この部品は端末の保存データ・Firebase に何も書かない（呼び出し側の描画だけを呼ぶ）。
// 【v450 decide】onSlow({ hasPrevious })：まだ待っているが時間がかかっているとき（通信状況で決めた時間。止めずに知らせるだけ）
export function createListLoadController({ load, hasPrevious = () => false, onLoading, onSlow, onSuccess, onFailure, options = () => ({}) }) {
  let latestRequest = 0;
  let status = "idle";
  const succeed = (value) => {
    status = NETWORK_LOAD_STATUS.OK;
    onSuccess?.(value);
  };
  return {
    getStatus: () => status,
    async reload() {
      const request = ++latestRequest;
      status = "loading";
      onLoading?.({ hasPrevious: hasPrevious() });
      const { timeoutMs, slowNoticeMs, isOffline } = options() ?? {};
      const outcome = await loadWithDeadline(() => load(), {
        timeoutMs,
        slowNoticeMs,
        isOffline,
        onSlow: () => {
          if (request === latestRequest) onSlow?.({ hasPrevious: hasPrevious() });
        },
        onLateResult: (late) => {
          if (request === latestRequest && late.status === NETWORK_LOAD_STATUS.OK) succeed(late.value);
        },
      });
      if (request !== latestRequest) return status; // 新しい読み込みが始まっている：古い答えは捨てる
      if (outcome.status !== NETWORK_LOAD_STATUS.OK) {
        status = outcome.status;
        onFailure?.({ status: outcome.status, hasPrevious: hasPrevious() });
        return status;
      }
      succeed(outcome.value);
      return status;
    },
  };
}

// 失敗の案内の文。subject は「フレンド」「ランキング」などの名前。
// keptPrevious が true なら「前に読み込んだ内容を表示しています」を足す（消していないことを伝える）。
export function describeNetworkLoadFailure(status, { subject = "内容", keptPrevious = false } = {}) {
  const kept = keptPrevious ? `前に読み込んだ${subject}を表示しています。` : "";
  if (status === NETWORK_LOAD_STATUS.OFFLINE) {
    return `インターネットにつながっていないため、${subject}を読み込めませんでした。${kept}つながったら［もう一度試す］を押してください。`;
  }
  return `通信できなかったため、${subject}を読み込めませんでした。${kept}電波の良い場所で［もう一度試す］を押してください。`;
}

export const NETWORK_RETRY_LABEL = "もう一度試す";

// 失敗の案内（文＋［もう一度試す］）の部品を作る。doc は document（テストで差し替え可）。
// 押すと onRetry を呼ぶ（呼び出し側が、古い待ちを捨てて読み込み直す）。
export function buildNetworkRetryNotice(doc, { status, subject, keptPrevious = false, onRetry, className = "" } = {}) {
  const box = doc.createElement("div");
  box.className = `network-retry-notice${className ? ` ${className}` : ""}`;
  box.setAttribute("role", "status");
  box.dataset.networkStatus = status ?? "";
  const text = doc.createElement("p");
  text.className = "network-retry-notice-text";
  text.textContent = describeNetworkLoadFailure(status, { subject, keptPrevious });
  box.appendChild(text);
  const button = doc.createElement("button");
  button.type = "button";
  button.className = "secondary-button network-retry-button";
  button.textContent = NETWORK_RETRY_LABEL;
  button.addEventListener("click", () => {
    if (typeof onRetry === "function") onRetry();
  });
  box.appendChild(button);
  return box;
}

// 書き込みを伴う操作（引き継ぎコードの発行・使用、復旧の依頼、ルームを作る・参加する）は、
// 途中で止めると「届いたか分からない」状態になるので、時間切れで打ち切らない。代わりに、
// 決めた時間を過ぎても終わらなければ「時間がかかっています」を出すだけにする（onSlow を1回呼ぶ）。
// 戻り値は取り消しの関数（終わったら呼ぶ）。
// 【v450 decide】待つ時間は通信状況から（pickNetworkTiming の slowNoticeMs。前は12秒の固定）
export function scheduleSlowNotice(onSlow, delayMs = pickNetworkTiming().slowNoticeMs, timers = { setTimeout: (fn, ms) => setTimeout(fn, ms), clearTimeout: (id) => clearTimeout(id) }) {
  let done = false;
  const id = timers.setTimeout(() => {
    if (!done && typeof onSlow === "function") onSlow();
  }, delayMs);
  return () => {
    done = true;
    timers.clearTimeout(id);
  };
}

export const SLOW_WRITE_NOTICE =
  "通信に時間がかかっています。このまま少しお待ちください（電波の良い場所へ移ると早く終わることがあります）。";
export const OFFLINE_ACTION_NOTICE =
  "インターネットにつながっていません。つながってから、もう一度押してください。";
