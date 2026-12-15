// 引き継ぎコード・管理者経由の復旧で、この端末に記録があるときに出す「引き継ぐ前の確認」の画面部品（2026-12-16 v453 transfer 係・本人の指示 §3）。
// 【約束】データがある端末を、確認なしに上書きしない。何を足し・何が残り・何が失われうるかを先に見せ、本人が選んでから進む。
// ・文は js/transferMerge.js の describeTransferConfirmation / describeTransferResult（純粋関数）が作る。ここは並べるだけ。
// ・文字はすべて textContent で入れる（innerHTML を使わない）。
// ・選べるのは「統合する（おすすめ・既定）」と「置き換える（前からの動き）」。［やめる］を押すと何もしない（Firebase にも書かない）。

import { describeTransferConfirmation, TRANSFER_MODE_MERGE, TRANSFER_MODE_REPLACE } from "./transferMerge.js";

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
// actionLabel：「引き継ぐ」「復元する」など（ボタンと見出しに使う）
// onConfirm(mode)／onCancel()：押したときに呼ぶ
export function showTransferConfirm(container, { summary, actionLabel = "引き継ぐ", onConfirm, onCancel }) {
  if (!container) return;
  const text = describeTransferConfirmation(summary);
  container.replaceChildren();
  container.hidden = false;
  const groupName = `${container.id || "transfer-confirm"}-mode`;

  container.appendChild(el("p", { className: "transfer-confirm-title", text: `⚠️ この端末には、すでに遊んだ記録があります。${actionLabel}前に、扱い方を選んでください` }));
  container.appendChild(list(text.device));

  const makeChoice = (mode, title, lines, checked) => {
    const label = el("label", { className: "transfer-confirm-choice" });
    const radio = el("input", { attrs: { type: "radio", name: groupName, value: mode } });
    radio.checked = checked;
    const body = el("span", { className: "transfer-confirm-choice-body" });
    body.appendChild(el("strong", { text: title }));
    body.appendChild(list(lines));
    label.append(radio, body);
    return label;
  };
  container.appendChild(makeChoice(TRANSFER_MODE_MERGE, "この端末の記録も残して統合する（おすすめ）", text.merge, true));
  container.appendChild(makeChoice(TRANSFER_MODE_REPLACE, "引き継ぐデータで置き換える", text.replace, false));
  container.appendChild(list(text.unchanged, "transfer-confirm-list transfer-confirm-unchanged"));

  const buttons = el("div", { className: "transfer-confirm-buttons" });
  const ok = el("button", { className: "secondary-button transfer-confirm-ok", text: `この内容で${actionLabel}`, attrs: { type: "button" } });
  const cancel = el("button", { className: "secondary-button transfer-confirm-cancel", text: "やめる", attrs: { type: "button" } });
  buttons.append(ok, cancel);
  container.appendChild(buttons);

  ok.addEventListener("click", () => {
    const chosen = container.querySelector(`input[name="${groupName}"]:checked`)?.value === TRANSFER_MODE_REPLACE ? TRANSFER_MODE_REPLACE : TRANSFER_MODE_MERGE;
    hideTransferConfirm(container);
    onConfirm?.(chosen);
  });
  cancel.addEventListener("click", () => {
    hideTransferConfirm(container);
    onCancel?.();
  });
  ok.focus?.({ preventScroll: true });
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
