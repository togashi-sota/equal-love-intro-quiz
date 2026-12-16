// 引き継ぎコード・管理者経由の復旧で、この端末に記録があるときに出す「引き継ぐ前の確認」の画面部品（2026-12-16 v453 transfer 係・本人の指示 §3）。
// 【約束】データがある端末を、確認なしに上書きしない。何を足し・何が残り・何が失われうるかを先に見せ、本人が選んでから進む。
// ・文は js/transferMerge.js の describeTransferConfirmation / describeTransferResult（純粋関数）が作る。ここは並べるだけ。
// ・文字はすべて textContent で入れる（innerHTML を使わない）。
// ・選べるのは「両方の記録を残す（おすすめ）」「置き換える（前からの動き・2段目の確認つき）」「キャンセル」。キャンセルは何もしない（Firebase にも書かない）。

import { describeTransferChoicesShort, TRANSFER_MODE_MERGE, TRANSFER_MODE_REPLACE } from "./transferMerge.js";

function el(tag, { className = "", text = "", attrs = {} } = {}) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
  return node;
}

function list(lines, className = "transfer-confirm-list") {
  const ul = el("ul", { className });
  lines.forEach((line) => ul.appendChild(el("li", { text: line })));
  return ul;
}

// container：中身を作り直す入れ物（index.html の #device-transfer-confirm など）
// summary：js/backupSync.js getLocalTransferSummary().summary
// actionLabel：「引き継ぐ」「復元する」など（見出し・置き換えの確認のボタンに使う）
// onConfirm(mode)／onCancel()：押したときに呼ぶ
//
// 【2026-12-16 v454 ui3・本人の指示 §7】短く・選びやすく作り直した。
// ・見えている所：この端末の記録の数（大きな数字の札）／3つのボタン（両方残す〈おすすめ〉・置き換える・キャンセル）／大事な注意。
// ・細かい統合の決まり（v453 の「追加・残る・変わる・失われうる」）は「くわしい決まり」の折りたたみ（<details>）へ。
// ・置き換えは誤操作で走らないよう、押すと2段目の確認（失うものを書き、［戻る］が既定のフォーカス）を出す。
//   2段目を出した直後の 600ms は確認ボタンを受け付けない（同じ所の二度押しで、そのまま置き換えにならないように）。
export const REPLACE_CONFIRM_GUARD_MS = 600;

