// 通信・権限のエラーを、ふつうの人に分かる言葉にする（2026-12-16 v454 ui3・本人の指示 §11）。
// 【方針】画面には「何が起きたか」と「次にどうすればよいか」だけを短く出す。
//   Firebase のエラーコード（PERMISSION_DENIED など）や英語のメッセージは画面に出さず、console に残す（呼び出し側）。
//   動作は変えない（文を作るだけの純粋関数。どこにも送らない・保存しない）。

// エラーの種類を大まかに分ける：offline（電波が無い）／permission（許可されていない）／timeout（時間切れ）／other
export function classifyConnectionError(error, { online = typeof navigator !== "undefined" ? navigator.onLine !== false : true } = {}) {
  if (!online) return "offline";
  const code = String(error?.code ?? "").toUpperCase();
  const message = String(error?.message ?? "");
  if (code.includes("PERMISSION") || /permission/i.test(message)) return "permission";
  if (code.includes("TIMEOUT") || /timeout|timed out/i.test(message)) return "timeout";
  if (code.includes("NETWORK") || code.includes("UNAVAILABLE") || /network|offline|failed to fetch/i.test(message)) return "offline";
  return "other";
}

// action：「〜ませんでした」の前に付ける言葉（可能形の語幹）
//   例：describeConnectionError(error, { action: "対戦を始められ" }) → 「対戦を始められませんでした。…」
export function describeConnectionError(error, { action = "処理を完了でき", online } = {}) {
  const kind = classifyConnectionError(error, online === undefined ? {} : { online });
  const head = `${action}ませんでした。`;
  switch (kind) {
    case "offline":
      return `${head}電波の良い場所で、もう一度お試しください。`;
    case "permission":
      return `${head}この操作が受け付けられませんでした。アプリを一度閉じて開き直し（最新の版になります）、もう一度お試しください。`;
    case "timeout":
      return `${head}通信に時間がかかっています。少し待ってから、もう一度お試しください。`;
    default:
      return `${head}少し待ってから、もう一度お試しください。`;
  }
}

// アプリが自分で組み立てた日本語の理由か（英語の Firebase のメッセージとは区別して、日本語ならそのまま出す）
export function hasJapaneseText(text) {
  return typeof text === "string" && /[\u3040-\u30ff\u4e00-\u9fff]/.test(text);
}
