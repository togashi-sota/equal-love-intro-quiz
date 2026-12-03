// 音楽プレイヤーの「開発者向けの道具」を組み立てるファイル（2026-12-03 夕方新設・総合レビュー2・3）。
//
// ふつうの利用者には見せない道具を、次の2か所にだけ出す：
//   ① 既存の「音源診断ログ」画面（管理者用。js/debugAudioLogScreen.js）
//   ② 連続再生画面の「画面を消したときに音楽が止まるときは」の中（アプリの URL に ?musicdev=on を付けて
//      1回開いた端末だけ。管理者ではない協力者〈Android の確認など〉が使うため）
// 道具は2つ：
//   ・曲の切り替え方：標準（既定）／実験的なループ検出（iPhone 向けの候補。実機で比べるため）
//   ・印：これからロックする／ホーム画面へ戻る／別アプリへ移る／アプリへ戻った
//     （ブラウザからはロック・ホーム・別アプリの区別がつかないので、操作の直前に押して記録に残す。
//     記録の「止まった場面の候補」が、この印で場面を分ける。js/musicStopAnalysis.js）
// 画面の部品は、このファイルが JavaScript で作る（index.html には入れ物の <div> だけを置く。統合のときに
// index.html・js/main.js とぶつかりにくくするため）。

import { getTrackSwitchSetting, setTrackSwitchSetting, recordMusicTestMarker } from "./continuousPlay.js";
import { TEST_MARKER_KIND, TEST_MARKER_LABELS } from "./musicStopAnalysis.js";

// 選択肢の文字は、スマートフォンの幅でも切れないよう短くする（くわしい説明は下の explain に書く）
const STRATEGY_OPTIONS = [
  { value: "standard", label: "標準（既定）" },
  { value: "loop-wrap", label: "実験的：ループ検出" },
];
const STRATEGY_EXPLAIN =
  "標準：曲の終わりで、先読みした次の曲へすぐ切り替えます。実験的：曲をループにしておき、先頭へ戻った瞬間に次の曲へ切り替えます" +
  "（iPhone のロック中の曲送りの対策候補。曲の頭が一瞬聞こえることがあります。この端末だけに効きます）。";

const MARKER_BUTTONS = [
  { kind: TEST_MARKER_KIND.LOCK, text: "印：ロックする" },
  { kind: TEST_MARKER_KIND.HOME, text: "印：ホームへ" },
  { kind: TEST_MARKER_KIND.APP, text: "印：別アプリへ" },
  { kind: TEST_MARKER_KIND.RETURNED, text: "印：戻った" },
];

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

// container の中に道具を作る（同じ入れ物に2回作らない）。戻り値は「今の設定を表示し直す」関数。
export function mountMusicDevTools(container) {
  if (!container) return () => {};
  if (container.dataset.musicDevToolsMounted === "true") return () => {};
  container.dataset.musicDevToolsMounted = "true";
  container.classList.add("music-dev-tools");

  container.appendChild(createElement("p", "music-dev-tools-title", "開発者向け：音楽プレイヤーの確認用"));

  const selectId = `${container.id || "music-dev-tools"}-strategy`;
  const label = createElement("label", "music-dev-tools-label", "曲の切り替え方（実機で比べるときだけ変える）");
  label.htmlFor = selectId;
  const select = createElement("select", "music-dev-tools-select");
  select.id = selectId;
  STRATEGY_OPTIONS.forEach((option) => {
    const optionElement = createElement("option", null, option.label);
    optionElement.value = option.value;
    select.appendChild(optionElement);
  });
  container.append(label, select, createElement("p", "music-dev-tools-explain", STRATEGY_EXPLAIN));

  container.appendChild(
    createElement(
      "p",
      "music-dev-tools-explain",
      "印：ロック・ホーム・別アプリへ移る「直前」に押すと、記録の「止まった場面の候補」で場面を分けられます（押すだけで、再生には影響しません）。",
    ),
  );
  const markerRow = createElement("div", "music-dev-tools-markers");
  MARKER_BUTTONS.forEach(({ kind, text }) => {
    const button = createElement("button", "secondary-button music-dev-tools-marker", text);
    button.type = "button";
    button.title = TEST_MARKER_LABELS[kind];
    button.addEventListener("click", () => {
      recordMusicTestMarker(kind);
      showStatus(`記録しました：${TEST_MARKER_LABELS[kind]}`);
    });
    markerRow.appendChild(button);
  });
  container.appendChild(markerRow);

  const status = createElement("p", "music-dev-tools-status");
  status.setAttribute("role", "status");
  status.hidden = true;
  container.appendChild(status);

  function showStatus(message) {
    status.textContent = message;
    status.hidden = false;
  }

  function refresh() {
    select.value = getTrackSwitchSetting();
  }

  select.addEventListener("change", () => {
    setTrackSwitchSetting(select.value);
    refresh();
    showStatus(select.value === "loop-wrap" ? "実験的なループ検出に切り替えました（この端末だけ）。" : "標準の切り替え方に戻しました。");
  });

  refresh();
  return refresh;
}
