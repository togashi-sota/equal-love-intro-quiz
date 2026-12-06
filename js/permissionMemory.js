// 許可（マイク・位置情報・カメラ）の状態を、裏で確かめるための小さな部品（2026-12-07 v441 新設・本人の依頼【4】）。
//
// 【目的】一度説明を読んで許可した人に、アプリ側から同じ確認を繰り返さない。OS・ブラウザの許可画面は、アプリからは消せない
//         （iPhone のホーム画面のアプリは、起動するたびにマイク・カメラの許可を聞き直す：WebKit bug 327237。アプリでは直せない）。
// 【すること】
//   ・navigator.permissions.query で「許可済み（granted）／拒否（denied）／未定（prompt）」を確かめる。使えない環境は "unknown"
//     （古いブラウザ・名前を知らないブラウザ。Firefox は microphone を知らない）。待ちすぎない（時間切れも "unknown"）
//   ・状態を覚えておいて（メモリーの中だけ）、押した操作の中で待たずに読めるようにする（iPhone の音声認識は、押した操作の中で
//     start() を呼ばないと始まらないことがあるため、押してから問い合わせて待つことはしない）
//   ・拒否されたときに、設定から許可し直す方法を、端末ごとに短く案内する
// 【しないこと】
//   ・許可を求めない（query は画面を出さない）。OS の権限を回避しない。利用者の代わりに同意しない
//   ・現在地・声・映像を扱わない、保存しない、送らない（このファイルは状態の文字だけを扱う）
//   ・注意：Safari では、拒否してあっても geolocation が "prompt" と答えることがある（公開の報告）。そのため "denied" のときだけ
//     「拒否」と決め、"prompt" は「分からない・聞かれるかもしれない」として扱う

export const PERMISSION_STATE = Object.freeze({ GRANTED: "granted", DENIED: "denied", PROMPT: "prompt", UNKNOWN: "unknown" });
const QUERY_TIMEOUT_MS = 1500;

// 端末の種類（説明の文を選ぶためだけ。動きの判定には使わない＝機能があるかで決める）
export function detectPlatform(win = typeof window !== "undefined" ? window : null) {
  const nav = win?.navigator ?? {};
  const ua = String(nav.userAgent ?? "");
  // iPadOS 13 以降の Safari は Mac と同じ名乗り。触れる画面があれば iPad とみなす
  const isIos = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && Number(nav.maxTouchPoints) > 1);
  const isAndroid = /Android/.test(ua);
  let isStandalone = false;
  try {
    isStandalone = Boolean(nav.standalone) || Boolean(win?.matchMedia?.("(display-mode: standalone)")?.matches);
  } catch {
    isStandalone = false;
  }
  return { isIos, isAndroid, isStandalone };
}

// 1回だけ状態を確かめる（画面は出ない）。nav：navigator（テストでは偽物）
export async function queryPermissionState(name, { nav = typeof navigator !== "undefined" ? navigator : null, timeoutMs = QUERY_TIMEOUT_MS } = {}) {
  const status = await queryPermissionStatus(name, { nav, timeoutMs });
  return readState(status);
}

async function queryPermissionStatus(name, { nav, timeoutMs }) {
  const permissions = nav?.permissions;
  if (!permissions || typeof permissions.query !== "function") return null;
  try {
    return await Promise.race([
      Promise.resolve(permissions.query({ name })),
      new Promise((resolve) => setTimeout(() => resolve(null), timeoutMs)),
    ]);
  } catch {
    // 名前を知らないブラウザは TypeError
    return null;
  }
}

function readState(status) {
  const state = status?.state;
  return state === "granted" || state === "denied" || state === "prompt" ? state : PERMISSION_STATE.UNKNOWN;
}

// 状態を見張る（変わったら覚え直す）。返す：{ get()（今わかっている状態。まだなら "unknown"）, ready（Promise）, dispose() }
//   設定で許可し直した・拒否し直したときも、ブラウザが change を知らせれば追いつく
export function watchPermissionState(name, { nav = typeof navigator !== "undefined" ? navigator : null, timeoutMs = QUERY_TIMEOUT_MS, onChange = null } = {}) {
  let state = PERMISSION_STATE.UNKNOWN;
  let status = null;
  let disposed = false;
  const listener = () => {
    if (disposed) return;
    state = readState(status);
    onChange?.(state);
  };
  const ready = queryPermissionStatus(name, { nav, timeoutMs }).then((result) => {
    if (disposed) return state;
    status = result;
    state = readState(status);
    try {
      status?.addEventListener?.("change", listener);
    } catch {
      // change を知らせないブラウザ
    }
    return state;
  });
  return {
    get: () => state,
    ready,
    dispose() {
      disposed = true;
      try {
        status?.removeEventListener?.("change", listener);
      } catch {
        // 何もしない
      }
    },
  };
}

// 拒否されたときの、許可し直す方法（短く）。kind："microphone" / "geolocation" / "camera"
// 文言は端末の設定の名前。OS の版で名前が少し違うことがある（iOS 18 以降は「設定 → アプリ → Safari」）
const KIND_LABELS = Object.freeze({ microphone: "マイク", geolocation: "位置情報", camera: "カメラ" });
export function permissionSettingsHint(kind, platform = detectPlatform()) {
  const label = KIND_LABELS[kind] ?? "許可";
  if (platform?.isIos) {
    if (kind === "geolocation") {
      return "許可し直すには：iPhone の［設定］→［プライバシーとセキュリティ］→［位置情報サービス］→［Safari の Web サイト］を［使用中のみ］にしてから、もう一度押してください。";
    }
    if (platform.isStandalone) {
      return `ホーム画面のアプリは、iPhone の仕様で、開き直すたびに${label}の許可を聞かれます。アプリを閉じて開き直し、もう一度押して［許可］を選んでください。`;
    }
    return `許可し直すには：Safari のページの設定（アドレスバーのメニュー）の［Web サイトの設定］→［${label}］を［許可］か［確認］に。iPhone の［設定］→［アプリ］→［Safari］→［${label}］でも変えられます。`;
  }
  if (platform?.isAndroid) {
    if (platform.isStandalone) return `許可し直すには：このアプリを長押し →［アプリ情報］→［権限］→［${label}］を許可。または Chrome のこのサイトの設定で［${label}］を許可してください。`;
    return `許可し直すには：アドレスバーの左のアイコン →［権限］（サイトの設定）→［${label}］を許可してください。`;
  }
  return `許可し直すには：ブラウザのこのサイトの設定で［${label}］を許可してください。`;
}

// iPhone のホーム画面のアプリで、マイク・カメラの許可が起動ごとに聞き直されることの一言（初めての説明の中で1回だけ出す）
export function relaunchPromptNote(kind, platform = detectPlatform()) {
  if (!platform?.isIos || !platform.isStandalone) return "";
  if (kind !== "microphone" && kind !== "camera") return "";
  return `iPhone のホーム画面のアプリでは、iPhone の仕様で、アプリを開き直すたびに「${KIND_LABELS[kind]}の許可」を聞かれます（アプリの設定では省けません）。アプリの説明は今回だけです。`;
}