export function showTransferConfirm(container, { summary, actionLabel = "引き継ぐ", onConfirm, onCancel, now = () => Date.now() }) {
  if (!container) return;
  const text = describeTransferChoicesShort(summary);
  container.replaceChildren();
  container.hidden = false;

  container.appendChild(el("p", { className: "transfer-confirm-title", text: `⚠️ ${text.headline}` }));
  container.appendChild(el("p", { className: "transfer-confirm-lead", text: `${actionLabel}前に、この端末の記録をどうするか選んでください。` }));

  // この端末の記録の数（大きな数字で）
  const counts = el("ul", { className: "transfer-confirm-counts", attrs: { "aria-label": "この端末にある記録" } });
  text.chips.forEach((chip) => {
    const li = el("li", { className: "transfer-confirm-count" });
    li.append(el("span", { className: "transfer-confirm-count-num", text: chip.count }), el("span", { className: "transfer-confirm-count-label", text: chip.label }));
    counts.appendChild(li);
  });
  container.appendChild(counts);
  container.appendChild(el("p", { className: "transfer-confirm-small", text: text.detail.device[1] }));

  // 3つの選び方（ボタン）
  const choices = el("div", { className: "transfer-confirm-choices" });
  const makeChoice = (className, title, note) => {
    const button = el("button", { className: `transfer-confirm-choice-button ${className}`, attrs: { type: "button" } });
    button.append(el("span", { className: "transfer-confirm-choice-title", text: title }));
    if (note) button.append(el("span", { className: "transfer-confirm-choice-note", text: note }));
    return button;
  };
  const merge = makeChoice("transfer-confirm-merge is-recommended", text.merge.title, text.merge.note);
  const replace = makeChoice("transfer-confirm-replace", text.replace.title, text.replace.note);
  const cancel = makeChoice("transfer-confirm-cancel", text.cancel.title, "");
  choices.append(merge, replace, cancel);
  container.appendChild(choices);

  // 置き換えの2段目（はじめは隠す）
  const replaceBox = el("div", { className: "transfer-confirm-replace-box", attrs: { role: "alertdialog", "aria-label": text.replaceConfirm.title } });
  replaceBox.hidden = true;
  replaceBox.appendChild(el("p", { className: "transfer-confirm-replace-title", text: text.replaceConfirm.title }));
  text.replaceConfirm.lines.forEach((line) => replaceBox.appendChild(el("p", { className: "transfer-confirm-replace-line", text: line })));
  const replaceButtons = el("div", { className: "transfer-confirm-buttons" });
  const replaceYes = el("button", { className: "secondary-button transfer-confirm-replace-yes", text: `置き換えて${actionLabel}（元に戻せません）`, attrs: { type: "button" } });
  const replaceBack = el("button", { className: "secondary-button transfer-confirm-replace-back", text: "戻る（選び直す）", attrs: { type: "button" } });
  replaceButtons.append(replaceBack, replaceYes);
  replaceBox.appendChild(replaceButtons);
  container.appendChild(replaceBox);

  // 大事な注意（折りたたまない）
  const notices = el("div", { className: "transfer-confirm-notices" });
  notices.appendChild(el("p", { className: "transfer-confirm-notices-title", text: "大事な注意" }));
  notices.appendChild(list(text.notices));
  container.appendChild(notices);

  // くわしい決まり（折りたたみ）
  const details = el("details", { className: "transfer-confirm-details" });
  details.appendChild(el("summary", { text: "くわしい決まり（どれが残り、どれが変わるか）" }));
  details.appendChild(el("p", { className: "transfer-confirm-details-head", text: `「${text.merge.title}」を選んだとき` }));
  details.appendChild(list(text.detail.merge));
  details.appendChild(el("p", { className: "transfer-confirm-details-head", text: `「${text.replace.title}」を選んだとき` }));
  details.appendChild(list(text.detail.replace));
  details.appendChild(list(text.detail.unchanged));
  container.appendChild(details);

  let replaceShownAt = 0;
  const finish = (mode) => {
    hideTransferConfirm(container);
    onConfirm?.(mode);
  };
  merge.addEventListener("click", () => finish(TRANSFER_MODE_MERGE));
  replace.addEventListener("click", () => {
    replaceBox.hidden = false;
    choices.hidden = true;
    replaceShownAt = now();
    replaceBack.focus?.({ preventScroll: true });
    replaceBox.scrollIntoView?.({ block: "nearest" });
  });
  replaceBack.addEventListener("click", () => {
    replaceBox.hidden = true;
    choices.hidden = false;
    replace.focus?.({ preventScroll: true });
  });
  replaceYes.addEventListener("click", () => {
    if (replaceBox.hidden) return;
    if (now() - replaceShownAt < REPLACE_CONFIRM_GUARD_MS) return; // 二度押しで置き換えまで進まない
    finish(TRANSFER_MODE_REPLACE);
  });
  cancel.addEventListener("click", () => {
    hideTransferConfirm(container);
    onCancel?.();
  });
  merge.focus?.({ preventScroll: true });
}

export function hideTransferConfirm(container) {
  if (!container) return;
  container.hidden = true;
  container.replaceChildren();
}

// 引き継いだ・復元したあとの結果（行の一覧）と［確かめた（再読み込み）］を出す。
// 再読み込みは、称号・自己ベストなど起動時に一度だけ読む表示を新しい中身にそろえるため（前から 2秒後に自動で行っていた）。
// 結果を読めるよう自動の再読み込みは fallbackMs（既定 60秒）まで待つ。ボタンを押せばすぐ。
export function showTransferResult(container, { headline, lines, onReload, fallbackMs = 60000 }) {
  if (!container) return () => {};
  container.replaceChildren();
  container.hidden = false;
  container.appendChild(el("span", { className: "transfer-result-headline", text: headline }));
  container.appendChild(list(lines, "transfer-confirm-list transfer-result-list"));
  const reload = el("button", { className: "secondary-button transfer-result-reload", text: "確かめた（再読み込みしてホームへ）", attrs: { type: "button" } });
  container.appendChild(reload);
  const timer = setTimeout(() => onReload?.(), fallbackMs);
  reload.addEventListener("click", () => {
    clearTimeout(timer);
    onReload?.();
  });
  return () => clearTimeout(timer);
}
