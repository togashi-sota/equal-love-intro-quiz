// 「アプリに最近追加された情報」の小さなページ（2026-12-04新設）。
//
// ホームの小さな入口（#app-updates-home-link）から開くダイアログ。中身は js/data/appUpdates.js（人が書くデータ）。
// 各項目のボタンを押すと、ダイアログを閉じてから元の画面（メンバーのページ・聖地巡礼・フォトスタジオ等）へ移る。
// 画面の移動そのものは main.js から渡される openTarget（全体検索と同じ openSearchTarget）に任せる。
// ＝LOVE 公式の NEWS とははっきり分ける（見出しの下に「公式の NEWS ではありません」と書く）。

import { APP_UPDATES } from "./data/appUpdates.js";

export const APP_UPDATES_TITLE = "アプリに最近追加された情報";
export const APP_UPDATES_NOTE = "このアプリの図鑑・機能に増えたものです。＝LOVE 公式の NEWS ではありません。";

// 新しい順（同じ日はデータの順）
export function sortAppUpdates(updates = APP_UPDATES) {
  return updates
    .map((update, index) => ({ update, index }))
    .sort((a, b) => b.update.date.localeCompare(a.update.date) || a.index - b.index)
    .map(({ update }) => update);
}

// 「2026年12月4日」
export function formatUpdateDate(dateText) {
  const [year, month, day] = String(dateText).split("-").map(Number);
  return `${year}年${month}月${day}日`;
}

// 一覧の DOM を作る。ボタンを押すと onOpenTarget(target) を呼ぶ
export function buildAppUpdatesList(updates, onOpenTarget) {
  const list = document.createElement("ol");
  list.className = "app-updates-list";
  sortAppUpdates(updates).forEach((update) => {
    const item = document.createElement("li");
    item.className = "app-update";
    item.dataset.updateId = update.id;
    const meta = document.createElement("p");
    meta.className = "app-update-meta";
    meta.textContent = `${formatUpdateDate(update.date)}・${update.version}`;
    const title = document.createElement("h3");
    title.className = "app-update-title";
    title.textContent = update.title;
    const description = document.createElement("p");
    description.className = "app-update-description";
    description.textContent = update.description;
    const links = document.createElement("div");
    links.className = "app-update-links";
    (update.links ?? []).forEach((link) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "app-update-link";
      button.textContent = `${link.label} ›`;
      button.addEventListener("click", () => onOpenTarget(link.target));
      links.appendChild(button);
    });
    item.append(meta, title, description, links);
    list.appendChild(item);
  });
  return list;
}

function openDialog(dialog) {
  if (typeof dialog.showModal === "function") dialog.showModal();
  else dialog.setAttribute("open", ""); // 古い端末（dialog の無いブラウザ）でも中身は見えるようにする
}

function closeDialog(dialog) {
  if (typeof dialog.close === "function") dialog.close();
  else dialog.removeAttribute("open");
}

// entryButton：ホームの入口。dialog：<dialog id="app-updates-dialog">。openTarget：画面の移動（main.js の openSearchTarget）
export function initAppUpdatesPanel({ entryButton, dialog, openTarget, playClickSound = null, updates = APP_UPDATES }) {
  if (!entryButton || !dialog) return;
  const head = document.createElement("div");
  head.className = "app-updates-head";
  const title = document.createElement("h2");
  title.id = "app-updates-title";
  title.textContent = APP_UPDATES_TITLE;
  const close = document.createElement("button");
  close.type = "button";
  close.className = "app-updates-close";
  close.setAttribute("aria-label", "閉じる");
  close.textContent = "×";
  close.addEventListener("click", () => closeDialog(dialog));
  head.append(title, close);
  const note = document.createElement("p");
  note.className = "app-updates-note";
  note.textContent = APP_UPDATES_NOTE;
  const list = buildAppUpdatesList(updates, (target) => {
    closeDialog(dialog);
    openTarget(target);
  });
  dialog.replaceChildren(head, note, list);
  entryButton.addEventListener("click", () => {
    playClickSound?.();
    openDialog(dialog);
  });
}
