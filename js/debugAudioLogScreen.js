// 音源診断ログ画面（管理者専用）を担当するファイル（2026-09-23新設、本人指示：
// 「新規プレイのたびに第1問だけ無音になる」バグを、iPhone実機で確認できるようにするため）。
//
// js/audioDiagnosticLog.jsに溜まっている記録を、その場で読める形（textarea）で表示し、
// 「コピー」ボタン1つでクリップボードへコピーできるようにするだけの、シンプルな画面。
// Firebaseや外部通信は一切行わない（この端末のメモリ上の記録を、そのまま画面に出すだけ）。

import {
  formatAudioDiagnosticLogText,
  clearAudioDiagnosticLog,
  getAudioDiagnosticLogCount,
  // 【2026-12-03追加・音楽のバックグラウンド再生の改善】音楽プレイヤーの記録（アプリを閉じても端末に残る分）も、
  // 同じ画面でまとめて見られるようにする（連続再生画面の「再生の記録」と同じ中身。新しい画面は増やさない）。
  clearMusicPlaybackHistory,
  getMusicPlaybackHistoryCount,
} from "./audioDiagnosticLog.js";
// 【2026-12-03 夕方追加】音楽プレイヤーの記録は「止まった場面の候補」付きのまとめ（連続再生画面の「記録をコピー」と同じ）で出し、
// 開発者向けの道具（曲の切り替え方・印）もこの管理者用の画面に置く（ふつうの利用者の画面からは外した）。
import { getMusicDiagnosticsReportText } from "./continuousPlay.js";
import { mountMusicDevTools } from "./musicDevTools.js";
// 【2026-11-XX追加・本人指示：iPhone下部の白い帯バグの実機診断】音源診断ログと同じ画面へ、
// 画面サイズ・game-frameの実測値ログもまとめて表示する（本人が実機で1回コピーするだけで
// 両方の証拠が揃うようにするため。新しい画面・新しいナビゲーションは増やさない）。
import {
  formatViewportDiagnosticLogText,
  clearViewportDiagnosticLog,
  getViewportDiagnosticLogCount,
} from "./viewportDiagnosticLog.js";
// 【2026-11-XX追加・本人指示：ロビーの重さの実機診断】同じ画面へ、オンライン対戦ロビーの
// render記録（js/onlineBattleScreen.jsのrenderLobby()ラッパー参照）もまとめて表示する。
import {
  formatLobbyRenderDiagnosticLogText,
  clearLobbyRenderDiagnosticLog,
  getLobbyRenderDiagnosticLogCount,
} from "./lobbyRenderDiagnosticLog.js";
import { SFX_EVENTS, playSfx } from "./soundManager.js";

let elements = null;

// elements: { backButton, refreshButton, copyButton, clearButton, status, count, textarea, onBack }
export function initDebugAudioLogScreen(newElements) {
  elements = newElements;
  // 開発者向けの道具の入れ物は、統合のときに js/main.js とぶつからないよう、ここで id から取り出す
  mountMusicDevTools(document.getElementById("debug-audio-music-dev-tools"));

  elements.backButton.addEventListener("click", () => {
    playSfx(SFX_EVENTS.UI_BACK);
    elements.onBack();
  });
  elements.refreshButton.addEventListener("click", () => {
    playSfx(SFX_EVENTS.UI_CLICK);
    renderDebugAudioLog();
  });
  elements.clearButton.addEventListener("click", () => {
    // 【本人指示にはないが安全側の配慮】誤操作で記録を消してしまうと、実機で再現させた
    // 直後の貴重な記録が失われてしまうため、既存の他の破壊的操作（バックアップ削除等）と
    // 同じくwindow.confirm()で一度確認する。
    if (!window.confirm("これまでの記録をすべて消去しますか？（実機で再現させた直後は、先にコピーしてからクリアしてください）")) return;
    playSfx(SFX_EVENTS.UI_CONFIRM);
    clearAudioDiagnosticLog();
    clearViewportDiagnosticLog();
    clearLobbyRenderDiagnosticLog();
    clearMusicPlaybackHistory();
    renderDebugAudioLog();
  });
  elements.copyButton.addEventListener("click", handleCopyClick);
}

// この画面を表示するたびに、main.js側から呼ぶ（最新の記録を反映するため）。
// 【2026-11-XX改訂】音源診断ログに加えて、画面サイズ・game-frameの実測値ログ
// （iPhone下部の白い帯バグの調査用）も、見出しで区切って同じテキスト欄へまとめて表示する。
export function renderDebugAudioLog() {
  if (!elements) return;
  const audioText = formatAudioDiagnosticLogText();
  const viewportText = formatViewportDiagnosticLogText();
  const lobbyText = formatLobbyRenderDiagnosticLogText();
  elements.textarea.value =
    `===== 音源診断ログ =====\n${audioText}\n\n` +
    `===== 画面サイズ診断ログ（下部の白い帯の調査用） =====\n${viewportText}\n\n` +
    `===== ロビーrender診断ログ（ロビーの重さの調査用） =====\n${lobbyText}\n\n` +
    `===== 音楽プレイヤーの記録（止まった場面の候補・端末に残る分） =====\n${getMusicDiagnosticsReportText()}`;
  elements.count.textContent =
    `記録件数：音源${getAudioDiagnosticLogCount()}件 / 画面サイズ${getViewportDiagnosticLogCount()}件 / ` +
    `ロビーrender${getLobbyRenderDiagnosticLogCount()}件 / 音楽プレイヤー${getMusicPlaybackHistoryCount()}件`;
  elements.status.hidden = true;
}

async function handleCopyClick() {
  const text = elements.textarea.value;
  try {
    // 【なぜnavigator.clipboardを優先するか】PWA（ホーム画面追加後の独立ウィンドウ）でも
    // 動作する標準API。ただしiOSの一部バージョン・非HTTPS環境では使えないことがあるため、
    // 失敗時はtextarea自体を選択状態にして「手動でコピーしてください」に切り替える
    // （安全側のフォールバック。エラーで止まってしまうことを避ける）。
    await navigator.clipboard.writeText(text);
    playSfx(SFX_EVENTS.UI_CONFIRM);
    showStatus("コピーしました。そのまま貼り付けてください。");
  } catch {
    elements.textarea.focus();
    elements.textarea.select();
    showStatus("自動コピーに失敗しました。テキスト欄が選択状態になっているので、手動でコピーしてください。");
  }
}

function showStatus(message) {
  elements.status.textContent = message;
  elements.status.hidden = false;
}
