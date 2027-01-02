// 【v475 sync】「バックアップの方が新しいかもしれません」のとき、本人が選ぶ画面（2027-01-02 新設・試作）。
// 止める・選ばせる決まりは js/backupSyncGuard.js、書く・合わせる処理は js/backupSync.js の resolveHeldBackup。
// この画面は使うときだけ読み込む（ホームの注意の帯を押したとき。js/homeScreen.js）。
// 画面に出すのは数と分類の名前だけ（履歴の中身・曲名などは出さない）。iPhone SE（幅320）で崩れないよう、
// ボタンは縦に並べ、文は短くする（tests/syncV475.test.js で長さを確かめる）。
// 【v475b・本人の依頼 §2】開発者の言葉（版の番号など）を出さない。選択肢は本人の案の言葉。
//   この端末とバックアップの数（称号・プレイ履歴など。取得できた数だけ）と、最後に保存した時刻を表で並べる。
//   画面を開いただけ・閉じただけ（×・［あとで決める］）では何も書かない。上書きは2回押したときだけ。
import { getHeldBackupInfo, resolveHeldBackup } from "./backupSync.js";
import { describeHeldBackup } from "./backupSyncGuard.js";

const DIALOG_ID = "backup-hold-dialog";

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function ensureDialog() {
  let dialog = document.getElementById(DIALOG_ID);
  if (dialog) return dialog;
  dialog = el("dialog", "backup-hold-dialog");
  dialog.id = DIALOG_ID;
  dialog.setAttribute("aria-labelledby", `${DIALOG_ID}-title`);
  document.body.append(dialog);
  return dialog;
}

function close(dialog) {
  if (typeof dialog.close === "function" && dialog.open) dialog.close();
  else dialog.removeAttribute("open");
}

// 画面の中身を作る（テストから呼べるよう、dialog を受け取って中身だけを作る）
export function renderBackupHoldDialog(dialog, info, { onChoose } = {}) {
  dialog.replaceChildren();
  const text = describeHeldBackup(info);
  const head = el("div", "backup-hold-head");
  const title = el("h2", "backup-hold-title", text.title);
  title.id = `${DIALOG_ID}-title`;
  const closeButton = el("button", "backup-hold-close", "×");
  closeButton.type = "button";
  closeButton.setAttribute("aria-label", "閉じる（あとで決める）");
  closeButton.addEventListener("click", () => onChoose?.("later"));
  head.append(title, closeButton);

  const lead = el("p", "backup-hold-lead", text.lead);
  // 並べて比べる表（取得できた数だけ。無い種類の行は出さない）
  const compare = [];
  if (text.comparison) {
    const table = el("table", "backup-hold-compare");
    const head = el("tr");
    ["", "この端末", "バックアップ"].forEach((label) => head.append(el("th", "", label)));
    const thead = el("thead");
    thead.append(head);
    const tbody = el("tbody");
    text.comparison.rows.forEach((row) => {
      const tr = el("tr");
      const th = el("th", "", row.label);
      th.scope = "row";
      tr.append(th, el("td", "", row.device), el("td", "", row.cloud));
      tbody.append(tr);
    });
    table.append(thead, tbody);
    compare.push(table);
    // 時刻（「12月29日 8:20」）の途中で折り返さないよう、「：」のあとを1つのまとまりにする（SE 320 で確かめた）
    text.comparisonTimes.forEach((line) => {
      const p = el("p", "backup-hold-time");
      const cut = line.indexOf("：");
      if (cut < 0) {
        p.textContent = line;
      } else {
        p.append(document.createTextNode(line.slice(0, cut + 1)), el("span", "backup-hold-time-value", line.slice(cut + 1)));
      }
      compare.push(p);
    });
  }
  const listHead = el("p", "backup-hold-list-head", "この端末に無い記録（バックアップにだけある）");
  const list = el("ul", "backup-hold-list");
  text.cloudOnlyLines.forEach((line) => list.append(el("li", "", line)));
  const titlesNote = el("p", "backup-hold-note", text.titlesNote);
  const status = el("p", "backup-hold-status");
  status.setAttribute("role", "status");

  const buttons = el("div", "backup-hold-choices");
  text.choices.forEach((choice) => {
    const button = el("button", `backup-hold-choice is-${choice.id}`);
    button.type = "button";
    button.dataset.choice = choice.id;
    button.append(el("b", "", choice.label), el("small", "", choice.note));
    button.addEventListener("click", () => {
      // 上書きは消える記録があるので、2回押したときだけ進める（確認の画面を重ねない）
      if (choice.id === "keep-device" && button.dataset.armed !== "1") {
        button.dataset.armed = "1";
        button.querySelector("b").textContent = choice.confirmLabel ?? "もう一度押すと上書きします";
        return;
      }
      onChoose?.(choice.id, { status, buttons });
    });
    buttons.append(button);
  });
  dialog.append(head, lead, ...compare, ...(text.cloudOnlyLines.length ? [listHead, list] : []), titlesNote, buttons, status);
  return dialog;
}

export function openBackupHoldDialog() {
  const info = getHeldBackupInfo();
  if (!info) return false;
  const dialog = ensureDialog();
  renderBackupHoldDialog(dialog, info, {
    onChoose: async (choice, parts) => {
      if (choice === "later") {
        await resolveHeldBackup("later");
        close(dialog);
        return;
      }
      parts.buttons.querySelectorAll("button").forEach((b) => (b.disabled = true));
      parts.status.textContent = "保存しています…";
      const result = await resolveHeldBackup(choice);
      if (!result.ok && result.failure === "changed") {
        // 止めたあとにバックアップが変わった：新しい中身で確かめ直した画面に描き直す（何も合わせていない）
        parts.status.textContent = result.reason;
        const fresh = getHeldBackupInfo();
        if (!fresh) setTimeout(() => close(dialog), 2400);
        else parts.buttons.querySelectorAll("button").forEach((b) => (b.disabled = false));
        return;
      }
      if (result.ok) {
        parts.status.textContent = choice === "merge" ? "合わせました。称号・履歴を確かめてください。" : "この端末の記録で保存しました。";
        setTimeout(() => close(dialog), 1600);
      } else {
        parts.status.textContent = result.reason ?? "保存できませんでした。通信できる所で、もう一度お試しください。";
        parts.buttons.querySelectorAll("button").forEach((b) => (b.disabled = false));
      }
    },
  });
  if (typeof dialog.showModal === "function") {
    if (!dialog.open) dialog.showModal();
  } else dialog.setAttribute("open", "");
  dialog.scrollTop = 0;
  return true;
}
