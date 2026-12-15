// 「この情報が違うかも」の画面の部品（v451 report・本人の指示 §9 案E）。
// 詳細欄の中に小さな文字のボタンを1つだけ置き、押したときだけ、画面の下から小さな欄（シート）を開く（全画面の大きなボタン・別の画面は作らない）。
// 欄をその場に開かないのは、曲の行の文字の欄が SE で約 130px と狭く、チェックの文字が1〜2字ずつ折り返して読めなかったため（v451 の撮影で確認）。
// 欄の中身：入れる項目のチェック（画面名・名前・違うかもしれない項目〈今の表示つき〉・アプリの版）、補足の入力、
//           コピーされる文の見本、［報告用にコピー］。送信・保存はしない（コピーだけ。js/clipboardCopy.js）。
// 文の組み立てと「入れないもの」の決まりは js/infoReport.js。
//
// 使い方：createInfoReportEntry({ screenName, subjectLabel, subjectId, getFields, container })
//   getFields：開いたときに呼ぶ（項目の一覧 { key, label, value }[] を返す。開くまで作らない）
//   戻り値：入口の要素（<div class="info-report">）。どの画面でも同じ見た目

import { buildInfoReportText, cleanReportNote, normalizeReportFields, INFO_REPORT_ENTRY_LABEL, INFO_REPORT_EXCLUDED, INFO_REPORT_NOTE_LIMIT } from "./infoReport.js";
import { copyText } from "./clipboardCopy.js";

let panelSerial = 0;
let cachedAppVersion = null; // アプリの版（一度分かれば覚えておく。Service Worker に毎回聞かない）

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

// アプリの版（sw.js の CACHE_VERSION を Service Worker に聞く。分からなければ ""）
async function readAppVersion() {
  if (cachedAppVersion) return cachedAppVersion;
  const worker = globalThis.navigator?.serviceWorker?.controller;
  if (!worker) return "";
  try {
    const { askServiceWorkerVersion } = await import("./serviceWorkerUpdateCheck.js");
    cachedAppVersion = (await askServiceWorkerVersion(worker, { timeoutMs: 800 })) ?? "";
  } catch {
    cachedAppVersion = "";
  }
  return cachedAppVersion;
}

function checkboxRow(id, labelText, valueText, checked) {
  const row = el("label", "info-report-check");
  row.htmlFor = id;
  const box = el("input");
  box.type = "checkbox";
  box.id = id;
  box.checked = checked;
  const text = el("span", "info-report-check-text");
  text.appendChild(el("b", null, labelText));
  if (valueText) text.appendChild(el("span", "info-report-check-value", valueText));
  row.append(box, text);
  return { row, box };
}

// シートの中で押せる部品（Tab で回る順）
const FOCUSABLE_SELECTOR = 'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

// aria-modal のシートを開いている間、Tab・Shift+Tab でフォーカスが後ろの画面へ出ないよう、シートの中で回す
export function keepFocusInPanel(panel, event, doc = globalThis.document) {
  if (!panel || panel.hidden) return;
  const items = [...panel.querySelectorAll(FOCUSABLE_SELECTOR)].filter((node) => !node.hidden);
  if (!items.length) return;
  const first = items[0];
  const last = items[items.length - 1];
  const active = doc.activeElement;
  const inside = panel.contains(active);
  if (event.shiftKey && (!inside || active === first || active === panel)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && (!inside || active === last)) {
    event.preventDefault();
    first.focus();
  }
}

// 【v452 ux・本人の指示 §19「キーボード表示時」】画面の下が、キーボードなどで何 px 隠れているか。
// layoutHeight：固定表示の基準の高さ（document.documentElement.clientHeight）、visualHeight・visualTop：見えている範囲（visualViewport）。
// 80px 未満（ツールバーの出入りなど）は 0 と見なす（ふだんの見た目は CSS のまま変えない）
export const KEYBOARD_MIN_HIDDEN_PX = 80;
export function hiddenBelowVisibleArea({ layoutHeight, visualHeight, visualTop = 0 } = {}) {
  if (!(layoutHeight > 0) || !(visualHeight > 0)) return 0;
  const hidden = Math.round(layoutHeight - visualHeight - Math.max(0, visualTop));
  return hidden >= KEYBOARD_MIN_HIDDEN_PX ? hidden : 0;
}

// 【v452 ux】何も選ばず・補足も書かずに［報告用にコピー］を押したときは、コピーしない（「選んでいません」だけの文は役に立たないため）
export const INFO_REPORT_NOTHING_SELECTED = "違うかもしれない項目を1つ以上選ぶか、補足を書いてからコピーしてください。";
export const INFO_REPORT_NOTE_HINT = "お名前・住所・電話番号などは書かないでください（電話番号・メールアドレスに見える所は省きます）。";

