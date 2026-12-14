// 文字をクリップボードに入れる共通の部品（v451 report）。
// 質問AIの［この回答を報告用にコピー］（js/qaScreen.js）にあった処理を、そのままここへ移した。
// 「この情報が違うかも」（js/infoReportPanel.js）も同じ処理を使う（同じものを2か所に書かない）。
// 利用者がボタンを押したときだけ呼ぶ。送信・保存はしない。
// 戻り値：コピーできたら true（できなければ false。例外は外に出さない）

export async function copyText(text, { doc = globalThis.document, nav = globalThis.navigator } = {}) {
  try {
    if (nav?.clipboard?.writeText) {
      await nav.clipboard.writeText(text);
      return true;
    }
  } catch (error) {
    // 下の方法を試す
  }
  // 古いブラウザ：見えない入力欄に入れてコピーする
  try {
    const area = doc.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    doc.body.appendChild(area);
    area.select();
    const done = doc.execCommand("copy");
    area.remove();
    return done;
  } catch (error) {
    return false;
  }
}
