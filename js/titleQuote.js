// 曲名・作品名を「」で囲む小さな部品（2026-12-14 v448 center 新設）。
// 正式な曲名にすでに「」が付いている曲（「君と私の歌」・「部活中に目が合うなって思ってたんだ」・「ドライブ デート 都内」）を
// もう一度「」で囲むと「「君と私の歌」」と二重になるので、そのときは囲まない。
export function quoteTitle(title) {
  const text = String(title ?? "");
  if (!text) return "";
  return /^「[^「」]*」$/.test(text) ? text : `「${text}」`;
}