// container：シートを置く場所（ふだんは body の直下。テストでは小さな画面の中に置き、本物の画面を汚さない）
export function createInfoReportEntry({ screenName, subjectLabel, subjectId = null, getFields = () => [], container = null } = {}) {
  const serial = ++panelSerial;
  const root = el("div", "info-report");
  const open = el("button", "info-report-open", INFO_REPORT_ENTRY_LABEL);
  open.type = "button";
  open.setAttribute("aria-expanded", "false");
  root.appendChild(open);

  let panel = null;
  const state = { appVersion: "", selected: new Set(), include: { screen: true, subject: true, version: true }, note: "" };
  let preview = null;
  let status = null;
  let fields = [];

  const reportText = () =>
    buildInfoReportText({ screenName, subjectLabel, subjectId, fields, selectedKeys: [...state.selected], include: state.include, appVersion: state.appVersion, note: state.note });
  const refresh = () => {
    if (preview) preview.textContent = reportText();
    if (status) {
      status.textContent = "";
      status.classList.remove("is-warning");
    }
  };

  function buildPanel() {
    fields = normalizeReportFields(getFields());
    const box = el("div", "info-report-panel");
    box.id = `info-report-panel-${serial}`;
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", `${INFO_REPORT_ENTRY_LABEL}：${subjectLabel ?? ""}`);
    box.tabIndex = -1;
    box.appendChild(el("p", "info-report-sheet-title", `${INFO_REPORT_ENTRY_LABEL}（${subjectLabel ?? ""}）`));
    box.appendChild(el("p", "info-report-lead", "違うかもしれない項目を選ぶと、報告用の文をコピーできます。送信はしません（コピーした文を、ご自分で伝えてください）。"));

    // 違うかもしれない項目（今の表示つき）。はじめは何も選ばない
    // fieldset にしない（css/style.css の「fieldset label」＝ゲーム設定の丸いチップの見た目が付くため）。見出しは aria-labelledby でつなぐ
    const fieldSet = el("div", "info-report-fields");
    fieldSet.setAttribute("role", "group");
    const fieldTitle = el("p", "info-report-group-title", "違うかもしれない項目");
    fieldTitle.id = `info-report-${serial}-ft`;
    fieldSet.setAttribute("aria-labelledby", fieldTitle.id);
    fieldSet.appendChild(fieldTitle);
    fields.forEach((item, index) => {
      const { row, box: check } = checkboxRow(`info-report-${serial}-f${index}`, item.label, item.value, false);
      check.addEventListener("change", () => {
        if (check.checked) state.selected.add(item.key);
        else state.selected.delete(item.key);
        refresh();
      });
      fieldSet.appendChild(row);
    });
    if (fields.length === 0) fieldSet.appendChild(el("p", "info-report-empty", "選べる項目はありません。補足に書いてください。"));
    box.appendChild(fieldSet);

    // 補足（本人が書く）
    const noteId = `info-report-${serial}-note`;
    const noteLabel = el("label", "info-report-note-label", "補足（任意）");
    noteLabel.htmlFor = noteId;
    const note = el("textarea", "info-report-note");
    note.id = noteId;
    note.rows = 2;
    note.maxLength = INFO_REPORT_NOTE_LIMIT;
    note.placeholder = "例：発売日は〇月〇日だと思います（公式サイトの〇〇で見ました）";
    const noteHint = el("p", "info-report-note-hint", INFO_REPORT_NOTE_HINT);
    noteHint.id = `${noteId}-hint`;
    note.setAttribute("aria-describedby", noteHint.id);
    // キーボードが出たとき、入力欄がシートの下（［報告用にコピー］の帯・キーボード）に隠れないよう、シートの中で見える位置へ動かす
    note.addEventListener("focus", () => {
      setTimeout(() => {
        fitPanelToVisibleArea();
        note.scrollIntoView?.({ block: "start", inline: "nearest" }); // 上寄せ（下は［報告用にコピー］の帯。上の余白は CSS の scroll-margin-top）
      }, 320);
    });
    const noteWarn = el("p", "info-report-note-warn", "");
    noteWarn.hidden = true;
    note.addEventListener("input", () => {
      state.note = note.value;
      const cleaned = cleanReportNote(note.value);
      noteWarn.hidden = !cleaned.removed;
      noteWarn.textContent = cleaned.removed ? "写真・位置・ID・電話番号・メールアドレスなどに見える所は、報告の文から省きます。" : "";
      refresh();
    });
    box.append(noteLabel, noteHint, note, noteWarn);

    // いっしょに入れる情報（外せる）
    const extra = el("div", "info-report-fields info-report-extra");
    extra.setAttribute("role", "group");
    const extraTitle = el("p", "info-report-group-title", "いっしょに入れる情報");
    extraTitle.id = `info-report-${serial}-et`;
    extra.setAttribute("aria-labelledby", extraTitle.id);
    extra.appendChild(extraTitle);
    [
      ["screen", "画面名", screenName],
      ["subject", "名前", subjectLabel],
      ["version", "アプリの版", "（この端末の版）"],
    ].forEach(([key, label, value]) => {
      const { row, box: check } = checkboxRow(`info-report-${serial}-i-${key}`, label, value, true);
      check.addEventListener("change", () => {
        state.include[key] = check.checked;
        refresh();
      });
      extra.appendChild(row);
    });
    box.appendChild(extra);
    box.appendChild(el("p", "info-report-excluded", `入らないもの：${INFO_REPORT_EXCLUDED.join("・")}`));

    // コピーされる文の見本と、コピー
    box.appendChild(el("p", "info-report-preview-title", "コピーされる文"));
    preview = el("pre", "info-report-preview");
    box.appendChild(preview);
    const actions = el("div", "info-report-actions");
    const copy = el("button", "info-report-copy", "報告用にコピー");
    copy.type = "button";
    const close = el("button", "info-report-close", "閉じる");
    close.type = "button";
    status = el("span", "info-report-status", "");
    status.setAttribute("aria-live", "polite");
    copy.addEventListener("click", async () => {
      if (state.selected.size === 0 && !cleanReportNote(state.note).text) {
        status.textContent = INFO_REPORT_NOTHING_SELECTED;
        status.classList.add("is-warning");
        (box.querySelector(".info-report-fields:not(.info-report-extra) input") ?? note).focus({ preventScroll: false });
        return;
      }
      status.classList.remove("is-warning");
      const copied = await copyText(reportText());
      status.textContent = copied ? "コピーしました（送信はしていません）" : "コピーできませんでした。上の文を長押しして選んでください";
    });
    close.addEventListener("click", () => toggle(false));
    actions.append(copy, close, status);
    box.appendChild(actions);
    return box;
  }

  // 欄の後ろの薄い幕（押すと閉じる）。欄と幕は body の直下に置く（詳細欄の幅・重なりに左右されない）
  let backdrop = null;
  const onKey = (event) => {
    if (event.key === "Escape") toggle(false);
    else if (event.key === "Tab") keepFocusInPanel(panel, event);
  };
  // 端末の［戻る］：js/appHistory.js がほかのモーダルと同じく、シートの［閉じる］を押して「シートだけ」を閉じる
  // （ここで popstate を受けて閉じると、履歴の数え方がずれて画面まで1つ戻るため、自分では受けない）。
  // 後ろの画面のスクロールは js/scrollLock.js が止める（.info-report-panel を対象にした）。
  // キーボードが出ている間だけ、シートを見えている範囲の下端に合わせる（iPhone は固定表示がキーボードの後ろに残るため）。
  // 見えている範囲が戻ったら CSS のまま（bottom: 0・最大 85dvh）に戻す
  function fitPanelToVisibleArea() {
    if (!panel) return;
    const viewport = globalThis.visualViewport;
    const hidden = panel.hidden || !viewport
      ? 0
      : hiddenBelowVisibleArea({ layoutHeight: document.documentElement.clientHeight, visualHeight: viewport.height, visualTop: viewport.offsetTop });
    panel.style.bottom = hidden ? `${hidden}px` : "";
    panel.style.maxHeight = hidden ? `${Math.round(viewport.height * 0.9)}px` : "";
  }
  const watchViewport = (on) => {
    const viewport = globalThis.visualViewport;
    if (!viewport) return;
    const method = on ? "addEventListener" : "removeEventListener";
    viewport[method]("resize", fitPanelToVisibleArea);
    viewport[method]("scroll", fitPanelToVisibleArea);
  };

  function toggle(force) {
    const willOpen = typeof force === "boolean" ? force : !(panel && !panel.hidden);
    if (willOpen && !panel) {
      panel = buildPanel();
      backdrop = el("div", "info-report-backdrop");
      backdrop.addEventListener("click", () => toggle(false));
      (container ?? document.body).append(backdrop, panel);
      open.setAttribute("aria-controls", panel.id);
      refresh();
      // アプリの版は、分かりしだい見本に入れる（分からなければ「確かめられませんでした」のまま）
      // 【v452 ux】版が分かったときは見本だけ書き直す（コピーの結果・注意の文は消さない）
      readAppVersion().then((version) => {
        state.appVersion = version;
        if (preview) preview.textContent = reportText();
      });
    }
    if (panel) panel.hidden = !willOpen;
    if (backdrop) backdrop.hidden = !willOpen;
    open.setAttribute("aria-expanded", String(willOpen));
    if (willOpen) {
      document.addEventListener("keydown", onKey);
      watchViewport(true);
      fitPanelToVisibleArea();
      panel?.focus?.({ preventScroll: true });
    } else {
      document.removeEventListener("keydown", onKey);
      watchViewport(false);
      fitPanelToVisibleArea();
      open.focus?.({ preventScroll: true });
    }
  }
  open.addEventListener("click", () => toggle());
  return root;
}
